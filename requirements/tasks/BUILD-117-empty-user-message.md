# BUILD-117 Do not draw a user message without text and attachments

## Meta

- Task ID: `BUILD-117`
- Status: `done`
- Issue: https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/192（BUG-020）
- Source spec: `references/asgard-sdk-pm/tracking/asgard-js-sdk/bugs/BUG-020-沒有文字也沒有附件的使用者訊息-會畫成空白泡泡.md`
- Complexity: `S`

---

## Brief

消費端可以送出空文字的訊息，讓助手先開場。SDK 會把這則訊息畫成一個空的使用者泡泡，重新整理後還在。

這張票讓 SDK 不畫空訊息，也不留空隙。訊息仍然留在對話資料裡，因為 Odin 建模頁靠它判斷使用者還沒開口。SDK 判斷「使用者說過話」的地方，也不再把空訊息算進去。

**名稱**：「空訊息」是沒有文字、也沒有附件的使用者訊息；只有空白字元也算沒有文字（程式：`hasUserContent` 回傳 `false`）。「附件」是訊息的 `blobIds`、`blobs`、`filePreviewUrls` 或 `documentNames`，有任何一項就算。「消費端」是使用 SDK 的應用程式。「喚醒」是把睡著的 sandbox 叫醒的隱形回合（程式：`nudge`）。

**空訊息從哪裡來**（2026-12-30 在 dev 的 Sindri 後端確認）：

| 來源                                                  | 空訊息在重播紀錄的位置         |
| ----------------------------------------------------- | ------------------------------ |
| 消費端用 `sendMessage` 送出空文字                     | 送出的位置，送出當下也會出現   |
| 重設對話（`delete` 或 `clear`）後，SDK 自動送出的開場 | 最前面                         |
| 喚醒 sandbox                                          | 喚醒的位置，可能在中間或最後面 |

重播的空訊息，`text` 是 `""`，沒有 `blobIds` 和 `blobs` 欄位。後端沒有標記哪一則是喚醒，所以 SDK 只能用內容判斷。

Odin 的後端有一個差別：開場沒有帶 `payload` 時，那則空訊息不會寫進對話紀錄，所以只有送出當下會出現。

**Already exists:** `TextTemplate` 的 bot 分支遇到空文字會回傳 `null`、`useThreadScroll`（BUILD-114）、`isQuestionResolved`、`MessageFeedbackBar` 的 `isInLatestTurn`（BUILD-116）、`exportConversationToMarkdown`。

**不在範圍**：刪除對話資料裡的空訊息、改變送給後端的內容、後端是否該把喚醒寫進對話紀錄、行動 app、發版與下游 bump。

**分支**：從 PR #534（BUILD-114）的分支開出，再併入 PR #537（BUILD-116）的分支，因為 R4 改 BUILD-114 的程式，R6 改 BUILD-116 的程式。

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

- `R1` The system shall not draw an empty message and shall leave no gap for it, both right after it is sent and after the conversation is entered again. → T2
- `R2` The system shall draw a user message that has attachments but no text, as before. → T2
- `R3` The system shall keep the empty message in `messages`, and shall still call `renderMessageContent` for it. `renderDefaultContent()` shall return nothing for it. → T2
- `R4` When an empty message is sent, the system shall not move the view. When the user then sends the first message with content, the system shall treat it as the first message of the conversation (F-042). → T3
- `R5` While only empty messages follow a question card or a needs-input callout, the system shall not treat it as answered. → T4
- `R6` The system shall not start a new latest turn (F-043) at an empty message. → T4
- `R7` The exported Markdown file shall not contain an entry for an empty message. → T4
- `R8` (Smoke check) When the developer runs `npm run build:core && npm run build:react` and walks R1–R7 in the react-demo (`npm run serve:react-demo -- -- --port 5100`) at 375px and full width, the system shall show the behavior above with no build errors. → T5, T6

---

## Implementation Tasks

- [x] T1 (R1, R5): 在 dev 真後端確認重新進入對話時收到什麼。確認三種來源：空文字的開場、重設對話、喚醒 sandbox。
- [x] T2 (R1–R3): 新增 `hasUserContent`。`text-template.tsx` 的 user 分支遇到空訊息時回傳 `null`。
- [x] T3 (R4): `use-thread-scroll.ts` — 送出空訊息時不置頂；計算「第一則使用者訊息」時不算空訊息。
- [x] T4 (R5–R7): `is-question-resolved.ts`、`chatbot-body.tsx`、`export-conversation.ts` 改用同一個判斷。
- [x] T5 (R8): react-demo 新增示範頁與模擬後端，375px 和寬版並排。
- [x] T6: 補測試，先確認測試在舊程式上會失敗。跑 `npm run lint:packages` + `npm run format:check` + `npm run typecheck` + `npm run build:core && npm run build:react` + `npm run test:packages`。在示範頁走 R1–R7，再裝進本機的 Odin，走 BUG-020 的重現步驟。

---

## Coverage

Use Cases: R1–R8
Files:

- `packages/react/src/utils/has-user-content.ts`、`has-user-content.spec.ts`（新增）
- `packages/react/src/utils/export-conversation.ts`、`export-conversation.spec.ts`（測試新增）
- `packages/react/src/components/templates/text-template/text-template.tsx`、`text-template.spec.tsx`
- `packages/react/src/components/templates/question-template/is-question-resolved.ts`、`is-question-resolved.spec.ts`
- `packages/react/src/components/chatbot/chatbot-body/chatbot-body.tsx`、`feedback-visibility.spec.tsx`
- `packages/react/src/components/chatbot/chatbot-body/use-thread-scroll.ts`、`chatbot-body-scroll.spec.tsx`
- `packages/react/README.md`
- `apps/react-demo/src/app/routes/empty-user-message/`（新增，路徑 `/empty-user-message`）
- `apps/react-demo/src/app/app.tsx`、`apps/react-demo/src/app/components/layout/layout.tsx`
- `apps/react-demo/src/mock-server/sse-mock.ts`

---

## Design Decisions

- **空訊息在 `TextTemplate` 略過，不在訊息清單過濾**：Heimdall 靠 `renderMessageContent` 在最後一則訊息後面放儲存卡。如果清單先濾掉空訊息，而空訊息剛好是最後一則，儲存卡就會消失。

---

## Execution Log / Change Log

- 2026-12-30: BUILD task created from https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/192 (Status: `draft`).
- 2026-12-30: The plan was presented, and the user asked to go on with subagents. Implementation started with the recommended scope, which includes three related places that the ticket does not name (Status: `draft → ready → in-progress`).
- 2026-12-30: T1–T6 done. The dev backend replays an empty user message after an empty opening, a reset and a sandbox wake. An independent review found that a message with only file names was hidden too; fixed. Core 460 and react 959 tests pass (Status: `in-progress → done`).
