# REVIEW-109 Review: Keep keyboard focus inside the feedback dialog

## Meta

- Task ID: `REVIEW-109`
- Status: `done`
- BUILD Task: `BUILD-109`
- Reviewed commit: `e697087c`
- Reviewed branch: `jasonluo07/sdk-136-feedback-modal-focus`

---

## §1 Static Code Review

Checklist from `.claude/skills/feature-workflow/REVIEW_RULE.md` §1.1. Scope: the files in BUILD-109 `## Coverage`.

### §1.1 Checklist

| Check item                                                        | Rule      | Result | Note                                   |
| ----------------------------------------------------------------- | --------- | ------ | -------------------------------------- |
| No `any` / `as any`                                               | §1.1      | ✅     |                                        |
| No `@ts-ignore` / `eslint-disable`                                | §1.2      | ✅     |                                        |
| No `console.log` in library code                                  | §1.3 §7   | ✅     |                                        |
| No hardcoded API key / endpoint / namespace                       | §1.4      | ✅     |                                        |
| Subscriptions / timers torn down                                  | §1.5      | ✅     | No new subscription, listener or timer |
| react imports core only via its public entry                      | §1.6      | ✅     |                                        |
| core imports no react / DOM                                       | §1.6 §2.1 | ✅     | core not changed                       |
| Public API change goes through `@deprecated`                      | §1.7      | ✅     | No public API change                   |
| New public API exported from the entry                            | §2.2      | ✅     | No new public API                      |
| Template type / enum prerequisites                                | §2.3      | ✅     | No new template                        |
| `botProviderEndpoint`, not `endpoint`                             | §2.4      | ✅     |                                        |
| Explicit return types on exported functions                       | §3.1      | ✅     |                                        |
| Shared types centralized, no duplicates                           | §3.2      | ✅     | No new type                            |
| Props fully typed                                                 | §4.1      | ✅     |                                        |
| No hardcoded colors in components                                 | §4.2      | ✅     | Only selectors and opacity changed     |
| react / react-dom stay peerDependencies                           | §4.4      | ✅     | No dependency change                   |
| core and react versions equal                                     | §5        | ✅     | Both `0.3.101`                         |
| Repeated logic / types / JSX extracted                            | §6        | ✅     |                                        |
| No mock delays in library code, dead code, untracked TODO / FIXME | §7        | ✅     |                                        |

### §1.2 Mechanical Grep

No match for `any`, `@ts-ignore` / `eslint-disable`, `console.log`, `setTimeout`, deep core imports, TODO / FIXME or new color values.

### §1.3 Build / Lint / Format / Typecheck

```
lint:packages: PASS — 0 errors, 5 warnings (none in the changed files)
typecheck:     PASS — core + react + react-demo
format:        PASS — changed files. format:check reports 9 files in requirements/spec/ that this task did not change
build:         PASS — build:core + build:react
test:          PASS — core 460, react 888
```

---

## §3 Functional Validation

Vitest, and react-demo `/message-feedback` (port 5100, simulated backend responses) in Chromium, Firefox and WebKit. WebKit is the Playwright build, not the Safari app.

| R#  | Description                                                  | Result | Note                                                                                                               |
| --- | ------------------------------------------------------------ | ------ | ------------------------------------------------------------------------------------------------------------------ |
| R1  | Focus stays on the control during a submission               | Pass   | Vitest; fails on the old code. Demo: from Submit and from the checkbox                                             |
| R2  | After a failure, focus is inside and Escape closes           | Pass   | Vitest; fails on the old code. Demo: delayed 404, one `POST` in total                                              |
| R3  | No edit, second request or close during a submission         | Pass   | Vitest. Demo: Enter, Escape and typing have no effect                                                              |
| R4  | Same dimmed look; announced as unavailable or read-only      | Pass   | Vitest for the attributes. Demo: opacity 0.6 on all four controls. Not checked with a screen reader                |
| R5  | Tab and Shift+Tab wrap around                                | Pass   | Vitest; fails on the old code. Demo: real key presses in all three browsers                                        |
| R6  | A click on a blank part keeps focus inside                   | Pass   | Vitest; fails on the old code. Demo: click on the title, then Escape closes                                        |
| R8  | Pressing the backdrop during a submission keeps focus inside | Pass   | Vitest; fails on the old code. Demo: delayed 500, wide and 375px shells in Chrome; Escape closes after the failure |
| R7  | Smoke check                                                  | Pass   | `build:core` and `build:react` pass; wide and 375px shells; no page errors                                         |

---

## Findings

- Fixed: in WebKit, Tab from the comment field left the dialog, because Safari skips checkboxes and buttons. The first version only handled Tab on the first and last control. All checks ran again after the fix.

---

## Execution Log

- 2026-12-29: REVIEW task created, paired with BUILD-109 (Status: `draft`).
- 2026-12-29: §1 and §3 complete — all R# Pass, 0 BLOCKERs (Status: `draft → in-progress → done`).
- 2026-12-30: R8 checked after the code review, 0 BLOCKERs.
