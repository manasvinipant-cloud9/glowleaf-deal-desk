"use client";
import { ArrowDownLeft, ArrowUpRight, Gavel } from "lucide-react";
import type { TimelineEvent } from "../data/selectors";
import { DeliveryChip } from "../StateChip";

const ICON = { "email-out": ArrowUpRight, "email-in": ArrowDownLeft, decision: Gavel } as const;
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", second: "2-digit" });

export function Timeline({ events, empty = "Nothing has happened yet." }: { events: TimelineEvent[]; empty?: string }) {
  if (!events.length) return <p className="py-6 text-center text-muted">{empty}</p>;
  return (
    <ol className="relative space-y-4 border-l border-line-soft pl-6">
      {events.map((e) => { const I = ICON[e.kind]; return (
        <li key={e.id} className="relative">
          <span className={`tone-${e.tone} absolute -left-[37px] top-0 inline-flex size-7 items-center justify-center rounded-full ring-4 ring-[var(--surface-raised)]`}><I size={14} strokeWidth={1.75} aria-hidden /></span>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="font-medium">{e.title}</p>
            {e.delivery && e.kind === "email-out" && <DeliveryChip d={e.delivery} />}
            <time className="text-[12px] text-muted" dateTime={e.at}>{when(e.at)}</time>
          </div>
          {e.body && <p className={`mt-1 whitespace-pre-wrap text-[14px] ${e.kind === "decision" ? "text-muted" : ""} ${e.kind === "email-in" ? "rounded-[10px] bg-surface-2 px-3 py-2" : ""}`}>{e.body.length > 700 ? `${e.body.slice(0, 700)}…` : e.body}</p>}
        </li>); })}
    </ol>
  );
}
