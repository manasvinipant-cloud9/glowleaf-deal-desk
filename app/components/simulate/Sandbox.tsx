"use client";
import { Check, FlaskConical, Play, RotateCcw, SkipForward, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { inr } from "../format";
import { StateChip } from "../StateChip";
import { PRESETS, SCENARIOS, configError, initialState, runScript, type Mode, type SimConfig, type SimEvent, type SimStep } from "./engine";

const STANCE: Record<string, string> = { ACCEPTS_OFFER: "accepts the offer", PROPOSES_FEE: "proposes a fee", DECLINES: "declines", NO_PRICE_SIGNAL: "gives no clear price" };
const TOPIC: Record<string, string> = { EXCLUSIVITY: "exclusivity", USAGE_RIGHTS_ADS: "reuse in ads", EXTRA_DELIVERABLES: "extra deliverables", TIMELINE_CHANGE: "a new timeline", PAYMENT_TERMS: "payment terms", BARTER_OR_PRODUCT_ONLY: "product only", LEGAL_OR_CONTRACT: "a contract", OTHER_NOT_IN_BRIEF: "another request" };
const Tag = () => <span className="rounded-full border border-dashed border-[var(--warning)] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--warning)]">Simulated</span>;

function StepCard({ s, cfg }: { s: SimStep; cfg: SimConfig }) {
  const c = s.classification;
  return (
    <li className="page-in rounded-[12px] border border-line bg-[var(--surface-raised)] p-4">
      <div className="mb-2 flex items-center justify-between gap-2"><p className="eyebrow">Step {s.n} · {s.event.type === "reply" ? "The creator replies" : "Time passes with no reply"}</p><Tag /></div>
      {s.event.type === "reply" && <blockquote className="rounded-[10px] border-l-2 border-[var(--sage)] bg-surface-2 px-4 py-2.5 text-[15px]">“{s.event.text}”</blockquote>}
      <dl className="mt-3 grid gap-3 text-[14px] md:grid-cols-3">
        <div><dt className="mb-1 text-[12px] text-muted">How the desk read it</dt><dd>{c ? (<span className="flex flex-wrap gap-1.5">
          <span className="tone-info rounded-full px-2 py-0.5 text-[12px] font-semibold">{STANCE[c.price_stance]}{c.proposed_fee_inr ? ` ${inr(c.proposed_fee_inr)}` : ""}</span>
          <span className={`tone-${c.clarity === "CLEAR" ? "success" : "warning"} rounded-full px-2 py-0.5 text-[12px] font-semibold`}>{c.clarity === "CLEAR" ? "clear" : "unclear"}</span>
          {c.out_of_brief.map((t) => <span key={t} className="tone-warning rounded-full px-2 py-0.5 text-[12px] font-semibold">{TOPIC[t] ?? t}</span>)}
          {c.opt_out && <span className="tone-danger rounded-full px-2 py-0.5 text-[12px] font-semibold">asks not to be emailed</span>}</span>) : <span className="text-muted">Nothing to read: no reply.</span>}</dd></div>
        <div><dt className="mb-1 text-[12px] text-muted">Rule applied</dt><dd><b>{s.rule}</b>. {s.explanation}</dd></div>
        <div><dt className="mb-1 text-[12px] text-muted">Next action</dt><dd>{s.email}</dd></div>
      </dl>
      <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-line-soft pt-3 text-[14px]"><span className="text-muted">Status now</span><StateChip state={s.after.state} />
        {s.after.final_fee !== null ? <span className="font-semibold tabular-nums">Agreed {inr(s.after.final_fee)}</span> : !["DECLINED", "NO_RESPONSE", "ESCALATED"].includes(s.after.state) && <span className="tabular-nums text-muted">Fee on the table {inr(s.after.current_offer)}</span>}
        {s.after.final_fee !== null && s.after.final_fee > cfg.max && <span className="tone-danger rounded-full px-2 py-0.5 text-[12px] font-semibold">Over the maximum</span>}</div>
    </li>
  );
}

export function Sandbox() {
  const [standard, setStandard] = useState("10000");
  const [max, setMax] = useState("14000");
  const [mode, setMode] = useState<Mode>("close_fast");
  const [keen, setKeen] = useState(true);
  const [key, setKey] = useState("accept");
  const [shown, setShown] = useState(0);
  const [custom, setCustom] = useState<SimEvent[]>([]);
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);

  const cfg: SimConfig = { standard: Number(standard) || 0, max: Number(max) || 0, mode, keen };
  const err = configError(cfg);
  const isCustom = key === "custom";
  const scenario = SCENARIOS.find((s) => s.key === key);
  const events = useMemo(() => (err ? [] : isCustom ? custom : scenario!.script(cfg)), [err, isCustom, custom, scenario, standard, max, mode, keen]); // eslint-disable-line react-hooks/exhaustive-deps
  const steps = useMemo(() => (err ? [] : runScript(cfg, events)), [err, events]); // eslint-disable-line react-hooks/exhaustive-deps
  const visible = isCustom ? steps : steps.slice(0, shown);
  const finished = !isCustom && shown >= steps.length && steps.length > 0;
  const last = steps[steps.length - 1]?.after;
  const exp = scenario && !err ? scenario.expected(cfg) : null;
  const matches = !!exp && !!last && last.state === exp.status;

  useEffect(() => { setShown(0); }, [key, standard, max, mode, keen]);
  useEffect(() => { if (visible.length) end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [visible.length]);

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 rounded-[12px] border-2 border-dashed border-[var(--warning)] bg-[var(--warning-bg)] px-5 py-4 text-[var(--warning)]">
        <FlaskConical size={22} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden />
        <div><p className="font-semibold">Sandbox. Everything on this tab is simulated.</p><p className="text-[14px]">It runs the real negotiation rules inside your browser, with a made-up creator. Nothing is saved, no campaign is touched and no email is sent.</p></div>
      </div>

      <section className="card" aria-labelledby="cfg-h">
        <h2 id="cfg-h" className="mb-3 text-[20px]">The pretend creator</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div><label className="label" htmlFor="ss">Standard fee (₹)</label><input id="ss" className="input num" inputMode="numeric" value={standard} onChange={(e) => setStandard(e.target.value.replace(/\D/g, ""))} /></div>
          <div><label className="label" htmlFor="sm">Approved maximum (₹, sandbox only)</label><input id="sm" className="input num" inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ""))} /></div>
          <div><label className="label" htmlFor="sd">Negotiation mode</label><select id="sd" className="input" value={mode} onChange={(e) => setMode(e.target.value as Mode)}><option value="close_fast">Close fast</option><option value="save_money">Save money</option></select></div>
          <div className="flex items-end"><label className="flex min-h-10 cursor-pointer items-center gap-2"><input type="checkbox" className="size-4 accent-[var(--forest)]" checked={keen} onChange={(e) => setKeen(e.target.checked)} /><span className="text-[14px]">Quick replier<span className="block text-[12px] text-muted">Only matters in Save money</span></span></label></div>
        </div>
        {err && <p role="alert" className="mt-3 text-[13px] text-[var(--danger)]">{err}</p>}
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[300px_1fr]">
        <nav aria-label="Scenarios" className="card !p-2">
          <p className="eyebrow px-3 pb-1 pt-2">Scenarios</p>
          <ul>{SCENARIOS.map((s) => (
            <li key={s.key}><button type="button" aria-current={key === s.key} onClick={() => setKey(s.key)} className={`w-full rounded-[8px] px-3 py-2.5 text-left transition-colors ${key === s.key ? "bg-sage-soft" : "hover:bg-surface-2"}`}>
              <span className="block text-[14px] font-medium">{s.title}</span><span className="block text-[12px] text-muted">{s.blurb}</span></button></li>))}
            <li className="mt-1 border-t border-line-soft pt-1"><button type="button" aria-current={isCustom} onClick={() => { setKey("custom"); setCustom([]); }} className={`w-full rounded-[8px] px-3 py-2.5 text-left transition-colors ${isCustom ? "bg-sage-soft" : "hover:bg-surface-2"}`}>
              <span className="block text-[14px] font-medium">Your own conversation</span><span className="block text-[12px] text-muted">Type any reply and watch the desk respond.</span></button></li>
          </ul>
        </nav>

        <section className="card" aria-live="polite" aria-label="Simulation">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div><p className="eyebrow">{isCustom ? "Free play" : "Scenario"}</p><h2 className="text-[22px]">{isCustom ? "Your own conversation" : scenario!.title}</h2></div>
            {!isCustom && <div className="flex flex-wrap gap-2">
              <button className="btn btn-sm" disabled={!!err || shown >= steps.length} onClick={() => setShown((n) => n + 1)}><SkipForward size={14} strokeWidth={1.75} aria-hidden />{shown === 0 ? "Start" : "Next step"}</button>
              <button className="btn btn-sm" disabled={!!err || shown >= steps.length} onClick={() => setShown(steps.length)}><Play size={14} strokeWidth={1.75} aria-hidden />Run all</button>
              <button className="btn btn-sm btn-ghost" disabled={shown === 0} onClick={() => setShown(0)}><RotateCcw size={14} strokeWidth={1.75} aria-hidden />Reset</button></div>}
          </div>

          <ol className="space-y-3">
            <li className="rounded-[12px] border border-line bg-[var(--surface-raised)] p-4">
              <div className="mb-1 flex items-center justify-between"><p className="eyebrow">Start · The desk invites the creator</p><Tag /></div>
              <p className="text-[15px]">Initial offer: <b className="tabular-nums">{inr(cfg.standard)}</b>, the creator's standard fee. <span className="text-muted">{mode === "save_money" ? "Save money" : "Close fast"} mode{mode === "save_money" ? (keen ? ", quick replier" : ", slower replier") : ""}.</span></p>
              <div className="mt-2 flex items-center gap-3 text-[14px]"><span className="text-muted">Status</span><StateChip state="INVITED" /></div>
            </li>
            {visible.map((s) => <StepCard key={`${key}-${s.n}`} s={s} cfg={cfg} />)}
          </ol>

          {finished && last && exp && (
            <div className={`page-in mt-4 rounded-[12px] border-2 px-5 py-4 ${matches ? "border-[var(--success)] bg-[var(--success-bg)]" : "border-[var(--danger)] bg-[var(--danger-bg)]"}`}>
              <p className="flex items-center gap-2 font-semibold">{matches ? <Check size={18} strokeWidth={2} aria-hidden /> : <X size={18} strokeWidth={2} aria-hidden />}{matches ? "The desk behaved as the brief requires." : "This differs from what the brief expects."}</p>
              <dl className="mt-2 grid gap-2 text-[14px] sm:grid-cols-2"><div><dt className="text-[12px] opacity-80">Expected final status</dt><dd><b>{exp.status}</b>, {exp.note}</dd></div>
                <div><dt className="text-[12px] opacity-80">Simulated final status</dt><dd><b>{last.state}</b>{last.final_fee !== null ? `, agreed ${inr(last.final_fee)}` : ""}{last.reason ? `, ${last.reason}` : ""}</dd></div></dl>
            </div>)}

          {isCustom && !err && (
            <div className="mt-5 border-t border-line-soft pt-4">
              <p className="label">Presets</p><div className="mb-3 flex flex-wrap gap-2">{PRESETS.map(([l, t]) => <button key={l} className="btn btn-sm" onClick={() => setText(t)}>{l}</button>)}</div>
              <label className="label" htmlFor="ct">What the creator writes</label>
              <textarea id="ct" rows={3} className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a reply, or pick a preset" />
              <div className="mt-3 flex flex-wrap gap-2">
                <button className="btn btn-primary btn-sm" disabled={!text.trim()} onClick={() => { setCustom((c) => [...c, { type: "reply", text: text.trim() }]); setText(""); }}>Send reply</button>
                <button className="btn btn-sm" onClick={() => setCustom((c) => [...c, { type: "silence" }])}>Time passes, no reply</button>
                <button className="btn btn-sm btn-ghost" disabled={!custom.length} onClick={() => setCustom([])}><RotateCcw size={14} strokeWidth={1.75} aria-hidden />Start over</button></div>
            </div>)}
          <div ref={end} />
        </section>
      </div>
    </div>
  );
}
