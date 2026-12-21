---
name: sprite-stacking
description: Pseudo-3D voxel/pixel-art turntable rendering via 2D Canvas sprite stacking (inspired by danielwh2/sprite-stacking). Renders ultra-lightweight rotatable 3D game props (gears, microchips, trophies, mini-bots) at 60 FPS on budget mobile phones without WebGL overhead.
---

# Sprite Stacking Skill (Creative Juniors LMS)

Sprite stacking draws a vertical stack of flat 2D horizontal slices from bottom to top, slightly offset upward per layer (`z * sliceStep`), squashed vertically (`scaleY(0.55)`), and rotated together around the center.

## Component
- Use `SpriteStackCanvas` in `src/components/game/sprite-stack-canvas.tsx`.
- Built-in STEM voxel presets: `"robot"`, `"trophy"`, `"gear"`, `"microchip"`.
- Supports drag-to-spin 360° + smooth auto-turntable + depth shading per slice.

## Adding New Sprite-Stacked Assets
Define a new slice stack (`string[][]` where each character maps to a hex color) in `VOXEL_PRESETS`, or load an external horizontal slice strip PNG and draw each frame slice from bottom (`z = 0`) to top (`z = N - 1`).
