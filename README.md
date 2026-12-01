# Glowleaf Deal Desk

**Upload once. Hear back once.**

A brand manager uploads one Excel file of creators and invitations. The desk emails every creator, negotiates inside each creator's approved fee, escalates anything outside the brief, and sends the manager **one** summary within two hours.

## The 3 P's
- **Person:** the Glowleaf brand manager. About four campaigns a month, 12 to 15 micro-creators each, every email written by hand.
- **Problem:** locking a campaign takes about nine days, so launch windows are missed. About one deal in four closes above the approved rate, and she cannot see who is still being chased.
- **Promise:** one upload, one summary email within two hours, every creator confirmed or clearly accounted for. Nothing above a creator's approved maximum ever closes.

## How it is built
Six stages, one row per actor (the full grid is on the `/how-it-works` page):

| Stage | What happens | Where |
|---|---|---|
| Trigger | Manager uploads; a timer ticks; a creator replies | `app/api/*` |
| Input | Read the sheets or the reply, match by `[INV-ID]` | `lib/parse.ts`, `lib/validate.ts`, `lib/engine.ts` |
| Context | Standard fee, thread, rounds, history from Postgres. **Max fee is read by the rules only, never sent to the AI** | `db/schema.sql` |
| Processing | File checks, opt-out, closed invites, fee cap, 3-round limit, mode, output guard. Plain code | `lib/rules.ts`, `lib/guard.ts` |
| AI | Gemini drafts, classifies replies to JSON, writes wording. Never decides money or status | `lib/classify.ts`, `lib/compose.ts` |
| Output | Gmail API (OAuth) sends; dashboard shows it; a human reads ESCALATION emails | `lib/mail.ts`, `app/` |

The engine (`lib/engine.ts`) is one TypeScript module called two ways with the same code: **inline** by the Vercel API routes (instant results), and by a **GitHub Actions** worker (`scripts/run-engine.ts`) that drains the queue and runs timers. A queue table with `FOR UPDATE SKIP LOCKED` makes each event run once; compare-and-set updates stop double reminders and double summaries.

If Gemini is down or returns bad JSON the app falls back to deterministic heuristics and hand-written templates. If Gmail is unavailable the email is stored as `FAILED` and nothing crashes.

## Run it locally
```bash
npm ci
npm run dev              # http://localhost:3000, in-memory Postgres (PGlite), emails only logged
npm run samples          # writes sample xlsx files (good and one per error code) to ./samples
npm run typecheck && npm test
```
With no `DATABASE_URL` the app uses an in-memory Postgres, so nothing needs setting up. Emails go to the Outbox page only (`EMAIL_MODE=log`), and addresses on `example.com`, `.test` and similar are never sent to, even in live mode.

## Environment variables
See `.env.example`. Real values live only in Vercel and GitHub secrets. The repo is public: never commit them.
Key ones: `DATABASE_URL`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `MAIL_FROM`, `EMAIL_MODE`, `CRON_SECRET`, `GITHUB_REPO`, `GITHUB_DISPATCH_TOKEN`.

## Deploy
1. **GitHub:** push this repo as a public repo (`glowleaf-deal-desk`). Merge the work into `main`.
2. **Neon:** create a project, copy the **pooled** connection string. Run `DATABASE_URL=… npm run migrate` (idempotent).
3. **Vercel:** import the repo. Set every production env var from `.env.example` (`EMAIL_MODE=live` only once Gmail OAuth is set up). Deploys happen on every push.
4. **Gmail (Google OAuth):** in Google Cloud Console enable the Gmail API, configure the OAuth consent screen, and create an OAuth client of type **Desktop app**. Then run `GOOGLE_CLIENT_ID=… GOOGLE_CLIENT_SECRET=… npm run google-auth`, sign in as the Gmail account that will send and receive, and copy the printed `GOOGLE_REFRESH_TOKEN` (scope `gmail.modify`). Set the three `GOOGLE_*` values and `MAIL_FROM="Glowleaf Partnerships <that-account@gmail.com>"`. While the consent screen is in *Testing* mode, add that account as a test user (refresh tokens expire after 7 days in Testing, so publish the app to *In production* for the assessment).
5. **GitHub Actions:** add repo secrets `DATABASE_URL`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `MAIL_FROM`, `EMAIL_MODE`. For the hybrid dispatch, also set `GITHUB_REPO` and `GITHUB_DISPATCH_TOKEN` (fine-grained, `repository_dispatch` on this repo only) in Vercel.
6. **External pinger** (e.g. cron-job.org): `POST https://<your-app>/api/tick` every minute with header `x-cron-secret: <CRON_SECRET>`. This is the reliable timer, and every tick also reads new creator replies from the Gmail inbox: GitHub schedules are best effort and free Vercel Cron runs at most once a day (`vercel.json` has a daily backup).
7. Open the live URL in a private window: no login, `/api/health` returns `{"ok":true}`.

## API
See [docs/API.md](docs/API.md). Every response is machine readable; errors are 4xx with `{ ok:false, errors:[…] }`.

## Tests
`npm test` runs unit tests (rules, validation, money parsing), the 30 scenarios from the brief (G1 to G30), HTTP contract tests, concurrency and idempotency tests, injection and Gemini-down tests. `tests/contract.test.ts` replays the official example once it is added.

## How a brand manager thinks (the playbook)
- **Make a yes easy:** the invite states fee, deliverables and deadline, and asks for one word.
- **Be fast and clear:** replies are answered in seconds; timers remind once and then let go.
- **Protect the budget:** the code, not the AI, owns every number. A fee above a creator's maximum is never offered, stored, confirmed or even composed (asserted in code and tests).
- **Know the walk-away point:** one counter at the approved fee, then a polite no. Three exchanges at most.
- **Mode switch:** *Close fast* (default) agrees anything within the maximum. *Save money* makes one in-between counter, only to creators who reply quickly.
- **A clear yes is final.** Never reopen a price after a creator accepts.
- **Remember people:** decline reasons, reply speed, fee drift and a "repeat creator" tag feed the next campaign.

## Documents
[PLAN.md](PLAN.md) · [DECISIONS.md](DECISIONS.md) · [DESIGN.md](DESIGN.md) · [docs/API.md](docs/API.md) · [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md)
