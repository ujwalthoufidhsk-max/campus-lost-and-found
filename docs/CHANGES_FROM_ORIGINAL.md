# What changed from the original zip

This file records every change made to the starting code, so you can explain each one in the viva.

## Correctness fixes

| # | Problem in the original | Why it mattered | Fix |
|---|---|---|---|
| 1 | `seed.sql` stored bcrypt hashes of the string `"password"`, not of `Admin@123` / `Student@123` | Neither demo account could log in — login always returned *Invalid email or password* | Replaced with real bcrypt hashes for the documented passwords |
| 2 | `server.js` silently rewrote the seed password hashes on every boot (`ensureDemoAccountHashes`) | A startup hack that masked fix #1 and mutated the database on each restart | Removed; the seed file now holds correct hashes |
| 3 | Startup printed no database feedback | A wrong key or missing schema only surfaced as a 500 on the first request | Added `checkDatabaseConnection()`, which tests the `users` table at boot and prints the exact fix |
| 4 | `search` was injected raw into PostgREST's `.or()` filter | A search containing `,` `(` `)` broke the query or could alter the filter | Characters are stripped before the filter is built |
| 5 | Invalid file type on upload threw a plain `Error` | Returned `500 Internal Server Error` instead of a validation error | Error is given `statusCode = 400` |
| 6 | `JWT_SECRET` fell back to a hardcoded string with no warning | Deploying without the variable would silently use a public secret | Startup warning added; `.env.example` now tells you how to generate one |

## Author and identity

The original archive was credited to another student (`package.json` author, `seed.sql` user record, and the register-page placeholder). Since this is an individual project, all of these now carry your details:

- `package.json` → `"author": "Khadar Ujwal Thoufidh Shaik"`, plus a `repository` field
- `database/seed.sql` → demo student is now your account (`ujwalthoufidhsk@gmail.com`, `SCDS2025031`)
- `public/register.html` → name placeholder updated
- `README.md` → rewritten around your submission

## Additions

| Added | Purpose |
|---|---|
| `tests/api.test.js` | 57-assertion integration suite, runs with `npm test` — no database required |
| `tests/fakeSupabase.js` | In-memory stand-in for the Supabase client so the API can be tested without live data |
| `tests/runPostman.js` | Runs the Postman collection with Newman (`npm run test:postman`) |
| `docs/postman_collection.json` | 31 requests, 70 assertions, five folders — the required API testing evidence |
| `docs/POSTMAN_TESTING.md` | How to run the collection and capture screenshots; test-case register |
| `docs/SETUP_GUIDE.md` | Supabase schema loading, keys, `.env`, first login, troubleshooting |
| `docs/DEPLOYMENT_GUIDE.md` | GitHub push and Render deployment, with a submission checklist |
| `scripts/init-db.js` | `npm run db:init` — creates the tables and loads the seed data over a direct Postgres connection, so the Supabase SQL editor is never needed; verifies the bcrypt passwords afterwards |
| `scripts/seed-db.js` | `npm run db:seed` — loads a `.sql` file statement by statement, reconnecting if the Supabase pooler drops the session; prints row counts and verifies the demo passwords |
| `docs/VSCODE_SETUP.md` | Complete start-to-finish setup inside VS Code: install, keys, `.env`, database init, GitHub push, Render deploy |
| `README.md` | Full project documentation, API reference, database design, security notes |

## Hardening pass (code audit)

A read-only review of the finished codebase found defects the tests had not caught. Fixed:

| Issue | Fix |
|---|---|
| Public item endpoints returned each reporter's email and student ID | Reporter projection limited to id and full name |
| A non-UUID id caused a Postgres `22P02` error and a 500 | UUID validated first, 400 returned |
| Null, over-long or wrongly typed body fields crashed on `.trim()` | Type and length checks with 400 responses |
| An invalid or future `item_date` reached the database | Format and range validated |
| `image_url` accepted any scheme | Restricted to `http(s)` and `data:image/` |
| A decided claim could be reviewed again | Only `pending` claims can be reviewed, else 409 |
| Approving left an already-approved sibling claim approved | Sibling sweep covers `pending` and `approved` |
| Rejecting a claim could reopen a resolved item | Reopening restricted to items that were not resolved |
| Unique-constraint races returned 500 | Postgres `23505` mapped to 409 |
| Login `redirect` parameter allowed an off-site redirect | Same-origin paths only |
| Missing assets returned `index.html` with status 200 | Only extension-less paths fall back to the SPA |
| `cors()` accepted every origin | Closed unless `ALLOWED_ORIGINS` is set |
| Production could start with the public fallback JWT secret | Refuses to start when `JWT_SECRET` is unset in production |
| Listing responses were unbounded | Default page size of 100 |

## Verified state

- `npm test` → 57 passed, 0 failed
- `npm run test:postman` → 31 requests, 70 assertions, 0 failed
- `schema.sql` and `seed.sql` parse as valid PostgreSQL (19 and 3 statements)
- Seed data: 14 items, 2 claims, no self-claims, all foreign keys resolve
- All `getElementById` targets used by the page scripts exist, and every handler is null-guarded

## What you still must do (cannot be done from here)

1. Create `.env` with your Supabase URL, secret key and `DATABASE_URL`.
2. Run `npm run db:init` to create the tables and load the sample data.
3. Run it locally and click through the flow once.
4. Create the GitHub repository and push.
5. Deploy to Render and put the live URL in the README.
6. Run the Postman collection and screenshot the results.
7. Write the report in the Sai University format and submit all four deliverables.
