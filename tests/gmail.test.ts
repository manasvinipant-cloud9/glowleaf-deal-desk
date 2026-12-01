import { afterEach, describe, expect, it, vi } from "vitest";
import { q } from "../lib/db";
import { buildRaw, parseInbox } from "../lib/gmail";
import { pollInbox, tick } from "../lib/engine";
import { setupEnv } from "./helpers/env";
import { inviteRow, start } from "./helpers/scenario";

setupEnv();
afterEach(() => vi.unstubAllGlobals());
const dec = (raw: string) => Buffer.from(raw.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
const enc = (s: string) => Buffer.from(s).toString("base64url");

describe("Gmail OAuth adapter", () => {
  it("builds a UTF-8 MIME message with threading headers", () => {
    const raw = dec(buildRaw({ from: "Glowleaf Partnerships <a@gmail.com>", to: "x@y.com", subject: "[INV-001] Glowleaf × Launch", text: "Fee ₹10,000", html: "<p>Fee ₹10,000</p>", messageId: "<m1@g>", inReplyTo: "<m0@g>", references: "<m0@g>" }));
    expect(raw).toContain("To: x@y.com");
    expect(raw).toContain("In-Reply-To: <m0@g>");
    expect(raw).toMatch(/Subject: =\?UTF-8\?B\?/);
    expect(raw).toContain("multipart/alternative");
  });
  it("parses a multipart inbox message", () => {
    const m = parseInbox({ id: "g1", payload: { headers: [{ name: "From", value: "Riya <riya@x.com>" }, { name: "Subject", value: "Re: [INV-001] x" }, { name: "Message-ID", value: "<r1@x>" }],
      parts: [{ mimeType: "text/plain", body: { data: enc("yes, 12k works") } }, { mimeType: "text/html", body: { data: enc("<p>yes</p>") } }] } });
    expect(m).toMatchObject({ from: "Riya <riya@x.com>", subject: "Re: [INV-001] x", text: "yes, 12k works", messageId: "<r1@x>" });
  });
  it("does nothing without OAuth credentials or in log mode", async () => {
    expect(await pollInbox()).toBe(0);
    const b = await start();
    expect((await tick()).replies_polled).toBe(0);
    expect((await inviteRow(b)).state).toBe("INVITED");
  });
  it("live mode: polls the inbox, processes a reply once, ignores unrelated mail, marks read", async () => {
    Object.assign(process.env, { EMAIL_MODE: "live", GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "sec", GOOGLE_REFRESH_TOKEN: "rt" });
    const b = await start();
    const msgs: Record<string, any> = {
      g1: { id: "g1", payload: { headers: [{ name: "From", value: "creator1@example.com" }, { name: "Subject", value: "Re: [INV-001] Glowleaf" }, { name: "Message-ID", value: "<c1@x>" }], mimeType: "text/plain", body: { data: enc("can we do 12k") } } },
      g2: { id: "g2", payload: { headers: [{ name: "From", value: "news@spam.com" }, { name: "Subject", value: "Big sale" }], mimeType: "text/plain", body: { data: enc("buy now") } } },
    };
    // the invite we sent also sits in this inbox (sender == recipient): it must be ignored, not read as a reply
    const ourId = (await q("select message_id_header from messages where direction='OUT' and kind='INVITE' limit 1")).rows[0].message_id_header;
    msgs.g3 = { id: "g3", payload: { headers: [{ name: "From", value: "creator1@example.com" }, { name: "Subject", value: "[INV-001] Glowleaf invite" }, { name: "Message-ID", value: ourId }], mimeType: "text/plain", body: { data: enc("Reply YES to confirm") } } };
    const modified: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: any) => {
      const u = String(url);
      const ok = (o: unknown) => new Response(JSON.stringify(o), { status: 200 });
      if (u.includes("oauth2.googleapis.com")) return ok({ access_token: "at", expires_in: 3600 });
      if (u.includes("/messages?q=")) return ok({ messages: [{ id: "g3" }, { id: "g1" }, { id: "g2" }] });
      if (u.includes("/modify")) { modified.push(u.split("/messages/")[1].split("/")[0]); return ok({}); }
      const id = /messages\/(g\d)/.exec(u)?.[1];
      if (id) return ok(msgs[id]);
      return new Response("{}", { status: 404 });
    }));
    expect(await pollInbox()).toBe(1);
    expect((await inviteRow(b)).state).toBe("CONFIRMED");
    expect(Number((await inviteRow(b)).final_fee)).toBe(12000);
    expect(modified).toContain("g1");
    expect(await pollInbox()).toBe(0); // second poll: both already seen
    const unmatched = (await q("select 1 from messages where kind='UNMATCHED'")).rows;
    expect(unmatched).toHaveLength(0); // unrelated mail never enters the system
  });
  it("live send goes through the Gmail API and stores Gmail's Message-ID", async () => {
    Object.assign(process.env, { EMAIL_MODE: "live", GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "sec", GOOGLE_REFRESH_TOKEN: "rt" });
    const sent: any[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: any) => {
      const u = String(url);
      const ok = (o: unknown) => new Response(JSON.stringify(o), { status: 200 });
      if (u.includes("oauth2")) return ok({ access_token: "at", expires_in: 3600 });
      if (u.endsWith("/messages/send")) { sent.push(JSON.parse(init.body)); return ok({ id: "s1", threadId: "t1" }); }
      if (u.includes("/messages/s1")) return ok({ payload: { headers: [{ name: "Message-ID", value: "<gmail-real@mail.gmail.com>" }] } });
      return new Response("{}", { status: 404 });
    }));
    const { deliver } = await import("../lib/mail");
    const r = await deliver({ to: "someone@realdomain.in", subject: "[INV-001] Hi", text: "hello", kind: "INVITE" });
    expect(r.delivery).toBe("SENT");
    expect(sent).toHaveLength(1);
    expect(r.messageId).toBe("<gmail-real@mail.gmail.com>");
    const test = await deliver({ to: "x@example.com", subject: "[INV-001] Hi", text: "hello", kind: "INVITE" });
    expect(test.delivery).toBe("SIMULATED");
    expect(sent).toHaveLength(1);
  });
  it("a Gmail failure is recorded as FAILED and never throws", async () => {
    Object.assign(process.env, { EMAIL_MODE: "live", GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "sec", GOOGLE_REFRESH_TOKEN: "rt" });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 500 })));
    const { deliver } = await import("../lib/mail");
    expect((await deliver({ to: "someone@realdomain.in", subject: "[INV-001] Hi", text: "hello", kind: "INVITE" })).delivery).toBe("FAILED");
  });
});
