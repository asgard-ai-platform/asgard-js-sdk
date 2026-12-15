# REVIEW-102 Review: Render a very long bot text message in batches

## Meta

- Task ID: `REVIEW-102`
- Status: `done`
- BUILD Task: `BUILD-102`
- Reviewed commit: `73787481` (code and demo; reviewed as a working tree on `56fbaf67` before commit, same content)
- Reviewed branch: `jasonluo07/sdk-145-long-message-truncation`

---

## §1 Static Code Review

Checklist from `.claude/skills/feature-workflow/REVIEW_RULE.md` §1.1 (the template's table is a Next.js leftover). Scope: the files in BUILD-102 `## Coverage`.

### §1.1 Checklist

| Check item                                                     | Rule      | Result | Note                                                                                                                    |
| -------------------------------------------------------------- | --------- | ------ | ----------------------------------------------------------------------------------------------------------------------- |
| No `any` / `as any`                                            | §1.1      | ✅     | The demo route's `as never` on the mock message body copies the `needs-input` route; it is demo code, not library code  |
| No `@ts-ignore` / `eslint-disable`                             | §1.2      | ✅     |                                                                                                                         |
| No `console.log` in library code                               | §1.3 §7   | ✅     |                                                                                                                         |
| No hardcoded API key / endpoint / namespace                    | §1.4      | ✅     | The demo uses the local `/mock-asgard` origin like every other demo route                                               |
| Subscriptions / observers / timers torn down                   | §1.5      | ✅     | The demo's `PerformanceObserver` disconnects in the effect cleanup                                                      |
| react imports core only via its public entry                   | §1.6      | ✅     |                                                                                                                         |
| core imports no react / DOM                                    | §1.6 §2.1 | ✅     | core not touched                                                                                                        |
| Public API change goes through `@deprecated`                   | §1.7      | ✅     | No signature change. `BotMessageText` props are unchanged; output differs only for a finished message over 500 lines    |
| New public API exported from the entry                         | §2.2      | ✅     | No new public API. `limitLines` / `LINE_BATCH` stay internal                                                            |
| Template type / enum prerequisites                             | §2.3      | ✅     | No new template                                                                                                         |
| `botProviderEndpoint`, not `endpoint`                          | §2.4      | ✅     |                                                                                                                         |
| Explicit return types on exported functions                    | §3.1      | ✅     | `limitLines(): LineLimitResult`, `LongMessageRoute(): ReactNode`                                                        |
| Shared types centralized, no duplicates                        | §3.2      | ✅     | `LineLimitResult` is local to the react helper and not shared                                                           |
| Props fully typed                                              | §4.1      | ✅     |                                                                                                                         |
| No hardcoded colors in components                              | §4.2      | ✅     | `.text__more` uses `var(--asg-color-primary, #1677ff)`: a token with the same fallback as `thinking_block__more`        |
| react / react-dom stay peerDependencies                        | §4.4      | ✅     | No dependency change                                                                                                    |
| core and react versions equal                                  | §5        | ✅     | Both `0.3.99`                                                                                                           |
| Repeated logic / types / JSX extracted                         | §6        | ✅     | The button style repeats `thinking_block__more` once (2×, CSS in two modules); below the §6 threshold for JSX/CSS (≥3×) |
| No `setTimeout` mock delays, dead code, untracked TODO / FIXME | §7        | ✅     |                                                                                                                         |

### §1.2 Mechanical Grep

Coverage dirs: `packages/react/src/components/templates/text-template`, `packages/react/src/i18n.ts`, `apps/react-demo/src/app/routes/long-message`.

```
# any / as any                       → (empty)
# ts-ignore / eslint-disable         → (empty)
# console.log                        → (empty)
# core → react (packages/core/src/)  → (empty)
# react → core/src (packages/react/src/) → (empty)
# setTimeout                         → packages/react/src/components/templates/text-template/streamdown-components.tsx:120
#                                      (existing copy-feedback timer; this task did not change the file)
# hex / rgba in added lines          → text-template.module.scss `var(--asg-color-primary, #1677ff)` (token fallback);
#                                      every other hit is the issue number `#145` in a comment
# TODO / FIXME                       → (empty)
```

### §1.3 Build / Lint / Format / Typecheck

```
lint:packages: PASS — 0 errors, 5 warnings (all in files this task did not touch)
typecheck:     PASS — core + react + react-demo
format:check:  9 files reported, all in requirements/spec/; the same 9 on a clean main (not in this task's scope)
build:         PASS — build:core + build:react
```

### §1.4 Static Review Acceptance

- [x] All §1.1 items checked and marked ✅/❌
- [x] All ❌ violations listed with file path and line number (none)
- [x] All §1.2 grep commands run and output pasted
- [x] `npm run typecheck` — no TypeScript errors
- [x] `npm run lint:packages` — no ESLint errors

---

## §3 Functional Validation

Vitest for R1–R8, react-demo `/long-message` (port 5100, Chromium 1440×900, full-bleed and 375×640 shells side by side) for R9–R10.

### R# Result Matrix

| R#  | Description                                                  | Result | Note                                                                                                                                                     |
| --- | ------------------------------------------------------------ | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Finished message over 500 lines → first 500 + button         | Pass   | Vitest (1,200 lines: line 500 shown, 501 not). Demo: the broken message stops at「court。 250」(paragraph 250 = line 499) in both shells                 |
| R2  | Each click adds 500 lines; button removed when nothing left  | Pass   | Vitest (701 → 201 → gone). Demo: narrow shell's 1,200-line message, two real clicks, `commit 1200` shown, button gone                                    |
| R3  | Hidden count in 3 locales; `aria-expanded` / `aria-controls` | Pass   | en-US「Show more (700 lines hidden)」, zh-TW「顯示更多（還有 19,500 行）」, ja-JP「もっと見る（残り 19,500 行）」; `aria-controls` equals the wrapper id |
| R4  | Streaming message not cut                                    | Pass   | Vitest: 1,200 lines with `streaming` render line 1200, no button                                                                                         |
| R5  | 500 lines or fewer → output unchanged                        | Pass   | Vitest: one child, same text, no button, no `id`. Demo: the 300-line message has no button                                                               |
| R6  | Cut only at a line break                                     | Pass   | `line-limit.spec.ts` (long first line kept whole; trailing breaks not counted)                                                                           |
| R7  | Consumer-composed `BotMessageText` gets R1–R6                | Pass   | All Vitest cases render `BotMessageText` directly, the way a consumer row does                                                                           |
| R8  | `[NEEDS_INPUT]:` in hidden lines → no callout yet            | Pass   | Vitest: 600 lines + marker → no `role="note"`, no marker text                                                                                            |
| R9  | 20,000-paragraph replay → no long task over 200 ms           | Pass   | Remount of both shells. Before (original `BotMessageText`): one long task of 2,039 ms / 2,067 ms, 40,015 `<p>`. After: no long task, 515 `<p>`           |
| R10 | Smoke: build + demo at both widths                           | Pass   | build green; both shells cut the broken message at the same place; 0 console errors besides the mock's expected metadata 404 and router warnings         |

### §3.1 Acceptance

- [x] All R# in BUILD task `## Coverage` executed (static read + test / browser + boundaries)
- [x] Each R# marked with explanation
- [x] Vitest run and passed (core 460 / react 872)
- [x] Boundaries confirmed: exactly 500 lines, trailing line breaks, empty text, streaming

---

## Findings

### Critical (must fix before done)

None.

### Important (should fix in this cycle)

None.

### Minor (nice to have)

1. **The hidden count is in source lines, not paragraphs.** The broken message has blank lines between paragraphs, so the button reads「還有 39,499 行」while about 19,750 paragraphs are hidden. It matches the BUILD's definition of a line (R3). Counting what the reader sees would need the markdown parse this change avoids. Recorded as a known limit in BUILD-102.
2. **The demo's wide shell has a fixed 640px height.** Nothing above the route bounds its height. With `flex: 1` the full-bleed shell grew to the height of its 40,000-line thread (30,512px). The route now sets `.wideBox { height: 640px }`. The `needs-input` route uses the old rule but holds short messages, so it does not show the problem.

---

## Execution Log

- 2026-12-15: REVIEW task created, paired with BUILD-102 (Status: `draft`).
- 2026-12-15: BUILD-102 done (Status: `draft → ready`).
- 2026-12-15: §1 complete — 19 ✅ / 0 ❌; §3 complete — R1–R10 Pass; 0 BLOCKERs (Status: `ready → done`).
