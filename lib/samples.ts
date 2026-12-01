import * as XLSX from "xlsx";

type Cell = string | number | null;
export const CREATOR_HEADERS = ["creator_id", "name", "email", "niche", "standard_fee", "max_fee"];
export const INVITE_HEADERS = ["invite_id", "creator_id", "campaign", "deliverables", "post_deadline", "manager_email"];

const NAMES: [string, string, string][] = [
  ["Riya Kapoor", "Skincare", "riya.kapoor"], ["Aarav Mehta", "Men's grooming", "aarav.mehta"],
  ["Ishita Nair", "Clean beauty", "ishita.nair"], ["Kabir Shah", "Wellness", "kabir.shah"],
  ["Meher Gill", "Skincare", "meher.gill"], ["Tanvi Joshi", "Lifestyle", "tanvi.joshi"],
  ["Rohan Desai", "Fitness", "rohan.desai"], ["Sana Qureshi", "Makeup", "sana.qureshi"],
  ["Ananya Iyer", "Skincare", "ananya.iyer"], ["Vihaan Rao", "Student life", "vihaan.rao"],
  ["Diya Bhatia", "Clean beauty", "diya.bhatia"], ["Neel Banerjee", "Wellness", "neel.banerjee"],
  ["Pooja Menon", "Skincare", "pooja.menon"], ["Arjun Sethi", "Men's grooming", "arjun.sethi"],
];

export function goodRows(n = 14) {
  const creators: Cell[][] = [];
  const invites: Cell[][] = [];
  for (let i = 0; i < n; i++) {
    const [name, niche, mail] = NAMES[i % NAMES.length];
    const id = `C${String(i + 1).padStart(3, "0")}`;
    const std = 6000 + (i % 5) * 1500 + (i > 9 ? 1500 : 0);
    creators.push([id, name, `${mail}@example.com`, niche, std, Math.round(std * 1.4 / 500) * 500]);
    invites.push([`INV-${String(i + 1).padStart(3, "0")}`, id, "Glow Serum Launch", "1 Reel and 2 Stories", "2026-12-15", "manager@example.com"]);
  }
  return { creators, invites };
}

export function buildXlsx(creators: Cell[][] | null, invites: Cell[][] | null, opts: {
  creatorHeaders?: string[]; inviteHeaders?: string[]; creatorSheet?: string; inviteSheet?: string;
} = {}): Buffer {
  const wb = XLSX.utils.book_new();
  if (creators) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([opts.creatorHeaders ?? CREATOR_HEADERS, ...creators]), opts.creatorSheet ?? "Creators");
  if (invites) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([opts.inviteHeaders ?? INVITE_HEADERS, ...invites]), opts.inviteSheet ?? "Invitations");
  if (!creators && !invites) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["x"]]), "Other");
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

/** One broken file per validation code, built from a good base. */
export function badFiles(): Record<string, { file: Buffer | Uint8Array; expect: string[] }> {
  const base = () => { const g = goodRows(3); return { c: g.creators.map((r) => [...r]), i: g.invites.map((r) => [...r]) }; };
  const out: Record<string, { file: Buffer | Uint8Array; expect: string[] }> = {};
  out.BAD_FILE = { file: Buffer.concat([Buffer.from("PK\u0003\u0004"), Buffer.from("this is not a real workbook")]), expect: ["BAD_FILE"] };
  { const b = base(); out.MISSING_SHEET = { file: buildXlsx(b.c, b.i, { inviteSheet: "Sheet2" }), expect: ["MISSING_SHEET"] }; }
  { const b = base(); out.MISSING_COLUMN = { file: buildXlsx(b.c, b.i, { inviteHeaders: INVITE_HEADERS.filter((h) => h !== "manager_email") }), expect: ["MISSING_COLUMN"] }; }
  { const b = base(); out.EMPTY_SHEET = { file: buildXlsx(b.c, [], {}), expect: ["EMPTY_SHEET"] }; }
  { const b = base(); b.i.push(["INV-099", "C999", "Glow Serum Launch", "1 Reel", "2026-12-15", "manager@example.com"]); out.UNKNOWN_CREATOR = { file: buildXlsx(b.c, b.i), expect: ["UNKNOWN_CREATOR"] }; }
  { const b = base(); b.c[1][2] = ""; out.CREATOR_NO_EMAIL = { file: buildXlsx(b.c, b.i), expect: ["CREATOR_NO_EMAIL"] }; }
  { const b = base(); b.c[1][2] = "not-an-email"; out.INVALID_EMAIL = { file: buildXlsx(b.c, b.i), expect: ["INVALID_EMAIL"] }; }
  { const b = base(); b.i[1][5] = ""; out.NO_MANAGER_EMAIL = { file: buildXlsx(b.c, b.i), expect: ["NO_MANAGER_EMAIL"] }; }
  { const b = base(); b.i[1][5] = "manager-at-glowleaf"; out.INVALID_MANAGER_EMAIL = { file: buildXlsx(b.c, b.i), expect: ["INVALID_MANAGER_EMAIL"] }; }
  { const b = base(); b.i[2][0] = "INV-001"; out.DUPLICATE_INVITE_ID = { file: buildXlsx(b.c, b.i), expect: ["DUPLICATE_INVITE_ID"] }; }
  { const b = base(); b.c[2][0] = "C001"; out.DUPLICATE_CREATOR_ID = { file: buildXlsx(b.c, b.i), expect: ["DUPLICATE_CREATOR_ID"] }; }
  { const b = base(); b.c[0][4] = "ten thousand"; out.INVALID_FEE = { file: buildXlsx(b.c, b.i), expect: ["INVALID_FEE"] }; }
  { const b = base(); b.c[0][5] = 1000; out.MAX_BELOW_STANDARD = { file: buildXlsx(b.c, b.i), expect: ["MAX_BELOW_STANDARD"] }; }
  { const b = base(); b.i[0][2] = ""; out.MISSING_REQUIRED_FIELD = { file: buildXlsx(b.c, b.i), expect: ["MISSING_REQUIRED_FIELD"] }; }
  return out;
}
