# BUILD-102 Render a very long bot text message in batches

## Meta

- Task ID: `BUILD-102`
- Status: `done`
- Issue: [asgard-sdk-pm#145](https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/145)（來源：asgard-odin-pm#1214，BUG-058）
- Source spec: PM 規格沒有對應的 tracking 檔。issue 內文（Observed／Expected behavior）就是規格。截斷的上限與「顯示更多」的互動，2026-12-15 由使用者在對話中決定（分批顯示）。
- Complexity: `S`

---

## Brief

`ChatbotBody` 重播對話時，會一次畫出每則訊息的全部內容。一則約 2 萬行的壞掉的 bot 文字訊息，會產生約 2 萬個同層的 `<p>`。React 插入同層節點的成本是平方級，所以主執行緒會卡 2 ～ 5 秒。消費端沒有 prop 能改文字訊息的畫法。

這張票讓 `BotMessageText` 分批畫超長的訊息。不在串流中的訊息超過 500 行時，SDK 只畫前 500 行，下面放「顯示更多」按鈕。使用者每按一次，SDK 多畫 500 行，直到畫完。串流中的訊息照舊整則顯示。截斷只發生在換行處。截斷後沒寫完的 Markdown（例如沒有結尾的程式碼區塊）由 Streamdown 補完，和串流中的處理一樣。

**名稱**：本檔的「行」是訊息原文以 `\n` 切開的一段，不是畫面上折行後的一行。「批次」是一次多畫的行數。

**為什麼是 500 行**：成本隨同層節點數的平方成長。issue 實測 2 萬個節點是 4.7 秒，換算 500 個節點約 3 毫秒。上限再低（例如 200 行），一般的長回覆（長表格、整份文件）也會被截斷。

**Already exists:** `templates/text-template/bot-message-text.tsx`（`BotMessageText`，public export；`TextTemplate` 與 `BotTypingBox` 都經過它，消費端自組的訊息列也用它，← spec/CONVO-1）；`thinking-block.tsx` 完成態的「顯示更多」按鈕（互動與樣式的前例，`thinking.showMore` 文案）；`i18n.ts` 三語 catalog；`useAsgardTemplateContext().locale`。

**不在範圍**：

- 訊息列表虛擬化（issue 列為後續）。
- 使用者訊息（`UserMessageText`）與思考區塊。使用者訊息由使用者輸入，思考區塊已有自己的截斷。
- 單一行非常長（沒有換行）的訊息。它只產生一個節點，不會觸發平方級的成本。
- 串流中的超長訊息。串流中照舊整則顯示。
- 發版與下游 bump。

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

- `R1` When a bot text message that is not streaming has more than 500 lines, the system shall render only its first 500 lines and a "show more" button below them. → T1, T2
- `R2` When the user clicks "show more", the system shall render the next 500 lines; when no lines remain, the system shall remove the button. → T2
- `R3` The "show more" button shall state how many lines are still hidden, in en-US, zh-TW and ja-JP, and shall carry `aria-expanded="false"` and `aria-controls` pointing at the message text. → T2, T3
- `R4` While a bot text message is streaming, the system shall render the whole message without a line limit. → T2
- `R5` When a bot text message that is not streaming has 500 lines or fewer, the system shall render exactly the same output as before this change. → T2, T4
- `R6` The system shall cut the message only at a line break, and shall not cut inside a line. → T1, T4
- `R7` When a consumer renders its own message row with `BotMessageText`, the system shall apply R1–R6 there too. → T2
- `R8` When the cut falls before a `[NEEDS_INPUT]:` line, the system shall not render that callout until the user reveals that line with "show more". → T2, T4
- `R9` When a replayed conversation contains a bot text message of 20,000 lines, the system shall mount the thread without a long task over 200 ms caused by that message. → T5
- `R10` (Smoke check) When the developer runs `npm run build:core && npm run build:react` and walks the long-message demo route (`npm run serve:react-demo -- -- --port 5100`) with a full-bleed and a 375×640 shell side by side, the system shall show R1–R4 and R9 behavior in both shells with no build errors. → T6

---

## Implementation Tasks

- [x] T1 (R1, R6): `text-template/line-limit.ts` — 純函式，輸入全文、要顯示的行數，回傳顯示的文字與剩下的行數。只在 `\n` 處切。常數 `LINE_BATCH = 500`。先寫 `line-limit.spec.ts`。
- [x] T2 (R1, R2, R4, R5, R7, R8): `BotMessageText` — 不在串流中時，先用 T1 截斷文字，再交給既有的 `splitNeedsInput` 與 `StreamdownClient`。用 state 記錄已顯示的行數。按鈕放在文字下面，`aria-controls` 指向文字容器。沒超過上限時，輸出與改動前相同（不多包任何元素）。
- [x] T3 (R3): `i18n.ts` 三語加 `message.showMore`（含隱藏的行數）。按鈕樣式比照 `thinking_block__more`，顏色只用 `--asg-color-*` token。
- [x] T4 (R5, R6, R8): `bot-message-text.spec.tsx` 補案例 — 500 行以下輸出不變；501 行與 1,200 行的分批；串流中不截斷；截斷在 `[NEEDS_INPUT]:` 之前時不出現 callout。
- [x] T5 (R9): react-demo 新增 long-message 路由。mock 重播一段含 2 萬行 bot 訊息的對話，用 `PerformanceObserver({ type: 'longtask' })` 量 mount 時的 long task。在修改前的程式上量一次作對照。
- [x] T6-1: `npm run lint:packages` + `npm run format:check` + `npm run typecheck` + `npm run build:core && npm run build:react` + `npm run test:packages`
- [x] T6 (R10): 在 full-bleed 與 375×640 兩個寬度走過 R1–R4、R9。截圖收進本機驗收文件，不進 repo。

---

## Coverage

Use Cases: `R1`–`R10` — all verified. `R1`–`R8` by Vitest: 6 cases in `line-limit.spec.ts` and 6 new cases in `bot-message-text.spec.tsx` (500 lines unchanged with no button or id; 1,200 lines cut at 500 with the hidden count and ARIA; two clicks reveal everything and remove the button; streaming not cut; zh-TW / ja-JP wording; a `[NEEDS_INPUT]:` line in the hidden part draws no callout). `R9` by the `/long-message` demo route in Chromium, measured on a remount of both shells: with the original `BotMessageText`, one long task of 2,039 ms and 2,067 ms (two runs) and 40,015 `<p>`; with this change, no long task and 515 `<p>`. `R10`: both shells at 1440×900, the broken message cut at line 500 with "顯示更多（還有 39,499 行）" in each; the narrow shell's 1,200-line message fully revealed after two clicks and the button removed.

Files:

- `packages/react/src/components/templates/text-template/line-limit.ts` (new) — `LINE_BATCH`, `limitLines`
- `packages/react/src/components/templates/text-template/line-limit.spec.ts` (new)
- `packages/react/src/components/templates/text-template/bot-message-text.tsx` — cut, "show more" button
- `packages/react/src/components/templates/text-template/bot-message-text.spec.tsx`
- `packages/react/src/components/templates/text-template/text-template.module.scss` — `.text__more`
- `packages/react/src/i18n.ts` — `message.showMore` in three locales
- `apps/react-demo/src/app/routes/long-message/` (new), `app.tsx`, `components/layout/layout.tsx` — demo route and its link

**Known limits**:

- The hidden count is in source lines. A message whose paragraphs are separated by blank lines shows about twice as many hidden lines as paragraphs (the broken message reads "還有 39,499 行" for about 19,750 hidden paragraphs).
- A message that finishes streaming while the user reads it is cut once the finished message replaces the streaming one.

---

## Execution Log / Change Log

- 2026-12-15: BUILD task created from https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/145 (Status: `draft`).
- 2026-12-15: Plan confirmed by the user (500-line batch) (Status: `draft → ready`); implementation started (Status: `ready → in-progress`).
- 2026-12-15: All R# verified. `lint:packages` 0 errors (5 warnings, all in files this task did not touch), `typecheck` green, `build:core` + `build:react` green, `test:packages` core 460 / react 872 passed. `format:check` reports 9 files, all in `requirements/spec/` and the same on a clean `main`. (Status: `in-progress → done`).
