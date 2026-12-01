// Report figures, computed only from real campaign data. No placeholders, no invented numbers.
import { TERMINAL, type Detail, type InviteRow } from "../data/derive";
import { PENDING_STATES, uniqueNames } from "../data/metrics";
import { aggregateCreators, KIND_LABEL } from "../data/selectors";

const secs = (a: string | null, b: string | null) => (a && b ? Math.max(0, (new Date(b).getTime() - new Date(a).getTime()) / 1000) : null);
const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
const share = (n: number, d: number) => (d ? n / d : 0);

export interface Report {
  total: number; confirmed: number; declined: number; noResponse: number; escalated: number; pending: number;
  rates: { confirm: number; decline: number; noResponse: number; escalation: number };
  totalFees: number; avgFee: number | null; savings: number; avgNegotiationSecs: number | null; avgReplySecs: number | null;
  campaigns: { id: string; name: string; invited: number; closed: number; confirmed: number; rate: number; fees: number; standard: number; asked: number }[];
  creators: { email: string; name: string; invites: number; confirmed: number; replySecs: number | null; askRatio: number | null; escalations: number }[];
  rounds: { label: string; value: number }[]; declineReasons: { label: string; value: number }[];
  byMode: { mode: string; invited: number; confirmRate: number; avgFee: number | null }[];
  askedAbove: number; askedCount: number;
  byNiche: { label: string; value: number }[];
  trend: { t: number; n: number }[];
  email: { sent: number; delivered: number; failed: number; received: number; replyRate: number; kinds: { label: string; value: number }[] };
}

