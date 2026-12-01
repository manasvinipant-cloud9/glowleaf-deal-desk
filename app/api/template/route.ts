import { readFile } from "node:fs/promises";
import path from "node:path";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const buf = await readFile(path.join(process.cwd(), "public", "Glowleaf_Input_Template.xlsx"));
    return new Response(new Uint8Array(buf), {
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": 'attachment; filename="Glowleaf_Input_Template.xlsx"',
      },
    });
  } catch {
    return Response.json({ ok: false, errors: [{ code: "NOT_FOUND", message: "Template not available." }] }, { status: 404 });
  }
}
