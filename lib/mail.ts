import { randomUUID } from "node:crypto";
import { cfg } from "./config";
import { q } from "./db";
import { gmailConfigured, gmailSend } from "./gmail";

export type Delivery = "SENT" | "SIMULATED" | "SKIPPED_SUPPRESSED" | "FAILED";
export interface OutMail {
  to: string; subject: string; text: string; kind: string;
  inviteUid?: string | null; batchId?: string | null; inReplyTo?: string | null; references?: string | null;
  now?: Date;
}

const RESERVED = /(@|\.)(example\.(com|org|net)|example|test|invalid|localhost)$/i;
export const isReservedDomain = (email: string) => RESERVED.test(email.trim().toLowerCase());

const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
const toHtml = (t: string) => t.split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");

function domainOfFrom(): string {
  const m = /@([^>\s]+)/.exec(cfg().mailFrom);
  return m ? m[1] : "glowleaf.local";
}

/** Stores every email in `messages`. Sends live (Gmail API over OAuth) only when EMAIL_MODE=live, the domain is real and (if set) allow-listed. */
export async function deliver(m: OutMail): Promise<{ delivery: Delivery; messageId: string; rowId: string }> {
  const c = cfg();
  const messageId = `<${randomUUID()}@${domainOfFrom()}>`;
  let delivery: Delivery = "SIMULATED";
  let providerId: string | null = null;
  let finalMessageId = messageId;
  const to = m.to.trim().toLowerCase();

  const suppressed = m.inviteUid && (await isSuppressed(m.inviteUid, to));
  if (suppressed && m.kind !== "ERROR") delivery = "SKIPPED_SUPPRESSED";
  else if (c.emailMode === "live" && !isReservedDomain(to) && allowed(to)) {
    try {
      if (!gmailConfigured()) throw new Error("gmail oauth not configured");
      const res = await gmailSend({ from: c.mailFrom, to, subject: m.subject, text: m.text, html: toHtml(m.text), messageId, inReplyTo: m.inReplyTo, references: m.references });
      providerId = res.id;
      finalMessageId = res.messageId;
      delivery = "SENT";
    } catch (e) {
      console.error("send failed", m.kind, (e as Error).message); // no addresses or bodies in logs
      delivery = "FAILED";
    }
  }

  const row = await q<{ id: string }>(
    `insert into messages (invite_uid,batch_id,direction,kind,to_email,from_email,subject,body_text,body_html,message_id_header,provider_id,delivery,created_at)
     values ($1,$2,'OUT',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning id`,
    [m.inviteUid ?? null, m.batchId ?? null, m.kind, to, c.mailFrom, m.subject, m.text, toHtml(m.text), finalMessageId, providerId, delivery, (m.now ?? new Date()).toISOString()],
  );
  return { delivery, messageId: finalMessageId, rowId: row.rows[0].id };
}

function allowed(to: string) {
  const list = cfg().liveAllowlist;
  if (!list.length) return true;
  return list.some((a) => (a.startsWith("@") || !a.includes("@") ? to.endsWith(a.startsWith("@") ? a : `@${a}`) : to === a));
}

async function isSuppressed(inviteUid: string, email: string): Promise<boolean> {
  const own = await q<{ opted_out: boolean }>("select opted_out from invites where uid=$1", [inviteUid]);
  if (own.rows[0]?.opted_out) return true;
  if (cfg().globalSuppression) {
    const g = await q("select 1 from invites where lower(creator_email)=$1 and opted_out limit 1", [email]);
    return g.rows.length > 0;
  }
  return false;
}
