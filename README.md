# Creative Juniors LMS

Interactive, story-driven, bilingual (Bengali & English) STEM learning platform for **Creative Juniors** students aged **8–14**.

Built by a solo founder (5–10 hrs/week, <\$20/month budget) for 200–500 students in Year 1, launching first with **Robotics for Juniors** and **IoT and Advanced Robotics Level 1**.

> **Binding architecture:** [`docs/08-v1-architecture-blueprint.md`](docs/08-v1-architecture-blueprint.md) defines the v1 schema, auth/activation flow, routes, env vars, and validation gates. Where older tracks differ, Track 08 wins.

---

## Documentation Tracks

| # | Track | File | Summary |
| :--- | :--- | :--- | :--- |
| **01** | Product Vision & Roadmap | [`docs/01-product-vision-and-roadmap.md`](docs/01-product-vision-and-roadmap.md) | Target users, pilot courses, budget/time constraints, 4-phase rollout |
| **02** | Story World & Narrative | [`docs/02-story-world-and-narrative.md`](docs/02-story-world-and-narrative.md) | Shared world, course regions, robot mascot, bilingual tone |
| **03** | Learning Loop & Curriculum | [`docs/03-learning-loop-and-curriculum.md`](docs/03-learning-loop-and-curriculum.md) | 5-step mission cycle, pause-point videos, quiz retries, teacher unlock |
| **04** | Avatars, Gamification & Economy | [`docs/04-avatars-gamification-and-economy.md`](docs/04-avatars-gamification-and-economy.md) | Layered 2D cartoon avatars, XP/coins/badges, batch leaderboard roadmap |
| **05** | Roles, Teacher & Parent Workflow | [`docs/05-roles-teacher-and-parent-workflow.md`](docs/05-roles-teacher-and-parent-workflow.md) | Admin/Teacher/Student permissions, mission form, class overview |
| **06** | AI Helper & Safety | [`docs/06-ai-helper-and-safety.md`](docs/06-ai-helper-and-safety.md) | Child safety, closed enrollment, Phase 4 AI guardrails |
| **07** | Technical Architecture & Infra | [`docs/07-technical-architecture-and-infra.md`](docs/07-technical-architecture-and-infra.md) | Next.js + Neon PostgreSQL + Auth.js + R2 stack overview |
| **08** | **v1 Architecture Blueprint (binding)** | [`docs/08-v1-architecture-blueprint.md`](docs/08-v1-architecture-blueprint.md) | Full v1 schema, database sessions, activation, routes, env, milestones M0–M8 |

---

## Current Status

- [x] **Product, Story & Technical Q&A** (tracks 01–07)
- [x] **Architecture & Database Schema Blueprint** (track 08)
- [x] **M0–M1 — Scaffold, Auth, Allowlist, RBAC, i18n & 100% Local Dev Mode** (`PGlite` + local dev sign-in)
- [x] **M2 — Admin Setup** (allowlist, users, courses, batches, enrollments)
- [x] **M3 — Mission Authoring** (teacher workspace, 5-step bilingual mission editor, student preview, publish seeding)
- [x] **M4 — Student Core Loop** (dashboard, story map + list view, YouTube soft-lock pause player, shuffled quiz with mascot hints)
- [x] **M5 — Submissions & Teacher Review** (photo upload + private media delivery, atomic approval + XP + next-chapter unlock, notifications)
- [x] **M6 — Rewards & Avatar Basics** (layered 2D cartoon `AvatarRenderer`, `/student/avatar` picker, milestone badge evaluator, teacher `awardBadge`, unlock celebration)
- [x] **M7 — Teacher Class Overview & Attendance** (batch "Needs Attention" box, visual roster with manual unlock + badge award + mark absent, `Asia/Dhaka` attendance grid)
- [x] **M8 — Hardening & Pilot Content** (allowlist self-lockout guard, bilingual error/loading boundaries, `db:seed:pilot` for both pilot courses, full 6-gate validation)

---

