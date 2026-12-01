import { err } from "@/lib/http";
import { q } from "@/lib/db";
import { isUuid } from "@/lib/views";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const u = new URL(req.url);
  const batch = u.searchParams.get("batch_id");
  if (batch && !isUuid(batch)) return err(422, [{ code: "INVALID_FIELD", message: "batch_id must be a UUID." }]);
  const lim = Math.min(1000, Math.max(1, Number(u.searchParams.get("limit")) || 500));
  const r = await q(
    `select id, batch_id, direction, to_email as "to", from_email as "from", subject, kind, delivery, body_text as body, created_at
     from messages where direction='OUT' ${batch ? "and batch_id=$1" : ""} order by created_at, id limit ${lim}`, batch ? [batch] : []);
  return Response.json({ ok: true, emails: r.rows });
}
