/** Indian grouping: 1200000 -> 12,00,000 */
export function inr(n: number): string {
  const s = String(Math.round(n));
  if (s.length <= 3) return `₹${s}`;
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return `₹${rest},${last3}`;
}
export const round100 = (n: number) => Math.round(n / 100) * 100;

const UNITS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
  thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
const WORD = Object.keys(UNITS).join("|");
const AUDIENCE = /^\s*(followers?|subs|subscribers?|views?|likes?|fans)\b/i;

interface Hit { value: number; index: number }

/** Finds rupee amounts in free text. Returns hits in order of appearance. */
export function findAmounts(text: string): Hit[] {
  const t = text.toLowerCase();
  const hits: Hit[] = [];
  const push = (value: number, index: number, end: number) => {
    if (!Number.isFinite(value) || value <= 0) return;
    if (AUDIENCE.test(t.slice(end))) return; // "500k followers" is not a fee
    if (hits.some((h) => Math.abs(h.index - index) < 2)) return;
    hits.push({ value, index });
  };
  let m: RegExpExecArray | null;
  const lakh = /(\d+(?:\.\d+)?)\s*(?:lakhs?|lacs?|lks?)\b/g;
  while ((m = lakh.exec(t))) push(Number(m[1]) * 100000, m.index, m.index + m[0].length);
  const k = /(?<![\w.])(\d+(?:\.\d+)?)\s*k\b/g;
  while ((m = k.exec(t))) push(Number(m[1]) * 1000, m.index, m.index + m[0].length);
  const cur = /(?:₹|rs\.?|inr)\s*(\d[\d,]*(?:\.\d+)?)(?!\s*(?:k\b|lakh|lac))/g;
  while ((m = cur.exec(t))) push(Number(m[1].replace(/,/g, "")), m.index, m.index + m[0].length);
  const after = /(\d[\d,]*)\s*(?:rs\b|inr\b|rupees?|₹)/g;
  while ((m = after.exec(t))) push(Number(m[1].replace(/,/g, "")), m.index, m.index + m[0].length);
  const grouped = /(?<![\d,.])(\d{1,3}(?:,\d{2,3})+)(?![\d,])/g;
  while ((m = grouped.exec(t))) push(Number(m[1].replace(/,/g, "")), m.index, m.index + m[0].length);
  const plain = /(?<![\d,.\-/])(\d{4,7})(?![\d,\-/]|\s*(?:th|st|nd|rd)\b)/g;
  while ((m = plain.exec(t))) {
    const v = Number(m[1]);
    if (v >= 1900 && v <= 2100) continue; // a year
    push(v, m.index, m.index + m[0].length);
  }
  const words = new RegExp(`\\b(${WORD})(?:[\\s-]+(${WORD}))?\\s+(thousand|lakh|lac|hundred)\\b`, "g");
  while ((m = words.exec(t))) {
    const base = UNITS[m[1]] + (m[2] ? UNITS[m[2]] : 0);
    const mult = m[3] === "thousand" ? 1000 : m[3] === "hundred" ? 100 : 100000;
    const v = base * mult;
    if (m[3] === "hundred" && v < 1000) continue;
    push(v, m.index, m.index + m[0].length);
  }
  return hits.sort((a, b) => a.index - b.index);
}

/** The fee a creator is most likely asking for: the first amount that is not an audience size. */
export function extractFee(text: string): number | null {
  const h = findAmounts(text);
  return h.length ? h[0].value : null;
}

/** Every money-looking amount, including grouped and k forms, for the output guard. */
export function amountsInOutgoing(text: string): number[] {
  return findAmounts(text.replace(/₹\s*/g, "₹")).map((h) => h.value);
}
