# Creative Juniors LMS — Version 1 (v1) Complete Project Summary

> **Status:** Version 1 Complete & Verified (All 6 Automated Quality Gates Passing)  
> **Target Audience:** Creative Juniors STEM students aged **8–14** (offline & online batches), Teachers, and Admin  
> **Languages:** 100% Bilingual — **English (`en`)** & **Bengali (`bn`)** (`863` synced translation keys)  
> **Operating Cost Target:** **\$0/month** in v1 (Vercel + Neon/VPS Postgres + Unlisted YouTube + Cloudflare R2 free tier; `< \$20/mo` scaled)

---

## 1. Executive Overview

**Creative Juniors LMS** is an interactive, story-driven, bilingual STEM Learning Management System built for Creative Juniors. It pairs a **playful, frosted liquid-glass Roblox-inspired 3D game world** for young learners with **calm, professional executive SaaS workspaces** for Teachers and Administrators.

### Core Product Pillars Achieved in v1
- **Shared Story World:** Every course is a story region (e.g., *Gear Valley — Robotics for Juniors*), every mission is a story chapter, and **Bibo** (a custom 3D robot companion) guides students through their adventure.
- **Complete 5-Step Learning Loop:** Physical Class → Story Intro → Unlisted YouTube Theory Video (with timestamped soft-lock checkpoints) → Unlimited-Retry Shuffled Quiz (with Bibo mascot hints) → Hands-On Project Photo/Text Submission → Teacher Approval, XP Reward & Automatic Next-Chapter Unlock.
- **Deep Expressive Avatar Studio:** 8 customization layers with **60+ items** (skin tones, expressions, hairstyles including Hijab, hair colors, STEM outfits, head gear, 3D back gear/jetpacks/wings/drones, and studio backdrops), rendered live in both **3D Roblox R6** and **2D layered SVG** across the entire platform.
- **Child Safety First (Ages 8–14):** Strictly closed enrollment via Admin-approved Google Sign-In allowlist, zero student-to-student chat or comments, EXIF/GPS-scrubbed private photo uploads, and role-scoped data access everywhere.
- **Zero-Cost Local & Cloud Architecture:** Runs 100% locally using embedded PGlite + local storage for testing, and switches cleanly to Neon/VPS PostgreSQL + Google OAuth + Cloudflare R2 via environment variables.

---

## 2. Tech Stack & Dependencies

| Layer | Technology | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Framework** | Next.js (App Router, Turbopack) | `16.5.3` | Full-stack React SSR, Server Actions, API routes |
| **UI Runtime** | React + React DOM | `19.3.1` | Server & Client Components |
| **Language** | TypeScript | `5.x` | End-to-end static type safety |
| **Database & ORM** | PostgreSQL + Drizzle ORM (`postgres.js`) | `0.45.4` | Portable relational DB (Neon free tier or VPS) |
| **Local Dev DB** | `@electric-sql/pglite` + `pglite-socket` | `0.6.3` | Zero-install local PostgreSQL server (`npm run db:local`) |
| **Authentication** | Auth.js v5 (`next-auth` + `@auth/drizzle-adapter`) | `5.0.0-beta.32` | Google OAuth gated by email allowlist + local dev mode |
| **Internationalization** | `next-intl` | `4.17.4` | Instant EN/BN switching with localized numbers & dates |
| **Styling & UI** | Tailwind CSS v4 + `@base-ui/react` + Lucide Icons | `4.3.3` | Frosted-glass Roblox UI (Student) + Executive SaaS (Staff) |
| **3D & Motion** | Three.js + Framer Motion + Sculta 3D (Rust) | `0.187.0` / `15.0.3` | 3D Floating Obby World, 3D Avatar Studio, Bibo `.glb`, animations |
| **Media & Storage** | `sharp` + AWS S3 SDK (Cloudflare R2) | `0.35.6` | EXIF/GPS scrubbing, WebP/JPEG re-encoding, private R2 uploads |
| **Validation & Tests** | Zod v4 + Vitest v5 | `4.6.7` / `5.1.2` | Schema validation & 52 automated unit tests |

