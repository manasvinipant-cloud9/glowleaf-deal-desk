import { classifyReply } from "./classify";
import { compose, subjectFor, type CreatorKind, type Facts } from "./compose";
import { cfg } from "./config";
import { q, withTx, type Q } from "./db";
import { gmailConfigured, gmailGet, gmailListUnread, gmailMarkRead } from "./gmail";
import { deliver } from "./mail";
import { claimEvent, enqueue, finishEvent } from "./queue";
import { decide, isTerminal, type Classification, type Decision } from "./rules";
import { formatSummary, summaryLines } from "./summary";
import { firstName, stripQuoted } from "./text";
import { extractFee, inr } from "./money";
import { isEmail, type ValidationError, type ValidationResult } from "./validate";

const n = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));
const OPEN = ["INVITED", "NEGOTIATING", "CLARIFYING"];

export interface Batch {
  id: string; mode: "close_fast" | "save_money"; deadline_at: string; reminder_after_seconds: number;
  give_up_after_seconds: number; status: string; summary_sent_at: string | null; time_offset_seconds: number; target_slots: number | null;
}
export interface Invite {
  uid: string; batch_id: string; invite_id: string; creator_id: string; creator_name: string; creator_email: string; niche: string | null;
  standard_fee: string; max_fee: string; campaign: string; deliverables: string; post_deadline: string; manager_email: string; state: string;
  current_offer: string | null; final_fee: string | null; rounds: number; clarify_count: number; reminder_count: number;
  max_offered: boolean; mid_counter_used: boolean; highest_ask: string | null; opted_out: boolean; keen: boolean; reason: string | null;
  invited_at: string | null; first_reply_at: string | null; last_outbound_at: string | null; last_inbound_at: string | null;
}

export const vnow = (b: Pick<Batch, "time_offset_seconds">) => new Date(Date.now() + n(b.time_offset_seconds) * 1000);
async function getBatch(id: string, qq: Q | null = null): Promise<Batch | null> {
  const r = await (qq ?? { query: q }).query<Batch>("select * from batches where id=$1", [id]);
  return r.rows[0] ?? null;
}

// ---------- history (creator scorecard) ----------
async function bump(qq: Q, email: string, f: Partial<Record<"invites_total" | "replies_total" | "reply_seconds_total" | "confirmed_total" | "declined_total" | "escalated_total" | "ask_ratio_sum" | "ask_count", number>>) {
  const cols = Object.keys(f);
  await qq.query(
    `insert into creator_history (email, ${cols.join(",")}) values ($1, ${cols.map((_, i) => `$${i + 2}`).join(",")})
     on conflict (email) do update set ${cols.map((c) => `${c} = coalesce(creator_history.${c},0) + excluded.${c}`).join(",")}`,
    [email.toLowerCase(), ...cols.map((c) => (f as any)[c])]);
}
async function logDecision(qq: Q, inviteUid: string, trigger: string, rule: string, action: string, from: string | null, to: string | null, explanation: string, classifier?: unknown) {
  await qq.query(
    "insert into decisions (invite_uid,trigger,rule,classifier,action,from_state,to_state,explanation) values ($1,$2,$3,$4,$5,$6,$7,$8)",
    [inviteUid, trigger, rule, classifier ? JSON.stringify(classifier) : null, action, from, to, explanation]);
}

// ---------- sending ----------
function facts(inv: Invite, fee: number | null): Facts {
  return { inviteId: inv.invite_id, creatorName: inv.creator_name, niche: inv.niche ?? "", campaign: inv.campaign, deliverables: inv.deliverables, deadline: inv.post_deadline, fee, maxFee: n(inv.max_fee) };
}
async function threadHeaders(inviteUid: string) {
  const r = await q<{ message_id_header: string }>("select message_id_header from messages where invite_uid=$1 and message_id_header is not null order by created_at", [inviteUid]);
  const ids = r.rows.map((x) => x.message_id_header);
  return { inReplyTo: ids.length ? ids[ids.length - 1] : null, references: ids.length ? ids.join(" ") : null };
}

