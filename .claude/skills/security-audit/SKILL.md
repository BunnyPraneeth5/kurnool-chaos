---
name: security-audit
description: "Security and cheating check for Kurnool Chaos: Supabase keys and RLS, the race results table, Realtime room messages from other players, chat and names shown to others, and what reaches Vercel. Use before sharing the link more widely, after changing src/net/ or supabase/schema.sql, or when someone reports odd behaviour in a room."
argument-hint: "[full | net | data | quick]"
---

# Security audit

Adapted from Claude Code Game Studios (MIT, see `.claude/STUDIO-NOTICE.md`), rewritten for our stack: a static Vite game on Vercel, Supabase Realtime broadcast + presence for rooms, one Supabase table for race results. There is no game server: every phone is trusted by design for its own player (PRD), so the aim is "friends cannot break each other's game or the project", not anti-cheat.

Read-only unless Bunny says to fix something.

## 1. Scope

`full` (default), `net` (rooms and messages), `data` (keys, RLS, results table, build output), `quick` (only High checks). Read `docs/ARCHITECTURE.md` (message shapes, env section) and `DECISIONS.md` first, so accepted trade-offs are not reported as bugs.

## 2. Checks

**Keys and build output (data)**
- Only `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` are baked in by `vite.config.ts`. Grep `src/`, `vite.config.ts`, `scripts/`, `public/` and git history (`git log -p -S` for `service_role`, `sb_secret`, `eyJ`) for any secret key. Check `.env*` files are gitignored.
- After `npm run build`, grep `dist/` for anything key-like other than the publishable key.

**Database (data)** — `supabase/schema.sql` and the code that calls `.from(...)`
- RLS is on for every table. Anonymous users can only insert what they should (race results) and read what is public; no update or delete for anon.
- Insert checks bound the values (time > 0 and sane, name length, race id from a known list), so one player cannot fill the board with nonsense or huge rows.
- Note what still relies on trust (a faked fast time) and say so plainly; that is a known limit of a serverless game, Medium at most unless it breaks the table.

**Room messages (net)** — `src/net/` (`room.ts`, `sync.ts`, `worldWire.ts`, `sharedWorld.ts`, `acts.ts`, `remotePlayers.ts`)
- Every incoming broadcast is checked before use: right type, numbers finite (no `NaN` / `Infinity`), arrays capped (e.g. `hits` at most 8, `ho` at most 48 as ARCHITECTURE says), ids that exist. A bad message from one phone must not crash or freeze the others.
- Hits and damage: the receiver applies the hit rule (`src/combat/rules.ts`) itself, as ARCHITECTURE says, not whatever number arrives.
- Host / owner hand-over cannot be grabbed by a made-up message to take over everyone's world.
- Message flood: one phone sending fast cannot push the room over the Supabase per-second limit for everyone (what happens, and is it handled?).
- Room codes: how guessable they are and what a stranger who joins can do.

**Text shown to other players (net)**
- Player names, chat and signboard text go into the page with `textContent`, never `innerHTML`, everywhere (HUD, lobby, results, chat). Length limits on names and chat.

**Other**
- No debug or cheat switches reachable on the live site by URL that change other players' games.
- `npm audit --omit=dev` summary for the game's own dependencies (report, do not upgrade).

## 3. Severity

- **High**: secret key exposed, RLS off or anon can delete / edit, one message can crash or take over every phone in a room, script injection through names or chat.
- **Medium**: unbounded input to the results table, flooding that can kick a room off Realtime, a fake hit beyond the hit rule.
- **Low**: hardening with no direct abuse found.

A check that could not be run (no access, file missing) is **NOT ASSESSED**, never "passed". Zero matches because a file was not found is not a clean result.

## 4. Report

```markdown
## Security audit: <scope> (<date>)

| ID | Sev | Area | file:line | What a player could do | Fix | Effort |
|----|-----|------|-----------|------------------------|-----|--------|

### Accepted limits (from DECISIONS.md / serverless design)
### Not assessed, and why
### Verdict: OK to share / fix Highs first / NOT ASSESSED
```

Ask before saving to `docs/security/<date>-<scope>.md`, and before any fix. Never print key values in the report, only where they are.
