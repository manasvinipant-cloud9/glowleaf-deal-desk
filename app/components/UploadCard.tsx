"use client";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Upload } from "lucide-react";
import { useRef, useState } from "react";

type Err = { code: string; sheet: string; row: number; message: string };

export function UploadCard({ onStarted }: { onStarted: (batchId: string) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<"idle" | "checking" | "ready" | "bad" | "starting">("idle");
  const [ready, setReady] = useState<{ creators: number; invites: number } | null>(null);
  const [errors, setErrors] = useState<Err[]>([]);
  const [mode, setMode] = useState<"close_fast" | "save_money">("close_fast");
  const [email, setEmail] = useState("");
  const [slots, setSlots] = useState("");
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const form = (f: File) => {
    const fd = new FormData();
    fd.set("file", f);
    return fd;
  };

  async function pick(f: File | undefined | null) {
    if (!f) return;
    setFile(f); setStatus("checking"); setErrors([]); setReady(null);
    try {
      const r = await fetch("/api/validate", { method: "POST", body: form(f) });
      const j = await r.json();
      if (r.ok && j.ok) { setReady(j.summary); setStatus("ready"); }
      else { setErrors(j.errors ?? [{ code: "BAD_FILE", sheet: "", row: 0, message: "The file could not be checked." }]); setStatus("bad"); }
    } catch { setErrors([{ code: "NETWORK", sheet: "", row: 0, message: "Could not reach the server. Try again." }]); setStatus("bad"); }
  }

  async function start() {
    if (!file) return;
    setStatus("starting");
    const fd = form(file);
    fd.set("mode", mode);
    if (email.trim()) fd.set("uploader_email", email.trim());
    if (slots.trim()) fd.set("target_slots", slots.trim());
    try {
      const r = await fetch("/api/upload", { method: "POST", body: fd });
      const j = await r.json();
      if (r.ok && j.ok) { onStarted(j.batch_id); setStatus("idle"); setFile(null); setReady(null); }
      else { setErrors(j.errors ?? []); setStatus("bad"); }
    } catch { setErrors([{ code: "NETWORK", sheet: "", row: 0, message: "Could not reach the server. Nothing was sent." }]); setStatus("bad"); }
  }

  return (
    <section className="card" aria-labelledby="upload-h">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="upload-h" className="text-[22px]">Start a campaign</h2>
        <a href="/api/template" className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-accent underline underline-offset-4">
          <Download size={16} strokeWidth={1.75} aria-hidden /> Download the template
        </a>
      </div>

      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
        className={`flex flex-col items-center gap-2 rounded-[10px] border-2 border-dashed px-4 py-8 text-center ${drag ? "border-accent bg-surface" : "border-line"}`}
      >
        <FileSpreadsheet size={28} strokeWidth={1.75} aria-hidden className="text-muted" />
        <p className="font-semibold">{file ? file.name : "Drop your Excel file here"}</p>
        <p className="text-[13px] text-muted">One .xlsx with two sheets: Creators and Invitations. Up to 2 MB.</p>
        <button type="button" className="btn mt-1" onClick={() => input.current?.click()}><Upload size={16} strokeWidth={1.75} aria-hidden /> Choose file</button>
        <input ref={input} type="file" accept=".xlsx" className="sr-only" aria-label="Excel file" onChange={(e) => pick(e.target.files?.[0])} />
      </div>

      <div aria-live="polite" className="mt-4">
        {status === "checking" && <p className="text-muted">Checking the file…</p>}
        {status === "ready" && ready && (
          <p className="tone-success flex items-center gap-2 rounded-[10px] px-3 py-2 font-semibold"><CheckCircle2 size={18} strokeWidth={1.75} aria-hidden /> {ready.creators} creators ready, {ready.invites} invitations.</p>
        )}
        {status === "bad" && (
          <div className="tone-danger rounded-[10px] px-4 py-3">
            <p className="flex items-center gap-2 font-semibold"><AlertTriangle size={18} strokeWidth={1.75} aria-hidden /> This file needs fixing. Nothing has been sent to any creator.</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px]">
              {errors.map((e, i) => <li key={i}>{e.message}</li>)}
            </ul>
          </div>
        )}
      </div>

      <fieldset className="mt-5">
        <legend className="label">How should negotiations go?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {([["close_fast", "Close fast", "Agree to any fee within the approved range straight away."], ["save_money", "Save money", "For quick repliers, meet in the middle once before agreeing."]] as const).map(([v, t, d]) => (
            <label key={v} className={`flex cursor-pointer gap-3 rounded-[10px] border p-3 ${mode === v ? "border-accent bg-surface" : "border-line"}`}>
              <input type="radio" name="mode" value={v} checked={mode === v} onChange={() => setMode(v)} className="mt-1 accent-[var(--accent)]" />
              <span><span className="block font-semibold">{t}</span><span className="text-[13px] text-muted">{d}</span></span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div><label htmlFor="mgr" className="label">Your email for problem reports (optional)</label><input id="mgr" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@glowleaf.in" /></div>
        <div><label htmlFor="slots" className="label">Creators needed (optional)</label><input id="slots" className="input num" inputMode="numeric" value={slots} onChange={(e) => setSlots(e.target.value.replace(/\D/g, ""))} placeholder="12" /></div>
      </div>

      <div className="mt-5">
        <button className="btn btn-primary" disabled={status !== "ready"} onClick={start}>{status === "starting" ? "Sending invites…" : "Start outreach"}</button>
      </div>
    </section>
  );
}
