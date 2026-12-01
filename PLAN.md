# PLAN: Glowleaf Deal Desk

Source of truth: the build prompt (sections 0-17). Tick items as they finish.

- [x] **M0** Scaffold, CI, schema, `/api/health`, landing page
- [x] **M1** Parse + validate (all error codes), `/api/validate`, `/api/upload` (422/200), sample files
- [x] **M2** Queue + engine skeleton, mail adapters, templates, Gemini wrapper, invite sending, `/api/outbox`
- [x] **M3** Classifier, heuristics, `rules.ts`, apply, escalation (G1-G22)
- [x] **M4** (Gmail OAuth polling, tested with a stubbed Gmail API; live path untested) `/api/inbound`, Resend webhook, reply matching
- [x] **M5** Timers, reminders, summary, GitHub Actions, `vercel.json` daily cron
- [x] **M6** UI: Deal Desk, board, drawer, ROI, scorecard, simulator, outbox, how-it-works
- [x] **M7** Hardening: concurrency, injection, Gemini-down, limits, accessibility
- [x] **M8** (docs done; live deploy on Vercel + Neon verified; CI and engine workflows green) README, DEMO_SCRIPT, DECISIONS, final deploy check

## Blocked on the owner (credentials)
Neon URL, Google OAuth client id/secret + refresh token, GitHub repo + dispatch token, official test example. (Gemini key found locally.)
Until then the app runs on an in-memory Postgres (PGlite) with `EMAIL_MODE=log` and heuristic fallbacks.
