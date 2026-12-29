# BUILD-113 Tell the host about new open-file cards and edit mode when the built-in explorer is off

## Meta

- Task ID: `BUILD-113`
- Status: `done`
- Issue: https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/186（TASK-009）
- Source spec: `references/asgard-sdk-pm/tracking/asgard-js-sdk/tasks/TASK-009-不用內建檔案總管時也通知新到達的開檔卡片-並提供編輯模式狀態.md`
- Complexity: `M`

---

## Brief

消費端設 `fileExplorer="off"`、自己擺檔案面板時，SDK 多給兩樣東西：

1. 開檔卡片新到達時的通知。`<Chatbot>` 增加選用的 prop `onSandboxOpenFileArrival(sandboxName, absolutePath)`。
2. 目前開著的檔案是否在編輯模式。`useFileExplorerController()` 回傳的 controller 增加 `isEditing`。

這張票改 `@asgard-js/core`、`@asgard-js/react` 和 demo。公開 API 只增加，不移除，也不改變現有欄位的意思。

**名稱**：「消費端」是使用 SDK 的應用程式，PM 規格稱為宿主。「開檔卡片」是 bot 訊息裡帶 `sandbox://<name>/open-file` 動作的卡片。「到達」是 agent 推出卡片，使用者沒有點它。「歷史」是 SDK 重新連線（GET rejoin）時，後端先送的已存事件。「即時事件」是後端當下產生的事件。「編輯模式」是檔案檢視畫面切到原始碼編輯，程式裡是 `FileView` 的 `mode === 'edit'`。

**怎麼分辨歷史和新卡片**：SDK 不必等後端修改。後端在同一條連線先送完歷史，再送即時事件，而且有些事件只會即時出現，不會存進歷史。SDK 重新連線後收到第一個這種事件，就知道歷史已經送完。之後的卡片才算到達。

2026-12-29 用 dev 真後端驗證。agent 推出第一張開檔卡片之後，在它輸出文字時重新連線，收到的順序是：

1. 使用者訊息、寫檔完成、**第一張卡片**、開檔完成（都是歷史）
2. `message.delta`（第一個只會即時出現的事件）
3. 文字完成、`tool_call.start`、**第二張卡片**

agent 沒有在跑時重新連線，歷史之後只有 `run.init` 和 `run.done`，沒有其他即時事件。

**設計決定**：

- SDK 用一份「只會即時出現」的事件清單來判斷，不用「會存進歷史」的清單。後端以後增加新的事件種類時，SDK 會把它當成歷史。結果是少通知，不是把歷史卡片當成新卡片。
- `run.init` 不放進這份清單。它在歷史之後才出現，但它不代表 agent 還在跑。
- 判斷放在 core 的 `Channel`，不放在 React 元件。元件重新掛載會忘記看過哪些卡片，`Channel` 才知道一個事件來自哪一條連線。
- `onSandboxOpenFileArrival` 跟 `fileExplorer` 的設定無關，兩種模式都會呼叫。規則只有一條，消費端比較不會用錯。內建模式既有的通知和自動打開面板都不變。
- `Channel` 用訊息編號避免重複通知。斷線續傳時，後端可能重送同一則訊息。

**Already exists:** `chatbot-file-explorer.tsx` 的 `collectUris` 已經會從卡片取出動作網址。`FileView` 已經用 `onDirtyChange` 把未存狀態回報給 controller，編輯模式用同一種寫法。

**已知限制**：

- 重新連線剛好落在「工具開始」和「卡片出現」之間時，SDK 不通知這張卡片。這時歷史和卡片之間沒有即時事件，SDK 無法分辨。真後端量到的間隔是 1 到 40 毫秒；agent 同時開兩個檔案時，第二張卡片約 110 毫秒。
- 頁面重新整理期間、連線建立之前產生的卡片，SDK 當成歷史，不通知。
- 消費端只用 CSS 藏起面板、沒有卸載它時，`isEditing` 不會變成 `false`，因為檔案仍然開著。

**不在範圍**：

- 內建模式重進對話時，歷史卡片也會通知消費端。PM 規格寫明另外開 bug。
- 資料夾卡片的到達通知。
- Sindri 端的接線、SDK 發版。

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

