import { q } from "./db";
import { BATCH_COLS, INVITE_COLS, cleanInvite } from "./views";
import { vnow, type Batch } from "./engine";

const T = ["CONFIRMED", "DECLINED", "NO_RESPONSE", "ESCALATED"];

/** Everything the dashboard needs in one call. max_fee never leaves the server: only counts derived from it do. */
export async function dashboard(batchId: string) {
  const b = await q<Batch & Record<string, any>>(`select ${BATCH_COLS} from batches where id=$1`, [batchId]);
  const batch = b.rows[0];
  if (!batch) return null;
  const inv = (await q(`select ${INVITE_COLS}, (highest_ask > max_fee) as asked_above_max, (final_fee > max_fee) as above_max_deal from invites where batch_id=$1 order by invite_id`, [batchId])).rows;
  const now = vnow(batch);
  const closed = inv.filter((i) => T.includes(i.state));
  const confirmed = inv.filter((i) => i.state === "CONFIRMED");
  const escalated = inv.filter((i) => i.state === "ESCALATED");

  const quotes = (await q<{ invite_uid: string; body_text: string }>(
    `select distinct on (invite_uid) invite_uid, body_text from messages where batch_id=$1 and direction='IN' and kind='REPLY' order by invite_uid, created_at desc`, [batchId])).rows;
  const quoteOf = Object.fromEntries(quotes.map((x) => [x.invite_uid, x.body_text]));

  const declines: Record<string, number> = { CREATOR_DECLINED: 0, ABOVE_MAX: 0, UNCLEAR_TWICE: 0, ROUND_LIMIT: 0, OPTED_OUT: 0 };
  for (const i of inv) if (i.state === "DECLINED" && i.reason in declines) declines[i.reason]++;

  const savings = confirmed.reduce((s, i) => s + Math.max(0, Number(i.highest_ask ?? 0) - Number(i.final_fee ?? 0)), 0);
  const cycle = batch.summary_sent_at ? Math.round((new Date(batch.summary_sent_at).getTime() - new Date(batch.created_at).getTime()) / 1000) : null;

  const hist = (await q(
    `select h.* from creator_history h where h.email in (select lower(creator_email) from invites where batch_id=$1)`, [batchId])).rows;
  const scorecard = inv.map((i) => {
    const h = hist.find((x: any) => x.email === i.creator_email.toLowerCase());
    const replies = Number(h?.replies_total ?? 0), invites = Number(h?.invites_total ?? 0);
    return {
      invite_id: i.invite_id, creator_name: i.creator_name, email: i.creator_email,
      avg_reply_seconds: replies ? Math.round(Number(h.reply_seconds_total) / replies) : null,
      accept_rate: invites ? Number(h.confirmed_total) / invites : null,
      avg_ask_ratio: Number(h?.ask_count ?? 0) ? Number(h.ask_ratio_sum) / Number(h.ask_count) : null,
      escalations: Number(h?.escalated_total ?? 0), repeat: invites > 1,
    };
  });
  const askers = scorecard.filter((s) => s.avg_ask_ratio !== null);
  const fee_drift = { creators_who_asked: askers.length, share_above_standard: askers.length ? askers.filter((s) => (s.avg_ask_ratio as number) > 1).length / askers.length : 0 };

  const strip = ({ asked_above_max, above_max_deal, ...r }: any) => ({ ...cleanInvite(r), keen: r.keen });
  return {
    ok: true,
    batch: { ...batch, now: now.toISOString() },
    progress: { total: inv.length, closed: closed.length, confirmed: confirmed.length, target_slots: batch.target_slots },
    invites: inv.map(strip),
    needs_you: escalated.map((i) => ({ invite_id: i.invite_id, creator_name: i.creator_name, topics: String(i.reason ?? "").split(",").filter(Boolean), quote: quoteOf[i.uid] ?? "", manager_email: i.manager_email })),
    roi: {
      handled_automatically: inv.length - escalated.length, manager_touches: escalated.length, cycle_seconds: cycle,
      deals_above_max: inv.filter((i) => i.above_max_deal).length, negotiation_savings: savings,
      asked_above_max: inv.filter((i) => i.asked_above_max).length, invites: inv.length,
    },
    declines, scorecard, fee_drift,
  };
}
