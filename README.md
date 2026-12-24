# Kashi Yuva Mahotsav 2027 — AIU Youth Fest Web Portal (BHU, Varanasi)

Official web portal (**React + TypeScript + Vite**) for **AIU's 40th Inter-University North Central Zone Youth Festival 2026-27 (UNIFEST)** — **Kashi Yuva Mahotsav 2027 (काशी युवा महोत्सव)**, hosted at **Banaras Hindu University (BHU), Varanasi** (`6th–10th January 2027`), powered by **Supabase** and **Google Drive Apps Script**.

---

## Architecture & Features

- **Public-First Access (Zero Sign-Up):** Participants, contingents, and visitors open straight to **Home**. No registration, login, or tracking profile is required for attendees.
- **Kashi Brochure Design & Localization:** Deep Maroon (`#80181B`), Royal Indigo (`#233A7E`), Kashi Gold (`#D7B46B`), Vermilion (`#E85D22`), and Warm Parchment Cream (`#FBF4DC`) palette with `Playfair Display` + `Plus Jakarta Sans` + `Noto Sans Devanagari` fonts, **English / Hindi** runtime localization, and a **© Dean of Students, BHU** copyright dialog in the footer.
- **Official Festival Brochure (PDF):** Bundled web brochure ([`public/brochure/Kashi_Yuva_Mahotsav_2027_Brochure.pdf`](public/brochure/Kashi_Yuva_Mahotsav_2027_Brochure.pdf)) accessible directly from **Home** (**View Brochure** / **Download PDF**).
- **Adaptive Navigation:** Responsive bottom dock on mobile viewports and sidebar rail on desktop across **Home**, **Events**, **Venues**, **Notices** (with unread badge), and **Help**.
- **Events & My Schedule:** 27 events across `Music`, `Dance`, `Theatre`, `Literary`, and `Fine Arts` with rules, judging criteria, day filters, live performer schedule, **Save to My Schedule** (stored locally in the browser), and `.ics` calendar reminder export.
- **Venues & Brochure Campus Map:** 5 official BHU venues (`Swatantrata Bhawan`, `Pt. Onkar Nath Thakur Prekshagrih`, `Faculty Lounge, Faculty of Law`, `Faculty of Visual Arts`, `K N Udupa Auditorium`) with the BHU campus map from the brochure, verified Google Maps coordinates from brochure QR codes, campus gates, and travel routes.
- **Accommodation & Official Messages:** 12 BHU hostels with photos and Google Maps links (`src/pages/AccommodationPage.tsx`), plus official messages from AIU & BHU dignitaries (`src/pages/MessagesPage.tsx`).
- **Committee & Developer Team:** Ordered into **Key Office Bearers**, **Organising Committee Members**, **Core Committee**, and **Developer Team**.
- **Day-Wise Gallery & Home Carousel:** Auto-scrolling Home carousel for selected featured photos and a Day 1–5 filterable **Gallery** backed by Supabase `gallery_images` + Google Drive (`scripts/google_drive_gallery_script.gs`), with stale-while-revalidate `localStorage` caching, `sz=w800` thumbnails, and automatic day-wise file renaming (`Day_<day>_<yyyyMMdd_HHmmss>_<slug>.<ext>`).
- **Lost & Found:** Publicly accessible **Lost & Found** tab on **Home** where visitors can upload photos with mandatory description and contact details (`tel:` tap-to-call) to the connected Google Drive folder. Public visitors only see **Lost** items; **Found** items are visible only to signed-in staff.
- **BHU Emergency Contact Numbers:** Tap-to-call cards on both **Home** and **Help** for Chief Proctor Office BHU, B.H.U. Control Room, S.S.H. Emergency Ward, and Ambulance BHU, plus festival coordinator contacts and participating contingents directory.

---

## Staff Portal, Roles & Authentication

Staff sign in discreetly from **Help** or **Settings → Staff Login** using **Supabase Auth** (`@aiuBHU.internal` User ID; typing only the prefix before `@` auto-appends `@aiuBHU.internal`):

- **Roles (`public.staff.role`):**
  - `official`: Read everything and **post notices** only.
  - `organiser`: Manage events, performer schedules, venues & live statuses, notices, contingents, gallery uploads/sync, **CSV/XLSX Data Import + Undo**, and private **Participants** view.
  - `developer` / `super_admin`: Full superset + manage staff accounts/roles/disable state, configure Google Drive Web App URL (`app_config`), view `audit_log`, toggle `maintenanceMode`, and manage supported configuration.
- **Security Safeguards:**
  - Forced **Set new password** screen on first login (`mustChangePassword == true`).
  - 5 failed login attempts trigger a 15-minute client lockout; 12 hours of inactivity triggers automatic logout.
  - Disabled accounts are immediately signed out and blocked.
  - Row-Level Security (RLS) in `supabase/migrations/0001_schema.sql` and RPC safeguards in `0002_staff_rpcs_and_grants.sql` prevent demoting/disabling self or the last active super admin/developer.

---

## Google Drive Gallery & Lost & Found Setup

1. Open [script.google.com](https://script.google.com) → **New project** and paste [`scripts/google_drive_gallery_script.gs`](scripts/google_drive_gallery_script.gs).
2. In **Project Settings → Script Properties**, set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and optionally `FOLDER_ID` (defaults to auto-creating `Kashi_Yuva_Mahotsav_Gallery` in Drive) and `ADMIN_READ_KEY`.
3. Deploy as a **Web app** (**Execute as:** `Me`, **Who has access:** `Anyone`) and set `VITE_GDRIVE_UPLOAD_URL` (or configure the `/exec` URL in **Admin → Gallery**).

---

## Local Development & Production Build

Requires **Node.js 20+**:

```bash
cp .env.example .env   # Fill in Supabase & Google Drive URLs
npm ci
npm run dev            # Starts Vite dev server on http://localhost:3000
npm run build          # TypeScript check + production bundle in dist/
```

- [`vercel.json`](vercel.json) configures security headers and SPA rewrites (`/(.*) -> /index.html`) for `BrowserRouter` routes.

---

## Supabase & Staff Scripts

- Schema, RLS policies, RPCs, and migrations live under [`supabase/`](supabase/).
- Staff seeding & CLI helpers:
  - `seed/seed_developer_supabase.mjs`
  - `admin/supabase_create_staff.mjs`
- Sample CSV templates for bulk import live under [`samples/`](samples/).
- See [`DEPLOYMENT.md`](DEPLOYMENT.md) for Vercel & Supabase deployment instructions.
