// Pure helpers that turn the existing API responses into what the interface shows. No network, no writes.

export interface BatchRow {
  id: string; created_at: string; mode: "close_fast" | "save_money"; uploader_email: string | null; target_slots: number | null;
  deadline_at: string; status: "RUNNING" | "DONE"; summary_sent_at: string | null; source_filename: string | null;
  time_offset_seconds: number; invite_count: number; closed_count: number;
}
export interface InviteRow {
  uid: string; batch_id: string; invite_id: string; creator_id: string; creator_name: string; creator_email: string; niche: string | null;
  standard_fee: number; campaign: string; deliverables: string; post_deadline: string; manager_email: string; state: string;
  current_offer: number | null; final_fee: number | null; rounds: number; max_offered: boolean; highest_ask: number | null;
  opted_out: boolean; keen: boolean; reason: string | null; invited_at: string | null; first_reply_at: string | null; last_outbound_at: string | null; last_inbound_at: string | null;
  reminder_count: number; closed_at: string | null;
}
export interface MessageRow { id: string; invite_uid: string | null; batch_id: string; direction: "IN" | "OUT"; kind: string; to_email: string | null; from_email: string | null; subject: string | null; body_text: string | null; delivery: string | null; created_at: string }
export interface DecisionRow { id: string; invite_uid: string; invite_id: string; at: string; trigger: string; rule: string; classifier: any; action: string; from_state: string | null; to_state: string | null; explanation: string | null }
export interface Detail { batch: BatchRow; invites: InviteRow[]; messages: MessageRow[]; decisions: DecisionRow[] }

export const TERMINAL = ["CONFIRMED", "DECLINED", "NO_RESPONSE", "ESCALATED"];
export const virtualNow = (b: { time_offset_seconds: number }) => Date.now() + (b.time_offset_seconds || 0) * 1000;
export const campaignName = (d: Detail) => d.invites[0]?.campaign || d.batch.source_filename || "Untitled campaign";

export type NotifType = "reply" | "confirmed" | "negotiated" | "escalation" | "failure" | "complete" | "deadline";
export interface Notification { id: string; type: NotifType; title: string; detail: string; at: string; href: string }

export function deriveNotifications(details: Detail[]): Notification[] {
  const out: Notification[] = [];
  for (const d of details) {
    const byUid = new Map(d.invites.map((i) => [i.uid, i]));
    const camp = campaignName(d);
    for (const m of d.messages) {
      const inv = m.invite_uid ? byUid.get(m.invite_uid) : undefined;
      if (m.direction === "IN" && m.kind === "REPLY" && inv) out.push({ id: `reply:${m.id}`, type: "reply", title: `New reply from ${inv.creator_name}`, detail: `${inv.invite_id} · ${camp}`, at: m.created_at, href: `/campaigns/${d.batch.id}?invite=${inv.invite_id}` });
      if (m.direction === "OUT" && m.delivery === "FAILED") out.push({ id: `fail:${m.id}`, type: "failure", title: "Email delivery failed", detail: `${m.subject ?? m.kind}`, at: m.created_at, href: "/outbox?tab=failed" });
    }
    for (const x of d.decisions) {
      const inv = byUid.get(x.invite_uid);
      if (!inv) continue;
      if (x.to_state === "CONFIRMED") out.push({ id: `conf:${x.id}`, type: "confirmed", title: `${inv.creator_name} confirmed`, detail: `${inv.invite_id} · ${camp}`, at: x.at, href: `/campaigns/${d.batch.id}?invite=${inv.invite_id}` });
      else if (x.to_state === "ESCALATED") out.push({ id: `esc:${x.id}`, type: "escalation", title: `Escalation: ${inv.creator_name}`, detail: `${inv.invite_id} needs your decision`, at: x.at, href: `/escalations?batch=${d.batch.id}&invite=${inv.invite_id}` });
      else if (x.to_state === "DECLINED" && (x.rule === "R11" || x.rule === "R12")) out.push({ id: `neg:${x.id}`, type: "negotiated", title: "Negotiation completed", detail: `${inv.invite_id} closed without a deal`, at: x.at, href: `/negotiations?batch=${d.batch.id}&invite=${inv.invite_id}` });
    }
    if (d.batch.summary_sent_at) out.push({ id: `done:${d.batch.id}`, type: "complete", title: "Campaign complete", detail: `${camp}: summary sent`, at: d.batch.summary_sent_at, href: `/campaigns/${d.batch.id}` });
    else if (d.batch.status === "RUNNING") {
      const left = new Date(d.batch.deadline_at).getTime() - virtualNow(d.batch);
      if (left > 0 && left < 30 * 60 * 1000) out.push({ id: `dl:${d.batch.id}`, type: "deadline", title: "Deadline approaching", detail: `${camp}: ${Math.max(1, Math.round(left / 60000))} min left`, at: new Date().toISOString(), href: `/campaigns/${d.batch.id}` });
    }
  }
  return out.sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 40);
}

export interface IntegrationStatus { tone: "success" | "warning" | "neutral" | "danger"; label: string; detail: string }
/** Reads the email result of recent messages. It never reads configuration or secrets. */
export function deriveIntegration(details: Detail[]): IntegrationStatus {
  const out = details.flatMap((d) => d.messages).filter((m) => m.direction === "OUT").sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  if (!out.length) return { tone: "neutral", label: "No emails yet", detail: "Nothing has been sent from this workspace yet." };
  const failed = out.slice(0, 20).filter((m) => m.delivery === "FAILED").length;
  const sent = out.find((m) => m.delivery === "SENT");
  if (failed) return { tone: "danger", label: "Delivery problems", detail: `${failed} of the last ${Math.min(20, out.length)} emails failed to send.` };
  if (sent) return { tone: "success", label: "Sending live", detail: "Emails are being delivered through Gmail." };
  return { tone: "warning", label: "Test mode", detail: "Emails are stored but not delivered (log mode or test addresses only)." };
}

export interface SearchHit { key: string; kind: "Campaign" | "Creator" | "Invitation"; title: string; sub: string; href: string }
export function searchWorkspace(details: Detail[], q: string): SearchHit[] {
  const s = q.trim().toLowerCase();
  if (s.length < 2) return [];
  const hits: SearchHit[] = [];
  const seen = new Set<string>();
  for (const d of details) {
    const camp = campaignName(d);
    if (camp.toLowerCase().includes(s) || (d.batch.source_filename ?? "").toLowerCase().includes(s)) hits.push({ key: `c:${d.batch.id}`, kind: "Campaign", title: camp, sub: `${d.invites.length} creators`, href: `/campaigns/${d.batch.id}` });
    for (const i of d.invites) {
      const em = i.creator_email.toLowerCase();
      if ((i.creator_name.toLowerCase().includes(s) || em.includes(s)) && !seen.has(em)) { seen.add(em); hits.push({ key: `p:${em}`, kind: "Creator", title: i.creator_name, sub: i.creator_email, href: `/creators/${encodeURIComponent(i.creator_email)}` }); }
      if (i.invite_id.toLowerCase().includes(s)) hits.push({ key: `i:${d.batch.id}:${i.invite_id}`, kind: "Invitation", title: `${i.invite_id} · ${i.creator_name}`, sub: camp, href: `/campaigns/${d.batch.id}?invite=${i.invite_id}` });
    }
  }
  return hits.slice(0, 8);
}
