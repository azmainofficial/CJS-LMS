# Track 8: Version 1 Architecture Blueprint

> **Status:** Blueprint — ready for implementation (Milestone M0 next)
> **Scope:** Phase 1 (v1 MVP) only. Everything below is v1 unless marked *Deferred*.
> **Sources of truth:** `docs/01`–`docs/07`, `AGENTS.md`.

---

## 1. Purpose, Scope & Binding Decisions

### 1.1 In scope for v1

| Area | v1 deliverable |
| :--- | :--- |
| Auth | Auth.js v5 (Google) gated by an Admin-approved allowlist; database sessions |
| Roles | Admin (1 account), Teacher, Student — flat RBAC, enforced server-side |
| Bilingual | `next-intl` EN/BN cookie toggle on every page + `_en` / `_bn` content columns |
| Curriculum | Courses → published Missions (ordered chapters); each has one theory video + pause points + quiz + hands-on task |
| Student loop | Story map + list fallback → video with pause questions → quiz (unlimited retries, hints) → submission (text + photo) → teacher approval → next chapter unlocks |
| Teacher | Batch class overview ("Needs Attention", roster), attendance, submission review (approve / request changes), manual unlock, preset badge award |
| Admin | Allowlist, courses, batches, teacher assignment, enrollments, student display-name override |
| Rewards | XP ledger, levels, seeded milestone + teacher badges, in-app notifications |
| Avatar | Layered 2D starter avatar (skin tone, hair, outfit) from a static catalog; shown on dashboard, roster, story scenes |
| Story | Story map path with locked / available / completed states, mission intro/outro scenes with mascot + student avatar |

**Not in v1:** coins, avatar shop, leaderboard, team goals, preset reactions, parent report, mini-activities, certificates, WhatsApp/SMS, AI helper, mascot voice, 3D, simulators, any Python/FastAPI.

### 1.2 Decisions resolving open questions

These were unresolved in docs 01–07. Defaults below are binding for v1.

| ID | Decision | Rationale |
| :--- | :--- | :--- |
| **D1** | **XP is awarded once per mission, at teacher approval.** Quiz retries, video re-watches and submissions never award XP. | Closes the unlimited-retry XP-farming exploit. |
| **D2** | **Young students may use a guardian Google account.** The allowlist row carries an optional `display_name`; the child sees their own name, and Admin can change it later. | Ages 8–10 often have no Google account; no schema change needed. |
| **D3** | **Photo uploads only in v1** (`UPLOAD_VIDEO_ENABLED=false`). Video support stays coded but disabled. | 500 students × 20 missions at 25 MB would be ~250 GB vs. R2's 10 GB free tier. |
| **D4** | **Photo target ≤ 1 MB** after client compression + server re-encode (hard cap 5 MB pre-processing). | Keeps ~10,000 submissions near ~10 GB and mobile uploads fast. |
| **D5** | **Mission order is fixed at creation** (`position`), drafts included. No drag-reorder in v1. | Removes reordering/renumbering complexity. |
| **D6** | **Teacher scope = batches they are assigned to**; mission authoring requires ≥1 batch in that course. Admin sees all. | Flat roles, no co-teacher join table in v1. |
| **D7** | **Bengali numerals are used in BN locale** for XP/levels/dates via `Intl.NumberFormat('bn-BD')`; UI labels come from `messages/bn.json`. | Matches local reading habits; one formatting helper keeps it consistent. |
| **D8** | **Level curve is triangular:** level *L* starts at `50 · (L−1) · L` XP (L2=100, L3=300, L4=600, L5=1000). | ~20 missions at 50 XP each ≈ level 5; no XP inflation. |
| **D9** | **Database sessions** (`strategy: "database"`), roles read fresh from the DB on every request via a DAL. | Revoking an allowlist entry or deactivating a user takes effect immediately; no stale JWT claims. |
| **D10** | **YouTube embeds use `youtube-nocookie.com`** with `rel=0`. | Reduces tracking and off-platform recommendations for minors. |

### 1.3 Architecture at a glance

```mermaid
flowchart TB
    subgraph Browser["Student / Teacher / Admin (mobile-first)"]
        RSC["React Server Components<br/>next-intl EN/BN"]
        YT["YouTube IFrame API<br/>pause-point overlay"]
        UP["Client image compression<br/>canvas → ≤1 MB"]
    end

    subgraph Vercel["Next.js 16 App Router (Node runtime)"]
        PROXY["proxy.ts<br/>cookie-presence redirects only"]
        AUTH["Auth.js v5<br/>Google + allowlist gate"]
        ACT["Server Actions / Route Handlers<br/>Zod validation + DAL RBAC"]
        DAL["DAL: requireUser / requireRole /<br/>requireBatchAccess"]
        FILES["/api/uploads/presign<br/>/api/media/[id]"]
    end

    subgraph Data["Data & Storage"]
        PG[("Neon PostgreSQL<br/>Drizzle ORM + migrations")]
        R2[("Cloudflare R2 (private)<br/>pending/ → processed/")]
    end

    Browser --> PROXY --> RSC
    RSC --> DAL --> PG
    AUTH --> PG
    ACT --> PG
    UP --> FILES
    FILES --> R2
    YT -->|"progress heartbeat"| ACT
```

---

## 2. Authentication: Allowlist + RBAC Flow

### 2.1 Sign-in sequence

```mermaid
sequenceDiagram
    participant S as Student/Teacher
    participant G as Google OAuth
    participant N as Next.js (Auth.js)
    participant DB as PostgreSQL

    S->>N: Click "Sign in with Google"
    N->>G: OAuth redirect (openid, email, profile)
    G-->>N: id_token + profile (verified email)
    N->>DB: SELECT allowlist WHERE lower(email)=lower(:email)<br/>AND status <> 'revoked'
    alt no active entry
        N-->>S: /sign-in?error=AccessDenied (bilingual "ask your teacher")
    else entry exists
        N->>DB: Existing user? Check is_active
        alt user deactivated
            N-->>S: AccessDenied
        else allowed
            N->>DB: Adapter upserts user + account + session
            N-->>S: Redirect to role home
        end
    end
    Note over N,DB: First authenticated request runs activation:<br/>copy role + display_name from allowlist,<br/>mark entry accepted, seed enrollment + mission states
```

### 2.2 Rules

1. **Email normalization:** trim + lowercase everywhere (allowlist writes, lookup, unique index `lower(email)`).
2. **Allowlist gate lives in `callbacks.signIn`**, not in middleware. Returning `false` yields `AccessDenied`.
3. **No public signup, no credentials provider.** Google is the only provider.
4. **First-request activation** (inside the DAL, transaction):
   - if `users.activated_at` is null → load the matching allowlist row;
   - if missing or revoked → treat as unauthenticated (delete session);
   - set `role`, `display_name` (allowlist override → Google name → email prefix), `activated_at`;
   - mark allowlist row `accepted` + `accepted_by`;
   - if role is `student` and `default_batch_id` is set → create enrollment and seed mission states. Activation is **idempotent**: every insert uses `ON CONFLICT DO NOTHING`, so a retry cannot duplicate enrollments or progress rows.