export function computeReport(details: Detail[]): Report {
  const names = uniqueNames(details);
  const inv: InviteRow[] = details.flatMap((d) => d.invites);
  const c = (...st: string[]) => inv.filter((i) => st.includes(i.state)).length;
  const confirmedInv = inv.filter((i) => i.state === "CONFIRMED");
  const totalFees = confirmedInv.reduce((s, i) => s + (i.final_fee ?? 0), 0);

  const campaigns = details.map((d) => {
    const conf = d.invites.filter((i) => i.state === "CONFIRMED");
    const negotiated = conf.filter((i) => (i.highest_ask ?? 0) > (i.final_fee ?? 0));
    return { id: d.batch.id, name: names.get(d.batch.id) ?? "", invited: d.invites.length, closed: d.invites.filter((i) => TERMINAL.includes(i.state)).length, confirmed: conf.length,
      rate: share(conf.length, d.invites.length), fees: conf.reduce((s, i) => s + (i.final_fee ?? 0), 0), standard: conf.reduce((s, i) => s + i.standard_fee, 0), asked: negotiated.reduce((s, i) => s + (i.highest_ask ?? 0), 0) };
  });

  const creators = aggregateCreators(details).map((a) => {
    const is = a.entries.map((e) => e.i);
    const replies = is.map((i) => secs(i.invited_at, i.first_reply_at)).filter((x): x is number => x !== null);
    const asks = is.filter((i) => i.highest_ask).map((i) => (i.highest_ask as number) / i.standard_fee);
    return { email: a.email, name: a.name, invites: is.length, confirmed: is.filter((i) => i.state === "CONFIRMED").length, replySecs: avg(replies), askRatio: avg(asks), escalations: is.filter((i) => i.state === "ESCALATED").length };
  });

  const settled = inv.filter((i) => (i.state === "CONFIRMED" || i.state === "DECLINED") && i.closed_at);
  const replySecs = inv.map((i) => secs(i.invited_at, i.first_reply_at)).filter((x): x is number => x !== null);

  // Response-time trend: average first-reply time, grouped into up to 10 slices of when the reply arrived.
  const replied = inv.filter((i) => i.first_reply_at && i.invited_at).map((i) => ({ t: new Date(i.first_reply_at!).getTime(), s: secs(i.invited_at, i.first_reply_at)! })).sort((a, b) => a.t - b.t);
  const trend: { t: number; n: number }[] = [];
  if (replied.length) {
    const slices = Math.min(10, replied.length), size = Math.ceil(replied.length / slices);
    for (let k = 0; k < replied.length; k += size) { const g = replied.slice(k, k + size); trend.push({ t: g[g.length - 1].t, n: Math.round(((avg(g.map((x) => x.s)) ?? 0) / 60) * 10) / 10 }); }
  }

  const out = details.flatMap((d) => d.messages).filter((m) => m.direction === "OUT" && m.kind !== "ERROR");
  const kinds = out.reduce<Record<string, number>>((a, m) => ({ ...a, [m.kind]: (a[m.kind] ?? 0) + 1 }), {});
  const contacted = inv.filter((i) => i.state !== "PENDING").length;

  const niche = new Map<string, number[]>();
  for (const i of confirmedInv) niche.set(i.niche || "Other", [...(niche.get(i.niche || "Other") ?? []), i.final_fee ?? 0]);

  const modeRow = (mode: "close_fast" | "save_money") => {
    const ds = details.filter((d) => d.batch.mode === mode); const is = ds.flatMap((d) => d.invites); const cf = is.filter((i) => i.state === "CONFIRMED");
    return { mode: mode === "save_money" ? "Save money" : "Close fast", invited: is.length, confirmRate: share(cf.length, is.length), avgFee: avg(cf.map((i) => i.final_fee ?? 0)) };
  };
  const asked = inv.filter((i) => (i.highest_ask ?? 0) > 0);

  return {
    total: inv.length, confirmed: c("CONFIRMED"), declined: c("DECLINED"), noResponse: c("NO_RESPONSE"), escalated: c("ESCALATED"), pending: c(...PENDING_STATES),
    rates: { confirm: share(c("CONFIRMED"), inv.length), decline: share(c("DECLINED"), inv.length), noResponse: share(c("NO_RESPONSE"), inv.length), escalation: share(c("ESCALATED"), inv.length) },
    totalFees, avgFee: avg(confirmedInv.map((i) => i.final_fee ?? 0)), savings: confirmedInv.reduce((s, i) => s + Math.max(0, (i.highest_ask ?? 0) - (i.final_fee ?? 0)), 0),
    avgNegotiationSecs: avg(settled.map((i) => secs(i.invited_at, i.closed_at)).filter((x): x is number => x !== null)), avgReplySecs: avg(replySecs),
    campaigns, creators,
    rounds: [0, 1, 2, 3].map((r) => ({ label: r === 0 ? "No negotiation" : `${r} ${r === 1 ? "round" : "rounds"}`, value: inv.filter((i) => i.rounds === r).length })),
    declineReasons: [["CREATOR_DECLINED", "Creator said no"], ["ABOVE_MAX", "Asked above the approved fee"], ["UNCLEAR_TWICE", "Unclear twice"], ["ROUND_LIMIT", "Round limit"], ["OPTED_OUT", "Opted out"]].map(([k, label]) => ({ label, value: inv.filter((i) => i.state === "DECLINED" && i.reason === k).length })),
    byMode: [modeRow("close_fast"), modeRow("save_money")], askedAbove: asked.filter((i) => (i.highest_ask ?? 0) > i.standard_fee).length, askedCount: asked.length,
    byNiche: [...niche.entries()].map(([label, v]) => ({ label, value: Math.round(avg(v) ?? 0) })).sort((a, b) => b.value - a.value), trend,
    email: { sent: out.length, delivered: out.filter((m) => m.delivery === "SENT" || m.delivery === "SIMULATED").length, failed: out.filter((m) => m.delivery === "FAILED").length,
      received: details.flatMap((d) => d.messages).filter((m) => m.direction === "IN").length, replyRate: share(inv.filter((i) => i.first_reply_at).length, contacted),
      kinds: Object.entries(kinds).filter(([k]) => k !== "SUMMARY").map(([k, v]) => ({ label: KIND_LABEL[k] ?? k, value: v })).sort((a, b) => b.value - a.value) },
  };
}
