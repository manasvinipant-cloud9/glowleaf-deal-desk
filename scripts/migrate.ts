import { q } from "../lib/db";
import { cfg } from "../lib/config";
async function main() {
  if (!cfg().databaseUrl) { console.error("DATABASE_URL is not set"); process.exit(1); }
  await q("select 1"); // connecting runs the idempotent schema
  console.log("schema is up to date");
  process.exit(0);
}
main().catch((e) => { console.error("migrate failed:", e.message); process.exit(1); });
