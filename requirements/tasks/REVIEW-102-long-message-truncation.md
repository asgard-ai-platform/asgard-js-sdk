# REVIEW-102 Review: Render a very long bot text message in batches

## Meta

- Task ID: `REVIEW-102`
- Status: `done`
- BUILD Task: `BUILD-102`
- Reviewed commit: `12983732` (200-line limit and scroll fix)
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

Re-run on 2026-12-15 after the limit changed to 200 lines and the scroll fix (`R10`) was added.

| R#  | Description                                                  | Result | Note                                                                                                                                                      |
| --- | ------------------------------------------------------------ | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Finished message over 200 lines → first 200 + button         | Pass   | Vitest (500 lines: line 200 shown, 201 not). Demo: the broken message stops at「court。 100」(paragraph 100 = line 199) in both shells                    |
| R2  | Each click adds 200 lines; button removed when nothing left  | Pass   | Vitest (300 → 100 → gone). Demo: the 501-line message, two real clicks, `commit 500` shown, button gone                                                   |
| R3  | Hidden count in 3 locales; `aria-expanded` / `aria-controls` | Pass   | en-US「Show more (300 lines hidden)」, zh-TW「顯示更多（還有 19,800 行）」, ja-JP「もっと見る（残り 19,800 行）」; `aria-controls` equals the wrapper id  |
| R4  | Streaming message not cut                                    | Pass   | Vitest: 500 lines with `streaming`. Demo: a 300-line reply shows past line 200 with no button while it streams                                            |
| R5  | 200 lines or fewer → output unchanged                        | Pass   | Vitest: one child, same text, no button, no `id`. Demo: the 150-line list has no button                                                                   |
| R6  | Cut only at a line break                                     | Pass   | `line-limit.spec.ts`                                                                                                                                      |
| R7  | Consumer-composed `BotMessageText` gets R1–R6                | Pass   | All Vitest cases render `BotMessageText` directly                                                                                                         |
| R8  | `[NEEDS_INPUT]:` in hidden lines → no callout yet            | Pass   | Vitest: 300 lines + marker → no `role="note"`                                                                                                             |
| R9  | 20,000-paragraph replay → no long task over 200 ms           | Pass   | Remount of both shells. Original `BotMessageText`: 4,933 ms and 1,445 ms, about 40,000 `<p>`. This change: no long task (two runs), 207 `<p>`             |
| R10 | Show more at the bottom keeps the scroll position            | Pass   | `chatbot-body-follow.spec.tsx` 3 cases (the clamp case fails on the old handler). Browser: `scrollTop` 17,762 → 17,762, line 201 at 440 px below line 200 |
| R11 | Cut inside a code block renders as a code block              | Pass   | Browser: one `<pre>` ending at `const line19`, no raw fence; "還有 62 行" reveals the rest and the closing text                                           |
| R12 | Smoke: build + demo at both widths                           | Pass   | build green; both shells show「顯示更多（還有 39,799 行）」under the same line                                                                            |

### §3.1 Acceptance

- [x] All R# in BUILD task `## Coverage` executed (static read + test / browser + boundaries)
- [x] Each R# marked with explanation
- [x] Vitest run and passed (core 460 / react 876)
- [x] Boundaries confirmed: exactly 200 lines, trailing line breaks, empty text, streaming, cut inside a code block, last message at the bottom

---

## Findings

### Critical (must fix before done)

None.

### Important (should fix in this cycle)

None.

### Minor (nice to have)

1. **The hidden count is in source lines, not paragraphs.** The broken message reads「還有 39,799 行」while about 19,900 paragraphs are hidden. Recorded as a known limit in BUILD-102.
2. **The demo's wide shell has a fixed 640px height.** Nothing above the route bounds its height, so a full-bleed shell holding a 40,000-line message grew to 30,512px. The route sets `.wideBox { height: 640px }`.
3. **Streaming replies are not followed in the demo.** After you send a message, the thread stays at your message instead of following the reply. This happens with and without this change; it is not in this task's scope.

### Found and fixed in this cycle

- **"Show more" on the last message scrolled the new lines out of view** (now `R10`). Turning following off on click was not enough: removing the button shrank the message for one render, the browser clamped `scrollTop`, and the scroll handler read the clamp as "back at the bottom". `handleScroll` now resumes following only when the view moves down to the bottom.

---

## Execution Log

- 2026-12-15: REVIEW task created, paired with BUILD-102 (Status: `draft`).
- 2026-12-15: BUILD-102 done (Status: `draft → ready`).
- 2026-12-15: §1 complete — 19 ✅ / 0 ❌; §3 complete — R1–R10 Pass; 0 BLOCKERs (Status: `ready → done`).
- 2026-12-15: Re-reviewed after the 200-line change and the scroll fix. §1 unchanged (0 ❌; `chatbot-body.tsx` added to scope, no grep hits); §3 R1–R12 Pass; 0 BLOCKERs.
