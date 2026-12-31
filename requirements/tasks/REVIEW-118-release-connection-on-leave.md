# REVIEW-118 Review: release the kept connection once the backend accepts the message

## Meta

- Task ID: `REVIEW-118`
- Status: `done`
- BUILD Task: `BUILD-118`
- Reviewed commit: `d2d0eeef`
- Reviewed branch: `jasonluo07/sdk-172-release-connection-on-leave`

---

## §1 Static Code Review

Checklist from `.claude/skills/feature-workflow/REVIEW_RULE.md` §1.1. Scope: the files in BUILD-118 `## Coverage`.

| Check item                                                                                               | Rule           | Result | Note                                                         |
| -------------------------------------------------------------------------------------------------------- | -------------- | ------ | ------------------------------------------------------------ |
| No `any`, `@ts-ignore`, `eslint-disable`, `console.log`, mock delay or untracked TODO in the added lines | §1.1–§1.3 §7   | ✅     |                                                              |
| No hardcoded API key / endpoint / namespace                                                              | §1.4           | ✅     |                                                              |
| Every subscription and timer has teardown                                                                | §1.5           | ✅     | A send is released on an answer, an error and an unsubscribe |
| core imports no react / DOM; react imports core via its public entry                                     | §1.6 §2.1      | ✅     |                                                              |
| No breaking public-API change                                                                            | §1.7           | ✅     | `detach` and the prop keep their signatures                  |
| Explicit return types; props typed; no hardcoded colors                                                  | §3.1 §4.1 §4.2 | ✅     |                                                              |
| core and react versions equal                                                                            | §5             | ✅     |                                                              |

---

## §3 Functional Validation

Environment: Mimir (`develop` at `1635696`) on the dev backend with a local build of this branch. "Before" is the deployed dev Mimir with SDK 0.3.101. Times are seconds since the page load started.

| R#  | Check                                                                                                | Result                                                                                                        |
| --- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| R1  | Send, then open another page in the app after 0.15 and 0.3 seconds.                                  | ✅ Answer at 18.5, closed at 18.5. Answer at 22.8, closed at 22.8. Before: closed on leaving, with no answer. |
| R2  | Leave during the reply and during the thinking. Leave with only a GET rejoin open (Vitest).          | ✅ Closed within 0.2 seconds of leaving.                                                                      |
| R3  | No answer for 90 seconds; a send that fails (Vitest).                                                | ✅ Closed at 90 seconds. Closed at the failure, and the timer is gone.                                        |
| R4  | A frame arrives after leaving (Vitest).                                                              | ✅ No consumer callback is called.                                                                            |
| R5  | Go back to the conversation after each walk above.                                                   | ✅ Complete reply, shown once. The backend has one user message and one reply.                                |
| R6  | Mount and unmount `<Chatbot>` without the prop (Vitest).                                             | ✅ Closed at once.                                                                                            |
| R7  | Put the tab in the background for 35 seconds, once during the reply and once before the first event. | ✅ One connection, no reconnect. Every paragraph is on the screen exactly once (12 of 12 and 7 of 7).         |
| R8  | `lint:packages`, `typecheck`, `build:core`, `build:react`, tests.                                    | ✅ Lint has 0 errors. Core 472 and react 887 tests pass.                                                      |

Returning during the thinking (a known problem in the ticket): the backend sent the start of the thinking text again, 740 of 740 characters. The problem did not appear.

---

## Findings

- Fixed: `Channel.close()` cut the connection right after `detach()`, so `keepConnectionOnUnmount` had no effect since `2dc85140` (2026-07-20). With that order, one message sent 1 second before leaving did not reach the backend. The unit tests for each class passed; only the walk in Mimir showed it. `keep-connection-on-unmount.spec.tsx` now covers the whole unmount.
- Closed: the ticket first asked to remove `openWhenHidden: true` (AC2). The PM agreed on 2026-12-31 to keep it, with the reason in the code and a test, see BUILD-118 D1.

---

## Execution Log

- 2026-12-31: REVIEW task created, paired with BUILD-118 (Status: `draft`).
- 2026-12-31: §1 and §3 complete, no blockers (Status: `draft → done`).
