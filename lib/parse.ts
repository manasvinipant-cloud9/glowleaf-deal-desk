import * as XLSX from "xlsx";

export type Row = { row: number; values: Record<string, unknown> };
export interface ParsedSheet { name: string; headers: string[]; rows: Row[] }
export interface ParsedWorkbook { sheets: Map<string, ParsedSheet> }

export const normHeader = (h: unknown) => String(h ?? "").trim().toLowerCase().replace(/\s+/g, "_");
export const normSheet = (n: string) => n.trim().toLowerCase();

/** Excel date serial to ISO yyyy-mm-dd. */
export function serialToIso(n: number): string {
  return new Date(Math.round((n - 25569) * 86400 * 1000)).toISOString().slice(0, 10);
}

export function isZip(buf: Uint8Array) {
  return buf.length > 3 && buf[0] === 0x50 && buf[1] === 0x4b;
}

/** Throws on unreadable workbooks; callers turn that into BAD_FILE. */
export function parseWorkbook(buf: Uint8Array): ParsedWorkbook {
  const wb = XLSX.read(buf, { type: "buffer", cellDates: false });
  const sheets = new Map<string, ParsedSheet>();
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    const grid = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: "", blankrows: true });
    if (!grid.length) { sheets.set(normSheet(name), { name, headers: [], rows: [] }); continue; }
    const headers = grid[0].map(normHeader);
    const rows: Row[] = [];
    for (let i = 1; i < grid.length; i++) {
      const cells = grid[i];
      if (cells.every((c) => String(c ?? "").trim() === "")) continue;
      const values: Record<string, unknown> = {};
      headers.forEach((h, j) => { if (h) values[h] = cells[j]; });
      rows.push({ row: i + 1, values });
    }
    sheets.set(normSheet(name), { name, headers, rows });
  }
  return { sheets };
}