/** Compose, guard and send one email to a creator. A fee above max_fee is never sent. */
export async function sendToCreator(inv: Invite, batch: Batch, kind: CreatorKind, fee: number | null, now: Date) {
  if (inv.opted_out) return null;
  if (fee !== null && fee > n(inv.max_fee)) { console.error("blocked: fee above max", inv.invite_id); return null; }
  const f = facts(inv, kind === "DECLINE" || kind === "HOLDING" ? null : fee);
  const c = await compose(kind, f);
  if (c.guardRule) console.log(`guard ${c.guardRule} ${inv.invite_id} ${kind}`);
  const th = await threadHeaders(inv.uid);
  const res = await deliver({ to: inv.creator_email, subject: subjectFor(kind, f), text: c.body, kind, inviteUid: inv.uid, batchId: batch.id, now, ...th });
  await q("update invites set last_outbound_at=$2 where uid=$1", [inv.uid, now.toISOString()]);
  return res;
}

async function sendEscalation(inv: Invite, batch: Batch, quote: string, topics: string[], now: Date) {
  const body = [
    `Creator: ${inv.creator_name}${inv.niche ? ` (${inv.niche})` : ""}`,
    `Campaign: ${inv.campaign}`,
    `Deliverables: ${inv.deliverables}, post by ${inv.post_deadline}`,
    ``,
    `What the creator wrote:`,
    `"${quote.slice(0, 600)}"`,
    ``,
    `Topics outside the brief: ${topics.join(", ")}`,
    `The brief covers only a fee for the deliverables above. We have neither agreed to nor refused these topics.`,
    ``,
    `Fee on file: ${inr(n(inv.standard_fee))}`,
    `Fee on the table: ${inr(n(inv.current_offer ?? inv.standard_fee))}`,
    ``,
    `Suggested options:`,
    `1. Approve the extra ask and reply to the creator yourself.`,
    `2. Decline the extra ask and offer the original deliverables only.`,
    `3. Counter with different terms.`,
    ``,
    `This invite is now closed in the system (ESCALATED). Nothing further will be sent to the creator unless you reply.`,
  ].join("\n");
  await deliver({ to: inv.manager_email, subject: `ESCALATION [${inv.invite_id}]`, text: body, kind: "ESCALATION", inviteUid: inv.uid, batchId: batch.id, now });
}

export async function sendFileProblem(uploaderEmail: string | undefined, errors: ValidationError[], extra: string[] = []) {
  const to = new Set<string>(extra);
  if (uploaderEmail && isEmail(uploaderEmail)) to.add(uploaderEmail.trim().toLowerCase());
  if (!to.size) return;
  const body = ["Your Glowleaf creator file could not be used, so nothing was sent to any creator.", "", "What to fix:",
    ...errors.map((e) => `- ${e.message}`), "", "Fix the file and upload it again."].join("\n");
  for (const t of to) await deliver({ to: t, subject: "Glowleaf upload problem: nothing was sent", text: body, kind: "ERROR" });
}

// ---------- upload ----------
export async function startBatch(v: ValidationResult, fields: Record<string, string>, filename: string) {
  const c = cfg();
  const mode = fields.mode === "save_money" ? "save_money" : "close_fast";
  const uploader = fields.uploader_email && isEmail(fields.uploader_email) ? fields.uploader_email.trim().toLowerCase() : null;
  const slots = Number.isInteger(Number(fields.target_slots)) && Number(fields.target_slots) > 0 ? Number(fields.target_slots) : null;
  const pos = (k: string, d: number) => (c.allowTimingOverride && fields[k] && Number(fields[k]) > 0 ? Number(fields[k]) : d);
  const reminder = pos("reminder_after_seconds", c.reminderAfter);
  const giveUp = pos("give_up_after_seconds", c.giveUpAfter);
  const deadlineSecs = pos("deadline_seconds", c.summaryDeadline);

  const batchId = await withTx(async (t) => {
    const b = await t.query<{ id: string }>(
      `insert into batches (mode,uploader_email,target_slots,deadline_at,reminder_after_seconds,give_up_after_seconds,source_filename)
       values ($1,$2,$3, now() + ($4 || ' seconds')::interval, $5,$6,$7) returning id`,
      [mode, uploader, slots, String(deadlineSecs), reminder, giveUp, filename.slice(0, 200)]);
    const id = b.rows[0].id;
    for (const i of v.invites) {
      await t.query(
        `insert into invites (batch_id,invite_id,creator_id,creator_name,creator_email,niche,standard_fee,max_fee,campaign,deliverables,post_deadline,manager_email,current_offer)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$7)`,
        [id, i.invite_id, i.creator_id, i.creator.name, i.creator.email, i.creator.niche, i.creator.standard_fee, i.creator.max_fee, i.campaign, i.deliverables, i.post_deadline, i.manager_email]);
    }
    return id;
  });

  const evId = await enqueue("PROCESS_UPLOAD", { batch_id: batchId }, true);
  try { await sendInvites(batchId); await finishEvent(evId, true); }
  catch (e) { console.error("sendInvites failed", (e as Error).message); await finishEvent(evId, false); await enqueue("PROCESS_UPLOAD", { batch_id: batchId }); }
  await dispatchWorker();
  const batch = (await getBatch(batchId))!;
  const inv = await q<{ invite_id: string; state: string }>("select invite_id, state from invites where batch_id=$1 order by invite_id", [batchId]);
  return { batch_id: batchId, deadline_at: new Date(batch.deadline_at).toISOString(), invites: inv.rows };
}

