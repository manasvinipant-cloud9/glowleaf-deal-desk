import { round100 } from "./money";

export type State = "PENDING" | "INVITED" | "NEGOTIATING" | "CLARIFYING" | "CONFIRMED" | "DECLINED" | "NO_RESPONSE" | "ESCALATED";
export const TERMINAL: State[] = ["CONFIRMED", "DECLINED", "NO_RESPONSE", "ESCALATED"];
export const isTerminal = (s: string) => (TERMINAL as string[]).includes(s);

export type OutOfBrief = "EXCLUSIVITY" | "USAGE_RIGHTS_ADS" | "EXTRA_DELIVERABLES" | "TIMELINE_CHANGE" | "PAYMENT_TERMS" | "BARTER_OR_PRODUCT_ONLY" | "LEGAL_OR_CONTRACT" | "OTHER_NOT_IN_BRIEF";
export interface Classification {
  clarity: "CLEAR" | "UNCLEAR";
  price_stance: "ACCEPTS_OFFER" | "PROPOSES_FEE" | "DECLINES" | "NO_PRICE_SIGNAL";
  proposed_fee_inr: number | null;
  opt_out: boolean;
  out_of_brief: OutOfBrief[];
  justification_quote: string;
}
export interface InviteView {
  state: State; current_offer: number; standard_fee: number; max_fee: number;
  rounds: number; clarify_count: number; max_offered: boolean; mid_counter_used: boolean; highest_ask?: number | null;
}
export type EmailKind = "COUNTER" | "CLARIFY" | "CONFIRM" | "DECLINE" | "ESCALATION" | null;
export type DeclineReason = "OPTED_OUT" | "UNCLEAR_TWICE" | "CREATOR_DECLINED" | "ABOVE_MAX" | "ROUND_LIMIT";
export interface Decision {
  rule: string; action: string; newState: State | null; fee?: number; email: EmailKind;
  reason?: DeclineReason | string; patch: Partial<{ rounds: number; clarify_count: number; max_offered: boolean; mid_counter_used: boolean; current_offer: number }>;
  explanation: string;
}
export interface Opts { mode: "close_fast" | "save_money"; keen: boolean; maxRounds: number }

const noop = (why: string): Decision => ({ rule: "NOOP", action: "IGNORED", newState: null, email: null, patch: {}, explanation: why });

/** Pure decision function. The AI never decides money or status: this does. */
export function decide(inv: InviteView, cls: Classification, o: Opts): Decision {
  if (isTerminal(inv.state)) return noop("The invite is already closed, so the reply was logged and nothing was sent.");

  if (cls.opt_out) return { rule: "R1", action: "OPT_OUT", newState: "DECLINED", reason: "OPTED_OUT", email: null, patch: {},
    explanation: "The creator asked not to be emailed again, so the invite was closed and nothing further will be sent." };

  if (cls.out_of_brief.length) return { rule: "R2", action: "ESCALATE", newState: "ESCALATED", reason: cls.out_of_brief.join(","), email: "ESCALATION", patch: {},
    explanation: `The reply raised something outside the brief (${cls.out_of_brief.join(", ")}). It is neither agreed nor refused: the manager decides.` };

  let stance = cls.price_stance;
  if (stance === "PROPOSES_FEE" && !(cls.proposed_fee_inr && cls.proposed_fee_inr > 0)) stance = "NO_PRICE_SIGNAL";

  if (cls.clarity === "UNCLEAR" || stance === "NO_PRICE_SIGNAL") {
    if (inv.clarify_count === 0) return { rule: "R3", action: "CLARIFY", newState: "CLARIFYING", email: "CLARIFY", patch: { clarify_count: 1 },
      explanation: "The reply was unclear, so we asked once for clarification and restated the full offer." };
    return { rule: "R4", action: "DECLINE", newState: "DECLINED", reason: "UNCLEAR_TWICE", email: "DECLINE", patch: {},
      explanation: "Still unclear after one clarification, so we treated it as a no and closed politely." };
  }
  if (stance === "DECLINES") return { rule: "R5", action: "DECLINE", newState: "DECLINED", reason: "CREATOR_DECLINED", email: "DECLINE", patch: {},
    explanation: "The creator said no, so we closed politely and left the door open." };
  if (stance === "ACCEPTS_OFFER") return { rule: "R6", action: "CONFIRM", newState: "CONFIRMED", fee: inv.current_offer, email: "CONFIRM", patch: {},
    explanation: `The creator clearly accepted the offer on the table, so the deal is confirmed at that fee.` };

  const X = cls.proposed_fee_inr as number;
  if (X <= inv.current_offer) return { rule: "R7", action: "CONFIRM", newState: "CONFIRMED", fee: X, email: "CONFIRM", patch: {},
    explanation: "The creator asked for no more than the current offer, so the deal is confirmed at their number." };

  if (X <= inv.max_fee) {
    if (o.mode === "save_money" && o.keen && !inv.mid_counter_used && X > inv.standard_fee) {
      if (inv.rounds >= o.maxRounds) return roundLimit();
      const mid = round100(inv.standard_fee + (X - inv.standard_fee) / 2);
      if (mid < X) return { rule: "R9", action: "COUNTER", newState: "NEGOTIATING", fee: mid, email: "COUNTER",
        patch: { mid_counter_used: true, rounds: inv.rounds + 1, current_offer: mid },
        explanation: "Save money mode and a fast replier: we offered one in-between fee before agreeing to the full ask." };
    }
    return { rule: "R8", action: "CONFIRM", newState: "CONFIRMED", fee: X, email: "CONFIRM", patch: {},
      explanation: "The ask is above the standard fee but within what we can agree, so the deal is confirmed at their number." };
  }

  // X > max_fee
  if (inv.max_offered) return { rule: "R11", action: "DECLINE", newState: "DECLINED", reason: "ABOVE_MAX", email: "DECLINE", patch: {},
    explanation: "Still above the approved limit after we offered the approved fee once, so we said a polite no." };
  if (inv.rounds >= o.maxRounds) return roundLimit();
  return { rule: "R10", action: "COUNTER", newState: "NEGOTIATING", fee: inv.max_fee, email: "COUNTER",
    patch: { max_offered: true, rounds: inv.rounds + 1, current_offer: inv.max_fee },
    explanation: "The ask is above the approved limit, so we offered the approved fee once." };

  function roundLimit(): Decision {
    return { rule: "R12", action: "DECLINE", newState: "DECLINED", reason: "ROUND_LIMIT", email: "DECLINE", patch: {},
      explanation: "Three exchanges without a deal, so we let the creator go politely." };
  }
}
