import { Ban, CheckCircle2, Clock, HelpCircle, Mail, MessageSquare, ShieldAlert, XCircle } from "lucide-react";

const MAP: Record<string, { label: string; tone: string; Icon: typeof Mail }> = {
  PENDING: { label: "Pending", tone: "neutral", Icon: Clock },
  INVITED: { label: "Invited", tone: "info", Icon: Mail },
  NEGOTIATING: { label: "Negotiating", tone: "info", Icon: MessageSquare },
  CLARIFYING: { label: "Clarifying", tone: "warning", Icon: HelpCircle },
  CONFIRMED: { label: "Confirmed", tone: "success", Icon: CheckCircle2 },
  DECLINED: { label: "Declined", tone: "danger", Icon: XCircle },
  NO_RESPONSE: { label: "No response", tone: "neutral", Icon: Ban },
  ESCALATED: { label: "Needs you", tone: "warning", Icon: ShieldAlert },
};

export function StateChip({ state }: { state: string }) {
  const m = MAP[state] ?? { label: state, tone: "neutral", Icon: Clock };
  return (
    <span className={`tone-${m.tone} inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] font-semibold`}>
      <m.Icon size={14} strokeWidth={1.75} aria-hidden /> {m.label}
    </span>
  );
}
export const stateLabel = (s: string) => MAP[s]?.label ?? s;

const DEL: Record<string, string> = { SENT: "success", SIMULATED: "info", SKIPPED_SUPPRESSED: "neutral", FAILED: "danger", RECEIVED: "neutral" };
export function DeliveryChip({ d }: { d: string }) {
  return <span className={`tone-${DEL[d] ?? "neutral"} rounded-full px-2.5 py-1 text-[13px] font-semibold`}>{d.replace("_", " ").toLowerCase()}</span>;
}
