# Creative Juniors LMS — Vercel + Supabase Beta Deployment Guide

Follow these 4 quick steps to connect your live **Supabase** database (`iterborxprtpvtphuprz.supabase.co`) and publish the beta on **Vercel**.

---

## Step 1 — Connect `.env.local` to Your Live Supabase Project

Replace the local PGlite lines in `.env.local` with your real Supabase values (from **Supabase Dashboard → Connect** and **Project Settings → API Keys**):

```env
# 1. Supabase Transaction Pooler (port 6543) — used by the Next.js app
DATABASE_URL=postgresql://postgres.iterborxprtpvtphuprz:[YOUR-DB-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?sslmode=require

# 2. Supabase Session Pooler / Direct (port 5432) — used by Drizzle migrations
DIRECT_DATABASE_URL=postgresql://postgres.iterborxprtpvtphuprz:[YOUR-DB-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?sslmode=require

# 3. Private Supabase Storage (1 GB free tier)
NEXT_PUBLIC_SUPABASE_URL=https://iterborxprtpvtphuprz.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_DJQ0Y_SzlVFvUJM6GCsmJw_xofPwM6_
SUPABASE_SECRET_KEY=sb_secret_[YOUR-SECRET-KEY]
SUPABASE_STORAGE_BUCKET=student-submissions

# 4. Admin Beta Login (NO Google Cloud OAuth required!) + Cron Secret
BOOTSTRAP_ADMIN_EMAIL=admin@creativejuniors.com
BOOTSTRAP_ADMIN_PASSWORD=ChooseAStrongPassword123
CRON_SECRET=[RUN: npm run gen:secret]
```

Then in **Supabase Dashboard** (30 seconds):
1. **Storage → New Bucket**: Create a **private** bucket named `student-submissions` (`Public bucket` = **OFF**).
2. **Project Settings → Data API**: Turn **Enable Data API** **OFF** (child safety — prevents direct anon-key reads).

---

## Step 2 — Push Schema & Seed Your Live Supabase Database

Run these 3 commands from `d:\LMS CRJ`:

```powershell
npm run db:migrate
npm run db:seed
npm run check:beta
```

Confirm `npm run check:beta` prints `✓` for **Supabase Postgres**, **5 applied migrations**, **8 badges**, **Allowlist seeded**, and **private bucket `student-submissions`**.

---

## Step 3 — Push Code to GitHub & Import into Vercel

```powershell
git push -u origin main
```

1. Open [vercel.com/new](https://vercel.com/new) → Import **`azmainofficial/CJS-LMS`**.
2. Add these **Environment Variables** in Vercel (**do NOT add `LOCAL_DEV_AUTH`**):
   - `DATABASE_URL` (Supabase port `6543` pooled URI)
   - `DIRECT_DATABASE_URL` (Supabase port `5432` direct/session URI)
   - `NEXT_PUBLIC_SUPABASE_URL` (`https://iterborxprtpvtphuprz.supabase.co`)
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY`
   - `SUPABASE_STORAGE_BUCKET` (`student-submissions`)
   - `AUTH_SECRET` (generate fresh with `npm run gen:secret`)
   - `AUTH_URL` (`https://<your-vercel-domain>.vercel.app`)
   - `NEXT_PUBLIC_APP_URL` (`https://<your-vercel-domain>.vercel.app`)
   - `AUTH_GOOGLE_ID` & `AUTH_GOOGLE_SECRET`
   - `BOOTSTRAP_ADMIN_EMAIL` (your real Google email)
   - `CRON_SECRET` (generate with `npm run gen:secret`)
   - `APP_TIMEZONE` (`Asia/Dhaka`)
3. Click **Deploy** (Vercel automatically uses `vercel.json` → Singapore region `sin1` + daily `/api/cron/storage-cleanup` cron).

---

## Step 4 — Update Google OAuth Redirect URI & Verify Beta

1. In **Google Cloud Console → APIs & Services → Credentials → your OAuth 2.0 Web Client**:
   - Add Authorized JavaScript origin: `https://<your-vercel-domain>.vercel.app`
   - Add Authorized redirect URI: `https://<your-vercel-domain>.vercel.app/api/auth/callback/google`
2. Open `https://<your-vercel-domain>.vercel.app/api/health` → confirm `{ "ok": true, "db": "connected", "storage": "supabase" }`.
3. Sign in with your Bootstrap Admin Google account at `/sign-in`, invite your first teacher & pilot students on `/admin/allowlist`, and publish your first course!
