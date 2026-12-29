# REVIEW-111 Review: Share the docked strip so neither panel collapses to its title row

## Meta

- Task ID: `REVIEW-111`
- Status: `done`
- BUILD Task: `BUILD-111`
- Reviewed commit: `43c02d95`
- Reviewed branch: `jasonluo07/sdk-137-docked-subagent-height`

---

## §1 Static Code Review

Checklist from `.claude/skills/feature-workflow/REVIEW_RULE.md` §1.1. Scope: the files in BUILD-111 `## Coverage`.

### §1.1 Checklist

| Check item                                                        | Rule      | Result | Note                                                        |
| ----------------------------------------------------------------- | --------- | ------ | ----------------------------------------------------------- |
| No `any` / `as any`                                               | §1.1      | ✅     |                                                             |
| No `@ts-ignore` / `eslint-disable`                                | §1.2      | ✅     |                                                             |
| No `console.log` in library code                                  | §1.3 §7   | ✅     |                                                             |
| No hardcoded API key / endpoint / namespace                       | §1.4      | ✅     |                                                             |
| Subscriptions / timers torn down                                  | §1.5      | ✅     | `ResizeObserver` is disconnected in the `useEffect` cleanup |
| react imports core only via its public entry                      | §1.6      | ✅     |                                                             |
| core imports no react / DOM                                       | §1.6 §2.1 | ✅     | No core change                                              |
| Public API change goes through `@deprecated`                      | §1.7      | —      | No public API change                                        |
| New public API exported from the entry                            | §2.2      | —      | No new public API                                           |
| Template type / enum prerequisites                                | §2.3      | —      | Not a template                                              |
| `botProviderEndpoint`, not `endpoint`                             | §2.4      | ✅     |                                                             |
| Explicit return types on exported functions                       | §3.1      | ✅     |                                                             |
| Shared types centralized, no duplicates                           | §3.2      | ✅     |                                                             |
| Props fully typed                                                 | §4.1      | ✅     |                                                             |
| No hardcoded colors in components                                 | §4.2      | ✅     |                                                             |
| react / react-dom stay peerDependencies                           | §4.4      | ✅     |                                                             |
| core and react versions equal                                     | §5        | ✅     |                                                             |
| Repeated logic / types / JSX extracted                            | §6        | ✅     |                                                             |
| No mock delays in library code, dead code, untracked TODO / FIXME | §7        | ✅     |                                                             |

---

## §3 Functional Validation

Environment: `/docked-run-chrome` with the mock server, default 375×640 chatbot and full-width chatbot side by side. Chrome, Firefox and WebKit, except where noted. Heights are measured in the browser. No page errors.

| R#  | Check                                                                                                          | Result                                                                                           |
| --- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| R1  | Long checklist, 1 running subagent; and long checklist, 4 subagents. Strip at its 252px cap.                   | ✅ The subagent list gets 42.5px (its full content) and 60px. On `main` the first case gave 0px. |
| R2  | Long checklist, 1 running subagent.                                                                            | ✅ The 42.5px row is fully visible, with the "Running" line.                                     |
| R3  | Wheel over the task list.                                                                                      | ✅ The list scrolls to its last task.                                                            |
| R4  | 3 tasks and 1 subagent; `/task-list`; `/subagent-list`; `/all-features-wide` (Chrome). No run chrome (Chrome). | ✅ Every list has its full content height. With no run chrome, the strip is absent.              |
| R5  | 3 completed subagents, then 1 running. Then collapse and expand the task panel.                                | ✅ The running row is fully visible after both. The host page does not scroll.                   |
| R6  | Scroll the subagent list to the top, wait 7.5 seconds while tasks are added.                                   | ✅ The list stays at the top.                                                                    |
| R7  | `lint:packages`, `typecheck`, `build:core`, `build:react`, tests.                                              | ✅ Lint has 0 errors. Core 460 and react 890 tests pass.                                         |

Not checked: a real backend, and the consumer products. Vitest covers the scroll logic with simulated geometry, because jsdom does no layout; it does not cover the height split.

---

## Execution Log

- 2026-12-29: REVIEW task created, paired with BUILD-111 (Status: `draft`).
- 2026-12-29: §1 and §3 complete, no blockers (Status: `draft → done`).
