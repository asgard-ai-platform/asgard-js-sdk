# REVIEW-108 Review: Ask before an open edit overwrites an agent write

## Meta

- Task ID: `REVIEW-108`
- Status: `done`
- BUILD Task: `BUILD-108`
- Reviewed commit: `a943c2a2`
- Reviewed branch: `jasonluo07/sdk-134-agent-write-conflict`

---

## §1 Static Code Review

Checklist from `.claude/skills/feature-workflow/REVIEW_RULE.md` §1.1. Scope: the files in BUILD-108 `## Coverage`.

### §1.1 Checklist

| Check item                                                        | Rule      | Result | Note                                                                                               |
| ----------------------------------------------------------------- | --------- | ------ | -------------------------------------------------------------------------------------------------- |
| No `any` / `as any`                                               | §1.1      | ✅     |                                                                                                    |
| No `@ts-ignore` / `eslint-disable`                                | §1.2      | ✅     |                                                                                                    |
| No `console.log` in library code                                  | §1.3 §7   | ✅     |                                                                                                    |
| No hardcoded API key / endpoint / namespace                       | §1.4      | ✅     |                                                                                                    |
| Subscriptions / timers torn down                                  | §1.5      | ✅     | The autosave timer is cancelled on reload and on unmount; the watch subscription keeps its cleanup |
| react imports core only via its public entry                      | §1.6      | ✅     |                                                                                                    |
| core imports no react / DOM                                       | §1.6 §2.1 | ✅     |                                                                                                    |
| Public API change goes through `@deprecated`                      | §1.7      | ✅     | No public API change                                                                               |
| New public API exported from the entry                            | §2.2      | ✅     | No new public API; `useFileDraft` is internal                                                      |
| Template type / enum prerequisites                                | §2.3      | ✅     | No new template                                                                                    |
| `botProviderEndpoint`, not `endpoint`                             | §2.4      | ✅     |                                                                                                    |
| Explicit return types on exported functions                       | §3.1      | ✅     |                                                                                                    |
| Shared types centralized, no duplicates                           | §3.2      | ✅     |                                                                                                    |
| Props fully typed                                                 | §4.1      | ✅     |                                                                                                    |
| No hardcoded colors in components                                 | §4.2      | ✅     | Reuses the `.notice` styles                                                                        |
| react / react-dom stay peerDependencies                           | §4.4      | ✅     | No dependency change                                                                               |
| core and react versions equal                                     | §5        | ✅     | Both `0.3.101`                                                                                     |
| Repeated logic / types / JSX extracted                            | §6        | ✅     | The notice reuses the existing styles                                                              |
| No mock delays in library code, dead code, untracked TODO / FIXME | §7        | ✅     | `setTimeout` is the existing 400 ms autosave delay                                                 |

### §1.2 Mechanical Grep

No match for `any`, `@ts-ignore` / `eslint-disable`, `console.log`, deep core imports or new color values. The one `setTimeout` is the autosave delay.

### §1.3 Build / Lint / Format / Typecheck

```
lint:packages: PASS — 0 errors, 4 warnings (none in the changed files)
typecheck:     PASS — core + react + react-demo
format:        PASS — changed files. format:check reports 9 files in requirements/spec/ that this task did not change
build:         PASS — build:core + build:react
test:          PASS — core 460, react 903
```

---

## §3 Functional Validation

Vitest, and react-demo `/file-explorer` (port 5100, Chromium, mock `fs/watch`). Not checked against a real sandbox.

| R#  | Description                                                             | Result | Note                                                                                                                |
| --- | ----------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------- |
| R1  | Notice with two choices, in edit and preview mode                       | Pass   | Vitest; fails on the old code. Demo: wide panel, 343px panel and the built-in aside                                 |
| R2  | No save while the notice is open, or while the comparison runs          | Pass   | Vitest; fails on the old code. Demo: 0 `PUT` in 1.2 s of typing and waiting; the server keeps the agent version     |
| R3  | Load the agent version                                                  | Pass   | Vitest; fails on the old code. Demo: editor and server both hold the agent version, no unsaved mark                 |
| R4  | Keep mine; autosave resumes; a failed save keeps the notice             | Pass   | Vitest; fails on the old code. Demo: also with a forced HTTP 500, then a retry from the keyboard                    |
| R5  | No notice for the viewer's own save                                     | Pass   | Vitest. Demo: three autosaves during typing, no notice, no lost text                                                |
| R6  | Text typed during a save is kept                                        | Pass   | Vitest; fails on the old code                                                                                       |
| R7  | Text typed during a reload is kept                                      | Pass   | Vitest; fails on the old code                                                                                       |
| R8  | Manual reload cancels the pending save and closes the notice            | Pass   | Vitest; fails on the old code                                                                                       |
| R9  | A failed comparison read shows the notice                               | Pass   | Vitest; fails on the old code                                                                                       |
| R10 | Silent reload with no unsaved changes                                   | Pass   | Vitest. Demo: both panels                                                                                           |
| R11 | Three languages, no clipping                                            | Pass   | Demo: zh-TW in all three panels; ja-JP with the failure line at 343px. en-US text through Vitest only               |
| R13 | Leaving the viewer saves the pending text                               | Pass   | Vitest; fails on the old code. Demo: back at once, then reopen: the text is there, in the wide and the 343px panel  |
| R14 | An arriving card does not replace the file while the user has to choose | Pass   | Vitest; fails on the old code. Demo: the file, the text and the notice stay; after the choice a card opens its file |
| R12 | Smoke check                                                             | Pass   | `build:core` and `build:react` pass; no page errors in the demo                                                     |

---

## Findings

None.

---

## Execution Log

- 2026-12-29: REVIEW task created, paired with BUILD-108 (Status: `draft`).
- 2026-12-29: §1 and §3 complete — all R# Pass, 0 BLOCKERs (Status: `draft → in-progress → done`).
- 2026-12-30: R13 and R14 checked after the code review, 0 BLOCKERs.
