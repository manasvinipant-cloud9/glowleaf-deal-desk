import { q } from "@/lib/db";
import { BATCH_COLS } from "@/lib/views";
export const dynamic = "force-dynamic";
export async function GET() {
  const r = await q(`select ${BATCH_COLS},
    (select count(*)::int from invites i where i.batch_id=b.id) as invite_count,
    (select count(*)::int from invites i where i.batch_id=b.id and i.state in ('CONFIRMED','DECLINED','NO_RESPONSE','ESCALATED')) as closed_count
    from batches b order by created_at desc limit 50`);
  return Response.json({ ok: true, batches: r.rows });
}
