# REVIEW-105 Review: Keep a bot reply mounted from its first text to completion

## Meta

- Task ID: `REVIEW-105`
- Status: `done`
- BUILD Task: `BUILD-105`
- Reviewed commit: `70465d80`
- Reviewed branch: `jasonluo07/sdk-153-message-complete-flicker`

---

## §1 Static Code Review

Checklist from `.claude/skills/feature-workflow/REVIEW_RULE.md` §1.1. Scope: the files in BUILD-105 `## Coverage`.

### §1.1 Checklist

| Check item                                                        | Rule      | Result | Note                                                             |
| ----------------------------------------------------------------- | --------- | ------ | ---------------------------------------------------------------- |
| No `any` / `as any`                                               | §1.1      | ✅     |                                                                  |
| No `@ts-ignore` / `eslint-disable`                                | §1.2      | ✅     |                                                                  |
| No `console.log` in library code                                  | §1.3 §7   | ✅     |                                                                  |
| No hardcoded API key / endpoint / namespace                       | §1.4      | ✅     |                                                                  |
| Subscriptions / timers torn down                                  | §1.5      | ✅     | The renderer store unsubscribes on unmount                       |
| react imports core only via its public entry                      | §1.6      | ✅     |                                                                  |
| core imports no react / DOM                                       | §1.6 §2.1 | ✅     | core not touched                                                 |
| Public API change goes through `@deprecated`                      | §1.7      | ✅     | `BotTypingBox` stays exported; `MessageContainer` keeps its type |
| New public API exported from the entry                            | §2.2      | ✅     | No new public API                                                |
| Template type / enum prerequisites                                | §2.3      | ✅     | No new template                                                  |
| `botProviderEndpoint`, not `endpoint`                             | §2.4      | ✅     |                                                                  |
| Explicit return types on exported functions                       | §3.1      | ✅     |                                                                  |
| Shared types centralized, no duplicates                           | §3.2      | ✅     |                                                                  |
| Props fully typed                                                 | §4.1      | ✅     |                                                                  |
| No hardcoded colors in components                                 | §4.2      | ✅     | No style change                                                  |
| react / react-dom stay peerDependencies                           | §4.4      | ✅     | No dependency change                                             |
| core and react versions equal                                     | §5        | ✅     | Both `0.3.101`                                                   |
| Repeated logic / types / JSX extracted                            | §6        | ✅     |                                                                  |
| No mock delays in library code, dead code, untracked TODO / FIXME | §7        | ✅     |                                                                  |

### §1.2 Mechanical Grep

No new match in the changed lines.

### §1.3 Build / Lint / Format / Typecheck

```
lint:packages: PASS — 0 errors
typecheck:     PASS — core + react + react-demo
format:        PASS — changed files
build:         PASS — build:core + build:react
```

---

## §3 Functional Validation

Vitest, and react-demo `/markdown-stream` and `/long-message` (port 5100, Chromium) with the PM's `observe-snippet.js`.
The long reply was also logged frame by frame in the full-bleed and the 375×640 shell. The feedback bar is on in both routes.

| R#  | Description                                              | Result | Note                                                                                                                                                         |
| --- | -------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R1  | No raw markdown at the first text                        | Pass   | Vitest; the tests fail on the old code. Demo: no flash, also on a fresh page and at 4× CPU slowdown                                                          |
| R2  | Plain text when the renderer cannot load                 | Pass   | Vitest. Demo: with the renderer request blocked, the reply shows as plain text                                                                               |
| R3  | Same text element at completion                          | Pass   | Vitest with the feedback bar on and off; the tests fail on the old code. Demo: element kept, no raw markdown, no empty reply                                 |
| R4  | Content in a host `MessageContainer` stays mounted       | Pass   | Vitest only; the test fails on the old code. No demo route streams into a `MessageContainer`                                                                 |
| R5  | Following: ends at the bottom, no upward move            | Pass   | Demo: 0px from the bottom; no `scrollTop` drop at completion, also at 4× slowdown                                                                            |
| R6  | Reading elsewhere: `scrollTop` unchanged                 | Pass   | Demo: difference 0px                                                                                                                                         |
| R7  | Reply over 200 lines                                     | Pass   | Demo, both shells and 4× slowdown. Following: the button is fully visible, 44px from the bottom of the viewport. Reading the first 200 lines: difference 0px |
| R8  | Feedback bar only on a completed reply; no empty wrapper | Pass   | Vitest                                                                                                                                                       |
| R9  | Smoke: build + PM measurement                            | Pass   | core 460 / react 892 tests passed; no page errors                                                                                                            |

The published 0.3.101 on the same demo at 6× slowdown shows the defect: raw markdown for 26ms, then an empty reply for 39ms.

Not validated here: AC6 of BUG-015. It needs Sindri dev with a published SDK version.

---

## Findings

### Critical (must fix before done)

None.

### Important (should fix in this cycle)

None.

### Minor (nice to have)

None.

---

## Execution Log

- 2026-12-28: REVIEW task created, paired with BUILD-105 (Status: `draft`).
- 2026-12-28: §1 complete, 0 ❌; §3 complete, R1–R9 Pass; 0 BLOCKERs (Status: `done`).
