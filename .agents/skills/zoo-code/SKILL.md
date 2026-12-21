---
name: zoo-code
description: Parametric 3D CAD modeling and Text-to-CAD using Zoo (KittyCAD) KCL (KittyCAD Modeling Language), `zoo` CLI, and `KittyCAD/mcp` server. Use when writing `.kcl` parametric CAD models, exporting STEP/GLTF/GLB/STL via Zoo, or running Zoo Text-to-CAD workflows.
---

# Zoo Code (KCL) Skill — Creative Juniors LMS

Use **Zoo (formerly KittyCAD)** and **KCL (KittyCAD Modeling Language)** for parametric, code-first mechanical CAD modeling (`.kcl` → `.glb`, `.step`, `.stl`, `.obj`) alongside or complementary to `sculta-3d`.

## Setup & Authentication
- **CLI**: Install the official Zoo CLI (`zoo`) from https://zoo.dev/docs/cli or via `winget` / `cargo install zoo`.
- **MCP Server**: Official repo [`KittyCAD/mcp`](https://github.com/KittyCAD/mcp) exposes KCL execution, snapshots, format conversion, and Text-to-CAD.
- **Auth**: Set `ZOO_API_TOKEN` in your local environment (or sign in via `zoo auth login`). **Never** paste tokens into chat or commit them to `.env.example` / git.

## KCL Authoring Guidelines
1. Store `.kcl` source files under `assets/kcl/<part-name>.kcl`.
2. Define key structural dimensions as named top-level `const` / `fn` parameters (millimeters for STEM robotics parts, e.g. `@settings(defaultLengthUnit = mm)`).
3. Build sketches cleanly with `startSketchOn(XY)` → `startProfile` → `line` / `arc` → `close()` → `extrude(length = ...)`, applying `fillet` / `chamfer` / `hole` features semantically.
4. Export web-ready `.glb` assets into `public/models/<name>.glb` and visually inspect renders before wiring into Three.js (`GLTFLoader`).

## Common Commands
```powershell
# Authenticate Zoo CLI locally
zoo auth login

# Export a KCL file to GLB or STEP
zoo kcl export --output-format glb assets/kcl/chassis.kcl public/models/chassis.glb

# Generate a starter part with Zoo Text-to-CAD
zoo ml text-to-cad export --output-format glb "A small 2-wheel STEM robot chassis for Arduino"
```
