"use client";
import { Download, Info, RotateCcw, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import pkg from "../../../package.json";
import { deriveIntegration, type NotifType } from "../data/derive";
import { buildMessages } from "../data/messages";
import { downloadCsv, RANGE_LABEL } from "../data/metrics";
import { DEFAULT_PREFS, usePrefs } from "../data/prefs";
import { useWorkspace } from "../data/WorkspaceProvider";
import { ConfirmDialog } from "../ui/Dialog";
import { PageHeader } from "../ui/PageHeader";
import { Tabs } from "../ui/Tabs";
import { useToast } from "../ui/Toast";
import { useQueryState } from "../ui/useQueryState";

const NOTIFS: [NotifType, string, string][] = [
  ["reply", "New creator response", "A creator replied to an invitation."], ["confirmed", "Successful confirmation", "A creator agreed a fee."],
  ["negotiated", "Negotiation completed", "A negotiation ended without a deal."], ["escalation", "Escalation needing attention", "A reply needs your decision."],
  ["failure", "Email delivery failure", "An email could not be sent."], ["complete", "Campaign completion", "Every creator is settled and the summary went out."], ["deadline", "Deadline approaching", "A campaign has under 30 minutes left."],
];

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-3">
      <span><span className="block font-medium">{label}</span>{hint && <span className="block text-[13px] text-muted">{hint}</span>}</span>
      <span className="relative mt-1 inline-flex shrink-0"><input type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span aria-hidden className="h-6 w-11 rounded-full bg-[var(--beige)] transition-colors peer-checked:bg-[var(--forest)] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--forest)]" />
        <span aria-hidden className="pointer-events-none absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" /></span>
    </label>);
}
const Card = ({ title, children, note }: { title: string; children: React.ReactNode; note?: string }) => (<section className="card"><h2 className="text-[20px]">{title}</h2>{note && <p className="mt-0.5 text-[13px] text-muted">{note}</p>}<div className="mt-3">{children}</div></section>);

