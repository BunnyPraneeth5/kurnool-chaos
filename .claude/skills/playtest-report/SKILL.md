---
name: playtest-report
description: "Turn notes from a Kurnool Chaos playtest (friends' messages, Bunny's phone check, voice-note summaries) into a structured report, and sort every finding into bugs, feel problems, tuning and polish, mapped to TASKS.md. Use after a friends playtest or a phone check."
argument-hint: "[path-to-notes | paste the notes after the command]"
---

# Playtest report

Adapted from Claude Code Game Studios (MIT, see `.claude/STUDIO-NOTICE.md`), cut down for this project.

## 1. Get the notes

- A path was given → read that file.
- Notes were pasted after the command → use them.
- Nothing given → ask Bunny to paste the notes (WhatsApp messages, voice-note summaries, his own list). Do not invent observations.

Ask once, only for what the notes do not say: date, which build (commit or "live site on <date>"), how many players, which phones / laptops, and what the session meant to test (for example "Phase S shared world with 4 players").

## 2. Read the context

- `docs/PRD.md`: what v1 is and is not. An observation that asks for something the PRD rules out is a scope question, not a bug.
- `TASKS.md`: the current phase and its acceptance criteria. Note which tasks the session checked.
- `PROGRESS.md`: what was known broken before the session, so old problems are marked as such.

## 3. Write the report

```markdown
# Playtest: <date>, <short focus>

- Build: <commit or live site + date>
- Players: <count>, devices: <phones / laptops, browser if known>
- Focus: <what this session tested>

## First minutes
- Understood how to start / join a room? <yes / no / partly + note>
- Understood the controls (touch and keys)? <...>

## What worked
- ...

## Bugs (it breaks)
| # | What happened | Device | How often | Severity | Area (src/...) |
|---|---------------|--------|-----------|----------|----------------|

## Feel problems (it works but plays badly)
- ... (who said it, how many players agreed)

## Tuning (numbers feel wrong)
- ... (which value, which file if known)

## Polish (later)
- ...

## Tasks checked
- <task id>: passed / failed / not tried, with the evidence from the notes

## Top 3 to fix next
1. ...
2. ...
3. ...
```

Rules:
- A crash, freeze, desync, fps drop, player stuck, or something plainly wrong goes in **Bugs**, not Feel.
- Keep each player's words close to how they said them; do not upgrade "a bit hard" into "frustrating".
- Mark what one person said versus what most of the group said.
- Severity: High = stops play or breaks multiplayer for everyone; Medium = hurts a feature; Low = cosmetic.
- If the notes do not cover something in the template, write "not covered", never guess.

## 4. Route the findings

Show the report, then for each bug and feel problem propose one line for `TASKS.md` under the right phase (Phase P holds playtest fixes). Show the lines and ask Bunny before adding them. Anything outside the current plan is a scope question for Bunny, not a task.

## 5. Save

Ask: "May I save this to `docs/playtests/<date>-<focus>.md`?" Write it only on yes (create the folder if needed). Do not commit unless asked.
