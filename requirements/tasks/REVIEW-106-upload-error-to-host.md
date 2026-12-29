# REVIEW-106 Review: Report a failed attachment upload to the host

## Meta

- Task ID: `REVIEW-106`
- Status: `done`
- BUILD Task: `BUILD-106`
- Reviewed commit: `9215ed30`
- Reviewed branch: `jasonluo07/sdk-164-upload-error-to-host`

---

## §1 Static Code Review

Checklist from `.claude/skills/feature-workflow/REVIEW_RULE.md` §1.1. Scope: the files in BUILD-106 `## Coverage`.

### §1.1 Checklist

| Check item                                                        | Rule      | Result | Note                                                                                           |
| ----------------------------------------------------------------- | --------- | ------ | ---------------------------------------------------------------------------------------------- |
| No `any` / `as any`                                               | §1.1      | ✅     |                                                                                                |
| No `@ts-ignore` / `eslint-disable`                                | §1.2      | ✅     |                                                                                                |
| No `console.log` in library code                                  | §1.3 §7   | ✅     |                                                                                                |
| No hardcoded API key / endpoint / namespace                       | §1.4      | ✅     |                                                                                                |
| Subscriptions / timers torn down                                  | §1.5      | ✅     | No new subscription or timer                                                                   |
| react imports core only via its public entry                      | §1.6      | ✅     |                                                                                                |
| core imports no react / DOM                                       | §1.6 §2.1 | ✅     |                                                                                                |
| Public API change goes through `@deprecated`                      | §1.7      | ✅     | `onSseError` keeps its type. The upload error text changes from `Upload failed: …` to `HTTP …` |
| New public API exported from the entry                            | §2.2      | ✅     | One optional field, `onSseError`, on the exported context value                                |
| Template type / enum prerequisites                                | §2.3      | ✅     | No new template                                                                                |
| `botProviderEndpoint`, not `endpoint`                             | §2.4      | ✅     |                                                                                                |
| Explicit return types on exported functions                       | §3.1      | ✅     |                                                                                                |
| Shared types centralized, no duplicates                           | §3.2      | ✅     |                                                                                                |
| Props fully typed                                                 | §4.1      | ✅     |                                                                                                |
| No hardcoded colors in components                                 | §4.2      | ✅     | No SDK style change                                                                            |
| react / react-dom stay peerDependencies                           | §4.4      | ✅     | No dependency change                                                                           |
| core and react versions equal                                     | §5        | ✅     | Both `0.3.101`                                                                                 |
| Repeated logic / types / JSX extracted                            | §6        | ✅     |                                                                                                |
| No mock delays in library code, dead code, untracked TODO / FIXME | §7        | ✅     |                                                                                                |

### §1.3 Build / Lint / Format / Typecheck

```
lint:packages: PASS — 0 errors
typecheck:     PASS — core + react + react-demo
format:        PASS — changed files
build:         PASS — build:core + build:react
```

---

## §3 Functional Validation

Vitest, and react-demo `/upload-error` (port 5100, Chromium). The refusals come from the mock server, not from the real seat gate.

| R#  | Description                                   | Result | Note                                                                                                                                              |
| --- | --------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | `uploadFile` rejects with `HttpError`         | Pass   | Vitest with 4024, 1001 and an unreadable body; the tests fail on the old code                                                                     |
| R2  | `onSseError` called once for each failed file | Pass   | Vitest; the tests fail on the old code. Demo: one file gives one call, an image plus a text file give two, offline gives the original `TypeError` |
| R3  | Attachment style unchanged, no reason text    | Pass   | Vitest. Demo: red chip and red thumbnail, no text                                                                                                 |
| R4  | A missing or throwing callback is safe        | Pass   | Vitest                                                                                                                                            |
| R5  | No call on success or on a rejected file pick | Pass   | Vitest. Demo: zero calls after a success and after a `.exe`                                                                                       |
| R6  | README and prop comment updated               | Pass   | Read against the code                                                                                                                             |
| R7  | Smoke: build + demo page with 4024 and 1001   | Pass   | Demo shows `403` with `4024`, then `1001`; no page errors. core 464 / react 893 tests passed                                                      |

On the old code, the same page received zero calls for the 4024 refusal while the chip turned red.

Not validated here: a real 4024 from the backend, and the seat dialog in Sindri (asgard-sindri-pm#267).

---

## Findings

None.

---

## Execution Log

- 2026-12-29: REVIEW task created, paired with BUILD-106 (Status: `draft`).
- 2026-12-29: §1 complete, 0 ❌; §3 complete, R1–R7 Pass; 0 BLOCKERs (Status: `done`).
