# REVIEW-119 Review: one side panel at a time when two do not fit

## Meta

- Task ID: `REVIEW-119`
- Status: `done`
- BUILD Task: `BUILD-119`
- Reviewed commit: `3850db3c`
- Reviewed branch: `jasonluo07/sdk-189-two-panel-cover`

---

## §1 Static Code Review

Checklist from `.claude/skills/feature-workflow/REVIEW_RULE.md` §1.1. Scope: the files in BUILD-119 `## Coverage`.

### §1.1 Checklist

| Check item                                                        | Rule      | Result | Note                                                                        |
| ----------------------------------------------------------------- | --------- | ------ | --------------------------------------------------------------------------- |
| No `any` / `as any`                                               | §1.1      | ✅     |                                                                             |
| No `@ts-ignore` / `eslint-disable`                                | §1.2      | ✅     |                                                                             |
| No `console.log` in library code                                  | §1.3 §7   | ✅     |                                                                             |
| No hardcoded API key / endpoint / namespace                       | §1.4      | ✅     |                                                                             |
| Subscriptions / timers torn down                                  | §1.5      | ✅     | `ResizeObserver` is disconnected when the shell element changes or unmounts |
| react imports core only via its public entry                      | §1.6      | ✅     |                                                                             |
| core imports no react / DOM                                       | §1.6 §2.1 | ✅     | No core change                                                              |
| Public API change goes through `@deprecated`                      | §1.7      | ✅     | No prop added or removed                                                    |
| New public API exported from the entry                            | §2.2      | —      | No new public API                                                           |
| Template type / enum prerequisites                                | §2.3      | —      | Not a template                                                              |
| `botProviderEndpoint`, not `endpoint`                             | §2.4      | ✅     |                                                                             |
| Explicit return types on exported functions                       | §3.1      | ✅     |                                                                             |
| Shared types centralized, no duplicates                           | §3.2      | ✅     |                                                                             |
| Props fully typed                                                 | §4.1      | ✅     |                                                                             |
| No hardcoded colors in components                                 | §4.2      | ✅     |                                                                             |
| react / react-dom stay peerDependencies                           | §4.4      | ✅     |                                                                             |
| core and react versions equal                                     | §5        | ✅     |                                                                             |
| Repeated logic / types / JSX extracted                            | §6        | ✅     |                                                                             |
| No mock delays in library code, dead code, untracked TODO / FIXME | §7        | ✅     |                                                                             |

---

## §3 Functional Validation

Environment: `/narrow-panels` with the mock server, the chatbot that starts at 800px. Chrome, Firefox and WebKit. The browser panel connects to a local neko container.

| R#  | Check                                                                                                                        | Result                                                                                                                                                       |
| --- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R1  | Open both panels at 640, 800 and 1119px.                                                                                     | ✅ The browser panel has the same position and size as the shell, and its close button receives the click. The File Explorer and the chat column are hidden. |
| R2  | Close the browser panel, then repeat with the File Explorer on top.                                                          | ✅ The remaining panel sits beside the chat. The open file is kept.                                                                                          |
| R3  | At 800px with the browser panel open, use a file card, a folder card and the header button.                                  | ✅ The File Explorer covers the shell at the target. Closing it shows the browser panel beside the chat.                                                     |
| R4  | With the File Explorer on top at 800px, change to 1120px and back, then to 375px and back.                                   | ✅ The browser panel is on top after each change.                                                                                                            |
| R5  | At 800px with one panel open and both `autoReveal*` props on, push a card for the other panel. Repeat with both panels open. | ✅ No panel opens and the top panel does not change. The host is notified once per card.                                                                     |
| R6  | Vitest: a file card and a browser card arrive together at 800px with both props on.                                          | ✅ Only the File Explorer opens.                                                                                                                             |
| R7  | At 800px with no panel open and both props on, push each card.                                                               | ✅ The matching panel opens beside the chat.                                                                                                                 |
| R8  | Open both panels at 1120px.                                                                                                  | ✅ Three columns: chat 320px, File Explorer 320px, browser 480px. Both close buttons receive the click.                                                      |
| R9  | With a live stream, change 1120 → 1119 → 800 → 1120px.                                                                       | ✅ Same panel and video elements, the file stays open, no new session or WebSocket.                                                                          |
| R10 | Press Tab through the shell at 800px with each panel on top, then again after closing it.                                    | ✅ Focus stays in the top panel. After closing, the remaining panel and the chat are reachable.                                                              |
| R11 | A tool consent arrives with each panel on top. Answer it.                                                                    | ✅ The dialog is above the panel and the answer is sent.                                                                                                     |
| R12 | One panel at 640, 800 and 1119px. Each panel, both panels and each arriving card at 375px; each panel at 639px.              | ✅ Same as after BUILD-112.                                                                                                                                  |
| R13 | `lint:packages`, `typecheck`, `build:core`, `build:react`, tests, page errors.                                               | ✅ Lint has 0 errors. Core 460 and react 919 tests pass. No page errors in Chrome. WebKit: see Minor.                                                        |

Not checked: a real phone, a real backend, and the consumer products. In Playwright's Firefox no picture arrives from neko, so the picture was checked in Chrome and WebKit only.

---

## Findings

Minor: the WebKit load-time notice recorded in REVIEW-112 (`ResizeObserver loop completed with undelivered notifications`) still appears now and then on the dev server, in 1 of 14 loads. The layout is correct. No change made.

---

## Execution Log

- 2027-01-01: REVIEW task created, paired with BUILD-119 (Status: `draft`).
- 2027-01-01: §1 and §3 complete, no blockers (Status: `draft → done`).
