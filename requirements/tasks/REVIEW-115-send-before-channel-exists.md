# REVIEW-115 Review: keep the draft when a message is sent before the channel exists

## Meta

- Task ID: `REVIEW-115`
- Status: `done`
- BUILD Task: `BUILD-115`
- Reviewed commit: `54d25a98`
- Reviewed branch: `jasonluo07/sdk-535-send-before-channel`

---

## §1 Static Code Review

Checklist from `.claude/skills/feature-workflow/REVIEW_RULE.md` §1.1. Scope: the files in BUILD-115 `## Coverage`.

| Check item                                                                                               | Rule           | Result | Note                                                                                                                                                          |
| -------------------------------------------------------------------------------------------------------- | -------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No `any`, `@ts-ignore`, `eslint-disable`, `console.log`, mock delay or untracked TODO in the added lines | §1.1–§1.3 §7   | ✅     |                                                                                                                                                               |
| No hardcoded API key / endpoint / namespace                                                              | §1.4           | ✅     |                                                                                                                                                               |
| core imports no react / DOM; react imports core via its public entry                                     | §1.6 §2.1      | ✅     |                                                                                                                                                               |
| No breaking public-API change                                                                            | §1.7           | ✅     | `sendMessage` keeps its signature. The `sendMessage` of `useChannel` now rejects when the channel does not exist; `serviceContext.sendMessage` still resolves |
| New public API exported from the entry                                                                   | §2.2           | ✅     | `ChannelNotReadyError`, `isChannelNotReadyError`                                                                                                              |
| Explicit return types; props typed; no hardcoded colors                                                  | §3.1 §4.1 §4.2 | ✅     |                                                                                                                                                               |
| core and react versions equal                                                                            | §5             | ✅     |                                                                                                                                                               |

---

## §3 Functional Validation

Environment: demo `/slow-join` in Chrome, 375px and 760px side by side. The mock answers the metadata request after 10 seconds. The same page was run on `main` for comparison.

| R#  | Check                                                                           | Result                                                                                                                                                    |
| --- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Type, attach a file and press Enter during the wait.                            | ✅ No request. The text and the file stay and the send button is disabled. On `main` the text is cleared, nothing is sent, and `onMessageSent` is called. |
| R2  | Type during the wait.                                                           | ✅                                                                                                                                                        |
| R3  | Send the same draft after the wait, by Enter (375px) and by the button (760px). | ✅ One request each, with the text and the file.                                                                                                          |
| R4  | Keep the attachment through the wait.                                           | ✅ On `main` it disappears when the channel arrives. Vitest covers a replaced and a closed channel.                                                       |
| R5  | Call `serviceContext.sendMessage` during the wait.                              | ✅ `onSseError` gets one `ChannelNotReadyError`. `onMessageSent` is not called.                                                                           |
| R6  | Send after a failed metadata request (500).                                     | ✅ The message is sent.                                                                                                                                   |
| R7  | Preview mode.                                                                   | ✅ Vitest: the text input and the send button stay disabled.                                                                                              |
| R8  | `lint:packages`, `typecheck`, `build:core`, `build:react`, tests, page errors.  | ✅ Lint has 0 errors. Core 460 and react 893 tests pass. No page errors for an existing and a new conversation. For a failed one, see Findings.           |

R1–R5 were checked for an existing conversation, a new conversation and a failed metadata request.

---

## Findings

No blockers.

Not caused by this change: when a message is sent after the metadata request failed, and the request keeps failing, the page gets an unhandled rejection from `Channel.refetchMetadata`. `main` does the same. The message itself is sent.

---

## Execution Log

- 2026-12-29: REVIEW task created, paired with BUILD-115 (Status: `draft`).
- 2026-12-29: §1 and §3 complete, no blockers (Status: `draft → done`).
