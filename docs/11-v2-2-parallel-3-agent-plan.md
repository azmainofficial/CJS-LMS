# Creative Juniors LMS — v2.2 Parallel 3-Agent Execution Plan

> **Goal:** Run **3 coding agents simultaneously** on v2.2 with **zero git merge conflicts**, zero migration collisions, and 100% EN ↔ BN parity.
> **Scope:** Parent Progress Reports, Course Certificates, Toggleable Per-Batch Leaderboard, Class Team Goals, Preset Sticker Reactions, and Interactive Mini-Activities.
> **Status:** **Phase 2 complete (27 Dec 2026).** Phase 0 shared schema + migration `0004`, all 3 parallel Phase 1 tracks (Parents & Certificates, Safe Social & Goals, Mini-Activities), and the Phase 2 integration pass are done. All 6 gates pass (`typecheck`, `lint`, `test` 21 files / 125 tests, `check:i18n` 1302 keys EN ↔ BN, `db:check` + no-op `db:generate`, `build`); migrations `0000`–`0004` apply cleanly on a fresh PGlite DB. The 6 fragment files and `src/i18n/messages.ts` were merged and removed; `en.json`/`bn.json` are now the single catalog source.

---

## How Zero-Conflict Parallelism Works

```mermaid
flowchart TD
    P0["Phase 0 (DONE)<br/>Shared schema + migration 0004 + shared helpers"]
    P0 --> A1["Agent 1: Parents & Certificates<br/>Own files only"]
    P0 --> A2["Agent 2: Safe Social, Leaderboard & Goals<br/>Own files only"]
    P0 --> A3["Agent 3: Interactive Mini-Activities<br/>Own files only"]
    A1 --> P2["Phase 2 (Sequential, ~10 min)<br/>Merge i18n fragments, wire hooks/nav, run 6 gates"]
    A2 --> P2
    A3 --> P2
```

