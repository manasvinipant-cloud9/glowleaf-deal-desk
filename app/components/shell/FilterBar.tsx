"use client";
import { CalendarDays, ChevronDown, Layers } from "lucide-react";
import { useState } from "react";
import { campaignName } from "../data/derive";
import { useScope } from "../data/FilterProvider";
import { RANGE_LABEL, type RangeKey } from "../data/metrics";
import { useWorkspace } from "../data/WorkspaceProvider";
import { Dialog } from "../ui/Dialog";
import { Dropdown } from "../ui/Dropdown";

const CAMPAIGN_LABEL: Record<string, string> = { all: "All campaigns", active: "Active campaigns", completed: "Completed campaigns", archived: "Archived campaigns" };

/** Date and campaign selectors. They drive the shared scope used by Overview, Campaigns and Reports. */
export function FilterBar() {
  const { details } = useWorkspace();
  const { scope, setScope } = useScope();
  const [custom, setCustom] = useState(false);
  const [from, setFrom] = useState(scope.from);
  const [to, setTo] = useState(scope.to);

  const dateLabel = scope.range === "custom" ? `${scope.from || "…"} to ${scope.to || "now"}` : RANGE_LABEL[scope.range];
  const named = details.find((d) => d.batch.id === scope.campaign);
  const campLabel = named ? campaignName(named) : CAMPAIGN_LABEL[scope.campaign] ?? "All campaigns";

  const rangeItems = (["today", "7d", "30d"] as RangeKey[]).map((k) => ({ key: k, label: RANGE_LABEL[k], hint: scope.range === k ? "Selected" : undefined, onSelect: () => setScope({ range: k }) }));
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Dropdown label="Date range" align="left" width={220} trigger={<><CalendarDays size={16} strokeWidth={1.75} aria-hidden /> {dateLabel} <ChevronDown size={15} strokeWidth={1.75} aria-hidden /></>}
        items={[...rangeItems, { key: "custom", label: "Custom range…", separatorBefore: true, hint: scope.range === "custom" ? "Selected" : undefined, onSelect: () => setCustom(true) }]} />
      <Dropdown label="Campaign filter" align="left" width={280} trigger={<><Layers size={16} strokeWidth={1.75} aria-hidden /> <span className="max-w-[180px] truncate">{campLabel}</span> <ChevronDown size={15} strokeWidth={1.75} aria-hidden /></>}
        items={[
          ...(["all", "active", "completed", "archived"] as const).map((k) => ({ key: k, label: CAMPAIGN_LABEL[k], hint: k === "archived" ? "30+ days" : scope.campaign === k ? "Selected" : undefined, onSelect: () => setScope({ campaign: k }) })),
          ...details.slice(0, 8).map((d, i) => ({ key: d.batch.id, label: campaignName(d), separatorBefore: i === 0, hint: new Date(d.batch.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" }), onSelect: () => setScope({ campaign: d.batch.id }) })),
        ]} />
      <Dialog open={custom} onClose={() => setCustom(false)} title="Custom date range" footer={<>
        <button className="btn" onClick={() => setCustom(false)}>Cancel</button>
        <button className="btn btn-primary" disabled={!!from && !!to && from > to} onClick={() => { setScope({ range: "custom", from, to }); setCustom(false); }}>Apply</button>
      </>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label" htmlFor="rf">From</label><input id="rf" type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <div><label className="label" htmlFor="rt">To</label><input id="rt" type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        </div>
        {!!from && !!to && from > to && <p role="alert" className="mt-2 text-[13px] text-[var(--danger)]">The start date must be before the end date.</p>}
      </Dialog>
    </div>
  );
}
