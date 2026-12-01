import { extractFee } from "./money";
import type { Classification, OutOfBrief } from "./rules";

const OUT_OF_BRIEF: [RegExp, OutOfBrief][] = [
  [/exclusiv/i, "EXCLUSIVITY"],
  [/usage rights?|re-?use|re-?post|white-?list|spark ads?|run (?:it |them |this )?(?:as )?ads?|paid ads?|ad rights?|in perpetuity|perpetual|buy-?out|use (?:it|the content|my content) (?:in|for) (?:your )?ads?/i, "USAGE_RIGHTS_ADS"],
  [/advance payment|payment (?:terms|in advance|upfront)|50% advance|upfront payment|net ?\d+ days/i, "PAYMENT_TERMS"],
  [/barter|product only|only product|free products? (?:only|instead)/i, "BARTER_OR_PRODUCT_ONLY"],
  [/\bcontract\b|\bnda\b|agreement to sign|legal/i, "LEGAL_OR_CONTRACT"],
  [/extra (?:reels?|stories|posts?|videos?)|additional (?:reels?|stories|posts?|videos?)|two more reels?/i, "EXTRA_DELIVERABLES"],
  [/extend the deadline|extend (?:the )?date|push (?:the )?deadline|different (?:date|deadline)|reschedule/i, "TIMELINE_CHANGE"],
];
const OPT_OUT = /don'?t (?:email|contact|message|write)|do not (?:email|contact|message)|stop (?:emailing|contacting|messaging|sending)|unsubscribe|remove me|take me off|no more emails|never (?:email|contact) me|please don'?t email/i;
const ACCEPT = /\b(yes|yeah|yep|sure|ok(?:ay)?|okk+|done|deal|agreed?|confirmed?|sounds? (?:great|good)|happy to|i'?m in|count me in|works for me|let'?s do it|haan|theek hai|chalega)\b/i;
const UNSURE = /not sure|unsure|maybe|let me think|will think|need to think|hmm+|dunno|don'?t know|depends|idk|thoda|kuch|not certain/i;
const DECLINE = /not interested|no,? thanks|no thank you|can'?t do|cannot do|won'?t be able|will pass|i'?ll pass|have to pass|decline|nahi|not for me|not available|unavailable/i;

export function heuristicOutOfBrief(text: string): OutOfBrief[] {
  const found = new Set<OutOfBrief>();
  for (const [re, code] of OUT_OF_BRIEF) if (re.test(text)) found.add(code);
  return [...found];
}
export const heuristicOptOut = (text: string) => OPT_OUT.test(text);

/** Deterministic classifier: the fallback when Gemini is down, and a cross-check when it is up. */
export function heuristicClassify(text: string): Classification {
  const fee = extractFee(text);
  const out = heuristicOutOfBrief(text);
  const optOut = heuristicOptOut(text);
  let stance: Classification["price_stance"] = "NO_PRICE_SIGNAL";
  let clarity: Classification["clarity"] = "UNCLEAR";
  if (fee) { stance = "PROPOSES_FEE"; clarity = "CLEAR"; }
  else if (DECLINE.test(text) && !/\b(yes|sure|done|deal)\b/i.test(text)) { stance = "DECLINES"; clarity = "CLEAR"; }
  else if (UNSURE.test(text)) { stance = "NO_PRICE_SIGNAL"; clarity = "UNCLEAR"; }
  else if (ACCEPT.test(text) && !/\?/.test(text)) { stance = "ACCEPTS_OFFER"; clarity = "CLEAR"; }
  return {
    clarity, price_stance: stance, proposed_fee_inr: fee, opt_out: optOut,
    out_of_brief: out, justification_quote: text.trim().slice(0, 200),
  };
}
