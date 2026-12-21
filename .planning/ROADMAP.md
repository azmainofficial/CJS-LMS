# Creative Juniors LMS — GSD Roadmap (`.planning/ROADMAP.md`)

## Version 1 — MVP (Complete)
- [x] **M0**: Next.js 16 + TypeScript + Tailwind + shadcn/ui + Drizzle + Vitest + i18n scaffold
- [x] **M1**: Auth.js v5 Google allowlist + database sessions + DAL RBAC + 100% local dev mode
- [x] **M2**: Admin console (allowlist, users, courses, batches, enrollments)
- [x] **M3**: Teacher mission authoring (5-step bilingual form, YouTube pause points, quiz, student preview)
- [x] **M4**: Student core loop (dashboard, story map + list view, YouTube soft-lock pause player, shuffled quiz + hints)
- [x] **M5**: Submissions & teacher review (photo upload + private media delivery, atomic approval + XP + unlock, notifications)
- [x] **M6**: Rewards & layered 2D cartoon avatar basics (AvatarRenderer, `/student/avatar`, milestone badges, teacher badge award)
- [x] **M7**: Teacher class overview ("Needs Attention", roster quick actions) & `Asia/Dhaka` attendance grid
- [x] **M8**: Hardening (allowlist self-lockout fix, bilingual error/loading boundaries, pilot course seeder)
- [x] **UI Overhaul**: Creative Juniors logo + Nano Banana bright 3D toy-game UI + Sculta 3D Bibo `.glb` + Three.js 3D Level Flowchart + Sprite-Stacked voxel props + Scrolltide scroll motion

## Launch Integration (Next)
- [ ] Connect Neon PostgreSQL
- [ ] Connect Google Cloud OAuth & disable `LOCAL_DEV_AUTH`
- [ ] Connect Cloudflare R2 private bucket
- [ ] Deploy to Vercel & run pilot batch smoke test

## Phase 2–4 (Deferred per `docs/01` & `AGENTS.md`)
- [ ] **Phase 2**: Coin economy, Avatar Shop, Teacher bonus XP/coins & gifted items
- [ ] **Phase 3**: Opt-out per-batch leaderboard, class team goals, preset reactions, read-only parent report link, mini-activities, certificates
- [ ] **Phase 4**: Python FastAPI service, bilingual Mascot AI Helper, WhatsApp/SMS reminders, mascot voice, in-browser simulators
