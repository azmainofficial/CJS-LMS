# Creative Juniors LMS — Project Agent Rules (`AGENTS.md`)

This workspace contains **Creative Juniors LMS**, an interactive, story-driven, bilingual (Bengali & English) STEM learning platform for students aged **8–14**.

## 1. Source of Truth
Before making architectural or product decisions, consult the track specifications in [`docs/`](./docs/):
- `docs/01-product-vision-and-roadmap.md` — Phased roadmap (v1 MVP vs. Phases 2–4), budget (<$20/mo), solo builder constraints.
- `docs/02-story-world-and-narrative.md` — Shared world, regions, robot mascot, bilingual narrative.
- `docs/03-learning-loop-and-curriculum.md` — 5-step mission cycle, unlisted YouTube + pause points, quiz retries, teacher unlock.
- `docs/04-avatars-gamification-and-economy.md` — Layered 2D cartoon avatars, XP/coins/badges, batch leaderboard rules.
- `docs/05-roles-teacher-and-parent-workflow.md` — Admin/Teacher/Student roles, mission form, class overview, parent report.
- `docs/06-ai-helper-and-safety.md` — Child safety, closed enrollment, no student chat, Phase 4 AI guardrails.
- `docs/07-technical-architecture-and-infra.md` — Next.js + TypeScript, Drizzle ORM, Neon PostgreSQL (portable to VPS), Auth.js v5 Google Sign-In allowlist, Tailwind + shadcn/ui + Framer Motion, `next-intl`, Cloudflare R2, Vercel (\$0/mo v1), Phase 4 FastAPI.

## 2. Hard Constraints (Never Violate)
1. **Version 1 Scope Discipline**: Build only Phase 1 (v1 MVP) features unless explicitly asked for a later phase. Do **not** add Python/FastAPI, in-browser simulators, coin shop, leaderboard, or WhatsApp reminders in v1.
2. **Bilingual First**: Every user-facing string must support **English (`en`)** and **Bengali (`bn`)** equally, with a language toggle accessible on every page.
3. **Child Safety (Ages 8–14)**:
   - No public self-signup. Authentication is Google Sign-In strictly gated by an Admin-approved email allowlist.
   - No free-text student-to-student chat or comments.
   - Student photo/video submissions are private to the student, assigned teacher, and admin.
4. **Budget (<\$20/month)**: Prefer zero-cost / self-hosted / free-tier solutions. Theory videos use unlisted YouTube embeds (\$0 streaming cost).
5. **Mobile-First & Responsive**: Must work smoothly on low-to-mid-range mobile phones and laptops over home/office Wi-Fi.

## 3. Multi-Agent Work Distribution
- **Architect Planner (`architect-planner`)**: Designs PostgreSQL schemas, API routes, auth flows, and implementation plans before coding.
- **Full-Stack Builder (`fullstack-builder`)**: Implements Next.js App Router pages, Server Actions/API routes, PostgreSQL/ORM queries, Google Auth allowlist, and i18n.
- **UI & Story Animator (`ui-story-animator`)**: Builds the Duolingo-like playful UI, story map path, layered 2D cartoon avatar renderer, and lightweight v1 animations.
- **Validation Agent (`validation-agent`)**: Runs TypeScript checks, linting, tests, and verifies child-safety, role-based access control (RBAC), and BN/EN bilingual parity before any feature is considered done.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
