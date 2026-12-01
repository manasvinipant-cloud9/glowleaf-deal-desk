"use client";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Gauge, Loader2, PiggyBank, Upload, Zap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePrefs } from "../data/prefs";
import { useWorkspace } from "../data/WorkspaceProvider";
import { plural } from "../format";
import { ConfirmDialog } from "../ui/Dialog";
import { useToast } from "../ui/Toast";
import { ProcessingView } from "./ProcessingView";
import { previewWorkbook, type WorkbookPreview } from "./recipients";

type Err = { code: string; sheet: string; row: number; message: string };
type Stage = "idle" | "reading" | "validating" | "ready" | "bad" | "starting";
const MAX_BYTES = 2 * 1024 * 1024;
const tally = (errs: Err[], ...codes: string[]) => errs.filter((e) => codes.includes(e.code)).length;

function Stat({ label, value, tone }: { label: string; value: number | string; tone?: "danger" | "success" }) {
  return (
    <div className={`rounded-[10px] border px-3.5 py-3 ${tone === "danger" && Number(value) > 0 ? "border-[var(--danger)]/40 bg-[var(--danger-bg)]" : "border-line-soft bg-surface"}`}>
      <p className="stat text-[26px] leading-none">{value}</p><p className="mt-1.5 text-[12px] text-muted">{label}</p>
    </div>);
}

