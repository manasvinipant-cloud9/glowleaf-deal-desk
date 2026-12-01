import Link from "next/link";
import { PageHeader } from "../components/ui/PageHeader";
export const metadata = { title: "Help and support · Glowleaf" };

const FAQ: [string, string][] = [
  ["My file was rejected. What do I fix?", "The Deal Desk lists every problem with its row number and sends nothing to creators until the whole file is valid. The common ones: an invitation for a creator that is not on the Creators sheet, a creator or manager with no email, a duplicate ID, or a maximum fee below the standard fee."],
  ["Why did a creator's reply go to the Escalations page?", "Anything the brief does not cover, such as exclusivity or reusing content in ads, is neither agreed nor refused. You decide. The desk emails you an ESCALATION message with the creator's own words."],
  ["Can the desk ever agree to more than the approved maximum?", "No. A deal is only created when the creator clearly accepts a specific fee, and the code refuses any fee above that creator's maximum."],
  ["A creator asked not to be emailed. What happens?", "The invitation is closed and that creator is never emailed again."],
  ["When do I get the summary?", "Once every invitation is settled, within two hours of the upload, as one email with one line per invitation."],
];

export default function Help() {
  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow="Help" title="Help and support" subtitle="Answers to the questions a brand manager asks most." />
      <div className="space-y-2">
        {FAQ.map(([q, a]) => (
          <details key={q} className="card group !p-0"><summary className="cursor-pointer px-5 py-4 font-medium">{q}</summary><p className="border-t border-line-soft px-5 py-4 text-muted">{a}</p></details>
        ))}
      </div>
      <div className="card-quiet mt-6">
        <p className="font-serif text-[20px]">More</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li><Link className="text-accent underline underline-offset-4" href="/how-it-works">How it works</Link>: the five steps and the rules behind them.</li>
          <li><a className="text-accent underline underline-offset-4" href="/api/template">Download the Excel template</a>.</li>
          <li><a className="text-accent underline underline-offset-4" href="https://github.com/manasvinipant-cloud9/glowleaf-deal-desk#readme">Project README and API notes</a> on GitHub.</li>
        </ul>
      </div>
    </div>
  );
}
