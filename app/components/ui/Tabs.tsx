"use client";
import { useRef, type ReactNode } from "react";

export interface TabDef { key: string; label: ReactNode; count?: number }

/** Underline tabs with roving arrow-key focus. Controlled: the page owns the active key. */
export function Tabs({ tabs, active, onChange, label }: { tabs: TabDef[]; active: string; onChange: (k: string) => void; label: string }) {
  const list = useRef<HTMLDivElement>(null);
  const move = (dir: 1 | -1) => {
    const i = tabs.findIndex((t) => t.key === active);
    const next = tabs[(i + dir + tabs.length) % tabs.length];
    onChange(next.key);
    setTimeout(() => list.current?.querySelector<HTMLElement>(`[data-tab="${next.key}"]`)?.focus(), 0);
  };
  return (
    <div ref={list} role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b border-line"
      onKeyDown={(e) => { if (e.key === "ArrowRight") { e.preventDefault(); move(1); } if (e.key === "ArrowLeft") { e.preventDefault(); move(-1); } }}>
      {tabs.map((t) => (
        <button key={t.key} role="tab" data-tab={t.key} aria-selected={active === t.key} tabIndex={active === t.key ? 0 : -1} type="button" onClick={() => onChange(t.key)}
          className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-[15px] font-medium transition-colors ${active === t.key ? "border-[var(--accent)] text-ink" : "border-transparent text-muted hover:text-ink"}`}>
          {t.label}
          {t.count !== undefined && <span className="tone-sage rounded-full px-2 py-0.5 text-[12px] font-semibold tabular-nums">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}