export function UploadPanel() {
  const { refresh } = useWorkspace();
  const { toast } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("idle");
  const [errors, setErrors] = useState<Err[]>([]);
  const [preview, setPreview] = useState<WorkbookPreview | null>(null);
  const [summary, setSummary] = useState<{ creators: number; invites: number } | null>(null);
  const [mode, setMode] = useState<"close_fast" | "save_money">("close_fast");
  const [email, setEmail] = useState("");
  const [slots, setSlots] = useState("");
  const [drag, setDrag] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [launched, setLaunched] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [prefs, , prefsReady] = usePrefs();
  useEffect(() => { if (!prefsReady) return; setMode(prefs.defaultMode); setEmail(prefs.managerEmail); setSlots(prefs.creatorsRequired); }, [prefsReady]); // eslint-disable-line react-hooks/exhaustive-deps

  const body = (f: File) => { const fd = new FormData(); fd.set("file", f); return fd; };
  const reset = () => { setFile(null); setStage("idle"); setErrors([]); setPreview(null); setSummary(null); setLaunched(null); if (input.current) input.current.value = ""; };

  async function pick(f: File | undefined | null) {
    if (!f) return;
    setFile(f); setErrors([]); setSummary(null); setPreview(null);
    if (!/\.xlsx$/i.test(f.name)) { setErrors([{ code: "BAD_FILE", sheet: "", row: 0, message: "Only Excel .xlsx files are accepted." }]); setStage("bad"); return; }
    if (f.size > MAX_BYTES) { setErrors([{ code: "FILE_TOO_LARGE", sheet: "", row: 0, message: "The file is larger than 2 MB." }]); setStage("bad"); return; }
    setStage("reading");
    setPreview(await previewWorkbook(f));
    setStage("validating");
    try {
      const r = await fetch("/api/validate", { method: "POST", body: body(f) });
      const j = await r.json();
      if (r.ok && j.ok) { setSummary(j.summary); setStage("ready"); }
      else { setErrors(j.errors ?? [{ code: "BAD_FILE", sheet: "", row: 0, message: "The file could not be checked." }]); setStage("bad"); }
    } catch { setErrors([{ code: "NETWORK", sheet: "", row: 0, message: "Could not reach the server. Try again." }]); setStage("bad"); }
  }

  async function start() {
    if (!file) return;
    setStage("starting");
    const fd = body(file); fd.set("mode", mode);
    if (email.trim()) fd.set("uploader_email", email.trim());
    if (slots.trim()) fd.set("target_slots", slots.trim());
    try {
      const r = await fetch("/api/upload", { method: "POST", body: fd });
      const j = await r.json();
      setConfirm(false);
      if (r.ok && j.ok) { setLaunched(j.batch_id); toast("Outreach started. Invitations are going out."); refresh(); }
      else { setErrors(j.errors ?? []); setStage("bad"); toast("The file was not accepted. Nothing was sent.", "error"); }
    } catch { setConfirm(false); setErrors([{ code: "NETWORK", sheet: "", row: 0, message: "Could not reach the server. Nothing was sent." }]); setStage("bad"); }
  }

  if (launched) return <ProcessingView batchId={launched} total={summary?.invites ?? preview?.invitations ?? 0} onAnother={reset} />;

  const busy = stage === "reading" || stage === "validating";
  const progress = stage === "reading" ? 35 : stage === "validating" ? 70 : stage === "idle" ? 0 : 100;
  const totalRows = (preview?.creators ?? 0) + (preview?.invitations ?? 0);
  const badRows = new Set(errors.filter((e) => e.row > 0).map((e) => `${e.sheet}:${e.row}`)).size;
  const valid = stage === "ready" ? totalRows || (summary ? summary.creators + summary.invites : 0) : Math.max(0, totalRows - badRows);

  return (
    <section className="space-y-5" aria-labelledby="up-h">
      <div className="card">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="up-h" className="text-[24px]">Start a campaign</h2>
          <a href="/api/template" className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-accent underline underline-offset-4"><Download size={16} strokeWidth={1.75} aria-hidden />Download the Excel template</a>
        </div>
        <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
          className={`flex flex-col items-center gap-2 rounded-[12px] border-2 border-dashed px-4 py-10 text-center transition-colors ${drag ? "border-[var(--forest)] bg-sage-soft" : "border-line bg-surface"}`}>
          <span className="inline-flex size-12 items-center justify-center rounded-full bg-sage-soft text-[var(--forest)]"><FileSpreadsheet size={24} strokeWidth={1.5} aria-hidden /></span>
          <p className="font-serif text-[20px]">{file ? file.name : "Drop your Excel file here"}</p>
          <p className="max-w-md text-[14px] text-muted">An .xlsx workbook with two sheets, <b>Creators</b> and <b>Invitations</b>. Up to 2 MB.</p>
          <button type="button" className="btn mt-2" onClick={() => input.current?.click()}><Upload size={16} strokeWidth={1.75} aria-hidden />{file ? "Choose a different file" : "Choose file"}</button>
          <input ref={input} type="file" accept=".xlsx" className="sr-only" aria-label="Excel file" onChange={(e) => pick(e.target.files?.[0])} />
        </div>

        {file && (
          <div className="mt-4" aria-live="polite">
            <div className="mb-1.5 flex items-center justify-between text-[13px]">
              <span className="flex items-center gap-2 font-medium">{busy ? <Loader2 size={15} className="animate-spin" aria-hidden /> : stage === "bad" ? <AlertTriangle size={15} className="text-[var(--danger)]" aria-hidden /> : <CheckCircle2 size={15} className="text-[var(--success)]" aria-hidden />}
                {stage === "reading" ? "Reading the workbook" : stage === "validating" ? "Checking every row" : stage === "bad" ? "Needs fixing" : "File checked"}</span>
              <span className="text-muted tabular-nums">{(file.size / 1024).toFixed(0)} KB</span>
            </div>
            <div className="h-1.5 rounded-full bg-[var(--border-soft)]" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Upload progress">
              <div className="h-full rounded-full transition-all duration-300" style={{ width: `${progress}%`, background: stage === "bad" ? "var(--danger)" : "var(--forest)" }} /></div>
          </div>)}
      </div>

      {(stage === "ready" || stage === "bad" || stage === "starting") && (
        <div className="card" aria-labelledby="val-h">
          <h3 id="val-h" className="mb-3 text-[20px]">Validation result</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Creators" value={preview?.creators ?? summary?.creators ?? "-"} />
            <Stat label="Invitations" value={preview?.invitations ?? summary?.invites ?? "-"} />
            <Stat label="Valid records" value={valid} />
            <Stat label="Missing emails" value={tally(errors, "CREATOR_NO_EMAIL", "INVALID_EMAIL")} tone="danger" />
            <Stat label="Invalid creator references" value={tally(errors, "UNKNOWN_CREATOR")} tone="danger" />
            <Stat label="Missing manager emails" value={tally(errors, "NO_MANAGER_EMAIL", "INVALID_MANAGER_EMAIL")} tone="danger" />
            <Stat label="Missing required fields" value={tally(errors, "MISSING_REQUIRED_FIELD")} tone="danger" />
            <Stat label="Other issues" value={errors.length - tally(errors, "CREATOR_NO_EMAIL", "INVALID_EMAIL", "UNKNOWN_CREATOR", "NO_MANAGER_EMAIL", "INVALID_MANAGER_EMAIL", "MISSING_REQUIRED_FIELD")} tone="danger" />
          </div>
          {stage === "bad" ? (
            <div role="alert" className="tone-danger mt-4 rounded-[10px] px-4 py-3">
              <p className="flex items-center gap-2 font-semibold"><AlertTriangle size={18} strokeWidth={1.75} aria-hidden />Outreach is blocked. Nothing has been sent to any creator.</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[14px]">{errors.map((e, i) => <li key={i}>{e.message}</li>)}</ul>
              <p className="mt-2 text-[13px]">Fix these in your file and choose it again. The whole file must be valid before anyone is contacted.</p>
            </div>
          ) : (
            <p className="tone-success mt-4 flex items-center gap-2 rounded-[10px] px-4 py-3 font-semibold"><CheckCircle2 size={18} strokeWidth={1.75} aria-hidden />Every record is valid. {plural(summary?.creators ?? 0, "creator")} and {plural(summary?.invites ?? 0, "invitation")} {summary?.invites === 1 ? "is" : "are"} ready.</p>)}
        </div>)}

      <div className="card">
        <fieldset>
          <legend className="mb-3 font-serif text-[20px]">Negotiation mode</legend>
          <div className="grid gap-3 md:grid-cols-2">
            {([
              ["close_fast", "Close fast", "Agree to any fee within the approved range straight away.", Zap, "A creator with a ₹10,000 standard fee asks for ₹12,000, within their approved range. The deal is confirmed at ₹12,000 immediately."],
              ["save_money", "Save money", "For quick repliers, meet in the middle once before agreeing.", PiggyBank, "The same ask from a quick replier gets one counter at ₹11,000. If they hold at ₹12,000, it is confirmed at ₹12,000. Slower repliers are confirmed directly."],
            ] as const).map(([v, t, d, Icon, ex]) => (
              <label key={v} className={`flex cursor-pointer gap-3 rounded-[12px] border p-4 transition-colors ${mode === v ? "border-[var(--forest)] bg-sage-soft/50" : "border-line hover:border-[var(--sage)]"}`}>
                <input type="radio" name="mode" value={v} checked={mode === v} onChange={() => setMode(v)} className="mt-1 accent-[var(--forest)]" />
                <span><span className="flex items-center gap-2 font-semibold"><Icon size={16} strokeWidth={1.75} aria-hidden />{t}</span><span className="mt-0.5 block text-[14px]">{d}</span><span className="mt-2 block text-[13px] text-muted">Example: {ex}</span></span>
              </label>))}
          </div>
          <p className="mt-3 flex items-center gap-2 text-[13px] text-muted"><Gauge size={14} strokeWidth={1.75} aria-hidden />Neither mode can ever go above a creator's approved maximum. One counter at the maximum, then a polite no.</p>
        </fieldset>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div><label htmlFor="mgr" className="label">Manager email for problem reports (optional)</label><input id="mgr" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@glowleaf.in" /></div>
          <div><label htmlFor="slots" className="label">Creators required (optional)</label><input id="slots" className="input num" inputMode="numeric" value={slots} onChange={(e) => setSlots(e.target.value.replace(/\D/g, ""))} placeholder="12" /></div>
        </div>
        <p className="mt-3 text-[13px] text-muted">Campaign name, deliverables and deadlines come from your Invitations sheet.</p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button className="btn btn-primary" disabled={stage !== "ready"} onClick={() => setConfirm(true)}>Start outreach</button>
          {stage !== "ready" && <span className="text-[13px] text-muted">{stage === "bad" ? "Fix the file to continue." : "Upload a valid file to continue."}</span>}
        </div>
      </div>

      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={start} busy={stage === "starting"} confirmLabel="Send invitations" title="Send invitations now?"
        body={<div className="space-y-3"><p>The desk will email <b>{plural(summary?.invites ?? 0, "creator")}</b> the moment you confirm, using <b>{mode === "save_money" ? "Save money" : "Close fast"}</b> mode.</p>
          {preview && preview.invitedEmails.length > 0 && (<p className={`rounded-[10px] px-3 py-2 text-[14px] ${preview.real > 0 ? "tone-warning" : "tone-sage"}`}>
            {preview.real > 0 ? <><b>{preview.real}</b> {preview.real === 1 ? "address is" : "addresses are"} real and will receive an actual email. {preview.test > 0 && <>{preview.test} test {preview.test === 1 ? "address is" : "addresses are"} never emailed.</>}</> : <>Every address is a test address (such as example.com), so nothing will really be emailed.</>}</p>)}
          <p className="text-[13px] text-muted">This cannot be undone once the emails are out.</p></div>} />
    </section>
  );
}
