# REVIEW-104 Review: Keep the question card's submit button disabled until the run ends

## Meta

- Task ID: `REVIEW-104`
- Status: `done`
- BUILD Task: `BUILD-104`
- Reviewed commit: `0d80a0d5`
- Reviewed branch: `jasonluo07/sdk-152-question-card-wait-for-run`

---

## §1 Static Code Review

Checklist from `.claude/skills/feature-workflow/REVIEW_RULE.md` §1.1. Scope: the files in BUILD-104 `## Coverage`.

### §1.1 Checklist

| Check item                                                        | Rule      | Result | Note                                             |
| ----------------------------------------------------------------- | --------- | ------ | ------------------------------------------------ |
| No `any` / `as any`                                               | §1.1      | ✅     |                                                  |
| No `@ts-ignore` / `eslint-disable`                                | §1.2      | ✅     |                                                  |
| No `console.log` in library code                                  | §1.3 §7   | ✅     |                                                  |
| No hardcoded API key / endpoint / namespace                       | §1.4      | ✅     | The demo uses the local `/mock-asgard` origin    |
| Subscriptions / timers torn down                                  | §1.5      | ✅     | None added                                       |
| react imports core only via its public entry                      | §1.6      | ✅     |                                                  |
| core imports no react / DOM                                       | §1.6 §2.1 | ✅     | core not touched                                 |
| Public API change goes through `@deprecated`                      | §1.7      | ✅     | No public API change                             |
| New public API exported from the entry                            | §2.2      | ✅     | No new public API                                |
| Template type / enum prerequisites                                | §2.3      | ✅     | No new template                                  |
| `botProviderEndpoint`, not `endpoint`                             | §2.4      | ✅     |                                                  |
| Explicit return types on exported functions                       | §3.1      | ✅     |                                                  |
| Shared types centralized, no duplicates                           | §3.2      | ✅     |                                                  |
| Props fully typed                                                 | §4.1      | ✅     |                                                  |
| No hardcoded colors in components                                 | §4.2      | ✅     | No style change                                  |
| react / react-dom stay peerDependencies                           | §4.4      | ✅     | No dependency change                             |
| core and react versions equal                                     | §5        | ✅     | Both `0.3.101`                                   |
| Repeated logic / types / JSX extracted                            | §6        | ✅     |                                                  |
| No mock delays in library code, dead code, untracked TODO / FIXME | §7        | ✅     | The 10 s delay is in the demo's mock server only |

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

Vitest, and react-demo `/question-template` (port 5100, Chromium 1456×1100) in the full-bleed and the 375×640 shell.

| R#  | Description                                         | Result | Note                                                                                                               |
| --- | --------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------ |
| R1  | Submit stays disabled while a send would be refused | Pass   | Vitest; the tests fail on the old code. Demo, both shells: a forced click sends no request and the card stays open |
| R2  | Hint explains the wait                              | Pass   | Vitest and demo in three languages. Demo: also while stopping, and after rejoining a live run                      |
| R3  | Original hint when no run is in progress            | Pass   | Vitest. Demo: unanswered card                                                                                      |
| R4  | Answers are kept; nothing is sent by itself         | Pass   | Vitest. Demo, both shells: the button is enabled about 10 s after the card appears                                 |
| R5  | Submit after the run works as before                | Pass   | Demo, both shells: one request, the reply arrives, the card collapses                                              |
| R6  | Pending tool-call consent                           | Pass   | Vitest only. The demo has no card with a pending consent                                                           |
| R7  | Smoke: build + demo at both widths                  | Pass   | core 460 / react 896 tests passed; no page errors                                                                  |

The rejoined live run was simulated in the browser: the test page changed the mock metadata to `RUNNING` and held back the end of the run for 6 s.
The published 0.3.101 on the same demo shows the defect: the card is marked as answered and no request is sent.

Not validated here: AC1 and AC4 of BUG-016. They need Sindri dev with a published SDK version.

---

## Findings

### Critical (must fix before done)

None.

### Important (should fix in this cycle)

None.

### Minor (nice to have)

1. While a tool-call consent is pending, the hint does not say why the button is disabled. Recorded as a known limit in BUILD-104.

---

## Execution Log

- 2026-12-28: REVIEW task created, paired with BUILD-104 (Status: `draft`).
- 2026-12-28: §1 complete, 0 ❌; §3 complete, R1–R7 Pass; 0 BLOCKERs (Status: `done`).