/** Idempotent: each PENDING invite is claimed with a compare-and-set before its email goes out. */
export async function sendInvites(batchId: string) {
  const batch = await getBatch(batchId);
  if (!batch) return;
  const pending = await q<Invite>("select * from invites where batch_id=$1 and state='PENDING' order by invite_id", [batchId]);
  const now = vnow(batch);
  const work = async (row: Invite) => {
    const claimed = await q<Invite>(
      "update invites set state='INVITED', invited_at=$2, current_offer=standard_fee where uid=$1 and state='PENDING' returning *", [row.uid, now.toISOString()]);
    const inv = claimed.rows[0];
    if (!inv) return;
    await bump({ query: q } as Q, inv.creator_email, { invites_total: 1 });
    await logDecision({ query: q } as Q, inv.uid, "UPLOAD", "B1", "INVITE", "PENDING", "INVITED", `Invite sent at the standard fee of ${inr(n(inv.standard_fee))}.`);
    await sendToCreator(inv, batch, "INVITE", n(inv.standard_fee), now);
  };
  for (let i = 0; i < pending.rows.length; i += 5) await Promise.all(pending.rows.slice(i, i + 5).map(work));
}

// ---------- inbound replies ----------
export interface InboundInput {
  from: string; subject: string; text: string; html?: string; message_id?: string | null; in_reply_to?: string | null;
  references?: string | null; batch_id?: string | null; provider_id?: string | null;
}
export interface InboundResult { ok: boolean; duplicate?: boolean; matched_invite: string | null; batch_id?: string | null; state_after: string | null; action: string; rule?: string }

const TAG = /\[(INV-[A-Za-z0-9_-]+)\]/i;
export const parseFrom = (from: string) => (/<([^>]+)>/.exec(from)?.[1] ?? from).trim().toLowerCase();

async function matchInvite(i: InboundInput): Promise<Invite | null> {
  const email = parseFrom(i.from);
  const scope = i.batch_id ? " and batch_id=$2" : "";
  const sp = (...base: unknown[]) => (i.batch_id ? [...base, i.batch_id] : base);
  const ids = [i.in_reply_to, ...(i.references ? i.references.split(/\s+/) : [])].filter(Boolean) as string[];
  if (ids.length) {
    const r = await q<Invite>(
      `select i.* from messages m join invites i on i.uid=m.invite_uid
       where m.direction='OUT' and m.message_id_header = any($1) ${i.batch_id ? "and i.batch_id=$2" : ""}
       order by m.created_at desc limit 1`, i.batch_id ? [ids, i.batch_id] : [ids]);
    if (r.rows[0]) return r.rows[0];
  }
  const tag = TAG.exec(i.subject || "")?.[1]?.toUpperCase();
  if (tag) {
    const r = await q<Invite>(
      `select i.* from invites i join batches b on b.id=i.batch_id
       where upper(i.invite_id)=$1 and lower(i.creator_email)=$${i.batch_id ? 3 : 2}${i.batch_id ? " and i.batch_id=$2" : ""}
       order by (i.state in ('CONFIRMED','DECLINED','NO_RESPONSE','ESCALATED')), b.created_at desc limit 1`,
      i.batch_id ? [tag, i.batch_id, email] : [tag, email]);
    if (r.rows[0]) return r.rows[0];
  }
  const open = await q<Invite>(`select * from invites where lower(creator_email)=$1 and state in ('INVITED','NEGOTIATING','CLARIFYING')${scope}`, sp(email));
  if (open.rows.length === 1) return open.rows[0];
  return null;
}

