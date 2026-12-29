# REVIEW-113 Review: open-file card arrival and edit mode for hosts with the explorer off

## Meta

- Task ID: `REVIEW-113`
- Status: `done`
- BUILD Task: `BUILD-113`
- Reviewed commit: `2bf59194`
- Reviewed branch: `jasonluo07/sdk-186-off-explorer-card-arrival`

---

## §1 Static Code Review

Checklist from `.claude/skills/feature-workflow/REVIEW_RULE.md` §1.1. Scope: the files in BUILD-113 `## Coverage`.

### §1.1 Checklist

| Check item                                                        | Rule      | Result | Note                                                                                                         |
| ----------------------------------------------------------------- | --------- | ------ | ------------------------------------------------------------------------------------------------------------ |
| No `any` / `as any`                                               | §1.1      | ✅     |                                                                                                              |
| No `@ts-ignore` / `eslint-disable`                                | §1.2      | ✅     |                                                                                                              |
| No `console.log` in library code                                  | §1.3 §7   | ✅     |                                                                                                              |
| No hardcoded API key / endpoint / namespace                       | §1.4      | ✅     |                                                                                                              |
| Subscriptions / timers torn down                                  | §1.5      | ✅     | No new subscription or timer. The channel is closed on unmount, so no arrival is reported after that         |
| react imports core only via its public entry                      | §1.6      | ✅     |                                                                                                              |
| core imports no react / DOM                                       | §1.6 §2.1 | ✅     |                                                                                                              |
| Public API change goes through `@deprecated`                      | §1.7      | ✅     | Only additions: `onSandboxOpenFileArrival`, `onMessageArrival`, `onEditingChange`, `isEditing`, `setEditing` |
| New public API exported from the entry                            | §2.2      | ✅     | The new members sit on types that are already exported                                                       |
| Template type / enum prerequisites                                | §2.3      | —      | Not a template                                                                                               |
| `botProviderEndpoint`, not `endpoint`                             | §2.4      | ✅     |                                                                                                              |
| Explicit return types on exported functions                       | §3.1      | ✅     |                                                                                                              |
| Shared types centralized, no duplicates                           | §3.2      | ✅     |                                                                                                              |
| Props fully typed                                                 | §4.1      | ✅     |                                                                                                              |
| No hardcoded colors in components                                 | §4.2      | ✅     |                                                                                                              |
| react / react-dom stay peerDependencies                           | §4.4      | ✅     |                                                                                                              |
| core and react versions equal                                     | §5        | ✅     |                                                                                                              |
| Repeated logic / types / JSX extracted                            | §6        | ✅     |                                                                                                              |
| No mock delays in library code, dead code, untracked TODO / FIXME | §7        | ✅     |                                                                                                              |

---

## §3 Functional Validation

Environment: `/off-explorer` with the mock server, two chatbots (375px and 760px), Chrome. R1, R5 and R6 were also checked against the dev backend: the SDK's own `Channel` and client, with a real agent that called `open_sandbox_file` twice.

| R#  | Check                                                                                  | Result                                                                                                          |
| --- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| R1  | The agent pushes a README card.                                                        | ✅ One arrival with `sbx-demo` and the absolute path. Dev backend: each of the two cards reported once.         |
| R2  | The agent pushes a second card for the same file. The backend sends one message twice. | ✅ The second card is reported. The repeated message is not (Vitest).                                           |
| R3  | Click a card from the history.                                                         | ✅ One click, no new arrival. Arrivals never call `onSandboxOpenFile`.                                          |
| R4  | Folder, browser and download cards, and a run that only produces a file.               | ✅ No arrival.                                                                                                  |
| R5  | Reload, leave and come back, switch to another conversation and back.                  | ✅ No arrival in all three. The click still works. Dev backend: no arrival after a reload when idle.            |
| R6  | Reload between two cards of one run.                                                   | ✅ The first card is not reported, the second one is, once. Dev backend: the same.                              |
| R7  | Switch to edit, type, wait for the autosave.                                           | ✅ `isEditing` is `true` before typing and after the save.                                                      |
| R8  | Open another file during an edit, switch to preview, close the panel, close the file.  | ✅ It matches the mode on screen in each step. Vitest covers the image and the read-only source.                |
| R9  | Type and wait for the autosave.                                                        | ✅ `isEditingDirty` is `true` until the save, then `false`.                                                     |
| R10 | The built-in explorer.                                                                 | ✅ Vitest: an arrival still calls `onSandboxOpenFile`, and the existing arrival and panel tests pass unchanged. |
| R11 | README and type comments.                                                              | ✅ Read against the code.                                                                                       |
| R12 | `lint:packages`, `typecheck`, `build:core`, `build:react`, tests, page errors.         | ✅ Lint has 0 errors. Core 468 and react 921 tests pass. No page errors.                                        |

Not checked: the Sindri integration, and Firefox and WebKit. This task adds no layout or browser-specific code.

---

## Findings

No blockers.

---

## Execution Log

- 2026-12-29: REVIEW task created, paired with BUILD-113 (Status: `draft`).
- 2026-12-29: §1 and §3 complete, no blockers (Status: `draft → done`).
