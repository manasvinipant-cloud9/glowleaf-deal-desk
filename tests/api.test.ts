import { describe, expect, it, vi } from "vitest";
import { POST as upload } from "../app/api/upload/route";
import { POST as validate } from "../app/api/validate/route";
import { POST as inbound } from "../app/api/inbound/route";
import { POST as tickRoute } from "../app/api/tick/route";
import { POST as webhook } from "../app/api/webhooks/resend/route";
import { GET as outboxRoute } from "../app/api/outbox/route";
import { GET as summaryRoute } from "../app/api/batches/[id]/summary/route";
import { GET as health } from "../app/api/health/route";
import { GET as template } from "../app/api/template/route";
import { q } from "../lib/db";
import { badFiles, buildXlsx, goodRows } from "../lib/samples";
import { setupEnv } from "./helpers/env";

setupEnv();
const mp = (file: Uint8Array | Buffer, name = "roster.xlsx", fields: Record<string, string> = {}) => {
  const fd = new FormData();
  fd.set("file", new File([new Uint8Array(file)], name));
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return new Request("http://t/api/upload", { method: "POST", body: fd });
};
const good = (n = 3) => { const g = goodRows(n); return buildXlsx(g.creators, g.invites); };
const post = (url: string, body: unknown) => new Request(`http://t${url}`, { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } });
const count = async (kind: string) => Number((await q("select count(*)::int c from messages where kind=$1", [kind])).rows[0].c);

describe("basics", () => {
  it("health and template", async () => {
    expect((await (await health()).json()).ok).toBe(true);
    const t = await template(); expect(t.status).toBe(200);
  });
});

describe("G23 every validation code: 422, all listed, zero creator emails", () => {
  for (const [code, { file }] of Object.entries(badFiles())) {
    it(code, async () => {
      const res = await upload(mp(file, "bad.xlsx", { uploader_email: "boss@example.com" }));
      expect(res.status).toBe(422);
      const j = await res.json();
      expect(j.ok).toBe(false);
      expect(j.errors.map((e: any) => e.code)).toContain(code);
      expect(await count("INVITE")).toBe(0);
      const creatorMails = (await q("select 1 from messages where kind not in ('ERROR')")).rows;
      expect(creatorMails).toHaveLength(0);
      const err = (await q("select subject, to_email from messages where kind='ERROR'")).rows;
      expect(err[0]?.subject).toBe("Glowleaf upload problem: nothing was sent");
    });
  }
});

