import { geminiJson } from "./gemini";
import { guardCreatorEmail } from "./guard";
import { inr } from "./money";
import { firstName } from "./text";

export type CreatorKind = "INVITE" | "COUNTER" | "CLARIFY" | "REMINDER" | "CONFIRM" | "DECLINE" | "HOLDING";
export interface Facts {
  inviteId: string; creatorName: string; niche: string; campaign: string; deliverables: string; deadline: string;
  fee: number | null; maxFee: number;
}

const SIGN = "The Glowleaf partnerships team";
const DISCLOSURE = "As this is a paid partnership, posts will carry a clear paid-partnership label.";

export function subjectFor(kind: CreatorKind, f: Pick<Facts, "inviteId" | "campaign">) {
  return kind === "INVITE"
    ? `[${f.inviteId}] Glowleaf × ${f.campaign}: collaboration invite`
    : `[${f.inviteId}] Re: Glowleaf × ${f.campaign}`;
}

/** Hand-written fallback for every kind. Used when Gemini fails or the guard rejects AI text. */
export function template(kind: CreatorKind, f: Facts): string {
  const hi = `Hi ${firstName(f.creatorName)},`;
  const fee = f.fee !== null ? inr(f.fee) : "";
  switch (kind) {
    case "INVITE":
      return `${hi}\n\nWe love your ${f.niche || "content"} work and would like you to be part of our ${f.campaign} campaign at Glowleaf, a skincare brand from Mumbai.\n\nWhat we have in mind: ${f.deliverables}, posted by ${f.deadline}. The fee for this is ${fee}.\n\nReply YES to confirm, or tell us what works for you.\n\n${DISCLOSURE}\n\n${SIGN}`;
    case "COUNTER":
      return `${hi}\n\nThanks for coming back to us. We can do ${fee} for the same deliverables (${f.deliverables}, posted by ${f.deadline}).\n\nIf that works, just reply YES and we will lock it in.\n\n${SIGN}`;
    case "CLARIFY":
      return `${hi}\n\nThanks for your note. We want to be sure we understand you correctly. Our offer is ${fee} for ${f.deliverables}, posted by ${f.deadline}, for the ${f.campaign} campaign.\n\nCould you reply YES if that works, or tell us the fee you would like?\n\n${SIGN}`;
    case "REMINDER":
      return `${hi}\n\nA quick nudge on our ${f.campaign} invite. We would still love to work with you: ${f.deliverables}, posted by ${f.deadline}, for ${fee}.\n\nReply YES to confirm, or tell us what works for you.\n\n${SIGN}`;
    case "CONFIRM":
      return `${hi}\n\nWonderful, it is a deal. To confirm: ${fee} for ${f.deliverables}, posted by ${f.deadline}, for the ${f.campaign} campaign.\n\nOur team will follow up with next steps shortly. Thank you!\n\n${SIGN}`;
    case "DECLINE":
      return `${hi}\n\nThank you for taking the time to reply. We understand this one is not the right fit, and we will not take any more of your time on it.\n\nWe would love to work together on a future campaign.\n\n${SIGN}`;
    case "HOLDING":
      return `${hi}\n\nThanks for your note. We are checking the details with the team and will come back to you.\n\n${SIGN}`;
  }
}

const SYSTEM = `You write short, warm, professional emails from the partnerships team at Glowleaf, an Indian D2C skincare brand, to a micro-creator. 60 to 110 words. Address the creator by first name. Use only the facts and the fee provided. Do not mention budgets, maximums, approvals or internal limits. Do not promise anything not provided (no exclusivity, usage or ad rights, product shipping details, or extra payments). One clear call to action. Return only JSON { "body": "..." }.`;
const PURPOSE: Record<CreatorKind, string> = {
  INVITE: "First invite. Include why them (their niche), the campaign, deliverables, posting deadline, the fee, 'reply YES to confirm, or tell us what works for you', a paid-partnership disclosure line, and the sign-off.",
  COUNTER: "A counter-offer: say we can do the fee for the same deliverables. Never say it is a maximum.",
  CLARIFY: "Ask politely, once, for clarification, restating the full offer.",
  REMINDER: "A short friendly reminder of the invite.",
  CONFIRM: "Confirm the deal: restate fee, deliverables and deadline, and say the team will follow up with next steps.",
  DECLINE: "A gracious close with the door open for future collaborations. Mention no fee.",
  HOLDING: "A neutral note: we are checking the details with the team and will come back. Agree to nothing, refuse nothing.",
};

export interface Composed { body: string; source: "ai" | "template"; guardRule?: string }

/** Draft with Gemini, run the guard, regenerate once, then fall back to the template. */
export async function compose(kind: CreatorKind, f: Facts): Promise<Composed> {
  const subject = subjectFor(kind, f);
  const check = (body: string) => guardCreatorEmail({ subject, body, inviteId: f.inviteId, offerFee: kind === "DECLINE" || kind === "HOLDING" ? null : f.fee, maxFee: f.maxFee });
  let lastRule: string | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    const out = await geminiJson<{ body?: string }>({
      system: SYSTEM,
      prompt: `Write this email. ${PURPOSE[kind]}\nCreator first name: ${firstName(f.creatorName)}\nNiche: ${f.niche}\nCampaign: ${f.campaign}\nDeliverables: ${f.deliverables}\nPosting deadline: ${f.deadline}\n${f.fee !== null && kind !== "DECLINE" && kind !== "HOLDING" ? `Fee to state: ${inr(f.fee)}\n` : "Do not mention any fee.\n"}Sign off as: ${SIGN}`,
      schema: { type: "object", properties: { body: { type: "string" } }, required: ["body"] },
      temperature: 0.4,
    });
    if (!out?.body) break;
    const g = check(out.body);
    if (g.ok) return { body: out.body.trim(), source: "ai" };
    lastRule = g.rule;
  }
  const body = template(kind, f);
  return { body, source: "template", guardRule: lastRule };
}
