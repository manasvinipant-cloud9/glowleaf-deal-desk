import { err, json, readUpload } from "@/lib/http";
import { validateFile } from "@/lib/validate";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const input = await readUpload(req);
  if (input instanceof Response) return input;
  const r = validateFile(input.file);
  if (!r.ok) return err(422, r.errors);
  return json({ ok: true, summary: { creators: r.creators.length, invites: r.invites.length } });
}
