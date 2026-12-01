const num = (v: string | undefined, d: number) => {
  const n = Number(v);
  return v !== undefined && v !== "" && Number.isFinite(n) ? n : d;
};
const bool = (v: string | undefined, d: boolean) =>
  v === undefined || v === "" ? d : ["1", "true", "yes"].includes(v.toLowerCase());

/** Read lazily so tests can change process.env between cases. */
export function cfg() {
  const e = process.env;
  return {
    databaseUrl: e.DATABASE_URL || "",
    geminiKey: e.GEMINI_API_KEY || "",
    geminiModel: e.GEMINI_MODEL || "gemini-flash-lite-latest",
    googleClientId: e.GOOGLE_CLIENT_ID || "",
    googleClientSecret: e.GOOGLE_CLIENT_SECRET || "",
    googleRefreshToken: e.GOOGLE_REFRESH_TOKEN || "",
    mailFrom: e.MAIL_FROM || "Glowleaf Partnerships <partnerships@example.com>",
    emailMode: (e.EMAIL_MODE === "live" ? "live" : "log") as "live" | "log",
    liveAllowlist: (e.LIVE_SEND_ALLOWLIST || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
    cronSecret: e.CRON_SECRET || "",
    processingMode: e.PROCESSING_MODE || "hybrid",
    githubRepo: e.GITHUB_REPO || "",
    githubToken: e.GITHUB_DISPATCH_TOKEN || "",
    reminderAfter: num(e.REMINDER_AFTER_SECONDS, 2700),
    giveUpAfter: num(e.GIVE_UP_AFTER_SECONDS, 2700),
    summaryDeadline: num(e.SUMMARY_DEADLINE_SECONDS, 7200),
    maxRounds: num(e.MAX_ROUNDS, 3),
    keenSeconds: num(e.KEEN_SECONDS, 900),
    sendHoldingNote: bool(e.SEND_HOLDING_NOTE, false),
    strictCreatorEmail: bool(e.STRICT_CREATOR_EMAIL, true),
    globalSuppression: bool(e.GLOBAL_SUPPRESSION, false),
    allowSimulatedReplies: bool(e.ALLOW_SIMULATED_REPLIES, true),
    allowTimeTravel: bool(e.ALLOW_TIME_TRAVEL, true),
    allowTimingOverride: bool(e.ALLOW_TIMING_OVERRIDE, true),
  };
}
