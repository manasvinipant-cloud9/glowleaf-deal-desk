"use client";
import { ArrowLeft, Download, Flag, Search } from "lucide-react";
import Link from "next/link";
import { Fragment, useEffect, useMemo, useState } from "react";
import { campaignName, type Detail, type InviteRow, type MessageRow } from "../data/derive";
import { downloadCsv, campaignRow } from "../data/metrics";
import { agreedFees, bucketOf, inviteTimeline, KIND_LABEL, lastContact, latestReplyText, stageOf, type TimelineEvent } from "../data/selectors";
import { useWorkspace } from "../data/WorkspaceProvider";
import { TOPICS, inr, plural } from "../format";
import { DeliveryChip, StateChip } from "../StateChip";
import { Donut, HBars } from "../ui/charts";
import { DataTable, type Column } from "../ui/DataTable";
import { PageHeader } from "../ui/PageHeader";
import { EmptyState, Skeleton } from "../ui/Skeleton";
import { Tabs } from "../ui/Tabs";
import { Timeline } from "../ui/Timeline";
import { useToast } from "../ui/Toast";
import { useQueryState } from "../ui/useQueryState";
import { InviteDrawer } from "./InviteDrawer";

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "-");
const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "-");

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return <div className="card"><p className="eyebrow">{label}</p><p className="stat mt-2 text-[30px] leading-none">{value}</p>{sub && <p className="mt-2 text-[13px] text-muted">{sub}</p>}</div>;
}
function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (<div className="relative"><Search size={16} strokeWidth={1.75} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><label className="sr-only" htmlFor="cs">{label}</label>
    <input id="cs" className="input !w-64 !pl-9" placeholder={label} value={value} onChange={(e) => onChange(e.target.value)} /></div>);
}

