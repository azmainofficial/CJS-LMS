---
name: scrolltide-motion
description: Scroll-driven storytelling and interactive motion choreography (inspired by Scrolltide AI Studio): self-drawing SVG/energy paths, scroll-linked parallax stages, and sticky progress rails using Framer Motion useScroll/useTransform and CSS scroll timelines.
---

# Scrolltide Motion Skill (Creative Juniors LMS)

Use scroll-driven choreography instead of static fade-in stacks so students feel like they are traveling through a living STEM adventure world.

## Core Patterns
1. **Self-Drawing Quest Rail (`ScrollQuestRail`)**: Bind `useScroll()` + `useSpring()` to a fixed top/side glowing energy bar or SVG `pathLength` so the page responds smoothly to every scroll pixel.
2. **Scroll-Linked Stage Parallax (`ScrollStage`)**: Wrap mission chapters and showcase cards with `useScroll({ target, offset: ["start end", "center center"] })` + `useTransform` for subtle 3D depth lift (`y`, `scale`, `opacity`).
3. **Mobile-First Performance**: Animate only GPU-composited properties (`transform`, `opacity`) and respect `prefers-reduced-motion`.
