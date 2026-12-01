// One list of every email, sent and received, built from the existing read-only endpoints.
import { stripQuoted } from "@/lib/text";
import { campaignName, type Detail } from "./derive";
import { uniqueNames } from "./metrics";

export interface Msg {
  id: string; at: string; dir: "IN" | "OUT"; kind: string; subject: string; to: string; from: string; body: string; delivery: string | null;
  batchId: string | null; campaign: string; inviteUid: string | null; inviteId: string | null; creator: string | null; creatorEmail: string | null;
}
export interface OutboxApiRow { id: string; batch_id: string | null; to: string; from: string; subject: string; kind: string; delivery: string; body: string; created_at: string }

/** Workspace messages carry the invitation link; /api/outbox adds the few without a campaign (file problem reports). */
export function buildMessages(details: Detail[], api: OutboxApiRow[]): Msg[] {
  const names = uniqueNames(details);
  const out: Msg[] = [];
  const seen = new Set<string>();
  for (const d of details) {
    const byUid = new Map(d.invites.map((i) => [i.uid, i]));
    for (const m of d.messages) {
      const i = m.invite_uid ? byUid.get(m.invite_uid) : undefined;
      seen.add(m.id);
      out.push({ id: m.id, at: m.created_at, dir: m.direction, kind: m.kind, subject: m.subject ?? "", to: m.to_email ?? "", from: m.from_email ?? "",
        body: m.direction === "IN" ? stripQuoted(m.body_text ?? "") : m.body_text ?? "", delivery: m.delivery, batchId: d.batch.id, campaign: names.get(d.batch.id) ?? campaignName(d),
        inviteUid: m.invite_uid, inviteId: i?.invite_id ?? null, creator: i?.creator_name ?? null, creatorEmail: i?.creator_email ?? null });
    }
  }
  for (const r of api) {
    if (seen.has(r.id)) continue;
    out.push({ id: r.id, at: r.created_at, dir: "OUT", kind: r.kind, subject: r.subject, to: r.to, from: r.from, body: r.body ?? "", delivery: r.delivery, batchId: r.batch_id, campaign: "No campaign", inviteUid: null, inviteId: null, creator: null, creatorEmail: null });
  }
  return out.sort((a, b) => (a.at < b.at ? 1 : -1));
}

export const isFailed = (m: Msg) => m.delivery === "FAILED";
export const sentOk = (m: Msg) => m.dir === "OUT" && (m.delivery === "SENT" || m.delivery === "SIMULATED");
export const threadOf = (all: Msg[], m: Msg): Msg[] => (m.inviteUid ? all.filter((x) => x.inviteUid === m.inviteUid) : [m]).sort((a, b) => (a.at < b.at ? -1 : 1));
