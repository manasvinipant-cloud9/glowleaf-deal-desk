import { q } from "./db";
import { isTerminal } from "./rules";

export interface SummaryLine { invite_id: string; status: string; fee: number | null }

export function formatSummary(lines: SummaryLine[]): string {
  return [...lines]
    .sort((a, b) => (a.invite_id < b.invite_id ? -1 : a.invite_id > b.invite_id ? 1 : 0))
    .map((l) => `${l.invite_id} | ${l.status} | ${l.status === "CONFIRMED" && l.fee !== null ? Math.round(l.fee) : "-"}`)
    .join("\n");
}

export async function summaryLines(batchId: string): Promise<SummaryLine[]> {
  const r = await q<{ invite_id: string; state: string; final_fee: string | null }>(
    "select invite_id, state, final_fee from invites where batch_id=$1", [batchId]);
  return r.rows.filter((x) => isTerminal(x.state)).map((x) => ({ invite_id: x.invite_id, status: x.state, fee: x.final_fee === null ? null : Number(x.final_fee) }));
}
