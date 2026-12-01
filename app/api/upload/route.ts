import { err, json, readUpload } from "@/lib/http";
import { validateFile } from "@/lib/validate";
import { startBatch } from "@/lib/engine";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  const input = await readUpload(req);
  if (input instanceof Response) return input;
  const r = validateFile(input.file);
  if (!r.ok) {
    await notifyFileProblem(input.fields.uploader_email, r.errors).catch(() => {});
    return err(422, r.errors);
  }
  try {
    const out = await startBatch(r, input.fields, input.filename);
    return json({ ok: true, ...out });
  } catch (e) {
    console.error("upload failed", (e as Error).message);
    return err(500, [{ code: "INTERNAL", message: "Something went wrong starting the batch. Nothing was lost; try again." }]);
  }
}

async function notifyFileProblem(uploaderEmail: string | undefined, errors: import("@/lib/validate").ValidationError[]) {
  const { sendFileProblem } = await import("@/lib/engine");
  await sendFileProblem(uploaderEmail, errors);
}
