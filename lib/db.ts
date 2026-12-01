import { SCHEMA_SQL } from "./schema.generated";
import { cfg } from "./config";

export interface Q {
  query<T = any>(sql: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
}
interface Backend extends Q {
  exec?: (sql: string) => Promise<unknown>;
  tx<T>(fn: (q: Q) => Promise<T>): Promise<T>;
}

const g = globalThis as unknown as { __glowDb?: Promise<Backend> };

async function makeNeon(url: string): Promise<Backend> {
  const { Pool, neonConfig } = await import("@neondatabase/serverless");
  const ws = (await import("ws")).default;
  neonConfig.webSocketConstructor = ws as any;
  const pool = new Pool({ connectionString: url, max: 5 });
  const wrap = (c: { query: (s: string, p?: unknown[]) => Promise<any> }): Q => ({
    async query(sql, params) {
      let r = await c.query(sql, params as any);
      if (Array.isArray(r)) r = r[r.length - 1]; // a multi-statement string returns one result per statement
      return { rows: r.rows ?? [], rowCount: r.rowCount ?? (r.rows ?? []).length };
    },
  });
  return {
    ...wrap(pool),
    /** Runs the idempotent schema under an advisory lock so concurrent cold starts do not race. */
    async exec(sql: string) {
      const client = await pool.connect();
      try {
        await client.query("begin");
        await client.query("select pg_advisory_xact_lock(727274)");
        await client.query(sql);
        await client.query("commit");
      } catch (e) {
        await client.query("rollback").catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    },
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query("begin");
        const out = await fn(wrap(client));
        await client.query("commit");
        return out;
      } catch (e) {
        await client.query("rollback").catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    },
  };
}

async function makePglite(): Promise<Backend> {
  const { PGlite } = await import("@electric-sql/pglite");
  const pg = new PGlite();
  const wrap = (c: { query: (s: string, p?: unknown[]) => Promise<any> }): Q => ({
    async query(sql, params) {
      const r = await c.query(sql, params as any);
      return { rows: r.rows, rowCount: r.affectedRows ?? r.rows.length };
    },
  });
  return {
    ...wrap(pg),
    exec: (s: string) => pg.exec(s),
    tx: (fn) => pg.transaction((t) => fn(wrap(t as any))),
  };
}

async function init(): Promise<Backend> {
  const url = cfg().databaseUrl;
  const b = url ? await makeNeon(url) : await makePglite();
  await ensureSchema(b);
  return b;
}

/** Idempotent: safe to call on every cold start and from `npm run migrate`. */
export async function ensureSchema(b: Q) {
  const pg = b as any;
  if (pg.exec) await pg.exec(SCHEMA_SQL);
  else await b.query(SCHEMA_SQL);
}

function backend(): Promise<Backend> {
  if (!g.__glowDb) g.__glowDb = init().catch((e) => { g.__glowDb = undefined; throw e; });
  return g.__glowDb;
}

export async function q<T = any>(sql: string, params?: unknown[]) {
  return (await backend()).query<T>(sql, params);
}
export async function withTx<T>(fn: (q: Q) => Promise<T>): Promise<T> {
  return (await backend()).tx(fn);
}
/** Test helper: wipe all data between cases. */
export async function resetDb() {
  await q("truncate batches, events, processed_webhooks, creator_history restart identity cascade");
}
export async function dbKind() {
  return cfg().databaseUrl ? "neon" : "pglite";
}
