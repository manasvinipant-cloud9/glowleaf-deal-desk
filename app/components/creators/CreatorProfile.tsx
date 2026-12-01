"use client";
import { ArrowLeft, Lock, Mail } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { campaignName } from "../data/derive";
import { aggregateCreators, counterOffers, inviteTimeline, stageOf, type TimelineEvent } from "../data/selectors";
import { uniqueNames } from "../data/metrics";
import { useWorkspace } from "../data/WorkspaceProvider";
import { inr, plural } from "../format";
import { StateChip } from "../StateChip";
import { feePoints } from "../campaigns/InviteDrawer";
import { FeeScale } from "../ui/FeeScale";
import { PageHeader } from "../ui/PageHeader";
import { EmptyState, Skeleton } from "../ui/Skeleton";
import { Tabs } from "../ui/Tabs";
import { Timeline } from "../ui/Timeline";
import { useQueryState } from "../ui/useQueryState";

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "-");

export function CreatorProfile({ email }: { email: string }) {
  const { details, loading } = useWorkspace();
  const [tab, setTab] = useQueryState("tab", "overview");
  const names = useMemo(() => uniqueNames(details), [details]);
  const c = useMemo(() => aggregateCreators(details).find((x) => x.email === decodeURIComponent(email).toLowerCase()), [details, email]);

  if (loading && !c) return <><Skeleton className="mb-4 h-10 w-80" /><Skeleton className="h-64" /></>;
  if (!c) return <EmptyState title="Creator not found" body="They may not be in any campaign yet." action={<Link href="/creators" className="btn">Back to creators</Link>} />;

  const confirmed = c.entries.filter((e) => e.i.state === "CONFIRMED");
  const declined = c.entries.filter((e) => e.i.state === "DECLINED");
  const events: (TimelineEvent & { camp: string })[] = c.entries.flatMap(({ d, i }) => inviteTimeline(d, i.uid).map((e) => ({ ...e, camp: names.get(d.batch.id) ?? campaignName(d) }))).sort((a, b) => (a.at < b.at ? -1 : 1));
  const reminders = c.entries.flatMap(({ d, i }) => d.messages.filter((m) => m.invite_uid === i.uid && m.kind === "REMINDER"));
  const latest = events.filter((e) => e.kind === "email-in").pop();

  return (
    <>
      <Link href="/creators" className="mb-3 inline-flex items-center gap-1.5 text-[14px] text-muted hover:text-ink"><ArrowLeft size={15} strokeWidth={1.75} aria-hidden />All creators</Link>
      <PageHeader eyebrow={`Creator · ${c.creatorId}`} title={c.name} subtitle={<span className="inline-flex flex-wrap items-center gap-x-4 gap-y-1"><span className="inline-flex items-center gap-1.5"><Mail size={15} strokeWidth={1.75} aria-hidden />{c.email}</span>{c.niche && <span className="tone-sage rounded-full px-2.5 py-0.5 text-[13px] font-semibold">{c.niche}</span>}{c.optedOut && <span className="tone-danger rounded-full px-2.5 py-0.5 text-[13px] font-semibold">Opted out of emails</span>}</span>} />
      <Tabs label="Creator sections" tabs={[{ key: "overview", label: "Overview" }, { key: "campaigns", label: "Campaign history", count: c.entries.length }, { key: "negotiations", label: "Negotiation history" }, { key: "conversation", label: "Conversation", count: events.filter((e) => e.kind !== "decision").length }]} active={tab} onChange={(k) => setTab(k)} />
      <div className="mt-5" role="tabpanel">
        {tab === "overview" && (
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="card"><h2 className="mb-4 text-[20px]">Profile</h2>
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-[15px]">
                <dt className="text-muted">Name</dt><dd className="font-medium">{c.name}</dd><dt className="text-muted">Creator ID</dt><dd className="font-medium">{c.creatorId}</dd><dt className="text-muted">Email</dt><dd className="break-all font-medium">{c.email}</dd>
                <dt className="text-muted">Niche</dt><dd className="font-medium">{c.niche || "-"}</dd><dt className="text-muted">Standard fee</dt><dd className="font-medium tabular-nums">{inr(c.standardFee)}</dd>
                <dt className="text-muted">Approved maximum</dt><dd className="flex items-center gap-1.5 text-muted"><Lock size={13} strokeWidth={1.75} aria-hidden />Held privately by the system</dd></dl></section>
            <section className="card"><h2 className="mb-4 text-[20px]">At a glance</h2>
              <div className="grid grid-cols-2 gap-3">{([["Campaigns", c.entries.length], ["Confirmed deals", confirmed.length], ["Declined", declined.length], ["Reminders received", reminders.length]] as const).map(([k, v]) => (<div key={k} className="rounded-[10px] bg-surface-2 px-4 py-3"><p className="stat text-[28px] leading-none">{v}</p><p className="mt-1 text-[13px] text-muted">{k}</p></div>))}</div>
              <p className="mt-4 text-[14px] text-muted">Total agreed: <b className="text-ink">{inr(confirmed.reduce((s, e) => s + (e.i.final_fee ?? 0), 0))}</b>. Last contact {when(c.lastContact)}.</p></section>
            <section className="card lg:col-span-2"><h2 className="mb-3 text-[20px]">Latest response</h2>{latest ? <blockquote className="border-l-2 border-[var(--sage)] pl-4 text-[16px]">“{(latest.body ?? "").slice(0, 400)}”<footer className="mt-1 text-[12px] text-muted">{when(latest.at)} · {latest.camp}</footer></blockquote> : <p className="text-muted">This creator has not replied yet.</p>}</section>
          </div>)}

        {tab === "campaigns" && (
          <section className="card"><ul className="divide-y divide-line-soft">
            {c.entries.map(({ d, i }) => (<li key={i.uid} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0"><Link href={`/campaigns/${d.batch.id}?invite=${i.invite_id}`} className="font-medium hover:underline">{names.get(d.batch.id)}</Link><p className="text-[13px] text-muted">{i.invite_id} · invited {when(i.invited_at)} · {plural(i.reminder_count, "reminder")}</p></div>
              <div className="flex items-center gap-4"><span className="tabular-nums">{i.state === "CONFIRMED" ? <b>{inr(i.final_fee)}</b> : <span className="text-muted">{inr(i.standard_fee)} offered</span>}</span><StateChip state={i.state} /></div></li>))}
          </ul></section>)}

        {tab === "negotiations" && (
          <div className="space-y-4">{c.entries.map(({ d, i }) => { const ctr = counterOffers(d, i.uid); return (
            <section key={i.uid} className="card"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-[19px]">{names.get(d.batch.id)} <span className="text-[14px] font-normal text-muted">· {i.invite_id}</span></h2><span className="tone-sage rounded-full px-2.5 py-1 text-[12px] font-semibold">{stageOf(i)}</span></div>
              <dl className="grid gap-3 sm:grid-cols-4">{([["Initial offer", inr(i.standard_fee)], ["Creator asked", i.highest_ask ? inr(i.highest_ask) : "No request"], ["Counteroffer", ctr.length ? inr(ctr[ctr.length - 1]) : "None"], ["Final agreed", i.final_fee ? inr(i.final_fee) : "-"]] as const).map(([k, v]) => (<div key={k} className="rounded-[10px] bg-surface-2 px-3 py-2.5"><dt className="text-[12px] text-muted">{k}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>))}</dl>
              <div className="mt-2"><FeeScale points={feePoints(i, ctr)} /></div>
              <Link href={`/negotiations?batch=${d.batch.id}&invite=${i.invite_id}`} className="btn btn-sm mt-3">Open in Negotiation Centre</Link></section>); })}</div>)}

        {tab === "conversation" && (
          <section className="card">
            <p className="mb-4 text-[13px] text-muted">{plural(events.filter((e) => e.kind !== "decision").length, "message")} across {plural(c.entries.length, "campaign")}. Decisions are shown in grey.</p>
            <Timeline events={events.map((e) => ({ ...e, title: `${e.title} · ${e.camp}` }))} empty="No emails yet." /></section>)}
      </div>
    </>
  );
}
