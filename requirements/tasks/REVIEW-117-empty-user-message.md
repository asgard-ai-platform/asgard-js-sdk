# REVIEW-117 Review: Do not draw a user message without text and attachments

## Meta

- Task ID: `REVIEW-117`
- Status: `done`
- BUILD Task: `BUILD-117`
- Reviewed commit: `c1a98937`
- Reviewed branch: `jasonluo07/sdk-192-empty-user-message`

---

## §1 Static Code Review

Checklist from `.claude/skills/feature-workflow/REVIEW_RULE.md` §1.1. Scope: the files in BUILD-117 `## Coverage`.

| Check item                                                                                               | Rule           | Result | Note                |
| -------------------------------------------------------------------------------------------------------- | -------------- | ------ | ------------------- |
| No `any`, `@ts-ignore`, `eslint-disable`, `console.log`, mock delay or untracked TODO in the added lines | §1.1–§1.3 §7   | ✅     |                     |
| No hardcoded API key / endpoint / namespace                                                              | §1.4           | ✅     |                     |
| core imports no react / DOM; react imports core via its public entry                                     | §1.6 §2.1      | ✅     | core is not changed |
| No breaking public-API change                                                                            | §1.7           | ✅     | No new export       |
| Explicit return types; props typed; no hardcoded colors                                                  | §3.1 §4.1 §4.2 | ✅     |                     |
| core and react versions equal                                                                            | §5             | ✅     |                     |

---

## §3 Functional Validation

Environment: demo `/empty-user-message` in Chrome, 375px and 760px side by side. The same script on the code before this change fails 20 of 25 checks.

| R#  | Check                                                                                              | Result                                                                                                     |
| --- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| R1  | Send empty text; reload; enter a conversation that starts with an empty message.                   | ✅ No bubble. The first message is 16px below the top, the same as without an empty message.               |
| R2  | A message with only an attachment, followed by one with only whitespace.                           | ✅ The attachment is drawn. 16px to the reply, so no gap.                                                  |
| R3  | Count the messages in `messages`; mark the empty one through `renderMessageContent`.               | ✅ It is in both.                                                                                          |
| R4  | Send empty text, then a real message with a long reply. Scroll to 200px and send empty text again. | ✅ `scrollTop` stays 0 during the reply and 200 after the second empty message and its reply.              |
| R5  | A question card and a needs-input callout, each followed by an empty message.                      | ✅ The card can be answered. The callout says that a reply is needed. Before, both were shown as answered. |
| R6  | Two turns followed by an empty message.                                                            | ✅ The last bar is always shown, the first one on hover.                                                   |
| R7  | Export a conversation that starts with an empty message.                                           | ✅ Three entries, none of them blank.                                                                      |
| R8  | `lint:packages`, `typecheck`, `build:core`, `build:react`, tests, page errors.                     | ✅ Lint has 0 errors. Core 460 and react 959 tests pass. No page errors.                                   |

Also checked in Odin (`develop` at `75002b08`, dev backend) with a local build, on the modeling page of a semantic model without cubes. With 0.3.101 there is an empty bubble of 24×16px and 48px above the first message, on entering and after a reload. With this change there is no bubble and 16px. The starter chips stay until the user sends a message, as before. The table list was simulated in the browser; the chat traffic was real.

---

## Findings

- Fixed: a message with only `documentNames` or `filePreviewUrls`, which a host may pass without `blobIds`, was hidden as well. It is drawn as before.
- Minor, there before: a replayed attachment whose text is only whitespace still gets a blank text bubble under the attachment. The SDK trims text on send, so another client would have to write it. No change made.

---

## Execution Log

- 2026-12-30: REVIEW task created, paired with BUILD-117 (Status: `draft`).
- 2026-12-30: §1 and §3 complete, no blockers (Status: `draft → done`).
