// Reads the workbook in the browser, before anything is sent, to tell the manager exactly who would be emailed.
const RESERVED = /(@|\.)(example\.(com|org|net)|example|test|invalid|localhost)$/i;
export const isTestAddress = (email: string) => RESERVED.test(email.trim().toLowerCase());

export interface WorkbookPreview { creators: number; invitations: number; invitedEmails: string[]; real: number; test: number }

export async function previewWorkbook(file: File): Promise<WorkbookPreview | null> {
  try {
    const { parseWorkbook } = await import("@/lib/parse");
    const wb = parseWorkbook(new Uint8Array(await file.arrayBuffer()));
    const cs = wb.sheets.get("creators"), is = wb.sheets.get("invitations");
    if (!cs || !is) return { creators: cs?.rows.length ?? 0, invitations: is?.rows.length ?? 0, invitedEmails: [], real: 0, test: 0 };
    const email = new Map(cs.rows.map((r) => [String(r.values.creator_id ?? "").trim(), String(r.values.email ?? "").trim().toLowerCase()]));
    const invited = [...new Set(is.rows.map((r) => email.get(String(r.values.creator_id ?? "").trim()) ?? "").filter(Boolean))];
    const test = invited.filter(isTestAddress).length;
    return { creators: cs.rows.length, invitations: is.rows.length, invitedEmails: invited, real: invited.length - test, test };
  } catch { return null; }
}