5. **Revocation:** Admin sets `allowlist.status = revoked` and/or `users.is_active = false`; the server deletes that user's `sessions` rows in the same action. DAL rejects inactive users on every request.
6. **Role changes:** Admin updates `users.role`. Because roles are never cached in a token, the change applies on the next request.
7. **Edge `proxy.ts`** only checks for the session cookie to redirect anonymous users to `/sign-in`; it is a UX helper, **never** the authorization boundary.
8. **Auth.js adapter tables** must keep the exact names/columns the adapter expects (`users`, `accounts`, `sessions`, `verification_tokens`). Pass all four tables explicitly to `DrizzleAdapter(db, { usersTable, accountsTable, sessionsTable, verificationTokensTable })`.
9. **Secrets:** `AUTH_SECRET` (32+ bytes), `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`. Set `trustHost: true` on Vercel.
10. **Bootstrap admin:** `scripts/seed.ts` inserts the `BOOTSTRAP_ADMIN_EMAIL` allowlist row as `role = admin`. This is the only way the first account exists.

### 2.3 Permission matrix (server-enforced)

| Capability | Admin | Teacher (own batches) | Student (own enrollment) |
| :--- | :---: | :---: | :---: |
| Manage allowlist, roles, deactivation | ✅ | ❌ | ❌ |
| Create/edit courses, batches, assign teachers | ✅ | ❌ | ❌ |
| Create/edit/enroll students | ✅ | ❌ | ❌ |
| Create/edit/publish missions (course-scoped) | ✅ | ✅ | ❌ |
| Preview unpublished mission | ✅ | ✅ | ❌ |
| View class roster, attendance | ✅ | ✅ | ❌ |
| Approve / request changes on submissions | ✅ | ✅ | ❌ |
| Manual unlock / override | ✅ | ✅ | ❌ |
| Award preset badges | ✅ | ✅ | ❌ |
| View own progress, submit work | ❌ | ❌ | ✅ |
| View another student's work | ❌ | ✅ (own batch) | ❌ |

### 2.4 DAL contract (`src/lib/dal.ts`)

```ts
// All server components/actions must go through these helpers.
getSessionUser(): Promise<SessionUser | null>   // cached per request (React cache)
requireUser(): Promise<SessionUser>             // redirects to /sign-in
requireRole(...roles: Role[]): Promise<SessionUser>
requireTeacherBatch(batchId: string): Promise<SessionUser>   // teacher owns batch OR admin
requireTeacherCourse(courseId: string): Promise<SessionUser> // teacher has ≥1 batch in course OR admin
requireStudentBatch(batchId: string): Promise<SessionUser>   // active enrollment OR admin
```

- Every Server Action begins with a `require*` call, then a Zod parse, then the DB write.
- Never accept `studentId`, `role`, `courseId` ownership, or `xp` from the client — derive them from the session.
- `revalidatePath` after mutations; no optimistic authorization.

---

## 3. Folder Structure

```
D:\LMS CRJ
├─ docs/                              # specs 01–08
├─ drizzle/                           # generated SQL migrations (committed)
├─ public/
│  ├─ mascot/                         # robot SVG/Lottie states
│  └─ avatars/                        # layered SVG parts (skin, hair, outfit, bg)
├─ scripts/
│  ├─ seed.ts                         # bootstrap admin, badges, avatar catalog check
│  └─ check-i18n.ts                   # EN/BN key parity gate
├─ src/
│  ├─ proxy.ts                        # Next 16 (formerly middleware.ts) — cookie redirects only
│  ├─ auth.ts                         # NextAuth() config: adapter, Google, callbacks
│  ├─ auth.config.ts                  # shared, edge-safe subset (pages, authorized)
│  ├─ app/
│  │  ├─ layout.tsx                   # <html lang={locale}> + NextIntlClientProvider + fonts
│  │  ├─ page.tsx                     # role-aware redirect (/student | /teacher | /admin)
│  │  ├─ globals.css
│  │  ├─ (auth)/
│  │  │  ├─ sign-in/page.tsx          # bilingual CTA + AccessDenied message
│  │  │  └─ pending/page.tsx          # "not on the list yet" help page
│  │  ├─ (student)/student/
│  │  │  ├─ page.tsx                  # dashboard: continue mission, XP/level, avatar
│  │  │  ├─ courses/[slug]/page.tsx   # story map + list-view toggle
│  │  │  ├─ missions/[missionId]/
│  │  │  │  ├─ page.tsx               # 5-step mission shell (server-gated)
│  │  │  │  └─ submit/page.tsx        # hands-on submission form
│  │  │  ├─ avatar/page.tsx           # starter-set picker
│  │  │  └─ notifications/page.tsx
│  │  ├─ (teacher)/teacher/
│  │  │  ├─ page.tsx                  # my batches
│  │  │  ├─ batches/[batchId]/page.tsx        # class overview + Needs Attention
│  │  │  ├─ batches/[batchId]/attendance/page.tsx
│  │  │  ├─ submissions/[submissionId]/page.tsx
│  │  │  └─ courses/[courseId]/
│  │  │     ├─ missions/page.tsx
│  │  │     ├─ missions/new/page.tsx           # 5-step form (draft autosave)
│  │  │     ├─ missions/[missionId]/edit/page.tsx
│  │  │     └─ missions/[missionId]/preview/page.tsx
│  │  ├─ (admin)/admin/
│  │  │  ├─ page.tsx
│  │  │  ├─ allowlist/page.tsx
│  │  │  ├─ users/page.tsx            # deactivate, display name, role
│  │  │  ├─ courses/page.tsx + courses/[courseId]/page.tsx
│  │  │  └─ batches/page.tsx
│  │  └─ api/
│  │     ├─ auth/[...nextauth]/route.ts
│  │     ├─ uploads/presign/route.ts   # POST: create pending media + presigned PUT
│  │     ├─ uploads/[mediaId]/complete/route.ts
│  │     ├─ media/[mediaId]/route.ts   # authorized 302 to short-lived signed GET
│  │     └─ progress/video/route.ts    # max-watched heartbeat (beacon)
│  ├─ db/
│  │  ├─ index.ts                     # drizzle(client, { schema })
│  │  ├─ schema/
│  │  │  ├─ enums.ts
│  │  │  ├─ auth.ts
│  │  │  ├─ allowlist.ts
│  │  │  ├─ curriculum.ts             # courses, batches, enrollments, missions, video, quiz
│  │  │  ├─ progress.ts               # mission state, video progress, attempts, submissions
│  │  │  ├─ rewards.ts                # badges, student badges
│  │  │  └─ system.ts                 # notifications, audit log
│  │  └─ seed-data/
│  │     ├─ badges.ts
│  │     └─ avatar-catalog.ts
│  ├─ server/actions/
│  │  ├─ allowlist.ts  users.ts  courses.ts  batches.ts  enrollments.ts
│  │  ├─ missions.ts   quizzes.ts  submissions.ts  attendance.ts
│  │  ├─ rewards.ts    notifications.ts  avatar.ts
│  ├─ lib/
│  │  ├─ dal.ts  rbac.ts  audit.ts  rate-limit.ts
│  │  ├─ auth/activation.ts           # allowlist → user linkage transaction
│  │  ├─ xp.ts  levels.ts  badges.ts  missions.ts   # progression helpers
│  │  ├─ r2.ts                        # S3 client, presign, process, delete
│  │  ├─ images.ts                    # sharp re-encode + EXIF strip
│  │  ├─ youtube.ts                   # URL → videoId, duration validation
│  │  ├─ validation/                  # shared Zod schemas (client + server)
│  │  └─ i18n.ts                      # formatNumber, formatDate (bn-BD / en-GB)
│  ├─ i18n/request.ts                 # next-intl, cookie-based, no URL prefix
│  ├─ components/
│  │  ├─ ui/                          # shadcn/ui primitives
│  │  ├─ layout/                      # AppShell, LanguageToggle, NavBar, MascotBubble
│  │  ├─ story-map/                   # path, stops, list fallback
│  │  ├─ avatar/                      # AvatarRenderer (layered SVG), AvatarPicker
│  │  ├─ video/                       # YouTubePausePlayer (IFrame API)
│  │  ├─ quiz/                        # QuizRunner, HintButton, ResultCard
│  │  ├─ mission/                     # StepTracker, UnlockCelebration
│  │  ├─ teacher/                     # NeedsAttention, RosterTable, MissionForm steps
│  │  └─ shared/                      # EmptyState, Loading, ErrorBoundary
│  ├─ messages/{en,bn}.json
│  └─ types/
├─ .env.example
├─ drizzle.config.ts
├─ next.config.ts
├─ tailwind.config.ts
├─ tsconfig.json
├─ package.json
└─ README.md
```

