"use client";
import { X, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { StateChip } from "./StateChip";
import { TERMINAL, ago, getJson, inr } from "./format";

export function Board({ d, onOpen }: { d: any; onOpen: (uid: string) => void }) {
  const now = d.batch.now as string;
  const last = (i: any) => [i.last_outbound_at, i.last_inbound_at].filter(Boolean).sort().pop() ?? i.invited_at;
  return (
    <section className="card" aria-labelledby="board-h">
      <h2 id="board-h" className="mb-3 text-[22px]">Live board</h2>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-[15px]">
          <thead className="text-[13px] text-muted"><tr>
            <th className="py-2 pr-3 font-medium">ID</th><th className="py-2 pr-3 font-medium">Creator</th><th className="py-2 pr-3 font-medium">Status</th>
            <th className="num py-2 pr-3 font-medium">Fee on the table</th><th className="num py-2 pr-3 font-medium">Rounds</th><th className="py-2 pr-3 font-medium">Last event</th><th className="py-2 font-medium"><span className="sr-only">Details</span></th></tr></thead>
          <tbody>{d.invites.map((i: any) => (
            <tr key={i.uid} className="border-t border-line hover:bg-surface">
              <td className="py-2.5 pr-3 font-semibold">{i.invite_id}</td>
              <td className="py-2.5 pr-3">{i.creator_name}{i.keen ? <span className="tone-info ml-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold"><Zap size={12} strokeWidth={1.75} aria-hidden />Keen</span> : null}</td>
              <td className="py-2.5 pr-3"><StateChip state={i.state} /></td>
              <td className="num py-2.5 pr-3">{inr(i.state === "CONFIRMED" ? i.final_fee : TERMINAL.includes(i.state) ? null : i.current_offer)}</td>
              <td className="num py-2.5 pr-3">{i.rounds}</td>
              <td className="py-2.5 pr-3 text-muted">{ago(last(i), now)}</td>
              <td className="py-2.5"><button className="btn !min-h-9 !px-3 !py-1.5" onClick={() => onOpen(i.uid)} aria-label={`Open ${i.invite_id} ${i.creator_name}`}>Open</button></td>
            </tr>))}</tbody>
        </table>
      </div>
      <ul className="space-y-3 md:hidden">
        {d.invites.map((i: any) => (
          <li key={i.uid}><button className="w-full rounded-[10px] border border-line bg-surface p-3 text-left" onClick={() => onOpen(i.uid)}>
            <span className="flex items-center justify-between gap-2"><span className="font-semibold">{i.invite_id} · {i.creator_name}</span><StateChip state={i.state} /></span>
            <span className="mt-1 block text-[13px] text-muted">{inr(i.state === "CONFIRMED" ? i.final_fee : i.current_offer)} · {i.rounds} rounds · {ago(last(i), now)}</span>
          </button></li>))}
      </ul>
    </section>
  );
}

export function Drawer({ batchId, invite, onClose }: { batchId: string; invite: any; onClose: () => void }) {
  const [detail, setDetail] = useState<any>(null);
  useEffect(() => {
    let live = true;
    const load = async () => { const { body } = await getJson(`/api/batches/${batchId}?include=messages,decisions`); if (live && body?.ok) setDetail(body); };
    load(); const t = setInterval(load, 3000);
    return () => { live = false; clearInterval(t); };
  }, [batchId, invite.uid]);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const msgs = (detail?.messages ?? []).filter((m: any) => m.invite_uid === invite.uid);
  const decs = (detail?.decisions ?? []).filter((x: any) => x.invite_uid === invite.uid);
  return (
    <div className="fixed inset-0 z-20 flex justify-end bg-black/30" onClick={onClose} role="presentation">
      <aside role="dialog" aria-modal="true" aria-labelledby="drawer-h" className="h-full w-full max-w-xl overflow-y-auto bg-surface p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div><h2 id="drawer-h" className="text-[22px]">{invite.invite_id} · {invite.creator_name}</h2><div className="mt-1"><StateChip state={invite.state} /></div></div>
          <button className="btn !px-3" onClick={onClose} aria-label="Close"><X size={18} strokeWidth={1.75} aria-hidden /></button>
        </div>
        <h3 className="mb-2 mt-6 text-[17px]">Why the desk did what it did</h3>
        {!detail ? <p className="text-muted">Loading…</p> : decs.length === 0 ? <p className="text-muted">Nothing yet.</p> : (
          <ol className="space-y-2">{decs.map((x: any) => (
            <li key={x.id} className="rounded-[10px] border border-line bg-surface-2 p-3"><p className="text-[13px] font-semibold text-muted">Rule {x.rule} · {x.trigger.toLowerCase()}</p><p>{x.explanation}</p></li>))}</ol>)}
        <h3 className="mb-2 mt-6 text-[17px]">Email thread</h3>
        <ol className="space-y-3">{msgs.map((m: any) => (
          <li key={m.id} className={`rounded-[10px] border border-line p-3 ${m.direction === "IN" ? "bg-surface-2" : "bg-white"}`}>
            <p className="text-[13px] text-muted">{m.direction === "IN" ? `From ${m.from_email}` : `To ${m.to_email}`} · {m.kind.toLowerCase()}{m.delivery && m.direction === "OUT" ? ` · ${m.delivery.replace("_", " ").toLowerCase()}` : ""}</p>
            <p className="mt-1 font-semibold">{m.subject}</p>
            <p className="mt-1 whitespace-pre-wrap text-[15px]">{m.body_text}</p>
          </li>))}</ol>
      </aside>
    </div>
  );
}
