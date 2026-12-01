// Everything here is computed from the real API responses. Nothing is hard-coded.
import { TERMINAL, campaignName, type Detail, type InviteRow } from "./derive";

export type RangeKey = "today" | "7d" | "30d" | "custom";
export type CampaignScope = "all" | "active" | "completed" | "archived" | string; // or a batch id
export interface Scope { range: RangeKey; from: string; to: string; campaign: CampaignScope }

export const DEFAULT_SCOPE: Scope = { range: "30d", from: "", to: "", campaign: "all" };
export const RANGE_LABEL: Record<RangeKey, string> = { today: "Today", "7d": "Last 7 days", "30d": "Last 30 days", custom: "Custom range" };
const DAY = 86400000;
const ARCHIVE_AFTER = 30 * DAY;

export function rangeBounds(s: Scope): [number, number] {
  const now = Date.now();
  if (s.range === "today") { const d = new Date(); d.setHours(0, 0, 0, 0); return [d.getTime(), now + DAY]; }
  if (s.range === "7d") return [now - 7 * DAY, now + DAY];
  if (s.range === "30d") return [now - 30 * DAY, now + DAY];
  const f = s.from ? new Date(s.from + "T00:00:00").getTime() : 0;
  const t = s.to ? new Date(s.to + "T23:59:59").getTime() : now + DAY;
  return [f, t];
}

export const isArchived = (d: Detail) => d.batch.status === "DONE" && !!d.batch.summary_sent_at && Date.now() - new Date(d.batch.summary_sent_at).getTime() > ARCHIVE_AFTER;
export const campaignStatus = (d: Detail): "Running" | "Completed" | "Archived" => (isArchived(d) ? "Archived" : d.batch.status === "DONE" ? "Completed" : "Running");

export function filterDetails(details: Detail[], s: Scope): Detail[] {
  const [from, to] = rangeBounds(s);
  return details.filter((d) => {
    const t = new Date(d.batch.created_at).getTime();
    if (t < from || t > to) return false;
    if (s.campaign === "all") return true;
    if (s.campaign === "active") return d.batch.status === "RUNNING";
    if (s.campaign === "completed") return d.batch.status === "DONE" && !isArchived(d);
    if (s.campaign === "archived") return isArchived(d);
    return d.batch.id === s.campaign;
  });
}

export const PENDING_STATES = ["PENDING", "INVITED", "NEGOTIATING", "CLARIFYING"];
const count = (inv: InviteRow[], ...st: string[]) => inv.filter((i) => st.includes(i.state)).length;

export interface CampaignRow {
  id: string; name: string; invited: number; confirmed: number; pending: number; escalated: number; declined: number; noResponse: number;
  closed: number; status: string; deadline: string; fees: number; createdAt: string; mode: string; target: number | null;
}
/** Same-named campaigns (the same file uploaded twice) get their upload time appended so they can be told apart. */
export function uniqueNames(details: Detail[]): Map<string, string> {
  const count = new Map<string, number>();
  for (const d of details) count.set(campaignName(d), (count.get(campaignName(d)) ?? 0) + 1);
  return new Map(details.map((d) => {
    const n = campaignName(d);
    return [d.batch.id, (count.get(n) ?? 0) > 1 ? `${n} · ${new Date(d.batch.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", second: "2-digit" })}` : n];
  }));
}

export function campaignRow(d: Detail, label?: string): CampaignRow {
  const inv = d.invites;
  return {
    id: d.batch.id, name: label ?? campaignName(d), invited: inv.length, confirmed: count(inv, "CONFIRMED"), pending: count(inv, ...PENDING_STATES),
    escalated: count(inv, "ESCALATED"), declined: count(inv, "DECLINED"), noResponse: count(inv, "NO_RESPONSE"),
    closed: inv.filter((i) => TERMINAL.includes(i.state)).length, status: campaignStatus(d), deadline: d.batch.deadline_at,
    fees: inv.reduce((s, i) => s + (i.state === "CONFIRMED" ? i.final_fee ?? 0 : 0), 0), createdAt: d.batch.created_at, mode: d.batch.mode, target: d.batch.target_slots,
  };
}

export interface FeedItem { id: string; at: string; kind: "invite" | "reply" | "deal" | "reminder" | "escalation"; text: string; sub: string; href: string }
export interface Overview {
  campaigns: number; active: number; contacted: number; confirmed: number; pending: number; escalated: number; declined: number; noResponse: number;
  committed: number; savings: number;
  rows: CampaignRow[];
  response: { label: string; value: number; tone: string }[];
  outcomes: { label: string; value: number; tone: string }[];
  negotiated: { name: string; requested: number; agreed: number }[];
  activity: { t: number; n: number }[];
  feed: FeedItem[];
}

