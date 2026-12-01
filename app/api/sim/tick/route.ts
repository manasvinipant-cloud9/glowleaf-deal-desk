import { cfg } from "@/lib/config";
import { err, json } from "@/lib/http";
import { tick } from "@/lib/engine";
import { isUuid } from "@/lib/views";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Demo-only time travel for the simulator page. Off unless ALLOW_TIME_TRAVEL and ALLOW_SIMULATED_REPLIES are on. */
export async function POST(req: Request) {
  const c = cfg();
  if (!c.allowTimeTravel || !c.allowSimulatedReplies) return err(403, [{ code: "DISABLED", message: "The simulator is turned off." }]);
  let body: any = {};
  try { body = await req.json(); } catch { return err(400, [{ code: "BAD_JSON", message: "The body must be JSON." }]); }
  const ff = Number(body?.fast_forward_seconds);
  if (!Number.isFinite(ff) || ff <= 0 || ff > 86400) return err(422, [{ code: "INVALID_FIELD", message: "fast_forward_seconds must be between 1 and 86400." }]);
  if (!isUuid(body?.batch_id)) return err(422, [{ code: "INVALID_FIELD", message: "batch_id must be a UUID." }]);
  return json(await tick({ fastForwardSeconds: ff, batchId: body.batch_id }));
}
