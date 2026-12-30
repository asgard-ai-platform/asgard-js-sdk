# BUILD-105 Keep a bot reply mounted from its first text to completion

## Meta

- Task ID: `BUILD-105`
- Status: `done`
- Issue: https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/153（BUG-015）
- Source spec: `references/asgard-sdk-pm/tracking/asgard-js-sdk/bugs/BUG-015-agent-回覆的第一批字與完成那一刻-畫面閃原始-markdown-或空白-完成時捲動位置跳動.md`、`references/asgard-sdk-pm/docs/spec/asgard-js-sdk/conversation-scroll.md` §7
- Complexity: `M`

---

## Brief

bot 的文字回覆完成時，SDK 會移除串流中的文字元素，再建立一個新的。新元素先顯示原始 markdown，再變成空白，最後才排好版。內容因此短暫變矮，瀏覽器把捲動位置往上拉。第一批字也會先顯示原始 markdown。

這張票讓同一則回覆從第一批字到完成都使用同一個文字元素。markdown 渲染器載入完成之前，SDK 不顯示原始 markdown。

**名稱**：「markdown 渲染器」是 Streamdown 套件，由 `StreamdownClient` 動態載入。「評價列」是回覆下方的 👍／👎（F-033）。「消費端」是使用 SDK 的應用程式。

**Already exists:** `ConversationMessageRenderer`、`TextTemplate`、`BotMessageText` 的 `streaming`、`StreamdownClient`、`ChatbotBody` 的捲動規則。

**不在範圍**：串流中沒有操作卻停止跟隨（F-042）、重新進入對話時沒有停在最底（BUG-017）、200 行截斷規則本身、發版與下游 bump。

---

## Relevant Rules

Distilled from `FRONTEND_RULE_COMMON.md`; builder reads this table instead of the full corpus.

| §    | Rule (summary)                                                                                                            |
| ---- | ------------------------------------------------------------------------------------------------------------------------- |
| §1.1 | No `any` / `as any` — use precise types, generics, or `unknown` + narrowing                                               |
| §1.2 | No `@ts-ignore` / `eslint-disable` to bypass type or lint errors                                                          |
| §1.3 | No `console.log` left in library code (gate behind an explicit debug option if needed)                                    |
| §1.4 | No hardcoded API key / endpoint / namespace — pass via `config`                                                           |
| §1.5 | Every RxJS subscription / EventSource / timer has teardown (`takeUntil` / `unsubscribe` / `useEffect` cleanup)            |
| §1.6 | `@asgard-js/core` never imports `react` / `react-dom` / DOM; react imports core via its public entry only (no `core/src`) |
| §1.7 | No breaking public-API change without `@deprecated` transition                                                            |
| §2.2 | New public types / functions / components exported from the package entry with explicit `export type`                     |
| §2.3 | Template type (`core/src/types/sse-response.ts`) + enum (`core/src/constants/enum.ts`) exist before the react component   |
| §2.4 | Use `botProviderEndpoint`, not the deprecated `endpoint`                                                                  |
| §3.1 | Exported functions / methods declare explicit return types                                                                |
| §3.2 | Shared types centralized in `core/src/types/`; no duplicate interfaces across files                                       |
| §4.1 | React component props fully typed (no `any`)                                                                              |
| §4.2 | No hardcoded color values in components — theme via CSS variables / theme context                                         |
| §4.4 | `react` / `react-dom` stay peerDependencies (not bundled)                                                                 |
| §5   | `@asgard-js/core` and `@asgard-js/react` keep the same version number                                                     |
| §6   | After implementation: extract repeated logic (≥2×), duplicate types, repeated JSX (≥3×)                                   |
| §7   | No `setTimeout` mock delays, no `console.log`, no dead commented code, no untracked TODO / FIXME                          |

---

## Acceptance Criteria

