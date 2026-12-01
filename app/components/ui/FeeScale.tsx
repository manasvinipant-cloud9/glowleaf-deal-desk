import { Lock } from "lucide-react";
import { inr } from "../format";

export interface FeePoint { key: string; label: string; value: number; tone: "neutral" | "info" | "warning" | "success" }
const COLOR = { neutral: "#a79f8e", info: "#3b79ad", warning: "#b8791c", success: "#2f7a52" } as const;

/**
 * Standard fee, creator request, counteroffer and final agreement on one scale.
 * The approved maximum is deliberately not drawn: it stays on the server. The system enforces it,
 * so any offer or agreement is within it by construction.
 */
export function FeeScale({ points }: { points: FeePoint[] }) {
  const pts = points.filter((p) => p.value > 0).sort((a, b) => a.value - b.value); // sorted so neighbouring labels alternate above and below
  if (!pts.length) return null;
  const lo = Math.min(...pts.map((p) => p.value)) * 0.9, hi = Math.max(...pts.map((p) => p.value)) * 1.08;
  const pos = (v: number) => `${((v - lo) / Math.max(1, hi - lo)) * 100}%`;
  const sorted = [...pts].sort((a, b) => a.value - b.value);
  const [first, last] = [sorted[0], sorted[sorted.length - 1]];
  return (
    <div>
      <div className="relative mx-2 mt-9 h-2 rounded-full bg-[var(--border-soft)]" role="img" aria-label={`Fee scale: ${pts.map((p) => `${p.label} ${inr(p.value)}`).join(", ")}`}>
        <div className="absolute h-full rounded-full bg-[var(--sage-soft)]" style={{ left: pos(first.value), width: `calc(${pos(last.value)} - ${pos(first.value)})` }} />
        {pts.map((p, idx) => (
          <div key={p.key} className="absolute -translate-x-1/2" style={{ left: pos(p.value), top: idx % 2 ? 14 : -38 }}>
            <div className={`flex flex-col items-center ${idx % 2 ? "flex-col-reverse" : ""}`}>
              <span className="whitespace-nowrap text-center text-[12px] leading-tight"><span className="block text-muted">{p.label}</span><span className="font-semibold tabular-nums">{inr(p.value)}</span></span>
              <span className="mt-1 size-3.5 rounded-full border-2 border-[var(--surface-raised)] shadow" style={{ background: COLOR[p.tone] }} />
            </div>
          </div>))}
      </div>
      <p className="mt-16 flex items-center gap-1.5 text-[12px] text-muted"><Lock size={12} strokeWidth={1.75} aria-hidden />The approved maximum is enforced by the system and is never shown. Nothing offered or agreed can exceed it.</p>
    </div>
  );
}
