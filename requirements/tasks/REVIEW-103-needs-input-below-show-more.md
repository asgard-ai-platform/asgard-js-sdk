# REVIEW-103 Review: Show the needs-input callout when its line is below "show more"

## Meta

- Task ID: `REVIEW-103`
- Status: `done`
- BUILD Task: `BUILD-103`
- Reviewed commit: `514d9136`
- Reviewed branch: `jasonluo07/sdk-148-needs-input-below-show-more`

---

## §1 Static Code Review

Checklist from `.claude/skills/feature-workflow/REVIEW_RULE.md` §1.1. Scope: the files in BUILD-103 `## Coverage`.

### §1.1 Checklist

| Check item                                                     | Rule      | Result | Note                                                                                          |
| -------------------------------------------------------------- | --------- | ------ | --------------------------------------------------------------------------------------------- |
| No `any` / `as any`                                            | §1.1      | ✅     | The demo's `as never` on the mock message body was there before                               |
| No `@ts-ignore` / `eslint-disable`                             | §1.2      | ✅     |                                                                                               |
| No `console.log` in library code                               | §1.3 §7   | ✅     |                                                                                               |
| No hardcoded API key / endpoint / namespace                    | §1.4      | ✅     | The demo uses the local `/mock-asgard` origin                                                 |
| Subscriptions / observers / timers torn down                   | §1.5      | ✅     | No subscription, observer or timer added                                                      |
| react imports core only via its public entry                   | §1.6      | ✅     |                                                                                               |
| core imports no react / DOM                                    | §1.6 §2.1 | ✅     | core not touched                                                                              |
| Public API change goes through `@deprecated`                   | §1.7      | ✅     | Props of `BotMessageText` unchanged; `splitNeedsInput` is internal and `fromLine` is optional |
| New public API exported from the entry                         | §2.2      | ✅     | No new public API                                                                             |
| Template type / enum prerequisites                             | §2.3      | ✅     | No new template                                                                               |
| `botProviderEndpoint`, not `endpoint`                          | §2.4      | ✅     |                                                                                               |
| Explicit return types on exported functions                    | §3.1      | ✅     |                                                                                               |
| Shared types centralized, no duplicates                        | §3.2      | ✅     |                                                                                               |
| Props fully typed                                              | §4.1      | ✅     |                                                                                               |
| No hardcoded colors in components                              | §4.2      | ✅     | Only layout properties added to the SCSS                                                      |
| react / react-dom stay peerDependencies                        | §4.4      | ✅     | No dependency change                                                                          |
| core and react versions equal                                  | §5        | ✅     | Both `0.3.100`                                                                                |
| Repeated logic / types / JSX extracted                         | §6        | ✅     | Reuses `splitNeedsInput` and `NeedsInputCallout`                                              |
| No `setTimeout` mock delays, dead code, untracked TODO / FIXME | §7        | ✅     |                                                                                               |

### §1.2 Mechanical Grep

```
any / as any                 → (empty)
ts-ignore / eslint-disable   → (empty)
console.log                  → (empty)
setTimeout                   → apps/react-demo/src/mock-server/sse-mock.ts:34 (existing mock stream delay; not changed)
TODO / FIXME                 → (empty)
hex / rgba in added lines    → only the issue number `#148` in comments and test names
```

### §1.3 Build / Lint / Format / Typecheck

```
lint:packages: PASS — 0 errors
typecheck:     PASS — core + react + react-demo
format:check:  9 files reported, all in requirements/spec/; this branch does not change them
build:         PASS — build:core + build:react
```

---

## §3 Functional Validation

Vitest, and react-demo `/long-message` (port 5100, Chromium 1456×1000) with the full-bleed and 375×640 shells side by side.

| R#  | Description                                                   | Result | Note                                                                                                                                                                                                                                                                                         |
| --- | ------------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Marker above the cut → callout in place                       | Pass   | Vitest: callout, markdown, button in this order                                                                                                                                                                                                                                              |
| R2  | Marker below the cut → callout below the button               | Pass   | Vitest. Demo, both shells: button at y=719, callout at y=749; before the change there was no callout                                                                                                                                                                                         |
| R3  | Reveal → callout moves to its line; never two, no raw marker  | Pass   | Vitest, step by step. Demo: two real clicks (253 → 53 → 0 hidden lines); the callout ends between 「項目 450」 and 「以上是全部項目。」                                                                                                                                                      |
| R4  | Streaming unchanged                                           | Pass   | Vitest. Demo: 301 samples at 30 ms, no raw marker. The mock sends the marker in one piece; the case where it arrives in parts is covered by the existing BUILD-101 tests                                                                                                                     |
| R5  | Marker in a code block that opened above the cut → no callout | Pass   | Vitest. Demo reply 「範例」: one callout before and after the reveal                                                                                                                                                                                                                         |
| R6  | Button keeps width, alignment and distance                    | Pass   | Demo: 135px wide, at the left edge of the text, in both shells                                                                                                                                                                                                                               |
| R7  | 20,000 paragraphs → no long task over 200 ms                  | Pass   | Three remounts of both shells: 0 long tasks                                                                                                                                                                                                                                                  |
| R8  | Smoke: build + demo at both widths                            | Pass   | core 460 / react 885 tests passed                                                                                                                                                                                                                                                            |
| R9  | Over 200 lines of hidden callout text → limited               | Pass   | Vitest: 20,000 marker lines draw 100 prompts; 5,000 separate markers draw 200 callouts. Browser, both shells, 20,000 marker lines: longest long task 4,909 ms without the limit, 0 long tasks in three remounts with it; one click shows prompts 1–200 in place and 201–300 below the button |

Also checked: "show more" keeps the scroll position (line 199 at y=693 before and after, line 200 at y=717), and an old callout changes to 「已回覆」 after the user sends a message.

---

## Findings

### Critical (must fix before done)

None.

### Important (should fix in this cycle)

None.

### Minor (nice to have)

1. The hidden-line count includes the marker line. Recorded as a known limit in BUILD-103.

---

## Execution Log

- 2026-12-24: REVIEW task created, paired with BUILD-103 (Status: `draft`).
- 2026-12-24: §1 complete, 0 ❌; §3 complete, R1–R8 Pass; 0 BLOCKERs (Status: `done`).
- 2026-12-24: Re-reviewed after `R9` was added. §1 0 ❌; §3 R1–R9 Pass; 0 BLOCKERs.