export function computeOverview(all: Detail[]): Overview {
  const names = uniqueNames(all);
  const rows = all.map((d) => campaignRow(d, names.get(d.batch.id)));
  const inv = all.flatMap((d) => d.invites);
  const confirmed = inv.filter((i) => i.state === "CONFIRMED");
  const savings = confirmed.reduce((s, i) => s + Math.max(0, (i.highest_ask ?? 0) - (i.final_fee ?? 0)), 0);
  const c = (...st: string[]) => count(inv, ...st);

  const outcomes = [
    { label: "Confirmed at standard fee", value: confirmed.filter((i) => (i.final_fee ?? 0) <= i.standard_fee).length, tone: "success" },
    { label: "Confirmed after negotiation", value: confirmed.filter((i) => (i.final_fee ?? 0) > i.standard_fee).length, tone: "sage" },
    { label: "Declined above approved fee", value: inv.filter((i) => i.state === "DECLINED" && i.reason === "ABOVE_MAX").length, tone: "danger" },
    { label: "Declined, other reasons", value: inv.filter((i) => i.state === "DECLINED" && i.reason !== "ABOVE_MAX").length, tone: "neutral" },
    { label: "Escalated to you", value: c("ESCALATED"), tone: "warning" },
    { label: "No response", value: c("NO_RESPONSE"), tone: "info" },
  ];

  const negotiated = all.map((d) => {
    const n = d.invites.filter((i) => i.state === "CONFIRMED" && (i.highest_ask ?? 0) > (i.final_fee ?? 0));
    return { name: names.get(d.batch.id) ?? campaignName(d), requested: n.reduce((s, i) => s + (i.highest_ask ?? 0), 0), agreed: n.reduce((s, i) => s + (i.final_fee ?? 0), 0), n: n.length };
  }).filter((x) => x.n > 0);

  // Activity: messages bucketed by hour when the span is short, otherwise by day.
  const msgs = all.flatMap((d) => d.messages).filter((m) => m.kind !== "SUMMARY");
  const times = msgs.map((m) => new Date(m.created_at).getTime()).sort((a, b) => a - b);
  let activity: { t: number; n: number }[] = [];
  if (times.length) {
    const span = times[times.length - 1] - times[0];
    const step = span <= 2 * 3600000 ? 300000 : span <= 2 * DAY ? 3600000 : DAY; // 5 min, 1 hour or 1 day buckets
    const start = Math.floor(times[0] / step) * step;
    const buckets = Math.min(60, Math.floor((times[times.length - 1] - start) / step) + 1);
    activity = Array.from({ length: Math.max(buckets, 2) }, (_, i) => ({ t: start + i * step, n: 0 }));
    for (const t of times) activity[Math.min(activity.length - 1, Math.floor((t - start) / step))].n++;
  }

  const feed: FeedItem[] = [];
  for (const d of all) {
    const byUid = new Map(d.invites.map((i) => [i.uid, i]));
    const camp = campaignName(d);
    const invites = d.messages.filter((m) => m.direction === "OUT" && m.kind === "INVITE");
    if (invites.length) feed.push({ id: `inv:${d.batch.id}`, at: invites[invites.length - 1].created_at, kind: "invite", text: `${invites.length} invitation${invites.length > 1 ? "s" : ""} sent`, sub: camp, href: `/campaigns/${d.batch.id}` });
    for (const m of d.messages) {
      const i = m.invite_uid ? byUid.get(m.invite_uid) : undefined;
      if (!i) continue;
      if (m.direction === "IN" && m.kind === "REPLY") feed.push({ id: `r:${m.id}`, at: m.created_at, kind: "reply", text: `Reply received from ${i.creator_name}`, sub: `${i.invite_id} · ${camp}`, href: `/campaigns/${d.batch.id}?invite=${i.invite_id}` });
      if (m.direction === "OUT" && m.kind === "REMINDER") feed.push({ id: `m:${m.id}`, at: m.created_at, kind: "reminder", text: `Reminder sent to ${i.creator_name}`, sub: `${i.invite_id} · ${camp}`, href: `/campaigns/${d.batch.id}?invite=${i.invite_id}` });
      if (m.direction === "OUT" && m.kind === "ESCALATION") feed.push({ id: `e:${m.id}`, at: m.created_at, kind: "escalation", text: `Escalation created for ${i.creator_name}`, sub: `${i.invite_id} · ${camp}`, href: `/escalations?batch=${d.batch.id}&invite=${i.invite_id}` });
    }
    for (const x of d.decisions) {
      const i = byUid.get(x.invite_uid);
      if (!i || !["CONFIRMED", "DECLINED"].includes(x.to_state ?? "")) continue;
      feed.push({ id: `d:${x.id}`, at: x.at, kind: "deal", text: x.to_state === "CONFIRMED" ? `${i.creator_name} confirmed` : `${i.creator_name} declined`, sub: `${i.invite_id} · ${camp}`, href: `/negotiations?batch=${d.batch.id}&invite=${i.invite_id}` });
    }
  }
  feed.sort((a, b) => (a.at < b.at ? 1 : -1));

  return {
    campaigns: all.length, active: all.filter((d) => d.batch.status === "RUNNING").length, contacted: inv.filter((i) => i.state !== "PENDING").length,
    confirmed: confirmed.length, pending: c(...PENDING_STATES), escalated: c("ESCALATED"), declined: c("DECLINED"), noResponse: c("NO_RESPONSE"),
    committed: confirmed.reduce((s, i) => s + (i.final_fee ?? 0), 0), savings, rows,
    response: [
      { label: "Confirmed", value: c("CONFIRMED"), tone: "success" }, { label: "Declined", value: c("DECLINED"), tone: "danger" },
      { label: "Escalated", value: c("ESCALATED"), tone: "warning" }, { label: "No response", value: c("NO_RESPONSE"), tone: "neutral" },
      { label: "Awaiting reply", value: c(...PENDING_STATES), tone: "info" },
    ],
    outcomes, negotiated, activity, feed: feed.slice(0, 14),
  };
}

export function downloadCsv(filename: string, rows: (string | number | null)[][]) {
  const esc = (v: string | number | null) => { const s = String(v ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const blob = new Blob([rows.map((r) => r.map(esc).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
