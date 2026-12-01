"use client";
import { Check, CircleHelp, Flag, Info, Lock, Mail, MessageSquareQuote, ThumbsDown, ThumbsUp } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { Detail, InviteRow } from "../data/derive";
import { latestReplyText } from "../data/selectors";
import { uniqueNames } from "../data/metrics";
import { useWorkspace } from "../data/WorkspaceProvider";
import { TOPICS, inr } from "../format";
import { EmptyState, ErrorState, Skeleton } from "../ui/Skeleton";
import { PageHeader } from "../ui/PageHeader";
import { Tabs } from "../ui/Tabs";
import { useQueryState } from "../ui/useQueryState";
import { DeliveryChip } from "../StateChip";

const CATEGORY: Record<string, string> = {
  EXCLUSIVITY: "Exclusivity request", USAGE_RIGHTS_ADS: "Advertising or content usage rights",
  EXTRA_DELIVERABLES: "Other unsupported request", TIMELINE_CHANGE: "Other unsupported request", PAYMENT_TERMS: "Other unsupported request",
  BARTER_OR_PRODUCT_ONLY: "Other unsupported request", LEGAL_OR_CONTRACT: "Other unsupported request", OTHER_NOT_IN_BRIEF: "Other unsupported request", FEE_ABOVE_MAX_ASSERTION: "Safety check",
};
const SOURCE: Record<string, string> = { merged: "The AI read this reply, and the safety-net rules double-checked it.", gemini: "The AI read this reply.", heuristic: "The AI was unavailable, so the safety-net rules read this reply." };
const when = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "-");

interface Esc { d: Detail; i: InviteRow; categories: string[]; topics: string[]; at: string; decision: Detail["decisions"][number] | undefined; quote: string | null; notice: Detail["messages"][number] | undefined; campaign: string }

