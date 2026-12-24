# Operations Runbook — Kashi Yuva Mahotsav 2027

This runbook documents environments, configuration, deployments, rollbacks, Supabase backup/restore, key rotation, and incident response for the static site (`https://youthfestbhu.vercel.app`).

## 1. Environments

| Environment | URL / Host | Branch | Purpose |
| --- | --- | --- | --- |
| Local | `http://localhost:8000` (or preview server on port `3000`) | any | Development, offline SW testing, unit tests |
| Staging | Vercel Preview URLs (`*-*.vercel.app`) | PR / feature branches (e.g. `clean-urls`) | Pre-production review |
| Production | `https://youthfestbhu.vercel.app` | `main` | Public festival website |

## 2. Configuration (`js/config.js`)

Because this site has **no build step** (no Vite, no npm build, Vercel environment variables are not injected), runtime settings live directly in `js/config.js`:

- `SUPABASE_URL` — Public Supabase project URL (`https://<ref>.supabase.co`).
- `SUPABASE_ANON_KEY` — Public anon/publishable key (protected by Row Level Security).
- `DRIVE_UPLOAD_URL` — Deployed Google Apps Script Web App URL (empty string disables Gallery upload & Lost & Found submission).
- `INTERNAL_EMAIL_DOMAIN` — Internal staff login domain (`aiuBHU.internal`).

**Security rule:** Never place a Supabase `service_role` key, database password, or private API secret in `js/config.js` or any repository file. See [DEPLOYMENT.md](../DEPLOYMENT.md) for initial setup and verification.

## 3. Deployment & Rollback

### Deploy
1. Run checks locally: `node --test tests/*.test.mjs` and verify all CI checks pass.
2. Push to a feature branch first to verify on a Vercel **Preview** deployment.
3. Merge/push to `main` to deploy to **Production**. Vercel uses:
   - Framework Preset: `Other` (`"framework": null`)
   - Install Command: *(empty)*
   - Build Command: *(empty)*
   - Output Directory: `.`

### Rollback
1. Open the Vercel dashboard → **Deployments**.
2. Locate the last known-good production deployment.
3. Open its menu (`⋯`) → **Promote to Production**.
4. If the issue involved cached static assets, bump `SHELL_CACHE` in `sw.js` in a follow-up commit so returning browsers pick up the updated shell immediately.

## 4. Supabase Backups & Restore

1. Enable **Point-in-Time Recovery (PITR)** or **Daily Backups** in Supabase Dashboard → **Database → Backups**.
2. Before major schema or bulk event updates, export a manual SQL snapshot via `supabase db dump` or Dashboard SQL backup.
3. **Restore:** Use Supabase Dashboard → **Database → Backups → Restore**, verify Row Level Security policies from `supabase/setup_all.sql`, and test public read endpoints (`/rest/v1/events`, `/rest/v1/notices`, `/rest/v1/venues`) plus staff sign-in.

## 5. Key Rotation

### Supabase Anon Key / JWT Secret
1. Generate the replacement key in Supabase Dashboard → **Project Settings → API**.
2. Update `SUPABASE_ANON_KEY` in `js/config.js` on a branch, verify on Vercel Preview, and merge to `main`.
3. Bump `SHELL_CACHE` in `sw.js` (currently `kym-2027-v10`) so offline/installed PWAs update cleanly (online clients already fetch `/js/config.js` network-first).
4. Confirm old tokens are rejected and staff can sign in again.

### Google Apps Script URL
1. Deploy a new version of the Apps Script Web App if the endpoint or permissions change.
2. Update `drive_upload_url` in Supabase `app_config` (via Admin → Contacts) and/or `DRIVE_UPLOAD_URL` in `js/config.js`.

### Compromised Staff Account
1. In Admin → **Staff**, click **Disable** immediately (or delete via `delete_staff_account`).
2. Reset the password using **Reset** (12+ chars, letters + numbers).
3. Review Admin → **Audit Log** for unauthorized changes and revert if needed.

## 6. Incident Response Checklist

1. **Assess impact:** Confirm whether the issue affects public reads, staff admin, Google Drive gallery/Lost & Found, or static hosting.
2. **Verify fallback behavior:** If offline, confirm the offline banner appears with bundled data. If online and Supabase is unconfigured or unreachable, confirm schedule/notice pages accurately report bundled data (never claiming the user is offline).
3. **Mitigate quickly:**
   - Hosting/JS regression → Roll back in Vercel immediately.
   - Data error → Correct via Admin panel or restore from Supabase backup.
   - Security/account abuse → Disable affected staff account, rotate keys if leaked, check `audit_log`.
4. **Verify headers & CSP:** Confirm `vercel.json` still serves strict CSP, `X-Frame-Options: DENY`, and `X-Content-Type-Options: nosniff`.
5. **Communicate:** Post a pinned notice in Admin → **Notices** if schedule or service availability is affected.
6. **Post-incident note:** Record root cause, fix commit, and prevention steps.
