# API

All responses are JSON unless noted. Errors are HTTP 4xx with `{ "ok": false, "errors": [{ "code", "sheet", "row", "invite_id?", "message" }] }`. Bad input never returns 500.
`max_fee` is never returned by any endpoint.

## POST /api/upload
Multipart field `file` (.xlsx, max 2 MB) or a raw xlsx body. Optional fields (form fields or query): `mode` (`close_fast` default | `save_money`), `uploader_email`, `target_slots`, and, while `ALLOW_TIMING_OVERRIDE=true`, `reminder_after_seconds`, `give_up_after_seconds`, `deadline_seconds`.
```bash
curl -F file=@samples/good_14_creators.xlsx -F mode=save_money $URL/api/upload
```
`200` `{ "ok": true, "batch_id": "…", "deadline_at": "2026-12-01T10:15:51.293Z", "invites": [{ "invite_id": "INV-001", "state": "INVITED" }] }`
`422` all validation errors at once, nothing sent to creators. `400` no file, `413` too large, `415` not xlsx.

Validation codes: `BAD_FILE MISSING_SHEET MISSING_COLUMN EMPTY_SHEET UNKNOWN_CREATOR CREATOR_NO_EMAIL INVALID_EMAIL NO_MANAGER_EMAIL INVALID_MANAGER_EMAIL DUPLICATE_INVITE_ID DUPLICATE_CREATOR_ID INVALID_FEE MAX_BELOW_STANDARD MISSING_REQUIRED_FIELD`.

## POST /api/validate
Same input, dry run. `200` `{ "ok": true, "summary": { "creators": 14, "invites": 14 } }` or the same 422/400/413/415 shapes.

## POST /api/inbound
Simulates a creator reply (while `ALLOW_SIMULATED_REPLIES=true`).
```json
{ "from": "riya.kapoor@example.com", "subject": "Re: [INV-001] Glowleaf", "text": "Can we do 12k?", "batch_id": "…", "message_id": "…", "in_reply_to": "…" }
```
`200` `{ "ok": true, "matched_invite": "INV-001", "batch_id": "…", "state_after": "CONFIRMED", "action": "CONFIRM", "rule": "R8" }`.
`action` is one of `CONFIRM COUNTER CLARIFY DECLINE ESCALATE OPT_OUT IGNORED UNMATCHED DUPLICATE QUEUED`.
Matching: `In-Reply-To`/`References`, then `[INV-xxx]` plus sender (most recent open invite), then the sender's single open invite. Otherwise `UNMATCHED` (stored, never a crash). `batch_id` pins the batch when invite IDs are reused.

## Real replies (no endpoint)
Creator replies arrive in the Gmail inbox of the authorised account. Every tick (`POST /api/tick`, the GitHub Actions worker) reads new unread mail from the last 3 days, keeps only messages that carry an `[INV-xxx]` subject tag or reply to an email the desk sent, deduplicates by Gmail message id, processes them like `/api/inbound`, and marks them read.

## POST /api/tick
Header `x-cron-secret: $CRON_SECRET` (or `Authorization: Bearer`). Body optional: `{ "fast_forward_seconds": 3000, "batch_id": "…" }`. Fast-forward is cumulative per batch and needs `ALLOW_TIME_TRAVEL=true`.
`200` `{ "ok": true, "batches": 1, "reminders": 1, "no_response": 0, "summaries": 0 }`. `GET /api/tick` with the bearer header is what Vercel Cron calls.

## GET /api/batches, GET /api/batches/:id?include=messages,decisions
Batch list and detail (invites, optional message thread and decision log).

## GET /api/batches/:id/summary
`text/plain` summary lines once sent, `404` before that. `?format=json` for structured data.
```
INV-001 | CONFIRMED | 12000
INV-002 | DECLINED | -
```

## GET /api/outbox?batch_id=
Every email the desk sent or logged: `{ ok, emails: [{ id, batch_id, to, from, subject, kind, delivery, body, created_at }] }`. `delivery` is `SENT | SIMULATED | SKIPPED_SUPPRESSED | FAILED`.

## GET /api/dashboard?batch_id=
Everything the Deal Desk page shows (latest batch if omitted). `POST /api/sim/tick` is the simulator's secret-free time travel (demo only).

## GET /api/template, GET /api/health
The input template; `{ "ok": true }`.
