---
name: scope-check
description: "Read-only check of a Kurnool Chaos phase or task against its plan in TASKS.md and docs/PRD.md: what was added that nobody planned, what was dropped, and what to cut or defer. Use before starting or merging a phase, or when a phase feels like it keeps growing."
argument-hint: "[phase letter or task id, e.g. S, P, B, P.3]"
allowed-tools: Read, Glob, Grep, Bash(git log *), Bash(git diff *)
---

# Scope check

Adapted from Claude Code Game Studios (MIT, see `.claude/STUDIO-NOTICE.md`). Read-only: it writes no files and changes no tasks.

## 1. Find the plan

- The argument is a phase (e.g. `S`) or a task (e.g. `P.3`). None given → ask which one.
- Read that phase's section in `TASKS.md`: its tasks and acceptance criteria are the baseline.
- Read `docs/PRD.md` for what v1 is **not**, and `DECISIONS.md` for scope decisions already taken by Bunny (those count as planned, not creep).
- Phase or task not found, or it has no tasks listed → say so and stop with **NOT ASSESSED**. Never report "on track" against an empty plan.

## 2. Find what was actually built

- `git log --oneline` for commits naming the phase or its task ids (also on branches, `--all`).
- The files those commits touched, and `PROGRESS.md` notes for the phase.
- TODO / FIXME in those files that add work.

No commits or files for the phase → if work has not started, say that and compare only the plan against the PRD.

## 3. Report

```markdown
## Scope check: Phase <X> (<date>)

### Planned (TASKS.md)
- <id> <task> — done / in progress / not started

### Added, not in the plan
| What | Where (commit / file) | Needed? | Size (S/M/L) |

### Dropped or changed from the plan
| Task | What happened | Effect |

### Against the PRD
- Anything that touches what v1 is not (e.g. accounts, servers, monetisation): list it.

### Count
- Planned tasks: N, added: N (+X%), dropped: N

### Suggestion
1. Cut: ...
2. Defer to a later phase: ...
3. Keep (a real discovered need): ...
4. Ask Bunny: ...
```

## 4. Verdict

| Added vs planned | Verdict |
|------------------|---------|
| up to 10% | **PASS** on track |
| over 10% to 25% | **CONCERNS** minor creep |
| over 25% | **FAIL** big creep: cut or re-plan with Bunny |
| plan empty or unreadable | **NOT ASSESSED** |

Additions are not always bad (a phone fix found in play is real), but each one must be named. Never cut anything yourself: the suggestions go to Bunny, who decides (CLAUDE.md: do not guess on scope).
