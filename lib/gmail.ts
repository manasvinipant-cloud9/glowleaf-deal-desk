import { randomBytes } from "node:crypto";
import { cfg } from "./config";

/** Gmail over Google OAuth (refresh token held server side). Scope: https://www.googleapis.com/auth/gmail.modify */
export const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.modify";
const API = "https://gmail.googleapis.com/gmail/v1/users/me";

export const gmailConfigured = () => {
  const c = cfg();
  return !!(c.googleClientId && c.googleClientSecret && c.googleRefreshToken);
};

let cached: { token: string; exp: number; key: string } | null = null;
async function accessToken(): Promise<string> {
  const c = cfg();
  if (cached && cached.key === c.googleRefreshToken && cached.exp > Date.now() + 60_000) return cached.token;
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: c.googleClientId, client_secret: c.googleClientSecret, refresh_token: c.googleRefreshToken, grant_type: "refresh_token" }),
  });
  if (!r.ok) throw new Error(`google token ${r.status}`);
  const j = (await r.json()) as { access_token: string; expires_in: number };
  cached = { token: j.access_token, exp: Date.now() + j.expires_in * 1000, key: c.googleRefreshToken };
  return j.access_token;
}
async function gfetch(path: string, init: RequestInit = {}) {
  const r = await fetch(`${API}${path}`, { ...init, headers: { ...(init.headers ?? {}), authorization: `Bearer ${await accessToken()}`, "content-type": "application/json" } });
  if (!r.ok) throw new Error(`gmail ${init.method ?? "GET"} ${path.split("?")[0]} ${r.status}`);
  return r.json() as Promise<any>;
}

const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64");
const wrap = (s: string) => s.replace(/(.{76})/g, "$1\r\n");
const encHeader = (s: string) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`);
const b64url = (b: Buffer) => b.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64url = (s: string) => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");

export interface RawMail { from: string; to: string; subject: string; text: string; html: string; messageId: string; inReplyTo?: string | null; references?: string | null }

/** Builds an RFC 822 message (UTF-8, base64 parts) and returns it base64url encoded for the Gmail API. */
export function buildRaw(m: RawMail): string {
  const boundary = `glowleaf_${randomBytes(8).toString("hex")}`;
  const name = /^(.*?)\s*<([^>]+)>$/.exec(m.from);
  const from = name && name[1] ? `${encHeader(name[1].replace(/"/g, ""))} <${name[2]}>` : m.from;
  const lines = [
    `From: ${from}`, `To: ${m.to}`, `Subject: ${encHeader(m.subject)}`, `Message-ID: ${m.messageId}`,
    ...(m.inReplyTo ? [`In-Reply-To: ${m.inReplyTo}`] : []), ...(m.references ? [`References: ${m.references}`] : []),
    "MIME-Version: 1.0", `Content-Type: multipart/alternative; boundary="${boundary}"`, "",
    `--${boundary}`, 'Content-Type: text/plain; charset="UTF-8"', "Content-Transfer-Encoding: base64", "", wrap(b64(m.text)),
    `--${boundary}`, 'Content-Type: text/html; charset="UTF-8"', "Content-Transfer-Encoding: base64", "", wrap(b64(m.html)),
    `--${boundary}--`, "",
  ];
  return b64url(Buffer.from(lines.join("\r\n"), "utf8"));
}

const header = (msg: any, name: string): string | null =>
  (msg.payload?.headers ?? []).find((h: any) => h.name.toLowerCase() === name.toLowerCase())?.value ?? null;

/** Sends one message. Returns Gmail's ids and the Message-ID header Gmail actually used. */
export async function gmailSend(m: RawMail & { threadId?: string }) {
  const sent = await gfetch("/messages/send", { method: "POST", body: JSON.stringify({ raw: buildRaw(m), ...(m.threadId ? { threadId: m.threadId } : {}) }) });
  let messageId = m.messageId;
  try {
    const meta = await gfetch(`/messages/${sent.id}?format=metadata&metadataHeaders=Message-ID`);
    messageId = header(meta, "Message-ID") ?? messageId;
  } catch { /* keep ours */ }
  return { id: sent.id as string, threadId: sent.threadId as string, messageId };
}

export interface InboxMail { id: string; from: string; subject: string; text: string; html?: string; messageId: string | null; inReplyTo: string | null; references: string | null }

function bodyOf(part: any, mime: string): string | null {
  if (!part) return null;
  if (part.mimeType === mime && part.body?.data) return unb64url(part.body.data);
  for (const p of part.parts ?? []) { const r = bodyOf(p, mime); if (r) return r; }
  return null;
}
const stripHtml = (h: string) => h.replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

export function parseInbox(msg: any): InboxMail {
  const html = bodyOf(msg.payload, "text/html") ?? undefined;
  const text = bodyOf(msg.payload, "text/plain") ?? (html ? stripHtml(html) : msg.snippet ?? "");
  return { id: msg.id, from: header(msg, "From") ?? "", subject: header(msg, "Subject") ?? "", text, html,
    messageId: header(msg, "Message-ID"), inReplyTo: header(msg, "In-Reply-To"), references: header(msg, "References") };
}

/** Unread inbox messages from the last 3 days. Messages we sent to ourselves are filtered out by Message-ID in the engine. */
export async function gmailListUnread(max = 25): Promise<string[]> {
  const j = await gfetch(`/messages?q=${encodeURIComponent("in:inbox is:unread newer_than:3d")}&maxResults=${max}`);
  return (j.messages ?? []).map((m: any) => m.id as string);
}
export async function gmailGet(id: string): Promise<InboxMail> { return parseInbox(await gfetch(`/messages/${id}?format=full`)); }
export async function gmailMarkRead(id: string) { await gfetch(`/messages/${id}/modify`, { method: "POST", body: JSON.stringify({ removeLabelIds: ["UNREAD"] }) }); }
