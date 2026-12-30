# BUILD-114 Pin the sent message to the top and follow the reply only on request

## Meta

- Task ID: `BUILD-114`
- Status: `done`
- Issue: https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/157（F-042）、https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/158（BUG-017）
- Source spec: `references/asgard-sdk-pm/docs/spec/asgard-js-sdk/conversation-scroll.md`、`references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-042-送出後訊息置頂-按-回到最新-才跟到底.md`、`references/asgard-sdk-pm/tracking/asgard-js-sdk/bugs/BUG-017-重新進入既有對話不做任何操作-畫面沒有停在最底.md`
- Complexity: `L`

---

## Brief

現在使用者送出訊息後，SDK 一直把對話捲到底。長回覆會把提問推出畫面，跟隨又常常自己停止。重新進入對話時，畫面也不一定停在最底。

這張票把對話的捲動改成兩種狀態：

1. **置頂**：使用者送出後，SDK 把剛送出的訊息捲到對話區上方。回覆在它下面往下長，SDK 不捲動。
2. **跟隨**：使用者按「回到最新」，或在回覆超出畫面後自己捲到底，SDK 才讓畫面跟著最新內容。進入既有對話時也是跟隨。

只改 `@asgard-js/react` 和 demo。這個分支疊在 PR #524（BUG-015）上，因為完成那一刻的高度變化由 #524 處理。

**名稱**：「捲動容器」是 `.asgard-chatbot-body`。「內容層」是它的第一個子元素，包含所有訊息。「內容結尾」是內容層的底部，不包含留白。「留白」是內容層下方的空間，讓短回覆的提問也頂得到上方（PM 規格同名）。「往上看」是使用者把畫面往回看的動作，清單在 `references/asgard-sdk-pm/docs/spec/asgard-js-sdk/conversation-scroll.md` §3.4 第 1 點。「大區塊」是一次出現、而且比捲動容器高的元素。「歷史」是進入對話時重播的訊息。

**根因**：

- SDK 用「距離底部超過 50px」判斷使用者捲走了。SDK 自己的平滑捲動途中也超過 50px，所以跟隨被自己關掉。
- 平滑捲動的目標在開始時就固定。之後內容再長高，畫面就停在舊的底部。
- SDK 用「訊息變多，而且最後一則是使用者訊息」判斷送出。重播歷史時也符合這個條件。

**設計決定**：

- 停止跟隨只看使用者的動作，不看距離。另外有一條補充規則：跟隨中畫面往上移、內容沒有變矮、SDK 也沒有在捲動，就算使用者捲的。這條處理游標在畫布（iframe）上捲動的情況，因為 SDK 收不到 iframe 裡的滾輪事件。
- 跟隨時，SDK 在 `ResizeObserver` 裡直接把畫面設到內容結尾，不用原型的每幀迴圈。瀏覽器在繪製前就會執行它，所以使用者看不到落後，閒置時也不耗資源。
- 留白用一個絕對定位、不占版面的元素撐出捲動範圍，不用原型「回覆長多少就縮多少」的留白。內容變矮時，瀏覽器不會先把畫面往上夾，畫面因此不會跳。內容層仍然是捲動容器的第一個子元素，PM 的量法不必改。
- 「送出」由 `sendMessage` 發出訊號，不從訊息清單推測。SDK 拒絕送出時不捲動。
- 大區塊規則只看進入對話之後才出現的訊息。歷史訊息裡的元素即使晚一點才畫出來（例如 markdown 渲染器還在載入），SDK 也不捲過去。
- 送出的訊息放不放得下，SDK 只在送出時判斷一次。之後對話區變矮（例如手機鍵盤彈出），畫面不移動。
- 置頂和跟隨時，SDK 關掉瀏覽器的捲動錨定（`overflow-anchor`），自己守住位置。Chrome 會錨定剛點過的按鈕，送出問卷卡答案後畫面會被長高的回覆往下帶。
- SDK 拿掉「點輸入框就捲到底」。跟隨時，鍵盤彈出會讓捲動容器變矮，SDK 用同一套機制留在底部。

**Already exists:** `AsgardServiceContext` 的 `isFollowingLatest`、`setFollowingLatest`、`scrollToBottom`、`programmaticScrollToBottom`、`scrollContainerRef`、`messageBoxBottomRef`、`isRunning`。`BotMessageText` 的「顯示更多」已經會停止跟隨。

**規格沒有寫、由這張票決定的情況**：

- 新對話的第一則訊息上方如果有很長的歡迎訊息，提問會落在畫面外。這時 SDK 照第二則訊息的規則置頂。規格的理由是「它本來就在可視區內」，這個情況不成立。
- 使用者按重設鈕、對話清空後，SDK 回到剛進入對話的狀態（跟隨、沒有留白）。
- 消費端呼叫 `scrollToBottom()` 等於按「回到最新」：捲到內容結尾並開始跟隨。這和現在的意思相同。
- 捲動容器被消費端藏起來（`display: none`）時，SDK 不把捲動位置歸零當成使用者往上捲。重新顯示時，對話區的高度可能短暫不同，SDK 也不把它造成的位移當成使用者往上捲。Odin 會這樣做。

