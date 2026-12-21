# Creative Juniors LMS — Version 2 (v2) Plan

> **Based on:** [09-v1-complete-project-summary.md](./09-v1-complete-project-summary.md) and tracks 01–08
> **Planning date:** December 2026
> **Constraints carried over:** solo builder at about 5–10 hrs/week, running cost **under \$20/month**, ages 8–14 child safety, and 100% EN ↔ BN parity
> **Status:** Approved. Decisions locked on 21 Dec 2026 (see §0). Two small confirmations are still open (§10).

---

## 0. Locked decisions (21 Dec 2026)

| # | Question | Decision | What it changes in this plan |
| :-- | :--- | :--- | :--- |
| 1 | Start order | **Go-live and foundations first** (v2.0) | No change |
| 2 | Coin rates | The proposed numbers were only AI placeholders, **not final** | Rates and shop prices are **admin-editable settings** (`/admin/settings`), not hard-coded. Placeholder defaults are used only until you set real values. |
| 3 | AI helper | **Part of v2** (v2.3) | v2.3 is now a committed release, not optional. It must run on a **\$0 free-tier** AI provider (see §3, v2.3). |
| 4 | Messaging budget | **\$0. Only free channels.** | No paid WhatsApp Business API or SMS gateway. Use in-app, Web Push, free email tier, and WhatsApp click-to-chat links that a teacher sends manually (see v2.3). |
| 5 | Parent link lifetime | **180 days**, can be revoked | No change |
| 6 | Illustrator art pack | **Coming during v2** | New milestone **M17 Art Pack Integration** in v2.1 |
| 7 | Hosting & Storage | **Vercel + Supabase** (Postgres + Storage) | Supabase replaces Neon and R2 for now. Tight media compression + teacher backup & auto-delete keeps 50+ concurrent student videos comfortably inside the 1 GB free bucket (see M10 & M14). |

---

## 1. What the v1 analysis tells us

### 1.1 What v1 already does well (keep it, don't rebuild it)
- The full core loop works end to end: story → video with soft-lock checkpoints → shuffled quiz with hints → photo submission → teacher approval → XP and auto-unlock.
- All three role experiences are polished: the Roblox-style student world, the Teacher sidebar workspace, and the Admin console.
- The 8-layer, 60+ item avatar system already has **XP level unlocks**. This is the natural base for a coin shop.
- Security is strong: allowlist auth, RBAC/IDOR guards, EXIF scrubbing, CSP/HSTS, atomic XP awards, and an audit log.
- The 3D tooling (Three.js, the Sculta Bibo `.glb`, and the avatar stage) is already in place, so some features planned for Phase 4 can come earlier at low cost.

### 1.2 Gaps and risks found in v1 (v2 must close these first)

| # | Gap | Why it matters | v2 fix |
| :-- | :--- | :--- | :--- |
| G1 | **Still in 100% local mode.** Neon, Google OAuth, and R2 aren't connected yet. | No real student can use v1 yet. | v2.0 production go-live |
| G2 | **Video submissions are off** (`UPLOAD_VIDEO_ENABLED=false`). Track 7 promised videos up to 25 MB. | Robotics builds are best shown moving. | R2 presigned direct video upload |
| G3 | **Tests cover only `src/lib`** (52 unit tests). Server actions, RBAC paths, and the UI flow have no tests. | Regressions in the core loop would reach children unnoticed. | Playwright E2E + server-action integration tests |
| G4 | **No CI pipeline.** The 6 gates run by hand. | Easy to ship a broken build. | GitHub Actions running all 6 gates on every push |
| G5 | **Migration discipline isn't enforced.** A baseline migration (`drizzle/0000_init.sql`) exists, but the local workflow still uses `db:push`. | `push` is unsafe once real data exists. | Production uses only `db:generate` + `db:migrate`, and CI fails if the schema and migrations drift |
| G6 | **No backups, error monitoring, or uptime alerts.** | Lost submissions or silent crashes would hurt trust. | Nightly `pg_dump` to R2, Sentry free tier, uptime ping |
| G7 | **No real-device performance or accessibility check.** The browser verifier was blocked, so there are no Lighthouse numbers. | The heavy 3D world may lag on low-end Android phones. | Performance budget, Lighthouse CI, and a "Lite mode" that turns off 3D |
| G8 | **Only one general rate limit** (the daily quiz cap). | Uploads and server actions can be spammed. | DB-backed rate limiter on uploads, submissions, avatar saves, and reactions |
| G9 | **Pacing tools are thin.** There's no scheduled week-by-week unlock and no "bonus challenge" for fast students (Track 3). | Teachers unlock everything by hand. | Scheduled unlocks + optional bonus missions |
| G10 | **Placeholder art.** `public/avatars/` and `public/mascot/` are empty `.gitkeep` folders, and there's no illustrator style guide yet. | The brand look isn't final. | Art integration milestone (optional, depends on the illustrator) |

