import { q } from "./db";

export type EventType = "PROCESS_UPLOAD" | "PROCESS_REPLY" | "TICK";
export interface EventRow { id: string; type: EventType; payload: any; attempts: number }

/** `owned` events are processed inline by the caller; the worker only picks up PENDING or stale RUNNING ones. */
export async function enqueue(type: EventType, payload: unknown, owned = false): Promise<string> {
  const r = await q<{ id: string }>(
    "insert into events (type,payload,status,locked_at,attempts) values ($1,$2,$3,$4,$5) returning id",
    [type, JSON.stringify(payload), owned ? "RUNNING" : "PENDING", owned ? new Date().toISOString() : null, owned ? 1 : 0]);
  return r.rows[0].id;
}
export async function finishEvent(id: string, ok: boolean) {
  // A failed event goes back to PENDING until it has been tried 5 times.
  await q("update events set status = case when $2 then 'DONE' when attempts < 5 then 'PENDING' else 'FAILED' end where id=$1", [id, ok]);
}
/** Exactly-once claim across concurrent workers. */
export async function claimEvent(): Promise<EventRow | null> {
  const r = await q<EventRow>(
    `update events set status='RUNNING', locked_at=now(), attempts=attempts+1
     where id = (select id from events
                 where (status='PENDING' or (status='RUNNING' and locked_at < now() - interval '5 minutes')) and attempts < 5
                 order by id for update skip locked limit 1)
     returning id, type, payload, attempts`);
  return r.rows[0] ?? null;
}
