"use client";
import { Activity, ArrowRight, Download, Eye, FileText, Flag, Handshake, Inbox, Mail, MessageSquare, MoreHorizontal, Search, Send, UploadCloud, BarChart3 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { UploadPanel } from "../dealdesk/UploadPanel";
import { useScope } from "../data/FilterProvider";
import { computeOverview, downloadCsv, filterDetails, type CampaignRow, type FeedItem } from "../data/metrics";
import { useWorkspace } from "../data/WorkspaceProvider";
import { FilterBar } from "../shell/FilterBar";
import { inr } from "../format";
import { Donut, HBars, LineChart, PairedBars } from "../ui/charts";
import { DataTable, type Column } from "../ui/DataTable";
import { Dropdown } from "../ui/Dropdown";
import { PageHeader } from "../ui/PageHeader";
import { EmptyState, ErrorState, Skeleton } from "../ui/Skeleton";
import { useToast } from "../ui/Toast";

const greeting = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };

function Kpi({ label, value, sub, ratio, tone = "success", href }: { label: string; value: string; sub?: string; ratio?: number; tone?: string; href?: string }) {
  const body = (
    <div className="card h-full transition-colors hover:border-[var(--sage)]">
      <p className="eyebrow">{label}</p>
      <p className="stat mt-2 text-[34px] leading-none">{value}</p>
      {ratio !== undefined && (
        <div className="mt-3 h-1.5 rounded-full bg-[var(--border-soft)]" role="img" aria-label={`${Math.round(ratio * 100)} percent`}>
          <div className="h-full origin-left rounded-full" style={{ width: `${Math.min(100, ratio * 100)}%`, background: `var(--${tone === "warning" ? "warning" : tone === "info" ? "info" : "forest"})`, animation: "gl-grow .5s ease-out both" }} />
        </div>)}
      {sub && <p className="mt-2 text-[13px] text-muted">{sub}</p>}
    </div>);
  return href ? <Link href={href} className="block">{body}</Link> : body;
}

const FEED_ICON = { invite: Send, reply: MessageSquare, deal: Handshake, reminder: Mail, escalation: Flag } as const;
const FEED_TONE = { invite: "info", reply: "sage", deal: "success", reminder: "neutral", escalation: "warning" } as const;
const ago = (iso: string) => { const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000)); return s < 60 ? "just now" : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : `${Math.floor(s / 86400)} d ago`; };

function AiOperations({ feed }: { feed: FeedItem[] }) {
  return (
    <section className="glass rounded-[12px] p-5" aria-labelledby="ai-h">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="ai-h" className="text-[20px]">AI operations</h2>
        <span className="tone-sage inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold"><span className="size-1.5 animate-pulse rounded-full bg-[var(--forest)]" aria-hidden />Live</span>
      </div>
      {feed.length === 0 ? <p className="py-6 text-center text-muted">Activity will appear here as the desk works.</p> : (
        <ol className="max-h-[440px] space-y-1 overflow-y-auto pr-1">{feed.map((f) => { const I = FEED_ICON[f.kind]; return (
          <li key={f.id}><Link href={f.href} className="flex items-start gap-3 rounded-[8px] px-2 py-2 hover:bg-surface-2">
            <span className={`tone-${FEED_TONE[f.kind]} mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full`}><I size={14} strokeWidth={1.75} aria-hidden /></span>
            <span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-medium">{f.text}</span><span className="block truncate text-[12px] text-muted">{f.sub}</span></span>
            <span className="shrink-0 text-[12px] text-muted">{ago(f.at)}</span>
          </Link></li>); })}</ol>)}
    </section>
  );
}

