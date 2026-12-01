import { cfg } from "./config";
import { isZip, parseWorkbook, serialToIso, type ParsedSheet } from "./parse";

export interface ValidationError { code: string; sheet: string; row: number; invite_id?: string; message: string }
export interface CreatorRow {
  creator_id: string; name: string; email: string; niche: string; standard_fee: number; max_fee: number;
}
export interface InviteRow {
  invite_id: string; creator_id: string; campaign: string; deliverables: string; post_deadline: string; manager_email: string;
}
export interface ValidationResult {
  ok: boolean;
  errors: ValidationError[];
  creators: CreatorRow[];
  invites: (InviteRow & { creator: CreatorRow })[];
}

const CREATOR_COLS = ["creator_id", "name", "email", "niche", "standard_fee", "max_fee"];
const INVITE_COLS = ["invite_id", "creator_id", "campaign", "deliverables", "post_deadline", "manager_email"];
const EMAIL_RE = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/;

const str = (v: unknown) => (v === null || v === undefined ? "" : String(v).trim());

export function parseFee(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) && v > 0 ? v : null;
  const s = str(v).replace(/[₹,\s]|rs\.?|inr/gi, "");
  if (!s || !/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return n > 0 ? n : null;
}

export function validateFile(buf: Uint8Array): ValidationResult {
  const errors: ValidationError[] = [];
  const fail = (e: ValidationError) => { errors.push(e); };
  const empty = (): ValidationResult => ({ ok: false, errors, creators: [], invites: [] });

  if (!buf.length || !isZip(buf)) {
    fail({ code: "BAD_FILE", sheet: "", row: 0, message: "The file could not be read as an Excel (.xlsx) workbook." });
    return empty();
  }
  let wb;
  try { wb = parseWorkbook(buf); } catch {
    fail({ code: "BAD_FILE", sheet: "", row: 0, message: "The file could not be read as an Excel (.xlsx) workbook." });
    return empty();
  }

  const cs = wb.sheets.get("creators");
  const is = wb.sheets.get("invitations");
  if (!cs) fail({ code: "MISSING_SHEET", sheet: "Creators", row: 0, message: 'The sheet "Creators" is missing.' });
  if (!is) fail({ code: "MISSING_SHEET", sheet: "Invitations", row: 0, message: 'The sheet "Invitations" is missing.' });
  if (!cs || !is) return empty();

  const sheetOk = (s: ParsedSheet, label: string, cols: string[]) => {
    let ok = true;
    for (const c of cols) {
      if (!s.headers.includes(c)) {
        fail({ code: "MISSING_COLUMN", sheet: label, row: 1, message: `The sheet "${label}" has no "${c}" column.` });
        ok = false;
      }
    }
    if (ok && s.rows.length === 0) {
      fail({ code: "EMPTY_SHEET", sheet: label, row: 0, message: `The sheet "${label}" has no data rows.` });
      ok = false;
    }
    return ok;
  };
  const cOk = sheetOk(cs, "Creators", CREATOR_COLS);
  const iOk = sheetOk(is, "Invitations", INVITE_COLS);
  if (!cOk || !iOk) return empty();

  const strict = cfg().strictCreatorEmail;
  const creators = new Map<string, CreatorRow>();
  const noEmail = new Set<string>(); // creators without a usable email (for non-strict mode)
  const seenCreator = new Set<string>();

  for (const { row, values: v } of cs.rows) {
    const id = str(v.creator_id);
    if (!id) { fail({ code: "MISSING_REQUIRED_FIELD", sheet: "Creators", row, message: `Row ${row}: creator_id is empty.` }); continue; }
    if (seenCreator.has(id)) fail({ code: "DUPLICATE_CREATOR_ID", sheet: "Creators", row, message: `Row ${row}: creator_id ${id} appears more than once.` });
    seenCreator.add(id);
    const name = str(v.name);
    if (!name) fail({ code: "MISSING_REQUIRED_FIELD", sheet: "Creators", row, message: `Row ${row}: name is empty for ${id}.` });
    const email = str(v.email).toLowerCase();
    let emailBad = false;
    if (!email) {
      emailBad = true;
      if (strict) fail({ code: "CREATOR_NO_EMAIL", sheet: "Creators", row, message: `Row ${row}: creator ${id} has no email address.` });
    } else if (!EMAIL_RE.test(email)) {
      emailBad = true;
      fail({ code: "INVALID_EMAIL", sheet: "Creators", row, message: `Row ${row}: "${email}" is not a valid email address.` });
    }
    if (emailBad) noEmail.add(id);
    const std = parseFee(v.standard_fee);
    const max = parseFee(v.max_fee);
    if (std === null) fail({ code: "INVALID_FEE", sheet: "Creators", row, message: `Row ${row}: standard_fee for ${id} must be a number above 0.` });
    if (max === null) fail({ code: "INVALID_FEE", sheet: "Creators", row, message: `Row ${row}: max_fee for ${id} must be a number above 0.` });
    if (std !== null && max !== null && max < std) fail({ code: "MAX_BELOW_STANDARD", sheet: "Creators", row, message: `Row ${row}: max_fee (${max}) is below standard_fee (${std}) for ${id}.` });
    if (!creators.has(id) && std !== null && max !== null) {
      creators.set(id, { creator_id: id, name, email, niche: str(v.niche), standard_fee: std, max_fee: max });
    }
  }

  const invites: ValidationResult["invites"] = [];
  const seenInvite = new Set<string>();
  for (const { row, values: v } of is.rows) {
    const iid = str(v.invite_id);
    if (!iid) { fail({ code: "MISSING_REQUIRED_FIELD", sheet: "Invitations", row, message: `Row ${row}: invite_id is empty.` }); continue; }
    const at = (code: string, message: string) => fail({ code, sheet: "Invitations", row, invite_id: iid, message });
    if (seenInvite.has(iid)) at("DUPLICATE_INVITE_ID", `Row ${row}: invite_id ${iid} appears more than once.`);
    seenInvite.add(iid);
    const cid = str(v.creator_id);
    const creator = creators.get(cid);
    if (!cid) at("MISSING_REQUIRED_FIELD", `Row ${row}: creator_id is empty for ${iid}.`);
    else if (!seenCreator.has(cid)) at("UNKNOWN_CREATOR", `Row ${row}: ${iid} is for creator ${cid}, who is not on the Creators sheet.`);
    else if (!strict && noEmail.has(cid)) at("CREATOR_NO_EMAIL", `Row ${row}: ${iid} is for creator ${cid}, who has no usable email address.`);
    const mgr = str(v.manager_email).toLowerCase();
    if (!mgr) at("NO_MANAGER_EMAIL", `Row ${row}: ${iid} has no manager_email.`);
    else if (!EMAIL_RE.test(mgr)) at("INVALID_MANAGER_EMAIL", `Row ${row}: "${mgr}" is not a valid manager email.`);
    const campaign = str(v.campaign);
    const deliverables = str(v.deliverables);
    let deadline = v.post_deadline;
    if (typeof deadline === "number" && deadline > 20000 && deadline < 100000) deadline = serialToIso(deadline);
    const post_deadline = str(deadline);
    for (const [k, val] of [["campaign", campaign], ["deliverables", deliverables], ["post_deadline", post_deadline]] as const) {
      if (!val) at("MISSING_REQUIRED_FIELD", `Row ${row}: ${k} is empty for ${iid}.`);
    }
    if (creator && mgr && EMAIL_RE.test(mgr) && campaign && deliverables && post_deadline) {
      invites.push({ invite_id: iid, creator_id: cid, campaign, deliverables, post_deadline, manager_email: mgr, creator });
    }
  }

  return { ok: errors.length === 0, errors, creators: [...creators.values()], invites: errors.length ? [] : invites };
}

/** Best effort: manager emails found in a file, even a broken one, so the problem report can reach them. */
export function extractManagerEmails(buf: Uint8Array): string[] {
  try {
    if (!isZip(buf)) return [];
    const is = parseWorkbook(buf).sheets.get("invitations");
    if (!is) return [];
    const set = new Set<string>();
    for (const r of is.rows) {
      const m = str(r.values.manager_email).toLowerCase();
      if (EMAIL_RE.test(m)) set.add(m);
    }
    return [...set];
  } catch { return []; }
}
export const isEmail = (s: string) => EMAIL_RE.test(s.trim());
