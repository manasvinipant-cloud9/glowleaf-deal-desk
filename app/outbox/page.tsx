"use client";
import { useEffect, useState } from "react";
import { DeliveryChip } from "../components/StateChip";
import { getJson } from "../components/format";

export default function Outbox() {
  const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => {
    const load = () => getJson("/api/outbox?limit=500").then(({ body }) => body?.emails && setRows([...body.emails].reverse()));
    load(); const t = setInterval(load, 4000); return () => clearInterval(t);
  }, []);
  return (
    <div className="space-y-4">
      <div><h1 className="text-[30px]">Outbox</h1><p className="max-w-2xl text-muted">Every email the desk sent or would have sent. “Simulated” means the address is a test domain or the desk is in log mode, so nothing left the building.</p></div>
      {rows === null ? <p className="text-muted">Loading…</p> : rows.length === 0 ? <p className="card text-muted">No emails yet. Upload a file on the Deal Desk.</p> : (
        <ul className="space-y-2">{rows.map((m) => (
          <li key={m.id} className="card !p-0"><details>
            <summary className="grid cursor-pointer gap-1 px-4 py-3 md:grid-cols-[1.6fr_1.2fr_auto_auto] md:items-center md:gap-4">
              <span className="font-semibold">{m.subject}</span><span className="text-muted">{m.to}</span><span className="text-[13px] text-muted">{m.kind.toLowerCase()}</span><DeliveryChip d={m.delivery} />
            </summary>
            <pre className="whitespace-pre-wrap border-t border-line px-4 py-3 font-[inherit] text-[15px]">{m.body}</pre>
          </details></li>))}</ul>)}
    </div>
  );
}
