"use client";
import Link from "next/link";
import { campaignName } from "./data/derive";
import { plural } from "./format";
import { campaignStatus } from "./data/metrics";
import { useWorkspace } from "./data/WorkspaceProvider";
import { UploadPanel } from "./dealdesk/UploadPanel";
import { PageHeader } from "./ui/PageHeader";

export function DealDesk() {
  const { details } = useWorkspace();
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader eyebrow="Deal Desk" title="Upload once. Hear back once." subtitle="Drop in your creator list. The desk invites everyone, handles replies within the approved fees, and sends you one summary." />
      <UploadPanel />
      {details.length > 0 && (
        <section className="mt-8" aria-labelledby="rec">
          <h2 id="rec" className="mb-3 text-[20px]">Recent campaigns</h2>
          <ul className="grid gap-3 sm:grid-cols-3">{details.slice(0, 3).map((d) => (
            <li key={d.batch.id}><Link href={`/campaigns/${d.batch.id}`} className="card block h-full transition-colors hover:border-[var(--sage)]">
              <span className="block font-medium">{campaignName(d)}</span>
              <span className="mt-1 block text-[13px] text-muted">{plural(d.invites.length, "creator")} · {campaignStatus(d)}</span></Link></li>))}</ul>
        </section>)}
    </div>
  );
}
