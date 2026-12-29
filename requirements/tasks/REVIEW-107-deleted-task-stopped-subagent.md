# REVIEW-107 Review: Handle deleted tasks and stopped subagents

## Meta

- Task ID: `REVIEW-107`
- Status: `done`
- BUILD Task: `BUILD-107`
- Reviewed commit: `13bb8eda`
- Reviewed branch: `jasonluo07/sdk-161-deleted-task-stopped-subagent`

---

## §1 Static Code Review

Checklist from `.claude/skills/feature-workflow/REVIEW_RULE.md` §1.1. Scope: the files in BUILD-107 `## Coverage`.

### §1.1 Checklist

| Check item                                                        | Rule      | Result | Note                                                                                                          |
| ----------------------------------------------------------------- | --------- | ------ | ------------------------------------------------------------------------------------------------------------- |
| No `any` / `as any`                                               | §1.1      | ✅     |                                                                                                               |
| No `@ts-ignore` / `eslint-disable`                                | §1.2      | ✅     |                                                                                                               |
| No `console.log` in library code                                  | §1.3 §7   | ✅     |                                                                                                               |
| No hardcoded API key / endpoint / namespace                       | §1.4      | ✅     |                                                                                                               |
| Subscriptions / timers torn down                                  | §1.5      | ✅     | No new subscription or timer                                                                                  |
| react imports core only via its public entry                      | §1.6      | ✅     |                                                                                                               |
| core imports no react / DOM                                       | §1.6 §2.1 | ✅     |                                                                                                               |
| Public API change goes through `@deprecated`                      | §1.7      | ✅     | `subagent.complete` status type gains `stopped`, which the backend already sends; `Subagent.status` unchanged |
| New public API exported from the entry                            | §2.2      | ✅     | `SubagentCompleteStatus`, exported with the other types                                                       |
| Template type / enum prerequisites                                | §2.3      | ✅     | No new template                                                                                               |
| `botProviderEndpoint`, not `endpoint`                             | §2.4      | ✅     |                                                                                                               |
| Explicit return types on exported functions                       | §3.1      | ✅     |                                                                                                               |
| Shared types centralized, no duplicates                           | §3.2      | ✅     |                                                                                                               |
| Props fully typed                                                 | §4.1      | ✅     |                                                                                                               |
| No hardcoded colors in components                                 | §4.2      | ✅     | No SDK style change                                                                                           |
| react / react-dom stay peerDependencies                           | §4.4      | ✅     | No dependency change                                                                                          |
| core and react versions equal                                     | §5        | ✅     | Both `0.3.101`                                                                                                |
| Repeated logic / types / JSX extracted                            | §6        | ✅     |                                                                                                               |
| No mock delays in library code, dead code, untracked TODO / FIXME | §7        | ✅     |                                                                                                               |

### §1.3 Build / Lint / Format / Typecheck

```
lint:packages: PASS — 0 errors
typecheck:     PASS — core + react + react-demo
format:        PASS — changed files
build:         PASS — build:core + build:react
```

---

## §3 Functional Validation

Vitest, and react-demo `/task-list` and `/subagent-list` (port 5100, Chromium, static messages).

| R#  | Description                                         | Result | Note                                                                                                               |
| --- | --------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------ |
| R1  | A deleted task leaves the list                      | Pass   | Vitest; the tests fail on the old code                                                                             |
| R2  | Count, "all done" style and empty list              | Pass   | Vitest; the tests fail on the old code. Demo: `2/2` with the muted header icon; no list when all three are deleted |
| R3  | Other unknown task states unchanged                 | Pass   | Vitest. Demo: `cancelled` stays listed, hollow circle, `2/3`, same as on the old code                              |
| R4  | `stopped` gives the same result as `cancelled`      | Pass   | Vitest, also from a live SSE frame; the tests fail on the old code                                                 |
| R5  | Icon, accessible name in three languages, and count | Pass   | Vitest; the tests fail on the old code. Demo: slashed circle, 已取消 / Cancelled / キャンセル, `2/2`               |
| R6  | A stopped subagent can run again                    | Pass   | Vitest                                                                                                             |
| R7  | Smoke: build + demo scenarios                       | Pass   | No page errors. core 468 / react 891 tests passed                                                                  |

On the old code, the same scenarios show `2/3` with the name `task.deleted`, and a check mark with the name `subagent.stopped`.

Not validated here: AC5–AC7 of BUG-018. They need Sindri dev with a published SDK version.

---

## Findings

None.

---

## Execution Log

- 2026-12-29: REVIEW task created, paired with BUILD-107 (Status: `draft`).
- 2026-12-29: §1 complete, 0 ❌; §3 complete, R1–R7 Pass; 0 BLOCKERs (Status: `done`).