describe("exceptions never 500", () => {
  it("no file -> 400", async () => {
    const r = await upload(new Request("http://t/api/upload", { method: "POST", body: new FormData() }));
    expect(r.status).toBe(400);
    const r2 = await upload(new Request("http://t/api/upload", { method: "POST" }));
    expect(r2.status).toBe(400);
  });
  it("not xlsx -> 415", async () => {
    expect((await upload(mp(Buffer.from("a,b,c\n1,2,3"), "x.csv"))).status).toBe(415);
    expect((await upload(mp(Buffer.from("hello"), "x.xlsx"))).status).toBe(415);
    expect((await validate(mp(Buffer.from("hello"), "x.txt"))).status).toBe(415);
  });
  it("too large -> 413", async () => {
    const big = Buffer.concat([Buffer.from("PK\u0003\u0004"), Buffer.alloc(2 * 1024 * 1024 + 10)]);
    expect((await upload(mp(big))).status).toBe(413);
  });
  it("raw xlsx body works for validate and upload", async () => {
    const r = await validate(new Request("http://t/api/validate", { method: "POST", body: new Uint8Array(good(2)) }));
    expect(await r.json()).toEqual({ ok: true, summary: { creators: 2, invites: 2 } });
  });
  it("inbound: bad json 400, bad fields 422, unknown sender never crashes", async () => {
    expect((await inbound(new Request("http://t/api/inbound", { method: "POST", body: "{nope" }))).status).toBe(400);
    expect((await inbound(post("/api/inbound", { text: "hi" }))).status).toBe(422);
    expect((await inbound(post("/api/inbound", { from: "x@y.com", batch_id: "not-a-uuid" }))).status).toBe(422);
    const r = await inbound(post("/api/inbound", { from: "nobody@nowhere.com", subject: "hello", text: "yes" }));
    expect(r.status).toBe(200);
    expect((await r.json()).action).toBe("UNMATCHED");
  });
  it("tick: secret enforced, bad input 422", async () => {
    process.env.CRON_SECRET = "s3cret";
    expect((await tickRoute(post("/api/tick", {}))).status).toBe(401);
    const h = { "x-cron-secret": "s3cret", "content-type": "application/json" };
    const ok = await tickRoute(new Request("http://t/api/tick", { method: "POST", headers: h, body: JSON.stringify({ fast_forward_seconds: 10 }) }));
    expect(ok.status).toBe(200);
    const bad = await tickRoute(new Request("http://t/api/tick", { method: "POST", headers: h, body: JSON.stringify({ fast_forward_seconds: "soon" }) }));
    expect(bad.status).toBe(422);
  });
  it("webhook: unconfigured 503, bad signature 401", async () => {
    expect((await webhook(post("/api/webhooks/resend", {}))).status).toBe(503);
    process.env.RESEND_API_KEY = "re_test"; process.env.RESEND_WEBHOOK_SECRET = "whsec_" + Buffer.from("secretsecretsecret").toString("base64");
    const r = await webhook(new Request("http://t/api/webhooks/resend", { method: "POST", body: "{}", headers: { "svix-id": "x", "svix-timestamp": "1", "svix-signature": "v1,bad" } }));
    expect(r.status).toBe(401);
    delete process.env.RESEND_API_KEY; delete process.env.RESEND_WEBHOOK_SECRET;
  });
  it("summary 404 before sent, outbox validates batch id", async () => {
    const u = await (await upload(mp(good(2)))).json();
    const s = await summaryRoute(new Request("http://t/x"), { params: Promise.resolve({ id: u.batch_id }) });
    expect(s.status).toBe(404);
    expect((await outboxRoute(new Request("http://t/api/outbox?batch_id=zzz"))).status).toBe(422);
    const ob = await (await outboxRoute(new Request(`http://t/api/outbox?batch_id=${u.batch_id}`))).json();
    expect(ob.emails).toHaveLength(2);
    expect(ob.emails[0]).toMatchObject({ kind: "INVITE", delivery: "SIMULATED" });
    expect(JSON.stringify(ob)).not.toMatch(/max_fee/);
  });
});

describe("end to end over HTTP", () => {
  it("upload -> replies -> time travel -> single summary text", async () => {
    const u = await (await upload(mp(good(3), "r.xlsx", { mode: "close_fast" }))).json();
    expect(u.ok).toBe(true);
    expect(u.invites.map((i: any) => i.state)).toEqual(["INVITED", "INVITED", "INVITED"]);
    const rep = (n: number, text: string) => inbound(post("/api/inbound", { from: `${goodRows(3).creators[n - 1][2]}`, subject: `Re: [INV-00${n}] x`, text, batch_id: u.batch_id }));
    expect((await (await rep(1, "yes!")).json()).state_after).toBe("CONFIRMED");
    expect((await (await rep(2, "no thanks")).json()).state_after).toBe("DECLINED");
    for (let i = 0; i < 2; i++) await tickRoute(post("/api/tick", { fast_forward_seconds: 2800 }));
    const s = await summaryRoute(new Request("http://t/x"), { params: Promise.resolve({ id: u.batch_id }) });
    expect(s.headers.get("content-type")).toContain("text/plain");
    expect(await s.text()).toBe("INV-001 | CONFIRMED | 6000\nINV-002 | DECLINED | -\nINV-003 | NO_RESPONSE | -");
  });
});
