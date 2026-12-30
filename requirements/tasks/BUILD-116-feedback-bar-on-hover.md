# BUILD-116 Show older replies' feedback bar only on hover

## Meta

- Task ID: `BUILD-116`
- Status: `done`
- Issue: https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/174（F-043）
- Source spec: `references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-043-舊回應的評價列滑過才顯示.md`、`references/asgard-sdk-pm/docs/spec/asgard-js-sdk/message-feedback-visibility.md`
- Complexity: `M`

---

## Brief

現在每一則完成的 agent 回覆下面都一直有評價列。對話一長，整頁都是重複的按鈕。

這張票讓 SDK 只在需要時顯示評價列。最新一輪結束後一直顯示，評過的舊回覆也一直顯示。沒評過的舊回覆，只有在使用者滑到那則訊息、或用鍵盤移到按鈕時才顯示。收起的評價列保留高度，所以對話不會跳動。

**名稱**：「評價列」是回覆下方的 👍／👎（程式：`MessageFeedbackBar`；樣式掛勾：`.asgard-message-feedback`）。「評價視窗」是按下 👍／👎 後打開的視窗（程式：`MessageFeedbackModal`）。「最新一輪」是最後一則使用者訊息之後的每一則回覆；對話裡沒有使用者訊息時，是全部的回覆。「舊回覆」是不在最新一輪的回覆。「消費端」是使用 SDK 的應用程式。

**「最新一輪還在跑」包含哪些狀態**：PM 規格只寫「回合還在跑」。這份 BUILD 這樣界定：

| 狀態                                     | 還在跑 | 理由                                                                   |
| ---------------------------------------- | ------ | ---------------------------------------------------------------------- |
| agent 正在回覆，包含已按停止、還沒停下來 | 是     | PM 規格                                                                |
| 等待使用者回答工具授權                   | 是     | 這一輪還沒做完。這時送出「同時告訴 AI」也會被 SDK 拒絕                 |
| 重新進入對話，正在重播歷史               | 是     | 重播途中，每一輪都會短暫成為最新一輪。不這樣算，評價列會先出現再收起   |
| 喚醒 sandbox（nudge）                    | 否     | 這是使用者看不到的回合，不會改變最新一輪。評價列維持顯示，按鈕照舊停用 |

**Already exists:** `MessageFeedbackBar`、`MessageFeedbackModal`、`ConversationMessageRenderer` 的 `.rated_message` 外殼（BUILD-105 之後從第一批字就存在）、`ChatbotBody`、`useAsgardContext` 的 `runStatus` 與 `pendingConsent`、react-demo 的 `/message-feedback`。

**不在範圍**：一輪只留一列評價列（F-036、Sindri BUG-032）、評價視窗的內容、其他動作按鈕、行動 app、發版與下游 bump。

**分支**：從 PR #524（BUILD-105）的分支開出，因為這張票用到 BUILD-105 改過的外殼。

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

- `R1` While the latest turn is not running, the system shall always show the feedback bar of every ratable reply in the latest turn. → T1, T2
- `R2` While the latest turn is running, the system shall not show the feedback bar of any reply in that turn, including replies that are already complete, and the buttons shall not be clickable or reachable with Tab. → T1, T2
- `R3` The system shall always show the feedback bar of an older reply that is rated, in its rated state, also after a reload. → T2
- `R4` When the user hovers an older unrated reply, the system shall show the feedback bar of that reply only. When the pointer leaves, the system shall hide it. → T2
- `R5` When the user moves focus with Tab to a hidden feedback bar of an older reply, the system shall show it. When focus leaves, the system shall hide it. → T2
- `R6` When the user sends a new message, the system shall hide the unrated feedback bars of the turn that was the latest. → T1, T2
- `R7` When a feedback bar is shown or hidden under R4–R6, the height of the thread shall not change, and the change itself shall not move `scrollTop`. → T2
- `R8` While the feedback dialog is open, the system shall keep the dialog visible and usable wherever the pointer is, also when a new run starts. When the user cancels, the system shall apply R1–R5 to that bar again. → T2
- `R9` On a device without hover, the system shall always show the feedback bar of every older ratable reply. R1 and R2 apply unchanged. → T2
- `R10` The system shall add no element around `.asgard-message-feedback`. In Mimir, one turn shall still have one feedback bar, on the same row as the action buttons on the right, and those buttons shall always be shown. → T2, T5
- `R11` When the consumer passes `enableFeedback={false}`, the system shall draw no feedback bar and leave no space for one, as before. → T2
- `R12` While a run is in progress, the buttons in the feedback bar of an older reply shall stay disabled, as before, and R3–R4 shall still apply. → T2
- `R13` (Smoke check) When the developer runs `npm run build:core && npm run build:react` and walks AC1–AC11 of F-043 on the new react-demo page (`npm run serve:react-demo -- -- --port 5100`) at 375px and full width, the system shall show R1–R9, R11 and R12 with no build errors. → T3, T4, T5

