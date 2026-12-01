export const inr = (n: number | null | undefined) => {
  if (n === null || n === undefined) return "-";
  const s = String(Math.round(n));
  if (s.length <= 3) return `₹${s}`;
  return `₹${s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${s.slice(-3)}`;
};
export function ago(fromIso: string | null | undefined, nowIso: string): string {
  if (!fromIso) return "-";
  const s = Math.max(0, Math.round((new Date(nowIso).getTime() - new Date(fromIso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  return `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min ago`;
}
export function dur(s: number | null | undefined): string {
  if (s === null || s === undefined) return "-";
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.round(s / 60)} min`;
  return `${(s / 3600).toFixed(1)} h`;
}
export const TERMINAL = ["CONFIRMED", "DECLINED", "NO_RESPONSE", "ESCALATED"];
export const REASONS: Record<string, string> = {
  CREATOR_DECLINED: "Creator said no", ABOVE_MAX: "Asked above the approved fee", UNCLEAR_TWICE: "Unclear twice",
  ROUND_LIMIT: "Round limit reached", OPTED_OUT: "Asked not to be emailed",
};
export const TOPICS: Record<string, string> = {
  EXCLUSIVITY: "Exclusivity", USAGE_RIGHTS_ADS: "Reuse in ads", EXTRA_DELIVERABLES: "Extra deliverables", TIMELINE_CHANGE: "Timeline change",
  PAYMENT_TERMS: "Payment terms", BARTER_OR_PRODUCT_ONLY: "Barter or product only", LEGAL_OR_CONTRACT: "Contract or legal", OTHER_NOT_IN_BRIEF: "Other request",
  FEE_ABOVE_MAX_ASSERTION: "Safety check",
};
export async function getJson<T = any>(url: string, init?: RequestInit): Promise<{ status: number; body: T }> {
  const r = await fetch(url, init);
  let body: any = null;
  try { body = await r.json(); } catch { /* not json */ }
  return { status: r.status, body };
}

export const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;
