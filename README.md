# Kashi Yuva Mahotsav 2027 — Static Website & PWA

Official website for **Kashi Yuva Mahotsav 2027** — AIU's 40th Inter-University North Central Zone Youth Festival (UNIFEST), hosted by **Banaras Hindu University (BHU), Varanasi**, **6–10 January 2027**.

Built as a **plain static site** using HTML, CSS, and vanilla JavaScript (ES modules) with **no build step, no npm, no React, no TypeScript, no Vite, and no CDN scripts**.

## Features

- **Public festival guide** (clean-URL single-page app via History API, with legacy `#/` redirect support):
  - Home with responsive uncropped banner (`images/banner-desktop.webp` on desktop, `images/banner-mobile.webp` on mobile), brochure PDF view/download, quick-access tiles, dignitary messages preview, and official contacts
  - Events (search, category chips, day filter, saved events, rules, judging criteria, venue link, `.ics` calendar export with `TZID=Asia/Kolkata`)
  - Venues (campus map, venue details, coordinator, facilities, Google Maps embed & directions)
  - Notices (pinned first, type filters, mark all read, unread badge)
  - Gallery (day filters, Google Drive feed merge, accessible lightbox modal)
  - Lost & Found (client-side compressed image submission, organiser moderation, masked phone numbers publicly)
  - Accommodation (11 BHU hostels with Google Maps links)
  - Help (official contacts, BHU emergency numbers, EN/HI FAQ accordions)
  - Committee, Rules & Info, About Fest, Official Messages
  - Settings (English/Hindi toggle, My Schedule with `.ics` export, My Contingent selector, PWA install button, Privacy Policy)
- **Staff Admin Console (`/admin`)**:
  - Connects directly to Supabase Auth & PostgREST via `fetch` (session stored only in `sessionStorage`, 12-hour inactivity auto-logout, 5-attempt 15-minute lockout)
  - Role-gated tabs: Notices, Events, Venues, Gallery upload, Lost & Found moderation, Contacts & Drive URL, Staff account RPCs (`create_staff_account`, `reset_staff_password`, `delete_staff_account`), and Audit Log
- **Installable Offline-First PWA**:
  - `manifest.webmanifest`, self-hosted WOFF2 fonts (`fonts/`), inline SVG icon sprite (`js/icons.js`), versioned service worker (`sw.js`), and `offline.html` fallback
  - Strict zero-`unsafe-inline` Content Security Policy configured in `vercel.json`

## Configuration (`js/config.js`)

Edit `js/config.js` to connect live backends (these are **public** client values; **never** put a `service_role` key in any file):

```js
export const SUPABASE_URL = '';
export const SUPABASE_ANON_KEY = '';
export const DRIVE_UPLOAD_URL = '';
export const INTERNAL_EMAIL_DOMAIN = 'aiuBHU.internal';
```

When left empty, the site runs cleanly using the bundled JSON files in `data/`.

## Local Preview

Serve the repository root over HTTP (service workers require `localhost` or HTTPS):

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Deploying on Vercel

- **Framework Preset:** `Other`
- **Build Command:** *(leave empty)*
- **Output Directory:** `.`
- **Root Directory:** *(leave empty / repository root)*

## Testing Offline Mode & Install

1. Open `http://localhost:8000` (or the deployed HTTPS URL) in Chrome or Edge.
2. Open **DevTools → Application → Service Workers** and confirm `sw.js` is **Activated and running**.
3. Open **DevTools → Network** and toggle **Offline** (or switch off Wi-Fi), then reload the page and browse Home, Events, Venues, Notices, Rules, Accommodation, and Help — all bundled data, fonts, and banners remain available offline.
4. Click the **Install App** button on Home/Settings or the browser address-bar install icon. On iPhone/iPad Safari, tap **Share → Add to Home Screen**.

## Quality, Tests & Operations

- **Unit tests (zero dependencies):** `node --test tests/*.test.mjs` (`tests/utils.test.mjs`, `tests/i18n.test.mjs`, `tests/events.test.mjs`)
- **CI checks:** `.github/workflows/ci.yml` (runs tests, JSON validation, syntax checks, service worker precache check, and forbidden-pattern checks)
- **Type checking & linting configs:** `jsconfig.json`, `.editorconfig`, `eslint.config.mjs` (JSDoc `// @ts-check` in `js/utils.js`, `js/api.js`, `js/store.js`)
- **SEO & error files:** `robots.txt`, `sitemap.xml`, `404.html`, `favicon.ico`, `privacy.html`
- **Operations runbook:** [docs/RUNBOOK.md](docs/RUNBOOK.md)

