"use client";
import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

/** Modal with Esc to close, focus moved in on open and restored on close, and a simple Tab trap. */
export function Dialog({ open, onClose, title, children, footer, width = 520 }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; width?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("button, [href], input, select, textarea")?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && ref.current) {
        const f = Array.from(ref.current.querySelectorAll<HTMLElement>("button:not([disabled]), [href], input, select, textarea")).filter((n) => n.offsetParent !== null);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("keydown", key); prev?.focus(); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(16,61,45,0.35)] p-4" onMouseDown={onClose} role="presentation">
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} style={{ maxWidth: width }} className="pop-in w-full rounded-[14px] border border-line bg-[var(--surface-raised)] p-6 shadow-[var(--shadow-pop)]" onMouseDown={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-[22px]">{title}</h2>
          <button className="btn btn-ghost btn-sm !px-2" aria-label="Close" onClick={onClose}><X size={18} strokeWidth={1.75} aria-hidden /></button>
        </div>
        <div className="text-[15px]">{children}</div>
        {footer && <div className="mt-5 flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title, body, confirmLabel = "Confirm", busy }: {
  open: boolean; onClose: () => void; onConfirm: () => void; title: string; body: ReactNode; confirmLabel?: string; busy?: boolean;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={title} footer={<>
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn btn-primary" disabled={busy} onClick={onConfirm}>{busy ? "Working…" : confirmLabel}</button>
    </>}>{body}</Dialog>
  );
}
