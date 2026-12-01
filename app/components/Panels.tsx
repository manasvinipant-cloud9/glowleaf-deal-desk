"use client";
import { useEffect, useState } from "react";
import { REASONS, TOPICS, dur, inr } from "./format";

export function ClockProgress({ d, fetchedAt }: { d: any; fetchedAt: number }) {
  const [wall, setWall] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setWall(Date.now()), 1000); return () => clearInterval(t); }, []);
  const elapsed = Math.max(0, wall - fetchedAt);
  const left = Math.max(0, Math.round((new Date(d.batch.deadline_at).getTime() - new Date(d.batch.now).getTime() - elapsed) / 1000));
  const done = d.batch.status === "DONE";
  const p = d.progress;
  const slotsTarget = p.target_slots as number | null;
  const pct = (n: number, of: number) => Math.min(100, Math.round((n / Math.max(1, of)) * 100));
  const behind = slotsTarget && !done && p.confirmed / slotsTarget < 0.6 && 1 - left / (d.batch.reminder_after_seconds * 2 + d.batch.give_up_after_seconds) > 0.5;
  const h = Math.floor(left / 3600), m = Math.floor((left % 3600) / 60), s = left % 60;
  return (
    <section className="card grid gap-5 md:grid-cols-3" aria-label="Deal clock and progress">
      <div>
        <p className="label">Deal clock</p>
        <p className="font-serif text-[30px] font-semibold tabular-nums text-accent">{done ? "Summary sent" : `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`}</p>
        <p className="text-[13px] text-muted">{done ? "Every creator is confirmed or accounted for." : "until the summary email is due"}</p>
      </div>
      <div>
        <p className="label">Closed</p>
        <p className="text-[22px] font-semibold tabular-nums">{p.closed} of {p.total}</p>
        <div className="mt-2 h-2 rounded-full bg-surface" role="progressbar" aria-valuenow={p.closed} aria-valuemax={p.total} aria-label="Invitations closed"><div className="h-2 rounded-full bg-accent" style={{ width: `${pct(p.closed, p.total)}%` }} /></div>
      </div>
      <div>
        <p className="label">Slots filled{slotsTarget ? ` (target ${slotsTarget})` : ""}</p>
        <p className="text-[22px] font-semibold tabular-nums">{p.confirmed}{slotsTarget ? ` of ${slotsTarget}` : " confirmed"}</p>
        {slotsTarget ? <div className="mt-2 h-2 rounded-full bg-surface" role="progressbar" aria-valuenow={p.confirmed} aria-valuemax={slotsTarget} aria-label="Slots filled"><div className="h-2 rounded-full bg-accent" style={{ width: `${pct(p.confirmed, slotsTarget)}%` }} /></div> : <p className="text-[13px] text-muted">Set “creators needed” on upload to track a target.</p>}
        {behind ? <p className="tone-warning mt-2 rounded-lg px-2 py-1 text-[13px] font-semibold">Falling behind the target. Consider more invitations.</p> : null}
      </div>
    </section>
  );
}

