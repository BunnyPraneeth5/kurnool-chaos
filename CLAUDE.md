# Kurnool Chaos

Browser multiplayer open-city driving game, just for fun with friends. Map is real Kurnool (OpenStreetMap), stylized low-poly, dusk lighting. Phones and laptops.

## Stack
- Vite + TypeScript + Three.js (npm, no CDN)
- Supabase Realtime (broadcast + presence) for rooms, one Supabase table for race results
- Vercel static hosting, auto-deploy from GitHub `main`
- Map data: OSM exported once by `scripts/osm/*` into `public/map/kurnool.json`. The game never calls OSM at runtime.

## Modules (src/)
- `map/` load kurnool.json, build road, building, water and landmark meshes, spatial grid for collision
- `vehicles/` one physics model, per-type params (car, auto, bike, bus, lorry)
- `player/` on-foot movement, enter/exit vehicles, camera
- `ai/` local traffic on the road graph (keep left), local cops and heat
- `net/` Supabase room join, presence, state broadcast (rate in ARCHITECTURE), interpolation of remote players
- `race/` race setup, checkpoints, countdown, results
- `ui/` HUD, minimap, touch controls, menus, signboards (English + Telugu)

## Read before working
- `docs/PRD.md` what v1 is and is not
- `docs/ARCHITECTURE.md` data shapes and flows
- `docs/MAP-SPEC.md` map area, landmarks, scale
- `TASKS.md` pick the next unchecked task. `PROGRESS.md` last session's state.
- `reference/port-meridian-demo.html` the original single-file prototype. Reuse its car handling, cops, heat and HUD ideas.

## Helpers (.claude/)
- Skills: `/playtest-report` after a playtest, `/scope-check <phase>` before starting or merging a phase, `/perf-profile <area>` for phone fps, `/security-audit` before sharing the link widely or after changing `src/net/` or `supabase/`.
- Agents: `network-programmer` (src/net, Phase S), `game-designer` (how a mechanic should feel, Phase P/B), `technical-artist` (looks vs phone fps, Phase V). Use them for a specific job only; each one costs extra.

## Rules
- Stay in scope of the current task. Do not touch unrelated files.
- No new dependencies without asking Bunny first.
- No silent mocks or fallbacks. If data or a service is missing, show a clear error.
- Never commit secrets. Only the public `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` go in `.env.local` (gitignored); `vite.config.ts` passes those two into the game, plus the public `CLOUD_ROOMS_URL` (live rooms on Cloudflare, set there for Vercel builds).
- Keep the "© OpenStreetMap contributors" credit on the start screen, the full map, the About page and saved photos. Not on the gameplay screen (Bunny, 2027-01-02).
- Before saying a task is done: `npm run build`, `npm run typecheck` and `npm test` pass, and you ran the game and checked the task's acceptance criteria.
- Small commits, one per task. Branch per bigger feature.
- At session end: update `PROGRESS.md`, tick `TASKS.md`, log choices in `DECISIONS.md`.
- Ask Bunny when stuck or when a decision is not covered by the docs. Do not guess on scope.

## Current focus
Phase 3 and Phase K are merged into `main` (2026-11-27). Open: phone check for K.1-K.3 and K.5, K.4 (needs a real correction), G.1 lobby on the real Jagannatha Gattu, G.5. Phase M (phone controls, moves, fighting): M.1-M.14 merged into `main` (2026-11-28); waiting for Bunny's phone test and friends playtest (M.5, M.7, M.9, M.13, M.14 Bunny checks). Track sessions work on their own branches; the coordinator session merges into `main`.
Next (Bunny, 2026-12-02, after the first friends playtest): Phase S (shared world: bubbles of traffic, people and cops around each player, rooms max 6), then Phase P (throwing rework, hospital comeback spot, landing page, start-area vote, fresh playtest), then Phase B (bank heist), Phase V (realism) last. Research summary: `docs/RESEARCH-NOTES.md`.
Now (Bunny, 2026-12-06, after the friends playtest): **Phase F, free roam chaos** (`docs/design/free-roam.md`, tasks in `TASKS.md`). Split: Claude builds game mechanics (F.x); Codex builds world, realism and models (FC.x) and keeps Phase V. Phase B after F.
Phase L (landscape play, slim SeemaFonu, English-letters wording) merged 2026-12-08; waiting for Bunny's phone check. UI text: English letters only, everyday spoken Telugu plus proper English.

## Gotchas
(add repeated mistakes here as rules)
- A leftover gitignored `scripts/osm/raw.json` from an older map box made `npm run map:build` produce an older map. `loadRaw()` now ignores it when its box differs, with a warning. After a rebuild, check the map and terrain files match what is committed before pushing.