---

## 3. Feature Breakdown by Role

### 3.1 Student Experience (`/student/*`) — Frosted Liquid-Glass Roblox Theme
Generic site navigation is replaced by a unified frosted-glass Game Top Bar (`StudentGameTopbar`) showing the Creative Juniors logo, adventure tabs, live Avatar + Level/XP bar, unread updates badge, `EN | বাংলা` toggle, Web Audio sound mute toggle, and Sign Out.

1. **Interactive 3D World & Story Map Hub (`/student` & `/student/courses/[slug]`)**
   - **3D World Mode (`WorldDiorama3D`):** Full-screen Three.js floating studded Roblox Obby islands with `PCFSoftShadowMap` real sunlight shadows, rainbow stepping-stone bridges with energy rails, holographic SpawnPad rings, the custom Sculta-generated **3D Bibo Robot** (`/models/bibo-robot.glb`), toy rocket, spinning windmill, bouncing cube pets, camera zoom/orbit controls, frosted ribbon-header 3D callout card, circular bottom stage selector bar, and mega glossy `▶ PLAY` button.
   - **2D Story Map Mode (`RobloxStoryMap`):** Isometric cloud board-game map powered by **6 studio-rendered 3D transparent WebP sprites** (`island-workshop`, `island-switch`, `island-citadel`, `trophy-bot`, `gear-tile`, `signpost`) connected by glossy isometric stepping tiles and volumetric clouds.
   - **List View Mode:** Fast, accessible linear chapter checklist fallback for low-bandwidth or mobile users.
   - **Badges & Celebrations:** Displays earned milestone and teacher-awarded badges with interactive confetti celebrations.

2. **5-Step Mission Experience (`/student/missions/[missionId]`)**
   - **Scroll-Linked Quest Progress Rail (`ScrollQuestTrack`):** Tracks all 5 mission steps visually as the student progresses.
   - **Step 1 — Story Intro:** Bilingual narrative chapter card with Bibo mascot guidance and student avatar.
   - **Step 2 — Theory Video (`YouTubePausePlayer`):** Privacy-enhanced unlisted YouTube embed (`youtube-nocookie.com`) with server-tracked watch heartbeats (`/api/progress/video`) and timestamped soft-lock checkpoint questions that prevent skipping ahead.
   - **Step 3 — Mission Quiz (`QuizRunner`):** Server-shuffled questions and options per attempt, unlimited retries, interactive Bibo mascot hints, pass-percentage enforcement, and daily anti-spam rate cap.
   - **Step 4 — Hands-On Class Build (`SubmissionPanel`):** Text description (1–2,000 chars) + up to multiple optional project photos (drag/upload → `sharp` EXIF-scrubbed re-encode → private storage). Supports teacher-requested revisions cleanly.
   - **Step 5 — Chapter Complete (`UnlockCelebration`):** Confetti + fanfare celebration modal displaying XP earned, marks/feedback, and direct launch to the next unlocked chapter.

