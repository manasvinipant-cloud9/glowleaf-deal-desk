# PLAN: Glowleaf Deal Desk

Source of truth: the build prompt (sections 0-17). Tick items as they finish.

- [ ] **M0** Scaffold, CI, schema, `/api/health`, landing page
- [ ] **M1** Parse + validate (all error codes), `/api/validate`, `/api/upload` (422/200), sample files
- [ ] **M2** Queue + engine skeleton, mail adapters, templates, Gemini wrapper, invite sending, `/api/outbox`
- [ ] **M3** Classifier, heuristics, `rules.ts`, apply, escalation (G1-G22)
- [ ] **M4** `/api/inbound`, Resend webhook, reply matching
- [ ] **M5** Timers, reminders, summary, GitHub Actions, `vercel.json` daily cron
- [ ] **M6** UI: Deal Desk, board, drawer, ROI, scorecard, simulator, outbox, how-it-works
- [ ] **M7** Hardening: concurrency, injection, Gemini-down, limits, accessibility
- [ ] **M8** README, DEMO_SCRIPT, DECISIONS, final deploy check

## Blocked on the owner (credentials)
Gemini key + model, Neon URL, Resend key/domain/inbound address, GitHub repo + dispatch token, official test example.
Until then the app runs on an in-memory Postgres (PGlite) with `EMAIL_MODE=log` and heuristic fallbacks.