**Rules:** route groups map to roles; `(student)` pages never import teacher actions; content text is always fetched with both `_en` and `_bn` fields and selected at render time (never fetched per-language separately).

---

## 4. Environment Variables (`.env.example`)

```bash
# --- Core ---
DATABASE_URL=postgresql://user:pass@ep-xxx.neon.tech/neondb?sslmode=require
AUTH_SECRET=                       # openssl rand -base64 32
AUTH_URL=http://localhost:3000     # set to production URL on Vercel
AUTH_GOOGLE_ID=
AUTH_GOOGLE_SECRET=

# --- Storage (private bucket) ---
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_NAME=
# endpoint derived: https://<R2_ACCOUNT_ID>.r2.cloudflarestorage.com

# --- App behaviour ---
NEXT_PUBLIC_APP_URL=http://localhost:3000
APP_TIMEZONE=Asia/Dhaka
BOOTSTRAP_ADMIN_EMAIL=founder@creativejuniors.com
UPLOAD_VIDEO_ENABLED=false          # D3
MAX_PHOTO_BYTES=5242880             # 5 MB pre-processing
TARGET_PHOTO_BYTES=1048576          # 1 MB after processing
MAX_PENDING_MEDIA_PER_STUDENT=10
```

Only `NEXT_PUBLIC_APP_URL` is public. R2 and DB secrets are server-only; never import `lib/r2.ts` from a client component.

---

## 5. Database Schema (Drizzle + PostgreSQL)

### 5.1 Conventions

- **PKs:** `uuid` with `defaultRandom()` on every table, including Auth.js tables (the adapter consumes the returned string id).
- **Timestamps:** `timestamp(..., { withTimezone: true })`; `class_date` uses `date` (no timezone).
- **Bilingual content:** paired `_en` / `_bn` columns; quiz/pause option text uses `jsonb` arrays of `{ en, bn }` so option count stays flexible.
- **Free-text teacher feedback** is a single `feedback` column (the teacher writes in whichever language they choose); student-entered text is also single-column. Everything the platform authors is bilingual.
- **Enum changes** go through a new migration; never store roles/statuses as arbitrary text.
- **Deletes:** content cascades (`course → missions → quiz`); people and audit history never cascade-delete.
- **Indexes** are declared with the table so `drizzle-kit generate` keeps them reproducible.

### 5.2 Enums (`src/db/schema/enums.ts`)

```ts
import { pgEnum } from "drizzle-orm/pg-core";

export const userRole = pgEnum("user_role", ["admin", "teacher", "student"]);
export const allowlistStatus = pgEnum("allowlist_status", ["invited", "accepted", "revoked"]);
export const missionStatus = pgEnum("mission_status", ["draft", "published"]);
export const missionProgressStatus = pgEnum("mission_progress_status", [
  "locked", "available", "completed",
]);
export const submissionStatus = pgEnum("submission_status", [
  "submitted", "approved", "revision_requested",
]);
export const mediaKind = pgEnum("media_kind", ["photo", "video"]);
export const mediaStatus = pgEnum("media_status", ["pending", "ready"]);
export const attendanceStatus = pgEnum("attendance_status", ["present", "absent"]);
export const xpReason = pgEnum("xp_reason", ["mission_approved"]); // extend per phase
export const badgeCategory = pgEnum("badge_category", ["milestone", "teacher"]);
export const notificationType = pgEnum("notification_type", [
  "mission_unlocked", "submission_approved", "revision_requested", "badge_awarded",
]);
```

### 5.3 Auth.js tables (`src/db/schema/auth.ts`)

```ts
import {
  pgTable, uuid, text, timestamp, integer, boolean, jsonb,
  primaryKey, uniqueIndex, index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { userRole } from "./enums";
import type { AvatarConfig } from "@/lib/validation/avatar";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  // --- Auth.js required columns ---
  name: text("name"),
  email: text("email").notNull(),
  emailVerified: timestamp("email_verified", { mode: "date" }),
  image: text("image"),
  // --- Platform columns ---
  role: userRole("role").notNull().default("student"),
  displayName: text("display_name").notNull().default(""),
  xp: integer("xp").notNull().default(0),
  avatar: jsonb("avatar").$type<AvatarConfig>().notNull()
    .default(sql`'{"skin":"skin-1","hair":"hair-1","outfit":"outfit-1","accessory":null}'::jsonb`),
  isActive: boolean("is_active").notNull().default(true),
  activatedAt: timestamp("activated_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("users_email_uq").on(t.email),
  index("users_role_idx").on(t.role),
]);

export const accounts = pgTable("accounts", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  provider: text("provider").notNull(),
  providerAccountId: text("provider_account_id").notNull(),
  refresh_token: text("refresh_token"),
  access_token: text("access_token"),
  expires_at: integer("expires_at"),
  token_type: text("token_type"),
  scope: text("scope"),
  id_token: text("id_token"),
  session_state: text("session_state"),
}, (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })]);

export const sessions = pgTable("sessions", {
  sessionToken: text("session_token").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull(),
}, (t) => [index("sessions_user_idx").on(t.userId)]);

export const verificationTokens = pgTable("verification_tokens", {
  identifier: text("identifier").notNull(),
  token: text("token").notNull(),
  expires: timestamp("expires", { mode: "date" }).notNull(),
}, (t) => [primaryKey({ columns: [t.identifier, t.token] })]);
```

`sql` is required for the JSONB default on `avatar`. That default exists because the Auth.js adapter creates the `users` row before activation runs; every avatar update is validated by Zod against the static catalog. `users.email` uses a plain unique index because the adapter looks users up by exact email (Google returns lowercase addresses); the allowlist enforces case-insensitive uniqueness separately.

