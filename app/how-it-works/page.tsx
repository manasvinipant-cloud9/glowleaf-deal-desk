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

export default function HowItWorks() {
  return (
    <div className="space-y-8">
      <div><h1 className="text-[30px]">How it works</h1><p className="max-w-2xl text-muted">Upload once. Hear back once.</p></div>

      <section className="grid gap-4 md:grid-cols-3" aria-label="The three P's">
        {[["Person", "The Glowleaf brand manager. She runs about four campaigns a month, each needing 12 to 15 micro-creators, and today emails every creator herself."],
          ["Problem", "Locking a campaign takes about nine days, so launch windows are missed. About one deal in four closes above the approved rate, and she cannot see who is still being chased."],
          ["Promise", "She uploads one Excel file and hears back once, within two hours, with every creator confirmed or clearly accounted for. Nothing above a creator's approved maximum ever closes."]].map(([t, b]) => (
          <div key={t} className="card"><h2 className="mb-2 text-[22px]">{t}</h2><p>{b}</p></div>))}
      </section>

      <section aria-labelledby="map-h">
        <h2 id="map-h" className="mb-1 text-[22px]">Component map</h2>
        <p className="mb-4 max-w-3xl text-muted">Six stages, one row per actor. The checks and rules are plain code, kept apart from the AI. The AI only reads and writes words; the code decides every fee and status.</p>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[1000px] table-fixed border-separate border-spacing-1 text-left text-[13px]">
            <thead><tr><th className="w-36 p-2" />{STAGES.map((s, i) => <th key={s} className="rounded-lg bg-surface-2 p-2 text-[13px]">{i + 1}. {s}</th>)}</tr></thead>
            <tbody>{ROWS.map((r) => (
              <tr key={r.actor}>
                <th scope="row" className="p-2 align-top text-[13px]"><span className="block text-[15px]">{r.actor}</span><span className="font-normal text-muted">{r.role}</span></th>
                {r.cells.map((c, i) => <td key={i} className="align-top">{c ? <div className={`h-full rounded-lg border p-2 ${c.gate ? "tone-warning border-transparent font-semibold" : "border-line bg-white"}`}>{c.n ? <span className="mr-1 inline-block rounded-full bg-accent px-1.5 text-[12px] font-semibold text-on-accent">{c.n}</span> : null}{c.t}</div> : null}</td>)}
              </tr>))}</tbody>
          </table>
        </div>
        <ul className="space-y-3 md:hidden">{ROWS.map((r) => (
          <li key={r.actor} className="card"><p className="font-semibold">{r.actor}</p><p className="mb-2 text-[13px] text-muted">{r.role}</p>
            <ul className="space-y-2">{r.cells.map((c, i) => c ? <li key={i} className={`rounded-lg p-2 text-[15px] ${c.gate ? "tone-warning font-semibold" : "bg-surface"}`}><span className="text-[13px] text-muted">{STAGES[i]}: </span>{c.n ? `(${c.n}) ` : ""}{c.t}</li> : null)}</ul></li>))}</ul>
      </section>

      <section className="grid gap-4 md:grid-cols-3" aria-label="The three flows">
        {[["A. Upload to invites", "Upload, check the file, save to the database, give the AI the context, draft, guard, send. A bad file stops here and tells the manager."],
          ["B. The reply loop", "Reply arrives, matched by the [INV-ID] tag, classified, the rules decide, the AI writes the words, the guard checks them, the email goes out. Anything outside the brief goes to the manager."],
          ["C. Timers and summary", "A tick checks for reminders, no-response and the two-hour deadline. When every invite is closed, one summary email goes out."]].map(([t, b]) => (
          <div key={t} className="card"><h3 className="mb-2 text-[17px]">{t}</h3><p>{b}</p></div>))}
      </section>
    </div>
  );
}
