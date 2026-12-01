import { PageHeader } from "../components/ui/PageHeader";
export const metadata = { title: "Terms · Glowleaf" };
export default function Terms() {
  const rows: [string, string][] = [
    ["Purpose", "Glowleaf Deal Desk helps a brand manager invite creators, negotiate within approved fees and receive one summary. It is a working demonstration built for a course assessment."],
    ["Your responsibility", "Only upload creators you have a reason to contact. Emails sent from the connected account are real emails to real people unless the address is a test address."],
    ["Fees", "The desk never agrees to a fee above a creator's approved maximum, but you are responsible for the maximums you enter."],
    ["Availability", "The service is provided as is, with no uptime guarantee."],
  ];
  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow="Legal" title="Terms" subtitle="Short, plain-language usage notes." />
      <dl className="space-y-3">{rows.map(([t, b]) => (<div key={t} className="card"><dt className="font-serif text-[19px]">{t}</dt><dd className="mt-1 text-muted">{b}</dd></div>))}</dl>
    </div>
  );
}
