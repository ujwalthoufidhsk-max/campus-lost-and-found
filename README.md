# Campus Lost and Found Portal

A full-stack lost-property register for Sai University. Students report lost or found items, search and filter the register, and claim ownership with supporting evidence. An administrator oversees every listing and claim.

**Course:** Web Technology and Internet Programming — Sai University, School of Computing and Data Science, B.Tech CSE, 2026–27
**Author:** Khadar Ujwal Thoufidh Shaik (SCDS2025031)
**Live application:** https://campus-lost-and-found-7fwh.onrender.com
**Repository:** https://github.com/ujwalthoufidhsk-max/campus-lost-and-found

---

## Stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, ES6 modules, Fetch API |
| Backend | Node.js, Express 4, bcrypt, JWT, multer |
| Database | PostgreSQL on Supabase (PostgREST client) |
| Storage | Supabase Storage bucket `item-images` |
| Hosting | Render, single web service |

---

## Features

- **Authentication** — registration, login, logout, JWT-protected routes, bcrypt password hashing, student and admin roles.
- **Reporting** — lost or found listings with title, category, description, campus location, date and an optional photo (upload or URL).
- **Search and filters** — keyword search across title, description and location; filter by type, category, location and status; sort by date.
- **Claims** — submit a claim with proof of ownership; the reporter or an admin approves or rejects it; item status follows automatically.
- **Student dashboard** — your listings, the claims you submitted, and the claims received on your items.
- **Admin dashboard** — campus statistics, all listings with status control, all claims with approve and reject.
- **Duplicate alert** — while reporting, the form checks for a matching listing of the opposite type in the same category and warns before a duplicate is created.

---

## Quick start

Requires Node 18 or newer and a Supabase project.

```bash
npm install
cp .env.example .env      # fill in the four values described below
npm run db:init           # creates the tables and loads the sample data
npm start                 # http://localhost:3000
```

`npm run db:init` connects with `DATABASE_URL`, executes `database/schema.sql` then `database/seed.sql`, and verifies the demo passwords. If your network drops the connection mid-batch, run `npm run db:seed` instead: it sends one statement at a time and retries.

### Environment

| Variable | Purpose |
|---|---|
| `SUPABASE_URL` | Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret key, server-side only |
| `SUPABASE_STORAGE_BUCKET` | `item-images` |
| `DATABASE_URL` | Postgres connection string, used only by the setup script |
| `JWT_SECRET` | Token signing secret |
| `JWT_EXPIRES_IN` | Token lifetime, default `7d` |

`DATABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` come from Supabase → Project Settings → API, and → Connect → Session pooler. `.env` is git-ignored; only `.env.example` is tracked.

Full instructions, including GitHub and Render deployment: [docs/VSCODE_SETUP.md](docs/VSCODE_SETUP.md).

---

## API

Base path `/api`. Responses are JSON: `{ success, message?, ...data }`.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/auth/register` | Public | Create an account |
| POST | `/auth/login` | Public | Authenticate, returns a JWT |
| GET | `/auth/me` | Token | Current profile |
| GET | `/items` | Public | List, search, filter, sort |
| GET | `/items/:id` | Public | Single item |
| GET | `/items/stats` | Public | Campus statistics |
| GET | `/items/duplicates` | Public | Duplicate check |
| GET | `/items/my` | Token | Your listings |
| POST | `/items` | Token | Create a listing |
| PUT | `/items/:id` | Owner or admin | Update a listing |
| DELETE | `/items/:id` | Owner or admin | Delete a listing |
| POST | `/claims` | Token | Submit a claim |
| GET | `/claims/my` | Token | Claims made and received |
| GET | `/claims` | Admin | All claims |
| PATCH | `/claims/:id/status` | Owner or admin | Approve or reject |

`GET /items` accepts `search`, `type`, `category`, `location`, `status`, `sort` (`newest` or `oldest`) and `limit`. Results are capped at 100 rows.

Errors: `400` validation, `401` missing or invalid token, `403` forbidden, `404` not found, `409` duplicate, `500` unexpected.

---

## Database

Three tables, defined in `database/schema.sql`.

| Table | Key columns |
|---|---|
| `users` | `id`, `full_name`, `email` (unique), `password_hash`, `student_id`, `phone`, `role` |
| `items` | `id`, `user_id` → `users`, `title`, `listing_type`, `category`, `description`, `location`, `item_date`, `image_url`, `status` |
| `claims` | `id`, `item_id` → `items`, `claimant_id` → `users`, `proof_details`, `contact_info`, `status`, `reviewer_note` |

Foreign keys cascade on delete. Check constraints restrict `listing_type`, `category` and `status`. A unique constraint on `(item_id, claimant_id)` prevents duplicate claims. Triggers maintain `updated_at`.

`database/grants.sql` grants the service role access to these tables; run it if the tables were created outside the Supabase SQL editor.

---

## Testing

```bash
npm test              # 57 assertions, in-memory database, no setup needed
npm run test:postman  # 31 requests, 70 assertions (requires newman)
```

The integration suite runs the real Express app against an in-memory stand-in for Supabase, so it exercises routing, authentication, validation and the claim lifecycle without a database.

For Postman evidence, import `docs/postman_collection.json`, set the `baseUrl` variable and run the five folders in order. The suite is self-contained and repeatable: registration generates a fresh email each run. See [docs/POSTMAN_TESTING.md](docs/POSTMAN_TESTING.md).

---

## Project layout

```
server/
  server.js              Express entry point, static hosting, error handling
  config/supabase.js     Supabase client
  middleware/            JWT verification, admin guard
  routes/                auth, items, claims
public/
  *.html                 seven pages
  css/styles.css
  js/                    api, auth, home, report, dashboard, admin
database/
  schema.sql  seed.sql  grants.sql
scripts/
  init-db.js             create tables and load seed data
  seed-db.js             statement-by-statement loader with retries
tests/
  api.test.js            integration suite
  fakeSupabase.js        in-memory stand-in
  runPostman.js          runs the collection with Newman
docs/
  VSCODE_SETUP.md  SETUP_GUIDE.md  DEPLOYMENT_GUIDE.md
  POSTMAN_TESTING.md  CHANGES_FROM_ORIGINAL.md
```

---

## Notes

- Demo accounts are created by `database/seed.sql`: `admin@saiuniversity.edu.in` / `Admin@123` and `ujwalthoufidhsk@gmail.com` / `Student@123`. Change or remove them before any real deployment.
- Only `service_role` is granted access to the tables. The browser holds no database credentials; every request goes through the Express layer.
- The Render free tier sleeps after 15 minutes without traffic, so the first request after an idle period takes 30–60 seconds.
- The duplicate alert matches on keyword overlap. It catches re-reports that share wording and misses matches described in different terms.
