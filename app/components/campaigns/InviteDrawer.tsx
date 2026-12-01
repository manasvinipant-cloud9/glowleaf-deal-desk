"use client";
import { ExternalLink, X } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import type { Detail, InviteRow } from "../data/derive";
import { counterOffers, inviteTimeline, latestReplyText } from "../data/selectors";
import { inr } from "../format";
import { StateChip } from "../StateChip";
import { FeeScale, type FeePoint } from "../ui/FeeScale";
import { Timeline } from "../ui/Timeline";

export function feePoints(i: InviteRow, counters: number[] = []): FeePoint[] {
  const p: FeePoint[] = [{ key: "std", label: "Standard fee", value: i.standard_fee, tone: "neutral" }];
  if (i.highest_ask) p.push({ key: "ask", label: "Creator asked", value: i.highest_ask, tone: "warning" });
  const ctr = counters[counters.length - 1];
  if (ctr && ctr !== i.final_fee) p.push({ key: "ctr", label: "Our counteroffer", value: ctr, tone: "info" });
  if (i.final_fee) p.push({ key: "fin", label: "Agreed", value: i.final_fee, tone: "success" });
  return p;
}

/** Everything about one invitation, from the real record. Opens from any list that shows invitations. */
export function InviteDrawer({ d, invite, onClose }: { d: Detail; invite: InviteRow; onClose: () => void }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const reply = latestReplyText(d, invite.uid);
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[rgba(16,61,45,0.35)]" onMouseDown={onClose} role="presentation">
      <aside role="dialog" aria-modal="true" aria-labelledby="inv-h" className="h-full w-full max-w-xl overflow-y-auto bg-[var(--surface-raised)] p-6" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div><p className="eyebrow">{invite.invite_id}</p><h2 id="inv-h" className="text-[26px]">{invite.creator_name}</h2><div className="mt-2"><StateChip state={invite.state} /></div></div>
          <button className="btn btn-ghost btn-sm !px-2" aria-label="Close" onClick={onClose}><X size={18} strokeWidth={1.75} aria-hidden /></button>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-3 text-[14px]">
          {([["Email", invite.creator_email], ["Niche", invite.niche || "-"], ["Standard fee", inr(invite.standard_fee)], ["Rounds used", String(invite.rounds)], [invite.state === "CONFIRMED" ? "Agreed fee" : "Fee on the table", invite.state === "CONFIRMED" ? inr(invite.final_fee) : ["DECLINED", "NO_RESPONSE", "ESCALATED"].includes(invite.state) ? "None open" : inr(invite.current_offer)], ["Reminders sent", String(invite.reminder_count)]] as const).map(([k, v]) => (
            <div key={k} className="rounded-[8px] bg-surface-2 px-3 py-2"><dt className="text-[12px] text-muted">{k}</dt><dd className="truncate font-medium tabular-nums">{v}</dd></div>))}
        </dl>
        <section className="mt-6"><h3 className="mb-1 text-[18px]">Fee comparison</h3><FeeScale points={feePoints(invite, counterOffers(d, invite.uid))} /></section>
        {reply && <section className="mt-6"><h3 className="mb-2 text-[18px]">Latest reply</h3><blockquote className="rounded-[10px] border-l-2 border-[var(--sage)] bg-surface-2 px-4 py-3 text-[15px]">“{reply.slice(0, 400)}”</blockquote></section>}
        <section className="mt-6"><h3 className="mb-3 text-[18px]">Conversation and decisions</h3><Timeline events={inviteTimeline(d, invite.uid)} /></section>
        <div className="mt-6 flex flex-wrap gap-2 border-t border-line-soft pt-4">
          <Link href={`/creators/${encodeURIComponent(invite.creator_email)}`} className="btn btn-sm"><ExternalLink size={14} strokeWidth={1.75} aria-hidden />Creator profile</Link>
          <Link href={`/negotiations?batch=${d.batch.id}&invite=${invite.invite_id}`} className="btn btn-sm"><ExternalLink size={14} strokeWidth={1.75} aria-hidden />Negotiation</Link>
        </div>
      </aside>
    </div>
  );
}
