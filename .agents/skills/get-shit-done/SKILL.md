---
name: get-shit-done
description: Spec-driven, anti-context-rot AI engineering workflow (Get Shit Done / GSD): Map Codebase -> Discuss -> Plan -> Execute -> Verify -> Ship, using persistent `.planning/` state files (`STATE.md`, `ROADMAP.md`, `PLAN.md`, `SUMMARY.md`) and atomic verification gates. Use whenever starting a new feature, phase, refactor, or multi-step engineering task.
---

# Get Shit Done (GSD) — Workspace Skill

Prevents **context rot** across long builds and multi-model handoffs by keeping all project state, decisions, plans, and verification evidence on disk in `.planning/`.

## Core Loop
Always execute features in this exact 6-step loop:

1. **Map / Resume**: Read `.planning/STATE.md` and `.planning/ROADMAP.md` first so you know the exact current phase, locked decisions, and next atomic task without re-exploring the whole repo.
2. **Discuss**: Clarify any ambiguous requirements or scope boundaries with the user before writing code. Never silently expand scope beyond the active phase.
3. **Plan**: Write a crisp, atomic task checklist in `.planning/PLAN.md` (files to create/edit, exact verification commands, acceptance criteria). Keep each plan small enough to finish and verify cleanly in one focused wave.
4. **Execute**: Implement tasks cleanly (batching independent reads/edits, delegating isolated work to subagents when helpful). Follow `AGENTS.md` hard constraints strictly.
5. **Verify**: Run every required project gate (`npm run typecheck`, `npm run lint`, `npm run test`, `npm run check:i18n`, `npm run db:check`, `npm run build`) and confirm zero errors before declaring done.
6. **Ship & Checkpoint**: Update `.planning/STATE.md` (and `.planning/ROADMAP.md` checkboxes) with what shipped, verified gate results, and the exact next task so the next session starts with zero context loss.

## State Files (`.planning/`)
- `.planning/STATE.md` — Live working memory: current milestone, active environment mode, known gotchas, and next immediate action.
- `.planning/ROADMAP.md` — High-level phased checklist (v1 MVP + Phases 2–4).
- `.planning/PLAN.md` — Active task blueprint before coding a new feature or phase.
