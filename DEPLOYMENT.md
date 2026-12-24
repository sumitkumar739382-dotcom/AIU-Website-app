# Kashi Yuva Mahotsav 2027 — Deployment Guide (Vercel & Supabase)

## 1. Create Supabase Project & Run Schema

1. Create a new project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** → paste the contents of `supabase/setup_all.sql` → click **Run**.
3. Go to **Authentication → Providers → Email**: enable Email/Password and **disable public sign-ups** (`Allow new users to sign up` = OFF).
4. Under **Authentication → URL Configuration**, set your **Site URL** (e.g., `https://aiu-fest.vercel.app`) and add your production & preview URLs to the **Redirect URLs** list.

## 2. Create First Developer Account

Run locally with your project's `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (never commit these keys):

```bash
SUPABASE_URL=https://YOUR_REF.supabase.co SUPABASE_SERVICE_ROLE_KEY=YOUR_KEY \
  node seed/seed_developer_supabase.mjs dev1 "Lead Developer" "ChangeMe1234!"
```

## 3. Configure & Deploy Website on Vercel

1. Connect this repository to your Vercel project (**Settings → Git**).
2. Set **Root Directory** to `.` (repository root), **Build Command** to `npm run build`, and **Output Directory** to `dist`.
3. Configure **Environment Variables** in Vercel:
   - `VITE_SUPABASE_URL` = `https://YOUR_REF.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = `your-anon-key`
   - `VITE_GDRIVE_UPLOAD_URL` = `https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec`
4. Verify locally before pushing:

```bash
npm ci && npm run build
```

## 4. Google Drive Apps Script Setup

1. Create a project at [script.google.com](https://script.google.com) and paste `scripts/google_drive_gallery_script.gs`.
2. Add `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and optional `FOLDER_ID` / `ADMIN_READ_KEY` in **Script Properties**.
3. Deploy as a **Web app** (**Execute as:** `Me`, **Who has access:** `Anyone`) and copy the `/exec` URL to `VITE_GDRIVE_UPLOAD_URL`.

## 5. Pre-Event Checklist & Database Backups

- Verify the `gallery` Storage bucket is public-read and admin-write only.
- Export the Supabase database daily from **Database → Backups** (or `pg_dump`) during the festival.
- Keep the Supabase project active (or upgrade to Pro) to avoid free-tier inactivity pausing.
