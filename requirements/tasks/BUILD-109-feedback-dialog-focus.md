# BUILD-109 Keep keyboard focus inside the feedback dialog

## Meta

- Task ID: `BUILD-109`
- Status: `done`
- Issue: https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/136（BUG-012）
- Source spec: `references/asgard-sdk-pm/tracking/asgard-js-sdk/bugs/BUG-012-評價送出失敗後焦點跑出-modal-esc-關不掉.md`、`references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-033-回應評價-good-bad-response.md` AC13、`references/asgard-sdk-pm/tracking/asgard-js-sdk/use-cases/UC-055-評價一則回應為-good.md` ALT B
- Complexity: `S`

---

## Brief

使用者送出評價失敗後，焦點離開評價視窗，按 Esc 無法關閉視窗。原因是送出期間 SDK 用原生的 `disabled` 停用送出鈕，瀏覽器就把焦點移到 `<body>`。Esc 的處理掛在視窗上，焦點不在視窗內就收不到按鍵。

這張票讓焦點在視窗開啟期間一直留在視窗內。只改 `@asgard-js/react` 的評價視窗，不改公開 API。

2026-12-29 在 `main`（0.3.101）的 `/message-feedback` 量到四種情況，焦點都會離開視窗，Esc 都關不掉：

1. 送出請求有延遲時，焦點掉到 `<body>`（票上的情況）。
2. 焦點在「送出」時按 Tab，跑到聊天輸入框。沒有送出過也會發生。
3. 焦點在說明欄時按 Shift+Tab，跑到視窗後面的按鈕。
4. 點視窗裡的標題或空白處，焦點掉到 `<body>`。

只修第 1 種的話，送出失敗後再按一次 Tab，票上的問題仍會重現。所以四種一起修。

**名稱**：「評價視窗」是 `MessageFeedbackModal`。PM 規格稱為 modal。

**Already exists:** `handleKeyDown` 的 Esc 處理、`handleSubmit` 的重複送出防護、開啟時把焦點放到說明欄、react-demo `/message-feedback` 的 404 與 500 情境。repo 已有「用 `aria-disabled`，不用原生 `disabled`」的寫法（`disabled-action.tsx`）。

**不在範圍**：

- 評價視窗關閉後，焦點回到原本的評價按鈕。現在會掉到 `<body>`，票上沒有要求。
- 工具授權視窗（`tool-call-consent-modal.tsx`）的焦點。
- 送出期間按 Esc、取消或點視窗外側。現在都不關閉視窗，維持不變。
- 發版與下游 bump。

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

- `R1` While a submission is in flight, the focused control in the dialog shall keep focus. → T1
- `R2` When a submission fails, focus shall still be inside the dialog, and pressing Escape shall close the dialog without a second submission. → T1
- `R3` While a submission is in flight, the dialog shall not accept changes to the comment or the checkbox, shall not send a second request, and shall not close on Escape, Cancel or a backdrop click, as before. → T1
- `R4` While a submission is in flight, the four controls shall keep the current dimmed look and shall be announced as unavailable or read-only to assistive technology. → T1
- `R5` When the user presses Tab on the last control, focus shall move to the first control of the dialog; when the user presses Shift+Tab on the first control, focus shall move to the last. → T2
- `R6` When the user clicks a part of the dialog that is not a control, focus shall stay inside the dialog, and Escape shall close it. → T2
- `R8`（2026-12-30 補）When the user presses the backdrop while a submission is in flight, focus shall stay inside the dialog, so Escape still closes it after a failure. → T2
- `R7` (Smoke check) When the developer runs `npm run build:core && npm run build:react` and opens `/message-feedback` (`npm run serve:react-demo -- -- --port 5100`), the wide and the 375px shell shall show R1–R6 with no page errors. → T3

---

## Implementation Tasks

- [x] T1 (R1–R4): `packages/react/src/components/message-feedback/message-feedback-modal.tsx`、`.module.scss` — 送出期間，按鈕與勾選框改用 `aria-disabled`，說明欄改用 `readOnly`，並在處理函式擋下操作。樣式跟著改選擇器。
- [x] T2 (R5, R6): `message-feedback-modal.tsx` — Tab 在視窗內循環；視窗本身可以接收焦點，但不列入 Tab 順序。
- [x] T3 (R7): `message-feedback.spec.tsx` 補測試，先確認測試在舊程式上會失敗。既有的「disables Submit while the request is in flight」改成檢查 `aria-disabled` 與「不會送出第二次」。跑 `npm run lint:packages` + `npm run format:check`，再跑 `npm run typecheck` + `npm run build:core && npm run build:react` + `npm run test:packages`。

---

## Coverage

Use Cases: `R1`–`R7` — all verified. See `REVIEW-109`.
Files:

- `packages/react/src/components/message-feedback/message-feedback-modal.tsx`、`message-feedback-modal.module.scss`
- `packages/react/src/components/message-feedback/message-feedback.spec.tsx`

**設計決定**：

- 送出期間不用原生 `disabled`。按鈕與勾選框改用 `aria-disabled`，說明欄改用 `readOnly`，再由處理函式擋下操作。失敗後不需要另外把焦點移回來，焦點本來就沒有離開。
- Esc 的處理仍掛在視窗上，沒有改成監聽整個頁面。改成監聽整個頁面只能修好 Esc，按 Tab 仍會跑到視窗後面。
- 每一次 Tab 都由視窗移動焦點，不只處理頭尾兩個控制項。Safari 預設按 Tab 會跳過勾選框與按鈕，只處理頭尾時，焦點會從說明欄直接離開視窗。
- 送出期間仍可以用 Tab 移動焦點，但四個控制項都不接受操作。

**Known limits**:

- 評價視窗關閉後，焦點掉到 `<body>`，沒有回到原本的評價按鈕。票上沒有要求，這次沒有改。
- 工具授權視窗（`tool-call-consent-modal.tsx`）的焦點不在這張票的範圍，這次沒有處理。

---

## Execution Log / Change Log

- 2026-12-29: BUILD task created from https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/136 (Status: `draft`).
- 2026-12-29: The user approved the plan and chose to fix all four cases. Implementation started (Status: `draft → ready → in-progress`).
- 2026-12-29: A WebKit run showed that Tab left the dialog from the comment field. The dialog now moves focus on every Tab.
- 2026-12-29: All R# verified; lint, typecheck, build and tests green (Status: `in-progress → done`).
- 2026-12-30: A code review found that pressing the backdrop during a submission still moved the focus out. Added R8 and fixed it.
