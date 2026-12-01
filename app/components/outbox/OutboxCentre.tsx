"use client";
import { ArrowDownLeft, ArrowUpRight, Inbox, MailWarning, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { buildMessages, isFailed, sentOk, threadOf, type Msg, type OutboxApiRow } from "../data/messages";
import { KIND_LABEL } from "../data/selectors";
import { uniqueNames } from "../data/metrics";
import { useWorkspace } from "../data/WorkspaceProvider";
import { DeliveryChip } from "../StateChip";
import { PageHeader } from "../ui/PageHeader";
import { EmptyState, ErrorState, SkeletonRows } from "../ui/Skeleton";
import { Tabs } from "../ui/Tabs";
import { useQueryState } from "../ui/useQueryState";

const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const PAGE = 25;
const TAB_TEST: Record<string, (m: Msg) => boolean> = {
  all: () => true, sent: sentOk, received: (m) => m.dir === "IN", reminders: (m) => m.kind === "REMINDER", failed: isFailed, escalations: (m) => m.kind === "ESCALATION",
};

export function OutboxCentre() {
  const { details, loading, error, refresh } = useWorkspace();
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const [tab, setTab] = useQueryState("tab", "all");
  const [q, setQ] = useState("");
  const [campaign, setCampaign] = useState(sp.get("batch") ?? "");
  const [limit, setLimit] = useState(PAGE);
  const [api, setApi] = useState<OutboxApiRow[]>([]);
  const [apiError, setApiError] = useState(false);
  const detailRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    const load = async () => { try { const r = await fetch("/api/outbox?limit=1000", { cache: "no-store" }); const j = await r.json(); if (live && j?.ok) { setApi(j.emails); setApiError(false); } } catch { if (live) setApiError(true); } };
    load(); const t = setInterval(() => document.visibilityState === "visible" && load(), 8000);
    return () => { live = false; clearInterval(t); };
  }, []);

  const names = useMemo(() => uniqueNames(details), [details]);
  const all = useMemo(() => buildMessages(details, api), [details, api]);
  const inScope = useMemo(() => all.filter((m) => !campaign || m.batchId === campaign), [all, campaign]);
  const tabs = [{ key: "all", label: "All messages" }, { key: "sent", label: "Sent" }, { key: "received", label: "Received" }, { key: "reminders", label: "Reminders" }, { key: "failed", label: "Failed" }, { key: "escalations", label: "Escalations" }]
    .map((t) => ({ ...t, count: inScope.filter(TAB_TEST[t.key]).length }));
  const rows = useMemo(() => inScope.filter(TAB_TEST[tab] ?? TAB_TEST.all).filter((m) => { const s = q.trim().toLowerCase(); return !s || `${m.subject} ${m.creator ?? ""} ${m.to} ${m.from} ${m.inviteId ?? ""} ${m.campaign}`.toLowerCase().includes(s); }), [inScope, tab, q]);

  const msgParam = sp.get("msg"), threadParam = sp.get("thread");
  const selected = rows.find((m) => m.id === msgParam) ?? (threadParam ? rows.find((m) => m.inviteId === threadParam && (!sp.get("batch") || m.batchId === sp.get("batch"))) : undefined) ?? rows[0];
  const thread = selected ? threadOf(all, selected) : [];
  const pick = (m: Msg) => { const n = new URLSearchParams(sp.toString()); n.set("msg", m.id); n.delete("thread"); router.replace(`${path}?${n.toString()}`, { scroll: false }); if (window.innerWidth < 1024) setTimeout(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); };
  const failedInThread = thread.filter(isFailed).length;

  return (
    <>
      <PageHeader eyebrow="Communication" title="Outbox" subtitle="Every email the desk sent or received, grouped into conversations. “Simulated” means a test address or log mode, so nothing was delivered." />
      <Tabs label="Message types" tabs={tabs} active={tab} onChange={(k) => { setLimit(PAGE); setTab(k); }} />
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <section className="card" aria-label="Email list">
          <div className="mb-4 grid gap-2 sm:grid-cols-[1fr_auto]">
            <div className="relative"><Search size={16} strokeWidth={1.75} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><label className="sr-only" htmlFor="oq">Search emails</label><input id="oq" className="input !pl-9" placeholder="Search creator, subject or INV-001" value={q} onChange={(e) => setQ(e.target.value)} /></div>
            <div><label className="sr-only" htmlFor="oc">Campaign</label><select id="oc" className="input" value={campaign} onChange={(e) => { setCampaign(e.target.value); setLimit(PAGE); }}><option value="">All campaigns</option>{details.map((d) => <option key={d.batch.id} value={d.batch.id}>{names.get(d.batch.id)}</option>)}</select></div>
          </div>
          {apiError && <div className="mb-3"><ErrorState message="Some older emails could not be loaded." onRetry={refresh} /></div>}
          {loading && !all.length ? <SkeletonRows rows={6} /> : error && !details.length ? <ErrorState message={error} onRetry={refresh} />
            : rows.length === 0 ? <EmptyState icon={<Inbox size={28} strokeWidth={1.5} />} title={all.length ? "No emails match" : "No emails yet"} body={all.length ? "Try another tab or clear the search." : "Emails appear here as soon as outreach starts."} action={!all.length && <Link href="/deal-desk" className="btn btn-primary">Start a campaign</Link>} />
            : (<>
              <ul className="divide-y divide-line-soft" aria-label="Emails">
                {rows.slice(0, limit).map((m) => (
                  <li key={m.id}>
                    <button type="button" onClick={() => pick(m)} aria-current={selected?.id === m.id} className={`flex w-full gap-3 px-2 py-3 text-left transition-colors hover:bg-surface-2 ${selected?.id === m.id ? "bg-sage-soft/50" : ""}`}>
                      <span className={`tone-${isFailed(m) ? "danger" : m.dir === "IN" ? "sage" : "info"} mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full`}>{isFailed(m) ? <MailWarning size={15} strokeWidth={1.75} aria-hidden /> : m.dir === "IN" ? <ArrowDownLeft size={15} strokeWidth={1.75} aria-hidden /> : <ArrowUpRight size={15} strokeWidth={1.75} aria-hidden />}</span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3"><span className="truncate font-medium">{m.creator ?? (m.dir === "IN" ? m.from : m.to)}</span><time dateTime={m.at} className="shrink-0 text-[12px] text-muted">{when(m.at)}</time></span>
                        <span className="block truncate text-[14px]">{m.subject}</span>
                        <span className="mt-1 flex flex-wrap items-center gap-1.5"><span className="tone-sage rounded-full px-2 py-0.5 text-[11px] font-semibold">{KIND_LABEL[m.kind] ?? m.kind}</span>{m.inviteId && <span className="text-[12px] text-muted">{m.inviteId}</span>}<span className="truncate text-[12px] text-muted">{m.campaign}</span>{m.dir === "OUT" && m.delivery && <DeliveryChip d={m.delivery} />}</span>
                      </span>
                    </button>
                  </li>))}
              </ul>
              {rows.length > limit && <div className="mt-3 text-center"><button className="btn btn-sm" onClick={() => setLimit((l) => l + PAGE)}>Show more ({rows.length - limit} left)</button></div>}
              <p className="mt-3 text-[12px] text-muted">{rows.length} {rows.length === 1 ? "email" : "emails"}</p>
            </>)}
        </section>

        <section ref={detailRef} className="card lg:sticky lg:top-[132px]" aria-label="Conversation" aria-live="polite">
          {!selected ? <EmptyState title="Select an email" body="Choose a message on the left to read the whole conversation." /> : (
            <>
              <div className="mb-1"><p className="eyebrow">Conversation{selected.inviteId ? ` · ${selected.inviteId}` : ""}</p>
                <h2 className="text-[24px]">{selected.creator ? <Link className="hover:underline" href={`/creators/${encodeURIComponent(selected.creatorEmail ?? "")}`}>{selected.creator}</Link> : KIND_LABEL[selected.kind] ?? selected.kind}</h2>
                <p className="text-[13px] text-muted">{selected.batchId ? <Link className="hover:underline" href={`/campaigns/${selected.batchId}`}>{selected.campaign}</Link> : selected.campaign} · {thread.length} {thread.length === 1 ? "message" : "messages"}</p></div>
              {failedInThread > 0 && <div role="alert" className="tone-danger my-4 flex items-start gap-2 rounded-[10px] px-4 py-3 text-[14px]"><MailWarning size={17} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden /><span><b>{failedInThread} {failedInThread === 1 ? "email" : "emails"} failed to deliver.</b> The message is stored here, but the email service did not send it. Check the email connection under Settings.</span></div>}
              <ol className="mt-4 space-y-3">
                {thread.map((m) => (
                  <li key={m.id} id={`m-${m.id}`} className={`rounded-[12px] border px-4 py-3 ${isFailed(m) ? "border-[var(--danger)]/50 bg-[var(--danger-bg)]" : m.dir === "IN" ? "border-line-soft bg-surface-2" : "border-line bg-[var(--surface-raised)]"} ${m.id === selected.id ? "ring-2 ring-[var(--sage)]" : ""}`}>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="tone-sage inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] font-semibold">{m.dir === "IN" ? <ArrowDownLeft size={12} aria-hidden /> : <ArrowUpRight size={12} aria-hidden />}{KIND_LABEL[m.kind] ?? m.kind}</span>
                      {m.dir === "OUT" && m.delivery && <DeliveryChip d={m.delivery} />}
                      <time className="ml-auto text-[12px] text-muted" dateTime={m.at}>{when(m.at)}</time>
                    </div>
                    <p className="mt-2 text-[12px] text-muted">{m.dir === "IN" ? `From ${m.from}` : `To ${m.to}`}</p>
                    <p className="mt-1 font-medium">{m.subject}</p>
                    <p className="mt-2 whitespace-pre-wrap text-[14px]">{m.body.length > 1500 ? `${m.body.slice(0, 1500)}…` : m.body || "(no text)"}</p>
                  </li>))}
              </ol>
            </>)}
        </section>
      </div>
    </>
  );
}
