# BUILD-102 Render a very long bot text message in batches

## Meta

- Task ID: `BUILD-102`
- Status: `done`
- Issue: [asgard-sdk-pm#145](https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/145)（來源：asgard-odin-pm#1214，BUG-058）
- Source spec: PM 規格沒有對應的 tracking 檔。issue 內文（Observed／Expected behavior）就是規格。截斷的上限與「顯示更多」的互動，2026-12-15 由使用者決定：分批顯示，上限與每批都是 200 行（先定 500，同日改為 200）。決定已留言告知 PM（sdk-pm#145）。
- Complexity: `S`

---

## Brief

`ChatbotBody` 重播對話時，會一次畫出每則訊息的全部內容。一則約 2 萬行的壞掉的 bot 文字訊息，會產生約 2 萬個同層的 `<p>`。React 插入同層節點的成本是平方級，所以主執行緒會卡 2 ～ 5 秒。消費端沒有 prop 能改文字訊息的畫法。

這張票讓 `BotMessageText` 分批畫超長的訊息。不在串流中的訊息超過 200 行時，SDK 只畫前 200 行，下面放「顯示更多」按鈕。使用者每按一次，SDK 多畫 200 行，直到畫完。串流中的訊息照舊整則顯示。截斷只發生在換行處。截斷後沒寫完的 Markdown（例如沒有結尾的程式碼區塊）由 Streamdown 補完，和串流中的處理一樣。

**名稱**：本檔的「行」是訊息原文以 `\n` 切開的一段，不是畫面上折行後的一行。「批次」是一次多畫的行數。

**為什麼是 200 行**：這是產品決定，不是效能上限。成本隨同層節點數的平方成長；issue 實測 2 萬個節點是 4.7 秒，換算 200 個節點不到 1 毫秒，500 行也只約 3 毫秒。選 200 是為了讓壞掉的訊息截斷後佔的高度較小（約 3,000 ～ 5,000 px）。代價是一般的長回覆（長表格、整份文件）比較常被截斷。

**捲動**：按「顯示更多」時，對話停在原位，新畫出的行接在按鈕原本的位置下面。為此改了兩處：`BotMessageText` 按下時先關掉「跟隨最新」；`ChatbotBody` 的捲動處理只在畫面往下捲到底部時才恢復跟隨。第二處的原因：展開最後一批時，按鈕先消失、新的行晚一次 render 才畫出，內容會短暫變矮，瀏覽器把捲動位置往上夾到底部，舊邏輯把這次夾住當成「使用者回到底部」而恢復跟隨。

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

- `R1` When a bot text message that is not streaming has more than 200 lines, the system shall render only its first 200 lines and a "show more" button below them. → T1, T2
- `R2` When the user clicks "show more", the system shall render the next 200 lines; when no lines remain, the system shall remove the button. → T2
- `R3` The "show more" button shall state how many lines are still hidden, in en-US, zh-TW and ja-JP, and shall carry `aria-expanded="false"` and `aria-controls` pointing at the message text. → T2, T3
- `R4` While a bot text message is streaming, the system shall render the whole message without a line limit. → T2
- `R5` When a bot text message that is not streaming has 200 lines or fewer, the system shall render exactly the same output as before this change. → T2, T4
- `R6` The system shall cut the message only at a line break, and shall not cut inside a line. → T1, T4
- `R7` When a consumer renders its own message row with `BotMessageText`, the system shall apply R1–R6 there too. → T2
- `R8` When the cut falls before a `[NEEDS_INPUT]:` line, the system shall not render that callout until the user reveals that line with "show more". → T2, T4
  - 已由 [BUILD-103](./BUILD-103-needs-input-below-show-more.md)（asgard-sdk-pm#148）取代：提示框改為出現在「顯示更多」按鈕下面。
- `R9` When a replayed conversation contains a bot text message of 20,000 lines, the system shall mount the thread without a long task over 200 ms caused by that message. → T5
- `R10` When the user clicks "show more" while the thread is scrolled to the bottom, the system shall keep the thread at its current scroll position, so the newly shown lines appear below the place of the button. → T7
- `R11` When the cut falls inside a fenced code block, the system shall render the shown part as a code block, not as raw fence text. → T8
- `R12` (Smoke check) When the developer runs `npm run build:core && npm run build:react` and walks the long-message demo route (`npm run serve:react-demo -- -- --port 5100`) with a full-bleed and a 375×640 shell side by side, the system shall show R1–R4 and R9–R11 behavior with no build errors. → T6

---

## Implementation Tasks

- [x] T1 (R1, R6): `text-template/line-limit.ts` — 純函式，輸入全文、要顯示的行數，回傳顯示的文字與剩下的行數。只在 `\n` 處切。常數 `LINE_BATCH = 200`。先寫 `line-limit.spec.ts`。
- [x] T2 (R1, R2, R4, R5, R7, R8): `BotMessageText` — 不在串流中時，先用 T1 截斷文字，再交給既有的 `splitNeedsInput` 與 `StreamdownClient`。用 state 記錄已顯示的行數。按鈕放在文字下面，`aria-controls` 指向文字容器。沒超過上限時，輸出與改動前相同（不多包任何元素）。
- [x] T3 (R3): `i18n.ts` 三語加 `message.showMore`（含隱藏的行數）。按鈕樣式比照 `thinking_block__more`，顏色只用 `--asg-color-*` token。
- [x] T4 (R5, R6, R8): `bot-message-text.spec.tsx` 補案例 — 200 行以下輸出不變；500 行的分批；串流中不截斷；截斷在 `[NEEDS_INPUT]:` 之前時不出現 callout。
- [x] T5 (R9): react-demo 新增 long-message 路由。mock 重播一段含 2 萬行 bot 訊息的對話，用 `PerformanceObserver({ type: 'longtask' })` 量 mount 時的 long task。在修改前的程式上量一次作對照。
- [x] T6-1: `npm run lint:packages` + `npm run format:check` + `npm run typecheck` + `npm run build:core && npm run build:react` + `npm run test:packages`
- [x] T6 (R12): 在 full-bleed 與 375×640 兩個寬度走過 R1–R4、R9–R11。截圖收進本機驗收文件，不進 repo。
- [x] T7 (R10): `BotMessageText` 按下「顯示更多」時呼叫 `setFollowingLatest(false)`；`ChatbotBody` 的 `handleScroll` 只在往下捲到底部時恢復跟隨，往上夾到底部（內容變矮）不算。補 `chatbot-body-follow.spec.tsx`。
- [x] T8 (R11): demo mock 加一則程式碼區塊跨過第 200 行的回覆（輸入含「程式」），在瀏覽器確認。

---

## Coverage

Use Cases: `R1`–`R12` — all verified.

- `R1`–`R8`: Vitest. 6 cases in `line-limit.spec.ts`; 7 cases in `bot-message-text.spec.tsx` (200 lines unchanged with no button or id; 500 lines cut at 200 with the hidden count and ARIA; two clicks reveal everything and remove the button; the click turns following off; streaming not cut; zh-TW / ja-JP wording; a `[NEEDS_INPUT]:` line in the hidden part draws no callout).
- `R9`: `/long-message` in Chromium, remount of both shells. Original `BotMessageText`: long tasks of 2,039 / 2,067 ms (first route version) and 4,933 / 1,445 ms (current route), about 40,000 `<p>`. This change: no long task, 207 `<p>`.
- `R10`: 3 cases in `chatbot-body-follow.spec.tsx` (the clamp case fails on the old handler). Browser: a 300-line reply at the bottom of the thread, click "還有 100 行" → `scrollTop` 17,762 before and after, line 200 stays at 416 px, line 201 appears at 440 px. Before the fix: `scrollTop` 17,762 → 20,140 and line 201 at −1,938 px. Scrolling back down with the wheel reaches the bottom again.
- `R11`: browser. A reply whose code block spans line 200 renders the shown part as one `<pre>` ending at `const line19`, with no raw fence; "還有 62 行" reveals the rest.
- `R12`: both shells at 1456×900; the broken message cut at line 200 with "顯示更多（還有 39,799 行）" in each.

Files:

- `packages/react/src/components/templates/text-template/line-limit.ts` (new) — `LINE_BATCH`, `limitLines`
- `packages/react/src/components/templates/text-template/line-limit.spec.ts` (new)
- `packages/react/src/components/templates/text-template/bot-message-text.tsx` — cut, "show more" button, follow off on click
- `packages/react/src/components/templates/text-template/bot-message-text.spec.tsx`
- `packages/react/src/components/templates/text-template/text-template.module.scss` — `.text__more`
- `packages/react/src/components/chatbot/chatbot-body/chatbot-body.tsx` — follow resumes only when scrolled down to the bottom
- `packages/react/src/components/chatbot/chatbot-body/chatbot-body-follow.spec.tsx` (new)
- `packages/react/src/i18n.ts` — `message.showMore` in three locales
- `apps/react-demo/src/app/routes/long-message/` (new), `app.tsx`, `components/layout/layout.tsx`, `mock-server/sse-mock.ts` — demo route, its link, and the streamed replies

**Known limits**:

- The hidden count is in source lines. A message whose paragraphs are separated by blank lines shows about twice as many hidden lines as paragraphs (the broken message reads "還有 39,799 行" for about 19,900 hidden paragraphs).
- A message that finishes streaming while the user reads it is cut once the finished message replaces the streaming one.
- Long ordinary replies (long tables, whole documents) over 200 lines are cut too.

---

## Execution Log / Change Log

- 2026-12-15: BUILD task created from https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/145 (Status: `draft`).
- 2026-12-15: Plan confirmed by the user (500-line batch) (Status: `draft → ready`); implementation started (Status: `ready → in-progress`).
- 2026-12-15: All R# verified. `lint:packages` 0 errors (5 warnings, all in files this task did not touch), `typecheck` green, `build:core` + `build:react` green, `test:packages` core 460 / react 872 passed. `format:check` reports 9 files, all in `requirements/spec/` and the same on a clean `main`. (Status: `in-progress → done`).
- 2026-12-15: Limit and batch changed from 500 to 200 lines by the user. Follow-up checks found that "show more" on the last message scrolled the new lines out of view; fixed in `BotMessageText` and `ChatbotBody` (`R10`). Added `R11` (cut inside a code block). `lint:packages` 0 errors, `typecheck` green, `build:core` + `build:react` green, `test:packages` core 460 / react 876 passed.
