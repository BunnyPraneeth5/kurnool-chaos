---
name: perf-profile
description: "Find what makes Kurnool Chaos slow on phones (Three.js draw calls, per-frame work, memory, network size) against the project's own budgets, and rank fixes. Use when fps drops on a phone, before a playtest, or before merging a phase that adds meshes, AI or network fields."
argument-hint: "[area: map | vehicles | ai | net | ui | full]"
---

# Performance profile

Adapted from Claude Code Game Studios (MIT, see `.claude/STUDIO-NOTICE.md`), aimed at a Vite + TypeScript + Three.js browser game played on phones.

## Budgets (ours, not invented)

Read them from the docs each run, they may change:
- `docs/PRD.md`: 30+ fps on a mid-range Android phone on "low" quality.
- `docs/ARCHITECTURE.md`: physics step cap, low-quality effect pools, the automatic slow-down (`src/world/autoQuality.ts`), the Supabase message and egress budget (state rate f x N², bubble size in KB).

A metric with no budget in the docs is **NOT ASSESSED**, never "fine". Static reading of code finds suspects; only a run on a phone confirms them. Say which is which.

## 1. Scope

Area from the argument (`map`, `vehicles`, `ai`, `net`, `ui`) or `full`. None → ask.

## 2. Look for

**Per frame (`requestAnimationFrame`, `update(dt)` loops):**
- new objects, arrays, `Vector3` / `Matrix4` created every frame instead of reused
- loops over all traffic / pedestrians / buildings where the spatial grid (`src/map/collision.ts`) should be used
- string building, `JSON` work, DOM writes (HUD, minimap) every frame instead of on change
- raycasts or distance checks against everything

**Rendering (Three.js):**
- draw calls: many separate meshes / materials where merged geometry or `InstancedMesh` would do
- new materials or geometries per object instead of shared cached ones
- shadows, transparency and overdraw, pixel ratio on phones
- far things still drawn (no culling or distance cut)

**Memory:**
- geometries / textures / materials not `dispose()`d when removed
- arrays or maps that only grow (snapshots, remote players, effects)
- size of `public/map/kurnool.json` and `terrain.bin` loaded at start

**Network (`src/net/`):**
- message size and rate against the ARCHITECTURE budget; fields sent every message that rarely change

## 3. Measure if possible

If a dev server or the live site is usable, open it in the built-in browser (also at phone size), and read fps, `renderer.info` (draw calls, triangles, geometries, textures) and the console. Use the game's own debug readout if one exists. Write the numbers down with the device used. If nothing could be run, every "current" figure is an estimate and is labelled so.

## 4. Report

```markdown
## Performance: <area> (<date>, <device or "static reading only">)

| Metric | Budget (doc) | Now | Status |
|--------|--------------|-----|--------|
| fps on phone, low | 30+ (PRD) | ... | OK / WARN / OVER / NOT ASSESSED |
| draw calls | none set | ... | NOT ASSESSED |
| state messages/s, full room | 80/s (ARCHITECTURE) | ... | ... |

### Hotspots
| # | file:line | Problem | Likely gain | Effort (S/M/L) |

### Fix order
1. <title>: what, where, expected gain, risk

### Quick wins (under an hour)
### Needs a real phone run to confirm
```

## 5. Decide

For any fix of size M or L, ask Bunny: fix now, add to `TASKS.md`, or accept for now. Do not change code in this skill unless Bunny says to. Ask before saving the report to `docs/perf/<date>-<area>.md`.
