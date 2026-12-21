# Creative Juniors LMS — GSD Live State (`.planning/STATE.md`)

> Updated: 2026-12-21 | Active Phase: **v1 MVP Complete (M0–M8) + Security Hardened + Living 3D Game World**

## 1. Current Environment Mode
- **Mode**: 100% Local Dev (`LOCAL_DEV_AUTH=true` in `.env.local`)
- **Database**: Embedded local PostgreSQL via PGlite (`npm run db:local` on `127.0.0.1:5432`, data in `.local-data/pgdata`)
- **Media Storage**: Local disk `.local-data/uploads/` (auto-switches to Cloudflare R2 when `R2_*` env vars are set)
- **Pilot Content**: Seeded via `npm run db:seed` + `npm run db:seed:pilot` (*Robotics for Juniors* & *IoT & Advanced Robotics Level 1*)

## 2. Installed Workspace Skills (`.agents/skills/`)
- `get-shit-done` — Spec-driven anti-context-rot workflow (`.planning/`)
- `sculta-3d` — Pure-Rust headless `.sculta` -> `.glb` 3D modeling (`npm run models:build`)
- `zoo-code` — Zoo (KittyCAD) KCL parametric 3D CAD & Text-to-CAD (`assets/kcl/`)
- `scrolltide-motion` — Scroll-driven storytelling (`ScrollQuestRail`, `ScrollStage`)
- `sprite-stacking` — 2D-canvas stacked-slice pseudo-3D voxel props (`SpriteStackCanvas`)

## 3. Last Verified Gate Run (All Green — Multi-Agent Audit & Game World Upgrade)
- **Security & Encryption**: CSP/HSTS/XFO headers, `sharp` EXIF/GPS photo scrubbing, fail-closed Google `email_verified`, production DB TLS, active-enrollment mission DAL guards, cross-course Teacher media IDOR fix, atomic TOCTOU guards on quiz & submission review, `httpOnly` + `secure` locale cookie.
- **Animation & Performance**: Full Three.js GPU disposal, off-screen/tab-switch rAF pausing, offscreen voxel slice caching + delta-time rotation, GPU-driven `TiltCard` (`useMotionValue`), `useId()` SVG gradients, `MotionConfig reducedMotion="user"`, dynamic `LevelFlowchart3D` import.
- **Living Game World**: Synthesized Web Audio SFX + mute toggle, animated sunlit sky/clouds/stars (`LivingWorldBg`), clickable talking `BiboCompanion` (context-aware EN/BN tips), `ConfettiBurst`, floating `StudentHud` + mobile bottom game dock.
- `npm run models:build` — 22/22 watertight parts (`public/models/bibo-robot.glb`)
- `npm run build` — 26 routes compiled cleanly (Next.js 16.5.3 Turbopack)
- `npm run typecheck` — 0 errors
- `npm run lint` — 0 errors
- `npm run test` — 13 files, 47/47 tests passed
- `npm run check:i18n` — 659 keys, EN <-> BN in sync
- `npm run db:check` — schema matches `drizzle/0000_init.sql`

## 4. Next Immediate Actions (Pick One)
1. **Live Local QA**: Test full Admin -> Teacher -> Student loop at `http://localhost:3000` in both EN and BN.
2. **Production Integration (One-by-One)**:
   - Step A: Connect Neon PostgreSQL (`DATABASE_URL` -> `npm run db:migrate && npm run db:seed`)
   - Step B: Connect Google OAuth (`AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `LOCAL_DEV_AUTH=false`)
   - Step C: Connect Cloudflare R2 (`R2_*` env vars)
   - Step D: Deploy to Vercel
3. **Phase 2 Planning** (only when user requests): Coin economy, Avatar Shop, Teacher Awards.
