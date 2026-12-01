"use client";
import { ArrowRight, CheckCircle2, Circle, Loader2, Plus } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { campaignName } from "../data/derive";
import { plural } from "../format";
import { useWorkspace } from "../data/WorkspaceProvider";

type S = "done" | "active" | "wait";
function Step({ state, title, detail }: { state: S; title: string; detail: string }) {
  return (
    <li className="flex items-start gap-3 py-3">
      <span className="mt-0.5 shrink-0" aria-hidden>{state === "done" ? <CheckCircle2 size={20} className="text-[var(--success)]" strokeWidth={1.75} /> : state === "active" ? <Loader2 size={20} className="animate-spin text-[var(--forest)]" strokeWidth={1.75} /> : <Circle size={20} className="text-[var(--beige)]" strokeWidth={1.75} />}</span>
      <span className="min-w-0 flex-1"><span className={`block font-medium ${state === "wait" ? "text-muted" : ""}`}>{title}</span><span className="block text-[14px] text-muted">{detail}</span></span>
      <span className="sr-only">{state === "done" ? "Complete" : state === "active" ? "In progress" : "Waiting"}</span>
    </li>);
}

/** Live view of one campaign after launch. Every line is read from the real campaign record. */
export function ProcessingView({ batchId, total, onAnother }: { batchId: string; total: number; onAnother: () => void }) {
  const { details, refresh } = useWorkspace();
  useEffect(() => { const t = setInterval(refresh, 2500); return () => clearInterval(t); }, [refresh]);
  const d = details.find((x) => x.batch.id === batchId);
  const n = d?.invites.length ?? total;
  const invited = d?.invites.filter((i) => i.state !== "PENDING").length ?? 0;
  const out = d?.messages.filter((m) => m.direction === "OUT" && m.kind === "INVITE") ?? [];
  const delivered = out.filter((m) => m.delivery === "SENT" || m.delivery === "SIMULATED").length;
  const failed = out.filter((m) => m.delivery === "FAILED").length;
  const replied = new Set(d?.messages.filter((m) => m.direction === "IN" && m.kind === "REPLY").map((m) => m.invite_uid)).size;
  const settled = d?.invites.filter((i) => i.state === "CONFIRMED" || i.state === "DECLINED").length ?? 0;
  const escalated = d?.invites.filter((i) => i.state === "ESCALATED").length ?? 0;
  const closed = d?.invites.filter((i) => ["CONFIRMED", "DECLINED", "NO_RESPONSE", "ESCALATED"].includes(i.state)).length ?? 0;
  const summarySent = !!d?.batch.summary_sent_at;
  const st = (done: boolean, started: boolean): S => (done ? "done" : started ? "active" : "wait");

  return (
    <section className="card" aria-labelledby="proc-h" aria-live="polite">
      <div className="mb-2 flex flex-wrap items-start justify-between gap-3">
        <div><p className="eyebrow">Outreach under way</p><h2 id="proc-h" className="text-[26px]">{d ? campaignName(d) : "Your campaign"}</h2></div>
        <div className="flex gap-2"><button className="btn" onClick={onAnother}><Plus size={16} strokeWidth={1.75} aria-hidden />Start another</button><Link href={`/campaigns/${batchId}`} className="btn btn-primary">Open campaign<ArrowRight size={16} strokeWidth={1.75} aria-hidden /></Link></div>
      </div>
      <ol className="divide-y divide-line-soft">
        <Step state="done" title="Upload complete" detail="Your workbook was received." />
        <Step state="done" title="Validation complete" detail={`${plural(n, "invitation")} passed every check.`} />
        <Step state={st(invited >= n && n > 0, true)} title="Outreach initiated" detail={`${invited} of ${plural(n, "creator")} invited at their standard fee.`} />
        <Step state={st(delivered + failed >= n && n > 0, invited > 0)} title="Emails sent" detail={`${delivered} sent${failed ? `, ${failed} failed (see Outbox)` : ""}.`} />
        <Step state={st(replied >= n && n > 0, delivered > 0)} title="Responses received" detail={`${replied} of ${plural(n, "creator")} ${replied === 1 && n === 1 ? "has" : "have"} replied.`} />
        <Step state={st(settled > 0 && closed >= n, replied > 0)} title="Negotiations completed" detail={`${settled} settled as confirmed or declined.`} />
        <Step state={st(false, escalated > 0)} title="Escalations" detail={escalated ? `${escalated} waiting for your decision.` : "None so far."} />
        <Step state={st(summarySent, closed > 0)} title="Final report" detail={summarySent ? "The summary email has been sent." : `${closed} of ${n} closed. The summary is sent once every creator is accounted for.`} />
      </ol>
    </section>
  );
}
