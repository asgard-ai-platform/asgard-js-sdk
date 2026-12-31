# BUILD-118 Release the kept connection once the backend accepts the message

## Meta

- Task ID: `BUILD-118`
- Status: `done`
- Issue: https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/172（TASK-007）
- Source spec: `references/asgard-sdk-pm/tracking/asgard-js-sdk/tasks/TASK-007-背景分頁改回預設連線行為-離開頁面再回來改用續傳.md`
- Complexity: `S`

---

## Brief

消費端開了 `keepConnectionOnUnmount` 時，照設計，使用者離開聊天頁後，SDK 會把連線留到這次回覆結束，最長 90 秒。實際上從 2026-07-20（`2dc85140`）起，連線一離開就被切斷（見 D5）。這張票讓連線留到後端收下訊息，然後關閉。回覆仍然在後端跑完。使用者回來時，SDK 用現有的 GET rejoin 接上。

背景分頁的連線行為不改，仍然是 `openWhenHidden: true`。原因見〈Design Decisions〉D1。

**名稱**：「消費端」是使用 SDK 的應用程式。「離開聊天頁」是 `<Chatbot>` 卸載，頁面本身還在（程式：`detach()`）。「送出的請求」是用 POST 送訊息、開場、授權回覆或喚醒的請求（程式：`fetchSse`）。「後端收下訊息」是送出的請求收到成功的 HTTP 回應（2xx）。「GET rejoin」是重新進入對話時接上連線的 GET 請求（程式：`rejoinSse`）。

**後端的實際行為**（2026-12-31 在 dev 量測，Sindri 後端用真 agent，edge server 用測試 bot）：

| 斷線的時間點                   | 結果                                                                                 |
| ------------------------------ | ------------------------------------------------------------------------------------ |
| 送出後 0.05 秒、0.15 秒        | 對話不存在，訊息遺失                                                                 |
| 收到 200 的當下                | 回覆在後端跑完                                                                       |
| 回覆途中，3 秒後用 cursor 重連 | 後端送 `message.start` 和一整塊補齊的文字，再繼續送新的文字                          |
| 回覆途中，結束後用 cursor 重連 | 後端送完整的回覆，然後關閉連線                                                       |
| 收到第一個事件之前，再 POST    | 同一則訊息有兩筆紀錄。Sindri 的新對話約 1 到 11 秒以上才有第一個事件（含開 sandbox） |

**Already exists:** `AsgardServiceClient.detach()`／`close()`、`createSseObservable`、`useAsgardServiceClient`、`Channel.restore()`（重新進入對話時已經用 GET rejoin）。

**不在範圍**：背景分頁的連線行為、照伺服器指定的時間重試（`retry:`）、後端續傳時怎麼送思考文字、重新整理或關閉分頁、發版與下游 bump。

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

- `R1` When the user leaves the chat page while a sent request has no response yet, and the consumer has set `keepConnectionOnUnmount`, the system shall keep that connection open until the backend accepts the message, and shall then close it. → T1, T2
- `R2` When the user leaves the chat page after the backend has accepted every sent request, the system shall close the connections at once. A GET rejoin shall not keep a connection open. → T2
- `R3` If a sent request has no response within the safety timeout (90 seconds, unchanged), the system shall close the connection. If the request fails first, the system shall close the connection at that moment. → T2
- `R4` After the user leaves the chat page, the system shall not call the callbacks of the consumer for that client, as before. → T2
- `R5` When the user leaves the chat page during a reply and then comes back, the system shall show the complete reply once, and the backend shall have one copy of the message that the user sent. → T5
- `R6` While the consumer has not set `keepConnectionOnUnmount`, the system shall close the connections at once when the user leaves the chat page, as before. → T2
- `R7` When the browser tab is in the background for 30 seconds or more during a reply, the system shall keep the connection open. When the user comes back, the reply shall have no missing text and no repeated text. → T3, T5
- `R8` (Smoke check) When the developer runs `npm run build:core && npm run build:react` and walks R1–R7 with Vitest and with a consumer application on the dev backend, the system shall show the behavior above with no build errors. → T4, T5

---

## Implementation Tasks

