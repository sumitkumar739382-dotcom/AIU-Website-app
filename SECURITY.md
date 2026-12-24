# Security Policy — Kashi Yuva Mahotsav 2027 (AIU UNIFEST)

## Reporting a Vulnerability

If you discover a security issue in the festival website or backend configuration, please report it responsibly to:

- **Email:** [youthfest@bhu.ac.in](mailto:youthfest@bhu.ac.in) (include `[Security]` in the subject line)
- Please include steps to reproduce, affected URLs/pages, and any relevant screenshots or logs. Do not publicly disclose issues before they are reviewed and patched.

See also [`public/.well-known/security.txt`](public/.well-known/security.txt).

## Operations & Deployment Security Checklist

- **Enable RLS on every Supabase table:** Any new table created in `public` (or exposed schemas) must enable Row-Level Security (`alter table ... enable row level security;`) and define explicit policies in the **same migration**.
- **Never store secrets in `app_config`:** The `app_config` table is publicly readable by design. Only store non-sensitive configuration (such as banner notices, maintenance flags, or public Google Apps Script endpoint URLs). Never store API secrets, private keys, or service-role tokens there.
- **Enforce strong staff passwords:** All staff accounts and password resets must use **12+ characters** containing at least one letter and one digit (enforced by `public.create_staff_account` and `public.reset_staff_password`).
- **Harden Google Apps Script:** Keep `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and optional `FOLDER_ID` in **Script Properties** (never in source code), and redeploy the script after updating `scripts/google_drive_gallery_script.gs`.
- **Keep security headers enabled:** Preserve the CSP and hardening headers defined in [`vercel.json`](vercel.json).