export function Overview() {
  const { details, loading, error, refresh } = useWorkspace();
  const { scope } = useScope();
  const { toast } = useToast();
  const scoped = useMemo(() => filterDetails(details, scope), [details, scope]);
  const o = useMemo(() => computeOverview(scoped), [scoped]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");

  const rows = useMemo(() => o.rows.filter((r) => (status === "all" || r.status === status) && r.name.toLowerCase().includes(q.trim().toLowerCase())), [o.rows, q, status]);
  const exportCampaign = (id: string) => {
    const d = details.find((x) => x.batch.id === id); if (!d) return;
    downloadCsv(`${d.invites[0]?.campaign ?? "campaign"}-invitations.csv`.replace(/\s+/g, "-"), [
      ["Invite ID", "Creator", "Email", "Niche", "Status", "Standard fee", "Final fee", "Rounds"],
      ...d.invites.map((i) => [i.invite_id, i.creator_name, i.creator_email, i.niche, i.state, i.standard_fee, i.final_fee, i.rounds]),
    ]);
    toast("Invitations exported as CSV.");
  };

  const cols: Column<CampaignRow>[] = [
    { key: "name", label: "Campaign", sortValue: (r) => r.name.toLowerCase(), render: (r) => <Link href={`/campaigns/${r.id}`} className="font-medium hover:underline"><span className="block">{r.name}</span><span className="text-[12px] font-normal text-muted">{new Date(r.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · {r.mode === "save_money" ? "Save money" : "Close fast"}</span></Link> },
    { key: "invited", label: "Invited", align: "right", sortValue: (r) => r.invited, render: (r) => r.invited },
    { key: "confirmed", label: "Confirmed", align: "right", sortValue: (r) => r.confirmed, render: (r) => r.confirmed },
    { key: "pending", label: "Pending", align: "right", sortValue: (r) => r.pending, render: (r) => r.pending },
    { key: "escalated", label: "Escalated", align: "right", sortValue: (r) => r.escalated, render: (r) => r.escalated },
    { key: "status", label: "Status", sortValue: (r) => r.status, render: (r) => (
      <div className="min-w-[110px]"><span className={`tone-${r.status === "Running" ? "info" : "success"} rounded-full px-2.5 py-1 text-[12px] font-semibold`}>{r.status}</span>
        <div className="mt-1.5 h-1 rounded-full bg-[var(--border-soft)]"><div className="h-full rounded-full bg-[var(--forest)]" style={{ width: `${r.invited ? (r.closed / r.invited) * 100 : 0}%` }} /></div></div>) },
    { key: "deadline", label: "Deadline", sortValue: (r) => r.deadline, render: (r) => <span className="text-[14px]">{new Date(r.deadline).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span> },
    { key: "actions", label: "Actions", render: (r) => (
      <Dropdown label={`Actions for ${r.name}`} width={220} trigger={<MoreHorizontal size={18} strokeWidth={1.75} aria-hidden />} items={[
        { key: "d", label: <span className="flex items-center gap-2"><Eye size={15} strokeWidth={1.75} aria-hidden />View details</span>, href: `/campaigns/${r.id}` },
        { key: "c", label: <span className="flex items-center gap-2"><Inbox size={15} strokeWidth={1.75} aria-hidden />View conversation</span>, href: `/outbox?batch=${r.id}` },
        { key: "n", label: <span className="flex items-center gap-2"><Handshake size={15} strokeWidth={1.75} aria-hidden />View negotiation</span>, href: `/negotiations?campaign=${r.id}` },
        { key: "x", label: <span className="flex items-center gap-2"><Download size={15} strokeWidth={1.75} aria-hidden />Export CSV</span>, separatorBefore: true, onSelect: () => exportCampaign(r.id) },
      ]} />) },
  ];

  const header = <PageHeader eyebrow={new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })} title={`${greeting()}. Here's your campaign overview.`} subtitle="Your creator collaborations, negotiations and AI operations in one place." actions={<FilterBar />} />;

  if (loading) return (<>{header}<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-[120px]" />)}</div></>);
  if (error && !details.length) return (<>{header}<ErrorState message={error} onRetry={refresh} /></>);
  if (!details.length) return (
    <>
      <PageHeader eyebrow="Welcome" title="Upload once. Hear back once." subtitle="Drop in your creator list. The desk invites everyone, handles replies within the approved fees, and sends you one summary." />
      <UploadPanel />
    </>);

  const rate = (n: number, d: number) => (d ? n / d : 0);
  return (
    <div className="space-y-6">
      {header}

      <div className="flex flex-wrap gap-2" aria-label="Quick actions">
        <Link href="/deal-desk" className="btn btn-primary"><UploadCloud size={17} strokeWidth={1.75} aria-hidden />Start a campaign</Link>
        <Link href="/escalations" className="btn"><Flag size={17} strokeWidth={1.75} aria-hidden />View pending escalations{o.escalated > 0 && <span className="tone-warning rounded-full px-2 text-[12px] font-semibold tabular-nums">{o.escalated}</span>}</Link>
        <Link href="/outbox" className="btn"><Mail size={17} strokeWidth={1.75} aria-hidden />Open Outbox</Link>
        <Link href="/reports" className="btn"><BarChart3 size={17} strokeWidth={1.75} aria-hidden />View reports</Link>
      </div>

      {scoped.length === 0 ? (
        <EmptyState icon={<FileText size={28} strokeWidth={1.5} />} title="No campaigns match these filters" body="Try a wider date range or choose All campaigns." />
      ) : (<>
        <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Kpi label="Total campaigns" value={String(o.campaigns)} sub={`${o.active} running, ${o.campaigns - o.active} completed`} ratio={rate(o.campaigns - o.active, o.campaigns)} href="/campaigns" />
          <Kpi label="Active campaigns" value={String(o.active)} sub="Still waiting on replies or timers" ratio={rate(o.active, o.campaigns)} tone="info" href="/campaigns" />
          <Kpi label="Creators contacted" value={String(o.contacted)} sub={`${o.rows.reduce((s, r) => s + r.invited, 0)} invitations in total`} ratio={1} href="/creators" />
          <Kpi label="Confirmed collaborations" value={String(o.confirmed)} sub={`${Math.round(rate(o.confirmed, o.contacted) * 100)}% of creators contacted`} ratio={rate(o.confirmed, o.contacted)} href="/negotiations" />
          <Kpi label="Pending responses" value={String(o.pending)} sub="Invited, negotiating or clarifying" ratio={rate(o.pending, o.contacted)} tone="info" href="/negotiations" />
          <Kpi label="Escalations" value={String(o.escalated)} sub={o.escalated ? "Waiting for your decision" : "Nothing needs you"} ratio={rate(o.escalated, o.contacted)} tone="warning" href="/escalations" />
          <Kpi label="Total committed fees" value={inr(o.committed)} sub={o.confirmed ? `${inr(o.committed / o.confirmed)} average per deal` : "No confirmed deals yet"} href="/reports" />
          <Kpi label="Negotiation savings" value={inr(o.savings)} sub="What creators asked for, minus what was agreed" href="/reports" />
        </section>

        <div className="grid gap-4 lg:grid-cols-2">
          <section className="card" aria-labelledby="c1"><h2 id="c1" className="mb-4 text-[20px]">Campaign completion</h2>
            <HBars label="Campaign completion" data={o.rows.slice(0, 6).map((r) => ({ label: r.name, value: r.closed, sub: `of ${r.invited}`, tone: r.closed === r.invited ? "success" : "info" }))} /></section>
          <section className="card" aria-labelledby="c2"><h2 id="c2" className="mb-4 text-[20px]">Creator response distribution</h2><Donut label="Creator responses" data={o.response} centre="creators" /></section>
          <section className="card" aria-labelledby="c3"><h2 id="c3" className="mb-4 text-[20px]">Negotiation outcomes</h2>
            <HBars label="Negotiation outcomes" data={o.outcomes.filter((x) => x.value > 0).length ? o.outcomes : []} />{o.outcomes.every((x) => x.value === 0) && <p className="py-6 text-center text-muted">Outcomes appear once creators reply.</p>}</section>
          <section className="card" aria-labelledby="c4"><h2 id="c4" className="mb-1 text-[20px]">Fee savings</h2><p className="mb-4 text-[13px] text-muted">Deals where the creator asked for more than the final agreed fee.</p>
            {o.negotiated.length ? <PairedBars a="Creator asked" b="Agreed" data={o.negotiated.map((n) => ({ name: n.name, a: n.requested, b: n.agreed }))} /> : <p className="py-6 text-center text-muted">No negotiated deals yet.</p>}</section>
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-[1.6fr_1fr]">
          <section className="card" aria-labelledby="c5"><h2 id="c5" className="mb-4 flex items-center gap-2 text-[20px]"><Activity size={18} strokeWidth={1.75} aria-hidden />Campaign activity over time</h2><LineChart points={o.activity} label="Emails sent and received over time" /></section>
          <AiOperations feed={o.feed} />
        </div>

        <section className="card" aria-labelledby="tbl">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 id="tbl" className="text-[20px]">Campaigns</h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative"><Search size={16} strokeWidth={1.75} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><label htmlFor="cq" className="sr-only">Search campaigns</label><input id="cq" className="input !min-h-9 !w-52 !pl-9" placeholder="Search campaigns" value={q} onChange={(e) => setQ(e.target.value)} /></div>
              <label htmlFor="cs" className="sr-only">Filter by status</label>
              <select id="cs" className="input !min-h-9 !w-auto" value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">All statuses</option><option>Running</option><option>Completed</option><option>Archived</option></select>
            </div>
          </div>
          <DataTable caption="Campaign overview" columns={cols} rows={rows} rowKey={(r) => r.id} initialSort={{ key: "name", dir: "asc" }} empty={<EmptyState title="No campaigns match" body="Clear the search or status filter." />} />
        </section>
      </>)}
      <p className="flex items-center gap-1.5 text-[12px] text-muted"><ArrowRight size={12} aria-hidden />Figures come from your live campaign data and refresh every few seconds.</p>
    </div>
  );
}