- `R1` When the agent pushes an open-file card while the conversation is on screen, the system shall call `onSandboxOpenFileArrival` one time with the sandbox name and the absolute path, without a user click. (AC1) → T1, T2
- `R2` When the backend sends the same message again, the system shall not call `onSandboxOpenFileArrival` again for that message. When the agent pushes a new card for the same file, the system shall call it one more time. (AC2) → T1
- `R3` When the user clicks an open-file card, the system shall call `onSandboxOpenFile` and shall not call `onSandboxOpenFileArrival`. While `fileExplorer="off"`, the system shall not call `onSandboxOpenFile` on arrival. (AC3, AC11) → T2
- `R4` When a message arrives that has no open-file action (an artifact, or an open-browser, open-folder or download-file card), the system shall not call `onSandboxOpenFileArrival`. (AC4) → T2
- `R5` When the user reloads the page, leaves and comes back, or switches to another conversation and back while the agent is not running, the system shall not call `onSandboxOpenFileArrival` for the cards in the history. A click on those cards shall still call `onSandboxOpenFile`. (AC5) → T1, T2
- `R6` When the user reloads the page while the agent is running, the system shall not call `onSandboxOpenFileArrival` for cards in the history, and shall call it one time for each card that comes after the first live-only event. (AC6) → T1
- `R7` While a file is open in edit mode in a panel bound to a controller, the system shall set `controller.isEditing` to `true`, including before the user types and after an autosave. (AC7) → T3
- `R8` When the user goes back to preview, closes the file, or the panel unmounts, the system shall set `controller.isEditing` to `false`. When the open file changes, `controller.isEditing` shall match the mode on screen. For an image or a read-only source it shall be `false`. (AC8) → T3
- `R9` The system shall keep the meaning of `controller.isEditingDirty`: `true` only while the open file has unsaved edits. (AC9) → T3
- `R10` While `fileExplorer` is `"builtin"` or not set, the system shall keep the current calls of `onSandboxOpenFile` and `onSandboxOpenFolder` and the current automatic opening of the panel. (AC10) → T2
- `R11` The README and the type comments shall state how to use `onSandboxOpenFileArrival`, which cards count as new, and how `isEditing` differs from `isEditingDirty`. The comment on the `fileExplorer` prop shall no longer say that cards reach the panel through the shared controller while it is `"off"`. (AC12) → T4
- `R12` (Smoke check) When the developer runs `npm run build:core && npm run build:react` and opens the new demo route (`npm run serve:react-demo -- -- --port 5100`), the system shall show R1–R9 with no page errors. → T5, T6

---

## Implementation Tasks

先寫會失敗的 Vitest，再實作。

- [x] T1 (R1, R2, R5, R6): `packages/core` — `ChannelConfig` 增加選用的 callback，在一則 bot 訊息即時完成時呼叫一次。`Channel` 對 POST 的事件一律當成即時；對 GET rejoin，收到第一個只會即時出現的事件之後才當成即時。測試用上面真後端的事件順序。
- [x] T2 (R1, R3, R4, R5, R10): `packages/react` — `useChannel` 和 `AsgardServiceContextProvider` 傳遞這個 callback；`<Chatbot>` 從訊息取出開檔動作，再呼叫 `onSandboxOpenFileArrival`。
- [x] T3 (R7, R8, R9): `packages/react` — `FileView` 回報編輯模式，controller 增加 `isEditing`。PR #527 也改 `file-view.tsx`，所以只加程式碼，不搬動現有的段落。
- [x] T4 (R11): 更新 `packages/react/README.md` 與型別註解。
- [x] T5 (R12): `apps/react-demo` 加一個示範頁：`fileExplorer="off"`、消費端自己擺面板、顯示到達與點擊的次數和 `isEditing`。假後端照真後端的順序送歷史和即時事件。
- [x] T6 (R12): 跑 `npm run lint:packages`、`npm run format:check`、`npm run typecheck`、`npm run build:core && npm run build:react`、`npm run test:packages`，再到瀏覽器走一次。用 dev 真後端再驗一次 R1、R5、R6。

---

## Coverage

Use Cases: R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12

Files:

- `packages/core/src/lib/channel.ts`, `packages/core/src/types/channel.ts` (modified)
- `packages/core/src/lib/message-arrival.spec.ts` (created)
- `packages/react/src/components/chatbot/chatbot.tsx`, `chatbot-file-explorer.tsx` (modified)
- `packages/react/src/components/chatbot/open-file-arrival.spec.tsx` (created)
- `packages/react/src/components/file-explorer/file-view.tsx`, `file-explorer-parts.tsx` (modified)
- `packages/react/src/components/file-explorer/edit-mode-state.spec.tsx` (created)
- `packages/react/src/context/asgard-service-context.tsx` (modified)
- `packages/react/src/hooks/use-channel.ts`, `use-file-explorer-controller.ts` (modified)
- `packages/react/README.md` (modified)
- `apps/react-demo/src/app/routes/off-explorer/` (created)
- `apps/react-demo/src/app/app.tsx`, `src/app/components/layout/layout.tsx`, `src/mock-server/sse-mock.ts` (modified)

---

## Execution Log / Change Log

- 2026-12-29: BUILD task created from https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/186 (Status: `draft`).
- 2026-12-29: Verified the event order of a mid-run GET rejoin against the dev backend, with real `open_sandbox_file` cards.
- 2026-12-29: Plan approved; implementation started (Status: `draft → in-progress`).
- 2026-12-29: All R# verified in Vitest, in Chrome and against the dev backend; lint, typecheck and builds green (Status: `in-progress → done`).