- [x] T1 (R1): `create-sse-observable.ts` 新增選填的 `onOpen`，在收到成功的 HTTP 回應時呼叫。
- [x] T2 (R1–R4, R6): `client.ts` 改成計算「還沒被後端收下的送出請求」。`detach()` 在這個數字是 0 時立刻關閉，否則等到它變成 0 或逾時。`detach()` 之後，`Channel.close()` 不可以切斷連線（D5）。先寫會失敗的測試。
- [x] T3 (R7): 保留 `openWhenHidden: true`。更新註解，寫出移除後會發生什麼。補一個測試，防止之後誤刪。
- [x] T4 (R8): 更新 `keepConnectionOnUnmount` 和 `detach` 的說明（兩份 README、prop 註解、hook 註解），以及 `FOLLOWUP-f002-background-tab-detach.md` 的狀態與結論。跑 `npm run lint:packages` + `npm run format:check` + `npm run typecheck` + `npm run build:core && npm run build:react` + `npm run test:packages`。
- [x] T5 (R5, R7, R8): 把 SDK 裝進本機的 Mimir，接 dev 後端，走 R5 和 R7。Mimir 是目前唯一開了 `keepConnectionOnUnmount` 的產品。記錄回來時思考文字是否少了前段（票上的已知問題）。

---

## Coverage

Use Cases: R1–R8
Files:

- `packages/core/src/lib/client.ts`、`detach.spec.ts`（新增）
- `packages/core/src/lib/create-sse-observable.ts`、`create-sse-observable.spec.ts`
- `packages/react/src/hooks/use-asgard-service-client.ts`（只改註解）
- `packages/react/src/components/chatbot/chatbot.tsx`（只改註解）、`keep-connection-on-unmount.spec.tsx`（新增）
- `packages/core/README.md`、`packages/react/README.md`
- `apps/react-demo/src/app/routes/keep-connection/keep-connection.tsx`（只改說明文字）

---

## Design Decisions

- **D1 — 背景分頁保留 `openWhenHidden: true`。** 使用者 2026-12-31 決定，PM 同日[同意](https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/172)，並把票的 AC2 從「移除」改成「保留並註明原因」。連線套件的預設行為是分頁切到背景就斷線，切回來就重連。在 Sindri dev 後端用真的 SDK 比對，移除後有兩個錯誤：收到第一個事件之前切走再回來，同一則訊息會送出兩次；頁面在背景開啟、之後才切過來，會同時有兩條連線，回覆途中的文字重複，回覆結束才恢復。另外，分頁在背景時消費端收不到「回覆完成」。AC1 的結果用現在的做法就能達到。
- **D2 — 不在離開時立刻關閉。** 送出後 0.15 秒內斷線，訊息會遺失。HTTP 回應是後端收下訊息的第一個訊號，所以用它判斷，不等第一個事件。
- **D3 — 不加新的示範頁，只更新 `/keep-connection` 的說明。** 票上要求用真的後端驗證，模擬後端無法證明回覆會在後端跑完。
- **D4 — 前提：消費端的後端在 HTTP 連線中斷後，仍然跑完回覆。** Sindri 後端和 edge server 已確認。Mimir 後端也已在 T5 確認。
- **D5 — `detach()` 之後，只有 client 決定連線何時關閉。** 頁面卸載時，`useAsgardServiceClient` 先呼叫 `detach()`，`useChannel` 接著呼叫 `Channel.close()`。`Channel.close()` 會取消訂閱這次的 run，所以連線一定被切斷，`keepConnectionOnUnmount` 沒有作用。改在 `runSse` 處理：`detach()` 之後忽略取消訂閱。`Channel.close()` 在其他時候的行為不變。

---

## Execution Log / Change Log

- 2026-12-31: BUILD task created from https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/172 (Status: `draft`). The user chose to keep the background-tab behavior and to change only the leave-page behavior.
- 2026-12-31: The user approved the plan. Implementation started (Status: `draft → ready → in-progress`).
- 2026-12-31: The walk in Mimir showed that the connection was cut at unmount in 0.3.101 too, and one message was lost. Cause: `Channel.close()` runs after `detach()` (D5). Fixed inside the R1 scope, with a test that mounts and unmounts the real `<Chatbot>`.
- 2026-12-31: T1–T5 done (Status: `in-progress → done`).
- 2026-12-31: The PM agreed to keep `openWhenHidden: true` and changed AC1, AC2 and AC4 of the ticket to match this task. No code change was needed.