### 5.4 Allowlist (`src/db/schema/allowlist.ts`)

```ts
import { pgTable, uuid, text, timestamp, uniqueIndex, index } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { userRole, allowlistStatus } from "./enums";
import { users } from "./auth";
import { batches } from "./curriculum";

export const allowlistEntries = pgTable("allowlist_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),                       // stored lowercased
  role: userRole("role").notNull().default("student"),
  displayName: text("display_name"),                    // D2: child name on guardian email
  defaultBatchId: uuid("default_batch_id")
    .references(() => batches.id, { onDelete: "set null" }),
  status: allowlistStatus("status").notNull().default("invited"),
  invitedBy: uuid("invited_by").references(() => users.id, { onDelete: "set null" }),
  acceptedBy: uuid("accepted_by").references(() => users.id, { onDelete: "set null" }),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  // partial unique: a revoked row must not block re-inviting the same email
  uniqueIndex("allowlist_email_active_uq")
    .on(sql`lower(${t.email})`)
    .where(sql`${t.status} <> 'revoked'`),
  index("allowlist_status_idx").on(t.status),
]);
```

### 5.5 Courses, batches, enrollments (`src/db/schema/curriculum.ts`)

```ts
import {
  pgTable, uuid, text, integer, timestamp, smallint, jsonb,
  uniqueIndex, index, check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { users } from "./auth";
import { badges } from "./rewards";
import { missionStatus } from "./enums";

export const courses = pgTable("courses", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull(),
  titleEn: text("title_en").notNull(),
  titleBn: text("title_bn").notNull(),
  regionNameEn: text("region_name_en").notNull(),
  regionNameBn: text("region_name_bn").notNull(),
  descriptionEn: text("description_en").notNull().default(""),
  descriptionBn: text("description_bn").notNull().default(""),
  themeKey: text("theme_key").notNull().default("meadow"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("courses_slug_uq").on(t.slug)]);

export const batches = pgTable("batches", {
  id: uuid("id").primaryKey().defaultRandom(),
  courseId: uuid("course_id").notNull().references(() => courses.id, { onDelete: "restrict" }),
  name: text("name").notNull(),                       // e.g. "Robotics Sat 10:00"
  teacherId: uuid("teacher_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("batches_course_idx").on(t.courseId),
  index("batches_teacher_idx").on(t.teacherId),
]);

export const enrollments = pgTable("enrollments", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  batchId: uuid("batch_id").notNull().references(() => batches.id, { onDelete: "cascade" }),
  removedAt: timestamp("removed_at", { withTimezone: true }),   // soft removal keeps history
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("enrollments_student_batch_uq").on(t.studentId, t.batchId),
  index("enrollments_batch_idx").on(t.batchId),
]);
```

- A student may be in multiple batches (different courses) — allowed.
- One teacher per batch in v1 (D6); Admin can reassign.
- Removing a student sets `removedAt`; all progress rows are retained.

### 5.6 Missions, theory videos, pause points, quizzes (`curriculum.ts` continued)

```ts
export const missions = pgTable("missions", {
  id: uuid("id").primaryKey().defaultRandom(),
  courseId: uuid("course_id").notNull().references(() => courses.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),               // fixed order (D5)
  status: missionStatus("status").notNull().default("draft"),
  titleEn: text("title_en").notNull(),
  titleBn: text("title_bn").notNull(),
  storyIntroEn: text("story_intro_en").notNull().default(""),
  storyIntroBn: text("story_intro_bn").notNull().default(""),
  storyOutroEn: text("story_outro_en").notNull().default(""),
  storyOutroBn: text("story_outro_bn").notNull().default(""),
  physicalTaskEn: text("physical_task_en").notNull().default(""),
  physicalTaskBn: text("physical_task_bn").notNull().default(""),
  keyTakeawayEn: text("key_takeaway_en").notNull().default(""),
  keyTakeawayBn: text("key_takeaway_bn").notNull().default(""),
  xpReward: integer("xp_reward").notNull().default(50),
  badgeId: uuid("badge_id").references(() => badges.id, { onDelete: "set null" }),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("missions_course_position_uq").on(t.courseId, t.position),
  index("missions_course_status_idx").on(t.courseId, t.status),
  check("missions_xp_check", sql`${t.xpReward} between 0 and 5000`),
]);

export const theoryVideos = pgTable("theory_videos", {
  id: uuid("id").primaryKey().defaultRandom(),
  missionId: uuid("mission_id").notNull().references(() => missions.id, { onDelete: "cascade" }),
  youtubeVideoId: text("youtube_video_id").notNull(),   // 11 chars, server-extracted
  durationSeconds: integer("duration_seconds").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("theory_videos_mission_uq").on(t.missionId),   // exactly one video per mission (v1)
  check("theory_videos_duration_check", sql`${t.durationSeconds} between 1 and 7200`),
]);

export const pausePoints = pgTable("pause_points", {
  id: uuid("id").primaryKey().defaultRandom(),
  videoId: uuid("video_id").notNull().references(() => theoryVideos.id, { onDelete: "cascade" }),
  position: smallint("position").notNull(),
  timestampSeconds: integer("timestamp_seconds").notNull(),
  promptEn: text("prompt_en").notNull(),
  promptBn: text("prompt_bn").notNull(),
  options: jsonb("options").$type<{ en: string; bn: string }[]>().notNull(),
  correctIndex: smallint("correct_index").notNull(),
  explanationEn: text("explanation_en"),
  explanationBn: text("explanation_bn"),
}, (t) => [
  uniqueIndex("pause_points_video_position_uq").on(t.videoId, t.position),
  check("pause_points_ts_check", sql`${t.timestampSeconds} >= 0`),
  check("pause_points_options_check", sql`jsonb_array_length(${t.options}) between 2 and 4`),
  check("pause_points_index_check",
    sql`${t.correctIndex} >= 0 and ${t.correctIndex} < jsonb_array_length(${t.options})`),
]);

export const quizzes = pgTable("quizzes", {
  id: uuid("id").primaryKey().defaultRandom(),
  missionId: uuid("mission_id").notNull().references(() => missions.id, { onDelete: "cascade" }),
  passPercent: smallint("pass_percent").notNull().default(70),
  shuffleQuestions: boolean("shuffle_questions").notNull().default(true),
  shuffleOptions: boolean("shuffle_options").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("quizzes_mission_uq").on(t.missionId),
  check("quizzes_pass_check", sql`${t.passPercent} between 1 and 100`),
]);

export const quizQuestions = pgTable("quiz_questions", {
  id: uuid("id").primaryKey().defaultRandom(),
  quizId: uuid("quiz_id").notNull().references(() => quizzes.id, { onDelete: "cascade" }),
  position: smallint("position").notNull(),
  promptEn: text("prompt_en").notNull(),
  promptBn: text("prompt_bn").notNull(),
  options: jsonb("options").$type<{ en: string; bn: string }[]>().notNull(),
  correctIndex: smallint("correct_index").notNull(),
  hintEn: text("hint_en").notNull().default(""),
  hintBn: text("hint_bn").notNull().default(""),
}, (t) => [
  uniqueIndex("quiz_questions_quiz_position_uq").on(t.quizId, t.position),
  check("quiz_questions_options_check", sql`jsonb_array_length(${t.options}) between 2 and 4`),
  check("quiz_questions_index_check",
    sql`${t.correctIndex} >= 0 and ${t.correctIndex} < jsonb_array_length(${t.options})`),
]);
```

