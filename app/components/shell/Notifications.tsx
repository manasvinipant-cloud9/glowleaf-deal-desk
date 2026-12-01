"use client";
import { Bell, CheckCircle2, Clock, Flag, Handshake, MailWarning, MessageSquare } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { deriveNotifications, type NotifType } from "../data/derive";
import { usePrefs } from "../data/prefs";
import { useWorkspace } from "../data/WorkspaceProvider";

const ICON: Record<NotifType, typeof Bell> = { reply: MessageSquare, confirmed: CheckCircle2, negotiated: Handshake, escalation: Flag, failure: MailWarning, complete: CheckCircle2, deadline: Clock };
const TONE: Record<NotifType, string> = { reply: "info", confirmed: "success", negotiated: "neutral", escalation: "warning", failure: "danger", complete: "success", deadline: "warning" };
const KEY = "glowleaf-notif-read";

const ago = (iso: string) => {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
};

export function Notifications() {
  const { details } = useWorkspace();
  const [prefs] = usePrefs();
  const items = useMemo(() => deriveNotifications(details).filter((n) => prefs.notif[n.type] !== false), [details, prefs.notif]);
  const [open, setOpen] = useState(false);
  const [read, setRead] = useState<Set<string>>(new Set());
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => { try { setRead(new Set(JSON.parse(localStorage.getItem(KEY) || "[]"))); } catch { /* storage unavailable */ } }, []);
  const persist = (s: Set<string>) => { setRead(s); try { localStorage.setItem(KEY, JSON.stringify([...s].slice(-300))); } catch { /* ignore */ } };
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", key); };
  }, [open]);

  const unread = items.filter((n) => !read.has(n.id)).length;
  return (
    <div ref={root} className="relative">
      <button type="button" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className="relative inline-flex size-10 items-center justify-center rounded-[10px] hover:bg-surface-2">
        <Bell size={20} strokeWidth={1.75} aria-hidden />
        {unread > 0 && <span className="absolute right-1.5 top-1.5 min-w-[18px] rounded-full bg-[var(--accent)] px-1 text-center text-[11px] font-semibold leading-[18px] text-on-accent tabular-nums">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <div role="dialog" aria-label="Notifications" className="glass pop-in absolute right-0 z-40 mt-2 w-[min(92vw,380px)] overflow-hidden rounded-[12px]">
          <div className="flex items-center justify-between border-b border-line-soft px-4 py-3">
            <p className="font-serif text-[18px]">Notifications</p>
            <button className="text-[13px] font-semibold text-accent disabled:opacity-40" disabled={!unread} onClick={() => persist(new Set([...read, ...items.map((n) => n.id)]))}>Mark all read</button>
          </div>
          <div className="max-h-[60vh] overflow-y-auto">
            {items.length === 0 ? <p className="px-4 py-8 text-center text-muted">Nothing yet. Activity from your campaigns will appear here.</p> : items.map((n) => {
              const I = ICON[n.type]; const isRead = read.has(n.id);
              return (
                <Link key={n.id} href={n.href} onClick={() => { persist(new Set([...read, n.id])); setOpen(false); }}
                  className="flex gap-3 border-b border-line-soft px-4 py-3 last:border-0 hover:bg-surface-2">
                  <span className={`tone-${TONE[n.type]} mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full`}><I size={16} strokeWidth={1.75} aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[15px] ${isRead ? "" : "font-semibold"}`}>{n.title}</span>
                    <span className="block truncate text-[13px] text-muted">{n.detail}</span>
                    <span className="text-[12px] text-muted">{ago(n.at)}</span>
                  </span>
                  {!isRead && <span aria-label="Unread" className="mt-2 size-2 shrink-0 rounded-full bg-[var(--accent)]" />}
                </Link>);
            })}
          </div>
        </div>
      )}
    </div>
  );
}