## Stack (v1)

| Layer | Implemented in this repo |
| :--- | :--- |
| **Framework** | Next.js 16.5 (App Router, Turbopack, `src/proxy.ts`) + React 19 + TypeScript |
| **UI** | Tailwind CSS v4 + shadcn/ui (Base UI preset) + lucide-react + Framer Motion |
| **Bilingual (EN/BN)** | `next-intl` 4, cookie toggle (`NEXT_LOCALE`) through a Server Action, no URL prefix, EN/BN parity gate + Vitest + `tsc` |
| **Fonts** | `Nunito` (EN, preloaded) + `Noto_Sans_Bengali` (BN, `preload: false`, `display: swap`) |
| **Database** | Drizzle ORM + `postgres.js` → Neon Postgres (any Postgres via `DATABASE_URL`); migrations in `drizzle/` |
| **Auth** | Auth.js v5 (`next-auth@beta`) Google Sign-In only, **database sessions** via `@auth/drizzle-adapter`, closed-enrollment allowlist |
| **DAL / RBAC** | `src/lib/dal.ts`: `getSessionUser`, `requireUser`, `requireRole`, `requireTeacherBatch`, `requireTeacherCourse`, `requireStudentBatch` |
| **Uploads** | Cloudflare R2 presign helper (`src/lib/r2.ts`) for private photos — **not wired to routes yet** |
| **Explicitly out of v1** | Python/FastAPI, coins/shop, leaderboard, parent reports, AI helper, WhatsApp, simulators, video uploads (`UPLOAD_VIDEO_ENABLED=false`) |

---

## Getting Started

```powershell
# 1. Install dependencies
npm install

# 2. Configure environment
Copy-Item .env.example .env.local
# Fill in .env.local:
#   DATABASE_URL          -> Neon Postgres connection string (or any Postgres)
#   AUTH_SECRET           -> run `npm run gen:secret`
#   AUTH_URL              -> http://localhost:3000
#   AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET
#                            Google Cloud OAuth 2.0 Web client
#                            Authorized JavaScript origin: http://localhost:3000
#                            Authorized redirect URI:      http://localhost:3000/api/auth/callback/google
#   BOOTSTRAP_ADMIN_EMAIL -> founder's Google email (first allowlisted admin)
#   R2_*                  -> Cloudflare R2 credentials (needed only for uploads)

# 3. Apply schema (SQL migration is committed in drizzle/)
npm run db:migrate              # or try it on a scratch DB: npm run db:push

# 4. Seed badge catalog + bootstrap admin allowlist entry
npm run db:seed

# 5. Start developing
npm run dev                     # http://localhost:3000
```

With no database configured, `npm run build`, `npm run typecheck`, `npm run lint`, `npm run test`, and `npm run check:i18n` still pass.

### Environment Variables

See [`.env.example`](.env.example) for the documented list:

`DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `NEXT_PUBLIC_APP_URL`, `APP_TIMEZONE`, `BOOTSTRAP_ADMIN_EMAIL`, `UPLOAD_VIDEO_ENABLED`, `MAX_PHOTO_BYTES`, `TARGET_PHOTO_BYTES`, `MAX_PENDING_MEDIA_PER_STUDENT`.

### Scripts

| Script | Purpose |
| :--- | :--- |
| `npm run dev` / `build` / `start` | Dev server / production build / serve |
| `npm run typecheck` | `tsc --noEmit` (also checks EN/BN message keys) |
| `npm run lint` | ESLint |
| `npm run test` / `test:watch` | Vitest unit tests |
| `npm run check:i18n` | EN ↔ BN key/placeholder/empty-value parity gate |
| `npm run db:generate -- --name <name>` | Generate a Drizzle SQL migration from `src/db/schema/` |
| `npm run db:migrate` | Apply committed migrations |
| `npm run db:push` | Push schema directly (dev convenience) |
| `npm run db:check` | `drizzle-kit check` (migration consistency) |
| `npm run db:studio` | Open Drizzle Studio |
| `npm run db:seed` | Idempotent seed: badge catalog + `BOOTSTRAP_ADMIN_EMAIL` allowlist admin |
| `npm run gen:secret` | Generate a random `AUTH_SECRET` |

### Validation Gates (blueprint §9)

```powershell
npm run typecheck
npm run lint
npm run check:i18n
npm run test
npm run db:check
npm run build
```

---

## Auth & Access Model (as built)

1. **Closed enrollment.** Only Google Sign-In. `callbacks.signIn` checks `allowlist_entries` by `lower(email)` with `status <> 'revoked'`, rejects `email_verified === false`, and rejects existing users with `is_active = false`. Denied sign-ins return to `/sign-in?error=AccessDenied` with a bilingual message.
2. **Database sessions (D9).** Auth.js stores sessions through `DrizzleAdapter(getDb(), { usersTable, accountsTable, sessionsTable, verificationTokensTable })`. NextAuth is lazily initialised per request so the build needs no env vars.
3. **First-request activation.** `resolveActiveUser()` in `src/lib/auth/activation.ts` reads the user fresh on every request. When `activated_at` is null it runs one transaction: copies `role`/`display_name` from the allowlist entry, marks the entry `accepted`, and for students with `default_batch_id` creates the enrollment + seeds `student_mission_state` (lowest published mission `available`, others `locked`, `ON CONFLICT DO NOTHING`).
4. **Revocation.** A revoked allowlist entry or `is_active = false` user is rejected on the next request and their `sessions` rows are deleted. Role changes likewise apply on the next request.
5. **DAL is the boundary.** `src/proxy.ts` only redirects requests without a session cookie away from `/student`, `/teacher`, `/admin`; every page and Server Action calls `require*` from `src/lib/dal.ts`.
6. **Bootstrap admin.** `npm run db:seed` adds/re-roles `BOOTSTRAP_ADMIN_EMAIL` as an allowlisted `admin` — the only way the first account can exist. The admin UI for managing the allowlist and teachers arrives in M1+.

### Routes

| Route | Status |
| :--- | :--- |
| `/` | Role-aware redirect: `/student`, `/teacher`, `/admin`, or `/sign-in` |
| `/sign-in` | Bilingual Google sign-in page + `AccessDenied` / generic error messages |
| `/pending` | "Not on the list yet?" help page for students/guardians |
| `/student`, `/teacher`, `/admin` | Protected skeleton landing per role (account info + sign out) |
| `/api/auth/[...nextauth]` | Auth.js handlers |

Old scaffold routes (`/login`, `/dashboard`) were removed.

---

## Project Structure

```text
docs/                          Track specifications 01–08
drizzle/                       Generated SQL migrations + meta (committed)
scripts/
  seed.ts                      Bootstrap admin allowlist + badge catalog (idempotent)
  check-i18n.ts                EN ↔ BN key/placeholder/empty parity gate