**Non-negotiable:** `correctIndex` never leaves the server. Question payloads sent to the browser contain `id`, prompts, options, and hint only. Grading happens in a Server Action; the result screen returns per-question correctness + hint/explanation, never the correct index.

**Publish invariant:** a mission may only flip to `published` when it has all of: bilingual title, non-empty physical task (both languages), one theory video with `durationSeconds`, ≥1 pause point, a quiz with ≥1 question, and `xpReward ≥ 0`. Enforced in `server/actions/missions.ts` inside the publish transaction.

### 5.7 Student progress & submissions (`src/db/schema/progress.ts`)

```ts
import {
  pgTable, uuid, integer, smallint, boolean, text, jsonb, timestamp, date,
  uniqueIndex, index, check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { users } from "./auth";
import { missions, theoryVideos, pausePoints, quizzes, batches } from "./curriculum";
import {
  missionProgressStatus, submissionStatus, mediaKind, mediaStatus,
  attendanceStatus, xpReason,
} from "./enums";

export const studentMissionState = pgTable("student_mission_state", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  missionId: uuid("mission_id").notNull().references(() => missions.id, { onDelete: "cascade" }),
  status: missionProgressStatus("status").notNull().default("locked"),
  unlockedAt: timestamp("unlocked_at", { withTimezone: true }),
  unlockedBy: uuid("unlocked_by").references(() => users.id, { onDelete: "set null" }), // null = auto
  completedAt: timestamp("completed_at", { withTimezone: true }),
  approvedBy: uuid("approved_by").references(() => users.id, { onDelete: "set null" }),
}, (t) => [
  uniqueIndex("sms_student_mission_uq").on(t.studentId, t.missionId),
  index("sms_student_status_idx").on(t.studentId, t.status),
  index("sms_mission_idx").on(t.missionId),
]);

export const videoProgress = pgTable("video_progress", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  videoId: uuid("video_id").notNull().references(() => theoryVideos.id, { onDelete: "cascade" }),
  maxWatchedSeconds: integer("max_watched_seconds").notNull().default(0),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  heartbeatAt: timestamp("heartbeat_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("video_progress_student_video_uq").on(t.studentId, t.videoId),
  check("video_progress_seconds_check", sql`${t.maxWatchedSeconds} >= 0`),
]);

export const pausePointAnswers = pgTable("pause_point_answers", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  pausePointId: uuid("pause_point_id").notNull().references(() => pausePoints.id, { onDelete: "cascade" }),
  attempts: smallint("attempts").notNull().default(1),
  answeredCorrectlyAt: timestamp("answered_correctly_at", { withTimezone: true }).notNull(),
}, (t) => [
  uniqueIndex("ppa_student_point_uq").on(t.studentId, t.pausePointId),
]);

export const quizAttempts = pgTable("quiz_attempts", {
  id: uuid("id").primaryKey().defaultRandom(),
  quizId: uuid("quiz_id").notNull().references(() => quizzes.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  attemptNumber: integer("attempt_number").notNull(),
  presented: jsonb("presented")
    .$type<{ questionId: string; optionOrder: number[] }[]>().notNull(),
  answers: jsonb("answers").$type<{ questionId: string; selectedIndex: number }[]>(),
  scorePercent: smallint("score_percent"),
  passed: boolean("passed").notNull().default(false),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
}, (t) => [
  uniqueIndex("quiz_attempts_number_uq").on(t.quizId, t.studentId, t.attemptNumber),
  index("quiz_attempts_student_quiz_idx").on(t.studentId, t.quizId),
]);

export const submissions = pgTable("submissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  missionId: uuid("mission_id").notNull().references(() => missions.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  attemptNumber: integer("attempt_number").notNull(),
  textAnswer: text("text_answer").notNull(),
  status: submissionStatus("status").notNull().default("submitted"),
  marks: smallint("marks"),
  feedback: text("feedback"),
  reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("submissions_attempt_uq").on(t.missionId, t.studentId, t.attemptNumber),
  index("submissions_student_mission_idx").on(t.studentId, t.missionId),
  index("submissions_status_idx").on(t.status),
  check("submissions_text_len_check", sql`char_length(${t.textAnswer}) between 1 and 2000`),
  check("submissions_marks_check", sql`${t.marks} is null or ${t.marks} between 0 and 100`),
]);

export const submissionMedia = pgTable("submission_media", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  missionId: uuid("mission_id").notNull().references(() => missions.id, { onDelete: "cascade" }),
  submissionId: uuid("submission_id").references(() => submissions.id, { onDelete: "cascade" }),
  kind: mediaKind("kind").notNull(),
  status: mediaStatus("status").notNull().default("pending"),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
}, (t) => [
  index("submission_media_student_mission_idx").on(t.studentId, t.missionId),
  index("submission_media_submission_idx").on(t.submissionId),
  check("submission_media_size_check", sql`${t.sizeBytes} > 0`),
]);

export const attendance = pgTable("attendance", {
  id: uuid("id").primaryKey().defaultRandom(),
  batchId: uuid("batch_id").notNull().references(() => batches.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  classDate: date("class_date", { mode: "string" }).notNull(),
  status: attendanceStatus("status").notNull(),
  markedBy: uuid("marked_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("attendance_batch_student_date_uq").on(t.batchId, t.studentId, t.classDate),
  index("attendance_student_idx").on(t.studentId),
]);

export const xpEvents = pgTable("xp_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull(),
  reason: xpReason("reason").notNull(),
  refId: uuid("ref_id"),                                 // missionId for mission_approved
  awardedBy: uuid("awarded_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  // D1: one XP award per reason+ref per student. Postgres allows multiple NULL refs.
  uniqueIndex("xp_events_once_uq").on(t.studentId, t.reason, t.refId),
  index("xp_events_student_idx").on(t.studentId, t.createdAt),
  check("xp_events_amount_check", sql`${t.amount} > 0`),
]);
```

**Why an XP ledger plus `users.xp`:** the ledger is the audit trail and the uniqueness guard; `users.xp` is the fast read for dashboards. Both are updated in the same transaction, and a reconciliation script can assert `users.xp = sum(xp_events.amount)`.

### 5.8 Badges, notifications, audit (`rewards.ts`, `system.ts`)

Both files use the same import pattern as §5.7 (`pgTable`, column types, `uniqueIndex`, `index`, `check`, `sql`, enums).

