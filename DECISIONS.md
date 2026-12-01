# Decisions

| # | Decision | Reason |
|---|---|---|
| D1 | `xlsx` installed from the SheetJS CDN tarball (0.20.3), not npm (0.18.5) | npm copy is unmaintained and has known advisories; SheetJS publishes fixes only on its CDN |
| D2 | TypeScript pinned at 5.9.3, `@types/node` 22 | Next 16 is tested against TS 5; vitest 5 needs node types 22+ |
| D3 | With no `DATABASE_URL` the app uses PGlite (in-process Postgres) | Tests and local dev run the same SQL without credentials. Production must set `DATABASE_URL` |
| D4 | Non-xlsx upload (wrong extension, or not a zip) returns 415; a zip that cannot be read returns 422 `BAD_FILE` | Matches the brief: 415 for type, validation shape for content |
| D5 | `STRICT_CREATOR_EMAIL=true`: any creator row without an email is an error, even if never invited | Brief B12 says "creator with no email". **Open decision** |
| D6 | Summary goes as one email to every distinct manager address | Brief says "the manager gets one email"; managers can differ per invite |
| D7 | Summary lines sorted by plain string order of `invite_id` | Matches default sorting in most scripts; zero-padded IDs sort identically either way |
| D8 | Time travel is **cumulative per batch** (stored as `time_offset_seconds`) | The simulator's +50, +100, +125 buttons then behave as a clock that moves forward |
| D9 | On a tick, reminders are evaluated before the deadline sweep, so a silent creator always gets their one reminder before `NO_RESPONSE`, even after one big fast-forward | Brief B7: one reminder, then NO_RESPONSE |
| D10 | `POST /api/tick` needs `CRON_SECRET`; in production with no secret set it refuses. `/api/sim/tick` is a secret-free, demo-only time travel limited to one batch and 24 h per call | The simulator page has no login and cannot hold a secret. Turn it off with `ALLOW_TIME_TRAVEL=false` |
| D11 | Holding note to creators on escalation is **off** (`SEND_HOLDING_NOTE=false`) | Brief B5: escalated means neither agreed nor refused. **Open decision** |
| D12 | Processing is hybrid: inline for speed, GitHub Actions drains retries and runs timers | Tests need instant results; Actions gives a safety net |
| D13 | State changes commit before emails are sent; a crash in between can lose one email, never create a double or a wrong state | Holding a database lock across a network call is worse |
| D14 | ESCALATED is terminal: after it, replies are logged and ignored | The manager decides outside the system |
| D15 | Opt-out is scoped to the invite and batch (`GLOBAL_SUPPRESSION=false`) | Automated tests reuse creators across batches |
| D16 | The spec's `rule` column holds `B1` for the invite, `R1`-`R12` for replies, `R13`-`R15` for timers, `ASSERT` for the safety check | Readable decision log |
| D17 | The file-problem email goes to the uploader email (if given) and every valid manager email found in the file | Brief B12: tell the manager clearly |
| D18 | Added `keen` and `time_offset_seconds` columns beyond the brief's schema | Dashboard "keen" tag and persistent time travel |
| D19 | A reply from a creator whose invite is closed is stored and logged as `IGNORED`; the sender is never mailed | G19 |
| D20 | The Gemini model default is `gemini-flash-lite-latest`; set `GEMINI_MODEL` to pin one | Verify the exact name in AI Studio |
| D21 | Email goes out and comes in through **Gmail over Google OAuth**, not Resend. A refresh token (scope `gmail.modify`) is held server side; replies are read by polling the inbox on every tick | Owner's decision. No login screen is added to the site |
| D22 | Only unread inbox mail that has an `[INV-xxx]` tag or replies to a desk email is processed; everything else is marked seen and ignored | The mailbox may hold other mail; it must never enter the system |
| D23 | Gemini key reused from an earlier project on this machine (`GEMINI_API_KEY`, model `gemini-flash-lite-latest` (the full Flash model took 30 to 40 s per email; Lite takes about 1 s)) | Owner asked to reuse an existing key. Its quota is shared with that project |