---

## 2. v2 vision and goals

> **v2 goal:** Take v1 from a local prototype to a **live, reliable platform for real batches**. Then add the motivation layers (economy, social, parents) that keep 8–14 year olds coming back, without any addictive dark patterns.

| Goal | Measurable target |
| :--- | :--- |
| **Live and reliable** | Pilot batches on production. Uptime of at least 99.5%. Zero lost submissions. Backups verified monthly. |
| **Faster teachers** | Average submission review takes less than 2 minutes. At least 80% of chapters unlock on schedule without manual work. |
| **Stronger motivation** | At least 70% of students finish each week's chapter in the same week. Avatar saves and shop use are tracked. |
| **Parents involved** | At least 60% of parents open their report link within the first month. |
| **Still cheap** | Under \$20/month total at 500 students (see §8). |
| **Still safe** | No free-text student contact. All new tables pass the RBAC and IDOR review. |

---

## 3. v2 release plan (4 incremental releases)

Each release can ship on its own, so real students benefit early.

```mermaid
flowchart LR
    A["v2.0 Launch & Foundations<br/>(~45–55 hrs)"] --> B["v2.1 Economy & Teacher Power Tools<br/>(~55–65 hrs)"]
    B --> C["v2.2 Parents, Social & Mini-Activities<br/>(~55–65 hrs)"]
    C --> D["v2.3 Smart Layer: AI Helper & Reminders<br/>(optional pilot, ~40–50 hrs)"]
    D --> E["v3 (later): Simulators, full 3D avatars, voice"]
```

At 5–10 hrs/week, the total of about **195–235 hours** is roughly **6–10 months**. v2.0 should be live within the first 6–8 weeks.

---

### v2.0 — Production Launch & Engineering Foundations
**Theme:** "Real students, safely." This release must come first.

