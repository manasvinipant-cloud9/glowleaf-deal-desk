"use client";
import { useEffect, useState } from "react";
import { Board, Drawer } from "./Board";
import { ClockProgress, Declines, NeedsYou, RoiPanel, Scorecard } from "./Panels";
import { UploadCard } from "./UploadCard";
import { getJson } from "./format";
import { useDashboard } from "./useDashboard";

export function DealDesk() {
  const [batchId, setBatchId] = useState<string | null>(null);
  const [batches, setBatches] = useState<any[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const { data, loading, error, reload, fetchedAt } = useDashboard(batchId);

  useEffect(() => { getJson("/api/batches").then(({ body }) => body?.batches && setBatches(body.batches)); }, [data?.batch?.id]);
  const d = data && !data.empty ? data : null;
  const invite = d && open ? d.invites.find((i: any) => i.uid === open) : null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[30px] leading-tight">Upload once. Hear back once.</h1>
        <p className="mt-1 max-w-2xl text-muted">Drop in your creator list. The desk invites everyone, handles the replies within the approved fees, and sends you one summary.</p>
      </div>
      <UploadCard onStarted={(id) => { setBatchId(id); setOpen(null); setTimeout(reload, 50); }} />
      {loading && <p className="text-muted">Loading…</p>}
      {error && !d && <p className="tone-danger rounded-[10px] px-3 py-2">{error}</p>}
      {d && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="batch" className="label !mb-0">Campaign</label>
            <select id="batch" className="input !w-auto" value={d.batch.id} onChange={(e) => setBatchId(e.target.value)}>
              {batches.map((b) => <option key={b.id} value={b.id}>{b.source_filename || "upload"} · {new Date(b.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} · {b.closed_count}/{b.invite_count} closed</option>)}
            </select>
            <span className="text-[13px] text-muted">Mode: {d.batch.mode === "save_money" ? "Save money" : "Close fast"}</span>
          </div>
          <ClockProgress d={d} fetchedAt={fetchedAt.current} />
          <Board d={d} onOpen={setOpen} />
          <div className="grid gap-5 lg:grid-cols-2"><NeedsYou items={d.needs_you} /><Declines declines={d.declines} /></div>
          <RoiPanel roi={d.roi} />
          <Scorecard rows={d.scorecard} drift={d.fee_drift} />
          {invite && <Drawer batchId={d.batch.id} invite={invite} onClose={() => setOpen(null)} />}
        </>
      )}
    </div>
  );
}
