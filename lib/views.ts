import { q } from "./db";

/** Invite columns safe to expose. max_fee is deliberately absent: it never leaves server code. */
export const INVITE_COLS = `uid, batch_id, invite_id, creator_id, creator_name, creator_email, niche, standard_fee, campaign, deliverables,
  post_deadline, manager_email, state, current_offer, final_fee, rounds, clarify_count, reminder_count, max_offered, mid_counter_used,
  highest_ask, opted_out, keen, reason, invited_at, first_reply_at, last_outbound_at, last_inbound_at, reminder_sent_at, closed_at`;

export const BATCH_COLS = "id, created_at, mode, uploader_email, target_slots, deadline_at, reminder_after_seconds, give_up_after_seconds, status, summary_sent_at, source_filename, time_offset_seconds";

export const isUuid = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
export function cleanInvite(r: any) {
  return { ...r, standard_fee: num(r.standard_fee), current_offer: num(r.current_offer), final_fee: num(r.final_fee), highest_ask: num(r.highest_ask) };
}

export async function batchDetail(id: string, include: string[] = []) {
  const b = await q(`select ${BATCH_COLS} from batches where id=$1`, [id]);
  if (!b.rows[0]) return null;
  const inv = await q(`select ${INVITE_COLS} from invites where batch_id=$1 order by invite_id`, [id]);
  const out: any = { ok: true, batch: b.rows[0], invites: inv.rows.map(cleanInvite) };
  if (include.includes("messages")) {
    out.messages = (await q("select id, invite_uid, batch_id, direction, kind, to_email, from_email, subject, body_text, delivery, created_at from messages where batch_id=$1 order by created_at, id", [id])).rows;
  }
  if (include.includes("decisions")) {
    out.decisions = (await q(
      `select d.id, d.invite_uid, i.invite_id, d.at, d.trigger, d.rule, d.classifier, d.action, d.from_state, d.to_state, d.explanation
       from decisions d join invites i on i.uid=d.invite_uid where i.batch_id=$1 order by d.at, d.id`, [id])).rows;
  }
  return out;
}
