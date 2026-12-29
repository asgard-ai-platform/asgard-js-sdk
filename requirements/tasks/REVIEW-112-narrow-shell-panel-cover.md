# REVIEW-112 Review: cover the chat with the side panels when the shell is narrow

## Meta

- Task ID: `REVIEW-112`
- Status: `done`
- BUILD Task: `BUILD-112`
- Reviewed commit: `2049cd8d`
- Reviewed branch: `jasonluo07/sdk-177-narrow-panel-overlay`

---

## §1 Static Code Review

Checklist from `.claude/skills/feature-workflow/REVIEW_RULE.md` §1.1. Scope: the files in BUILD-112 `## Coverage`.

### §1.1 Checklist

| Check item                                                        | Rule      | Result | Note                                                                                                  |
| ----------------------------------------------------------------- | --------- | ------ | ----------------------------------------------------------------------------------------------------- |
| No `any` / `as any`                                               | §1.1      | ✅     |                                                                                                       |
| No `@ts-ignore` / `eslint-disable`                                | §1.2      | ✅     |                                                                                                       |
| No `console.log` in library code                                  | §1.3 §7   | ✅     |                                                                                                       |
| No hardcoded API key / endpoint / namespace                       | §1.4      | ✅     | The local neko address and its default password are in the demo mock only                             |
| Subscriptions / timers torn down                                  | §1.5      | ✅     | `ResizeObserver` is disconnected when the shell element changes or unmounts                           |
| react imports core only via its public entry                      | §1.6      | ✅     |                                                                                                       |
| core imports no react / DOM                                       | §1.6 §2.1 | ✅     | No core change                                                                                        |
| Public API change goes through `@deprecated`                      | §1.7      | ✅     | No prop added or removed. The two `autoReveal*` props no longer affect clicks, as the PM spec decides |
| New public API exported from the entry                            | §2.2      | —      | No new public API                                                                                     |
| Template type / enum prerequisites                                | §2.3      | —      | Not a template                                                                                        |
| `botProviderEndpoint`, not `endpoint`                             | §2.4      | ✅     |                                                                                                       |
| Explicit return types on exported functions                       | §3.1      | ✅     |                                                                                                       |
| Shared types centralized, no duplicates                           | §3.2      | ✅     |                                                                                                       |
| Props fully typed                                                 | §4.1      | ✅     |                                                                                                       |
| No hardcoded colors in components                                 | §4.2      | ✅     |                                                                                                       |
| react / react-dom stay peerDependencies                           | §4.4      | ✅     |                                                                                                       |
| core and react versions equal                                     | §5        | ✅     |                                                                                                       |
| Repeated logic / types / JSX extracted                            | §6        | ✅     |                                                                                                       |
| No mock delays in library code, dead code, untracked TODO / FIXME | §7        | ✅     |                                                                                                       |

---

## §3 Functional Validation

Environment: `/narrow-panels` with the mock server, two chatbots side by side (375px and 800px, both adjustable). Chrome, Firefox and WebKit. The browser panel connects to a local neko container.

| R#  | Check                                                                                                      | Result                                                                                                                                           |
| --- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| R1  | Open each panel at 375px, then close it.                                                                   | ✅ The panel has the same position and size as the shell. The close button receives the click. The chat column comes back.                       |
| R2  | Change the width between 375, 639, 640 and 800px with a panel open.                                        | ✅ It covers at 639px and sits beside the chat at 640px. The file stays open. The browser keeps its one WebSocket connection.                    |
| R3  | Replayed cards and new cards of each kind at 375px, with both `autoReveal*` props on.                      | ✅ No panel opens. The host is notified each time. Vitest checks that the target is kept.                                                        |
| R4  | Click each kind of card with both props off.                                                               | ✅ The matching panel opens at the target. Vitest covers 375px and 800px.                                                                        |
| R5  | Press Tab 45 times with a panel covering the chat.                                                         | ✅ Focus never reaches the chat column. After closing, the input accepts focus.                                                                  |
| R6  | A tool consent arrives while the File Explorer covers the chat. Answer once by keyboard and once by mouse. | ✅ The dialog is above the panel, and both answers are sent.                                                                                     |
| R7  | Replayed cards at 800px.                                                                                   | ✅ The File Explorer opens and the browser panel does not. Vitest covers both props. The unsaved-edit condition was checked by reading the code. |
| R8  | Open both panels at 900px, then change to 375px.                                                           | ✅ Only the browser panel shows. Closing it shows the File Explorer, then the chat.                                                              |
| R9  | Full screen at 390×760 with simulated insets (44px and 34px).                                              | ✅ The panel content stays inside the insets.                                                                                                    |
| R10 | `lint:packages`, `typecheck`, `build:core`, `build:react`, tests, page errors.                             | ✅ Lint has 0 errors. Core 460 and react 902 tests pass. No page errors in Chrome and Firefox. WebKit: see Minor.                                |

Not checked: a real phone, a real backend, and the consumer products. In Playwright's Firefox the neko connection stays open but no picture arrives, so the picture was checked in Chrome and WebKit only.

---

## Findings

Minor: WebKit can report `ResizeObserver loop completed with undelivered notifications` while the page loads, if the shell's height changes before the styles are ready. It happened in 1 of 4 loads on the dev server and in 0 of 10 loads of a production build. The layout is correct either way. No change made.

---

## Execution Log

- 2026-12-29: REVIEW task created, paired with BUILD-112 (Status: `draft`).
- 2026-12-29: §1 and §3 complete, no blockers (Status: `draft → done`).
