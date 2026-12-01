import { q } from "@/lib/db";
import { err } from "@/lib/http";
import { formatSummary, summaryLines } from "@/lib/summary";
import { isUuid } from "@/lib/views";
export const dynamic = "force-dynamic";
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return err(404, [{ code: "NOT_FOUND", message: "No such batch." }]);
  const b = await q<{ summary_sent_at: string | null }>("select summary_sent_at from batches where id=$1", [id]);
  if (!b.rows[0] || !b.rows[0].summary_sent_at) return err(404, [{ code: "SUMMARY_NOT_SENT", message: "The summary has not been sent yet." }]);
  const lines = await summaryLines(id);
  if (new URL(req.url).searchParams.get("format") === "json") {
    return Response.json({ ok: true, subject: "Creator outreach summary", sent_at: b.rows[0].summary_sent_at, lines: lines.map((l) => ({ invite_id: l.invite_id, status: l.status, fee: l.status === "CONFIRMED" ? l.fee : null })) });
  }
  return new Response(formatSummary(lines), { headers: { "content-type": "text/plain; charset=utf-8" } });
}
