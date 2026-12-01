"use client";
import { Handshake, Lock, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { campaignName, type Detail, type InviteRow } from "../data/derive";
import { counterOffers, inviteTimeline, stageOf, type Stage } from "../data/selectors";
import { uniqueNames } from "../data/metrics";
import { useWorkspace } from "../data/WorkspaceProvider";
import { inr, plural } from "../format";
import { StateChip } from "../StateChip";
import { feePoints } from "../campaigns/InviteDrawer";
import { DataTable, type Column } from "../ui/DataTable";
import { FeeScale } from "../ui/FeeScale";
import { PageHeader } from "../ui/PageHeader";
import { EmptyState, ErrorState, SkeletonRows } from "../ui/Skeleton";
import { Tabs } from "../ui/Tabs";
import { Timeline } from "../ui/Timeline";
import { useQueryState } from "../ui/useQueryState";

interface Row { d: Detail; i: InviteRow; stage: Stage }
const TAB_STAGES: Record<string, Stage[] | null> = { all: null, awaiting: ["Awaiting response"], counter: ["Counteroffer"], confirmed: ["Confirmed"], declined: ["Declined"] };

export function NegotiationCentre() {
  const { details, loading, error, refresh } = useWorkspace();
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const [tab, setTab] = useQueryState("tab", "all");
  const [q, setQ] = useState("");
  const detailRef = useRef<HTMLDivElement>(null);
  const batchFilter = sp.get("campaign"); // filter by campaign; ?batch=&invite= selects one negotiation
  const selBatch = sp.get("batch"), selInvite = sp.get("invite");

  const names = useMemo(() => uniqueNames(details), [details]);
  const all: Row[] = useMemo(() => details.filter((d) => !batchFilter || d.batch.id === batchFilter).flatMap((d) => d.invites.map((i) => ({ d, i, stage: stageOf(i) }))), [details, batchFilter]);
  const tabs = [{ key: "all", label: "All negotiations", count: all.length }, { key: "awaiting", label: "Awaiting response", count: all.filter((r) => r.stage === "Awaiting response").length },
    { key: "counter", label: "Counteroffers", count: all.filter((r) => r.stage === "Counteroffer").length }, { key: "confirmed", label: "Confirmed", count: all.filter((r) => r.stage === "Confirmed").length }, { key: "declined", label: "Declined", count: all.filter((r) => r.stage === "Declined").length }];
  const rows = useMemo(() => all.filter((r) => (TAB_STAGES[tab] ?? null) === null || TAB_STAGES[tab]!.includes(r.stage)).filter((r) => { const s = q.trim().toLowerCase(); return !s || `${r.i.creator_name} ${r.i.invite_id} ${r.i.creator_email}`.toLowerCase().includes(s); }), [all, tab, q]);

  const selected = rows.find((r) => r.d.batch.id === selBatch && r.i.invite_id === selInvite) ?? rows[0];
  const pick = (r: Row) => { const n = new URLSearchParams(sp.toString()); n.set("batch", r.d.batch.id); n.set("invite", r.i.invite_id); router.replace(`${path}?${n.toString()}`, { scroll: false }); if (window.innerWidth < 1024) setTimeout(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); };

  const cols: Column<Row>[] = [
    { key: "who", label: "Creator", sortValue: (r) => r.i.creator_name.toLowerCase(), render: (r) => <button type="button" onClick={() => pick(r)} aria-current={selected === r} className={`text-left font-medium hover:underline ${selected === r ? "text-[var(--forest)]" : ""}`}>{r.i.creator_name}<span className="block text-[12px] font-normal text-muted">{r.i.invite_id} · {names.get(r.d.batch.id)}</span></button> },
    { key: "stage", label: "Stage", sortValue: (r) => r.stage, render: (r) => <StateChip state={r.i.state} /> },
    { key: "std", label: "Standard", align: "right", sortValue: (r) => r.i.standard_fee, render: (r) => inr(r.i.standard_fee) },
    { key: "ask", label: "Asked", align: "right", sortValue: (r) => r.i.highest_ask ?? 0, render: (r) => (r.i.highest_ask ? inr(r.i.highest_ask) : "-") },
    { key: "now", label: "Now", align: "right", sortValue: (r) => r.i.final_fee ?? r.i.current_offer ?? 0, render: (r) => (r.i.state === "CONFIRMED" ? <b>{inr(r.i.final_fee)}</b> : ["DECLINED", "NO_RESPONSE", "ESCALATED"].includes(r.i.state) ? "-" : inr(r.i.current_offer)) },
  ];

  const s = selected;
  const ctr = s ? counterOffers(s.d, s.i.uid) : [];
  const decisions = s ? s.d.decisions.filter((x) => x.invite_uid === s.i.uid) : [];
  const why = decisions.length ? decisions[decisions.length - 1] : null;

  return (
    <>
      <PageHeader eyebrow="Operations" title="Negotiations" subtitle="Every offer, request and agreement, checked against the approved limits." />
      {batchFilter && <p className="mb-3 flex flex-wrap items-center gap-2 text-[14px]">Showing one campaign. <button className="btn btn-sm" onClick={() => router.replace(path, { scroll: false })}>Show all campaigns</button></p>}
      <Tabs label="Negotiation stages" tabs={tabs} active={tab} onChange={(k) => setTab(k)} />
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <section className="card" aria-label="Negotiation list">
          <div className="relative mb-4"><Search size={16} strokeWidth={1.75} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><label className="sr-only" htmlFor="nq">Search negotiations</label><input id="nq" className="input !pl-9" placeholder="Search creator or INV-001" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          {loading ? <SkeletonRows /> : error && !details.length ? <ErrorState message={error} onRetry={refresh} />
            : <DataTable caption="Negotiations" columns={cols} rows={rows} rowKey={(r) => `${r.d.batch.id}:${r.i.uid}`} pageSize={10} minWidth={420} empty={<EmptyState icon={<Handshake size={28} strokeWidth={1.5} />} title="No negotiations here" body={all.length ? "Try another stage or clear the search." : "Negotiations start as soon as creators reply."} />} />}
        </section>

        <section ref={detailRef} className="card lg:sticky lg:top-[132px]" aria-label="Negotiation detail" aria-live="polite">
          {!s ? <EmptyState title="Select a negotiation" body="Choose a creator on the left to see the full story." /> : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="eyebrow">{s.i.invite_id} · <Link className="hover:underline" href={`/campaigns/${s.d.batch.id}`}>{names.get(s.d.batch.id) ?? campaignName(s.d)}</Link></p><h2 className="text-[26px]"><Link href={`/creators/${encodeURIComponent(s.i.creator_email)}`} className="hover:underline">{s.i.creator_name}</Link></h2></div><StateChip state={s.i.state} /></div>
              <dl className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 text-[14px]">
                {([["Standard fee", inr(s.i.standard_fee)], ["Creator asked", s.i.highest_ask ? inr(s.i.highest_ask) : "No request"], ["Our counteroffer", ctr.length ? inr(ctr[ctr.length - 1]) : "None"], ["Current offer", ["CONFIRMED", "DECLINED", "NO_RESPONSE", "ESCALATED"].includes(s.i.state) ? "-" : inr(s.i.current_offer)], ["Final agreed", s.i.final_fee ? inr(s.i.final_fee) : "-"], ["Mode", s.d.batch.mode === "save_money" ? "Save money" : "Close fast"], ["Status", s.stage], ["Rounds used", `${s.i.rounds} of 3`], ["Approved maximum", "Protected"]] as const).map(([k, v]) => (
                  <div key={k} className="rounded-[8px] bg-surface-2 px-3 py-2"><dt className="flex items-center gap-1 text-[12px] text-muted">{k === "Approved maximum" && <Lock size={11} strokeWidth={1.75} aria-hidden />}{k}</dt><dd className="truncate font-semibold tabular-nums">{v}</dd></div>))}
              </dl>
              {why && <p className="mt-4 rounded-[10px] border border-line-soft bg-[var(--surface-raised)] px-4 py-3 text-[14px]"><span className="font-semibold">Why the desk did this (rule {why.rule}): </span>{why.explanation}</p>}
              <h3 className="mt-5 text-[18px]">Fee comparison</h3><FeeScale points={feePoints(s.i, ctr)} />
              <h3 className="mb-3 mt-2 text-[18px]">Timeline</h3><Timeline events={inviteTimeline(s.d, s.i.uid)} />
              <p className="mt-5 flex items-start gap-1.5 border-t border-line-soft pt-3 text-[12px] text-muted"><Lock size={12} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden />This page is read-only. The system will never agree to, or offer, a fee above the approved maximum, whatever a creator says. {plural(decisions.length, "decision")} recorded.</p>
            </>)}
        </section>
      </div>
    </>
  );
}