**已知限制**：

- Mimir 在進入對話 300ms 後呼叫 `scrollToBottom("instant")`（`asgard-ai-data-insight-web/src/components/chatbot/ai-chatbot.tsx:403`）。如果使用者在這之前已經送出，畫面會變成跟隨。升版後這一段已經不必要，Mimir 必須移除它。
- 在執行中重新進入對話時，第一批即時內容如果和歷史在同一次畫面更新到達，SDK 把那一則回覆當成歷史。那則回覆裡的大區塊不會捲到開頭，畫面停在底部。

**不在範圍**：

- 讓消費端選擇「一直跟到底」。PM 已決定不做。
- 回覆完成時的高度變化與 200 行截斷（BUG-015，PR #524）。
- 問卷卡在執行中不能送出（BUG-016，PR #523）。
- iOS 與 Android 的 SDK、發版與下游 bump。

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

**送出後的位置**

- `R1` When the user sends the first message of a conversation and that message is in view, the system shall not scroll. (AC1) → T1, T2
- `R2` When the user sends a later message, the system shall scroll its top to 24px (±2px) below the top of the scroll container within 500ms, for a short and for a long reply. While the system prefers reduced motion, the system shall go there without an animation. (AC2, AC3) → T1, T2
- `R3` When the sent message does not fit below the 24px mark, the system shall put its bottom at 96px (±2px) below the top of the scroll container. (AC31) → T1
- `R4` While the thread is pinned, the system shall not change `scrollTop` when the content grows or shrinks: text, tables, question cards, a canvas that expands, and the moment the reply completes. (AC4, AC22, AC25, AC28) → T1
- `R5` When the user sends a message while the thread follows, the system shall pin it as in `R2` and stop following. (AC5) → T1, T2
- `R6` When the user sends the answers of a question card, the system shall have the answer message 24px (±2px) below the top once the card has collapsed. (AC6) → T1
- `R7` When the system replays history, or refuses a send, the system shall not pin a message. (AC7) → T2

**使用者自己捲動**

- `R8` While the reply has not grown past the view, scrolling shall not start following. (AC8) → T3
- `R9` When the user scrolls down to within 50px of the content end after the reply has grown past the view, the system shall follow. (AC9) → T3
- `R10` When the user looks back while the thread follows (wheel up, drag the scrollbar up, ArrowUp / PageUp / Home, drag a finger down, select text, expand or collapse a block, or scroll over a canvas), the system shall stop following and shall not move the view again. Opening a menu shall not stop it. (AC10, AC11, AC13) → T3
- `R11` The system shall scroll only the scroll container and never the host page, also when a video or an audio card appears. (AC12) → T4
- `R12` When the text input gets focus while the thread is pinned, the system shall not change `scrollTop`. (AC29) → T4

**跟隨與「回到最新」**

- `R13` While the thread follows, the view shall stay within 50px of the content end in each frame, except the one frame in which the content grows by more than 50px, and `scrollTop` shall not decrease unless the content shrinks. (AC15, AC16, AC17, AC26, AC27) → T1
- `R14` When the view is more than 50px from the content end, the system shall show the jump button within 200ms. At 50px or less the button shall not be in the accessibility tree. (AC14, AC20) → T5
- `R15` When the user activates the jump button by mouse, Enter or Space, the system shall scroll to the newest content end, follow, hide the button, and move the focus to the scroll container. (AC15, AC19, AC30) → T5
- `R16` While a run is in progress, the jump button shall show that the agent is still replying; within 200ms after the run ends it shall show only the arrow. While the system prefers reduced motion, the indicator shall not move. Its accessible name shall be the same in both states, in three languages. (AC18, AC19) → T5
- `R17` The jump button shall not overlap the text input, the task list or the subagent list, in a wide shell and at 375×640. (AC21) → T5

**一次出現的大區塊**

- `R18` When a block taller than the scroll container appears at once while the thread follows, the system shall scroll its top to 24px (±2px) below the top within 500ms and stop following. A block that fits shall end up fully in view. A reply that completes shall not count as a new block. (AC23, AC24, AC27) → T6

**進入既有對話**

- `R19` When the user enters an existing conversation, the system shall show the content end (within 50px) and follow, while history arrives in parts, cards collapse, and canvases or images grow. The position shall be the same on each entry. The system shall not stop at a block or a user message in the history. (BUG-017 AC1, AC2, AC3) → T1, T6
- `R20` When the user looks back during or after the loading, the system shall not pull the view back. (BUG-017 AC4, AC5) → T3
- `R21` When the user reloads while a run is in progress, the system shall start at the content end and follow the new content. (BUG-017 AC6) → T1