3. **Expanded 8-Layer Roblox Avatar Studio (`/student/avatar`)**
   - **60+ Customization Options Across 8 Layers:**
     - **Skin Tones (10):** 8 diverse natural human tones + Classic OG Yellow + Cyber Mint (`Lv. 2`).
     - **Faces & Expressions (8):** Classic Smile, Playful Wink, Starry Eyes, Cool Smirk, Big Grin, Genius Focus, Cute Cat `:3`, Cyber Optics (`Lv. 2`).
     - **Hairstyles & Headwear (10) × Hair/Scarf Colors (10):** Classic Wave, Curly Puff, Neat Bob, Spiky Tech, Twin Buns, Side Sweep, High Ponytail, Twin Pigtails, **Cozy Hijab**, and Short Fade — tinted across 10 colors (including Frost Silver at `Lv. 2`).
     - **STEM Outfits (10):** Robotics Hoodie, Lab Coat, Space Jacket, Maker Overalls, Circuit Tee, Explorer Vest, Cyber Ninja, Solar Jacket, Astro Pilot, Champion Gold (`Lv. 3`).
     - **Head & Face Gear (9 + None):** Inventor Glasses, STEM Cap, Maker Headphones, Maker Goggles, Pixel Shades, Bibo Antenna, Coder Beanie, Holo AR Visor (`Lv. 2`), Circuit Crown (`Lv. 3`).
     - **3D Back Gear & Buddy (6 + None):** Maker Backpack, Rocket Jetpack, Hero Tech Cape, Cyber Wings (`Lv. 2`), Floating Mini-Bot Buddy (bobs beside shoulder!), Gear Shield (`Lv. 3`).
     - **Portrait & Studio Backdrops (8):** Sunny Sky, Robotics Lab, Deep Space, Sunset Glow, Neon Circuit, Gear Valley, Cotton Candy, Champion Gold (`Lv. 3`).
   - **Studio Interactive Controls:** 5 one-click starter presets (`Robo Builder`, `Space Cadet`, `Circuit Ninja`, `Lab Genius`, `OG Classic`), live 3D/2D toggle, **180° Front/Back flip** (auto-rotates to Back when browsing Back Gear), 4 emotes (`Wave`, `Jump`, `Spin`, `Dance`), `Randomize`, `Reset`, live HUD badge preview, and server-enforced XP-level unlocks (zero coins/shop in v1).

4. **Student Updates Center (`/student/notifications`)**
   - In-app feed for mission approvals (`+XP`), unlocked chapters, teacher revision requests, and newly awarded badges, with individual and bulk mark-as-read actions.

---

### 3.2 Teacher Workspace (`/teacher/*`) — Executive Teal Sidebar Portal
Replaced generic chrome with a clean neutral SaaS layout (`TeacherSidebarShell`): fixed `272px` desktop sidebar, mobile slide-over drawer, sticky 64px utility bar (`+ New Mission`, `EN | বাংলা`), live batches & courses lists, pending review count badge, and Admin Console shortcut (for admin users).

1. **Teacher Command Dashboard (`/teacher`)**
   - **4 Executive KPI Cards:** Pending Reviews, Enrolled Students, Active Batches, and Published/Total Missions.
   - **Pending Submissions Review Queue:** Prioritized queue with student avatars, batch tags, chapter info, and one-click `Review →` action.
   - **Active Class Batches Panel:** Direct links to Class Overview and Attendance for each assigned batch.
   - **Assigned Courses Grid:** Progress bars showing published vs. total missions, batch chips, and quick `Manage Missions` / `+ New Mission` CTAs.

2. **Bilingual Mission Authoring (`/teacher/courses/[courseId]/missions/*`)**
   - Step-by-step form for creating (`new`), editing (`edit`), and student-mode previewing (`preview`) chapters in both English and Bengali: story intro/outro, hands-on class build prompt, key takeaway, XP reward, optional milestone badge, unlisted YouTube URL (auto-extracted 11-char ID + duration) with timestamped pause points, and shuffled quiz builder with hints & pass threshold.
   - Draft/Publish lifecycle: publishing a mission seeds `student_mission_state` for enrolled batches cleanly.

3. **Batch Class Overview & Catch-Up Attendance (`/teacher/batches/[batchId]` & `/attendance`)**
   - **Needs Attention Box:** Highlights pending reviews, students with multiple failed quiz attempts, and latest class absences.
   - **Class Roster Actions:** View student avatars, chapter completion stats, XP/level, manually unlock the next chapter, award preset teacher badges (with optional note), or mark absent today.
   - **Date-Based Attendance Grid (`/attendance`):** Marks `present` or `absent` per date without locking missions (so absent students can catch up cleanly via video + submission).

4. **Submission Review Workspace (`/teacher/submissions/[submissionId]`)**
   - Displays student's text answer and authenticated private project photos (`/api/media/[mediaId]`), marks input (`0–100`), feedback textarea, and atomic **Approve & Unlock Next Chapter** (awards XP idempotently once + unlocks next chapter + notifies student) or **Request Revision** actions.

