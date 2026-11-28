# Complete setup in VS Code — start to finish

Everything here happens inside **VS Code** and its built-in terminal. You never open the Supabase SQL editor or any query tool.

Total time: about 30 minutes. Do the steps in order and check the result after each one before moving on.

---

## Before you start — two installs

| Needed | Check it | If missing |
|---|---|---|
| **VS Code** | open it | [code.visualstudio.com](https://code.visualstudio.com) |
| **Node.js 18 or newer** | in a terminal: `node -v` | [nodejs.org](https://nodejs.org) → download the **LTS** installer → run it → **close and reopen VS Code** |

`node -v` must print something like `v20.11.1`. If the number is 18 or higher you are fine. `npm -v` should print `9.x` or `10.x`.

---

## Step 1 — Put the project on your computer

1. Download `campus-lost-and-found-complete.zip`.
2. Unzip it somewhere simple — for example `C:\Users\<you>\Projects\` on Windows, or `~/Projects/` on macOS.
3. You should end up with a folder named **`campus-lost-and-found`** that contains `package.json`, `server`, `public`, `database`.

> Windows tip: right-click the zip → **Extract All…** → choose the destination. Do not open the project from *inside* the zip — Windows lets you browse it, but npm cannot install into it.

---

## Step 2 — Open it in VS Code

1. VS Code → **File → Open Folder…** → select the `campus-lost-and-found` folder → **Select Folder**.
   *(If VS Code asks "Do you trust the authors of the files in this folder?" — click **Yes, I trust the authors**.)*
2. Open the terminal: **Terminal → New Terminal** (or `` Ctrl+` ``).
3. Confirm you are in the right place — this command must list `package.json`:

   ```bash
   ls
   ```

   On Windows PowerShell the same command works. If you see `package.json`, `server`, `public`, `database`, you are in the right folder. If you see another folder named `campus-lost-and-found`, run `cd campus-lost-and-found` and check again.

---

## Step 3 — Install the dependencies

```bash
npm install
```

This downloads Express, the Supabase client, bcrypt, JWT and the rest into `node_modules`. It takes 1–3 minutes and prints a summary ending in something like `added 142 packages`.

Warnings about deprecated packages are normal and harmless. Only red `npm ERR!` lines are a problem.

---

## Step 4 — Collect four values from Supabase

Open your Supabase project in a browser and collect these four things. None of them involves the SQL editor.

### 4a. Project URL and Secret key

1. Supabase → your project → **Project Settings** (gear icon, bottom of the left sidebar).
2. Open **API** (newer dashboards: **API Keys**).
3. Copy:
   - **Project URL** — looks like `https://gyhfdlibojxthrjfoqod.supabase.co`
   - **Secret key** — starts with `sb_secret_…` (older dashboards call this the **service_role** key and it looks like a long `eyJ…` string)

   ⚠️ Copy the **secret** key, not the **publishable** one. The backend writes data, so it needs the secret key.

### 4b. Database connection string

1. In the same Supabase window, click **Connect** (the button at the top of the project page, next to the project name — not the SQL editor).
2. Choose the **Session pooler** tab. *(If you only see "Direct connection", use that — but the pooler works on more home networks.)*
3. Copy the string. It looks like:

   ```
   postgresql://postgres.abcdefghijklmnop:YOUR-PASSWORD@aws-0-ap-south-1.pooler.supabase.com:5432/postgres
   ```

4. Replace `YOUR-PASSWORD` with your **database password** — the one you set when you created the project.

   Forgot it? **Project Settings → Database → Reset database password**. After resetting, copy the connection string again, because the pooler username also contains your project reference.

Keep all four values in a scratch note for the next step.

---

## Step 5 — Create your `.env` file

`.env` holds your secrets and is already excluded from git. Never paste these values into a chat, a screenshot or the report.

In the VS Code Explorer (left panel), right-click the empty space in the file list → **New File** → name it exactly `.env` → press Enter.

Paste this and replace the four placeholder values:

```env
PORT=3000
NODE_ENV=development

SUPABASE_URL=https://gyhfdlibojxthrjfoqod.supabase.co
SUPABASE_SERVICE_ROLE_KEY=paste-your-secret-key-here
SUPABASE_STORAGE_BUCKET=item-images

DATABASE_URL=paste-your-session-pooler-string-here

JWT_SECRET=paste-a-long-random-string-here
JWT_EXPIRES_IN=7d
```

Generate the `JWT_SECRET` by running this in the terminal and pasting the output:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Save the file with `Ctrl+S`. It should appear in the Explorer as `.env`, and `git status` must not list it.

---

## Step 6 — Create the tables and load the sample data

This is the step that replaces the Supabase SQL editor. First, a check that the file is valid and your connection string is present:

```bash
npm run db:check
```

Expected output:

```
schema.sql : 3244 characters, 22 statements
seed.sql   : 10170 characters
DATABASE_URL is set
```

If it says `DATABASE_URL is NOT set`, your `.env` is missing, misnamed (`env`, `.env.txt`), or in the wrong folder. Fix that before continuing.

Now create the database:

```bash
npm run db:init
```

It shows you which database it will modify, warns that existing tables will be dropped, and asks you to type `yes`. After that:

```
[1/3] Creating tables from database/schema.sql ...
      Tables created: users, items, claims (plus indexes and triggers).
[2/3] Loading sample data from database/seed.sql ...
      Sample data loaded.
[3/3] Checking the result ...

  Rows: users=3  items=14  claims=2

  admin      admin@saiuniversity.edu.in                  login OK
  student    ujwalthoufidhsk@gmail.com                   login OK
  student    ananya.r-29@scds.saiuniversity.edu.in       login OK

  Database ready. Start the app with:  npm start
```

Three things to confirm before moving on:

- `users=3 items=14 claims=2`
- all three accounts say **login OK** (this proves the passwords really work)
- no `ERROR` lines

The script also works non-interactively if you prefer: `npm run db:init -- --yes`.

If `db:init` creates the tables but the connection drops while loading the sample data, the tables are already there — just load the data on its own:

```bash
npm run db:seed
```

That sends the seed file one statement at a time and reconnects if Supabase drops the connection.

---

## Step 7 — Run the app and click through it

```bash
npm start
```

The terminal prints:

```
[DATABASE] Supabase connection verified.
 Server running on http://localhost:3000
```

`[DATABASE] Supabase connection verified` means your API keys are correct too. Now open **http://localhost:3000** in a browser and do this walkthrough — it is the same flow your examiner will ask you to demonstrate:

1. **Log in** as `admin@saiuniversity.edu.in` / `Admin@123` → an **Admin Panel** link appears in the navbar. Open it and look at the statistics and claim list.
2. **Log out**, then log in as `ujwalthoufidhsk@gmail.com` / `Student@123`.
3. **Report Item** → *I Lost an Item* → category *Electronics* → type "Sony headphones". The duplicate-alert panel should appear, because the seed data contains a matching found item.
4. Submit, then open **Browse Items** — your listing is at the top.
5. Log in as `ananya.r-29@scds.saiuniversity.edu.in` / `Student@123`, open your item, and **submit a claim**.
6. Log back in as yourself → **My Dashboard** → **Approve** the claim. The item turns *resolved*.

If all six work, your backend, database, authentication and claim workflow are all functioning.

To stop the server press `Ctrl+C` in the terminal.

---

## Step 8 — Optional: enable image uploads to Storage

Skip this if you are short on time; the app still shows images by storing them inline.

1. Supabase → **Storage** → **New bucket**.
2. Name: `item-images` → turn **Public bucket** ON → **Save**.

No code change needed — the app detects the bucket and uses it.

---

## Step 9 — Run the tests (useful evidence for the report)

```bash
npm test
```

Expected: `RESULT: 46 passed, 0 failed`.

```bash
npm run test:postman
```

Expected: `Requests: 31  Assertions: 70  Failed assertions: 0`.

Neither test touches your Supabase data — they run against an in-memory stand-in.

---

## Step 10 — Create the GitHub repository and push

### 10a. Create the empty repository

In the browser: [github.com/new](https://github.com/new)

- **Repository name:** `campus-lost-and-found`
- **Visibility:** **Public** — your instructor must be able to open the link
- Do **not** tick "Add a README", ".gitignore" or a license — the project already has them
- **Create repository**, and leave the page open

### 10b. Check what git already knows

The project ships with two commits already made. In the VS Code terminal:

```bash
git log --oneline
```

- If you see two commits (`Add change log…`, `Campus Lost and Found Portal…`) — good, skip to 10c.
- If it says *not a git repository*, initialise it:

  ```bash
  git init
  git branch -M main
  git config user.name "Khadar Ujwal Thoufidh Shaik"
  git config user.email "ujwalthoufidhsk@gmail.com"
  git add -A
  git commit -m "Campus Lost and Found Portal: Express + Supabase full-stack app"
  ```

### 10c. Confirm your secrets are not going up

```bash
git status
```

`.env` and `node_modules` must **not** appear in the list. If `.env` appears, stop and tell me — do not push.

### 10d. Connect and push

```bash
git remote add origin https://github.com/YOUR-USERNAME/campus-lost-and-found.git
git push -u origin main
```

Replace `YOUR-USERNAME` with your GitHub username.

A window will pop up asking you to sign in to GitHub — **choose "Sign in with your browser"** and approve. VS Code handles the credential; you do not need a personal access token this way.

Reload the repository page in the browser: `server/`, `public/`, `database/`, `docs/` and `README.md` should all be there, and `.env` should not.

You can also do all of this from the **Source Control** panel (`Ctrl+Shift+G`) instead of the terminal: stage with **+**, write a message, **Commit**, then **Publish Branch** / **Sync Changes**.

---

## Step 11 — Deploy on Render

This is the only part that needs a browser; there is no reasonable way to deploy from the terminal.

1. [render.com](https://render.com) → sign up **with GitHub**.
2. Dashboard → **New +** → **Web Service** → **Connect** your `campus-lost-and-found` repository.
3. Fill in:

   | Field | Value |
   |---|---|
   | Name | `campus-lost-and-found` |
   | Region | Singapore |
   | Branch | `main` |
   | Runtime | Node |
   | Build Command | `npm install` |
   | Start Command | `npm start` |
   | Instance Type | Free |

   Leave **Root Directory** empty.

4. Scroll to **Environment Variables** and add all six, copying the values from your `.env`:

   `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `NODE_ENV` (= `production`)

   Do **not** add `PORT` and do **not** add `DATABASE_URL` — the live app does not need either.

5. **Deploy Web Service**. The first build takes 2–4 minutes.
6. Test the live URL, in this order:
   - `https://YOUR-URL.onrender.com/api/health` → JSON with `"success": true`
   - the home page loads with items
   - you can log in and report an item

### Publish the live link

Open `README.md` in VS Code, replace the line:

```
**Live application:** _add your Render URL here after deployment_
```

with your real URL, save, then:

```bash
git add README.md
git commit -m "Add live deployment URL"
git push
```

Render redeploys automatically on every push.

> Free tier note: after 15 minutes without traffic the app sleeps and the next visit takes 30–60 seconds. Open your link a few minutes before your demo so it is awake.

---

## Troubleshooting

| What you see | What it means | Fix |
|---|---|---|
| `npm: command not found` / `'npm' is not recognized` | Node.js not installed, or VS Code opened before installing | Install Node LTS, then **fully close and reopen VS Code** |
| `ENOENT: no such file or directory, open 'package.json'` | Terminal is in the wrong folder | `cd campus-lost-and-found`, or reopen the folder in VS Code |
| `DATABASE_URL is NOT set` | `.env` missing or misnamed | File must be exactly `.env` in the folder with `package.json` |
| `password authentication failed` | Wrong database password in the string | Supabase → Settings → Database → Reset database password → re-copy the string |
| `timeout expired` while connecting | Direct connection blocked on your network | Use the **Session pooler** string instead |
| `db:init` creates the tables, then crashes with `ECONNRESET` during the seed | The pooler closed the connection during one large multi-statement batch | Run `npm run db:seed` — it sends one statement at a time and retries dropped connections |
| `npm run db:seed` also drops the connection repeatedly | Your network does not hold the pooler session | Copy the **Direct connection** string from Supabase → Connect and use it as `DATABASE_URL` |
| `getaddrinfo ENOTFOUND` | Host part of the string is wrong | Re-copy from **Connect**; do not hand-edit the host |
| `[DATABASE] Could not reach the users table` when starting | Schema not created, or wrong secret key | Run `npm run db:init`, then check the key is the **secret** one |
| Login says *Invalid email or password* for demo accounts | Seed data missing | `npm run db:init -- --yes` |
| `EADDRINUSE: port 3000` | Something already on port 3000 | `PORT=3001 npm start` (PowerShell: `$env:PORT=3001; npm start`) |
| Blank page, console shows 404 for `/js/api.js` | Opened the HTML as a file | Use `http://localhost:3000`, never `file://` |
| Images do not display on the live site | Bucket missing or private | Create the public `item-images` bucket |

---

## What each command does (for the viva)

| Command | What it actually does |
|---|---|
| `npm install` | Reads `package.json`, downloads the listed libraries into `node_modules` |
| `npm run db:init` | Reads `DATABASE_URL`, connects to your Supabase Postgres, executes `database/schema.sql` then `database/seed.sql` as plain SQL, then counts the rows and verifies the bcrypt passwords |
| `npm start` | Runs `server/server.js` — Express serves the API under `/api/*` and the static files in `public/` |
| `npm test` | Starts the same Express app with an in-memory database and fires 46 assertions at it |
| `npm run test:postman` | Runs `docs/postman_collection.json` with Newman — 31 requests, 70 assertions |
| `git push` | Uploads your commits to GitHub; Render watches that branch and redeploys |

---

## Where to look when something is off

| File | What it controls |
|---|---|
| `.env` | Secrets: Supabase URL and keys, database URL, JWT secret |
| `database/schema.sql` | Table structure — run only through `npm run db:init` |
| `database/seed.sql` | Demo accounts and 14 sample items |
| `server/routes/*.js` | The REST API endpoints |
| `public/js/*.js` | Frontend behaviour (fetch calls, DOM updates) |
| `docs/CHANGES_FROM_ORIGINAL.md` | Every change made to the starting code, and why — read this before the viva |