```ts
// rewards.ts
export const badges = pgTable("badges", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull(),                          // stable, never renamed
  category: badgeCategory("category").notNull(),
  titleEn: text("title_en").notNull(),
  titleBn: text("title_bn").notNull(),
  descriptionEn: text("description_en").notNull().default(""),
  descriptionBn: text("description_bn").notNull().default(""),
  iconKey: text("icon_key").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
}, (t) => [uniqueIndex("badges_code_uq").on(t.code)]);

export const studentBadges = pgTable("student_badges", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  badgeId: uuid("badge_id").notNull().references(() => badges.id, { onDelete: "restrict" }),
  awardedBy: uuid("awarded_by").references(() => users.id, { onDelete: "set null" }),
  note: text("note"),
  awardedAt: timestamp("awarded_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("student_badges_once_uq").on(t.studentId, t.badgeId),
  index("student_badges_student_idx").on(t.studentId),
  check("student_badges_note_len_check", sql`${t.note} is null or char_length(${t.note}) <= 200`),
]);

// system.ts
export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: notificationType("type").notNull(),
  data: jsonb("data").$type<Record<string, string>>().notNull().default({}),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("notifications_user_read_idx").on(t.userId, t.readAt)]);

export const auditLog = pgTable("audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
  action: text("action").notNull(),                      // e.g. "submission.approve"
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("audit_log_entity_idx").on(t.entityType, t.entityId)]);
```

### 5.9 Seeded badge catalog (`src/db/seed-data/badges.ts`)

| code | Category | EN title | Trigger |
| :--- | :--- | :--- | :--- |
| `first_steps` | milestone | First Steps | First approved mission |
| `rising_builder` | milestone | Rising Builder | 5 approved missions |
| `circuit_master` | milestone | Circuit Master | 10 approved missions |
| `course_champion` | milestone | Course Champion | All published missions of one course completed |
| `star_builder` | teacher | Star Builder | Teacher-awarded |
| `team_player` | teacher | Team Player | Teacher-awarded |
| `great_question` | teacher | Great Question | Teacher-awarded |
| `never_give_up` | teacher | Never Give Up | Teacher-awarded |

Milestone badges are evaluated server-side after every approval by `lib/badges.ts` (counts from `student_mission_state`); teacher badges are awarded from the class overview. `student_badges` uniqueness prevents duplicates. Mission-level `missions.badgeId` awards a specific badge on that mission's approval (optional, idempotent).

### 5.10 Level curve (`src/lib/levels.ts`)

```ts
export const LEVEL_BASE_XP = 50;

/** Total XP required to reach `level` (level 1 = 0). */
export function xpForLevel(level: number): number {
  return LEVEL_BASE_XP * (level - 1) * level;   // L1 0, L2 100, L3 300, L4 600, L5 1000
}

export function levelForXp(xp: number): number {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level += 1;
  return level;
}

export function progressToNextLevel(xp: number) {
  const level = levelForXp(xp);
  const start = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return { level, start, next, percent: Math.min(100, Math.round(((xp - start) / (next - start)) * 100)) };
}
```

Default `missions.xpReward = 50`, so a 20-mission course reaches exactly level 5 (1000 XP). Unit tests must cover boundaries (99/100, 299/300, 599/600).

---

## 6. Core Flows

### 6.1 Mission state machine

```mermaid
stateDiagram-v2
    [*] --> locked: enrollment seeded
    [*] --> available: first published mission
    locked --> available: previous mission approved (auto)<br/>or teacher manual unlock
    available --> completed: submission approved
    completed --> available: teacher re-open (admin/teacher override, rare)
    completed --> [*]
```

- Enrollment seeds one `student_mission_state` row per published mission in the batch's course: lowest `position` = `available`, rest = `locked`.
- Publishing a new mission adds rows for every active enrollment: `locked`, unless it is the course's first published mission (then `available`).
- A mission page is viewable when its state is `available` or `completed`; `locked` returns a friendly bilingual "finish the previous chapter" screen.
- Quiz pass is a **gate inside the mission page**, not a completion: completion requires approved submission.

### 6.2 Student mission page (single page, five gated steps)

```
Step 1  Story intro (mascot + avatar + bilingual chapter beat)
Step 2  Theory video + pause questions       → completed when full watch + all pause Qs answered
Step 3  Quiz (hints, shuffled, unlimited)    → completed when any attempt passes
Step 4  Hands-on submission (text + photo)   → completed when submitted
Step 5  Teacher review                        → mission completed + XP + next unlock
```

Server renders step completion from DB; the client never decides gates. Steps 2–4 stay clickable after completion (review/re-watch allowed); step 5 shows teacher feedback and a "submit again" button when `revision_requested`.

### 6.3 Video pause points (`components/video/YouTubePausePlayer.tsx`)

1. Load with `host: "https://www.youtube-nocookie.com"`, `rel=0`, `playsinline: 1`, custom controls off where possible.
2. Every 500 ms, compare `player.getCurrentTime()` with the next unanswered pause point:
   - `timestampSeconds - 1 <= t <= timestampSeconds + 1` → `pauseVideo()` and open the question overlay.
   - Answering is server-verified (`answerPausePoint` action): the client sends the chosen index; the server replies `{ correct, explanation }`, records `pause_point_answers` on success.
3. **Soft-lock:** if the student seeks beyond `maxWatchedSeconds + 2` while an earlier pause point is unanswered, snap back to the last checkpoint (`seekTo(lastCheckpoint)`), pause, and show a bilingual "answer this first" message.
4. Heartbeat `POST /api/progress/video` every 10 s and on `visibilitychange`/`beforeunload` (`navigator.sendBeacon`) with the max watched time; the server only ever increases `maxWatchedSeconds`.
5. Video is complete when `maxWatchedSeconds >= durationSeconds - 2` **and** all pause points are answered. Completion is written server-side; the client just refreshes.
6. Teacher form validates every pause timestamp `< durationSeconds` and each prompt/option bilingual.

> Known limitations (documented for the pilot): the IFrame API cannot block browser-level "open in YouTube" on every device; iOS Safari may pause on tab switch. The server-side completion rule still requires the full watch time and all answers, so the bypass is cosmetic rather than a completion shortcut.

### 6.4 Quiz attempt lifecycle

1. `startQuizAttempt(missionId)` → verifies mission access + video complete → creates `quiz_attempts` row with shuffled `presented` snapshot (`questionId`, `optionOrder`) and `attemptNumber = count + 1`.
2. Browser renders prompts/options in the presented order; hints are always available (`hintEn/Bn`), never the answer.
3. `submitQuizAttempt(attemptId, answers[])` → Zod validates count/indices → server grades against `correctIndex` (original indices, mapped through `optionOrder`) → stores `answers`, `scorePercent`, `passed`, `submittedAt`.
4. Passing any attempt satisfies the quiz gate. Failed attempts return per-question correctness + explanation and a "Try again" button (new attempt, new shuffle).
5. Teacher class overview shows `attemptCount` and latest score per student; there is no attempt limit.
6. **No XP for quizzes** (D1), so retries cannot be farmed.

### 6.5 Photo upload pipeline (R2, private)

```mermaid
sequenceDiagram
    participant C as Browser
    participant N as Next.js
    participant R as Cloudflare R2
    C->>C: canvas compress → JPEG ≤1 MB (EXIF stripped)
    C->>N: POST /api/uploads/presign {missionId, kind:"photo", mime, size}
    N->>N: auth + mission gate + rate limit (≤10 pending)
    N-->>C: { mediaId, uploadUrl } (PUT, 5 min TTL, signed content-type)
    C->>R: PUT pending/{studentId}/{mediaId}
    C->>N: POST /api/uploads/{mediaId}/complete
    N->>R: HEAD object (size/type check)
    N->>N: sharp re-encode 1600px / q80 → final key
    N->>R: PUT submissions/{studentId}/{mediaId}.jpg, DELETE pending
    N-->>C: { mediaId, status:"ready" }
    C->>N: submitMissionWork(text, mediaIds[])
```

