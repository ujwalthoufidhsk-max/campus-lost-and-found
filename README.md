# Campus Lost and Found Portal — Sai University

A full-stack, responsive web application built for the **Web Technology and Internet Programming** course at **Sai University, School of Computing and Data Science** (B.Tech Computer Science, Academic Year 2026–2027).

Students can report lost or found belongings, search and filter listings, receive duplicate-item alerts, submit ownership claims, and track recovery through student and admin dashboards.

**Author:** Khadar Ujwal Thoufidh Shaik
**Live application:** https://campus-lost-and-found-7fwh.onrender.com
**API test suite:** `docs/postman_collection.json` (31 requests)

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Semantic HTML5, CSS3 (Flexbox + Grid, responsive), vanilla JavaScript ES6+ modules, Fetch API, `async/await` |
| Backend | Node.js, Express.js REST API, `bcryptjs`, `jsonwebtoken` (JWT + RBAC), `multer` (image upload), `cors`, `dotenv` |
| Database | Supabase (hosted PostgreSQL) via `@supabase/supabase-js` |
| Storage | Supabase Storage bucket `item-images` (falls back to inline data URLs if the bucket is absent) |
| Testing | Postman collection with automated assertions + `npm test` integration suite |
| Deployment | Render (single web service serving both the API and the static frontend) |

---

## Features

### Core requirements
1. **Home page** — hero section, live campus statistics, recent listings, keyword search and filters.
2. **Authentication** — registration, login, logout, JWT-protected routes, bcrypt password hashing.
3. **Lost/found reports** — item name, category, description, campus location, date, optional photo (file upload or URL).
4. **Search and filters** — keyword search across title/description/location; filter by listing type, category, location and status; sort by newest/oldest.
5. **Claim management** — submit a claim with proof of ownership, approve or reject it, automatic status transitions.
6. **Student dashboard** — your listings, claims you submitted, claims received on your items.
7. **Admin dashboard** — all listings, all claims, statistics, approve/reject with reviewer notes.

### Custom feature: duplicate-item alert
While a student types an item name on the report form, the app queries `/api/items/duplicates`. If the *opposite* listing type already exists in the same category (a "found" listing when you are reporting a "lost" item, or vice versa), a panel appears showing the likely match before the report is submitted. Matching is scored on keyword overlap between the title, description and location.

---

## Project Structure

```text
campus-lost-and-found/
├── package.json                  # dependencies + start/dev/test scripts
├── .env.example                  # environment variable template
├── .gitignore                    # excludes node_modules and .env
├── README.md
├── database/
│   ├── schema.sql                # tables, constraints, indexes, triggers
│   └── seed.sql                  # 3 demo accounts + 14 sample campus items
├── server/
│   ├── server.js                 # Express entry point, middleware, static hosting
│   ├── config/supabase.js        # Supabase client
│   ├── middleware/authMiddleware.js  # JWT verification + admin guard
│   └── routes/
│       ├── authRoutes.js         # register, login, me
│       ├── itemRoutes.js         # CRUD, search, filters, stats, duplicates
│       └── claimRoutes.js        # claim submission, listing, approve/reject
├── public/                       # frontend served by Express
│   ├── index.html  items.html  report.html
│   ├── login.html  register.html  dashboard.html  admin.html
│   ├── css/styles.css
│   └── js/  (api.js, auth.js, home.js, report.js, dashboard.js, admin.js)
├── scripts/
│   └── init-db.js                # creates the tables and loads seed data via DATABASE_URL
├── tests/
│   ├── api.test.js               # 46-assertion integration suite
│   └── fakeSupabase.js           # in-memory database stand-in for tests
└── docs/
    ├── postman_collection.json   # Postman test suite
    ├── VSCODE_SETUP.md           # full setup from VS Code, start to finish
    ├── SETUP_GUIDE.md            # Supabase setup reference + troubleshooting
    ├── DEPLOYMENT_GUIDE.md       # GitHub + Render deployment
    └── POSTMAN_TESTING.md        # how to record testing evidence
```

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Create your environment file and fill in your Supabase values
cp .env.example .env

# 3. Create the tables and load the sample data (no SQL editor needed)
npm run db:init

# 4. Start the server
npm start
# -> http://localhost:3000

