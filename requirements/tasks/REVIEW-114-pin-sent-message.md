# REVIEW-114 Review: pin the sent message and follow on request

## Meta

- Task ID: `REVIEW-114`
- Status: `done`
- BUILD Task: `BUILD-114`
- Reviewed commit: `78e60658`
- Reviewed branch: `jasonluo07/sdk-157-pin-sent-message`

---

## §1 Static Code Review

Checklist from `.claude/skills/feature-workflow/REVIEW_RULE.md` §1.1. Scope: the files in BUILD-114 `## Coverage`.

### §1.1 Checklist

| Check item                                                        | Rule      | Result | Note                                                                                                                                                            |
| ----------------------------------------------------------------- | --------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No `any` / `as any`                                               | §1.1      | ✅     |                                                                                                                                                                 |
| No `@ts-ignore` / `eslint-disable`                                | §1.2      | ✅     |                                                                                                                                                                 |
| No `console.log` in library code                                  | §1.3 §7   | ✅     |                                                                                                                                                                 |
| No hardcoded API key / endpoint / namespace                       | §1.4      | ✅     |                                                                                                                                                                 |
| Subscriptions / timers torn down                                  | §1.5      | ✅     | `destroy()` cancels the animation, aborts every listener and disconnects both observers                                                                         |
| react imports core only via its public entry                      | §1.6      | ✅     |                                                                                                                                                                 |
| core imports no react / DOM                                       | §1.6 §2.1 | ✅     | No core change                                                                                                                                                  |
| Public API change goes through `@deprecated`                      | §1.7      | ✅     | `scrollToBottom`, `programmaticScrollToBottom`, `isFollowingLatest` and `setFollowingLatest` keep their signatures. `userSendRef` is new and marked `@internal` |
| New public API exported from the entry                            | §2.2      | —      | No new public API                                                                                                                                               |
| Template type / enum prerequisites                                | §2.3      | —      | Not a template                                                                                                                                                  |
| `botProviderEndpoint`, not `endpoint`                             | §2.4      | ✅     |                                                                                                                                                                 |
| Explicit return types on exported functions                       | §3.1      | ✅     |                                                                                                                                                                 |
| Shared types centralized, no duplicates                           | §3.2      | ✅     |                                                                                                                                                                 |
| Props fully typed                                                 | §4.1      | ✅     |                                                                                                                                                                 |
| No hardcoded colors in components                                 | §4.2      | ✅     | The button uses the theme variables                                                                                                                             |
| react / react-dom stay peerDependencies                           | §4.4      | ✅     |                                                                                                                                                                 |
| core and react versions equal                                     | §5        | ✅     |                                                                                                                                                                 |
| Repeated logic / types / JSX extracted                            | §6        | ✅     |                                                                                                                                                                 |
| No mock delays in library code, dead code, untracked TODO / FIXME | §7        | ✅     |                                                                                                                                                                 |

---

## §3 Functional Validation

Environments:

- Demo `/thread-scroll` with the mock server, 375px and wide side by side, measured frame by frame in Chrome, Firefox and WebKit.
- Sindri on the dev backend with a local build of this branch. The test account has no access to the conversations that BUG-017 lists (403), so two new ones with the same content were made: long replies with a question card at the end, and answered questions followed by a canvas.

