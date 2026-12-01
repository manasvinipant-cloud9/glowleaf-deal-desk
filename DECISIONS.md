# Decisions

| # | Decision | Reason |
|---|---|---|
| D1 | `xlsx` installed from the SheetJS CDN tarball (0.20.3), not npm (0.18.5) | npm copy is unmaintained and has known advisories; SheetJS publishes fixes only on its CDN |
| D2 | TypeScript pinned at 5.9.3, `@types/node` 22 | Next 16 is tested against TS 5; vitest 5 needs node types 22+ |
| D3 | With no `DATABASE_URL` the app uses PGlite (in-process Postgres) | Tests and local dev run the same SQL without credentials. Production must set `DATABASE_URL` |
| D4 | Non-xlsx upload (wrong extension, or not a zip) returns 415; a zip that cannot be read returns 422 `BAD_FILE` | Matches the brief: 415 for type, validation shape for content |
| D5 | `STRICT_CREATOR_EMAIL=true`: any creator row without an email is an error, even if never invited | Brief B12 says "creator with no email". **Open decision** |
| D6 | Summary goes as one email to every distinct manager address | Brief says "the manager gets one email"; managers can differ per invite |
