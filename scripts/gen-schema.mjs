import { readFileSync, writeFileSync } from "node:fs";
const sql = readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8");
writeFileSync(new URL("../lib/schema.generated.ts", import.meta.url),
  `// GENERATED from db/schema.sql by scripts/gen-schema.mjs. Do not edit.\nexport const SCHEMA_SQL = ${JSON.stringify(sql)};\n`);