| R#  | Check                                                                                                  | Result                                                                                                                                           |
| --- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| R1  | Send the first message of a new conversation.                                                          | ✅ `scrollTop` stays 0 in each frame. In Sindri it stays 0 while the reply grows by 1369px.                                                      |
| R2  | Send a long and a short reply. Repeat with reduced motion.                                             | ✅ The message top is at 24px after 500ms and at the end. With reduced motion there is no animation. Sindri: 23.5px.                             |
| R3  | Send a message of 31 lines.                                                                            | ✅ Its bottom is at 96px.                                                                                                                        |
| R4  | Text, tables, question cards, a canvas and completion while pinned.                                    | ✅ The message does not move on screen. Sindri: 0px while a long reply grew by 1648px and a canvas reply by 1000px.                              |
| R5  | Follow, then send.                                                                                     | ✅ The message is pinned and following stops.                                                                                                    |
| R6  | Answer a question card.                                                                                | ✅ The answers are at 24px after the card collapses, also in Sindri.                                                                             |
| R7  | Replay a conversation. Send while a run refuses it.                                                    | ✅ Nothing is pinned and nothing moves.                                                                                                          |
| R8  | Scroll while the reply is short.                                                                       | ✅ Following does not start.                                                                                                                     |
| R9  | Scroll to the end after the reply outgrew the view.                                                    | ✅ Following starts.                                                                                                                             |
| R10 | Wheel, scrollbar, keys, touch, text selection, expanding a block, wheel over a canvas, opening a menu. | ✅ Each one stops following, except the menu. The view does not move again. Touch, tool steps and the menu are covered by Vitest only.           |
| R11 | A host page that can scroll, with replies, video and audio cards.                                      | ✅ The page does not scroll.                                                                                                                     |
| R12 | Focus the input while pinned and after scrolling up.                                                   | ✅ `scrollTop` does not change. Vitest covers a view that gets shorter, as with a keyboard.                                                      |
| R13 | Follow a long reply to its end.                                                                        | ✅ No frame falls behind and none moves up. Sindri: 506 frames, 0 behind.                                                                        |
| R14 | Go more than 50px away and come back.                                                                  | ✅ The button appears within 60ms (Sindri: 88ms) and leaves the accessibility tree at the end.                                                   |
| R15 | Activate the button by mouse, Enter and Space.                                                         | ✅ The view reaches the end and follows. The focus moves to the thread.                                                                          |
| R16 | Compare the button during and after a run.                                                             | ✅ Three dots and an arrow, then only the arrow. The name does not change. The Japanese and English names were checked in the code.              |
| R17 | Button with the docked lists, at 375px and in a wide shell.                                            | ✅ No overlap.                                                                                                                                   |
| R18 | A tall card and a tall canvas while following.                                                         | ✅ The top of the block is at 24px and following stops. Sindri: a card of 1091px in a view of 574px, top at 24.1px.                              |
| R19 | Enter an existing conversation several times.                                                          | ✅ Demo: at the end each time. Sindri: two conversations (3361px and 10358px), twice each, 0px from the end after 3s and 8s, no stop on the way. |
| R20 | Scroll up while the history loads, over text and over a canvas.                                        | ✅ Sindri: the view is pulled down by 0px in 3 of 3 runs.                                                                                        |
| R21 | Enter again while a run is in progress.                                                                | ✅ Starts at the end and follows (demo).                                                                                                         |
| R22 | `lint:packages`, `typecheck`, `build:core`, `build:react`, tests, page errors.                         | ✅ Lint has 0 errors. Core 460 and react 928 tests pass. No page errors in Chrome and Firefox. WebKit: see Minor.                                |

Code review of 2026-12-30, `/thread-scroll` at 375px and wide in Chrome, Firefox and WebKit. The same script on the earlier code passes 2 of 12 checks in WebKit; now it passes 12 of 12 in each browser. All four have a Vitest that fails on the earlier code.

| R#  | Check                                                                    | Result                                                                                         |
| --- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| R23 | Wheel sideways with 3px of drift; wheel up over a scroll box; then grow. | ✅ Still at the end after the content grew by 400px. A wheel up on the thread stops following. |
| R24 | `scrollToBottom('smooth')` and `('instant')` after a short reply.        | ✅ Goes up to the content end and follows.                                                     |
| R25 | `authState` to `loading` and back while pinned.                          | ✅ At the content end and following. Before, the thread was at the very top.                   |
| R26 | Send from `onMessageSent`.                                               | ✅ The message top is at 24px.                                                                 |

Also checked: hiding the thread, showing it again and scrolling it to `scrollHeight` 50ms later, as Odin does. A thread that follows keeps following, and a pinned message stays at 24px, in the three browsers.

Not checked: the on-screen keyboard of a real iPhone or Android phone.

---

## Findings

Fixed during this review: in WebKit, a thread that was following stopped after it was hidden and shown again. The view was 4px taller for a moment, the browser moved the position up, and the system took that for the user looking back. It happened every time. After the fix, 64 of 64 repeats keep following, and a Vitest case covers it.

Minor: WebKit can report `ResizeObserver loop completed with undelivered notifications` while the page loads on the dev server, before the styles are ready. The layout is correct. This is the same finding as in REVIEW-112. No change made.

Note for measuring: when content above the view changes its height late, a sample taken in `requestAnimationFrame` or in a message task can read the position before the `ResizeObserver` corrects it. The recorded output frames show the message at the same place in 143 of 143 frames. With the correction turned off, it jumps by 94px.

---

## Execution Log

- 2026-12-29: REVIEW task created, paired with BUILD-114 (Status: `draft`).
- 2026-12-29: §1 and §3 complete, no blockers (Status: `draft → done`).
- 2026-12-30: R23–R26 checked after the code review, no blockers.
