# M3ALLEM MAROC (معلم المغرب) — Setup, Supabase & Deployment Guide

## 1. Architecture Overview
M3ALLEM MAROC is built with:
- **Frontend**: React 19 + TypeScript + Tailwind CSS v4 + Vite (Bilingual Arabic RTL primary & French LTR secondary).
- **Backend API**: Express (`server.ts`) with server-side authentication (`scrypt` password hashing, HMAC-SHA256 Bearer tokens), rate limiting, strict image upload validation (MIME + magic bytes + 2MB cap), and server-side subscription ranking.
- **Database**:
  - **Local Preview & Self-Hosted**: Built-in SQLite (`data/m3allem.db` via `better-sqlite3`) automatically initialized and seeded with all 12 Moroccan regions, 28 cities, 17 professions, 3 plans, and clearly labeled DEMO profiles.
  - **Production Cloud (Supabase)**: Full PostgreSQL schema, Row Level Security (RLS), triggers, and Storage buckets provided in `/supabase/schema.sql`.

---

## 2. Supabase Setup Instructions
1. Create a new project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in your Supabase Dashboard and execute the full contents of `/supabase/schema.sql`.
   - Creates all 11 tables: `users`, `artisans`, `professions`, `regions`, `cities`, `plans`, `subscriptions`, `payments`, `reviews`, `reports`, `admin_settings`.
   - Enables RLS on every table so artisans can only edit their own profile/pending payments and only the verified owner admin can approve payments, change plans, and manage reference tables.
   - Creates storage buckets: `artisan-photos` (public read), `payment-proofs` (private, admin + uploader only), and `homepage-banners` (public read).
3. In **Project Settings -> API**, copy:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-side only, never prefix with `VITE_`).
4. Add those keys to your `.env` or deployment Secrets panel.

---

## 3. Single Owner Admin Authentication Setup (`hamid`)
- Admin credentials are **never** hardcoded in frontend JavaScript or TypeScript.
- Configure the owner account in server environment secrets:
  - `ADMIN_USERNAME=hamid`
  - `ADMIN_PASSCODE=<your-strong-password>` (for local dev you can set `hamid12`)
  - `SESSION_SECRET=<random-64-char-hex-string>`
- **First-Run Preview Claim**: If `ADMIN_PASSCODE` is not yet configured in environment secrets, visiting the Admin Portal (`/admin`) presents a one-time bootstrap form to claim the single `hamid` owner account by hashing your chosen password server-side with `scrypt`. Once claimed (or once `ADMIN_PASSCODE` is set in environment variables), bootstrap locks permanently.

---

## 4. Local Installation & Development
```bash
npm install
npm run dev
```
The server starts on `http://localhost:3000` with API routes under `/api/*` and Vite serving the React SPA.

---

## 5. Production Build & Deployment
```bash
npm run lint
npm run build
npm start
```
For Cloud Run / Docker / Node hosting:
- Ensure `NODE_ENV=production`, `PORT=3000`, `ADMIN_USERNAME`, `ADMIN_PASSCODE`, and `SESSION_SECRET` are set as server environment secrets.
- Mount persistent storage for `/data` and `/uploads` if running with local SQLite, or connect Supabase Storage & Postgres.
