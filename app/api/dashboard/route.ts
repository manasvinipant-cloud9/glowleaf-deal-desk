import { err, json } from "@/lib/http";
import { dashboard } from "@/lib/roi";
import { q } from "@/lib/db";
import { isUuid } from "@/lib/views";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  let id = new URL(req.url).searchParams.get("batch_id");
  if (id && !isUuid(id)) return err(422, [{ code: "INVALID_FIELD", message: "batch_id must be a UUID." }]);
  if (!id) id = (await q<{ id: string }>("select id from batches order by created_at desc limit 1")).rows[0]?.id ?? null;
  if (!id) return json({ ok: true, empty: true });
  const d = await dashboard(id);
  if (!d) return err(404, [{ code: "NOT_FOUND", message: "No such batch." }]);
  return json(d);
}
