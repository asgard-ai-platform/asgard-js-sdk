# BUILD-103 Show the needs-input callout when its line is below "show more"

## Meta

- Task ID: `BUILD-103`
- Status: `done`
- Issue: [asgard-sdk-pm#148](https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/148)（BUG-014）
- Source spec: PM 規格 `docs/spec/asgard-js-sdk/long-message-truncation.md` §4、`docs/spec/asgard-js-sdk/needs-input-callout.md` §2 ～ §4
- Complexity: `S`

---

## Brief

完成的 bot 文字訊息超過 200 行時，SDK 只畫前 200 行。如果 `[NEEDS_INPUT]:` 那一行在後面，舊版不會畫「需要你回覆」提示框。使用者可能不知道 agent 在等回覆。

這張票讓 `BotMessageText` 在「顯示更多」按鈕下面畫出這個提示框。使用者展開到那一行之後，提示框回到那一行的位置。這張票取代 `BUILD-102` 的 `R8`。

**名稱**：「截斷點」是目前最後一行畫出來的位置。「提示框」是 `[NEEDS_INPUT]:` 那一行畫成的 callout。

**Already exists:** `limitLines`（BUILD-102）、`splitNeedsInput` 與 `NeedsInputCallout`（BUILD-101）。

**不在範圍**：發版與下游 bump。

---

## Relevant Rules

Distilled from `FRONTEND_RULE_COMMON.md`; builder reads this table instead of the full corpus.

| §    | Rule (summary)                                                                                            |
| ---- | --------------------------------------------------------------------------------------------------------- |
| §1.1 | No `any` / `as any` — use precise types, generics, or `unknown` + narrowing                               |
| §1.2 | No `@ts-ignore` / `eslint-disable` to bypass type or lint errors                                          |
| §1.3 | No `console.log` left in library code (gate behind an explicit debug option if needed)                    |
| §1.6 | `@asgard-js/core` never imports `react` / `react-dom` / DOM; react imports core via its public entry only |
| §1.7 | No breaking public-API change without `@deprecated` transition                                            |
| §3.1 | Exported functions / methods declare explicit return types                                                |
| §4.1 | React component props fully typed (no `any`)                                                              |
| §4.2 | No hardcoded color values in components — theme via CSS variables / theme context                         |
| §5   | `@asgard-js/core` and `@asgard-js/react` keep the same version number                                     |
| §6   | After implementation: extract repeated logic (≥2×), duplicate types, repeated JSX (≥3×)                   |
| §7   | No `setTimeout` mock delays, no `console.log`, no dead commented code, no untracked TODO / FIXME          |

---

## Acceptance Criteria

- `R1` When a `[NEEDS_INPUT]:` line is above the cut, the system shall draw its callout in place of that line, as before. → T2
- `R2` When a `[NEEDS_INPUT]:` line is below the cut, the system shall draw its callout below the "show more" button, and shall keep the other hidden lines hidden. → T1, T2
- `R3` When the user reveals that line with "show more", the system shall draw the callout in place of that line and shall remove it from below the button. The system shall never draw one line as two callouts, and shall never show the raw marker. → T2
- `R4` While a message is streaming, the system shall behave as before: no cut, callout in place, no raw marker. → T2
- `R5` When a marker below the cut is inside a fenced code block, the system shall not draw a callout for it, including when the block opened above the cut. → T1
- `R6` When a cut message has a callout, the "show more" button shall keep its own width, its left alignment and its 4px distance from the text. → T3
- `R7` When a replayed conversation contains a bot text message of 20,000 paragraphs, the system shall still mount the thread without a long task over 200 ms caused by that message. → T4
- `R9` When the hidden part contains more than 200 lines of callout text, the system shall draw only the first 200 lines below the button; the rest shall appear as the user clicks "show more". Mounting such a message with 20,000 marker lines shall not cause a long task over 200 ms. → T6
- `R8` (Smoke check) When the developer runs `npm run build:core && npm run build:react` and walks `/long-message` (`npm run serve:react-demo -- -- --port 5100`) in the full-bleed and the 375×640 shell, the system shall show R1–R7 with no build errors. → T5

---

## Implementation Tasks

- [x] T1 (R2, R5): `needs-input.ts` — `splitNeedsInput` 加選項 `fromLine`。這一行之前的內容不輸出，但仍用來判斷程式碼區塊。
- [x] T2 (R1–R4): `BotMessageText` — 從整則訊息取出截斷點之後的提示框，畫在按鈕下面。改寫 `bot-message-text.spec.tsx` 中與本票相反的測試，並補案例。
- [x] T3 (R6): `text-template.module.scss` — 有提示框的訊息是直向 flex 版面。設定按鈕靠左，並抵銷多出的間距。
- [x] T4 (R7): 在 `/long-message` 重新掛上兩個 Chatbot，讀 long task。
- [x] T6 (R9): `BotMessageText` — 截斷點之後的提示框最多畫 200 行（`LINE_BATCH`）。`splitNeedsInput` 合併連續標記行時改用字串串接，避免每一行都複製整段文字。
- [x] T5-1: `npm run lint:packages` + `npm run format:check` + `npm run typecheck` + `npm run build:core && npm run build:react` + `npm run test:packages`
- [x] T5 (R8): demo 加三個案例：重播的長訊息、輸入「確認」的串流回覆、輸入「範例」的程式碼區塊回覆。在兩個寬度走過。

---

## Coverage

Use Cases: `R1`–`R9` — all verified. See `REVIEW-103`.

Files:

- `packages/react/src/components/templates/text-template/needs-input.ts`, `needs-input.spec.ts`
- `packages/react/src/components/templates/text-template/bot-message-text.tsx`, `bot-message-text.spec.tsx`
- `packages/react/src/components/templates/text-template/text-template.module.scss`
- `apps/react-demo/src/app/routes/long-message/long-message.tsx`, `apps/react-demo/src/mock-server/sse-mock.ts`

**Known limits**:

- 按鈕上的行數仍包含 `[NEEDS_INPUT]:` 那一行，即使它的提示框已經畫在按鈕下面。
- 截斷點之後的提示框超過 200 行時，畫面沒有另外說明還有更多提示。使用者按「顯示更多」才會看到。

---

## Execution Log / Change Log

- 2026-12-24: BUILD task created from https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/148. The user had already approved the scope and the start (Status: `draft → in-progress`).
- 2026-12-24: All R# verified; lint, typecheck, build and tests green (Status: `in-progress → done`).
- 2026-12-24: Added `R9` at the user's request. All checks run again and green.
