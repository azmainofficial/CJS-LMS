---
name: sculta-3d
description: Generate lightweight, watertight, PBR-colored 3D .glb game assets using Sculta (pure-Rust headless 3D engine via `sculta-3d`), with studio 4-view PNG inspection. Use when creating or updating 3D robots, pedestals, badges, or STEM props for Creative Juniors LMS.
---

# Sculta 3D Asset Pipeline (Creative Juniors LMS)

Use **Sculta** (`sculta-3d`, pure-Rust WASM/native engine) instead of Blender to build lightweight, watertight `.glb` game models for Three.js.

## Workflow
1. Write declarative **Sculta-Pipe** recipes (Z-up, watertight) in `assets/sculta/<name>.sculta`.
2. Compile to `.glb` + 4-view studio preview PNG:
   ```powershell
   npx -y -p sculta-3d sculta eval --strict --scene --pivot center --out "public/models/<name>.glb" --render ".local-data/<name>-preview.png" --size 640 "assets/sculta/<name>.sculta"
   ```
3. Visually inspect `.local-data/<name>-preview.png` using `read_file` before wiring the model into `Three.js` (`GLTFLoader`).
4. Load from `public/models/<name>.glb` in Next.js components (e.g. `Bibo3DScene`).

## Reference
- Run `npx -y -p sculta-3d sculta spec` to inspect all Sculta-Pipe primitives (`box`, `cyl`, `cone`, `sphere`, `torus`, `gear`, `bevel`, `cut`, `add`, `mat`, `move`, `rot`, `scale`).
- Keep `--strict` enabled so every exported `.glb` is guaranteed watertight (`WT=ok NM=0 B=0`).
