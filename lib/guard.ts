import { amountsInOutgoing } from "./money";

const BANNED = /\b(maximum|max fee|budget|approved|cap|capped|exclusive|exclusivity|usage rights?|white-?list(?:ing)?|perpetual|in perpetuity)\b/i;

export interface GuardInput { subject: string; body: string; inviteId: string; offerFee: number | null; maxFee: number }
export interface GuardResult { ok: boolean; rule?: "G_SUBJECT" | "G_AMOUNT" | "G_ABOVE_MAX" | "G_BANNED" | "G_EMPTY"; detail?: string }

/** Runs on every outgoing creator email. Fails closed. */
export function guardCreatorEmail(i: GuardInput): GuardResult {
  if (!i.body.trim()) return { ok: false, rule: "G_EMPTY" };
  if (!i.subject.startsWith(`[${i.inviteId}]`)) return { ok: false, rule: "G_SUBJECT" };
  const text = `${i.subject}\n${i.body}`;
  for (const a of amountsInOutgoing(text)) {
    if (a > i.maxFee) return { ok: false, rule: "G_ABOVE_MAX", detail: String(a) };
    if (i.offerFee === null || a !== i.offerFee) return { ok: false, rule: "G_AMOUNT", detail: String(a) };
  }
  const b = BANNED.exec(i.body);
  if (b) return { ok: false, rule: "G_BANNED", detail: b[1].toLowerCase() };
  return { ok: true };
}
