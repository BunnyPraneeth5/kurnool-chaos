# Kurnool Chaos: rules for Antigravity

Browser multiplayer open-city driving game for Bunny and friends, on phones and laptops. Map is real Kurnool (OpenStreetMap), stylized low-poly, dusk lighting. Vite + TypeScript + Three.js, Vitest for tests, Supabase Realtime for rooms, Vercel deploys `main`.

Read `CLAUDE.md` once for the project overview. Where it and this file differ, this file is yours.

## The team and who owns what

Three agents work on one git repo, each in its own folder (git worktrees):

| Who | Folder | Branches | Owns |
|---|---|---|---|
| Codex | `C:\Users\karup\projects\Games\kurnool-chaos` | `codex/...` | the map: `scripts/osm`, `src/map`, `public/map`, placing things in the city |
| Claude | `C:\Users\karup\projects\Games\kurnool-chaos-claude` | `bunny/...` | gameplay, events, modes, UI, network; reviews and merges everyone's work |
| **You (Antigravity)** | `C:\Users\karup\projects\Games\kurnool-chaos-antigravity` | `ag/...` | **3D assets**: game-ready vehicles and buildings, in your own new files |

- Work only in your folder. Never open, edit or run git commands in the other two folders.
- Put your code in new files under `src/assets/` and your tests under `tests/assets-*.test.ts`. Do not edit any existing file unless the task says so by name. If a task needs a change in someone else's file, stop and say so in your report; Claude makes that change.
- Never check out a branch that belongs to someone else (a branch can only be open in one folder anyway).
- Never push, never merge, never touch `main`. Commit on your `ag/...` branch only. Claude reviews it, Bunny approves, Claude merges.

## Phone budget for every model

Friends play on mid-range Android phones with dozens of vehicles on screen, so the hard limit is **draw calls** (one per mesh), not detail:

- **One mesh per vehicle.** Merge every part into a single `THREE.BufferGeometry` with **vertex colours** (`color` attribute). No groups of meshes. The only allowed extra is one small mesh for flashing beacons (police, ambulance), so 2 at most.
- **Shared materials.** All vehicles share one `MeshLambertMaterial({ vertexColors: true })`. Printed details (number plates, liveries, signboards, destination boards) go on **one shared texture atlas** (one canvas for all vehicles) with UVs, so that material can carry them without extra draw calls.
- **No real lights** (no PointLight, SpotLight). Lamps and glow are bright colours on the mesh. No transparent parts except what replaces the game's existing shadow plane.
- Detail: keep the look of Bunny's reference models; do not simplify them unless a task says so. Report the triangle count of each model.
- Build geometry once and cache it (by colour if the colour changes it). Never rebuild per frame.
- Real metres. Vehicles: nose points along **+Z**, origin at the centre of the footprint on the ground (y = 0), wheels touching y = 0.

## Style

Low-poly, chunky, slightly cartoon, readable from far away at dusk. Bright local colours (auto-rickshaw yellow and green, bus red, police white). Bunny's reference is Gemini's garage viewer (`C:\Users\karup\Downloads\kurnool_chaos_enhanced_3d_vehicle_garage_viewer.html`): match it.

## Rules from the project

- **No new dependencies.** Three.js and its `three/addons` are already installed; use only those.
- **Parody names only** on any signboard, livery or plate for businesses and institutions (hospitals, shops, chains). Never a real company's name, logo or branding. The city, areas, roads and rivers are real and keep their names. Number plates: `AP 21` style is fine.
- **No silent fallbacks.** If something can't be built, throw a clear error.
- UI text, if any: English letters only, everyday spoken Telugu plus proper English.
- Never commit secrets. `.env.local` is gitignored; leave it alone.
- Do not add any AI or tool attribution to commits (no "Co-Authored-By", no "Generated with ...").
- Small commits, one per task.

## Before you say a task is done

1. `npm run typecheck`, `npm test` and `npm run build` all pass.
2. Your test checks the budget: one geometry per vehicle, vertex colours present, the shared material and atlas, size within the task's dimensions.
3. You looked at it in the running game or a dev view: run the dev server on **port 5180** (`npx vite --port 5180 --strictPort`), never on 5173, 5174 or 5176 (others use them).
4. Your report says: the branch and commit, the files, triangles and size of each model, a screenshot (old next to new), what you checked, and what you could not check.
5. Add a short dated entry to `PROGRESS.md` and, for any choice you made, a row in `DECISIONS.md`.

Ask Bunny when the task does not cover a decision. Do not guess on scope.