export async function handleInbound(input: InboundInput): Promise<InboundResult> {
  const providerId = input.provider_id ?? input.message_id ?? null;
  if (providerId) {
    const ins = await q("insert into processed_webhooks (provider_id) values ($1) on conflict do nothing returning provider_id", [providerId]);
    if (!ins.rows.length) return { ok: true, duplicate: true, matched_invite: null, state_after: null, action: "DUPLICATE" };
  }
  try {
    return await processInbound(input);
  } catch (e) {
    console.error("inbound failed", (e as Error).message);
    if (providerId) await q("delete from processed_webhooks where provider_id=$1", [providerId]).catch(() => {});
    await enqueue("PROCESS_REPLY", input).catch(() => {});
    throw e;
  }
}

async function processInbound(i: InboundInput): Promise<InboundResult> {
  const email = parseFrom(i.from);
  const inv0 = await matchInvite(i);
  const store = (inviteUid: string | null, batchId: string | null, kind: string, now: Date) =>
    q(`insert into messages (invite_uid,batch_id,direction,kind,to_email,from_email,subject,body_text,body_html,message_id_header,provider_id,delivery,created_at)
       values ($1,$2,'IN',$3,$4,$5,$6,$7,$8,$9,$10,'RECEIVED',$11)`,
      [inviteUid, batchId, kind, null, email, (i.subject || "").slice(0, 300), (i.text || "").slice(0, 20000), i.html?.slice(0, 40000) ?? null, i.message_id ?? null, i.provider_id ?? null, now.toISOString()]);

  if (!inv0) {
    await store(null, i.batch_id ?? null, "UNMATCHED", new Date());
    return { ok: true, matched_invite: null, state_after: null, action: "UNMATCHED" };
  }
  const batch = (await getBatch(inv0.batch_id))!;
  const now = vnow(batch);
  await store(inv0.uid, batch.id, "REPLY", now);

  if (isTerminal(inv0.state)) {
    await logDecision({ query: q } as Q, inv0.uid, "REPLY", "NOOP", "IGNORED", inv0.state, inv0.state, "The invite was already closed, so the reply was logged and nothing was sent.");
    return { ok: true, matched_invite: inv0.invite_id, batch_id: batch.id, state_after: inv0.state, action: "IGNORED", rule: "NOOP" };
  }

  const text = stripQuoted(i.text || "");
  const { cls, source } = await classifyReply(text, n(inv0.current_offer ?? inv0.standard_fee));

  type Out = { d: Decision; inv: Invite } | null;
  const out: Out = await withTx(async (t) => {
    const lock = await t.query<Invite>("select * from invites where uid=$1 for update", [inv0.uid]);
    const inv = lock.rows[0];
    if (!inv || isTerminal(inv.state)) return null;
    const hist = await t.query<{ replies_total: number; reply_seconds_total: string }>("select replies_total, reply_seconds_total from creator_history where email=$1", [inv.creator_email.toLowerCase()]);
    const sinceOut = inv.last_outbound_at ? (now.getTime() - new Date(inv.last_outbound_at).getTime()) / 1000 : Infinity;
    const h = hist.rows[0];
    const histFast = !!h && n(h.replies_total) > 0 && n(h.reply_seconds_total) / n(h.replies_total) <= cfg().keenSeconds;
    const keen = sinceOut <= cfg().keenSeconds || histFast;

    let d = decide({
      state: inv.state as any, current_offer: n(inv.current_offer ?? inv.standard_fee), standard_fee: n(inv.standard_fee), max_fee: n(inv.max_fee),
      rounds: inv.rounds, clarify_count: inv.clarify_count, max_offered: inv.max_offered, mid_counter_used: inv.mid_counter_used, highest_ask: inv.highest_ask === null ? null : n(inv.highest_ask),
    }, cls, { mode: batch.mode, keen, maxRounds: cfg().maxRounds });

    // Hard assertion: nothing above max ever closes or is offered.
    if (d.fee !== undefined && d.fee > n(inv.max_fee)) {
      d = { rule: "ASSERT", action: "ESCALATE", newState: "ESCALATED", email: "ESCALATION", reason: "FEE_ABOVE_MAX_ASSERTION", patch: {}, explanation: "A safety check found a fee above the approved limit, so nothing was agreed and the manager was asked to review." };
    }

    const terminal = d.newState !== null && isTerminal(d.newState);
    const sets: string[] = ["last_inbound_at=$2", "keen=$3"];
    const params: unknown[] = [inv.uid, now.toISOString(), keen];
    const set = (col: string, val: unknown) => { params.push(val); sets.push(`${col}=$${params.length}`); };
    if (!inv.first_reply_at) set("first_reply_at", now.toISOString());
    if (d.newState) set("state", d.newState);
    for (const [k, v] of Object.entries(d.patch)) set(k, v);
    if (d.rule === "R1") set("opted_out", true);
    if (d.reason) set("reason", d.reason);
    if (d.newState === "CONFIRMED") set("final_fee", d.fee);
    if (terminal) set("closed_at", now.toISOString());
    if (cls.price_stance === "PROPOSES_FEE" && cls.proposed_fee_inr) set("highest_ask", Math.max(n(inv.highest_ask), cls.proposed_fee_inr));
    await t.query(`update invites set ${sets.join(",")} where uid=$1`, params);

    await logDecision(t, inv.uid, "REPLY", d.rule, d.action, inv.state, d.newState ?? inv.state, d.explanation, { ...cls, source });
    const hist2: Parameters<typeof bump>[2] = { replies_total: 1, reply_seconds_total: Math.max(0, Math.round(sinceOut === Infinity ? 0 : sinceOut)) };
    if (cls.price_stance === "PROPOSES_FEE" && cls.proposed_fee_inr) { hist2.ask_ratio_sum = cls.proposed_fee_inr / n(inv.standard_fee); hist2.ask_count = 1; }
    if (d.newState === "CONFIRMED") hist2.confirmed_total = 1;
    if (d.newState === "DECLINED") hist2.declined_total = 1;
    if (d.newState === "ESCALATED") hist2.escalated_total = 1;
    await bump(t, inv.creator_email, hist2);
    return { d, inv: { ...inv, ...Object.fromEntries(Object.entries(d.patch)), state: d.newState ?? inv.state, opted_out: d.rule === "R1" ? true : inv.opted_out } as Invite };
  });

  if (!out) return { ok: true, matched_invite: inv0.invite_id, batch_id: batch.id, state_after: (await currentState(inv0.uid)), action: "IGNORED", rule: "NOOP" };
  const { d, inv } = out;

  switch (d.email) {
    case "COUNTER": case "CLARIFY": case "CONFIRM":
      await sendToCreator(inv, batch, d.email, d.fee ?? n(inv.current_offer ?? inv.standard_fee), now); break;
    case "DECLINE":
      await sendToCreator(inv, batch, "DECLINE", null, now); break;
    case "ESCALATION":
      await sendEscalation(inv, batch, cls.justification_quote || text, String(d.reason).split(","), now);
      if (cfg().sendHoldingNote) await sendToCreator(inv, batch, "HOLDING", null, now);
      break;
  }
  await maybeSendSummary(batch.id);
  return { ok: true, matched_invite: inv.invite_id, batch_id: batch.id, state_after: await currentState(inv.uid), action: d.action, rule: d.rule };
}
async function currentState(uid: string) {
  return (await q<{ state: string }>("select state from invites where uid=$1", [uid])).rows[0]?.state ?? null;
}

