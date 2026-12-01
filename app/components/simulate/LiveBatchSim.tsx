"use client";
import { AlertTriangle, Clock, Send } from "lucide-react";
import { useMemo, useState } from "react";
import { campaignName } from "../data/derive";
import { uniqueNames } from "../data/metrics";
import { useWorkspace } from "../data/WorkspaceProvider";
import { inr } from "../format";
import { StateChip } from "../StateChip";
import { ConfirmDialog } from "../ui/Dialog";
import { EmptyState } from "../ui/Skeleton";
import { useToast } from "../ui/Toast";
import { PRESETS } from "./engine";

const TRAVEL: [string, number][] = [["+50 min", 3000], ["+100 min", 6000], ["+125 min", 7500]];

/** The original simulator: replies and time travel go into a REAL campaign. Every action asks first. */
export function LiveBatchSim() {
  const { details, refresh } = useWorkspace();
  const { toast } = useToast();
  const names = useMemo(() => uniqueNames(details), [details]);
  const [batchId, setBatchId] = useState("");
  const [uid, setUid] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [pending, setPending] = useState<null | { kind: "reply" } | { kind: "travel"; sec: number; label: string }>(null);

  const d = details.find((x) => x.batch.id === batchId) ?? details[0];
  const inv = d?.invites.find((i) => i.uid === uid) ?? d?.invites[0];
  const realAddresses = d ? d.invites.filter((i) => !/@(example\.(com|org|net)|[^@]*\.(test|invalid|example|localhost))$/i.test(i.creator_email)).length : 0;
  if (!d || !inv) return <EmptyState title="No campaign to test against" body="Start a campaign first, or use the sandbox, which needs no campaign." />;

  async function go() {
    if (!pending || !d || !inv) return;
    setBusy(true);
    try {
      if (pending.kind === "reply") {
        const r = await fetch("/api/inbound", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ from: inv.creator_email, subject: `Re: [${inv.invite_id}] Glowleaf × ${inv.campaign}`, text, batch_id: d.batch.id }) });
        const j = await r.json();
        setResult(j.ok ? `Matched ${j.matched_invite ?? "nobody"}. Action: ${String(j.action).toLowerCase()}${j.rule ? ` (rule ${j.rule})` : ""}. Now: ${j.state_after ?? "-"}.` : j.errors?.[0]?.message ?? "Something went wrong.");
        if (j.ok) { setText(""); toast("Reply sent into the real campaign."); }
      } else {
        const r = await fetch("/api/sim/tick", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ fast_forward_seconds: pending.sec, batch_id: d.batch.id }) });
        const j = await r.json();
        setResult(j.ok ? `Moved the clock forward ${pending.label}. Reminders sent: ${j.reminders ?? 0}, closed as no response: ${j.no_response ?? 0}, summaries sent: ${j.summaries ?? 0}.` : j.errors?.[0]?.message ?? "Time travel is turned off.");
      }
      refresh();
    } catch { setResult("Could not reach the server. Nothing was changed."); }
    setBusy(false); setPending(null);
  }

  return (
    <div className="space-y-4">
      <div role="alert" className="tone-danger flex items-start gap-3 rounded-[12px] px-5 py-4"><AlertTriangle size={20} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden />
        <div><p className="font-semibold">This changes a real campaign.</p><p className="text-[14px]">Replies go through the same path as real email and are saved to your campaign data. Time travel moves a real campaign's clock and can send reminders and the final summary. Use the sandbox to experiment safely.</p></div></div>
      <section className="card grid gap-5 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-4">
          <div><label className="label" htmlFor="lb">Campaign</label><select id="lb" className="input" value={d.batch.id} onChange={(e) => { setBatchId(e.target.value); setUid(""); }}>{details.map((x) => <option key={x.batch.id} value={x.batch.id}>{names.get(x.batch.id) ?? campaignName(x)}</option>)}</select></div>
          <div><label className="label" htmlFor="lw">Reply as</label><select id="lw" className="input" value={inv.uid} onChange={(e) => setUid(e.target.value)}>{d.invites.map((i) => <option key={i.uid} value={i.uid}>{i.invite_id} · {i.creator_name}</option>)}</select></div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[14px]"><dt className="text-muted">Status</dt><dd><StateChip state={inv.state} /></dd><dt className="text-muted">Fee on the table</dt><dd className="tabular-nums">{inr(inv.current_offer)}</dd><dt className="text-muted">Rounds used</dt><dd>{inv.rounds}</dd></dl>
          {realAddresses > 0 && <p className="tone-warning rounded-[10px] px-3 py-2 text-[13px]">{realAddresses} creator{realAddresses === 1 ? "" : "s"} in this campaign {realAddresses === 1 ? "has" : "have"} a real address, so the desk's replies would be real emails.</p>}
          <div><p className="label">Time travel</p><div className="flex flex-wrap gap-2">{TRAVEL.map(([l, s]) => <button key={l} className="btn btn-sm" disabled={busy} onClick={() => setPending({ kind: "travel", sec: s, label: l })}><Clock size={14} strokeWidth={1.75} aria-hidden />{l}</button>)}</div></div>
        </div>
        <div>
          <p className="label">Presets</p><div className="mb-3 flex flex-wrap gap-2">{PRESETS.map(([l, t]) => <button key={l} className="btn btn-sm" onClick={() => setText(t)}>{l}</button>)}</div>
          <label className="label" htmlFor="lt">Reply text</label><textarea id="lt" rows={4} className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="What the creator writes back" />
          <button className="btn btn-primary mt-3" disabled={busy || !text.trim()} onClick={() => setPending({ kind: "reply" })}><Send size={15} strokeWidth={1.75} aria-hidden />Send into the real campaign</button>
          <div aria-live="polite" className="mt-3">{result && <p className="rounded-[10px] border border-line bg-surface p-3 text-[14px]">{result}</p>}</div>
        </div>
      </section>
      <ConfirmDialog open={!!pending} onClose={() => setPending(null)} onConfirm={go} busy={busy} confirmLabel="Yes, change the real campaign" title="Change a real campaign?"
        body={<div className="space-y-2"><p>{pending?.kind === "reply" ? <>You are sending “<i>{text.slice(0, 120)}</i>” as <b>{inv.creator_name}</b> into <b>{names.get(d.batch.id)}</b>.</> : <>You are moving <b>{names.get(d.batch.id)}</b> forward by {pending?.kind === "travel" ? pending.label : ""}.</>}</p>
          <p className="text-[14px] text-muted">This is saved, cannot be undone, and may send real emails.</p></div>} />
    </div>
  );
}