export function SettingsPage() {
  const { details } = useWorkspace();
  const { toast } = useToast();
  const [prefs, setPrefs] = usePrefs();
  const [tab, setTab] = useQueryState("tab", "general");
  const [reset, setReset] = useState(false);
  const integration = useMemo(() => deriveIntegration(details), [details]);
  const out = useMemo(() => details.flatMap((d) => d.messages).filter((m) => m.direction === "OUT"), [details]);
  const lastSent = out.filter((m) => m.delivery === "SENT").sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0];
  const emailOk = prefs.managerEmail === "" || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(prefs.managerEmail);

  const tabs = [{ key: "general", label: "General" }, { key: "account", label: "Account" }, { key: "email", label: "Email integration" }, { key: "notifications", label: "Notifications" }, { key: "campaigns", label: "Campaign preferences" }, { key: "data", label: "Data and exports" }];
  const exportInvites = () => { downloadCsv("all-invitations.csv", [["Campaign", "Invite ID", "Creator", "Email", "Niche", "Status", "Standard fee", "Highest ask", "Final fee", "Rounds", "Reminders"], ...details.flatMap((d) => d.invites.map((i) => [i.campaign, i.invite_id, i.creator_name, i.creator_email, i.niche, i.state, i.standard_fee, i.highest_ask, i.final_fee, i.rounds, i.reminder_count]))]); toast("Invitations exported as CSV."); };
  const exportEmails = () => { downloadCsv("all-emails.csv", [["Time", "Direction", "Type", "Campaign", "Invite ID", "Creator", "To", "From", "Subject", "Delivery"], ...buildMessages(details, []).map((m) => [m.at, m.dir, m.kind, m.campaign, m.inviteId, m.creator, m.to, m.from, m.subject, m.delivery])]); toast("Emails exported as CSV."); };

  return (
    <>
      <PageHeader eyebrow="Workspace" title="Settings" subtitle="Preferences for this browser, and a clear view of how email is connected." />
      <Tabs label="Settings sections" tabs={tabs} active={tab} onChange={setTab} />
      <div className="mt-5 max-w-3xl space-y-4" role="tabpanel">
        {tab === "general" && (<>
          <Card title="Workspace" note="Saved in this browser only.">
            <label className="label" htmlFor="wn">Workspace name</label><input id="wn" className="input" maxLength={60} value={prefs.workspaceName} onChange={(e) => setPrefs({ workspaceName: e.target.value })} />
            <label className="label mt-4" htmlFor="dr">Default date range for dashboards</label>
            <select id="dr" className="input" value={prefs.defaultRange} onChange={(e) => setPrefs({ defaultRange: e.target.value as typeof prefs.defaultRange })}>{(["today", "7d", "30d"] as const).map((k) => <option key={k} value={k}>{RANGE_LABEL[k]}</option>)}</select>
            <p className="mt-2 text-[13px] text-muted">Used the next time you open Overview, Campaigns or Reports.</p></Card>
          <Card title="About"><dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-[15px]"><dt className="text-muted">Version</dt><dd>{pkg.version}</dd><dt className="text-muted">Time zone</dt><dd>{Intl.DateTimeFormat().resolvedOptions().timeZone}</dd></dl>
            <button className="btn btn-sm mt-4" onClick={() => setReset(true)}><RotateCcw size={14} strokeWidth={1.75} aria-hidden />Reset all preferences</button></Card>
        </>)}

        {tab === "account" && (<Card title="Account">
          <div className="flex items-start gap-3 rounded-[10px] bg-surface-2 p-4"><Info size={18} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden />
            <div className="space-y-2 text-[15px]"><p><b>There is no sign-in.</b> This workspace is open to anyone who has the link, so there are no personal accounts, passwords or sign-out.</p>
              <p className="flex items-start gap-1.5 text-muted"><ShieldAlert size={15} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden />Because of that, creator details and campaigns can be viewed by anyone with the link. Share it with care.</p></div></div></Card>)}

        {tab === "email" && (<Card title="Email integration" note="Read from recent email results. Connection details live on the server and are never shown here.">
          <div className="flex flex-wrap items-center gap-3"><span className={`tone-${integration.tone === "danger" ? "danger" : integration.tone === "success" ? "success" : integration.tone === "warning" ? "warning" : "neutral"} rounded-full px-3 py-1 text-[13px] font-semibold`}>{integration.label}</span><span className="text-[15px]">{integration.detail}</span></div>
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{([["Emails sent", out.filter((m) => m.delivery === "SENT").length], ["Simulated", out.filter((m) => m.delivery === "SIMULATED").length], ["Failed", out.filter((m) => m.delivery === "FAILED").length], ["Replies received", details.flatMap((d) => d.messages).filter((m) => m.direction === "IN").length]] as const).map(([k, v]) => (<div key={k} className="rounded-[10px] bg-surface-2 px-3 py-2.5"><dt className="text-[12px] text-muted">{k}</dt><dd className="stat text-[24px] leading-none">{v}</dd></div>))}</dl>
          <p className="mt-3 text-[14px] text-muted">Last email delivered: {lastSent ? new Date(lastSent.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "none yet"}.</p>
          <ul className="mt-4 list-disc space-y-1 pl-5 text-[14px] text-muted"><li>Invitations and replies are sent through the connected Gmail account.</li><li>New replies are read from that inbox every time the timer runs.</li><li>Addresses on test domains such as example.com are never emailed.</li></ul>
          <Link href="/outbox?tab=failed" className="btn btn-sm mt-4">Review failed emails</Link></Card>)}

        {tab === "notifications" && (<Card title="Notifications" note="Choose what appears in the bell. Saved in this browser only.">
          <div className="divide-y divide-line-soft">{NOTIFS.map(([k, label, hint]) => <Toggle key={k} label={label} hint={hint} checked={prefs.notif[k]} onChange={(v) => setPrefs({ notif: { ...prefs.notif, [k]: v } })} />)}</div></Card>)}

        {tab === "campaigns" && (<Card title="Campaign preferences" note="These pre-fill the Deal Desk. You can still change them for each campaign.">
          <fieldset><legend className="label">Default negotiation mode</legend>
            <div className="grid gap-2 sm:grid-cols-2">{([["close_fast", "Close fast"], ["save_money", "Save money"]] as const).map(([v, l]) => (<label key={v} className={`flex cursor-pointer items-center gap-2 rounded-[10px] border px-3 py-2.5 ${prefs.defaultMode === v ? "border-[var(--forest)] bg-sage-soft/50" : "border-line"}`}><input type="radio" name="dm" className="accent-[var(--forest)]" checked={prefs.defaultMode === v} onChange={() => setPrefs({ defaultMode: v })} />{l}</label>))}</div></fieldset>
          <label className="label mt-4" htmlFor="me">Manager email for problem reports</label><input id="me" type="email" className="input" placeholder="you@glowleaf.in" value={prefs.managerEmail} onChange={(e) => setPrefs({ managerEmail: e.target.value })} aria-invalid={!emailOk} />
          {!emailOk && <p role="alert" className="mt-1 text-[13px] text-[var(--danger)]">That does not look like an email address.</p>}
          <label className="label mt-4" htmlFor="cr">Creators required (optional)</label><input id="cr" className="input num !w-32" inputMode="numeric" value={prefs.creatorsRequired} onChange={(e) => setPrefs({ creatorsRequired: e.target.value.replace(/\D/g, "") })} /></Card>)}

        {tab === "data" && (<>
          <Card title="Export your data" note="Files are created in your browser from the data you can already see.">
            <div className="flex flex-wrap gap-2"><button className="btn" onClick={exportInvites} disabled={!details.length}><Download size={16} strokeWidth={1.75} aria-hidden />All invitations (CSV)</button><button className="btn" onClick={exportEmails} disabled={!details.length}><Download size={16} strokeWidth={1.75} aria-hidden />All emails (CSV)</button></div>
            {!details.length && <p className="mt-2 text-[13px] text-muted">Nothing to export yet.</p>}</Card>
          <Card title="Where your data lives"><ul className="list-disc space-y-1 pl-5 text-[14px] text-muted"><li>Campaigns, emails and decisions are stored in the workspace database. Nothing is deleted automatically.</li><li>Approved maximum fees are held privately and never included in exports.</li><li>Preferences on this page stay in your browser. <Link href="/privacy" className="text-accent underline underline-offset-4">Read the privacy notes</Link>.</li></ul></Card>
        </>)}
      </div>
      <ConfirmDialog open={reset} onClose={() => setReset(false)} onConfirm={() => { setPrefs(DEFAULT_PREFS); setReset(false); toast("Preferences reset."); }} confirmLabel="Reset preferences" title="Reset all preferences?" body="Your workspace name, notification choices and campaign defaults go back to their original values. Campaign data is not affected." />
    </>
  );
}
