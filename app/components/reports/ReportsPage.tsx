"use client";
import { Download } from "lucide-react";
import { useMemo } from "react";
import { useScope } from "../data/FilterProvider";
import { downloadCsv, filterDetails } from "../data/metrics";
import { useWorkspace } from "../data/WorkspaceProvider";
import { FilterBar } from "../shell/FilterBar";
import { dur, inr } from "../format";
import { Donut, HBars, LineChart, PairedBars } from "../ui/charts";
import { DataTable, type Column } from "../ui/DataTable";
import { PageHeader } from "../ui/PageHeader";
import { EmptyState, ErrorState, Skeleton } from "../ui/Skeleton";
import { Tabs } from "../ui/Tabs";
import { useToast } from "../ui/Toast";
import { useQueryState } from "../ui/useQueryState";
import { computeReport, type Report } from "./model";

const pct = (x: number) => `${Math.round(x * 100)}%`;
const Stat = ({ label, value, sub }: { label: string; value: string | number; sub?: string }) => (<div className="card"><p className="eyebrow">{label}</p><p className="stat mt-2 text-[30px] leading-none">{value}</p>{sub && <p className="mt-2 text-[13px] text-muted">{sub}</p>}</div>);
const Panel = ({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) => (<section className="card"><h2 className="text-[20px]">{title}</h2>{note && <p className="mb-3 mt-0.5 text-[13px] text-muted">{note}</p>}<div className={note ? "" : "mt-4"}>{children}</div></section>);
const none = (t: string) => <p className="py-6 text-center text-muted">{t}</p>;

export function ReportsPage() {
  const { details, loading, error, refresh } = useWorkspace();
  const { scope } = useScope();
  const { toast } = useToast();
  const [tab, setTab] = useQueryState("tab", "campaigns");
  const scoped = useMemo(() => filterDetails(details, scope), [details, scope]);
  const r: Report = useMemo(() => computeReport(scoped), [scoped]);

  const exportCsv = () => {
    if (tab === "creators") downloadCsv("creator-performance.csv", [["Creator", "Email", "Invitations", "Confirmed", "Avg reply (s)", "Avg ask vs standard", "Escalations"], ...r.creators.map((c) => [c.name, c.email, c.invites, c.confirmed, c.replySecs === null ? "" : Math.round(c.replySecs), c.askRatio === null ? "" : c.askRatio.toFixed(2), c.escalations])]);
    else downloadCsv(`${tab}-report.csv`, [["Campaign", "Invited", "Closed", "Confirmed", "Confirmation rate", "Agreed fees", "Standard fees (confirmed)"], ...r.campaigns.map((c) => [c.name, c.invited, c.closed, c.confirmed, c.rate.toFixed(2), c.fees, c.standard])]);
    toast("Report exported as CSV.");
  };

  const campCols: Column<Report["campaigns"][number]>[] = [
    { key: "n", label: "Campaign", sortValue: (c) => c.name.toLowerCase(), render: (c) => <span className="font-medium">{c.name}</span> },
    { key: "i", label: "Invited", align: "right", sortValue: (c) => c.invited, render: (c) => c.invited }, { key: "c", label: "Confirmed", align: "right", sortValue: (c) => c.confirmed, render: (c) => c.confirmed },
    { key: "r", label: "Confirmation rate", align: "right", sortValue: (c) => c.rate, render: (c) => pct(c.rate) }, { key: "f", label: "Agreed fees", align: "right", sortValue: (c) => c.fees, render: (c) => inr(c.fees) },
  ];
  const creatorCols: Column<Report["creators"][number]>[] = [
    { key: "n", label: "Creator", sortValue: (c) => c.name.toLowerCase(), render: (c) => <span className="font-medium">{c.name}<span className="block text-[12px] font-normal text-muted">{c.email}</span></span> },
    { key: "i", label: "Invitations", align: "right", sortValue: (c) => c.invites, render: (c) => c.invites }, { key: "c", label: "Confirmed", align: "right", sortValue: (c) => c.confirmed, render: (c) => c.confirmed },
    { key: "t", label: "Avg reply time", align: "right", sortValue: (c) => c.replySecs ?? 1e12, render: (c) => (c.replySecs === null ? "-" : dur(Math.round(c.replySecs))) },
    { key: "a", label: "Avg ask vs standard", align: "right", sortValue: (c) => c.askRatio ?? 0, render: (c) => (c.askRatio === null ? "-" : `${Math.round(c.askRatio * 100)}%`) },
    { key: "e", label: "Escalations", align: "right", sortValue: (c) => c.escalations, render: (c) => c.escalations },
  ];

  const header = <PageHeader eyebrow="Analytics" title="Reports" subtitle="Outcomes, savings and response times across your campaigns." actions={<><FilterBar /><button className="btn" onClick={exportCsv} disabled={!r.total}><Download size={16} strokeWidth={1.75} aria-hidden />Export CSV</button></>} />;
  if (loading) return <>{header}<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-[110px]" />)}</div></>;
  if (error && !details.length) return <>{header}<ErrorState message={error} onRetry={refresh} /></>;
  if (!r.total) return <>{header}<EmptyState title="No data for these filters" body="Reports fill in as campaigns run. Try a wider date range or All campaigns." /></>;

  const tabs = [{ key: "campaigns", label: "Campaign performance" }, { key: "creators", label: "Creator performance" }, { key: "negotiations", label: "Negotiation analytics" }, { key: "savings", label: "Financial savings" }, { key: "email", label: "Email performance" }];
  return (
    <>
      {header}
      <section aria-label="Headline figures" className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total invitations" value={r.total} sub={`${r.pending} still open`} /><Stat label="Confirmation rate" value={pct(r.rates.confirm)} sub={`${r.confirmed} confirmed`} />
        <Stat label="Decline rate" value={pct(r.rates.decline)} sub={`${r.declined} declined`} /><Stat label="No-response rate" value={pct(r.rates.noResponse)} sub={`${r.noResponse} never replied`} />
        <Stat label="Escalation rate" value={pct(r.rates.escalation)} sub={`${r.escalated} for your decision`} /><Stat label="Average negotiation time" value={r.avgNegotiationSecs === null ? "-" : dur(Math.round(r.avgNegotiationSecs))} sub="Invite to settled" />
        <Stat label="Average agreed fee" value={r.avgFee === null ? "-" : inr(r.avgFee)} /><Stat label="Total agreed fees" value={inr(r.totalFees)} sub={`Savings: ${inr(r.savings)} (asked minus agreed)`} />
      </section>
      <Tabs label="Report sections" tabs={tabs} active={tab} onChange={setTab} />
      <div className="mt-5 grid gap-4 lg:grid-cols-2" role="tabpanel">
        {tab === "campaigns" && (<>
          <Panel title="Invitation outcomes"><Donut label="Invitation outcomes" centre="invitations" data={[{ label: "Confirmed", value: r.confirmed, tone: "success" }, { label: "Declined", value: r.declined, tone: "danger" }, { label: "Escalated", value: r.escalated, tone: "warning" }, { label: "No response", value: r.noResponse, tone: "neutral" }, { label: "Open", value: r.pending, tone: "info" }]} /></Panel>
          <Panel title="Campaign completion"><HBars label="Campaign completion" data={r.campaigns.map((c) => ({ label: c.name, value: c.closed, sub: `of ${c.invited}`, tone: c.closed === c.invited ? "success" : "info" }))} /></Panel>
          <div className="lg:col-span-2"><Panel title="All campaigns"><DataTable caption="Campaign performance" columns={campCols} rows={r.campaigns} rowKey={(c) => c.id} empty={null} /></Panel></div>
        </>)}
        {tab === "creators" && (<div className="lg:col-span-2"><Panel title="Creator performance" note="Reply time is from invitation to the first reply."><DataTable caption="Creator performance" columns={creatorCols} rows={r.creators} rowKey={(c) => c.email} pageSize={10} initialSort={{ key: "c", dir: "desc" }} empty={null} /></Panel></div>)}
        {tab === "negotiations" && (<>
          <Panel title="Rounds needed"><HBars label="Negotiation rounds" data={r.rounds.map((x) => ({ ...x, tone: "sage" }))} /></Panel>
          <Panel title="Why creators said no">{r.declineReasons.some((x) => x.value) ? <HBars label="Decline reasons" data={r.declineReasons.filter((x) => x.value).map((x) => ({ ...x, tone: "danger" }))} /> : none("No declines in this period.")}</Panel>
          <Panel title="Close fast or save money" note="Outcomes by the mode chosen at upload.">
            <table className="w-full text-left text-[15px]"><thead className="text-[13px] text-muted"><tr><th className="py-2 font-medium">Mode</th><th className="num py-2 font-medium">Invited</th><th className="num py-2 font-medium">Confirmation rate</th><th className="num py-2 font-medium">Average fee</th></tr></thead>
              <tbody>{r.byMode.map((m) => <tr key={m.mode} className="border-t border-line-soft"><td className="py-2.5 font-medium">{m.mode}</td><td className="num py-2.5">{m.invited}</td><td className="num py-2.5">{m.invited ? pct(m.confirmRate) : "-"}</td><td className="num py-2.5">{m.avgFee === null ? "-" : inr(m.avgFee)}</td></tr>)}</tbody></table></Panel>
          <Panel title="Fee drift"><p className="stat text-[40px] leading-none">{r.askedCount ? pct(r.askedAbove / r.askedCount) : "-"}</p><p className="mt-2 text-muted">{r.askedCount ? `${r.askedAbove} of ${r.askedCount} creators who named a fee asked above their standard fee.${r.askedAbove / r.askedCount >= 0.5 ? " Consider updating the fees on file." : ""}` : "No creator has named a fee yet."}</p></Panel>
        </>)}
        {tab === "savings" && (<>
          <Panel title="Fee comparison" note="Standard fee against the agreed fee, for confirmed deals.">{r.campaigns.some((c) => c.confirmed) ? <PairedBars a="Standard fees" b="Agreed fees" data={r.campaigns.filter((c) => c.confirmed).map((c) => ({ name: c.name, a: c.standard, b: c.fees }))} /> : none("No confirmed deals yet.")}</Panel>
          <Panel title="Campaign-wise spending">{r.campaigns.some((c) => c.fees) ? <HBars label="Spending by campaign" format={inr} data={r.campaigns.filter((c) => c.fees).map((c) => ({ label: c.name, value: c.fees, tone: "success" }))} /> : none("No agreed fees yet.")}</Panel>
          <Panel title="Savings from negotiation" note="What creators asked for, minus what was agreed.">
            <p className="stat text-[40px] leading-none">{inr(r.savings)}</p><p className="mt-2 text-muted">{r.totalFees ? `On ${inr(r.totalFees)} of agreed fees.` : "Appears once deals are confirmed."}</p></Panel>
          <Panel title="Average fee by niche">{r.byNiche.length ? <HBars label="Average fee by niche" format={inr} data={r.byNiche.map((n) => ({ ...n, tone: "sage" }))} /> : none("No confirmed deals yet.")}</Panel>
        </>)}
        {tab === "email" && (<>
          <section className="grid gap-4 sm:grid-cols-2 lg:col-span-2 lg:grid-cols-4"><Stat label="Emails sent" value={r.email.sent} /><Stat label="Delivered or simulated" value={r.email.delivered} /><Stat label="Failed" value={r.email.failed} sub={r.email.failed ? "See the Outbox, Failed tab" : "None"} /><Stat label="Creator reply rate" value={pct(r.email.replyRate)} sub={`${r.email.received} replies received`} /></section>
          <Panel title="Response time trend" note="Average minutes from invitation to first reply, over time.">{r.trend.length ? <LineChart points={r.trend} label="Average reply time" unit="min" /> : none("No replies yet.")}</Panel>
          <Panel title="Emails by type"><HBars label="Emails by type" data={r.email.kinds.map((k) => ({ ...k, tone: "info" }))} /></Panel>
        </>)}
      </div>
    </>
  );
}