// ---------- timers ----------
export interface TickOpts { fastForwardSeconds?: number; batchId?: string }
export async function tick(o: TickOpts = {}) {
  const c = cfg();
  if (o.fastForwardSeconds && o.fastForwardSeconds > 0 && c.allowTimeTravel) {
    await q(`update batches set time_offset_seconds = time_offset_seconds + $1 where status='RUNNING' ${o.batchId ? "and id=$2" : ""}`,
      o.batchId ? [Math.round(o.fastForwardSeconds), o.batchId] : [Math.round(o.fastForwardSeconds)]);
  }
  let polled = 0;
  try { polled = await pollInbox(); } catch (e) { console.error("inbox poll failed", (e as Error).message); }
  const batches = await q<Batch>(`select * from batches where status='RUNNING' ${o.batchId ? "and id=$1" : ""}`, o.batchId ? [o.batchId] : []);
  const stats = { replies_polled: polled, reminders: 0, no_response: 0, summaries: 0 };
  for (const b of batches.rows) {
    const now = vnow(b);
    await sendInvites(b.id); // finishes anything a crashed upload left PENDING
    stats.reminders += await sendReminders(b, now);
    stats.no_response += await giveUpAndSweep(b, now);
    if (await maybeSendSummary(b.id)) stats.summaries++;
  }
  return { ok: true, batches: batches.rows.length, ...stats };
}

