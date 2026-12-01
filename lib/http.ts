import { NextResponse } from "next/server";
import { isZip } from "./parse";

export const MAX_FILE_BYTES = 2 * 1024 * 1024;

export function err(status: number, errors: { code: string; message: string; sheet?: string; row?: number }[]) {
  return NextResponse.json({ ok: false, errors: errors.map((e) => ({ sheet: "", row: 0, ...e })) }, { status });
}
export const json = (body: unknown, status = 200) => NextResponse.json(body, { status });

export interface UploadInput { file: Uint8Array; filename: string; fields: Record<string, string> }

/** Reads multipart field `file` or a raw xlsx body. Returns a Response on any input problem (never throws). */
export async function readUpload(req: Request): Promise<UploadInput | Response> {
  try {
    const len = Number(req.headers.get("content-length") || 0);
    if (len > MAX_FILE_BYTES + 64 * 1024) return err(413, [{ code: "FILE_TOO_LARGE", message: "The file is larger than 2 MB." }]);
    const ct = (req.headers.get("content-type") || "").toLowerCase();
    let file: Uint8Array | null = null;
    let filename = "upload.xlsx";
    const fields: Record<string, string> = {};
    const url = new URL(req.url);
    url.searchParams.forEach((v, k) => { fields[k] = v; });
    if (ct.includes("multipart/form-data")) {
      const fd = await req.formData();
      for (const [k, v] of fd.entries()) {
        if (typeof v === "string") fields[k] = v;
        else if (k === "file") { file = new Uint8Array(await v.arrayBuffer()); filename = v.name || filename; }
      }
      if (!file) return err(400, [{ code: "NO_FILE", message: 'No file was sent. Send an .xlsx in the multipart field "file".' }]);
    } else {
      const buf = new Uint8Array(await req.arrayBuffer());
      if (!buf.length) return err(400, [{ code: "NO_FILE", message: "No file was sent." }]);
      file = buf;
    }
    if (file.length > MAX_FILE_BYTES) return err(413, [{ code: "FILE_TOO_LARGE", message: "The file is larger than 2 MB." }]);
    const lower = filename.toLowerCase();
    const badExt = /\.(csv|txt|pdf|json|xls|docx?|png|jpe?g|zip)$/.test(lower) && !lower.endsWith(".xlsx");
    if (!isZip(file) || badExt) {
      return err(415, [{ code: "BAD_FILE", message: "Only Excel .xlsx files are accepted." }]);
    }
    return { file, filename, fields };
  } catch {
    return err(400, [{ code: "BAD_REQUEST", message: "The request could not be read." }]);
  }
}