src/
  proxy.ts                     Next 16 proxy — cookie-presence redirects only (UX)
  auth.ts                      Lazy NextAuth(): DrizzleAdapter, database sessions, Google, allowlist callback
  auth.config.ts               Shared edge-safe subset (pages)
  app/
    layout.tsx                 <html lang={locale} dir="ltr">, fonts, NextIntlClientProvider, header
    page.tsx                   Role-aware redirect
    globals.css                Tailwind v4 theme + BN font rule
    not-found.tsx              Bilingual 404
    (auth)/sign-in/page.tsx    Google CTA + allowlist error states
    (auth)/pending/page.tsx    "Not on the list yet?" help
    (student)/student/page.tsx Protected student landing
    (teacher)/teacher/page.tsx Protected teacher landing
    (admin)/admin/page.tsx     Protected admin landing
    api/auth/[...nextauth]/route.ts
  actions/
    auth.ts                    signInWithGoogleAction / signOutAction
    locale.ts                  setLocaleAction (writes NEXT_LOCALE cookie)
  components/
    layout/                    SiteHeader, LanguageToggle, RoleHome
    motion/fade-in.tsx         Framer Motion entrance animation
    ui/button.tsx              shadcn/ui Button (Base UI)
  db/
    index.ts                   Lazy postgres.js + Drizzle client (`getDb()`)
    schema/                    enums, auth, allowlist, curriculum, progress, rewards, system
    seed-data/                 badges.ts (8 badges), avatar-catalog.ts
  i18n/
    config.ts                  Locales, cookie name, default locale
    request.ts                 Cookie → Accept-Language → en
  lib/
    dal.ts                     getSessionUser / requireUser / requireRole / require*Batch / requireTeacherCourse
    rbac.ts                    roleHome()
    auth/activation.ts         Allowlist → user activation transaction + revocation checks
    levels.ts                  D8 triangular XP curve (L2=100, L3=300, L4=600, L5=1000)
    missions.ts                seedMissionStatesForCourse() — idempotent mission unlock seeding
    validation/avatar.ts       Zod AvatarConfig + DEFAULT_AVATAR
    i18n.ts                    formatNumber / formatDate (bn-BD numerals, Asia/Dhaka)
    r2.ts                      Private R2 presign helper (photos, 5-min upload TTL, 60-s read TTL)
    email.ts                   normalizeEmail()
    env.ts                     requireEnv / optionalEnvNumber (server-only)
    utils.ts                   cn()
  messages/                    en.json, bn.json (typed via next-intl augmentation)
  types/                       next-auth & next-intl augmentations
drizzle.config.ts              Drizzle Kit config (loads .env.local, then .env)
vitest.config.mts              Vitest config (`@/` alias)
```

---

## Schema & Domain Notes

- **All v1 tables exist now** (blueprint §5): `users`, `accounts`, `sessions`, `verification_tokens`, `allowlist_entries`, `courses`, `batches`, `enrollments`, `missions`, `theory_videos`, `pause_points`, `quizzes`, `quiz_questions`, `student_mission_state`, `video_progress`, `pause_point_answers`, `quiz_attempts`, `submissions`, `submission_media`, `attendance`, `xp_events`, `badges`, `student_badges`, `notifications`, `audit_log`.
- **Partial unique index** `allowlist_email_active_uq` on `lower(email) WHERE status <> 'revoked'` lets a revoked email be re-invited. Seed/invite code must select the active row first, never `ON CONFLICT (email)`.
- **Levels (D8):** `xpForLevel(level) = 50 · (level − 1) · level` → L2 = 100, L3 = 300, L4 = 600, L5 = 1000. Covered by `src/lib/levels.test.ts`.
- **Uploads (D3/D4):** photos only in v1 (`image/jpeg`, `image/png`, `image/webp`; server hard cap 5 MB, target ≤ 1 MB after client + server re-encode; ≤ 3 per submission; ≤ 10 pending per student; keys `pending/{studentId}/{mediaId}` → `submissions/{studentId}/{mediaId}.jpg`). The helper is not yet exposed through any route.
- **Pause points & quizzes:** `correct_index` is stored server-side only and must never be sent to the browser; grading happens in Server Actions. Publish invariants are documented in blueprint §5.6 for M2/M4.
- **`cacheComponents` is disabled** in `next.config.ts` because next-intl cookie locale switching is not yet reliable with it; the app is dynamic anyway.
- **Secrets:** `.env.local` is gitignored; only `.env.example` is committed.

### Not Yet Live-Verified

The scaffold has been verified with `typecheck`, `lint`, `check:i18n`, unit tests, `drizzle-kit check`, a zero-env production build, and a headless-Chrome smoke test of `/`, `/sign-in`, `/pending`, `/student|/teacher|/admin` redirects, 404, locale toggle, and Auth.js providers. The **live database path** (migration apply, `db:seed`, Google OAuth round-trip, activation transaction, database sessions) has not been executed yet because no `DATABASE_URL`/Neon database or Google OAuth credentials exist in this environment.
