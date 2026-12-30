# REVIEW-116 Review: Show older replies' feedback bar only on hover

## Meta

- Task ID: `REVIEW-116`
- Status: `done`
- BUILD Task: `BUILD-116`
- Reviewed commit: `67896ab4`
- Reviewed branch: `jasonluo07/sdk-174-feedback-visibility`

---

## §1 Static Code Review

Checklist from `.claude/skills/feature-workflow/REVIEW_RULE.md` §1.1. Scope: the files in BUILD-116 `## Coverage`.

| Check item                                                                                               | Rule           | Result | Note                                                                           |
| -------------------------------------------------------------------------------------------------------- | -------------- | ------ | ------------------------------------------------------------------------------ |
| No `any`, `@ts-ignore`, `eslint-disable`, `console.log`, mock delay or untracked TODO in the added lines | §1.1–§1.3 §7   | ✅     |                                                                                |
| No hardcoded API key / endpoint / namespace                                                              | §1.4           | ✅     |                                                                                |
| core imports no react / DOM; react imports core via its public entry                                     | §1.6 §2.1      | ✅     | core is not changed                                                            |
| No breaking public-API change                                                                            | §1.7           | ✅     | `MessageFeedbackBar` gets one optional prop, `isInLatestTurn` (default `true`) |
| Explicit return types; props typed; no hardcoded colors                                                  | §3.1 §4.1 §4.2 | ✅     |                                                                                |
| core and react versions equal                                                                            | §5             | ✅     |                                                                                |

---

## §3 Functional Validation

Environment: demo `/feedback-visibility` in Chrome, 375px and full width side by side. R10 was also checked in a local Mimir against the dev backend.

| R#  | Check                                                                                  | Result                                                                                                                                              |
| --- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Look at the latest turn after it ends. The turn has two replies.                       | ✅ Both bars are shown.                                                                                                                             |
| R2  | Send a message and look at the new turn while it runs, also after Stop is pressed.     | ✅ No bar in that turn is shown, also not under the reply that is already complete. Tab skips the buttons.                                          |
| R3  | Rate an older reply, move the pointer away, reload.                                    | ✅ The bar stays, in its rated state.                                                                                                               |
| R4  | Hover each older unrated reply.                                                        | ✅ Only the bar of that reply is shown. It is hidden when the pointer leaves.                                                                       |
| R5  | Move to a hidden bar with Tab, then leave it.                                          | ✅                                                                                                                                                  |
| R6  | Send a message and look at the turn before it.                                         | ✅ Its unrated bars are hidden.                                                                                                                     |
| R7  | Compare the thread height and `scrollTop` before and after each change.                | ✅ Equal.                                                                                                                                           |
| R8  | Open the dialog, move the pointer away, start a run, cancel.                           | ✅ The dialog stays usable. After cancel, the bar follows R1–R5 again.                                                                              |
| R9  | Emulate a device without hover.                                                        | ✅ All bars of older replies are shown.                                                                                                             |
| R10 | Mimir: a conversation with 7 turns, one with 2 turns, and a new one with a live agent. | ✅ One bar per turn, on the same row as the buttons on the right. Those buttons are always shown. The bar of an older reply is shown only on hover. |
| R11 | Set `enableFeedback={false}`.                                                          | ✅ No bar and no space.                                                                                                                             |
| R12 | Hover an older reply during a run.                                                     | ✅ The bar is shown and its buttons are disabled.                                                                                                   |
| R13 | `lint:packages`, `typecheck`, `build:core`, `build:react`, tests, page errors.         | ✅ Lint has 0 errors. Core 460 and react 903 tests pass. No page errors.                                                                            |

---

## Findings

No blockers.

Not caused by this change: in Mimir, right after a new question is sent, the whole action row of the previous turn disappears for a moment. Mimir decides that row by itself.

---

## Execution Log

- 2026-12-30: REVIEW task created, paired with BUILD-116 (Status: `draft`).
- 2026-12-30: §1 and §3 complete, no blockers (Status: `draft → done`).
