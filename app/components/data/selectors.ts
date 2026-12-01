// Read-only selectors over the real campaign data. No maximum fee is ever used or shown.
import { stripQuoted } from "@/lib/text";
import { TERMINAL, type Detail, type InviteRow, type MessageRow } from "./derive";
import { campaignStatus } from "./metrics";

export const KIND_LABEL: Record<string, string> = {
  INVITE: "Invitation", COUNTER: "Counteroffer", CLARIFY: "Clarification request", REMINDER: "Reminder", CONFIRM: "Confirmation",
  DECLINE: "Polite decline", HOLDING: "Holding note", ESCALATION: "Escalation to manager", SUMMARY: "Campaign summary", REPLY: "Creator reply", ERROR: "Problem report", UNMATCHED: "Unmatched reply",
};

export type Stage = "Awaiting response" | "Counteroffer" | "Confirmed" | "Declined" | "Escalated" | "No response";
export const stageOf = (i: InviteRow): Stage =>
  i.state === "CONFIRMED" ? "Confirmed" : i.state === "DECLINED" ? "Declined" : i.state === "ESCALATED" ? "Escalated" : i.state === "NO_RESPONSE" ? "No response" : i.state === "NEGOTIATING" ? "Counteroffer" : "Awaiting response";

export type Bucket = "Active" | "Processing" | "Completed" | "Archived";
export function bucketOf(d: Detail): Bucket {
  const s = campaignStatus(d);
  if (s === "Archived") return "Archived";
  if (s === "Completed") return "Completed";
  return d.invites.some((i) => i.state === "PENDING") ? "Processing" : "Active";
}

export interface TimelineEvent { id: string; at: string; title: string; body?: string; tone: string; kind: "email-out" | "email-in" | "decision"; delivery?: string | null }

/** Every email and decision for one invitation, oldest first. */
export function inviteTimeline(d: Detail, uid: string): TimelineEvent[] {
  const ev: TimelineEvent[] = [];
  for (const m of d.messages) {
    if (m.invite_uid !== uid) continue;
    const inbound = m.direction === "IN";
    ev.push({ id: `m${m.id}`, at: m.created_at, kind: inbound ? "email-in" : "email-out", tone: inbound ? "sage" : m.kind === "ESCALATION" ? "warning" : m.delivery === "FAILED" ? "danger" : "info",
      title: `${KIND_LABEL[m.kind] ?? m.kind}${inbound ? " received" : ""}`, body: inbound ? stripQuoted(m.body_text ?? "") : m.body_text ?? "", delivery: m.delivery });
  }
  for (const x of d.decisions) {
    if (x.invite_uid !== uid) continue;
    const c = x.classifier;
    const read = c?.price_stance ? `Read as: ${String(c.price_stance).replace(/_/g, " ").toLowerCase()}${c.proposed_fee_inr ? ` (₹${Number(c.proposed_fee_inr).toLocaleString("en-IN")})` : ""}${c.out_of_brief?.length ? `, raised ${c.out_of_brief.join(", ").toLowerCase().replace(/_/g, " ")}` : ""}. ` : "";
    ev.push({ id: `d${x.id}`, at: x.at, kind: "decision", tone: x.to_state === "CONFIRMED" ? "success" : x.to_state === "ESCALATED" ? "warning" : x.to_state === "DECLINED" ? "danger" : "neutral", title: `Decision (rule ${x.rule})`, body: `${read}${x.explanation ?? ""}` });
  }
  return ev.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.kind === "decision" ? 1 : -1));
}

export const repliesOf = (d: Detail, uid: string): MessageRow[] => d.messages.filter((m) => m.invite_uid === uid && m.direction === "IN" && m.kind === "REPLY");
export const latestReplyText = (d: Detail, uid: string) => { const r = repliesOf(d, uid); return r.length ? stripQuoted(r[r.length - 1].body_text ?? "") : null; };
export const lastContact = (i: InviteRow) => [i.last_outbound_at, i.last_inbound_at].filter(Boolean).sort().pop() ?? i.invited_at;

export interface CreatorAgg {
  email: string; name: string; creatorId: string; niche: string; standardFee: number;
  entries: { d: Detail; i: InviteRow }[]; lastContact: string | null; optedOut: boolean;
}
/** One record per email address, newest campaign first. */
export function aggregateCreators(details: Detail[]): CreatorAgg[] {
  const map = new Map<string, CreatorAgg>();
  for (const d of details) for (const i of d.invites) {
    const k = i.creator_email.toLowerCase();
    const a = map.get(k) ?? { email: k, name: i.creator_name, creatorId: i.creator_id, niche: i.niche ?? "", standardFee: i.standard_fee, entries: [], lastContact: null, optedOut: false };
    a.entries.push({ d, i });
    map.set(k, a);
  }
  for (const a of map.values()) {
    a.entries.sort((x, y) => (x.d.batch.created_at < y.d.batch.created_at ? 1 : -1));
    const latest = a.entries[0].i;
    Object.assign(a, { name: latest.creator_name, creatorId: latest.creator_id, niche: latest.niche ?? "", standardFee: latest.standard_fee });
    a.lastContact = a.entries.map((e) => lastContact(e.i)).filter(Boolean).sort().pop() ?? null;
    a.optedOut = a.entries.some((e) => e.i.opted_out);
  }
  return [...map.values()].sort((x, y) => x.name.localeCompare(y.name));
}

/** Counter-offers we sent for one invitation, read from the emails themselves (oldest first). */
export const counterOffers = (d: Detail, uid: string): number[] =>
  d.messages.filter((m) => m.invite_uid === uid && m.direction === "OUT" && m.kind === "COUNTER")
    .sort((a, b) => (a.created_at < b.created_at ? -1 : 1))
    .map((m) => { const x = /₹\s?([\d,]+)/.exec(m.body_text ?? ""); return x ? Number(x[1].replace(/,/g, "")) : 0; }).filter(Boolean);

export const postDeadline = (d: Detail) => d.invites[0]?.post_deadline ?? "";
export const agreedFees = (d: Detail) => d.invites.reduce((s, i) => s + (i.state === "CONFIRMED" ? i.final_fee ?? 0 : 0), 0);
export const inRange = (n: number, lo: string, hi: string) => (lo === "" || n >= Number(lo)) && (hi === "" || n <= Number(hi));
export { TERMINAL };