### Golden Rules for All 3 Agents (Prevents 100% of Conflicts)
1. **Never edit Phase 0 shared files during Phase 1:** `src/db/schema/*`, `drizzle/*`, `src/lib/rate-limit.ts`, `src/i18n/messages.ts`, `src/i18n/request.ts`, `src/types/next-intl.d.ts`, `next.config.ts`. All shared pieces are created once in Phase 0.
2. **Never edit `src/messages/en.json` or `src/messages/bn.json` directly** during Phase 1 — each agent writes only its own fragment files `src/messages/fragments/v22-agent{1,2,3}.{en,bn}.json` (already scaffolded as `{}` and already wired into the runtime + TS types via `src/i18n/messages.ts`, so `npm run typecheck` passes during Phase 1). Fragments are merged and deleted in Phase 2.
   - **Reserved top-level namespaces** (fragment spread is shallow — never reuse another agent's top-level key):
     - Agent 1 → `ParentReport`, `Certificates`
     - Agent 2 → `Community`, `BatchGoals`
     - Agent 3 → `MiniActivities`
   - EN and BN fragments must have **identical key sets** and matching `{placeholders}`.
3. **Never edit shared layout/nav files** (`student-game-topbar.tsx`, `teacher/batches/[batchId]/page.tsx`, `student/missions/[missionId]/page.tsx`, `server/actions/submissions.ts`) during Phase 1 — those wiring points happen in Phase 2.
4. **Hard Child-Safety Rules (Age 8–14):**
   - No free-text student-to-student chat or comments.
   - Parent report links **never show leaderboard rank**, show **no submission photos/videos**, show **no other students/batches**, store only SHA-256 hex token hashes, expire in 180 days, and are served with `noindex` + `no-referrer` (headers already set in `next.config.ts`).
   - Leaderboards are **batch-only**, **OFF by default**, and show **Top 5 + own rank** only.
   - No new `notification_type` enum values in v2.2 (do not insert new notification types).
5. **Repo conventions:** this is **Next.js 16 + React 19 + Zod 4 + Drizzle 0.45** — read the relevant guide in `node_modules/next/dist/docs/` before writing routes; `params`/`cookies()`/`headers()` are async; use `z.uuid()`, `isUuid()`, server actions returning `{ ok: true, ... } | { ok: false, error }`, and `writeAudit(tx, {...})`.

---

## Phase 0 — Pre-Flight Shared Schema & Contracts (COMPLETE — 27 Dec 2026)

### Locked shared files (created in Phase 0)
- `src/db/schema/enums.ts` — added `reaction_sticker` (`clap | rocket | bulb | robot | star | fire | trophy | heart`) and `mini_activity_kind` (`matching | sequencing | label_picture`), plus `ReactionSticker` / `MiniActivityKind` types.
- `src/db/schema/parents.ts` — `parentReportLinks`, `certificates` (+ inferred types).
- `src/db/schema/social.ts` — `batchSettings`, `teamGoals`, `studentReactions` (+ inferred types).
- `src/db/schema/activities.ts` — `miniActivities`, `miniActivityAttempts` (+ inferred types).
- `src/db/schema/system.ts` — added shared `rateLimits` table.
- `src/db/schema/progress.ts` — added index `xp_events_created_idx` for weekly leaderboard aggregation.
- `src/db/schema/index.ts` — exports all new tables.
- `drizzle/0004_v2_2_parents_social_certificates.sql` (+ snapshot + journal) — generated with `npm run db:generate`; verified to apply on a fresh PGlite DB.
- `src/lib/rate-limit.ts` + `src/lib/rate-limit.test.ts` — `consumeRateLimit(db, key, rule, now?)`, `buildRateLimitKey(scope, subject)`, `evaluateRateLimit(...)`, `RATE_LIMIT_RULES` (`stickerReactionDaily`: 20/day, `parentReportLookup`: 60/min, `certificateVerify`: 30/min).
- `src/i18n/messages.ts` — merges `en/bn` + the 6 fragment files for runtime and TS typing; `src/i18n/request.ts` + `src/types/next-intl.d.ts` now use it (revert in Phase 2).
- `src/messages/fragments/v22-agent{1,2,3}.{en,bn}.json` — empty `{}` placeholders. **Only the owning agent edits its own two files.**
- `next.config.ts` — `/report/:path*` and `/verify/:path*` override `Referrer-Policy: no-referrer` and send `X-Robots-Tag: noindex, nofollow` (report also `noarchive`).

### Schema actually created (all tables have FKs, cascade rules, checks and indexes)

| Table | Used By | Columns & constraints |
| :--- | :--- | :--- |
| `parent_report_links` | Agent 1 | `id`, `student_id` FK cascade, `batch_id` FK cascade **(link is scoped to one student+batch)**, `token_hash` unique + `char_length = 64` (lowercase hex SHA-256), `created_by` FK set null, `expires_at` (`> created_at`), `revoked_at`, `created_at` |
| `certificates` | Agent 1 | `id`, `student_id` FK cascade, `course_id` FK cascade, `serial` unique + CHECK `^CRJ-[0-9]{4}-[A-Z0-9]{6}$`, `issued_at`; unique `(student_id, course_id)` |
| `batch_settings` | Agent 2 | `batch_id` PK FK cascade, `leaderboard_enabled` default `false`, `reactions_enabled` default `true`, `updated_by` FK set null, `updated_at` |
| `team_goals` | Agent 2 | `id`, `batch_id` FK cascade, `title_en`/`title_bn` (1–160 chars), `target_chapters` CHECK `1..1000`, `completed_at`, `created_by` FK set null, `created_at`; index `(batch_id, created_at)` |
| `student_reactions` | Agent 2 | `id`, `batch_id` FK cascade, `from_student_id`/`to_student_id` FK cascade, `mission_id` FK cascade, `sticker` enum, `created_at`; unique `(from_student_id, to_student_id, mission_id)`; CHECK `from <> to`; indexes `(batch_id, created_at)`, `(to_student_id, mission_id)` |
| `mini_activities` | Agent 3 | `id`, `mission_id` FK cascade **UNIQUE (one activity per mission)**, `kind` enum, `title_en`/`title_bn` (1–160), `payload` JSONB, `position` default 0 (reserved), `created_at`, `updated_at` |
| `mini_activity_attempts` | Agent 3 | `id`, `activity_id` FK cascade, `student_id` FK cascade, `passed` default false, `attempts_count` CHECK `>= 0`, `completed_at`, `created_at`, `updated_at`; unique `(activity_id, student_id)` |
| `rate_limits` | All | `key` PK (hashed via `buildRateLimitKey`), `count` CHECK `>= 0`, `window_start`, `expires_at`; index on `expires_at` |

### Locked behavior contracts (resolves the Phase 0 analysis gaps)

**Shared**
- **Timezone:** all day/week boundaries use `APP_TIMEZONE` (default `Asia/Dhaka`). Reuse `todayInSchoolTimezone` from `src/lib/dates.ts`; a week starts **Monday 00:00 Asia/Dhaka**.
- **Rate limiting:** call `consumeRateLimit(db, buildRateLimitKey(scope, subject), RATE_LIMIT_RULES.<rule>)`. Scopes: `"reaction"`, `"report"`, `"verify"`. Client IP helper: first value of `x-forwarded-for` (split on `,`), else `x-real-ip`, else `"unknown"` — hash via `buildRateLimitKey`, never store raw IPs.
- **Audit actions:** `parent_report_link.create`, `parent_report_link.revoke`, `certificate.issue`, `batch_settings.update`, `team_goal.create`, `team_goal.delete`, `mini_activity.save`, `mini_activity.delete`.
- **Absent defaults:** missing `batch_settings` row ⇒ `leaderboardEnabled = false`, `reactionsEnabled = true`.

**Agent 1 — Parents & Certificates**
- **Scope:** a parent link is `(studentId, batchId)` and shows: student avatar/name, XP level, that batch's course progress (published chapters completed), quiz scores, approved teacher marks/feedback, that batch's attendance summary, all badges, certificates for that course, generated date. **Never**: leaderboard rank, other students/batches, emails, submission photos/videos.
- **Token:** 32 random bytes → base64url; store `sha256(raw)` as lowercase hex (64 chars) only; raw token returned **once** in the action result; URL path `/report/[token]`; TTL 180 days; multiple active links per student allowed (teacher revokes individually).
- **`generateParentReportLink(studentId, batchId)`** — RBAC `requireTeacherBatch(batchId)`; verify the student has a non-removed enrollment in that batch; audit `parent_report_link.create`.
- **`revokeParentReportLink(linkId)`** — load link, `requireTeacherBatch(link.batchId)`, set `revoked_at` if null, audit.
- **WhatsApp helper:** `buildWhatsAppShareUrl(phone, text)` strips non-digits; BD normalization: `01XXXXXXXXX` (11 digits) → `8801XXXXXXXXX`, `1XXXXXXXXX` (10 digits) → `8801XXXXXXXXX`, `8801…` unchanged; returns `https://wa.me/<digits>?text=<encoded>`.
- **Certificate eligibility:** course has **≥ 1 published mission** and the student has `student_mission_state.status = 'completed'` for **every** published mission of the course. `issueCourseCertificateIfEligible(writer, { studentId, courseId, actorId })` must accept a Drizzle **transaction or db handle** (Phase 2 calls it inside the approve transaction in `src/server/actions/submissions.ts`), be idempotent (unique `(student_id, course_id)` + `onConflictDoNothing`), retry serial collisions up to 5 times, and write audit `certificate.issue`. Serial alphabet excludes confusing chars (`I`, `O`, `0`, `1`), format must satisfy the DB CHECK.
- **`/verify/[serial]`:** trim + uppercase, regex-validate, rate-limit (`certificateVerify`), show only first name (first whitespace token of `displayName || name`), localized course title, issue date, serial — nothing else. Unknown/invalid → friendly not-found state.
- **Student certificates page** (`/student/certificates`): before listing, self-heal by running `issueCourseCertificateIfEligible` for the student's active enrollments' courses (best-effort).

**Agent 2 — Safe Social, Leaderboard & Team Goals**
- **Leaderboard metric:** **XP earned this week** = `SUM(xp_events.amount)` where `xp_events.created_at` is inside the current Monday-00:00-Asia/Dhaka week and the student has a non-removed enrollment in the batch. `sliceBatchLeaderboard(rows, ownStudentId, topN = 5)`: sort `weeklyXp` desc, tie-break `studentId` asc; return top 5 + own `{ rank, weeklyXp, inTop }`; own may be outside top 5; `own = null` if the student has no row.
- **Team goal progress:** count distinct `student_mission_state` rows for students with a non-removed enrollment in the batch, where `status = 'completed'`, `completed_at >= goal.created_at`, and the mission belongs to the batch's course. Multiple active goals allowed. `completed_at` is set (never cleared) when progress ≥ target. Provide `syncTeamGoalsForBatch(writer, batchId, now?)` in a **non-`"use server"`** module (e.g. `src/lib/social-server.ts`) so Phase 2 can call it inside the approval transaction; also call it from `createTeamGoal` and lazily on the community/teacher-goals page loads. **No whole-class badge in v2.2.**
- **Reactions:** fixed 8-sticker catalog matching the enum (`clap 👏, rocket 🚀, bulb 💡, robot 🤖, star ⭐, fire 🔥, trophy 🏆, heart ❤️`). `sendStickerReaction` checks: caller is an active student in `batchId`; recipient is an active (non-removed) student in the same batch; not self; `reactionsEnabled !== false`; mission is published and belongs to the batch's course; recipient has honestly completed that mission (`student_mission_state.status = 'completed'`); daily cap via `RATE_LIMIT_RULES.stickerReactionDaily` with key `buildRateLimitKey("reaction", `${studentId}:${todayInSchoolTimezone()}`)`; then **upsert** the sticker on `(from, to, mission)` (re-sending updates the sticker). No notifications.
- **`src/lib/social.ts` must stay pure/client-safe** (no `db`/`server-only` imports) because the community client components import the sticker catalog.

**Agent 3 — Interactive Mini-Activities**
- **One activity per mission** (`mini_activities_mission_uq`): `saveMissionMiniActivity` upserts by `missionId`.
- **RBAC:** save/delete = `requireTeacherCourse(mission.courseId)` (admin allowed); submit = `requireRole("student")` + load activity → `hasStudentMissionAccess(student.id, activity.missionId)`.
- **Server-side grading only:** client components never receive `passed` props or decide pass; the action grades and records. Export a pure `toMiniActivityPlayView(activity)` helper (shuffled play view) from `src/lib/mini-activities.ts` for the Phase 2 mission-page wiring.
- **Attempts:** unlimited retries; upsert on `(activity_id, student_id)` incrementing `attempts_count`; `passed` is sticky (`existing.passed || newResult.passed`); `completed_at` set on first pass; return only grading result + try count (never the answer key).
- **Label-the-picture images must be same-origin public paths** starting with `/` (e.g. `/mini-activities/robot-parts.png`); Zod rejects any `http(s)://`, `//`, `data:`, backslash, or `..` path. (CSP `img-src` allows only self/Supabase — see `next.config.ts`.)
- Payloads are bilingual (`{ en, bn }` text pairs) and Zod-validated server-side; graders are pure functions with unit tests.

---

## Phase 1 — Launch 3 Agents Simultaneously (File Ownership Matrix)

Run each prompt in its **own git worktree/branch** (not the same working folder), created from the commit that contains Phase 0.

| Track | Owned Files (Exclusive — Zero Overlap) |
| :--- | :--- |
| **Agent 1: Parents & Certificates** | `src/lib/parent-report.ts`, `src/lib/parent-report.test.ts`, `src/lib/certificates.ts`, `src/lib/certificates.test.ts`, `src/server/actions/parent-reports.ts`, `src/server/actions/certificates.ts`, `src/components/parent/*`, `src/app/report/[token]/page.tsx`, `src/app/verify/[serial]/page.tsx`, `src/app/(student)/student/certificates/page.tsx`, `src/messages/fragments/v22-agent1.{en,bn}.json` |
| **Agent 2: Safe Social, Leaderboard & Team Goals** | `src/lib/social.ts`, `src/lib/social-server.ts`, `src/lib/social.test.ts`, `src/server/actions/social.ts`, `src/components/social/*`, `src/components/teacher/batch-goals-manager.tsx`, `src/app/(student)/student/community/page.tsx`, `src/app/(teacher)/teacher/batches/[batchId]/goals/page.tsx`, `src/messages/fragments/v22-agent2.{en,bn}.json` |
| **Agent 3: Interactive Mini-Activities** | `src/lib/mini-activities.ts`, `src/lib/mini-activities.test.ts`, `src/server/actions/mini-activities.ts`, `src/components/mini-activities/*`, `src/components/teacher/mini-activity-editor.tsx`, `src/messages/fragments/v22-agent3.{en,bn}.json` |

---

## Copy-Paste Prompts for Your 3 Parallel Agents

### Prompt for Agent 1 — Parents & Certificates
> You are **Agent 1** working in parallel on Creative Juniors LMS (`d:\LMS CRJ`) for **v2.2: Parent Progress Reports & Course Certificates**. Read `docs/11-v2-2-parallel-3-agent-plan.md` §"Phase 0 — Locked behavior contracts" and `AGENTS.md` first.
>
> **Strict Boundaries (DO NOT edit outside your files):**
> - Do NOT edit `src/db/schema/*`, `drizzle/*`, `src/lib/rate-limit.ts`, `src/i18n/*`, `src/types/next-intl.d.ts`, `next.config.ts`, `src/messages/en.json`, `src/messages/bn.json`, `student-game-topbar.tsx`, `teacher/batches/[batchId]/page.tsx`, `student/missions/[missionId]/page.tsx`, or `server/actions/submissions.ts`.
> - Put all new EN/BN translation keys in `src/messages/fragments/v22-agent1.en.json` and `v22-agent1.bn.json` using **only** the top-level namespaces `ParentReport` and `Certificates` (identical key sets in EN and BN).
>
> **Build these deliverables:**
> 1. `src/lib/parent-report.ts` + `src/lib/parent-report.test.ts`: `generateReportToken()` (32 random bytes, base64url), `hashReportToken(raw)` (lowercase hex SHA-256), 180-day expiry helpers, `isReportLinkActive(link, now)`, and `buildWhatsAppShareUrl(phone, text)` (`wa.me`, BD phone normalization per contract, encoded text).
> 2. `src/server/actions/parent-reports.ts`: `generateParentReportLink(studentId, batchId)` and `revokeParentReportLink(linkId)` (RBAC `requireTeacherBatch`; verify active enrollment for the student; store only `token_hash`; return raw URL `/report/<token>` once; write audit log). Schemas from `@/db/schema`, rate limiter from `@/lib/rate-limit`.
> 3. `src/app/report/[token]/page.tsx` + `src/components/parent/parent-report-view.tsx`: no-login read-only bilingual parent report scoped to the link's `(studentId, batchId)` exactly as the contract states (`robots: { index: false, follow: false }`, headers already set in `next.config.ts`, rate-limit per IP with `RATE_LIMIT_RULES.parentReportLookup`). Strictly NO leaderboard rank, NO other students/batches, NO submission media, NO emails. Clean print / Save-as-PDF button + print CSS.
> 4. `src/lib/certificates.ts` + `src/lib/certificates.test.ts` + `src/server/actions/certificates.ts`: serial generator/validator matching CHECK `^CRJ-[0-9]{4}-[A-Z0-9]{6}$` (no `I/O/0/1` in the random alphabet), pure eligibility helper, `issueCourseCertificateIfEligible(writer, { studentId, courseId, actorId })` accepting a db/tx handle, idempotent, collision retry ≤ 5, audit `certificate.issue`. Student action(s) for `/student/certificates` (self-heal issuance).
> 5. `src/app/(student)/student/certificates/page.tsx` (frosted-glass Roblox theme) + `src/app/verify/[serial]/page.tsx` (public minimal verification: first name, localized course title, issue date, serial only; uppercase-normalized; rate-limited `RATE_LIMIT_RULES.certificateVerify`).
> 6. `src/components/parent/parent-link-manager.tsx`: reusable teacher widget to generate, copy, revoke, or share a student's parent report link via WhatsApp (uses the actions above; props `studentId`, `batchId`).
>
> Before finishing run: `npm run typecheck`, `npx vitest run src/lib/parent-report.test.ts src/lib/certificates.test.ts`, `npm run lint`. Do not touch files outside your ownership list.

### Prompt for Agent 2 — Safe Social, Leaderboard & Class Team Goals
> You are **Agent 2** working in parallel on Creative Juniors LMS (`d:\LMS CRJ`) for **v2.2: Per-Batch Leaderboard, Class Team Goals & Preset Sticker Reactions**. Read `docs/11-v2-2-parallel-3-agent-plan.md` §"Phase 0 — Locked behavior contracts" and `AGENTS.md` first.
>
> **Strict Boundaries (DO NOT edit outside your files):**
> - Do NOT edit `src/db/schema/*`, `drizzle/*`, `src/lib/rate-limit.ts`, `src/i18n/*`, `src/types/next-intl.d.ts`, `next.config.ts`, `src/messages/en.json`, `src/messages/bn.json`, `student-game-topbar.tsx`, `teacher/batches/[batchId]/page.tsx`, `student/missions/[missionId]/page.tsx`, or `server/actions/submissions.ts`.
> - Put all new EN/BN translation keys in `src/messages/fragments/v22-agent2.en.json` and `v22-agent2.bn.json` using **only** the top-level namespaces `Community` and `BatchGoals` (identical key sets in EN and BN).
>
> **Build these deliverables:**
> 1. `src/lib/social.ts` + `src/lib/social.test.ts` (**pure/client-safe — no db imports**): preset 8-sticker catalog matching the `reaction_sticker` enum (`clap`, `rocket`, `bulb`, `robot`, `star`, `fire`, `trophy`, `heart`) with emoji, `isReactionSticker`, Monday-00:00-`APP_TIMEZONE` weekly window helper, and `sliceBatchLeaderboard(rows, ownStudentId, topN = 5)` exactly per contract. `src/lib/social-server.ts` (non-`"use server"`): DB helpers for settings defaults, batch progress, and `syncTeamGoalsForBatch(writer, batchId, now?)` callable from a transaction.
> 2. `src/server/actions/social.ts` (`"use server"`):
>    - `updateBatchSocialSettings({ batchId, leaderboardEnabled, reactionsEnabled })` — `requireTeacherBatch`, upsert `batch_settings`, audit `batch_settings.update`.
>    - `createTeamGoal({ batchId, titleEn, titleBn, targetChapters })` & `deleteTeamGoal(goalId)` — `requireTeacherBatch`, Zod validation, audit.
>    - `sendStickerReaction({ batchId, toStudentId, missionId, sticker })` — all safety checks and daily rate limit per contract, upsert sticker on conflict, return `{ ok: true, sticker } | { ok: false, error }` (no notifications).
> 3. `src/app/(teacher)/teacher/batches/[batchId]/goals/page.tsx` + `src/components/teacher/batch-goals-manager.tsx`: Executive Teal Teacher page to toggle Leaderboard ON/OFF (default OFF) and Reactions ON/OFF, and create/track/delete Class Team Goals (localized titles, progress bar, `completedAt` celebration).
> 4. `src/app/(student)/student/community/page.tsx` + `src/components/social/*`: Frosted-glass Roblox "My Class" page showing:
>    - Active Class Team Goal progress bar(s) (shared chapters completed by the batch).
>    - Per-Batch Leaderboard **only when enabled**: Top 5 + student's own rank, never bottom rankings.
>    - Recent Classmate Chapter Completions feed (same batch, recent completions) with one-tap preset sticker reactions and reaction counts — **zero free-text input**, reactions hidden/disabled when the teacher turned them off.
>    - Handle the no-active-enrollment edge case gracefully.
>
> Before finishing run: `npm run typecheck`, `npx vitest run src/lib/social.test.ts`, `npm run lint`. Do not touch files outside your ownership list.

### Prompt for Agent 3 — Interactive Mini-Activities
> You are **Agent 3** working in parallel on Creative Juniors LMS (`d:\LMS CRJ`) for **v2.2: Interactive Mini-Activities (Matching, Sequencing, Label-the-Picture)**. Read `docs/11-v2-2-parallel-3-agent-plan.md` §"Phase 0 — Locked behavior contracts" and `AGENTS.md` first.
>
> **Strict Boundaries (DO NOT edit outside your files):**
> - Do NOT edit `src/db/schema/*`, `drizzle/*`, `src/lib/rate-limit.ts`, `src/i18n/*`, `src/types/next-intl.d.ts`, `next.config.ts`, `src/messages/en.json`, `src/messages/bn.json`, `student-game-topbar.tsx`, `teacher/batches/[batchId]/page.tsx`, or `student/missions/[missionId]/page.tsx`.
> - Put all new EN/BN translation keys in `src/messages/fragments/v22-agent3.en.json` and `v22-agent3.bn.json` using **only** the top-level namespace `MiniActivities` (identical key sets in EN and BN).
>
> **Build these deliverables:**
> 1. `src/lib/mini-activities.ts` + `src/lib/mini-activities.test.ts` (pure, no db imports): Zod schemas for the 3 bilingual activity payloads (`matching` pairs, `sequencing` ordered steps, `label_picture` image path + hotspots + labels, with `3–6` pairs / `3–8` steps / percentage coordinates `0–100`, same-origin image path only per contract), pure server-side graders (`gradeMatching`, `gradeSequencing`, `gradeLabelPicture`) returning `{ passed, correctCount, total }`, and a pure `toMiniActivityPlayView(activity)` that returns a shuffled client-safe view (no correct-answer flags).
> 2. `src/server/actions/mini-activities.ts` (`"use server"`):
>    - `saveMissionMiniActivity({ missionId, kind, titleEn, titleBn, payload })` & `deleteMissionMiniActivity(activityId)` — RBAC `requireTeacherCourse(mission.courseId)`, Zod validate, upsert by `missionId` (one per mission), audit, `revalidatePath`.
>    - `submitMiniActivityAttempt({ activityId, answer })` — `requireRole("student")` + `hasStudentMissionAccess(student.id, activity.missionId)`, grade server-side, upsert `mini_activity_attempts` with unlimited retries (sticky `passed`, increment `attempts_count`, set `completed_at` on first pass), return `{ ok: true, passed, correctCount, total, attemptsCount } | { ok: false, error }`.
> 3. `src/components/mini-activities/mini-activity-player.tsx`: playful frosted-glass Roblox interactive player for all 3 kinds (tap-to-match pairs, tap/arrow-reorder sequencing, tap-hotspot label-the-picture) — mobile touch-friendly + keyboard accessible, with confetti & Bibo feedback on pass, gentle retry feedback on miss, fully bilingual via `useTranslations("MiniActivities")`. Props: `{ activityId, kind, title, view, initialPassed?, initialAttemptsCount? }`.
> 4. `src/components/teacher/mini-activity-editor.tsx`: clean Teacher form component to create/edit/remove a mission's mini-activity (bilingual EN/BN fields, kind selector, add/remove rows, label-picture path + preview; no visual node-graph complexity). Props: `{ missionId, initialActivity? }`. It calls the actions above.
>
> Before finishing run: `npm run typecheck`, `npx vitest run src/lib/mini-activities.test.ts`, `npm run lint`. Do not touch files outside your ownership list.

---

## Phase 2 — Final Integration & Verification (COMPLETE — 27 Dec 2026)

Integration applied: fragments merged into `en.json`/`bn.json` and fragment files + `src/i18n/messages.ts` deleted; `request.ts` and `next-intl.d.ts` reverted to the direct catalogs; approval transaction issues certificates + syncs team goals + revalidates `/student/certificates`, `/student/community` and each affected `/teacher/batches/[batchId]/goals`; topbar adds **My class** & **Certificates** (desktop dock shows icons on `lg` and labels from `xl`; mobile dock uses a 6-column compact grid); teacher batch page adds the **Goals & social** button and an embedded `ParentLinkManager` per student (active links loaded in one batch query); mission page renders `MiniActivityPlayer` between Video and Quiz; mission edit page embeds `MiniActivityEditor`. New nav/heading keys added directly to `StudentNav`, `TeacherBatch`, `StudentMission` in both locales.

Checklist executed:
1. **i18n merge:** merge `v22-agent{1,2,3}.{en,bn}.json` fragments into `src/messages/en.json` & `src/messages/bn.json`, delete the 6 fragment files, delete `src/i18n/messages.ts`, and revert `src/i18n/request.ts` + `src/types/next-intl.d.ts` to import `en.json`/`bn.json` directly.
2. **Wire the integration points:**
   - `src/server/actions/submissions.ts` (approve transaction): after completion/XP/badges, call `issueCourseCertificateIfEligible(tx, { studentId, courseId, actorId })` and `syncTeamGoalsForBatch(tx, batchId?)` (for each active batch of the student in that course) — atomic with approval.
   - `student-game-topbar.tsx` → add **My Class** (`/student/community`) & **Certificates** (`/student/certificates`) links; **redesign the mobile dock** (currently `grid-cols-4` → needs a 6-item layout that still works on narrow phones).
   - `teacher/batches/[batchId]/page.tsx` → add **Goals & Social** (`/teacher/batches/[batchId]/goals`) button + embed `<ParentLinkManager studentId batchId>` per student (load active links server-side).
   - `student/missions/[missionId]/page.tsx` → load the mission's `mini_activities` row, build the play view with `toMiniActivityPlayView`, render `<MiniActivityPlayer>` between Theory Video and Quiz when present (pass existing attempt state).
   - `teacher/courses/[courseId]/missions/[missionId]/edit/page.tsx` → load the mission's mini-activity and embed `<MiniActivityEditor>`.
3. **Verify migration integrity:** run `npm run db:generate` and confirm **no new migration** is produced (schema ↔ snapshot in sync), and apply migrations `0000`–`0004` to a fresh PGlite DB.
4. Run all 6 validation gates:
   ```powershell
   npm run typecheck; npm run lint; npm run test; npm run check:i18n; npm run db:check; npm run build
   ```