async function sendReminders(b: Batch, now: Date): Promise<number> {
  const due = new Date(now.getTime() - b.reminder_after_seconds * 1000).toISOString();
  const cand = await q<Invite>(
    `select * from invites where batch_id=$1 and state = any($2) and reminder_count=0 and not opted_out
     and last_outbound_at <= $3 and (last_inbound_at is null or last_inbound_at < last_outbound_at)`, [b.id, OPEN, due]);
  let sent = 0;
  for (const row of cand.rows) {
    const cas = await q<Invite>(
      "update invites set reminder_count=1, reminder_sent_at=$2, last_outbound_at=$2 where uid=$1 and reminder_count=0 and state = any($3) returning *", [row.uid, now.toISOString(), OPEN]);
    const inv = cas.rows[0];
    if (!inv) continue;
    await logDecision({ query: q } as Q, inv.uid, "TIMER", "R13", "REMINDER", inv.state, inv.state, "No reply for a while, so we sent one reminder.");
    await sendToCreator(inv, b, "REMINDER", n(inv.current_offer ?? inv.standard_fee), now);
    sent++;
  }
  return sent;
}

async function closeNoResponse(b: Batch, rows: Invite[], now: Date, rule: string, reason: string, why: string): Promise<number> {
  let closed = 0;
  for (const row of rows) {
    const cas = await q<Invite>(
      "update invites set state='NO_RESPONSE', reason=$2, closed_at=$3 where uid=$1 and state = any($4) returning *", [row.uid, reason, now.toISOString(), OPEN]);
    if (!cas.rows[0]) continue;
    await logDecision({ query: q } as Q, row.uid, "TIMER", rule, "NO_RESPONSE", row.state, "NO_RESPONSE", why);
    closed++;
  }
  return closed;
}

async function giveUpAndSweep(b: Batch, now: Date): Promise<number> {
  const due = new Date(now.getTime() - b.give_up_after_seconds * 1000).toISOString();
  const quiet = await q<Invite>(
    `select * from invites where batch_id=$1 and state = any($2) and reminder_count>=1
     and last_outbound_at <= $3 and (last_inbound_at is null or last_inbound_at < last_outbound_at)`, [b.id, OPEN, due]);
  let total = await closeNoResponse(b, quiet.rows, now, "R14", "NO_REPLY_AFTER_REMINDER", "Still silent after the reminder, so we marked it NO_RESPONSE and will not contact the creator again.");
  if (now.getTime() >= new Date(b.deadline_at).getTime()) {
    const left = await q<Invite>("select * from invites where batch_id=$1 and state = any($2)", [b.id, ["PENDING", ...OPEN]]);
    total += await closeNoResponse(b, left.rows, now, "R15", "DEADLINE", "The two-hour window ended, so this invite was marked NO_RESPONSE.");
  }
  return total;
}

