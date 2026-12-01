"use client";
import { Eye, Handshake, Inbox, Lock, MoreHorizontal, Search, Users, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { campaignName } from "../data/derive";
import { aggregateCreators, inRange, type CreatorAgg } from "../data/selectors";
import { uniqueNames } from "../data/metrics";
import { useWorkspace } from "../data/WorkspaceProvider";
import { inr } from "../format";
import { StateChip } from "../StateChip";
import { DataTable, type Column } from "../ui/DataTable";
import { Dropdown } from "../ui/Dropdown";
import { PageHeader } from "../ui/PageHeader";
import { EmptyState, ErrorState, SkeletonRows } from "../ui/Skeleton";
import { Tabs } from "../ui/Tabs";
import { useQueryState } from "../ui/useQueryState";

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "-");
const OPEN = ["INVITED", "NEGOTIATING", "CLARIFYING"];
const responseOf = (c: CreatorAgg) => {
  if (c.optedOut) return "Opted out";
  const l = c.entries[0].i;
  return l.last_inbound_at ? "Replied" : l.state === "NO_RESPONSE" ? "No response" : "Awaiting reply";
};

export function CreatorsPage() {
  const { details, loading, error, refresh } = useWorkspace();
  const [tab, setTab] = useQueryState("tab", "all");
  const [q, setQ] = useState("");
  const [niche, setNiche] = useState("");
  const [campaign, setCampaign] = useState("");
  const [lo, setLo] = useState("");
  const [hi, setHi] = useState("");
  const [inv, setInv] = useState("");
  const [resp, setResp] = useState("");

  const names = useMemo(() => uniqueNames(details), [details]);
  const creators = useMemo(() => aggregateCreators(details), [details]);
  const niches = useMemo(() => [...new Set(creators.map((c) => c.niche).filter(Boolean))].sort(), [creators]);
  const isActive = (c: CreatorAgg) => c.entries.some(({ d, i }) => OPEN.includes(i.state) || (i.state === "CONFIRMED" && d.batch.status === "RUNNING"));
  const isPast = (c: CreatorAgg) => c.entries.some(({ d, i }) => i.state === "CONFIRMED" && d.batch.status === "DONE");

  const tabs = [{ key: "all", label: "All creators", count: creators.length }, { key: "active", label: "Active collaborations", count: creators.filter(isActive).length },
    { key: "past", label: "Previously collaborated", count: creators.filter(isPast).length }, { key: "opted", label: "Opted out", count: creators.filter((c) => c.optedOut).length }];

  const rows = useMemo(() => creators.filter((c) => {
    if (tab === "active" && !isActive(c)) return false;
    if (tab === "past" && !isPast(c)) return false;
    if (tab === "opted" && !c.optedOut) return false;
    if (niche && c.niche !== niche) return false;
    if (campaign && !c.entries.some((e) => e.d.batch.id === campaign)) return false;
    if (!inRange(c.standardFee, lo, hi)) return false;
    if (inv && c.entries[0].i.state !== inv) return false;
    if (resp && responseOf(c) !== resp) return false;
    const s = q.trim().toLowerCase();
    return !s || `${c.name} ${c.email} ${c.creatorId} ${c.niche}`.toLowerCase().includes(s);
  }), [creators, tab, niche, campaign, lo, hi, inv, resp, q]); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = !!(niche || campaign || lo || hi || inv || resp || q);
  const clear = () => { setNiche(""); setCampaign(""); setLo(""); setHi(""); setInv(""); setResp(""); setQ(""); };

  const cols: Column<CreatorAgg>[] = [
    { key: "name", label: "Creator", sortValue: (c) => c.name.toLowerCase(), render: (c) => <Link href={`/creators/${encodeURIComponent(c.email)}`} className="font-medium hover:underline">{c.name}<span className="block text-[12px] font-normal text-muted">{c.email}</span></Link> },
    { key: "id", label: "ID", sortValue: (c) => c.creatorId, render: (c) => <span className="text-[14px]">{c.creatorId}</span> },
    { key: "niche", label: "Niche", sortValue: (c) => c.niche, render: (c) => c.niche || "-" },
    { key: "fee", label: "Standard fee", align: "right", sortValue: (c) => c.standardFee, render: (c) => inr(c.standardFee) },
    { key: "camp", label: "Current campaign", sortValue: (c) => campaignName(c.entries[0].d).toLowerCase(), render: (c) => <Link href={`/campaigns/${c.entries[0].d.batch.id}`} className="text-[14px] hover:underline">{names.get(c.entries[0].d.batch.id)}{c.entries.length > 1 && <span className="block text-[12px] text-muted">+{c.entries.length - 1} earlier</span>}</Link> },
    { key: "state", label: "Status", sortValue: (c) => c.entries[0].i.state, render: (c) => <StateChip state={c.entries[0].i.state} /> },
    { key: "last", label: "Last communication", sortValue: (c) => c.lastContact ?? "", render: (c) => <span className="whitespace-nowrap text-[14px] text-muted">{when(c.lastContact)}</span> },
    { key: "act", label: "", render: (c) => (
      <Dropdown label={`Actions for ${c.name}`} width={230} trigger={<MoreHorizontal size={18} strokeWidth={1.75} aria-hidden />} items={[
        { key: "p", label: <span className="flex items-center gap-2"><Eye size={15} strokeWidth={1.75} aria-hidden />View profile</span>, href: `/creators/${encodeURIComponent(c.email)}` },
        { key: "c", label: <span className="flex items-center gap-2"><Inbox size={15} strokeWidth={1.75} aria-hidden />View conversation</span>, href: `/creators/${encodeURIComponent(c.email)}?tab=conversation` },
        { key: "n", label: <span className="flex items-center gap-2"><Handshake size={15} strokeWidth={1.75} aria-hidden />View negotiation</span>, href: `/negotiations?batch=${c.entries[0].d.batch.id}&invite=${c.entries[0].i.invite_id}` },
      ]} />) },
  ];

  return (
    <>
      <PageHeader eyebrow="Directory" title="Creators" subtitle="Everyone you have invited, with their fees, history and conversations." />
      <Tabs label="Creator groups" tabs={tabs} active={tab} onChange={(k) => setTab(k)} />
      <section className="card mt-5">
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative self-end sm:col-span-2"><Search size={16} strokeWidth={1.75} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><label className="sr-only" htmlFor="cq">Search creators</label><input id="cq" className="input !pl-9" placeholder="Search by name, email, ID or niche" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div><label className="label" htmlFor="fn">Niche</label><select id="fn" className="input" value={niche} onChange={(e) => setNiche(e.target.value)}><option value="">All niches</option>{niches.map((n) => <option key={n}>{n}</option>)}</select></div>
          <div><label className="label" htmlFor="fc">Campaign</label><select id="fc" className="input" value={campaign} onChange={(e) => setCampaign(e.target.value)}><option value="">All campaigns</option>{details.map((d) => <option key={d.batch.id} value={d.batch.id}>{names.get(d.batch.id)}</option>)}</select></div>
          <div className="grid grid-cols-2 gap-2"><div><label className="label" htmlFor="fl">Fee from (₹)</label><input id="fl" className="input num" inputMode="numeric" value={lo} onChange={(e) => setLo(e.target.value.replace(/\D/g, ""))} placeholder="0" /></div><div><label className="label" htmlFor="fh">to (₹)</label><input id="fh" className="input num" inputMode="numeric" value={hi} onChange={(e) => setHi(e.target.value.replace(/\D/g, ""))} placeholder="any" /></div></div>
          <div><label className="label" htmlFor="fi">Invitation status</label><select id="fi" className="input" value={inv} onChange={(e) => setInv(e.target.value)}><option value="">Any</option>{["INVITED", "NEGOTIATING", "CLARIFYING", "CONFIRMED", "DECLINED", "NO_RESPONSE", "ESCALATED"].map((s) => <option key={s} value={s}>{s.replace("_", " ").toLowerCase()}</option>)}</select></div>
          <div><label className="label" htmlFor="fr">Response</label><select id="fr" className="input" value={resp} onChange={(e) => setResp(e.target.value)}><option value="">Any</option>{["Replied", "Awaiting reply", "No response", "Opted out"].map((s) => <option key={s}>{s}</option>)}</select></div>
          <div className="flex items-end">{filtered && <button className="btn btn-sm" onClick={clear}><X size={14} strokeWidth={1.75} aria-hidden />Clear filters</button>}</div>
        </div>
        {loading ? <SkeletonRows /> : error && !details.length ? <ErrorState message={error} onRetry={refresh} />
          : <DataTable caption="Creator directory" columns={cols} rows={rows} rowKey={(c) => c.email} pageSize={10} initialSort={{ key: "name", dir: "asc" }}
              empty={<EmptyState icon={<Users size={30} strokeWidth={1.5} />} title={creators.length ? "No creators match" : "No creators yet"} body={creators.length ? "Nothing matches the filters you set. Try clearing them." : "Creators appear here after your first upload."} action={filtered ? <button className="btn" onClick={clear}>Clear filters</button> : !creators.length ? <Link href="/deal-desk" className="btn btn-primary">Start a campaign</Link> : undefined} />} />}
        <p className="mt-4 flex items-center gap-1.5 text-[12px] text-muted"><Lock size={12} strokeWidth={1.75} aria-hidden />Approved maximum fees are held privately by the system and are not shown in this directory.</p>
      </section>
    </>
  );
}