export function NeedsYou({ items }: { items: any[] }) {
  return (
    <section className="card" aria-labelledby="needs-h">
      <h2 id="needs-h" className="mb-3 text-[22px]">Needs you</h2>
      {items.length === 0 ? <p className="text-muted">Nothing needs a decision right now.</p> : (
        <ul className="space-y-3">
          {items.map((n) => (
            <li key={n.invite_id} className="rounded-[10px] border border-line bg-surface p-3">
              <p className="font-semibold">{n.invite_id} · {n.creator_name}</p>
              <p className="mt-1 text-[13px] text-muted">{n.topics.map((t: string) => TOPICS[t] ?? t).join(", ")}</p>
              {n.quote ? <blockquote className="mt-2 border-l-2 border-line pl-3 text-[15px]">“{n.quote.slice(0, 280)}”</blockquote> : null}
              <p className="mt-2 text-[13px] text-muted">Neither agreed nor refused. An ESCALATION email went to {n.manager_email}.</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function RoiPanel({ roi }: { roi: any }) {
  const [minutes, setMinutes] = useState(25);
  const [overrun, setOverrun] = useState(2000);
  useEffect(() => {
    try { const s = JSON.parse(localStorage.getItem("glowleaf-assumptions") || "{}"); if (s.minutes) setMinutes(s.minutes); if (s.overrun) setOverrun(s.overrun); } catch { /* storage unavailable */ }
  }, []);
  useEffect(() => { try { localStorage.setItem("glowleaf-assumptions", JSON.stringify({ minutes, overrun })); } catch { /* ignore */ } }, [minutes, overrun]);
  const hours = (roi.handled_automatically * minutes) / 60;
  const leakage = roi.asked_above_max * overrun;
  const Stat = ({ label, value, big }: { label: string; value: string; big?: boolean }) => (
    <div><p className="label">{label}</p><p className={`${big ? "font-serif text-[30px] text-accent" : "text-[22px]"} font-semibold tabular-nums`}>{value}</p></div>
  );
  return (
    <section className="card" aria-labelledby="roi-h">
      <h2 id="roi-h" className="mb-4 text-[22px]">What this saved</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Stat label="Deals above the approved fee" value={String(roi.deals_above_max)} big />
        <Stat label="Invites handled automatically" value={String(roi.handled_automatically)} />
        <Stat label="Manager touches (escalations)" value={String(roi.manager_touches)} />
        <Stat label="Cycle time, upload to summary" value={dur(roi.cycle_seconds)} />
        <Stat label="Negotiation savings" value={inr(roi.negotiation_savings)} />
        <Stat label="Estimated hours saved*" value={hours.toFixed(1)} />
        <Stat label="Overrun avoided*" value={inr(leakage)} />
      </div>
      <div className="mt-5 grid gap-3 rounded-[10px] border border-line bg-surface p-3 sm:grid-cols-2">
        <p className="text-[13px] text-muted sm:col-span-2">*Assumptions you can change. They only affect the two starred numbers.</p>
        <div><label htmlFor="min" className="label">Minutes the manager spends per creator</label><input id="min" type="number" min={0} className="input num" value={minutes} onChange={(e) => setMinutes(Math.max(0, Number(e.target.value) || 0))} /></div>
        <div><label htmlFor="ovr" className="label">Average overrun per deal, ₹</label><input id="ovr" type="number" min={0} className="input num" value={overrun} onChange={(e) => setOverrun(Math.max(0, Number(e.target.value) || 0))} /></div>
      </div>
    </section>
  );
}

export function Scorecard({ rows, drift }: { rows: any[]; drift: any }) {
  return (
    <section className="card" aria-labelledby="score-h">
      <h2 id="score-h" className="mb-1 text-[22px]">Creator scorecard and fee drift</h2>
      <p className="mb-3 text-muted">{drift.creators_who_asked === 0 ? "No creator has named a fee yet." : `${Math.round(drift.share_above_standard * 100)}% of the ${drift.creators_who_asked} creators who named a fee asked above standard.${drift.share_above_standard >= 0.5 ? " Consider updating the fees on file." : ""}`}</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-[15px]">
          <thead className="text-[13px] text-muted"><tr><th className="py-2 pr-3 font-medium">Creator</th><th className="num py-2 pr-3 font-medium">Avg reply</th><th className="num py-2 pr-3 font-medium">Accept rate</th><th className="num py-2 pr-3 font-medium">Avg ask vs standard</th><th className="num py-2 font-medium">Escalations</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.invite_id} className="border-t border-line">
              <td className="py-2 pr-3">{r.creator_name}{r.repeat ? <span className="tone-info ml-2 rounded-full px-2 py-0.5 text-[12px] font-semibold">Repeat creator</span> : null}</td>
              <td className="num py-2 pr-3">{dur(r.avg_reply_seconds)}</td>
              <td className="num py-2 pr-3">{r.accept_rate === null ? "-" : `${Math.round(r.accept_rate * 100)}%`}</td>
              <td className="num py-2 pr-3">{r.avg_ask_ratio === null ? "-" : `${Math.round(r.avg_ask_ratio * 100)}%`}</td>
              <td className="num py-2">{r.escalations}</td>
            </tr>))}</tbody>
        </table>
      </div>
    </section>
  );
}

export function Declines({ declines }: { declines: Record<string, number> }) {
  const total = Object.values(declines).reduce((a, b) => a + b, 0);
  return (
    <section className="card" aria-labelledby="dec-h">
      <h2 id="dec-h" className="mb-3 text-[22px]">Why creators said no</h2>
      {total === 0 ? <p className="text-muted">No declines yet.</p> : (
        <ul className="space-y-2">
          {Object.entries(declines).map(([k, v]) => (
            <li key={k} className="grid grid-cols-[1fr_auto] items-center gap-3">
              <div><div className="flex justify-between text-[15px]"><span>{REASONS[k]}</span></div><div className="mt-1 h-2 rounded-full bg-surface"><div className="h-2 rounded-full bg-accent" style={{ width: `${(v / total) * 100}%` }} /></div></div>
              <span className="num font-semibold tabular-nums">{v}</span>
            </li>))}
        </ul>
      )}
    </section>
  );
}
