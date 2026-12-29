# BUILD-115 Keep the draft when a message is sent before the channel exists

## Meta

- Task ID: `BUILD-115`
- Status: `done`
- Issue: https://github.com/asgard-ai-platform/asgard-js-sdk/issues/535
- Source spec: 無 PM 規格。依 issue 的重現步驟與驗收條件。
- Complexity: `S`

---

## Brief

進入對話後，SDK 先查 `GET /channel/metadata`，拿到結果才建立 channel。使用者在 channel 建立之前送出訊息時，SDK 清空輸入框，但沒有送出請求，也沒有回報錯誤。訊息因此遺失。

這張票讓 SDK 在 channel 建立之前擋下送出，並保留草稿。消費端自己呼叫 `sendMessage` 時，SDK 用 `onSseError` 回報送出被拒絕。

**名稱**：「channel」是 SDK 的 `Channel` 物件，不是後端的對話紀錄。「等待期」是 `<Chatbot>` 掛載之後、channel 建立之前。「草稿」是輸入框裡的文字和附件。「拒絕」是 SDK 沒有送出請求，並丟出錯誤。

**根因**：

- 輸入框用 `isConnecting` 判斷可不可以送出。SDK 在 metadata 回來之後才把它設成 `true`，所以在等待期它是 `false`。
- `use-channel.ts` 用 `channel?.sendMessage(…)` 送出。channel 是 `null` 時，這一行什麼都不做，而且算成功。外層因此接著呼叫 `onMessageSent`。

**設計決定**：

- 輸入框直接檢查 channel 是否存在，不改 `isConnecting` 的意思。`isConnecting` 是公開欄位，消費端用它顯示「執行中」。而且還原失敗時，SDK 會把 channel 設回 `null`，既有測試要求這時 `isConnecting` 是 `false`。
- 新增 `ChannelNotReadyError` 和 `isChannelNotReadyError`，放在 `@asgard-js/core`，和另外兩個拒絕送出的錯誤放在一起。不沿用 `ChannelBusyError`，因為它代表有另一個 run 正在執行，消費端的處理方式不同。
- `serviceContext.sendMessage` 的 promise 在被拒絕時仍然 resolve。這和現有的兩種拒絕相同。
- 在等待期按 Enter，輸入框會多一個換行。這和 run 進行中按 Enter 的現有行為相同，所以不另外處理。送出時，SDK 會去掉頭尾的空白和換行。
- SDK 不替使用者排隊補送。metadata 失敗或切換對話時，補送的時機和對象不明確。

**Already exists:** `ChannelBusyError`、`ChannelAwaitingConsentError`（core），`refuseWhileResetting`（`use-channel.ts`），`wrappedSendMessage` 轉送拒絕錯誤的分支（`asgard-service-context.tsx`），輸入框的 `canSend` 與換 channel 時清空附件的 effect（`chat-composer.tsx`）。

**不在範圍**：

- `nudge`、`stopGeneration`、`replyToolCallConsents` 在等待期的行為。內建介面在等待期沒有授權卡和停止鈕。
- 消費端自己的按鈕在等待期的樣子。例如 Sindri 的「回報問題」只看 `isConnecting`，等待期可以按。升版後 SDK 會回報錯誤，但按鈕的停用條件必須由 Sindri 加上 `channel`。
- 下游文件、發版與下游 bump。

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

- `R1` While the channel does not exist, when the user presses Enter, the system shall send no request and shall keep the text and the attachments of the draft. The send button shall be disabled. → T2
- `R2` While the channel does not exist, the user shall be able to type in the text input. → T2
- `R3` When the channel exists and no run holds it, the system shall send the draft that the user typed during the wait, by Enter and by the send button. → T2
- `R4` When the first channel is created, the system shall keep the attachments that the user added during the wait. When a channel is replaced or closed, the system shall still clear them (js-sdk#455). → T3
- `R5` When the host calls `sendMessage` while the channel does not exist, the system shall send no request, shall call `onSseError` once with a `ChannelNotReadyError`, and shall not call `onMessageSent`. The promise of `serviceContext.sendMessage` shall resolve. → T1
- `R6` When the metadata request fails, the system shall accept a message afterwards, as it does now. → T2
- `R7` In preview mode, the composer shall behave as it does now. → T2
- `R8` (Smoke check) When the developer runs `npm run build:core && npm run build:react` and holds the metadata request in the react-demo (`npm run serve:react-demo -- -- --port 5100`), the system shall show `R1`–`R3` at 375px and in a wide shell with no page errors. → T5, T6

---

## Implementation Tasks

先寫會失敗的 Vitest，再實作。

- [x] T1 (R5): `packages/core/src/types/channel-not-ready-error.ts` 新增錯誤類別與判斷函式，從 core 的入口匯出。`use-channel.ts` 的 `sendMessage` 在 channel 不存在時丟出它。`asgard-service-context.tsx` 把它轉送給 `onSseError`。
- [x] T2 (R1, R2, R3, R6, R7): `chat-composer.tsx` — `canSend` 和 `onSubmit` 都檢查 channel。
- [x] T3 (R4): `chat-composer.tsx` — 從沒有 channel 變成第一個 channel 時，不清空附件。
- [x] T4 (R5): 更新 react README。它原本寫太早呼叫會是 `silent no-op`。
- [x] T5 (R8): `apps/react-demo` 加一個示範頁 `/slow-join`：兩種寬度並排，模擬後端延遲 10 秒才回 metadata。
- [x] T6 (R8): 跑 `npm run lint:packages`、`npm run format:check`、`npm run typecheck`、`npm run build:core && npm run build:react`、`npm run test:packages`。在 react-demo 用 Chrome 延遲 metadata，走過 R1–R4 與 R6。

---

## Coverage

Use Cases: R1, R2, R3, R4, R5, R6, R7, R8

Files:

- `packages/core/src/types/channel-not-ready-error.ts` (created), `packages/core/src/index.ts` (modified)
- `packages/react/src/hooks/use-channel.ts`, `packages/react/src/context/asgard-service-context.tsx` (modified)
- `packages/react/src/components/chatbot/chatbot-footer/chat-composer.tsx` (modified)
- `packages/react/src/components/chatbot/chatbot-footer/send-before-channel.spec.tsx`, `packages/react/src/context/send-before-channel.spec.tsx` (created)
- `packages/react/README.md` (modified)
- `apps/react-demo/src/app/routes/slow-join/` (created), `src/app/app.tsx`, `src/app/components/layout/layout.tsx`, `src/mock-server/sse-mock.ts` (modified)

---

## Execution Log / Change Log

- 2026-12-29: BUILD task created from https://github.com/asgard-ai-platform/asgard-js-sdk/issues/535 (Status: `draft`).
- 2026-12-29: Plan approved; implementation started (Status: `draft → in-progress`).
- 2026-12-29: Implementation complete. Three of the new tests failed before the fix. Lint, typecheck, build and tests pass (core 460, react 893). R1–R6 checked in Chrome; results in REVIEW-115 (Status: `in-progress → done`).
