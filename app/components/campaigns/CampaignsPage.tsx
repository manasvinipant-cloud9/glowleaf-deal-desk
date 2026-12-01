"use client";
import { ArrowUpDown, CalendarClock, FolderOpen, Search, UploadCloud } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { bucketOf, agreedFees, postDeadline, type Bucket } from "../data/selectors";
import { campaignRow } from "../data/metrics";
import { uniqueNames } from "../data/metrics";
import { useWorkspace } from "../data/WorkspaceProvider";
import { inr } from "../format";
import { Dropdown } from "../ui/Dropdown";
import { PageHeader } from "../ui/PageHeader";
import { EmptyState, ErrorState, Skeleton } from "../ui/Skeleton";
import { Tabs } from "../ui/Tabs";
import { useQueryState } from "../ui/useQueryState";

const SORTS = { newest: "Newest first", oldest: "Oldest first", name: "Name", progress: "Most complete", fees: "Highest agreed fees" } as const;
const BUCKETS: Bucket[] = ["Active", "Processing", "Completed", "Archived"];
const TONE: Record<Bucket, string> = { Active: "info", Processing: "warning", Completed: "success", Archived: "neutral" };

export function CampaignsPage() {
  const { details, loading, error, refresh } = useWorkspace();
  const [tab, setTab] = useQueryState("tab", "all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<keyof typeof SORTS>("newest");

  const names = useMemo(() => uniqueNames(details), [details]);
  const all = useMemo(() => details.map((d) => ({ d, row: campaignRow(d, names.get(d.batch.id)), bucket: bucketOf(d) })), [details, names]);
  const shown = useMemo(() => {
    const list = all.filter((c) => (tab === "all" || c.bucket.toLowerCase() === tab) && c.row.name.toLowerCase().includes(q.trim().toLowerCase()));
    const by: Record<string, (a: typeof list[number], b: typeof list[number]) => number> = {
      newest: (a, b) => (a.row.createdAt < b.row.createdAt ? 1 : -1), oldest: (a, b) => (a.row.createdAt > b.row.createdAt ? 1 : -1),
      name: (a, b) => a.row.name.localeCompare(b.row.name), progress: (a, b) => b.row.closed / Math.max(1, b.row.invited) - a.row.closed / Math.max(1, a.row.invited), fees: (a, b) => b.row.fees - a.row.fees,
    };
    return [...list].sort(by[sort]);
  }, [all, tab, q, sort]);

  const tabs = [{ key: "all", label: "All campaigns", count: all.length }, ...BUCKETS.map((b) => ({ key: b.toLowerCase(), label: b, count: all.filter((c) => c.bucket === b).length }))];
  return (
    <>
      <PageHeader eyebrow="Operations" title="Campaigns" subtitle="Every campaign, its progress and its agreed fees."
        actions={<Link href="/deal-desk" className="btn btn-primary"><UploadCloud size={17} strokeWidth={1.75} aria-hidden />Start a campaign</Link>} />
      <Tabs label="Campaign status" tabs={tabs} active={tab} onChange={(k) => setTab(k)} />
      <div className="my-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative"><Search size={16} strokeWidth={1.75} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><label htmlFor="cq" className="sr-only">Search campaigns</label>
          <input id="cq" className="input !w-64 !pl-9" placeholder="Search campaigns" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Dropdown label="Sort campaigns" align="right" width={220} trigger={<><ArrowUpDown size={15} strokeWidth={1.75} aria-hidden />{SORTS[sort]}</>}
          items={(Object.keys(SORTS) as (keyof typeof SORTS)[]).map((k) => ({ key: k, label: SORTS[k], hint: sort === k ? "Selected" : undefined, onSelect: () => setSort(k) }))} />
      </div>

      {loading ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[220px]" />)}</div>
        : error && !details.length ? <ErrorState message={error} onRetry={refresh} />
        : shown.length === 0 ? <EmptyState icon={<FolderOpen size={30} strokeWidth={1.5} />} title={all.length ? "No campaigns here" : "No campaigns yet"} body={all.length ? "Try another tab or clear the search." : "Upload a creator list and your first campaign will appear here."} action={!all.length && <Link href="/deal-desk" className="btn btn-primary">Start a campaign</Link>} />
        : (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {shown.map(({ d, row, bucket }) => (
              <li key={d.batch.id}>
                <Link href={`/campaigns/${d.batch.id}`} className="card block h-full transition-colors hover:border-[var(--sage)]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0"><p className="font-serif text-[20px] leading-tight">{row.name}</p>
                      <p className="mt-1 text-[13px] text-muted">Started {new Date(d.batch.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} · {d.batch.mode === "save_money" ? "Save money" : "Close fast"}</p></div>
                    <span className={`tone-${TONE[bucket]} shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold`}>{bucket}</span>
                  </div>
                  <p className="mt-3 flex items-center gap-1.5 text-[13px] text-muted"><CalendarClock size={14} strokeWidth={1.75} aria-hidden />Posting deadline {postDeadline(d) || "not set"}</p>
                  <dl className="mt-4 grid grid-cols-4 gap-2 text-center">
                    {([["Invited", row.invited], ["Confirmed", row.confirmed], ["Pending", row.pending], ["Escalated", row.escalated]] as const).map(([l, v]) => (
                      <div key={l} className="rounded-[8px] bg-surface-2 px-1 py-2"><dd className="stat text-[22px] leading-none">{v}</dd><dt className="mt-1 text-[11px] text-muted">{l}</dt></div>))}
                  </dl>
                  <div className="mt-4"><div className="mb-1 flex justify-between text-[12px] text-muted"><span>Progress</span><span className="tabular-nums">{row.closed} of {row.invited} closed</span></div>
                    <div className="h-1.5 rounded-full bg-[var(--border-soft)]" role="img" aria-label={`${row.closed} of ${row.invited} closed`}><div className="h-full rounded-full bg-[var(--forest)]" style={{ width: `${row.invited ? (row.closed / row.invited) * 100 : 0}%` }} /></div></div>
                  <p className="mt-4 flex items-baseline justify-between border-t border-line-soft pt-3"><span className="text-[13px] text-muted">Total agreed fees</span><span className="stat text-[22px]">{inr(agreedFees(d))}</span></p>
                </Link>
              </li>))}
          </ul>)}
    </>
  );
}