export function EscalationCentre() {
  const { details, loading, error, refresh } = useWorkspace();
  const sp = useSearchParams();
  const [tab, setTab] = useQueryState("tab", "pending");
  const [cat, setCat] = useState("");
  const focusBatch = sp.get("batch"), focusInvite = sp.get("invite");
  const names = useMemo(() => uniqueNames(details), [details]);

  const items: Esc[] = useMemo(() => details.flatMap((d) => d.invites.filter((i) => i.state === "ESCALATED").map((i) => {
    const topics = String(i.reason ?? "").split(",").filter(Boolean);
    const decision = [...d.decisions].reverse().find((x) => x.invite_uid === i.uid && x.to_state === "ESCALATED");
    return { d, i, topics, categories: [...new Set(topics.map((t) => CATEGORY[t] ?? "Other unsupported request"))], at: decision?.at ?? i.closed_at ?? i.last_inbound_at ?? d.batch.created_at, decision,
      quote: latestReplyText(d, i.uid), notice: d.messages.find((m) => m.invite_uid === i.uid && m.kind === "ESCALATION"), campaign: names.get(d.batch.id) ?? "" };
  })).sort((a, b) => (a.at < b.at ? 1 : -1)), [details, names]);

  // Nothing in the backend records a manager's decision yet, so every escalation is pending.
  const pending = items, resolved: Esc[] = [];
  const shown = (tab === "resolved" ? resolved : tab === "all" ? items : pending).filter((e) => !cat || e.categories.includes(cat));
  const cats = [...new Set(items.flatMap((e) => e.categories))];

  useEffect(() => { if (loading || !focusInvite) return; const el = document.getElementById(`esc-${focusBatch}-${focusInvite}`); if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "center" }), 150); }, [loading, focusBatch, focusInvite, items.length]);

  return (
    <>
      <section className="relative mb-7 overflow-hidden rounded-[14px] border border-line bg-[var(--surface-2)] px-6 py-8 md:px-10 md:py-10" aria-labelledby="esc-h">
        <div aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-[var(--warning)]" />
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl"><p className="eyebrow mb-2 flex items-center gap-1.5"><Flag size={13} strokeWidth={2} aria-hidden />Escalations</p>
            <h1 id="esc-h" className="text-[36px] leading-[1.08] md:text-[46px]">Your attention, where it matters.</h1>
            <p className="mt-3 text-[16px] text-muted">The desk handles fees on its own. Anything it must not decide, such as exclusivity or ad reuse, waits here for you. It is never agreed and never refused.</p></div>
          <div className="text-right"><p className="stat text-[64px] leading-none text-[var(--warning)]">{pending.length}</p><p className="mt-1 text-[14px] text-muted">{pending.length === 1 ? "waiting for you" : "waiting for you"}</p></div>
        </div>
      </section>

      <Tabs label="Escalation status" tabs={[{ key: "pending", label: "Pending", count: pending.length }, { key: "resolved", label: "Resolved", count: resolved.length }, { key: "all", label: "All escalations", count: items.length }]} active={tab} onChange={(k) => setTab(k)} />
      {cats.length > 1 && (
        <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filter by category">
          <button className={`btn btn-sm ${!cat ? "btn-primary" : ""}`} onClick={() => setCat("")}>All categories</button>
          {cats.map((c) => <button key={c} className={`btn btn-sm ${cat === c ? "btn-primary" : ""}`} onClick={() => setCat(cat === c ? "" : c)}>{c}</button>)}
        </div>)}

      <div className="mt-5 space-y-4">
        {loading ? [0, 1].map((i) => <Skeleton key={i} className="h-56" />)
          : error && !details.length ? <ErrorState message={error} onRetry={refresh} />
          : shown.length === 0 ? <EmptyState icon={tab === "resolved" ? <Info size={30} strokeWidth={1.5} /> : <Check size={30} strokeWidth={1.5} />}
              title={tab === "resolved" ? "No recorded decisions yet" : items.length ? "Nothing matches this filter" : "Nothing needs you"}
              body={tab === "resolved" ? "When a manager decision can be recorded, resolved escalations and the final human decision will be kept here." : items.length ? "Clear the category filter to see everything." : "When a creator asks for something the brief does not cover, it will appear here and the desk will email you."} />
          : shown.map((e) => {
              const c = e.decision?.classifier;
              const focused = e.d.batch.id === focusBatch && e.i.invite_id === focusInvite;
              return (
                <article key={`${e.d.batch.id}:${e.i.uid}`} id={`esc-${e.d.batch.id}-${e.i.invite_id}`} className={`card !p-0 transition-shadow ${focused ? "ring-2 ring-[var(--warning)]" : ""}`}>
                  <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line-soft px-6 py-4">
                    <div><p className="eyebrow">{e.i.invite_id} · <Link href={`/campaigns/${e.d.batch.id}`} className="hover:underline">{e.campaign}</Link></p>
                      <h2 className="text-[24px]"><Link href={`/creators/${encodeURIComponent(e.i.creator_email)}`} className="hover:underline">{e.i.creator_name}</Link></h2></div>
                    <div className="flex flex-wrap items-center gap-1.5">{e.categories.map((x) => <span key={x} className="tone-warning rounded-full px-2.5 py-1 text-[12px] font-semibold">{x}</span>)}
                      <span className="tone-warning rounded-full px-2.5 py-1 text-[12px] font-semibold">Pending</span></div>
                  </header>

                  <div className="grid gap-5 px-6 py-5 lg:grid-cols-2">
                    <section aria-label="What the creator wrote">
                      <h3 className="mb-2 flex items-center gap-1.5 text-[15px] font-semibold"><MessageSquareQuote size={15} strokeWidth={1.75} aria-hidden />What the creator wrote</h3>
                      {e.quote ? <blockquote className="rounded-[10px] border-l-2 border-[var(--warning)] bg-surface-2 px-4 py-3 text-[16px]">“{e.quote.slice(0, 600)}”</blockquote> : <p className="text-muted">The original message is not available.</p>}
                      <p className="mt-2 text-[12px] text-muted">Received {when(e.i.last_inbound_at)}</p>
                    </section>
                    <section aria-label="How the desk read it">
                      <h3 className="mb-2 flex items-center gap-1.5 text-[15px] font-semibold"><CircleHelp size={15} strokeWidth={1.75} aria-hidden />How the desk read it</h3>
                      <dl className="space-y-2 text-[14px]">
                        <div><dt className="text-[12px] text-muted">AI interpretation</dt><dd>{c ? <>Raised {e.topics.map((t) => (TOPICS[t] ?? t).toLowerCase()).join(" and ")}{c.price_stance && c.price_stance !== "NO_PRICE_SIGNAL" ? <>, and {String(c.price_stance).replace(/_/g, " ").toLowerCase()}{c.proposed_fee_inr ? ` ${inr(Number(c.proposed_fee_inr))}` : ""}</> : null}. <span className="text-muted">{SOURCE[c.source] ?? ""}</span></> : "Not recorded."}</dd></div>
                        <div><dt className="text-[12px] text-muted">Reason for escalation</dt><dd>{(e.decision?.explanation ?? "The reply raised something outside the brief.").replace(/\b[A-Z]{3,}(?:_[A-Z]+)+\b/g, (c) => (TOPICS[c] ?? c).toLowerCase())}</dd></div>
                        <div><dt className="text-[12px] text-muted">Escalated</dt><dd>{when(e.at)}</dd></div>
                        <div><dt className="text-[12px] text-muted">Fee on file</dt><dd className="tabular-nums">{inr(e.i.standard_fee)} standard</dd></div>
                      </dl>
                    </section>
                  </div>

                  <footer className="border-t border-line-soft bg-surface px-6 py-4">
                    <p className="mb-2 flex flex-wrap items-center gap-2 text-[13px] text-muted"><Mail size={14} strokeWidth={1.75} aria-hidden />Manager email {e.notice ? <><b className="font-medium text-ink">{e.notice.subject}</b> to {e.notice.to_email}{e.notice.delivery && <DeliveryChip d={e.notice.delivery} />}</> : "not found"}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <a className="btn btn-primary btn-sm" href={`mailto:${e.i.creator_email}?subject=${encodeURIComponent(`[${e.i.invite_id}] Re: Glowleaf × ${e.i.campaign}`)}`}><Mail size={14} strokeWidth={1.75} aria-hidden />Reply to creator</a>
                      <Link className="btn btn-sm" href={`/outbox?batch=${e.d.batch.id}&thread=${e.i.invite_id}`}>View conversation</Link>
                      {([["Approve", ThumbsUp], ["Reject", ThumbsDown], ["Request clarification", CircleHelp], ["Mark resolved", Check]] as const).map(([l, I]) => (
                        <button key={l} className="btn btn-sm" aria-disabled="true" title="Recording a manager decision needs a backend change that has not been approved yet." onClick={(ev) => ev.preventDefault()}><I size={14} strokeWidth={1.75} aria-hidden />{l}</button>))}
                    </div>
                  </footer>
                </article>);
            })}
      </div>

      {pending.length > 0 && (
        <p className="mt-6 flex items-start gap-2 rounded-[10px] bg-surface-2 px-4 py-3 text-[13px] text-muted"><Lock size={14} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden />
          Approve, Reject, Request clarification and Mark resolved are shown but switched off. The system has nowhere to record a manager decision yet, and the AI will never decide these matters for you. Until then, reply to the creator directly: the invitation stays escalated and nothing further is sent to them automatically.</p>)}
    </>
  );
}