**Code review 後補上（2026-12-30）**

- `R23` While the thread follows, a sideways swipe on a trackpad or with a finger, and a wheel that a scroll box inside a message takes, shall not stop following. → T1
- `R24` When the host calls `scrollToBottom()`, the system shall go to the content end and follow, also when the reply is short and the content end is above the current position. → T2
- `R25` When the host switches `authState` to `loading` and back, the system shall show the content end and follow, as on entering a conversation. → T2
- `R26` When the host sends a message from `onMessageSent`, the system shall pin it as in `R2`. → T2

- `R22` (Smoke check) When the developer runs `npm run build:core && npm run build:react` and opens the new demo route (`npm run serve:react-demo -- -- --port 5100`), the system shall show `R1`–`R21` at 375px and in a wide shell with no page errors. → T7, T8

---

## Implementation Tasks

先寫會失敗的 Vitest，再實作。Vitest 的 jsdom 不計算版面，所以狀態切換用假的尺寸測，位置與每一幀的結果在瀏覽器量。

- [x] T1 (R1–R6, R13, R19, R21): `packages/react/src/components/chatbot/chatbot-body/thread-scroller.ts`（量測與捲動，不含 React）與 `use-thread-scroll.ts`（接到 context）— 兩種狀態、置頂的目標位置、留白、跟隨、300ms ease-out 捲動。`ChatbotBody` 改用它，移除舊的三段捲動程式。
- [x] T2 (R1, R2, R5, R7): `asgard-service-context.tsx` — 送出時發出訊號，SDK 拒絕送出時收回。`scrollToBottom` 與 `programmaticScrollToBottom` 改以內容結尾為目標，不包含留白。
- [x] T3 (R8, R9, R10, R20): 使用者動作的判斷。工具步驟的單一項目展開時沒有 `aria-expanded`，另外加標記。
- [x] T4 (R11, R12): 移除影片卡、音訊卡和輸入框自己的捲動。
- [x] T5 (R14, R15, R16, R17): 「回到最新」按鈕，放在捲動容器和任務清單之間。文案加進 `i18n.ts` 三語。
- [x] T6 (R18, R19): 大區塊規則，排除歷史訊息。
- [x] T7 (R22): `apps/react-demo` 加一個示範頁：兩種寬度並排，可以送出長回覆、短回覆、問卷卡、畫布、很長的訊息，也可以重新進入對話。README 寫明新的捲動行為。
- [x] T8 (R22): 跑 `npm run lint:packages`、`npm run format:check`、`npm run typecheck`、`npm run build:core && npm run build:react`、`npm run test:packages`。用 Chrome、Firefox、WebKit 逐幀量。把本機打包的 SDK 裝進 Sindri，在 dev 驗 BUG-017 列出的對話和 F-042 的場景。

---

## Coverage

Use Cases: R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, R20, R21, R22

Files:

- `packages/react/src/components/chatbot/chatbot-body/thread-scroller.ts`, `use-thread-scroll.ts` (created)
- `packages/react/src/components/chatbot/chatbot-body/jump-to-latest-button.tsx`, `jump-to-latest-button.module.scss` (created)
- `packages/react/src/components/chatbot/chatbot-body/thread-scroller.spec.ts`, `chatbot-body-scroll.spec.tsx` (created)
- `packages/react/src/components/chatbot/chatbot-body/chatbot-body-follow.spec.tsx` (deleted: it tested the old follow rule)
- `packages/react/src/components/chatbot/chatbot-body/chatbot-body.tsx`, `chatbot-body.module.scss` (modified)
- `packages/react/src/components/chatbot/chatbot-footer/chat-composer.tsx` (modified)
- `packages/react/src/components/templates/video-template/video-template.tsx`, `audio-template/audio-template.tsx`, `tool-call-group/tool-call-group.tsx` (modified)
- `packages/react/src/context/asgard-service-context.tsx`, `packages/react/src/i18n.ts` (modified)
- `packages/react/README.md` (modified)
- `apps/react-demo/src/app/routes/thread-scroll/` (created)
- `apps/react-demo/src/app/app.tsx`, `src/app/components/layout/layout.tsx`, `src/mock-server/sse-mock.ts` (modified)

---

## Execution Log / Change Log

- 2026-12-29: BUILD task created from https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/157 and https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/158 (Status: `draft`).
- 2026-12-29: Plan approved, including the two behaviours the spec does not cover; implementation started (Status: `draft → in-progress`).
- 2026-12-29: Implementation complete. Lint, typecheck, build and tests pass (core 460, react 928). R1–R21 measured frame by frame in Chrome, Firefox and WebKit, and checked in Sindri with the dev backend; results in REVIEW-114 (Status: `in-progress → done`).
- 2026-12-30: A code review found four cases that the criteria did not cover, and a README anchor on the wrong section. Added R23–R26 and fixed them.
