import { timingSafeEqual } from "node:crypto";
import { cfg } from "@/lib/config";
import { err, json } from "@/lib/http";
import { tick } from "@/lib/engine";
import { isUuid } from "@/lib/views";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorised(req: Request) {
  const secret = cfg().cronSecret;
  if (!secret) return process.env.NODE_ENV !== "production"; // fail closed in production
  const given = req.headers.get("x-cron-secret") || (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(given), b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function run(req: Request, body: any) {
  if (!authorised(req)) return err(401, [{ code: "UNAUTHORISED", message: "Missing or wrong cron secret." }]);
  const ff = body?.fast_forward_seconds;
  if (ff !== undefined && (typeof ff !== "number" || !Number.isFinite(ff) || ff < 0 || ff > 31536000)) return err(422, [{ code: "INVALID_FIELD", message: "fast_forward_seconds must be a number of seconds, 0 or more." }]);
  if (ff && !cfg().allowTimeTravel) return err(403, [{ code: "DISABLED", message: "Time travel is turned off." }]);
  if (body?.batch_id !== undefined && !isUuid(body.batch_id)) return err(422, [{ code: "INVALID_FIELD", message: "batch_id must be a UUID." }]);
  try { return json(await tick({ fastForwardSeconds: ff, batchId: body?.batch_id })); }
  catch (e) { console.error("tick failed", (e as Error).message); return err(500, [{ code: "INTERNAL", message: "The timer run failed; it is safe to call again." }]); }
}

export async function POST(req: Request) {
  let body: any = {};
  try { const t = await req.text(); body = t ? JSON.parse(t) : {}; } catch { return err(400, [{ code: "BAD_JSON", message: "The body must be JSON." }]); }
  return run(req, body);
}
// Vercel Cron calls GET with `Authorization: Bearer $CRON_SECRET`.
export async function GET(req: Request) { return run(req, {}); }