/** Sends the single summary exactly once: the compare-and-set on summary_sent_at picks one winner. */
export async function maybeSendSummary(batchId: string): Promise<boolean> {
  const open = await q("select 1 from invites where batch_id=$1 and state not in ('CONFIRMED','DECLINED','NO_RESPONSE','ESCALATED') limit 1", [batchId]);
  if (open.rows.length) return false;
  const b = await getBatch(batchId);
  if (!b) return false;
  const now = vnow(b);
  const win = await q("update batches set summary_sent_at=$2, status='DONE' where id=$1 and summary_sent_at is null returning id", [batchId, now.toISOString()]);
  if (!win.rows.length) return false;
  const body = formatSummary(await summaryLines(batchId));
  const mgrs = await q<{ manager_email: string }>("select distinct manager_email from invites where batch_id=$1 order by manager_email", [batchId]);
  for (const m of mgrs.rows) await deliver({ to: m.manager_email, subject: "Creator outreach summary", text: body, kind: "SUMMARY", batchId, now });
  return true;
}

// ---------- worker (GitHub Actions) ----------
/** Reads new replies from the Gmail inbox (OAuth) and runs each through the same path as /api/inbound. */
export async function pollInbox(): Promise<number> {
  if (cfg().emailMode !== "live" || !gmailConfigured()) return 0;
  let handled = 0;
  for (const id of await gmailListUnread()) {
    const seen = await q("select 1 from processed_webhooks where provider_id=$1", [`gmail:${id}`]);
    if (seen.rows.length) { await gmailMarkRead(id).catch(() => {}); continue; }
    const m = await gmailGet(id);
    // Our own outbound mail can land in this inbox (a creator who is the sender, or the manager copy): never treat it as a reply.
    if (m.messageId && (await q("select 1 from messages where direction='OUT' and message_id_header=$1 limit 1", [m.messageId])).rows.length) {
      await q("insert into processed_webhooks (provider_id) values ($1) on conflict do nothing", [`gmail:${id}`]);
      await gmailMarkRead(id).catch(() => {});
      continue;
    }
    const refs = [m.inReplyTo, ...(m.references ? m.references.split(/\s+/) : [])].filter(Boolean) as string[];
    const ours = /\[INV-[A-Za-z0-9_-]+\]/i.test(m.subject) || (refs.length > 0 && (await q("select 1 from messages where direction='OUT' and message_id_header = any($1) limit 1", [refs])).rows.length > 0);
    if (!ours) { await q("insert into processed_webhooks (provider_id) values ($1) on conflict do nothing", [`gmail:${id}`]); continue; }
    try {
      await handleInbound({ from: m.from, subject: m.subject, text: m.text, html: m.html, message_id: m.messageId, in_reply_to: m.inReplyTo, references: m.references, provider_id: `gmail:${id}` });
      await gmailMarkRead(id);
      handled++;
    } catch (e) { console.error("inbox message failed", id, (e as Error).message); }
  }
  return handled;
}

export async function dispatchWorker() {
  const c = cfg();
  if (c.processingMode !== "hybrid" || !c.githubRepo || !c.githubToken) return;
  try {
    await Promise.race([
      fetch(`https://api.github.com/repos/${c.githubRepo}/dispatches`, {
        method: "POST",
        headers: { accept: "application/vnd.github+json", authorization: `Bearer ${c.githubToken}`, "x-github-api-version": "2022-11-28", "content-type": "application/json" },
        body: JSON.stringify({ event_type: "process" }),
      }),
      new Promise((r) => setTimeout(r, 2000)),
    ]);
  } catch { /* the schedule and the external pinger are the backup */ }
}

/** Drain queued events, then run timers. Used by scripts/run-engine.ts. Logs ids and counts only. */
export async function runWorker() {
  let processed = 0;
  for (;;) {
    const ev = await claimEvent();
    if (!ev) break;
    try {
      if (ev.type === "PROCESS_UPLOAD") await sendInvites(ev.payload.batch_id);
      else if (ev.type === "PROCESS_REPLY") await handleInbound(ev.payload);
      else if (ev.type === "TICK") await tick();
      await finishEvent(ev.id, true);
    } catch (e) {
      console.error("event failed", ev.id, ev.type, (e as Error).message);
      await finishEvent(ev.id, false);
    }
    processed++;
  }
  const t = await tick();
  return { processed, ...t };
}

export { extractFee, firstName };
