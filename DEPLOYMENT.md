# Kashi Yuva Mahotsav 2027 — Deployment Guide (Static Site, Vercel & Supabase)

This repository is a **plain static website** (HTML, CSS, vanilla ES modules, and a PWA service worker). There is **no React, no Vite, no npm install, and no build step**. Vercel environment variables (such as `VITE_SUPABASE_URL`) are **not** injected into static JavaScript files.

## 1. Create Supabase Project & Apply Database Schema

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** → paste the contents of `supabase/setup_all.sql` → click **Run**.
3. If upgrading an existing database, apply any newer SQL files in `supabase/migrations/` in numeric order (`0001_schema.sql` through `0007_security_hardening.sql`).
4. Go to **Authentication → Providers → Email**:
   - Enable Email/Password.
   - **Disable public sign-ups** (`Allow new users to sign up` = OFF).
5. Under **Authentication → URL Configuration**:
   - Set **Site URL** to `https://youthfestbhu.vercel.app`.
   - Add your Vercel Preview URLs and `http://localhost:8000` (or `http://localhost:3000`) to **Redirect URLs**.
6. Verify Row Level Security (RLS) is enabled on all `public.*` tables and public `SELECT` policies exist for festival data (`venues`, `events`, `event_slots`, `notices`, `contingents`, `festival_contacts`, `highlights`, `gallery_images`, `performances`, `app_config`), while `staff`, `audit_log`, and `imports` remain restricted to authenticated staff roles.

## 2. Create First Developer Account

Run locally with Node.js using your project's `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (**never** commit either key to source control or put `service_role` in `js/config.js`):

```bash
SUPABASE_URL=https://YOUR_REF.supabase.co SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY \
  node seed/seed_developer_supabase.mjs dev1 "Lead Developer" "ChangeMe1234!"
```

Passwords must be at least **12 characters** with at least one letter and one digit.

## 3. Configure Public Runtime Settings (`js/config.js`)

Because there is no build step, configure public client values directly in `js/config.js`:

```js
export const SUPABASE_URL = 'https://YOUR_REF.supabase.co';
export const SUPABASE_ANON_KEY = 'YOUR_PUBLIC_ANON_OR_PUBLISHABLE_KEY';
export const DRIVE_UPLOAD_URL = ''; // optional Google Apps Script /exec URL
export const INTERNAL_EMAIL_DOMAIN = 'aiuBHU.internal';
```

- **Why not Vercel env vars?** Static hosting without a build command serves `js/config.js` directly as written. Leaving `SUPABASE_URL` or `SUPABASE_ANON_KEY` empty runs the site on bundled JSON in `data/` and disables staff sign-in.
- **Security rule:** Only the public `anon` / publishable key belongs in `js/config.js`. It is designed to be exposed to browsers and is protected by Supabase Row Level Security. **Never** put `service_role`, database passwords, or private API keys in `js/config.js` or any repository file.
- Whenever you update `js/config.js`, bump `SHELL_CACHE` in `sw.js` (e.g., `kym-2027-v9` → `kym-2027-v10`) so offline/installed PWAs refresh promptly (online clients also fetch `/js/config.js` network-first).

## 4. Deploy on Vercel

1. Connect this repository to Vercel (**Settings → Git**).
2. Configure **Build & Development Settings** (also enforced by `vercel.json`):
   - **Framework Preset:** `Other` (`"framework": null`)
   - **Root Directory:** `.` (repository root / empty)
   - **Install Command:** *(leave empty)*
   - **Build Command:** *(leave empty)*
   - **Output Directory:** `.`
3. Keep `vercel.json` `rewrites` (for clean History API routes like `/events`, `/venues`, `/settings`, `/admin`) and `headers` (strict CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-cache` on `/sw.js`).
4. Push to a feature branch to test on a Vercel Preview deployment, then merge to `main` for production (`https://youthfestbhu.vercel.app`).

## 5. Google Drive Apps Script Setup (Optional)

1. Create a project at [script.google.com](https://script.google.com) and paste `scripts/google_drive_gallery_script.gs`.
2. In **Project Settings → Script Properties**, add `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and optional `FOLDER_ID`.
3. Deploy as a **Web app** (**Execute as:** `Me`, **Who has access:** `Anyone`) and copy the `/exec` URL into `DRIVE_UPLOAD_URL` in `js/config.js` (or into Admin → **Contacts** → Google Apps Script URL, which saves to `app_config`).

## 6. Verification Checklist

Before announcing a deployment:

1. Run local tests & checks (same as `.github/workflows/ci.yml`):
   ```bash
   node --test tests/*.test.mjs
   ```
   Verify JSON validity, `node --check` on `js/**/*.js` and `sw.js`, precache file existence, and forbidden-pattern checks.
2. Check deployed runtime config:
   ```bash
   curl -sS https://youthfestbhu.vercel.app/js/config.js
   ```
   Confirm `SUPABASE_URL` and `SUPABASE_ANON_KEY` are populated (never a `service_role` key).
3. Verify clean SPA routes return HTTP `200`:
   `/`, `/events`, `/venues`, `/notices`, `/settings`, `/help`, `/admin`, `/sw.js`.
4. Verify navigation & fallback UX:
   - `/settings` highlights Settings only; `/help` highlights Help only; `/admin` and `/staff-login` do not highlight Help.
   - `/venues` shows individual venue markers with links to `/venues/<id>` and Google Maps directions.
   - Offline mode shows the offline banner; online mode without live backend does not claim you are offline.
5. Verify Supabase integration & staff portal:
   - Public read: `GET {SUPABASE_URL}/rest/v1/events?select=id&limit=1` returns `200`.
   - Staff sign-in on `/admin` succeeds with a real staff account, persists in `sessionStorage` across refresh, enforces role-gated tabs, and clears `kym-2027-data-v1` on login/logout.
6. Verify PWA updates & offline mode:
   - Confirm `sw.js` serves `Cache-Control: no-cache` and activates cleanly in DevTools → Application → Service Workers.
   - Toggle Offline in DevTools → Network and confirm cached pages, fonts, and bundled schedule load.

## 7. Pre-Event Checklist & Backups

- Verify the `gallery` Storage bucket is public-read and staff-write only.
- Export or verify daily Supabase backups in **Database → Backups** (or `pg_dump`) during the festival.
- Keep the Supabase project active (or upgrade to Pro) to avoid free-tier inactivity pausing.
