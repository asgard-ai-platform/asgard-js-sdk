# REVIEW-110 Review: Clear the sandbox launch HUD when the run ends before ready

## Meta

- Task ID: `REVIEW-110`
- Status: `done`
- BUILD Task: `BUILD-110`
- Reviewed commit: `7f590304`
- Reviewed branch: `jasonluo07/sdk-135-sandbox-hud-stuck`

---

## §1 Static Code Review

Checklist from `.claude/skills/feature-workflow/REVIEW_RULE.md` §1.1. Scope: the files in BUILD-110 `## Coverage`.

### §1.1 Checklist

| Check item                                                        | Rule      | Result | Note                         |
| ----------------------------------------------------------------- | --------- | ------ | ---------------------------- |
| No `any` / `as any`                                               | §1.1      | ✅     |                              |
| No `@ts-ignore` / `eslint-disable`                                | §1.2      | ✅     |                              |
| No `console.log` in library code                                  | §1.3 §7   | ✅     |                              |
| No hardcoded API key / endpoint / namespace                       | §1.4      | ✅     |                              |
| Subscriptions / timers torn down                                  | §1.5      | ✅     | No new subscription or timer |
| react imports core only via its public entry                      | §1.6      | ✅     |                              |
| core imports no react / DOM                                       | §1.6 §2.1 | ✅     |                              |
| Public API change goes through `@deprecated`                      | §1.7      | ✅     | No public API change         |
| New public API exported from the entry                            | §2.2      | ✅     | No new public API            |
| Template type / enum prerequisites                                | §2.3      | ✅     | No new template              |
| `botProviderEndpoint`, not `endpoint`                             | §2.4      | ✅     |                              |
| Explicit return types on exported functions                       | §3.1      | ✅     |                              |
| Shared types centralized, no duplicates                           | §3.2      | ✅     | No new type                  |
| Props fully typed                                                 | §4.1      | ✅     |                              |
| No hardcoded colors in components                                 | §4.2      | ✅     | No style change              |
| react / react-dom stay peerDependencies                           | §4.4      | ✅     | No dependency change         |
| core and react versions equal                                     | §5        | ✅     | Both `0.3.101`               |
| Repeated logic / types / JSX extracted                            | §6        | ✅     |                              |
| No mock delays in library code, dead code, untracked TODO / FIXME | §7        | ✅     |                              |

### §1.2 Mechanical Grep

No match in the added lines for `any`, `@ts-ignore` / `eslint-disable`, `console.log`, `setTimeout`, deep core imports, or TODO / FIXME.

### §1.3 Build / Lint / Format / Typecheck

```
lint:packages: PASS — 0 errors, 5 warnings (none in the changed files)
typecheck:     PASS — core + react + react-demo
format:        PASS — changed files. format:check reports 9 files in requirements/spec/ that this task did not change
build:         PASS — build:core + build:react
test:          PASS — core 463, react 885
```

---

## §3 Functional Validation

Vitest, and react-demo `/sandbox-hud` (port 5100, simulated backend responses) in Chrome. The two new buttons simulate a run that ends before `ready` and a connection that the server cuts. The same two buttons were also run with the `channel.ts` of `main`: the HUD stayed in both cases.

| R#  | Description                                             | Result | Note                                                                                                                         |
| --- | ------------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------- |
| R1  | Run ends while launching → HUD disappears               | Pass   | The HUD and the run indicator disappeared within 20 ms of `run.done`. On `main` the HUD was still there more than 6 s later. |
| R2  | Connection fails while launching → same as R1           | Pass   | Both disappeared within 10 ms of the failure. On `main` the HUD was still there 8 s later.                                   |
| R3  | Run ends after `ready` → ready beat and fade-out finish | Pass   | `run.done` arrived 1.2 s after `ready`. The HUD left 0.3 s after that, at the end of the fade-out.                           |
| R4  | Next run waits for the 1 s threshold again              | Pass   | The HUD appeared 1.0 s after the next `launch`.                                                                              |
| R5  | Smoke check                                             | Pass   | No page errors in six scenarios. The warm start did not show the HUD.                                                        |

Two of the three new tests, and one updated test, fail on the code before the fix. The third new test guards R3 and passes on both.

Not tested: the fixed code with a real backend. On Sindri dev (SDK before the fix), 4 of 7 stops during the launch ended the run without `ready`, and the HUD stayed. The first demo button sends the same event order.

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

- 2026-12-29: REVIEW task created, paired with BUILD-110 (Status: `draft`).
- 2026-12-29: §1 and §3 complete — all R# Pass (Status: `draft → in-progress → done`).
