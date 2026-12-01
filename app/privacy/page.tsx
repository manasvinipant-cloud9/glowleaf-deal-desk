import { PageHeader } from "../components/ui/PageHeader";
export const metadata = { title: "Privacy · Glowleaf" };
export default function Privacy() {
  const rows: [string, string][] = [
    ["What is stored", "The creator and invitation details you upload (names, emails, fees, campaign details), every email the desk sends or receives for a campaign, and a log of each decision the desk made and why."],
    ["Where it lives", "In the workspace database hosted on Neon, served by Vercel. Emails are sent and received through the connected Gmail account."],
    ["What the AI sees", "Only the text of a creator's reply, the fee currently offered, and the campaign details needed to write an email. The approved maximum fee is never sent to the AI."],
    ["What stays in your browser", "Small preferences such as which notifications you have read. Nothing else, and no tracking."],
    ["Opt-outs", "A creator who asks not to be emailed again is never emailed again."],
  ];
  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow="Legal" title="Privacy" subtitle="A plain description of how this workspace handles data." />
      <dl className="space-y-3">{rows.map(([t, b]) => (<div key={t} className="card"><dt className="font-serif text-[19px]">{t}</dt><dd className="mt-1 text-muted">{b}</dd></div>))}</dl>
      <p className="mt-4 text-[13px] text-muted">This describes what the application does today. It is not legal advice.</p>
    </div>
  );
}
