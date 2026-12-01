import { BellRing, Check, Flag, Handshake, Lock, Mail, MailX, ShieldCheck, Table2, UploadCloud } from "lucide-react";
import Link from "next/link";
import { FeeScale } from "../components/ui/FeeScale";
import { StateChip } from "../components/StateChip";

export const metadata = { title: "How it works · Glowleaf" };

const STAGES = ["Trigger", "Input", "Context", "Processing", "AI", "Output"];
type Cell = { n?: number; t: string; gate?: boolean };
const ROWS: { actor: string; role: string; cells: (Cell | null)[] }[] = [
  { actor: "Brand manager", role: "Uploads, picks the mode", cells: [{ n: 1, t: "Uploads the Excel file and picks Close fast or Save money" }, null, null, null, null, { t: "Reads ESCALATION emails and the one summary" }] },
  { actor: "Timer", role: "Vercel Cron, external pinger, GitHub Actions", cells: [{ t: "Tick: is a reminder due? Are the two hours up?" }, null, null, null, null, null] },
  { actor: "Creator", role: "Replies in their own words, or stays silent", cells: [{ t: "Replies, or stays silent" }, null, null, null, null, { t: "Receives invites, counters, reminders and confirmations" }] },
  { actor: "Vercel app", role: "Next.js: screens, API, dashboard", cells: [null, { n: 2, t: "Reads both sheets or the creator reply; matches by [INV-ID]" }, { t: "Brief scope, tone and timing settings" }, { t: "Checks the file instantly: bad file means a 422 and a problem email" }, null, { n: 9, t: "Dashboard: scorecard, fee drift, slots, ROI" }] },
  { actor: "Neon", role: "Postgres database", cells: [null, { t: "Saves invites as PENDING" }, { n: 3, t: "Standard fee, thread, rounds, history. Max fee is read by the rules only, never sent to the AI" }, null, null, { n: 7, t: "Saves status, decision log, reply speed and reason" }] },
  { actor: "GitHub Actions", role: "Runs the rules script", cells: [null, null, null, { n: 4, t: "Checks the file, opt-out and closed invites. 6: the rules decide fee cap, 3-round limit and mode, then the output guard" }, null, null] },
  { actor: "Gemini API", role: "Reads and writes words only", cells: [null, null, null, null, { n: 5, t: "Drafts the invite, classifies the reply to JSON, writes the reply or escalation note" }, null] },
  { actor: "Gmail (Google OAuth)", role: "Email in and out", cells: [null, { t: "Creator replies are read from the inbox on every tick" }, null, null, null, { n: 8, t: "Sends invite, reply, reminder, ESCALATION and summary" }] },
  { actor: "Review gate", role: "Brand manager", cells: [null, null, null, null, null, { t: "Human gate: decides on exclusivity, ad reuse and anything outside the brief", gate: true }] },
];

const STEPS = [
  { icon: UploadCloud, title: "Upload your creator roster", body: "Drop in one Excel workbook with two sheets: the creators with their standard and approved maximum fees, and the invitations you want to send. That is the only thing you do." },
  { icon: ShieldCheck, title: "Validate your campaign invitations", body: "Every row is checked before anyone is contacted: missing emails, unknown creators, missing manager emails, duplicate IDs, impossible fees. If anything is wrong, nothing is sent and you see exactly which rows to fix." },
  { icon: Mail, title: "Let AI contact creators", body: "Each creator gets a short, warm invitation at their standard fee. Every subject starts with the invitation ID, such as [INV-001], so replies always land in the right place." },
  { icon: Handshake, title: "Let AI negotiate within approved limits", body: "The AI reads replies, including Hinglish and short-hand. Plain rules, not the AI, decide every fee. A creator can ask for more, but the desk will never agree to or offer more than their approved maximum." },
  { icon: Table2, title: "Receive one complete campaign summary", body: "When every creator is confirmed or clearly accounted for, within two hours of the upload, you get one email with one line per invitation. No inbox archaeology." },
];

const STATUSES: [string, string][] = [
  ["CONFIRMED", "The creator clearly said yes to a specific fee. That fee is final."], ["DECLINED", "The creator said no, asked for more than we can offer, stayed unclear after one question, or asked not to be emailed."],
  ["NO_RESPONSE", "No reply to the invitation or the one reminder. The creator is never contacted again."], ["ESCALATED", "The reply raised something the brief does not cover. It is neither agreed nor refused: you decide."],
];