# 5. Run the automated tests (no database needed)
npm test
npm run test:postman
```

Follow **[docs/VSCODE_SETUP.md](docs/VSCODE_SETUP.md)** for the complete walkthrough — installing Node, collecting your Supabase values, creating `.env`, initialising the database, pushing to GitHub and deploying to Render, all from the VS Code terminal.

---

## API Reference

Base URL: `http://localhost:3000/api` (or your Render URL + `/api`)

### Authentication
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/auth/register` | — | Create a student account |
| POST | `/auth/login` | — | Log in, returns a JWT |
| GET | `/auth/me` | Bearer | Current user profile |

### Items
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/items` | — | List items; `?search=&type=&category=&location=&status=&sort=newest\|oldest&limit=` |
| GET | `/items/:id` | — | Single item with reporter details |
| GET | `/items/stats` | — | Campus totals for the dashboards |
| GET | `/items/duplicates` | — | Duplicate-item check; `?category=&listing_type=&title=` |
| GET | `/items/my` | Bearer | Items reported by the logged-in user, with their claims |
| POST | `/items` | Bearer | Create a listing (JSON or `multipart/form-data` with `image`) |
| PUT | `/items/:id` | Bearer | Update (owner or admin) |
| DELETE | `/items/:id` | Bearer | Delete (owner or admin) |

### Claims
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/claims` | Bearer | Submit a claim |
| GET | `/claims/my` | Bearer | Claims submitted by you + received on your items |
| GET | `/claims` | Bearer + admin | Every claim on campus |
| PATCH | `/claims/:id/status` | Bearer | Approve or reject (item owner or admin) |

All responses are JSON shaped as `{ success, message?, ...data }`. Errors use `400` (validation), `401` (missing/invalid token), `403` (not allowed), `404` (not found), `409` (duplicate), `500` (server).

---

## Database Design

Three related tables in third normal form:

- **users** — `id` (UUID PK), `full_name`, `email` (unique), `password_hash`, `student_id`, `phone`, `role` (`student`/`admin`), `created_at`
- **items** — `id`, `user_id` → `users.id`, `title`, `listing_type` (`lost`/`found`), `category` (checked list), `description`, `location`, `item_date`, `image_url`, `status` (`open`/`claimed`/`resolved`), timestamps
- **claims** — `id`, `item_id` → `items.id`, `claimant_id` → `users.id`, `proof_details`, `contact_info`, `status` (`pending`/`approved`/`rejected`), `reviewer_note`, timestamps; unique constraint on `(item_id, claimant_id)` prevents double claiming

Foreign keys cascade on delete, a check constraint enforces the category list, and triggers keep `updated_at` current.

---

## Demo Accounts (created by `seed.sql`)

| Role | Email | Password |
|---|---|---|
| Admin | `admin@saiuniversity.edu.in` | `Admin@123` |
| Student | `ujwalthoufidhsk@gmail.com` | `Student@123` |
| Student | `ananya.r-29@scds.saiuniversity.edu.in` | `Student@123` |

Passwords are bcrypt hashes in the seed file. Change them before sharing the deployed link publicly.

---

## Security Measures

- Passwords hashed with bcrypt (10 salt rounds); hashes never leave the server.
- Stateless JWT authentication (`Authorization: Bearer <token>`), 7-day expiry.
- Role-based access control: admin-only routes guarded by `requireAdmin`.
- Ownership checks on item update/delete and on claim approval — a student cannot approve their own claim.
- Server-side validation of every field (email format, password length, allowed categories and listing types, date presence).
- Parameterised queries via the Supabase client, so user input is never concatenated into SQL.
- `.env` is git-ignored; secrets stay out of the repository.

---

## Testing

```bash
npm test
```

Runs 46 assertions against the real Express app using an in-memory database stand-in: authentication, validation, CRUD, search/filter/sort, ownership and admin guards, and the full claim lifecycle.

Postman: import `docs/postman_collection.json`, set `baseUrl`, then run the folders in order (01 → 05). See `docs/POSTMAN_TESTING.md`.

---

## AI Assistance Disclosure

Portions of the frontend styling and boilerplate were drafted with AI assistance and then reviewed, corrected and tested by the author. All functional logic, database design and the fixes documented in `docs/` were verified by running the application and the automated test suite.

---

## License

MIT — coursework project, Sai University, 2026.