---

### 3.3 Admin Console (`/admin/*`) — Executive Violet Sidebar Console
Dedicated `AdminSidebarShell` (`#6D28D9` violet executive accent paired with `#009B85` teal accents) with fixed `272px` desktop sidebar, accessible native modal `<dialog>` mobile drawer, sticky 64px top bar (`+ Invite Email`, `EN | বাংলা`), live badge counters, quick course-region jumps, and one-click `Teacher Workspace` switch.

1. **Executive Command Dashboard (`/admin`)**
   - **5 Live KPI Cards:** Active Allowlist (with pending sign-in count), Active Users (with student/teacher split), Courses (with published missions count), Batches (with unassigned-teacher alerts), and Active Enrollments.
   - **Needs Attention & Readiness Panel:** Actionable list of batches missing a teacher and pending first-sign-in invites (with an emerald all-clear state when resolved).
   - **Quick Management 2×2 Modules**, **Courses & Regions Directory**, and **Recent Audit Activity Feed** (latest 6 `audit_log` events localized in EN & BN).
2. **Email Allowlist (`/admin/allowlist`):** Invite emails, set role (`admin`/`teacher`/`student`), set optional child display name (for guardian emails), assign default batch (auto-enrolls + unlocks Chapter 1 on first sign-in), copy sign-in link, edit pending invites, revoke access, or re-invite revoked emails.
3. **Users & Roles (`/admin/users`):** Edit display names, change roles (with self-demotion protection), and deactivate/reactivate accounts.
4. **Courses & Regions (`/admin/courses` & `/admin/courses/[courseId]`):** Create and edit bilingual courses, story region names, URL slugs, themes (`meadow`, `forest`, `ocean`, `space`, `lab`), and sort order.
5. **Batches & Enrollment (`/admin/batches`):** Create/rename class batches, assign teachers, and enroll or soft-remove students (preserving progress history).

---

## 4. Complete Route & API Map

### App Router Pages (`22` Pages + `3` Role Layouts)
| Area | Route | Purpose |
| :--- | :--- | :--- |
| **Root / Auth** | `/` | Role-aware redirect hub |
| | `/sign-in` | Bilingual Google Sign-In + Local Dev quick-switch (when enabled) |
| | `/pending` | Friendly wait screen for non-allowlisted / deactivated accounts |
| **Student** | `/student` | 3D World Diorama / 2D Story Map / List View adventure home |
| | `/student/courses/[slug]` | Course-scoped Story Map & 3D World |
| | `/student/missions/[missionId]` | 5-step mission runner (Story, Video, Quiz, Submission, Unlock) |
| | `/student/avatar` | 8-layer 3D/2D Roblox Avatar Studio |
| | `/student/notifications` | In-app updates & badge notifications |
| **Teacher** | `/teacher` | Executive teacher dashboard & review queue |
| | `/teacher/batches/[batchId]` | Batch overview, needs-attention alerts & roster controls |
| | `/teacher/batches/[batchId]/attendance` | Daily attendance & catch-up flagging |
| | `/teacher/courses/[courseId]/missions` | Course mission catalog & publish controls |
| | `/teacher/courses/[courseId]/missions/new` | Create new bilingual mission |
| | `/teacher/courses/[courseId]/missions/[missionId]/edit` | Edit mission, video checkpoints & quiz |
| | `/teacher/courses/[courseId]/missions/[missionId]/preview` | Live student-view mission preview |
| | `/teacher/submissions/[submissionId]` | Grade submission, approve/unlock, or request revision |
| **Admin** | `/admin` | Executive admin command center & audit feed |
| | `/admin/allowlist` | Closed-enrollment email allowlist manager |
| | `/admin/users` | Active/deactivated user directory & role manager |
| | `/admin/courses` | Bilingual course & story region list/creator |
| | `/admin/courses/[courseId]` | Edit course & inspect course batches |
| | `/admin/batches` | Batch creation, teacher assignment & student enrollment |