function Sample({ n }: { n: number }) {
  if (n === 0) return (<div className="flex gap-2" aria-hidden>{["Creators", "Invitations"].map((s) => (<div key={s} className="flex-1 rounded-[8px] border border-line bg-surface p-2.5 text-[11px]"><p className="mb-1.5 font-semibold">{s}</p>{[0, 1, 2].map((i) => <div key={i} className="mb-1 h-1.5 rounded-full bg-[var(--border-soft)]" style={{ width: `${90 - i * 18}%` }} />)}</div>))}</div>);
  if (n === 1) return (<ul className="space-y-1.5 text-[12px]" aria-hidden>{["Every creator has an email", "Every invitation matches a creator", "Every manager email is valid", "No duplicate IDs", "Fees make sense"].map((t) => <li key={t} className="flex items-center gap-2"><Check size={13} className="text-[var(--success)]" strokeWidth={2.25} />{t}</li>)}</ul>);
  if (n === 2) return (<div className="rounded-[8px] border border-line bg-surface p-3 text-[12px]" aria-hidden><p className="font-semibold">[INV-001] Glowleaf × Glow Serum Launch</p><p className="mt-1 text-muted">Hi Riya, we would love to work with you… the fee is ₹10,000. Reply YES to confirm, or tell us what works for you.</p></div>);
  if (n === 3) return (<div aria-hidden><FeeScale points={[{ key: "a", label: "Standard", value: 10000, tone: "neutral" }, { key: "b", label: "Asked", value: 12000, tone: "warning" }, { key: "c", label: "Agreed", value: 12000, tone: "success" }]} /></div>);
  return (<pre className="rounded-[8px] border border-line bg-surface p-3 text-[12px] leading-relaxed" aria-hidden>{"INV-001 | CONFIRMED | 12000\nINV-002 | DECLINED | -\nINV-003 | NO_RESPONSE | -\nINV-004 | ESCALATED | -"}</pre>);
}

