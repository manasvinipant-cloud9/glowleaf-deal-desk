import { err, json } from "@/lib/http";
import { batchDetail, isUuid } from "@/lib/views";
export const dynamic = "force-dynamic";
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return err(404, [{ code: "NOT_FOUND", message: "No such batch." }]);
  const include = (new URL(req.url).searchParams.get("include") || "").split(",").map((s) => s.trim());
  const d = await batchDetail(id, include);
  if (!d) return err(404, [{ code: "NOT_FOUND", message: "No such batch." }]);
  return json(d);
}
