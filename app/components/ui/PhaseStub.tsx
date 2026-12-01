import { Sprout } from "lucide-react";
import { EmptyState } from "./Skeleton";
import { PageHeader } from "./PageHeader";

/** Temporary page body while a later phase builds the real thing. It claims nothing about data. */
export function PhaseStub({ eyebrow, title, subtitle, phase, note }: { eyebrow: string; title: string; subtitle: string; phase: number; note?: string }) {
  return (
    <>
      <PageHeader eyebrow={eyebrow} title={title} subtitle={subtitle} />
      <EmptyState icon={<Sprout size={30} strokeWidth={1.5} />} title={`Being built in Phase ${phase}`} body={note ?? "This page is wired into the navigation and will show your real campaign data once it is built."} />
    </>
  );
}