Rules:
- Bucket is **private**; no public URLs. `GET /api/media/[mediaId]` authorizes (owner, assigned teacher, or admin) then returns a 302 to a 60-second signed GET.
- MIME allowlist `image/jpeg|png|webp`; magic-byte check after download; reject > 5 MB pre-processing; re-encode strips EXIF/GPS.
- Max 3 photos per submission; media must belong to the same student + mission and be `ready` before it can attach.
- Server-side re-encode is the privacy boundary — never trust the client's compression.
- Pending objects older than 24 h are deleted by a small cleanup route (cron) or lazily on next presign.
- R2 bucket CORS must allow `PUT` from the app origin with the signed content-type header; upload URLs are never logged.

### 6.6 Teacher approval transaction (`reviewSubmission`)

All of the following run in **one `db.transaction`**, after `requireTeacherBatch` + ownership checks:

1. Load submission with mission → course; verify the student is enrolled in a batch the teacher owns and the mission belongs to that batch's course.
2. Reject if the submission is not `submitted`.
3. Set `submissions.status`:
   - **approve:** `approved`, `marks`, `feedback`, `reviewedBy/At`;
   - **request changes:** `revision_requested` + feedback (no unlock, no XP).
4. On approve:
   - `student_mission_state` → `completed`, `completedAt`, `approvedBy`;
   - `xp_events` insert `(studentId, mission.xpReward, 'mission_approved', missionId)` with `ON CONFLICT DO NOTHING` (D1) — skip entirely when `xpReward = 0`;
   - `users.xp += amount` **only if the insert actually happened** (check `rowCount`/`returning`), so double-clicks cannot double-award;
   - mission-level badge (`missions.badgeId`) and milestone badges via `lib/badges.ts` (idempotent inserts);
   - unlock next mission: lowest published `position > current` for that course → `locked` becomes `available` (never downgrade a mission that is already `available`/`completed` by override);
   - insert notifications: `submission_approved`, `mission_unlocked` (if any), `badge_awarded` (if any);
   - `audit_log` entry with actor, mission, marks.
5. `revalidatePath` the student mission, story map, teacher batch, and notifications.

**Manual unlock** is a separate action: teacher/admin sets a `locked` mission to `available` with `unlockedBy = actor`; it never awards XP and never marks anything complete. Every override is audited.

### 6.7 Attendance & catch-up

- Teacher marks a date's roster in one screen (`present` / `absent`); upsert on `(batchId, studentId, classDate)`.
- "Today" is computed in `Asia/Dhaka` (`APP_TIMEZONE`), never the browser timezone.
- Absence changes nothing about mission states — the student still follows video → quiz → submission → approval at their own pace, which *is* the catch-up flow from `docs/03`.
- The class overview highlights students absent on the latest class date in "Needs Attention".

### 6.8 Bilingual behavior

- UI strings live in `src/messages/en.json` / `bn.json`, loaded via `next-intl` using the `NEXT_LOCALE` cookie (no `/en` URL prefix — clean URLs, one toggle everywhere).
- `<LanguageToggle>` sets the cookie and calls `router.refresh()`; no full reload, no lost form state (forms keep values in client state).
- DB content is always fetched as both languages and rendered through `pick(locale, { en, bn })`; no per-language queries.
- Numbers/dates via `lib/i18n.ts`: `Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-GB")` (D7). Bengali digits appear in XP, levels, marks, and dates.
- Fonts: `Noto_Sans_Bengali` (bn) + `Baloo_2` or `Nunito` (en) via `next/font`; `<html lang>` and `dir="ltr"` switch with locale.
- `scripts/check-i18n.ts` fails CI when key sets differ or a value is empty.

### 6.9 Server action surface (v1)

| File | Actions |
| :--- | :--- |
| `allowlist.ts` | `inviteEmail`, `revokeInvite`, `resendInvite` (no email sending v1 — Admin copies the link/instructions), `updateAllowlistRole` |
| `users.ts` | `deactivateUser`, `reactivateUser`, `updateDisplayName`, `updateRole` (admin only; deletes sessions on deactivate) |
| `courses.ts` | `createCourse`, `updateCourse` |
| `batches.ts` | `createBatch`, `assignTeacher`, `renameBatch` |
| `enrollments.ts` | `enrollStudent` (seeds mission states), `removeStudent` |
| `missions.ts` | `createDraft`, `saveMissionStep`, `publishMission`, `unpublishMission`, `deleteDraft` |
| `quizzes.ts` | `startQuizAttempt`, `submitQuizAttempt` |
| `submissions.ts` | `submitMissionWork`, `reviewSubmission` (approve / request changes), `manualUnlockMission` |
| `attendance.ts` | `saveAttendance` (bulk upsert), `markAbsent` |
| `rewards.ts` | `awardBadge` (preset + optional note) |
| `notifications.ts` | `markNotificationRead`, `markAllRead` |
| `avatar.ts` | `updateAvatar` (validated against static catalog, starter items only) |
| `video.ts` (route) | `answerPausePoint`, heartbeat, completion check |

---

## 7. Security, Privacy & Child-Safety Controls

| Control | Implementation |
| :--- | :--- |
| Authorization | DAL helpers on every page/action; `proxy.ts` is not a security boundary |
| Input validation | Shared Zod schemas, both client and server; server always re-parses |
| IDOR | All queries scoped by session-derived student/teacher ids; never trust URL ids alone |
| Media privacy | Private R2 bucket, signed short-lived reads, owner/teacher/admin check, EXIF strip |
| Video privacy | `youtube-nocookie.com`, `rel=0`, unlisted videos, no comments |
| No chat | No messaging tables/endpoints in v1; no free-text student-to-student surface |
| No PII in prompts/logs | Audit log stores ids and metadata only, no student free text beyond submissions |
| Rate limits | Presign ≤10 pending media/student; quiz start ≤30/day; heartbeat debounced client-side |
| Secrets | Server-only env access; no R2/DB imports in client components |
| Session revocation | DB sessions deleted on deactivate/revoke; `isActive` checked every request |
| Error messages | Bilingual, child-friendly, never leak stack traces or emails |
| Auditing | Approvals, overrides, allowlist/role changes, badge awards |
| Content ownership | Teachers can only author missions for courses they teach (D6) |

---

## 8. Milestone Plan (v1)

Assumes ~5–10 focused hours/week (docs/01). Estimates are engineering effort, excluding illustration and video recording.

