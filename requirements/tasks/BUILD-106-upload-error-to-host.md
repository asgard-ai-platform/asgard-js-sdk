# BUILD-106 Report a failed attachment upload to the host

## Meta

- Task ID: `BUILD-106`
- Status: `done`
- Issue: https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/164（TASK-006）
- Source spec: `references/asgard-sdk-pm/tracking/asgard-js-sdk/tasks/TASK-006-附件上傳因為沒有席次失敗時-要顯示原因.md`
- Complexity: `S`

---

## Brief

附件上傳失敗時，消費端現在拿不到原因。`uploadFile` 丟出的錯誤不帶回應內容，內建輸入框又把這個錯誤丟掉。

這張票讓 `uploadFile` 失敗時丟 `HttpError`，內建輸入框再把錯誤交給 `onSseError`。消費端因此分得出沒有席次（4024）和權限不足（1001）。SDK 不顯示失敗原因。

**名稱**：「消費端」是使用 SDK 的應用程式。

**Already exists:** `HttpError`、`onSseError`、`useAttachmentUpload`、react-demo 的 mock `/blob`。

**設計依據**：錯誤只交給 `onSseError`，不加平行的 callback（← spec/CLIENT-7、spec/CLIENT-9）。消費端的 callback 丟例外時，不能影響 SDK（← spec/CLIENT-10）。

**不在範圍**：席次提示的畫面與文案（Sindri）、sandbox 瀏覽器開啟、停止生成、`downloadChannelHomeFile` 的錯誤、發版與下游 bump。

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

- `R1` When the blob endpoint returns a non-2xx response, `uploadFile` shall reject with an `HttpError` that carries `status`, `statusText` and the response text as `body`, like the other REST methods of the same client. → T1
- `R2` When an upload from the built-in composer rejects, the system shall call the consumer's `onSseError` once for each failed file, with the same error object. This includes a network failure, which is not an `HttpError`. → T2
- `R3` When an upload fails, the attachment shall keep its current error style, and the system shall show no reason text. → T2
- `R4` If the consumer's `onSseError` throws, or the consumer passes none, the attachment shall still change to the error state, with no unhandled rejection. → T2
- `R5` When an upload succeeds, or a file fails the type, size or count check, the system shall not call `onSseError`. → T2
- `R6` The README and the prop comment shall state that `onSseError` also receives upload failures, and how to read `reason_code` from `body`. → T3
- `R7` (Smoke check) When the developer runs `npm run build:core && npm run build:react` and uploads a file in react-demo (`npm run serve:react-demo -- -- --port 5100`) while `POST …/blob` returns 403 with `reason_code` 4024, then 1001, the demo page shall show the status and the `reason_code` it received. → T4, T5

---

## Implementation Tasks

- [x] T1 (R1): `packages/core/src/lib/client.ts` — `uploadFile` 失敗時丟 `HttpError`。
- [x] T2 (R2–R5): `asgard-service-context.tsx`、`chat-composer.tsx`、`use-attachment-upload.ts` — 把上傳錯誤交給 `onSseError`。
- [x] T3 (R6): `packages/core/README.md`、`packages/react/README.md`、`onSseError` 的註解。
- [x] T4 (R7): react-demo 加一個頁面，顯示消費端收到的錯誤。mock `/blob` 能回 403 ＋ 4024、403 ＋ 1001、500。
- [x] T5: 補測試，先確認測試在舊程式上會失敗。跑 `npm run lint:packages` + `npm run format:check` + `npm run typecheck` + `npm run build:core && npm run build:react` + `npm run test:packages`。

---

## Coverage

Use Cases: `R1`–`R7` — all verified. See `REVIEW-106`.
Files:

- `packages/core/src/lib/client.ts`, `client.spec.ts`
- `packages/react/src/components/chatbot/chatbot-footer/use-attachment-upload.ts`, `chat-composer.tsx`, `upload-error-to-host.spec.tsx`
- `packages/react/src/context/asgard-service-context.tsx`、`packages/react/src/components/chatbot/chatbot.tsx`（只改註解）
- `packages/core/README.md`、`packages/react/README.md`
- `apps/react-demo`：`/upload-error` 頁面與 mock `/blob` 的失敗回應

**設計決定**：

- `HttpError.body` 是回應的原始文字，和同一個 client 的其他 REST 方法一致。SSE 請求的 `body` 是解析好的物件，所以消費端兩種都要處理。README 有範例。
- 一次選多個檔案時，每個失敗的檔案各回報一次。要不要合併成一個提示，由消費端決定。

**Known limits**:

- 後端回 2xx 但沒有 `blobId` 時，附件會變成失敗，但沒有錯誤可以回報。
- 消費端自己呼叫 `client.uploadFile()` 時，錯誤由那個 promise 丟出，不經過 `onSseError`。

---

## Execution Log / Change Log

- 2026-12-29: BUILD task created from https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/164 (Status: `draft`).
- 2026-12-29: The user approved the plan. Implementation started (Status: `draft → ready → in-progress`).
- 2026-12-29: All R# verified; lint, typecheck, build and tests green (Status: `in-progress → done`).
- 2026-12-30: After a code review, the README also states the known limit of a 2xx response without a `blobId`.