| Milestone | Scope | Closes |
| :--- | :--- | :--- |
| **M10 Go-Live (Vercel + Supabase)** | **Supabase Postgres:** connect project `iterborxprtpvtphuprz.supabase.co`. App uses the **transaction pooler** (port 6543; `prepare: false` already set in `src/db/index.ts`). Migrations use the **direct/session connection** (`DIRECT_DATABASE_URL`, port 5432). **Lock down the Supabase Data API:** we use Auth.js, not Supabase Auth, so turn the Data API off *or* enable RLS with no policies on every table so the publishable key can't read student data. A free daily Vercel Cron health ping keeps the free project from pausing during holidays. **Storage:** create a **private** Supabase Storage bucket (`student-submissions`) accessed only server-side with `SUPABASE_SECRET_KEY`. **Auth:** keep Auth.js + Google OAuth with the allowlist. Deploy to Vercel, refuse `LOCAL_DEV_AUTH` in production, bootstrap the admin, and load the 2 pilot courses. | G1 |
| **M11 Migrations & CI** | Generate a baseline migration from the current schema. From now on only use `db:generate` + `db:migrate`. Add a GitHub Actions workflow that runs typecheck, lint, test, i18n, db:check, and build. | G4, G5 |
| **M12 Test safety net** | Playwright E2E for the golden path: admin invites → student signs in (test auth) → video → quiz → submit → teacher approves → next chapter unlocks. Add integration tests for the RBAC rules (cross-batch teacher, other student's media). | G3 |
| **M13 Ops & resilience** | Supabase's free plan doesn't give you downloadable backups, so run our own: nightly `pg_dump` via GitHub Actions (encrypted artifact or private backup bucket, 30-day retention) with a restore drill. Sentry free tier for client and server errors. Free uptime monitor. A "System health & storage usage" card on `/admin` showing live MB used out of 1 GB. | G6 |
| **M14 Compressed video & auto-delete lifecycle** | Built specifically to fit **50+ concurrent student videos** inside Supabase's **1 GB free bucket**: (1) **Photos** re-encoded to WebP `≤ 1280px` (~150–250 KB each); (2) **Videos** compressed/capped to **≤ 12 MB** (target 6–10 MB, 480p–720p, max 60 s) so 50 videos use ~400–500 MB; (3) **Teacher Backup & Auto-Delete:** on `/teacher/submissions/[id]`, teacher gets a one-click **"Download Backup"** button (marks `backed_up_at`), then approving auto-deletes the video from Supabase Storage (or a daily cron auto-purges approved videos after 7 days), setting `storage_deleted_at` while keeping text, marks, and feedback forever. | G2 |
| **M15 Performance & Lite mode** | Lighthouse CI budget (mobile LCP under 2.5 s on `/student`). Automatic **Lite mode** on low-memory devices or `saveData`, with a manual toggle. It swaps the 3D world for the 2D story map. Add an installable PWA shell (manifest + icons). | G7 |
| **M16 Rate limiting** | A small DB-backed limiter (`rate_limits` table, sliding window) on uploads, submissions, avatar saves, and later reactions. | G8 |

**Exit criteria:** the pilot batches use production for 2 weeks with no critical bugs, a backup restore is tested once, and CI is green.

---

### v2.1 — Learning Economy & Teacher Power Tools
**Theme:** reward real learning, and save teachers time. This is Phase 2 of the original roadmap.

#### Student side
- **Coins (earned only through learning):** earned from approved missions, first-try quiz passes, bonus challenges, and teacher awards. **No login rewards and no purchases.** The amounts for each action are **set by you in `/admin/settings`** (decision 2). The code ships with placeholder defaults that you replace before launch.
- **Avatar Shop (`/student/shop`):** reuses the existing catalog. Items have a level requirement (already built) *and* an optional coin price. Free starter items stay free. Owned items move to an **Inventory** tab in the Avatar Studio.
- **Teacher gifts:** gifted items appear with a 🎁 "Gift from Teacher" ribbon and a celebration.
- **Evolving Bibo companion (pulled forward from Phase 4, low cost):** Bibo gains parts at XP milestones (antenna → wheels → jetpack → glow core), shown on the 3D world and the dashboard. It reuses the existing Sculta pipeline (`npm run models:build`) with 4–5 `.glb` variants.

#### Teacher side
- **Scheduled pacing:** each mission can have an optional `unlockAt` date per batch, so chapters open week by week. A single daily check runs on page load, with no cron needed.
- **Bonus challenges:** an optional "⭐ Bonus" side-quest attached to a chapter (text + photo), worth coins only, for fast students.
- **Review speed-ups:** feedback snippets per teacher, bulk approve for simple chapters, and keyboard shortcuts (`A` approve, `R` revision, `→` next).
- **Teacher awards panel:** bonus XP (capped per week), coins, preset badges with a note, and avatar item gifts.
- **Mission tools:** duplicate a mission, copy between courses, and reorder chapters by drag.
- **Batch insights:** per-question quiz analytics (most-missed question, average attempts), chapter completion funnel, and CSV export.

#### Art Pack Integration (M17, decision 6)
- Load the illustrator's **style guide** as design tokens (colors, outline weight, shading) in `globals.css`.
- Swap the hand-coded SVG avatar layers in `AvatarRenderer` for the illustrator's **transparent layered art**, item by item. The catalog item IDs stay the same, so saved avatars keep working.
- Replace the mascot placeholders in `public/mascot/` (idle, cheer, think, hint poses). Then expand extra catalog items with AI help that follows the style guide (Track 4).
- Acceptance: each layer is under 30 KB (WebP/SVG), the 2D and 3D looks match, and nothing regresses on low-end phones.

#### Admin side
- **Bulk allowlist CSV import** (email, role, name, default batch) with a dry-run preview.
- **Audit log page** with filters (actor, action, date).
- **Economy settings:** coin earning rates and shop prices, editable without code (stored in a `settings` table).

---

### v2.2 — Parents, Safe Social & Mini-Activities
**Theme:** community and depth, with safety built in. This is Phase 3 of the original roadmap.

- **Parent Report Link (`/report/[token]`):** no login. The token is 32 random bytes, and **only a SHA-256 hash is stored**. Teachers or the admin can revoke or regenerate it, it expires after 180 days, and it's `noindex`. It shows the avatar, level, chapters done, quiz results, teacher feedback, badges, certificates, and attendance. **It never shows a rank.** Add a printable / "Save as PDF" layout, and full EN/BN.
- **Per-batch leaderboard:** Top 5 + your own rank. It's **off by default** and the teacher turns it on per batch. It resets weekly so newcomers can compete.
- **Class team goals:** a shared batch target (for example "30 chapters together") with a progress bar, and a whole-class badge when it's reached.
- **Preset sticker reactions:** 8 stickers (👏 🚀 💡 🤖 ⭐ …) on classmates' *completed chapter* cards, same batch only. Rate-limited, with **no free text**, and the teacher can switch them off.
- **Mini-activities inside missions** (an optional step between video and quiz):
  - **Matching** (term ↔ picture/definition)
  - **Sequencing** (order the circuit-building steps)
  - **Label-the-picture** (drag labels onto an Arduino or robot image)
  - Built with a teacher form, stored as bilingual JSONB payloads, and graded server-side. Touch-friendly with keyboard fallbacks.
- **Course certificates:** an auto-issued bilingual certificate when every chapter in a course is approved. It has a unique serial number and a public `/verify/[serial]` page that shows only the first name, course, and date.
- **Gentle weekly activity bonus:** +coins if the student completed at least one learning action that week. No penalty for missing a week, and no streak counters.
- **Cosmetic story choices:** small choices in a chapter (pick Bibo's paint color, name your rover) that are remembered and shown again later. They don't change the plot (Track 2).

---

### v2.3 — Smart Layer: AI Helper & Free Reminders
**Theme:** advanced help, tightly guardrailed, at **\$0 per month**. This is a committed part of v2 (decision 3). Roll it out to 1–2 batches first, then everyone.

- **Bibo AI Helper (Track 6):**
  - **Provider (free tier):** the recommendation is the **Google Gemini API free tier** (a Flash-class model) through Google AI Studio. Free tiers have tight rate limits, so the per-student daily cap also protects the quota. **Privacy trade-off:** on free tiers, the provider may use prompts to improve its products. So we send **no names, emails, or IDs**, only the lesson context and the redacted question. If a paid budget ever appears, switch to the paid tier, which doesn't use your data for training.
  - **Architecture:** Track 7 planned a separate Python FastAPI service, but a second host costs money or sleeps on free tiers. The recommendation is to run the helper **server-side inside the existing Next.js app on Vercel** (a server action behind `requireRole("student")`) and keep FastAPI for a later phase. *(Confirm in §10.)* **No browser ever calls the AI provider directly.**
  - **Grounding:** prompts include only the current mission's story, takeaway, video checkpoints, and quiz *hints*. **Quiz answers are never sent to the model.**
  - **Guardrails:** topic classifier first (polite refusal when off-topic), PII filter on input and output (phone numbers, addresses, emails redacted), a daily cap per student (for example 15 messages), age-appropriate system prompt, and EN/BN replies that match the UI language.
  - **Safety review:** every conversation is stored (`ai_conversations`, `ai_messages`). Teachers see a flagged-message queue. The admin can turn the helper off per batch or globally.
- **Free reminders (decision 4: \$0, no paid WhatsApp or SMS):**
  - **In-app notification center:** already built in v1. It gets new types: chapter unlocked on schedule, pending video, and unsubmitted build.
  - **Web Push notifications (free):** the PWA from M15 can send push messages through the standard Web Push protocol with VAPID keys. No vendor and no cost. It works on Android Chrome and laptops. On iPhone it works only after the student adds the app to the home screen.
  - **Email digests (free tier):** weekly parent summary and "new chapter" emails through a free email tier such as Resend or Brevo. Free daily limits are enough for 500 families sending weekly. Parents opt in.
  - **WhatsApp click-to-chat (free, manual):** teachers get a "Send on WhatsApp" button that opens their own WhatsApp with a pre-filled message (`wa.me` link), for example the parent report link or a gentle reminder. The teacher sends it from their own phone, so there's no API and no cost.
  - **Not included:** the WhatsApp Business API and SMS gateways, because they charge per message.
- **Mascot voice (low cost):** pre-recorded EN/BN voice lines for Bibo's key reactions (unlock, quiz pass, hint), stored as small `.mp3` files under `public/mascot/`. No AI text-to-speech needed.

---

## 4. Data model changes (Drizzle, via committed migrations)

| Release | New / changed tables | Key constraints |
| :--- | :--- | :--- |
| v2.0 | `rate_limits`, `system_settings`. `submission_media` adds `backed_up_at` and `storage_deleted_at`, and accepts `kind='video'` (capped at 12 MB for the 1 GB Supabase budget). | Unique `(key, window_start)`. Purged rows show an "Archived after backup" state instead of broken media. |
| v2.1 | `coin_events` (signed ledger), `student_avatar_items` (owned items, source = `purchase`/`gift`/`level`), `teacher_awards`, `mission_schedules` (`batch_id, mission_id, unlock_at`), `bonus_challenges`, `bonus_submissions`, `feedback_snippets`. New `xp_reason` values: `teacher_bonus`, `bonus_challenge`. | Ledger idempotency: unique `(student_id, reason, ref_id)`. Balance is always ≥ 0, checked inside the purchase transaction. |
| v2.2 | `parent_report_links` (`token_hash`, `expires_at`, `revoked_at`), `batch_settings` (`leaderboard_enabled`, `reactions_enabled`), `team_goals`, `student_reactions`, `mini_activities`, `mini_activity_attempts`, `certificates` (`serial` unique), `story_choices`. | Reactions only allowed within the same batch, through a DAL check. Token is never stored in plain text. |
| v2.3 | `ai_conversations`, `ai_messages` (`flagged`, `flag_reason`), `ai_usage_daily`, `notification_outbox`, `parent_contacts` (opt-in). | Daily cap enforced in the DB. Parent contact needs an explicit opt-in timestamp. |

**Design rule:** keep the avatar **catalog in code** (`avatar-catalog.ts`, which is versioned and type-safe). Store only **ownership and prices** in the DB.

---

## 5. New and updated routes

| Route | Release | Access |
| :--- | :--- | :--- |
| `/student/shop` | v2.1 | Student |
| `/student/avatar` → adds an Inventory tab | v2.1 | Student |
| `/student/certificates` | v2.2 | Student |
| `/teacher/batches/[id]/insights` | v2.1 | Assigned teacher, admin |
| `/teacher/batches/[id]/schedule` | v2.1 | Assigned teacher, admin |
| `/teacher/batches/[id]/goals` | v2.2 | Assigned teacher, admin |
| `/teacher/ai-review` | v2.3 | Teacher (own batches), admin |
| `/admin/audit`, `/admin/settings`, `/admin/allowlist/import` | v2.1 | Admin |
| `/report/[token]` | v2.2 | Anyone with a valid token (read-only, `noindex`) |
| `/verify/[serial]` | v2.2 | Public (minimal data only) |
| `/api/uploads/video/presign` | v2.0 | Student with mission access |

---

## 6. Security and child-safety additions

1. **Parent links:** hashed tokens, expiry, revocation, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex`, and a rate limit per IP.
2. **Economy integrity:** every coin change goes through the ledger in a transaction, purchases re-check level + balance server-side, and the ledger is never edited directly.
3. **Reactions:** fixed sticker enum, same-batch only, daily cap, teacher kill-switch, and no student names shown to other batches.
4. **AI:** no direct provider calls from the browser, PII redaction, quiz answers excluded, full logging, a per-batch on/off switch, and a parent-facing note that explains the helper.
5. **Privacy operations:** admin tools for **student data export and deletion** (right-to-erasure workflow). Uploads are deleted from R2 when the account is deleted.
6. **Secrets:** production check that `LOCAL_DEV_AUTH` is unset, `AUTH_SECRET` rotation steps documented, and R2 keys scoped to one bucket.

---

## 7. Quality plan

| Layer | v1 | v2 target |
| :--- | :--- | :--- |
| Unit tests | 52 (lib only) | 120+ including economy, scheduling, and mini-activity grading |
| Integration | none | Server actions against a PGlite test DB (RBAC, IDOR, idempotency) |
| E2E | none | Playwright golden path + teacher review + parent link, on mobile and desktop viewports |
| CI | manual | GitHub Actions: 6 gates + E2E on every pull request |
| Performance | not measured | Lighthouse CI budgets, a Lite-mode check on a throttled low-end profile |
| Accessibility | manual | axe checks in E2E, keyboard-only pass of the mission flow |
| i18n | 863 keys | Parity gate unchanged, plus a check that no hard-coded strings appear in new components |

---

## 8. Budget at 500 students (monthly)

| Service | v2.0–v2.2 | v2.3 (pilot) | Notes |
| :--- | :--- | :--- | :--- |
| Vercel Hobby | \$0 | \$0 | Hobby plan, functions in `sin1` |
| Supabase Postgres + Storage (free) | \$0 | \$0 | 500 MB DB + 1 GB Storage. Tight video compression (≤ 12 MB) + post-approval auto-delete keeps 50+ concurrent videos around ~400–500 MB. Daily Vercel ping prevents project pause. |
| Cloudflare R2 | — | — | Deferred until storage outgrows Supabase's 1 GB free tier (`src/lib/r2.ts` kept ready) |
| Sentry / uptime / CI | \$0 | \$0 | Free tiers |
| AI model (Gemini free tier) | — | \$0 | Daily cap per student keeps usage inside free rate limits |
| Web Push + email digests | — | \$0 | VAPID push is free. Email uses a free tier. |
| WhatsApp click-to-chat | — | \$0 | Sent manually by the teacher from their own phone |
| **Total** | **about \$0–1** | **about \$0–1** | Well under \$20. The only possible cost is R2 if media goes over 10 GB. |

---

## 9. Risks and mitigations

| Risk | Mitigation |
| :--- | :--- |
| Scope creep at 5–10 hrs/week | Strict release gates. Each release ships on its own, and nothing from v3 enters v2. |
| 3D lag on cheap phones | Lite mode is automatic, and the 2D story map stays fully functional. |
| Coins feel like a grind or cause unfairness | Coins come only from learning, prices are modest, and nothing affects learning access. |
| Parent link gets forwarded | Short-lived links that can be revoked, minimal data, and no contact details shown. |
| AI says something unsafe | Pilot only, topic and PII filters, logging, a teacher review queue, and a global kill-switch. |
| Data loss after go-live | Nightly backups, a restore drill, and migrations instead of `push`. |

---

## 10. Remaining confirmations

Only two small points remain for later milestones (neither blocks M10 Go-Live):

1. **AI architecture (v2.3):** run the Gemini AI helper inside the Next.js app on Vercel (recommended for \$0), instead of a separate Python FastAPI server?
2. **Evolving Bibo (v2.1):** pull it into v2.1 (cheap thanks to Sculta), or keep it for later?

---

## 11. Next step

Start **M10 Go-Live** right now:

1. **Supabase DB + Storage:** add `DATABASE_URL` (port 6543), `DIRECT_DATABASE_URL` (port 5432), `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SECRET_KEY` to `.env.local` → run `npm run db:migrate` → lock down the Supabase Data API → create private bucket `student-submissions` → run `npm run db:seed`.
2. **Storage adapter:** wire `src/lib/supabase-storage.ts` into photo/video uploads + teacher download-backup & auto-delete lifecycle (M14).
3. **Google OAuth & Vercel:** connect Google OAuth client and deploy to Vercel.