- `R1` When the first text of a bot reply arrives, the system shall not show raw markdown. If the markdown renderer is still loading, the system shall show no text for that reply until the renderer is ready. → T1
- `R2` If the markdown renderer fails to load, the system shall show the reply as plain text. → T1
- `R3` When a bot text reply completes, the system shall keep the same text element in the page, with the feedback bar on or off, and shall show neither raw markdown nor an empty reply. → T2, T3
- `R4` When a consumer wraps the reply in the `MessageContainer` it receives from `renderMessageContent`, the system shall keep the wrapped content mounted while text arrives and when the reply completes. → T4
- `R5` When a reply completes while the thread follows the latest message, the thread shall end within 50px of the bottom and shall not move up first. → T5
- `R6` When a reply completes while the user reads another position, the system shall keep `scrollTop` within 1px. → T5
- `R7` When a reply longer than 200 lines completes, the system shall show the first 200 lines and the "show more" button without a flash. If the thread follows the latest message, the button shall end fully visible, within 50px of the bottom of the viewport. If everything in the viewport is in the first 200 lines, `scrollTop` shall stay within 1px. → T5
- `R8` The system shall draw the feedback bar only for a completed reply, as before, and shall add no empty wrapper before the first text. → T3
- `R9` (Smoke check) When the developer runs `npm run build:core && npm run build:react` and runs the PM's `observe-snippet.js` on `/markdown-stream` and `/long-message` (`npm run serve:react-demo -- -- --port 5100`), including with a 4× CPU slowdown, the system shall show R1, R3 and R5–R7 with no build errors. → T6, T7

---

## Implementation Tasks

- [x] T1 (R1, R2): `streamdown-client.tsx` — 所有 `StreamdownClient` 共用同一份已載入的渲染器。載入中不顯示文字，載入失敗才顯示原文。`ChatbotBody` 掛上時就先開始載入。
- [x] T2 (R3): `conversation-message-renderer.tsx`、`text-template.tsx` — 串流中的文字也由 `TextTemplate` 畫。
- [x] T3 (R3, R8): `conversation-message-renderer.tsx` — 評價列開啟時，外殼從第一批字就存在。評價列本身仍等完成後才出現。
- [x] T4 (R4): `conversation-message-renderer.tsx` — `MessageContainer` 在同一則訊息更新時維持同一個元件。
- [x] T5 (R5–R7): 用 T1–T4 的結果量捲動位置。不符合時，才修改 `chatbot-body.tsx`，並保留「內容變矮造成的回彈不算回到底部」這條規則。量測結果符合，所以捲動程式沒有改。
- [x] T6: 補測試，先確認測試在舊程式上會失敗。跑 `npm run lint:packages` + `npm run format:check` + `npm run typecheck` + `npm run build:core && npm run build:react` + `npm run test:packages`。
- [x] T7 (R9): 用 PM 的量測程式跑 AC1–AC5，並和修改前的數字比對。

---

## Coverage

Use Cases: `R1`–`R9` — all verified. See `REVIEW-105`.
Files:

- `packages/react/src/components/templates/text-template/streamdown-client.tsx`, `streamdown-client.spec.tsx`
- `packages/react/src/components/templates/text-template/text-template.tsx`, `bot-message-text.spec.tsx`
- `packages/react/src/components/chatbot/chatbot-body/conversation-message-renderer.tsx`, `conversation-message-renderer.spec.tsx`
- `packages/react/src/components/chatbot/chatbot-body/chatbot-body.tsx`（只加上預先載入渲染器）

**設計決定**：

- 渲染器載入失敗後，畫面顯示純文字。之後有新的回覆掛上時，SDK 會再試一次。
- 伺服器端渲染仍然輸出純文字，因為伺服器不能等渲染器載入。
- `BotTypingBox` 是公開元件，所以保留。SDK 自己不再使用它。

**Known limits**: 回覆完成時若改用文字以外的範本（例如按鈕），文字元素仍會換掉，因為畫面本來就是另一個元件。

---

## Execution Log / Change Log

- 2026-12-28: BUILD task created from https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/153 (Status: `draft`). Baseline measured on 0.3.101: raw markdown and an empty reply at completion, `scrollTop` 1513 → 595 at 4× CPU slowdown.
- 2026-12-28: The user approved the plan, including `R4`. Implementation started (Status: `draft → ready → in-progress`).
- 2026-12-28: All R# verified; lint, typecheck, build and tests green. T5 needed no scroll change (Status: `in-progress → done`).
