"use client";
import { inr } from "../format";

export const TONE: Record<string, string> = {
  success: "#2f7a52", sage: "#91a895", danger: "#9c3425", warning: "#b8791c", info: "#3b79ad", neutral: "#a79f8e",
};

export function Donut({ data, label, centre }: { data: { label: string; value: number; tone: string }[]; label: string; centre?: string }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const R = 68, C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="relative size-[168px] shrink-0">
        <svg viewBox="0 0 168 168" role="img" aria-label={`${label}: ${data.map((d) => `${d.label} ${d.value}`).join(", ")}`} className="size-full -rotate-90">
          <circle cx="84" cy="84" r={R} fill="none" stroke="var(--border-soft)" strokeWidth="20" />
          {total > 0 && data.filter((d) => d.value > 0).map((d, di) => {
            const len = (d.value / total) * C;
            const el = <circle key={`${d.label}-${di}`} cx="84" cy="84" r={R} fill="none" stroke={TONE[d.tone]} strokeWidth="20" strokeDasharray={`${Math.max(len - 2, 0.5)} ${C}`} strokeDashoffset={-acc}
              style={{ ["--len" as string]: C, animation: "gl-draw .6s ease-out both" }} />;
            acc += len; return el;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="stat text-[32px] leading-none">{total}</span>
          <span className="text-[12px] text-muted">{centre ?? "total"}</span>
        </div>
      </div>
      <ul className="min-w-[160px] flex-1 space-y-1.5">
        {data.map((d, di) => (
          <li key={`${d.label}-${di}`} className="flex items-center justify-between gap-3 text-[14px]">
            <span className="flex items-center gap-2"><span aria-hidden className="size-2.5 rounded-sm" style={{ background: TONE[d.tone] }} />{d.label}</span>
            <span className="tabular-nums font-semibold">{d.value}{total > 0 && <span className="ml-1.5 font-normal text-muted">{Math.round((d.value / total) * 100)}%</span>}</span>
          </li>))}
      </ul>
    </div>
  );
}

export function HBars({ data, label, format = (n: number) => String(n) }: { data: { label: string; value: number; tone?: string; sub?: string }[]; label: string; format?: (n: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul aria-label={label} className="space-y-3">
      {data.map((d, di) => (
        <li key={`${d.label}-${di}`}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-[14px]"><span className="truncate">{d.label}</span><span className="tabular-nums font-semibold">{format(d.value)}{d.sub && <span className="ml-1.5 font-normal text-muted">{d.sub}</span>}</span></div>
          <div className="h-2.5 rounded-full bg-[var(--border-soft)]"><div className="h-full origin-left rounded-full" style={{ width: `${(d.value / max) * 100}%`, background: TONE[d.tone ?? "success"], animation: "gl-grow .5s ease-out both" }} /></div>
        </li>))}
    </ul>
  );
}

export function PairedBars({ data, a, b }: { data: { name: string; a: number; b: number }[]; a: string; b: string }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.a, d.b]));
  return (
    <div>
      <div className="mb-3 flex gap-4 text-[13px] text-muted"><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: TONE.neutral }} />{a}</span><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: TONE.success }} />{b}</span></div>
      <ul className="space-y-4">
        {data.map((d, di) => (
          <li key={`${d.name}-${di}`}>
            <p className="mb-1 truncate text-[14px] font-medium">{d.name}</p>
            {[[d.a, TONE.neutral, a], [d.b, TONE.success, b]].map(([v, c, l]) => (
              <div key={String(l)} className="mb-1 flex items-center gap-3"><div className="h-2.5 flex-1 rounded-full bg-[var(--border-soft)]"><div className="h-full origin-left rounded-full" style={{ width: `${(Number(v) / max) * 100}%`, background: String(c), animation: "gl-grow .5s ease-out both" }} /></div><span className="w-24 text-right text-[13px] tabular-nums">{inr(Number(v))}</span></div>))}
          </li>))}
      </ul>
    </div>
  );
}

export function LineChart({ points, label, unit = "emails" }: { points: { t: number; n: number }[]; label: string; unit?: string }) {
  const W = 600, H = 170, P = 8;
  const max = Math.max(1, ...points.map((p) => p.n));
  const x = (i: number) => P + (i / Math.max(1, points.length - 1)) * (W - 2 * P);
  const y = (n: number) => H - P - (n / max) * (H - 2 * P - 14);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.n).toFixed(1)}`).join(" ");
  const span = points.length > 1 ? points[points.length - 1].t - points[0].t : 0;
  const fmt = (t: number) => new Date(t).toLocaleString("en-IN", span > 2 * 86400000 ? { day: "numeric", month: "short" } : { hour: "numeric", minute: "2-digit" });
  if (!points.length) return <p className="py-8 text-center text-muted">No activity in this period.</p>;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label}: peak ${max} ${unit}`} className="h-auto w-full">
        {[0.25, 0.5, 0.75, 1].map((g) => <line key={g} x1={P} x2={W - P} y1={y(max * g)} y2={y(max * g)} stroke="var(--border-soft)" strokeDasharray="3 4" />)}
        <path d={`${d} L${x(points.length - 1)},${H - P} L${x(0)},${H - P} Z`} fill="var(--sage-soft)" opacity=".7" />
        <path d={d} fill="none" stroke="var(--forest)" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" style={{ ["--len" as string]: 1600, strokeDasharray: 1600, animation: "gl-draw .8s ease-out both" }} />
        {points.map((p, i) => p.n > 0 && <circle key={i} cx={x(i)} cy={y(p.n)} r="2.5" fill="var(--forest)" />)}
      </svg>
      <div className="mt-1 flex justify-between text-[12px] text-muted"><span>{fmt(points[0].t)}</span><span>Peak {max} {unit}</span><span>{fmt(points[points.length - 1].t)}</span></div>
    </div>
  );
}