### HTTP API Routes (`4`) & Server Action Modules (`15`)
- **API Endpoints:**
  - `src/app/api/auth/[...nextauth]/route.ts` — Auth.js v5 OAuth & session handlers
  - `src/app/api/progress/video/route.ts` — Authenticated YouTube watch-progress heartbeat
  - `src/app/api/uploads/photo/route.ts` — Authenticated photo upload with magic-byte check & `sharp` EXIF/GPS scrub
  - `src/app/api/media/[mediaId]/route.ts` — RBAC-guarded private media streaming (owner student, batch teacher, or admin only)
- **Server Actions (`src/actions/` & `src/server/actions/`):**
  `auth`, `locale`, `allowlist`, `attendance`, `avatar`, `batches`, `courses`, `enrollments`, `missions`, `notifications`, `quizzes`, `rewards`, `submissions`, `users`, `video`.

---

## 5. Database Schema Overview (`21` Tables, `11` Enums)

Defined in `src/db/schema/` with strict PostgreSQL `CHECK` constraints, foreign keys, and partial unique indexes:

| Module | Tables | Key Integrity Guarantees |
| :--- | :--- | :--- |
| **`auth.ts`** | `users`, `accounts`, `sessions`, `verification_tokens` | Auth.js adapter tables + `role`, `display_name`, `xp`, JSONB `avatar`, `is_active` |
| **`allowlist.ts`** | `allowlist_entries` | Partial unique index `allowlist_email_active_uq` on `lower(email)` where `status <> 'revoked'` |
| **`curriculum.ts`** | `courses`, `batches`, `enrollments`, `missions`, `theory_videos`, `pause_points`, `quizzes`, `quiz_questions` | Fixed mission ordering (`course_id, position`), soft enrollment removal (`removed_at`), JSONB bilingual options with length checks |
| **`progress.ts`** | `student_mission_state`, `video_progress`, `pause_point_answers`, `quiz_attempts`, `submissions`, `submission_media`, `attendance`, `xp_events` | Idempotent `xp_events_once_uq` (`student_id, reason, ref_id`), unique attempt numbering, `0–100` marks check |
| **`rewards.ts`** | `badges`, `student_badges` | Stable badge `code`, `student_badges_once_uq` preventing duplicate badge awards |
| **`system.ts`** | `notifications`, `audit_log` | Indexed unread notifications & full admin/teacher action audit trail |

---

## 6. Security, Child Safety & Performance Hardening

### Security & Child Safety Controls
- **Closed Enrollment:** Google OAuth enforces fail-closed `email_verified` plus allowlist lookup; uninvited accounts cannot sign in.
- **Role & Resource Authorization (RBAC + IDOR Protection):** Every page and server action calls `requireRole(...)`; all 6 student mission endpoints enforce active-enrollment access via `hasStudentMissionAccess()`; `/api/media/[mediaId]` verifies exact ownership or assigned-batch teacher scope (blocking cross-course media access).
- **Concurrency & Anti-Tampering:** Atomic database transactions protect quiz submissions and review approvals from race conditions (TOCTOU); XP level unlocks on avatars are verified server-side in `updateAvatar()`.
- **Media Privacy:** Student photos are never stored in public buckets — `sharp` strips all EXIF/GPS location tags and re-encodes images cleanly before storing in private Cloudflare R2 (or `.local-data/uploads/` locally).
- **Transport & HTTP Headers (`next.config.ts`):** Strict `Content-Security-Policy` (dev-only `'unsafe-eval'` / `ws:` removed automatically in production), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, restrictive `Permissions-Policy`, production `Strict-Transport-Security`, `httpOnly` + `secure` locale cookie, and production PostgreSQL TLS (`src/db/index.ts`).

