import { Resend } from "resend";
import { cfg } from "@/lib/config";
import { err, json } from "@/lib/http";
import { handleInbound } from "@/lib/engine";
import { enqueue } from "@/lib/queue";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Resend inbound webhook. The event has metadata only, so the body is fetched with the received-email API. */
export async function POST(req: Request) {
  const c = cfg();
  const payload = await req.text();
  if (!c.resendWebhookSecret || !c.resendKey) return err(503, [{ code: "NOT_CONFIGURED", message: "Resend webhook is not configured." }]);
  const resend = new Resend(c.resendKey);
  let event: any;
  try {
    event = resend.webhooks.verify({ payload, headers: { id: req.headers.get("svix-id") ?? "", timestamp: req.headers.get("svix-timestamp") ?? "", signature: req.headers.get("svix-signature") ?? "" }, webhookSecret: c.resendWebhookSecret });
  } catch {
    return err(401, [{ code: "BAD_SIGNATURE", message: "Signature check failed." }]);
  }
  if (event?.type !== "email.received") return json({ ok: true, ignored: event?.type ?? "unknown" });
  const emailId: string = event.data?.email_id;
  if (!emailId) return err(422, [{ code: "INVALID_FIELD", message: "email_id missing." }]);
  try {
    const got = await resend.emails.receiving.get(emailId);
    if (got.error || !got.data) throw new Error("fetch failed");
    const m = got.data;
    const h = Object.fromEntries(Object.entries(m.headers ?? {}).map(([k, v]) => [k.toLowerCase(), String(v)]));
    const r = await handleInbound({
      from: m.from, subject: m.subject ?? "", text: m.text ?? stripHtml(m.html ?? ""), html: m.html ?? undefined,
      message_id: m.message_id ?? h["message-id"] ?? null, in_reply_to: h["in-reply-to"] ?? null, references: h["references"] ?? null,
      provider_id: emailId,
    });
    return json(r);
  } catch (e) {
    console.error("webhook processing failed", emailId, (e as Error).message);
    // Queue it for the GitHub Actions worker and tell Resend we have it, so it does not retry in a storm.
    await enqueue("PROCESS_REPLY", { __resend_email_id: emailId }).catch(() => {});
    return json({ ok: true, queued: true }, 202);
  }
}
const stripHtml = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
