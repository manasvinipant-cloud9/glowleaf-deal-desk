import { z } from "zod";
import { cfg } from "@/lib/config";
import { err, json } from "@/lib/http";
import { handleInbound } from "@/lib/engine";
import { isUuid } from "@/lib/views";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const Body = z.object({
  from: z.string().min(3).max(320),
  subject: z.string().max(500).optional().default(""),
  text: z.string().max(20000).optional().default(""),
  html: z.string().max(40000).optional(),
  message_id: z.string().max(500).nullish(),
  in_reply_to: z.string().max(500).nullish(),
  references: z.string().max(4000).nullish(),
  batch_id: z.string().nullish(),
});

export async function POST(req: Request) {
  if (!cfg().allowSimulatedReplies) return err(403, [{ code: "DISABLED", message: "Simulated replies are turned off." }]);
  let raw: unknown;
  try { raw = await req.json(); } catch { return err(400, [{ code: "BAD_JSON", message: "The body must be JSON." }]); }
  const p = Body.safeParse(raw);
  if (!p.success) return err(422, p.error.issues.map((i) => ({ code: "INVALID_FIELD", message: `${i.path.join(".") || "body"}: ${i.message}` })));
  if (p.data.batch_id && !isUuid(p.data.batch_id)) return err(422, [{ code: "INVALID_FIELD", message: "batch_id must be a UUID." }]);
  if (!/@/.test(p.data.from)) return err(422, [{ code: "INVALID_FIELD", message: "from must be an email address." }]);
  try {
    const r = await handleInbound(p.data);
    return json(r);
  } catch {
    return json({ ok: true, queued: true, matched_invite: null, state_after: null, action: "QUEUED" }, 202);
  }
}