### 3D, Animation & Mobile Performance
- **Three.js GPU Hygiene:** Proper geometry/material disposal on unmount and hot-swaps (`disposeGroup`), `IntersectionObserver` + `document.visibilitychange` RAF loop pausing, mobile pixel-ratio cap (`1.5`), and WebGL fallback to 2D SVG.
- **Lightweight Assets:** Custom Sculta Rust-compiled `public/models/bibo-robot.glb` + 6 optimized WebP sprites in `public/story-map/` + offscreen voxel slice caching in `SpriteStackCanvas`.
- **Accessibility:** Respects `prefers-reduced-motion` globally via Framer Motion `<MotionConfig reducedMotion="user">` and Three.js motion guards; native `<dialog>` mobile drawer, keyboard skip links, `aria-current`, and WCAG-compliant contrast.

---

## 7. Automated Quality & Verification Summary

All 6 project quality gates pass cleanly:
1. **`npm run typecheck`** (`tsc --noEmit`) — **0 errors**
2. **`npm run lint`** (`eslint`) — **0 errors**
3. **`npm run test`** (`vitest run`) — **14 test files, 52/52 tests passed** (`admin`, `avatar`, `mission`, `badges-rules`, `dates`, `db-errors`, `email`, `levels`, `media-validation`, `quiz`, `slug`, `uuid`, `video-progress`, `youtube`)
4. **`npm run check:i18n`** — **863 translation keys**, 100% EN ↔ BN parity, zero empty strings
5. **`npm run db:check`** (`drizzle-kit check`) — schema consistent
6. **`npm run build`** (`next build` Turbopack) — production bundle compiles and prerenders cleanly

---

## 8. Local Development & Production Go-Live Checklist

### Running Locally (100% Self-Contained)
```powershell
# 1. Start local embedded PostgreSQL (PGlite on 127.0.0.1:5432)
npm run db:local

# 2. Push schema & seed initial badges + pilot data (in a second terminal)
npm run db:push
npm run db:seed
npm run db:seed:pilot

# 3. Start Next.js dev server (http://localhost:3000)
npm run dev
```

### Moving from Local Mode → Production Launch
1. **Database:** Provision a free **Neon PostgreSQL** project (or self-hosted VPS Postgres), set `DATABASE_URL` with `?sslmode=require`, and run `npm run db:migrate` (or `db:push`) + `npm run db:seed`.
2. **Auth:** Set `AUTH_SECRET` (`npm run gen:secret`), `AUTH_URL` / `NEXT_PUBLIC_APP_URL` to your production domain, configure **Google Cloud OAuth 2.0** (`AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, redirect URI `https://<domain>/api/auth/callback/google`), set `BOOTSTRAP_ADMIN_EMAIL`, and **remove/disable `LOCAL_DEV_AUTH`**.
3. **Private Photo Storage:** Create a private **Cloudflare R2** bucket and set `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, and `R2_BUCKET_NAME`.
4. **Deploy:** Deploy to Vercel (or Node VPS with `npm run build && npm run start`), verify sign-in as Bootstrap Admin, invite teachers & pilot students on `/admin/allowlist`, and publish your first two real courses (*Robotics for Juniors* and *IoT & Advanced Robotics Level 1*).

---

## 9. Planned Post-v1 Roadmap (Intentionally Deferred)

| Phase | Planned Capabilities |
| :--- | :--- |
| **Phase 2** | Learning-earned **Coin Economy & Avatar Shop**, expanded Teacher Gift Awards (bonus XP/items), custom illustrator art pack integration |
| **Phase 3** | **Per-Batch Leaderboard** (Top 5 + own rank, teacher toggleable) + Class Team Goals, read-only **Parent Progress Report Link** (no rank), Course Certificates, Interactive Mini-Activities (matching, sequencing, label-the-picture), Gentle Weekly Activity Bonus |
| **Phase 4** | **FastAPI Bilingual AI Helper** (Bibo mascot, lesson-scoped hints, logged conversations, daily limit), WhatsApp/SMS reminders, Evolving 3D Companion Robot upgrades, in-browser Block/Arduino/ESP32 simulators |
