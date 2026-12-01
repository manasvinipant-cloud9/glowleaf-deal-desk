import { q } from "../../lib/db";
import { handleInbound, startBatch, tick } from "../../lib/engine";
import { buildXlsx } from "../../lib/samples";
import { validateFile } from "../../lib/validate";

export interface Creator { std?: number; max?: number; email?: string }
/** Starts a one-invite batch (standard 10000, max 14000 unless told otherwise). */
export async function start(opts: Creator & { mode?: string; n?: number; fields?: Record<string, string> } = {}) {
  const n = opts.n ?? 1;
  const creators = [], invites = [];
  for (let i = 1; i <= n; i++) {
    creators.push([`C${i}`, `Test Creator ${i}`, i === 1 && opts.email ? opts.email : `creator${i}@example.com`, "Skincare", opts.std ?? 10000, opts.max ?? 14000]);
    invites.push([`INV-00${i}`, `C${i}`, "Glow Serum Launch", "1 Reel", "2026-12-15", "manager@example.com"]);
  }
  const v = validateFile(buildXlsx(creators, invites));
  if (!v.ok) throw new Error(JSON.stringify(v.errors));
  const out = await startBatch(v, { mode: opts.mode ?? "close_fast", ...(opts.fields ?? {}) }, "t.xlsx");
  return out.batch_id;
}
export const reply = (batch: string, text: string, n = 1, extra: object = {}) =>
  handleInbound({ from: `creator${n}@example.com`, subject: `Re: [INV-00${n}] Glowleaf`, text, batch_id: batch, ...extra });
export const inviteRow = async (batch: string, n = 1) =>
  (await q("select * from invites where batch_id=$1 and invite_id=$2", [batch, `INV-00${n}`])).rows[0];
export const emails = async (batch: string, kind?: string) =>
  (await q("select * from messages where batch_id=$1 and direction='OUT' " + (kind ? "and kind=$2 " : "") + "order by created_at, id", kind ? [batch, kind] : [batch])).rows;
export { tick };
