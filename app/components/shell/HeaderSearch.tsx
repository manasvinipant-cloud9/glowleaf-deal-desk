"use client";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { searchWorkspace } from "../data/derive";
import { useWorkspace } from "../data/WorkspaceProvider";

export function HeaderSearch({ onNavigate }: { onNavigate?: () => void }) {
  const { details } = useWorkspace();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const hits = useMemo(() => searchWorkspace(details, q), [details, q]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !/input|textarea|select/i.test(t.tagName) && !t.isContentEditable) { e.preventDefault(); input.current?.focus(); }
    };
    const away = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("keydown", k); document.addEventListener("mousedown", away);
    return () => { document.removeEventListener("keydown", k); document.removeEventListener("mousedown", away); };
  }, []);
  useEffect(() => setIdx(0), [q]);

  const go = (href: string) => { setOpen(false); setQ(""); onNavigate?.(); router.push(href); };
  return (
    <div ref={root} className="relative w-full">
      <label htmlFor="global-search" className="sr-only">Search campaigns, creators and invitations</label>
      <Search size={17} strokeWidth={1.75} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
      <input id="global-search" ref={input} className="input !pl-9 !pr-9" placeholder="Search campaigns, creators, INV-001…" value={q} role="combobox" aria-expanded={open && hits.length > 0} aria-controls="search-results" autoComplete="off"
        onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(i + 1, hits.length - 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
          if (e.key === "Enter" && hits[idx]) go(hits[idx].href);
          if (e.key === "Escape") { setOpen(false); input.current?.blur(); }
        }} />
      <kbd aria-hidden className="absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-line px-1.5 text-[12px] text-muted sm:block">/</kbd>
      {open && q.trim().length >= 2 && (
        <div id="search-results" role="listbox" className="glass pop-in absolute left-0 right-0 z-40 mt-2 overflow-hidden rounded-[12px] py-1">
          {hits.length === 0 ? <p className="px-4 py-3 text-muted">No matches for “{q}”.</p> : hits.map((h, i) => (
            <button key={h.key} role="option" aria-selected={i === idx} type="button" onMouseEnter={() => setIdx(i)} onClick={() => go(h.href)}
              className={`flex w-full items-center justify-between gap-3 px-4 py-2 text-left ${i === idx ? "bg-surface-2" : ""}`}>
              <span className="min-w-0"><span className="block truncate text-[15px] font-medium">{h.title}</span><span className="block truncate text-[13px] text-muted">{h.sub}</span></span>
              <span className="tone-sage shrink-0 rounded-full px-2 py-0.5 text-[12px] font-semibold">{h.kind}</span>
            </button>))}
        </div>
      )}
    </div>
  );
}