export function CampaignDetail({ id }: { id: string }) {
  const { details, loading } = useWorkspace();
  const { toast } = useToast();
  const [tab, setTab] = useQueryState("tab", "overview");
  const [openInvite, setOpenInvite] = useQueryState("invite", "");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [summary, setSummary] = useState<string | null>(null);

  const d: Detail | undefined = details.find((x) => x.batch.id === id);
  useEffect(() => { if (!d?.batch.summary_sent_at) return; fetch(`/api/batches/${id}/summary`).then((r) => (r.ok ? r.text() : null)).then(setSummary).catch(() => {}); }, [id, d?.batch.summary_sent_at]);

  const needle = q.trim().toLowerCase();
  const invites = useMemo(() => (d?.invites ?? []).filter((i) => (status === "all" || i.state === status) && (!needle || `${i.creator_name} ${i.invite_id} ${i.creator_email} ${i.niche ?? ""}`.toLowerCase().includes(needle))), [d, status, needle]);
  const byUid = useMemo(() => new Map((d?.invites ?? []).map((i) => [i.uid, i])), [d]);

  if (loading && !d) return <><Skeleton className="mb-4 h-10 w-80" /><Skeleton className="h-64" /></>;
  if (!d) return <EmptyState title="Campaign not found" body="It may have been removed, or the link is wrong." action={<Link href="/campaigns" className="btn">Back to campaigns</Link>} />;

  const row = campaignRow(d);
  const name = campaignName(d);
  const sel = d.invites.find((i) => i.invite_id === openInvite);
  const confirmed = d.invites.filter((i) => i.state === "CONFIRMED");
  const savings = confirmed.reduce((s, i) => s + Math.max(0, (i.highest_ask ?? 0) - (i.final_fee ?? 0)), 0);
  const outbound = d.messages.filter((m) => m.direction === "OUT");
  const kindCounts = outbound.reduce<Record<string, number>>((a, m) => ({ ...a, [m.kind]: (a[m.kind] ?? 0) + 1 }), {});

  const campaignEvents: (TimelineEvent & { who: string })[] = d.invites.flatMap((i) => inviteTimeline(d, i.uid).map((e) => ({ ...e, who: `${i.invite_id} · ${i.creator_name}` })))
    .filter((e) => !needle || `${e.who} ${e.title} ${e.body ?? ""}`.toLowerCase().includes(needle)).sort((a, b) => (a.at < b.at ? 1 : -1));

  const creatorCols: Column<InviteRow>[] = [
    { key: "id", label: "ID", sortValue: (i) => i.invite_id, render: (i) => <span className="font-semibold">{i.invite_id}</span> },
    { key: "name", label: "Creator", sortValue: (i) => i.creator_name.toLowerCase(), render: (i) => <Link className="font-medium hover:underline" href={`/creators/${encodeURIComponent(i.creator_email)}`}>{i.creator_name}<span className="block text-[12px] font-normal text-muted">{i.niche || i.creator_email}</span></Link> },
    { key: "state", label: "Status", sortValue: (i) => i.state, render: (i) => <StateChip state={i.state} /> },
    { key: "std", label: "Standard", align: "right", sortValue: (i) => i.standard_fee, render: (i) => inr(i.standard_fee) },
    { key: "fee", label: "On the table", align: "right", sortValue: (i) => (i.state === "CONFIRMED" ? i.final_fee ?? 0 : i.current_offer ?? 0), render: (i) => (i.state === "CONFIRMED" ? <b>{inr(i.final_fee)}</b> : ["DECLINED", "NO_RESPONSE", "ESCALATED"].includes(i.state) ? "-" : inr(i.current_offer)) },
    { key: "rounds", label: "Rounds", align: "right", sortValue: (i) => i.rounds, render: (i) => i.rounds },
    { key: "last", label: "Last contact", sortValue: (i) => lastContact(i) ?? "", render: (i) => <span className="text-[14px] text-muted">{when(lastContact(i))}</span> },
    { key: "open", label: "", render: (i) => <button className="btn btn-sm" onClick={() => setOpenInvite(i.invite_id)} aria-label={`Open ${i.invite_id} ${i.creator_name}`}>Open</button> },
  ];
  const outCols: Column<MessageRow>[] = [
    { key: "at", label: "Sent", sortValue: (m) => m.created_at, render: (m) => <span className="whitespace-nowrap text-[14px]">{when(m.created_at)}</span> },
    { key: "who", label: "To", render: (m) => { const i = m.invite_uid ? byUid.get(m.invite_uid) : undefined; return i ? <span>{i.creator_name}<span className="block text-[12px] text-muted">{i.invite_id}</span></span> : <span className="text-muted">{m.to_email}</span>; } },
    { key: "kind", label: "Type", sortValue: (m) => m.kind, render: (m) => <span className="tone-sage rounded-full px-2.5 py-1 text-[12px] font-semibold">{KIND_LABEL[m.kind] ?? m.kind}</span> },
    { key: "subject", label: "Subject", render: (m) => <span className="text-[14px]">{m.subject}</span> },
    { key: "del", label: "Delivery", sortValue: (m) => m.delivery ?? "", render: (m) => (m.delivery ? <DeliveryChip d={m.delivery} /> : null) },
  ];
  const outRows = outbound.filter((m) => m.kind !== "SUMMARY" || true).filter((m) => !needle || `${m.subject} ${m.to_email} ${m.kind}`.toLowerCase().includes(needle)).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  const negotiated = d.invites.filter((i) => i.rounds > 0 || i.highest_ask || i.state === "NEGOTIATING");
  const escalated = d.invites.filter((i) => i.state === "ESCALATED");

  const exportCsv = () => { downloadCsv(`${name}-report.csv`.replace(/\s+/g, "-"), [["Invite ID", "Creator", "Email", "Status", "Standard fee", "Highest ask", "Final fee", "Rounds", "Reminders"], ...d.invites.map((i) => [i.invite_id, i.creator_name, i.creator_email, i.state, i.standard_fee, i.highest_ask, i.final_fee, i.rounds, i.reminder_count])]); toast("Campaign report exported as CSV."); };
  const TABS = [{ key: "overview", label: "Overview" }, { key: "creators", label: "Creators", count: d.invites.length }, { key: "outreach", label: "Outreach", count: outbound.length }, { key: "negotiations", label: "Negotiations", count: negotiated.length }, { key: "escalations", label: "Escalations", count: escalated.length }, { key: "activity", label: "Activity" }, { key: "reports", label: "Reports" }];

  return (
    <>
      <Link href="/campaigns" className="mb-3 inline-flex items-center gap-1.5 text-[14px] text-muted hover:text-ink"><ArrowLeft size={15} strokeWidth={1.75} aria-hidden />All campaigns</Link>
      <PageHeader eyebrow={`Campaign · ${bucketOf(d)}`} title={name} subtitle={`${plural(d.invites.length, "creator")} · ${d.batch.mode === "save_money" ? "Save money" : "Close fast"} mode · started ${when(d.batch.created_at)}`}
        actions={<button className="btn" onClick={exportCsv}><Download size={16} strokeWidth={1.75} aria-hidden />Export CSV</button>} />
      <Tabs label="Campaign sections" tabs={TABS} active={tab} onChange={(k) => { setQ(""); setStatus("all"); setTab(k); }} />
      <div className="mt-5" role="tabpanel">
        {tab === "overview" && (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Invited" value={row.invited} sub={`${row.closed} closed`} /><Stat label="Confirmed" value={row.confirmed} sub={pct(row.confirmed, row.invited)} />
              <Stat label="Pending" value={row.pending} sub="Awaiting a reply" /><Stat label="Agreed fees" value={inr(agreedFees(d))} sub={row.confirmed ? `${inr(agreedFees(d) / row.confirmed)} average` : "No deals yet"} />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="card"><h2 className="mb-4 text-[20px]">Where every creator stands</h2>
                <Donut label="Creator status" centre="creators" data={[{ label: "Confirmed", value: row.confirmed, tone: "success" }, { label: "Declined", value: row.declined, tone: "danger" }, { label: "Escalated", value: row.escalated, tone: "warning" }, { label: "No response", value: row.noResponse, tone: "neutral" }, { label: "Awaiting reply", value: row.pending, tone: "info" }]} /></section>
              <section className="card"><h2 className="mb-4 text-[20px]">Campaign details</h2>
                <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[15px]">
                  {([["Deliverables", d.invites[0]?.deliverables ?? "-"], ["Post by", d.invites[0]?.post_deadline ?? "-"], ["Summary due by", when(d.batch.deadline_at)], ["Manager", d.invites[0]?.manager_email ?? "-"], ["Creators required", d.batch.target_slots ? `${row.confirmed} of ${d.batch.target_slots} confirmed` : "Not set"], ["Final summary", d.batch.summary_sent_at ? `Sent ${when(d.batch.summary_sent_at)}` : "Not sent yet"]] as const).map(([k, v]) => (<Fragment key={k}><dt className="text-muted">{k}</dt><dd className="font-medium">{v}</dd></Fragment>))}
                </dl></section>
            </div>
            <section className="card"><h2 className="mb-4 text-[20px]">Latest activity</h2><Timeline events={campaignEvents.slice(0, 6).map((e) => ({ ...e, title: `${e.who}: ${e.title}`, body: undefined }))} empty="Nothing yet." /></section>
          </div>)}

        {tab === "creators" && (
          <section className="card">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><SearchBox value={q} onChange={setQ} label="Search creators" />
              <select aria-label="Filter by status" className="input !w-auto" value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">All statuses</option>{["INVITED", "NEGOTIATING", "CLARIFYING", "CONFIRMED", "DECLINED", "NO_RESPONSE", "ESCALATED"].map((s) => <option key={s} value={s}>{s.replace("_", " ").toLowerCase()}</option>)}</select></div>
            <DataTable caption="Creators in this campaign" columns={creatorCols} rows={invites} rowKey={(i) => i.uid} pageSize={10} initialSort={{ key: "id", dir: "asc" }} empty={<EmptyState title="No creators match" body="Clear the search or status filter." />} />
          </section>)}

        {tab === "outreach" && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">{Object.entries(kindCounts).filter(([k]) => k !== "SUMMARY").map(([k, n]) => (<div key={k} className="card !p-4"><p className="stat text-[26px] leading-none">{n}</p><p className="mt-1 text-[12px] text-muted">{KIND_LABEL[k] ?? k}{n === 1 ? "" : "s"}</p></div>))}</div>
            <section className="card"><div className="mb-4"><SearchBox value={q} onChange={setQ} label="Search emails" /></div>
              <DataTable caption="Emails sent for this campaign" columns={outCols} rows={outRows} rowKey={(m) => m.id} pageSize={10} initialSort={{ key: "at", dir: "desc" }} empty={<EmptyState title="No emails yet" body="Emails appear here as soon as outreach starts." />} /></section>
          </div>)}

        {tab === "negotiations" && (
          <section className="card">
            {negotiated.length === 0 ? <EmptyState title="No negotiations yet" body="Creators who ask for a different fee will appear here." /> : (
              <DataTable caption="Negotiations in this campaign" rows={negotiated} rowKey={(i) => i.uid} pageSize={10} empty={null}
                columns={[
                  { key: "n", label: "Creator", render: (i: InviteRow) => <span className="font-medium">{i.creator_name}<span className="block text-[12px] font-normal text-muted">{i.invite_id}</span></span> },
                  { key: "s", label: "Standard", align: "right", render: (i: InviteRow) => inr(i.standard_fee) },
                  { key: "a", label: "Asked", align: "right", render: (i: InviteRow) => inr(i.highest_ask) },
                  { key: "c", label: "On the table", align: "right", render: (i: InviteRow) => (["DECLINED", "NO_RESPONSE", "ESCALATED"].includes(i.state) ? "-" : inr(i.state === "CONFIRMED" ? i.final_fee : i.current_offer)) },
                  { key: "r", label: "Rounds", align: "right", render: (i: InviteRow) => i.rounds },
                  { key: "st", label: "Stage", render: (i: InviteRow) => <span className="tone-sage rounded-full px-2.5 py-1 text-[12px] font-semibold">{stageOf(i)}</span> },
                  { key: "o", label: "", render: (i: InviteRow) => <Link className="btn btn-sm" href={`/negotiations?batch=${d.batch.id}&invite=${i.invite_id}`}>Open</Link> },
                ]} />)}
          </section>)}

        {tab === "escalations" && (
          <div className="space-y-3">
            {escalated.length === 0 ? <EmptyState icon={<Flag size={28} strokeWidth={1.5} />} title="Nothing needs you" body="Requests outside the brief, such as exclusivity or ad reuse, will appear here." /> : escalated.map((i) => (
              <article key={i.uid} className="card"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-medium">{i.creator_name} <span className="text-muted">· {i.invite_id}</span></p>
                <p className="mt-1 flex flex-wrap gap-1.5">{String(i.reason ?? "").split(",").filter(Boolean).map((t) => <span key={t} className="tone-warning rounded-full px-2.5 py-0.5 text-[12px] font-semibold">{TOPICS[t] ?? t}</span>)}</p></div>
                <Link href={`/escalations?batch=${d.batch.id}&invite=${i.invite_id}`} className="btn btn-sm">Open in Escalations</Link></div>
                {latestReplyText(d, i.uid) && <blockquote className="mt-3 border-l-2 border-[var(--sage)] pl-3 text-[15px]">“{latestReplyText(d, i.uid)!.slice(0, 360)}”</blockquote>}</article>))}
          </div>)}

        {tab === "activity" && (
          <section className="card"><div className="mb-4"><SearchBox value={q} onChange={setQ} label="Search activity" /></div>
            <Timeline events={campaignEvents.slice(0, 60).map((e) => ({ ...e, title: `${e.who}: ${e.title}` }))} empty="No activity matches." />
            {campaignEvents.length > 60 && <p className="mt-4 text-[13px] text-muted">Showing the latest 60 of {campaignEvents.length} events. Use search to narrow down.</p>}</section>)}

        {tab === "reports" && (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Confirmation rate" value={pct(row.confirmed, row.invited)} /><Stat label="Decline rate" value={pct(row.declined, row.invited)} />
              <Stat label="No-response rate" value={pct(row.noResponse, row.invited)} /><Stat label="Escalation rate" value={pct(row.escalated, row.invited)} />
              <Stat label="Total agreed fees" value={inr(agreedFees(d))} /><Stat label="Average agreed fee" value={row.confirmed ? inr(agreedFees(d) / row.confirmed) : "-"} />
              <Stat label="Negotiation savings" value={inr(savings)} sub="Asked minus agreed" /><Stat label="Reminders sent" value={d.invites.reduce((s, i) => s + i.reminder_count, 0)} />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="card"><h2 className="mb-4 text-[20px]">Outcomes</h2><HBars label="Outcomes" data={[{ label: "Confirmed", value: row.confirmed, tone: "success" }, { label: "Declined", value: row.declined, tone: "danger" }, { label: "Escalated", value: row.escalated, tone: "warning" }, { label: "No response", value: row.noResponse, tone: "neutral" }, { label: "Awaiting", value: row.pending, tone: "info" }]} /></section>
              <section className="card"><h2 className="mb-1 text-[20px]">Final summary email</h2><p className="mb-3 text-[13px] text-muted">Exactly what the manager receives, one line per invitation.</p>
                {summary ? <pre className="overflow-x-auto rounded-[10px] bg-surface-2 p-4 text-[13px] leading-relaxed">{summary}</pre> : <p className="rounded-[10px] bg-surface-2 p-4 text-muted">Not sent yet. It goes out once every creator is accounted for.</p>}</section>
            </div>
          </div>)}
      </div>
      {sel && <InviteDrawer d={d} invite={sel} onClose={() => setOpenInvite(null)} />}
    </>
  );
}
