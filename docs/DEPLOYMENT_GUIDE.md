# Deployment Guide — GitHub repository + Render live link

Two deliverables come out of this guide: the **GitHub repository link** and the **deployed application link**. Both are required by the assignment.

Prerequisites: the app runs locally (see `SETUP_GUIDE.md`), and you have a GitHub account.

---

## Part A — Push the code to GitHub

### A1. Create the repository on GitHub (in the browser)

1. Go to [github.com/new](https://github.com/new).
2. **Repository name:** `campus-lost-and-found`
3. **Visibility:** Public (the submission needs a link the instructor can open — private repos will be unreadable to them unless you add them as a collaborator).
4. Do **not** tick "Add a README", "Add .gitignore" or "Choose a license" — the project already has them.
5. Click **Create repository**. Leave that page open; you need the URL it shows.

### A2. Push from your machine

Open a terminal **inside the project folder** (the one containing `package.json`) and run:

```bash
git init
git branch -M main

# Identify yourself — use the email on your GitHub account
git config user.name "Khadar Ujwal Thoufidh Shaik"
git config user.email "ujwalthoufidhsk@gmail.com"

# Check that .env is NOT about to be committed (it must not appear in the list)
git add .
git status

# Commit in stages so the history reads sensibly
git commit -m "Initial commit: project structure, Express server, Supabase schema and seed data"
git commit -m "Add frontend pages, styles and ES6 modules" --allow-empty

git remote add origin https://github.com/YOUR-USERNAME/campus-lost-and-found.git
git push -u origin main
```

Replace `YOUR-USERNAME` with your GitHub username.

When prompted for a password, GitHub requires a **personal access token**, not your account password: GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic) → Generate new token → tick `repo` → copy the token and paste it as the password. (Or install the GitHub CLI and run `gh auth login`.)

### A3. Confirm

Reload your repository page. You should see `server/`, `public/`, `database/`, `docs/`, `README.md`, `package.json` — and **no `.env`** file.

If `.env` did get committed, remove it immediately:

```bash
git rm --cached .env
git commit -m "Remove accidentally committed environment file"
git push
```

…then rotate your Supabase secret key, because it has been exposed.

---

## Part B — Deploy on Render

The app is a single Express service that serves both the API and the static frontend, so one Render **Web Service** is enough.

### B1. Create the service

1. Sign up at [render.com](https://render.com) with your GitHub account.
2. Dashboard → **New +** → **Web Service**.
3. **Connect** your `campus-lost-and-found` repository (authorise Render to read it if asked).
4. Fill in:

| Field | Value |
|---|---|
| Name | `campus-lost-and-found` |
| Region | Singapore (closest to India) |
| Branch | `main` |
| Runtime | Node |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Instance Type | Free |

5. Leave **Root Directory** empty (the repo root is the app root).

### B2. Add the environment variables

Before clicking deploy, scroll to **Environment Variables** and add each one (same names as your `.env`):

| Key | Value |
|---|---|
| `SUPABASE_URL` | `https://gyhfdlibojxthrjfoqod.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | your Supabase secret key |
| `SUPABASE_STORAGE_BUCKET` | `item-images` |
| `JWT_SECRET` | the long random string you generated |
| `JWT_EXPIRES_IN` | `7d` |
| `NODE_ENV` | `production` |

Do **not** set `PORT` — Render assigns it automatically and the app already reads `process.env.PORT`.

6. Click **Deploy Web Service**. The first build takes 2–4 minutes.

### B3. Verify the live app

Your URL appears at the top of the service page: `https://campus-lost-and-found-xxxx.onrender.com`

Check, in this order:

1. `https://YOUR-URL.onrender.com/api/health` → JSON with `"success": true`
2. `https://YOUR-URL.onrender.com` → the home page with seeded items
3. Log in with the admin account and open the Admin Panel
4. Report one item end-to-end on the live site

Then update the **Live application** line at the top of `README.md`, commit and push:

```bash
git add README.md
git commit -m "Add live deployment URL"
git push
```

---

## Things to know about the Render free tier

- **Cold starts:** after 15 minutes of no traffic the service sleeps. The next visit takes 30–60 seconds to wake. Open the site once a few minutes before your demo or viva so it is warm.
- **Spin-down during evaluation:** if the instructor opens the link and sees a loading spinner, that is the cold start, not a crash.
- **Ephemeral disk:** files written to the server's own disk are lost on restart — this is exactly why images go to Supabase Storage instead.
- **Free hours:** 750 instance hours per month, enough for one always-on service.

---

## Re-deploying after a change

Render watches the `main` branch. Any push triggers a rebuild:

```bash
git add .
git commit -m "Fix: describe your change"
git push
```

Manual redeploy: service page → **Manual Deploy** → **Deploy latest commit**.

---

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Build fails: *Cannot find module 'express'* | Dependencies not installed in build | Confirm Build Command is `npm install` |
| Build succeeds, app crashes on boot | Missing env var | Check **Logs** tab for `[WARNING] SUPABASE_URL …` and add the variable |
| Live site shows 500 on every API call | Wrong Supabase key | Re-paste the secret key in Environment → save (triggers redeploy) |
| Login works locally but not on Render | `JWT_SECRET` differs, old tokens invalid | Log out, log in again on the live site |
| *Port already in use* in logs | `PORT` was set manually | Delete the `PORT` environment variable |
| Images upload but do not display | Bucket is private | Make the `item-images` bucket public in Supabase |

---

## Final submission checklist

- [ ] GitHub repository is public and contains all source code
- [ ] `.env` is **not** in the repository
- [ ] README has your name, setup steps and the live URL
- [ ] Live Render URL loads and login works
- [ ] Postman collection run, screenshots saved (`POSTMAN_TESTING.md`)
- [ ] Project report exported to PDF in the Sai University format
- [ ] All four items uploaded to Google Classroom before 30 November 2026