---

## Implementation Tasks

- [x] T1 (R1, R2, R6): `chatbot-body.tsx` — 找出最後一則使用者訊息，把「這則回覆是否在最新一輪」傳給 `ConversationMessageRenderer`，再傳給 `MessageFeedbackBar`。`MessageFeedbackBar` 是公開元件，所以新的 prop 是選填，沒傳就當作最新一輪。
- [x] T2 (R1–R12): `message-feedback-bar.tsx`、`message-feedback-bar.module.scss` — 依 R1–R9 決定評價列是顯示、隱藏，還是滑過才顯示。滑過才顯示用 `opacity`，並且只在 `@media (hover: hover)` 裡生效。最新一輪還在跑時用 `visibility: hidden`。樣式直接加在 `.asgard-message-feedback` 上。
- [x] T3 (R13): react-demo 新增示範頁與模擬後端。對話照 F-043〈驗收用的場景〉準備三輪，送出後分兩則回覆。375px 和寬版並排。
- [x] T4: 補測試，先確認測試在舊程式上會失敗。更新 `packages/react/README.md` 的 `enableFeedback`。跑 `npm run lint:packages` + `npm run format:check` + `npm run typecheck` + `npm run build:core && npm run build:react` + `npm run test:packages`。
- [x] T5 (R10, R13): 在示範頁走 F-043 的 AC1–AC11 與 AC13。用 `npm pack` 把 SDK 裝進本機的 Mimir，走 AC12。

---

## Coverage

Use Cases: R1–R13（F-043 的 AC1–AC13）

Files:

- `packages/react/src/components/chatbot/chatbot-body/chatbot-body.tsx`
- `packages/react/src/components/chatbot/chatbot-body/conversation-message-renderer.tsx`
- `packages/react/src/components/chatbot/chatbot-body/feedback-visibility.spec.tsx`（新增）
- `packages/react/src/components/message-feedback/message-feedback-bar.tsx`
- `packages/react/src/components/message-feedback/message-feedback-bar.module.scss`
- `packages/react/README.md`
- `apps/react-demo/src/app/routes/feedback-visibility/`（新增，路徑 `/feedback-visibility`）
- `apps/react-demo/src/app/app.tsx`、`apps/react-demo/src/app/components/layout/layout.tsx`
- `apps/react-demo/src/mock-server/sse-mock.ts`

---

## Design Decisions

- **狀態寫在 `.asgard-message-feedback` 的 `data-visibility`**：值是 `shown`、`hidden` 或 `on-hover`。Mimir 靠評價列的直接父層排版，所以不能多包一層。
- **`hidden` 同時設定 `visibility` 與 `opacity`**：`visibility` 讓按鈕不能點，也不能用 Tab 移到。`opacity` 避免重播歷史時，評價列從 `hidden` 變成 `on-hover` 會淡出一次，看起來像閃爍。
- **`on-hover` 只用 `opacity`**：按鈕要留在 Tab 順序裡，鍵盤使用者才移得到。
- **評價視窗打開時，評價列固定是 `shown`**：視窗畫在評價列裡面，隱藏評價列會連視窗一起隱藏。
- **`isInLatestTurn` 沒傳時當作最新一輪**：消費端可以單獨使用 `MessageFeedbackBar`。這樣它們的評價列在回合結束後仍然一直顯示。

---

## Execution Log / Change Log

- 2026-12-30: BUILD task created from https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/174 (Status: `draft`).
- 2026-12-30: The user approved the plan, including the three states the PM spec does not name. Implementation started (Status: `draft → ready → in-progress`).
- 2026-12-30: T1–T5 done. While walking the demo, unrated bars of older replies flashed for about 150 ms during a history replay. `hidden` now also sets `opacity: 0`, and the flash is gone.
- 2026-12-30: AC12 checked in a local Mimir against the dev backend, with the SDK installed from `npm pack` into `node_modules` only. `node_modules` was restored afterwards.
- 2026-12-30: Checks pass: lint (0 errors), typecheck, builds, core 460 and react 903 tests (Status: `in-progress → done`).