export default function HowItWorks() {
  return (
    <div className="space-y-12">
      <section className="rounded-[14px] border border-line bg-[var(--surface-2)] px-6 py-9 md:px-10 md:py-12">
        <p className="eyebrow mb-2">How it works</p>
        <h1 className="max-w-3xl text-[38px] leading-[1.08] md:text-[50px]">From one spreadsheet to one summary.</h1>
        <p className="mt-3 max-w-2xl text-[17px] text-muted">Glowleaf Deal Desk invites your creators, handles their replies inside the fees you approved, and tells you only what needs you. Upload once. Hear back once.</p>
        <Link href="/deal-desk" className="btn btn-primary mt-6"><UploadCloud size={17} strokeWidth={1.75} aria-hidden />Start a campaign</Link>
      </section>

      <section aria-labelledby="steps-h">
        <h2 id="steps-h" className="mb-6 text-[28px]">Five steps, one of them yours</h2>
        <ol className="relative space-y-5 md:before:absolute md:before:bottom-6 md:before:left-[27px] md:before:top-6 md:before:w-px md:before:bg-[var(--border)]">
          {STEPS.map((s, i) => { const I = s.icon; return (
            <li key={s.title} className="relative grid gap-4 md:grid-cols-[56px_1fr_minmax(0,320px)] md:gap-6">
              <span className="relative z-10 hidden size-14 items-center justify-center rounded-full border border-line bg-[var(--surface-raised)] text-[var(--forest)] md:inline-flex"><I size={24} strokeWidth={1.5} aria-hidden /></span>
              <div className="card"><p className="eyebrow mb-1">Step {i + 1}{i === 0 ? " · you" : " · automatic"}</p><h3 className="text-[22px]">{s.title}</h3><p className="mt-1.5 text-[15px] text-muted">{s.body}</p></div>
              <div className="card-quiet flex items-center"><div className="w-full"><Sample n={i} /></div></div>
            </li>); })}
        </ol>
        <p className="mt-3 text-[12px] text-muted">The small pictures are illustrations, not real data.</p>
      </section>

      <section aria-labelledby="rules-h">
        <h2 id="rules-h" className="mb-5 text-[28px]">The promises behind it</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {([[Lock, "Fee protection", "A deal exists only when a creator clearly says yes to a specific fee. The desk starts at the standard fee, can agree to a fee up to the approved maximum, and offers the maximum once if someone asks for more. Beyond that it politely says no. Nothing above the maximum is ever offered, stored or confirmed, however a creator argues."],
            [Flag, "Manager escalation", "Exclusivity, reusing content in ads, extra deliverables, new dates, payment terms, contracts: the desk does not decide these. You get an email titled ESCALATION [INV-xxx] with the creator's own words, and the invitation waits for you."],
            [MailX, "Creator opt-outs", "If a creator asks not to be emailed again, the invitation closes at once and they are never emailed again. Nothing further is sent, not even a goodbye."],
            [BellRing, "Reminder policy", "If a creator is silent, they get exactly one reminder. If they are still silent after that, the invitation is marked NO_RESPONSE and they are never contacted again. An unclear reply gets one clarifying question, then it counts as a no."]] as const).map(([I, t, b]) => (
            <article key={t} className="card"><h3 className="flex items-center gap-2 text-[20px]"><I size={19} strokeWidth={1.75} aria-hidden className="text-[var(--forest)]" />{t}</h3><p className="mt-2 text-[15px] text-muted">{b}</p></article>))}
        </div>
      </section>

      <section aria-labelledby="status-h">
        <h2 id="status-h" className="mb-2 text-[28px]">Four final statuses</h2>
        <p className="mb-4 max-w-2xl text-muted">Every invitation ends in exactly one of these, and the summary email lists them all.</p>
        <dl className="grid gap-3 md:grid-cols-2">{STATUSES.map(([s, d]) => (<div key={s} className="card flex items-start gap-3"><dt className="shrink-0 pt-0.5"><StateChip state={s} /></dt><dd className="text-[15px]">{d}</dd></div>))}</dl>
      </section>

      <section className="card-quiet flex flex-wrap items-center justify-between gap-4 !p-8">
        <div><h2 className="text-[26px]">Ready when you are.</h2><p className="mt-1 text-muted">Download the template, add your creators, and press start.</p></div>
        <div className="flex flex-wrap gap-2"><a href="/api/template" className="btn">Download the template</a><Link href="/deal-desk" className="btn btn-primary">Start a campaign</Link></div>
      </section>

      <details className="card group">
        <summary className="cursor-pointer list-none font-serif text-[22px]">Under the hood: the component map <span className="ml-2 text-[14px] font-normal text-muted">for the technically curious</span></summary>
        <p className="mb-4 mt-3 max-w-3xl text-muted">Six stages, one row per actor. The checks and rules are plain code, kept apart from the AI. The AI only reads and writes words; the code decides every fee and status.</p>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[1000px] table-fixed border-separate border-spacing-1 text-left text-[13px]">
            <thead><tr><th className="w-36 p-2" />{STAGES.map((s, i) => <th key={s} className="rounded-lg bg-surface-2 p-2 text-[13px]">{i + 1}. {s}</th>)}</tr></thead>
            <tbody>{ROWS.map((r) => (
              <tr key={r.actor}><th scope="row" className="p-2 align-top text-[13px]"><span className="block text-[15px]">{r.actor}</span><span className="font-normal text-muted">{r.role}</span></th>
                {r.cells.map((c, i) => <td key={i} className="align-top">{c ? <div className={`h-full rounded-lg border p-2 ${c.gate ? "tone-warning border-transparent font-semibold" : "border-line bg-white"}`}>{c.n ? <span className="mr-1 inline-block rounded-full bg-accent px-1.5 text-[12px] font-semibold text-on-accent">{c.n}</span> : null}{c.t}</div> : null}</td>)}</tr>))}</tbody>
          </table>
        </div>
        <ul className="space-y-3 md:hidden">{ROWS.map((r) => (
          <li key={r.actor} className="rounded-[10px] bg-surface-2 p-3"><p className="font-semibold">{r.actor}</p><p className="mb-2 text-[13px] text-muted">{r.role}</p>
            <ul className="space-y-2">{r.cells.map((c, i) => c ? <li key={i} className={`rounded-lg p-2 text-[14px] ${c.gate ? "tone-warning font-semibold" : "bg-surface"}`}><span className="text-[12px] text-muted">{STAGES[i]}: </span>{c.n ? `(${c.n}) ` : ""}{c.t}</li> : null)}</ul></li>))}</ul>
      </details>
    </div>
  );
}
