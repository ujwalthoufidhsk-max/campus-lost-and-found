# Setup Guide — Supabase, local run, and first login

Follow this in order. It takes about 15 minutes. Your Supabase project (`Sai_campus_lost_found`) already exists; you only need to load the schema and connect the app to it.

> **Prefer to stay in VS Code?** Use **[VSCODE_SETUP.md](VSCODE_SETUP.md)** instead — it does everything below with `npm run db:init`, no SQL editor at all. The SQL-editor route is kept here as a reference.

---

## Step 1 — Collect your Supabase keys

1. Open your project at [supabase.com/dashboard](https://supabase.com/dashboard) and click **Sai_campus_lost_found**.
2. Go to **Project Settings → API** (bottom of the left sidebar; in the newer dashboard it may be **Settings → API Keys**).
3. Copy these two values into a temporary note:

| What to copy | Looks like | Used as |
|---|---|---|
| **Project URL** | `https://gyhfdlibojxthrjfoqod.supabase.co` | `SUPABASE_URL` |
| **Secret key** (older dashboards: `service_role` key) | `sb_secret_…` or a long `eyJ…` JWT | `SUPABASE_SERVICE_ROLE_KEY` |

The **Publishable key** (`sb_publishable_…`) is *not* enough — the backend writes data, so it needs the secret key.

> Treat the secret key like a password. Never put it in a screenshot, in the report, in the README, or on GitHub. If it ever leaks, click **Rotate** in the dashboard.

---

## Step 2 — Create the tables

1. In the left sidebar click **SQL Editor** → **New query**.
2. Open `database/schema.sql` from this project, copy the **entire** file, paste it into the editor.
3. Click **Run** (or press `Ctrl/Cmd + Enter`). You should see *"Success. No rows returned"*.

This creates `users`, `items` and `claims` with their constraints, indexes and `updated_at` triggers.

> The script starts with `DROP TABLE IF EXISTS`. That is what makes it safe to re-run while you are setting up — but it also deletes existing data, so never run it again once you have real listings.

---

## Step 3 — Load the sample data

1. **SQL Editor → New query** again.
2. Paste the whole of `database/seed.sql` and click **Run**.

You now have 3 demo accounts and 14 sample campus items.

**Check it worked:** click **Table Editor** in the sidebar → `items` table. You should see 14 rows with dates in the last two weeks.

---

## Step 4 — Create the image storage bucket (optional but recommended)

Without this, uploaded photos are stored inline in the database as data URLs — they still display, but they bloat each row.

1. Sidebar → **Storage** → **New bucket**.
2. Name: `item-images`
3. Turn **Public bucket** ON, then **Save**.

That is all — the app uploads to this bucket automatically and falls back gracefully if it is missing.

---

## Step 5 — Create your `.env` file

In the project folder, copy the template and fill in your own values:

```bash
cp .env.example .env
```

Open `.env` in a text editor and set:

```env
PORT=3000
NODE_ENV=development

SUPABASE_URL=https://gyhfdlibojxthrjfoqod.supabase.co
SUPABASE_SERVICE_ROLE_KEY=paste-your-secret-key-here
SUPABASE_STORAGE_BUCKET=item-images

JWT_SECRET=change-this-to-a-long-random-string
JWT_EXPIRES_IN=7d
```

Generate a strong `JWT_SECRET` with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

`.env` is already listed in `.gitignore`, so it will never be committed. Keep `.env.example` (placeholders only) in the repo.

---

## Step 6 — Run the app

```bash
npm install
npm start
```

Open **http://localhost:3000**. The terminal should print:

```
[DATABASE] Supabase connection verified.
 Server running on http://localhost:3000
```

If it prints a warning instead, see the troubleshooting table below.

---

## Step 7 — Log in and check the flow

1. **Log in** with `admin@saiuniversity.edu.in` / `Admin@123` → the *Admin Panel* link appears in the navbar.
2. Log out, then log in with `ujwalthoufidhsk@gmail.com` / `Student@123`.
3. **Report Item** → choose *I Lost an Item*, category *Electronics*, type a title like "Sony headphones". The duplicate-alert panel should appear if a matching found item exists.
4. Submit, then open **Browse Items** and confirm your listing is there.
5. Log in as `ananya.r-29@scds.saiuniversity.edu.in` / `Student@123`, open your item, and submit a claim.
6. Log back in as your own account → **My Dashboard** → approve the claim. The item becomes *resolved*.

If all six steps work, your backend, database, authentication and claim workflow are all functioning.

---

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `[DATABASE] Could not reach the users table` | Schema not loaded, or wrong key | Re-run Step 2; confirm the key is the **secret** key, not publishable |
| `Invalid API key` in the terminal | Copied the publishable key | Use the secret / `service_role` key |
| Login says *Invalid email or password* for the demo accounts | Seed not loaded | Run `database/seed.sql` |
| `relation "public.users" does not exist` | Schema not run | Run `database/schema.sql` |
| Images not appearing | Bucket missing | Create the public `item-images` bucket (Step 4) |
| Tables created but `ECONNRESET` while loading the seed | Pooler dropped the connection during one large batch | Run `npm run db:seed`, which sends one statement at a time and retries |
| `EADDRINUSE: port 3000` | Something else is on port 3000 | `PORT=3001 npm start` |
| Blank page, console shows 404 on `/js/...` | Opened `index.html` as a file | Always use `http://localhost:3000`, not `file://` |
| `npm start` fails with *Cannot find module* | Dependencies missing | Run `npm install` inside the project folder |

---

## Verify the API without the browser

```bash
npm test
```

57 assertions run against the app with an in-memory database — no Supabase needed. All should pass. This is also useful evidence for the report.
