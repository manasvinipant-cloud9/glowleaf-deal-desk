import { beforeEach } from "vitest";
import { resetDb } from "../../lib/db";

export function setupEnv() {
  beforeEach(async () => {
    for (const k of ["DATABASE_URL", "GEMINI_API_KEY", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_REFRESH_TOKEN", "GITHUB_REPO", "GITHUB_DISPATCH_TOKEN", "CRON_SECRET"]) delete process.env[k];
    Object.assign(process.env, {
      EMAIL_MODE: "log", ALLOW_TIME_TRAVEL: "true", ALLOW_TIMING_OVERRIDE: "true", ALLOW_SIMULATED_REPLIES: "true",
      STRICT_CREATOR_EMAIL: "true", SEND_HOLDING_NOTE: "false", GLOBAL_SUPPRESSION: "false",
    });
    await resetDb();
  });
}
