"use client";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";

export interface MenuItem {
  key: string;
  label: ReactNode;
  onSelect?: () => void;
  href?: string;
  hint?: ReactNode;
  disabled?: boolean;
  tone?: "danger";
  separatorBefore?: boolean;
}

/** Accessible menu button: Esc closes, arrow keys move, outside click closes. */
export function Dropdown({ trigger, items, align = "right", label, width = 240, header }: {
  trigger: ReactNode; items: MenuItem[]; align?: "left" | "right"; label: string; width?: number; header?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) close(); };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open, close]);

  const focusItem = (dir: 1 | -1 | "first") => {
    const nodes = Array.from(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])') ?? []);
    if (!nodes.length) return;
    const i = nodes.indexOf(document.activeElement as HTMLElement);
    nodes[dir === "first" ? 0 : (i + dir + nodes.length) % nodes.length].focus();
  };

  return (
    <div ref={root} className="relative" onKeyDown={(e) => {
      if (e.key === "Escape") { close(); (root.current?.querySelector("button") as HTMLElement | null)?.focus(); }
      if (e.key === "ArrowDown") { e.preventDefault(); if (!open) setOpen(true); setTimeout(() => focusItem(open ? 1 : "first"), 0); }
      if (e.key === "ArrowUp" && open) { e.preventDefault(); focusItem(-1); }
    }}>
      <button type="button" aria-haspopup="menu" aria-expanded={open} aria-controls={id} aria-label={label} onClick={() => setOpen((o) => !o)}
        className="inline-flex min-h-10 items-center gap-2 rounded-[10px] px-2.5 py-1.5 text-[15px] font-medium hover:bg-surface-2">
        {trigger}
      </button>
      {open && (
        <div id={id} role="menu" aria-label={label} style={{ width }} className={`glass pop-in absolute z-40 mt-2 max-w-[92vw] overflow-hidden rounded-[12px] py-1 ${align === "right" ? "right-0" : "left-0"}`}>
          {header && <div className="border-b border-line-soft px-3.5 py-2.5">{header}</div>}
          {items.map((it) => {
            const cls = `flex w-full items-center justify-between gap-3 px-3.5 py-2 text-left text-[15px] hover:bg-surface-2 focus:bg-surface-2 focus:outline-none ${it.tone === "danger" ? "text-[var(--danger)]" : ""} ${it.disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`;
            const inner = (<><span>{it.label}</span>{it.hint ? <span className="text-[13px] text-muted">{it.hint}</span> : null}</>);
            return (
              <div key={it.key}>
                {it.separatorBefore && <div className="my-1 border-t border-line-soft" />}
                {it.href && !it.disabled ? (
                  it.href.startsWith("/api/")
                    ? <a role="menuitem" href={it.href} className={cls} onClick={close}>{inner}</a>
                    : <Link role="menuitem" href={it.href} className={cls} onClick={close}>{inner}</Link>
                ) : (
                  <button type="button" role="menuitem" aria-disabled={it.disabled} className={cls}
                    onClick={() => { if (it.disabled) return; it.onSelect?.(); close(); }}>{inner}</button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