| # | Milestone | Deliverable | Acceptance criteria | Est. |
| :--- | :--- | :--- | :--- | :--- |
| **M0** | Scaffold & tooling | Next.js 16 + TS + Tailwind + shadcn/ui + Drizzle + drizzle-kit + Vitest + ESLint; `db/schema` empty shell; `.env.example` | `npm run dev`, `tsc --noEmit`, `lint`, `drizzle-kit check` all pass; `drizzle/0000_init.sql` generated | 6–8 h |
| **M1** | Auth, allowlist, RBAC, i18n shell | Auth.js v5 + Google + allowlist gate + activation + DAL; sign-in page; language toggle; role redirects | Non-allowlisted Google account gets bilingual AccessDenied; allowlisted student lands on `/student`; teacher on `/teacher`; admin on `/admin`; deactivation kills the session; EN/BN parity script passes | 14–18 h |
| **M2** | Admin setup | Allowlist UI, users (role/name/deactivate), courses, batches, teacher assignment, enrollment with mission-state seeding | Admin can invite a teacher, create a course + batch, enroll a student; duplicate email handling; revoked email can be re-invited | 12–16 h |
| **M3** | Mission authoring | 5-step teacher form with draft save, bilingual fields, YouTube URL + duration + pause points, quiz + hints, XP, badge, preview, publish invariant | Draft survives reload; invalid YouTube URL/timestamp rejected; publish blocked until complete; preview renders as student; course position auto-assigned | 18–24 h |
| **M4** | Student core loop: map + video + quiz | Story map + list fallback, mission page with step tracker, pause-point player, server-side completion, quiz attempts with shuffle/hints/retries | Pause overlay blocks progress; reload preserves watch progress; scrubbing past checkpoints snaps back; quiz payload contains no `correctIndex`; failing retries create new attempts | 22–28 h |
| **M5** | Submissions + teacher review | Photo presign/upload/processing, submission form, teacher review with marks/feedback, approval transaction, manual unlock, notifications | >5 MB or wrong MIME rejected; EXIF absent from stored file; approval awards XP exactly once; double-click safe; next chapter unlocks; revision flow allows resubmission | 16–20 h |
| **M6** | Rewards + avatar basics | XP ledger + levels UI, badge seeding/evaluation, teacher badge award, starter avatar picker + renderer, unlock celebration | XP total equals ledger sum; level boundaries correct; badge awarded once; avatar choice persists; celebration plays on unlock | 16–22 h |
| **M7** | Teacher class overview | Batch page with "Needs Attention" (pending reviews, failed attempts, absences), roster with avatars/progress, attendance grid, one-click actions | Teacher sees only own batches; attendance upsert idempotent; counts match DB; actions work on mobile | 12–16 h |
| **M8** | Hardening, pilot content, deploy | Accessibility + mobile pass, Bangla typography/numerals, error/empty states, seed two pilot courses, production deploy, validation-agent audit | RBAC matrix tested manually; Lighthouse a11y ≥ 90 on key pages; 360 px layout clean; both pilot courses playable end-to-end; zero TS/lint errors | 14–20 h |

**Total: ~130–172 hours ≈ 19–25 weeks at 7 h/week.**

Dependency notes:
- **M0 → M1 → M2** are strictly sequential.
- **M3 and M4** can overlap only after M2 (authoring needs courses; the loop needs one seeded mission).
- **M6 avatar UI** needs illustrator assets; the XP/level/badge half can ship before art lands (use placeholder SVGs).
- **M8** should run one real batch through the full loop before publicizing.

**Suggested vertical-slice order for motivation:** M0, M1, M2, then a thin M3/M4 slice with one hard-coded mission, then M5, then complete M3/M4, then M6–M8.

---

## 9. Validation Gates (before any milestone is "done")

```bash
npx tsc --noEmit
npm run lint
npx drizzle-kit check
npm run test          # Vitest
npm run check:i18n    # scripts/check-i18n.ts
```

Automated tests to write as the code lands:

| Area | Test |
| :--- | :--- |
| Levels | `levelForXp` boundaries (0, 99, 100, 299, 300, 599, 600, 1000) |
| XP | Approving the same mission twice inserts one `xp_event` and adds XP once |
| Unlock | Approval unlocks the next published mission only; override never awards XP; re-approval does not re-unlock |
| Quiz | Grading maps shuffled option order correctly; client payload has no `correctIndex` |
| Allowlist | Case/whitespace normalization; revoked email can be re-invited; non-allowlisted sign-in denied |
| RBAC | Teacher A cannot read/approve Batch B; student cannot fetch another student's submission/media |
| Video | Completion requires full duration + all pause points; heartbeats never decrease `maxWatchedSeconds` |
| i18n | Key parity and no empty BN values |
| Uploads | Size/MIME/magic-byte rejection; media ownership on attach |

Manual matrix before pilot: Admin / Teacher / Student × (own data, other's data, locked mission, direct URL access).

---

## 10. Deferred (Phase 2+) — schema intentionally absent

| Phase | Feature | Future tables (additive only) |
| :--- | :--- | :--- |
| 2 | Coins, avatar shop, item unlocks | `coin_events`, `avatar_items`, `student_avatar_items`, `shop_purchases` |
| 2 | Teacher bonus XP/coins | extend `xp_reason` enum; `coin_events` |
| 3 | Leaderboard + team goals | `leaderboard_settings` (per batch), computed views |
| 3 | Preset reactions | `reactions`, `student_reactions` |
| 3 | Parent report links | `parent_report_tokens` (hashed token, expiry, revoked_at) |
| 3 | Certificates, weekly bonus | `certificates`, `weekly_bonus_awards` |
| 3 | Mini-activities | `activities`, `activity_items`, `activity_attempts` |
| 4 | AI helper | `ai_conversations`, `ai_messages`, `ai_usage_daily` (FastAPI) |
| 4 | WhatsApp/SMS | `notification_outbox` (FastAPI worker) |

No v1 table needs to change shape for these; `users.xp` and the ledger already support Phase 2 awards.

---

## 11. Open Risks (tracked, not blocking M0)

| Risk | Mitigation |
| :--- | :--- |
| Vercel Hobby is non-commercial; a fee-charging school may need Pro ($20/mo) | Confirm ToS before launch; if Pro, cut other costs or move to a cheap VPS with Coolify |
| R2 free tier exceeded by photos over time | D3/D4 caps; 1 MB target; lifecycle cleanup; monitor bucket size monthly |
| YouTube pause enforcement is bypassable | Completion still requires full watch + answers server-side; treat bypass as cosmetic |
| Some students lack Google accounts | D2 guardian-email + display-name override; document in onboarding |
| `sharp` cold-start/memory on Vercel | 1600 px cap, one image per invocation, 1024 MB function memory |
| Auth.js/Next.js version drift | Pin exact versions in `package.json`; upgrade deliberately with a smoke test |
| Bengali font loading weight on slow connections | Subset weights (400/700), `display: swap`, preload only the active locale |

---

## 12. Definition of Done for v1

1. An admin can invite a teacher and a student, create a course/batch, enroll the student.
2. A teacher can author and publish a complete mission in both languages.
3. A student can log in, see the story map, watch the video with enforced pause questions, pass the quiz with hints, submit text + a photo, and wait for review.
4. A teacher can approve, award marks/feedback, and the next chapter unlocks with XP and a celebration.
5. Everything above works in EN and BN on a 360 px phone, with all server gates verified.
6. No coins, leaderboard, chat, parent report, AI, or simulator code exists in the codebase.

