# BUILD-108 Ask before an open edit overwrites an agent write

## Meta

- Task ID: `BUILD-108`
- Status: `done`
- Issue: https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/134（BUG-010）
- Source spec: `references/asgard-sdk-pm/tracking/asgard-js-sdk/bugs/BUG-010-編輯中-agent-改了同一個檔時沒有衝突提示-自動存檔把-agent-的版本蓋掉.md`、`references/asgard-sdk-pm/tracking/asgard-js-sdk/use-cases/UC-037-live-sandbox-dropdown-檔案樹-fs-操作.md` Main Flow 4
- Complexity: `M`

---

## Brief

使用者在檢視器編輯檔案、還有未存變更時，如果 agent 改了同一個檔，SDK 不顯示任何提示。約 400 毫秒後，自動存檔會把 agent 的版本蓋掉。2026-12-29 在 `main`（0.3.101）的 `/file-explorer` 重現：agent 寫入後 579 毫秒，自動存檔送出 `PUT fs/file`。

這張票讓檢視器在這種情況顯示衝突提示列，並暫停自動存檔，直到使用者選擇「重載 agent 的版本」或「保留我的」。只改 `@asgard-js/react`，不改公開 API。

`watchFile` 只通知「檔案變了」，不說是誰改的。檢視器自己存檔也會收到一次通知。所以 SDK 收到通知時必須重讀檔案，跟自己最後載入或存入的內容比對。內容相同就不是衝突。

「有沒有未存變更」的判斷現在有三個錯誤，會讓衝突偵測失準，也會弄丟使用者的字。2026-12-29 用臨時測試確認三個都存在，一起修（`R6`–`R8`）。

**名稱**：

- 「檢視器」是開啟檔案後的畫面 `FileView`（`file-explorer/file-view.tsx`，見 `requirements/spec/file-explorer.md`〈範圍〉）。
- 「agent 的版本」是伺服器上那份不是由這個檢視器存入的內容。PM 規格 UC-037 稱為「外部改檔」。SDK 無法分辨改檔的是 agent 還是別的程式，提示文字一律寫 agent。
- 「未存變更」在 PM 規格與程式裡是 dirty，畫面上是檔名旁的「●」。

**Already exists:** `FileView` 的 watch-and-reload、400 毫秒自動存檔、手動重新載入鈕、`onDirtyChange`；`FsWatchFile`；`file-explorer-panel.module.scss` 的 `.notice` 樣式；react-demo `/file-explorer` 的「模擬 agent 寫入 notes.txt」按鈕與 mock 的 `fs/watch`。

**不在範圍**：

- `SourceSetFileExplorer` 的檢視器。它沒有 watch，無法得知檔案被改。
- F-021 AC10：編輯中收到 open-file 時是否切檔。PM 還沒定案。`R14` 只處理衝突提示這一段時間，和 PM 待選的三個方案都相容。
- UC-037 的「`REMOVE` → 標示已刪」。
- 合併兩個版本，或顯示差異。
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

- `R1`（AC1）When the agent changes the open file while the viewer has unsaved changes, the viewer shall show a conflict notice (`role="alert"`) with two buttons: 「重載 agent 的版本」 and 「保留我的」. The notice shall show in both edit and preview mode. → T1, T2
- `R2`（AC2）While the notice is open, the viewer shall not send any save, also when the user keeps typing. The server shall keep the agent's version, and the editor shall keep the user's text. The pause shall start when the change notification arrives, before the comparison read finishes. → T1
- `R3`（AC3）When the user chooses 「重載 agent 的版本」, the viewer shall load the current server content, clear the unsaved mark and close the notice. It shall not save the user's text afterwards. → T1
- `R4`（AC4）When the user chooses 「保留我的」, the viewer shall save the editor's current text, close the notice when that save succeeds, and resume autosave. When that save fails, the notice shall stay open and say that the save failed. → T1, T2
- `R5` When the change notification is the echo of the viewer's own save, the viewer shall not show the notice, also while the user keeps typing. → T1
- `R6` When a save finishes after the user typed more text, the viewer shall keep the unsaved mark and the new text. → T1
- `R7` When the user starts typing while a reload caused by an agent write is in flight, the viewer shall not replace the typed text; it shall show the notice. → T1
- `R8` When the user presses the reload button in the header, the viewer shall cancel the pending autosave and close the notice. → T1
- `R9` When the comparison read fails while there are unsaved changes, the viewer shall show the notice, because it cannot prove that the server content is its own. → T1
- `R10` When there are no unsaved changes, an agent write shall still reload the view without a notice, as before. → T1
- `R11` The notice shall have en-US, ja-JP and zh-TW text, and shall not clip its text or buttons in the wide panel or in the 343px panel. → T2, T3
- `R13`（2026-12-30 補）When the user leaves the viewer within the autosave delay, the viewer shall save the pending text at once. It shall not save while the notice is open. → T1
- `R14`（2026-12-30 補）When a request with `reveal: false` (an arriving card) comes while unsaved text waits for the comparison or for the user's choice, the explorer shall keep the open file and its text, and shall not follow the request afterwards. → T1
- `R12` (Smoke check) When the developer runs `npm run build:core && npm run build:react` and opens `/file-explorer` (`npm run serve:react-demo -- -- --port 5100`), the wide and the narrow panel shall show R1–R5 with no page errors. → T3, T4

---

## Implementation Tasks

- [x] T1 (R1–R10): `packages/react/src/components/file-explorer/use-file-draft.ts`（新的 hook，從 `file-view.tsx` 移出載入、自動存檔與重載）— 收到變更通知時先暫停自動存檔，重讀後跟最後載入或存入的內容比對，再決定重載、恢復存檔或顯示提示。修正未存變更的判斷。
- [x] T2 (R1, R11): `file-view.tsx` 加提示列，沿用 `file-explorer-panel.module.scss` 的 `.notice` 樣式；`packages/react/src/i18n.ts` 加三語文字。
- [x] T3 (R11, R12): react-demo `/file-explorer` — 加上接 mock `fs/watch` 的寬窄並排面板，並更新 watch-and-reload 的說明文字。
- [x] T4: 新增 `file-view-conflict.spec.tsx`，先確認測試在舊程式上會失敗。刪除 `packages/core/out-tsc/` 後跑 `npm run lint:packages` + `npm run format:check`，再跑 `npm run typecheck` + `npm run build:core && npm run build:react` + `npm run test:packages`。

---

## Coverage

Use Cases: `R1`–`R12` — all verified. See `REVIEW-108`.
Files:

- `packages/react/src/components/file-explorer/use-file-draft.ts`（新增）
- `packages/react/src/components/file-explorer/file-view.tsx`、`file-view.module.scss`
- `packages/react/src/components/file-explorer/file-view-conflict.spec.tsx`（新增）
- `packages/react/src/i18n.ts`
- `apps/react-demo/src/app/routes/file-explorer/file-explorer.tsx`

**設計決定**：

- 收到變更通知時，SDK 先等自己還沒完成的存檔請求結束，再重讀比對。否則後端寫到一半的內容會被當成別人改的。
- 重讀失敗時也顯示提示。SDK 無法證明伺服器上的內容是自己存的，所以不可以繼續自動存檔。
- 提示列消失後，如果焦點掉到頁面上，SDK 把焦點移回檢視器。存檔失敗時，焦點留在按鈕上。
- 已經切到別的檔時，不為前一個檔顯示提示。如果前一個檔這時被 agent 改了，保留 agent 的版本。

**Known limits**:

- 後端的 `PUT fs/file` 沒有「內容沒變才寫入」的條件。如果 agent 寫入後、變更通知到達前，自動存檔剛好送出，agent 的版本仍會被蓋掉。只改 SDK 無法完全消除這段時間差。
- 衝突提示還開著時，如果使用者自己返回檔案樹、關閉面板或切到別的檔，未存的文字會消失，伺服器保留 agent 的版本。PM 規格沒有定義這種情況。

---

## Execution Log / Change Log

- 2026-12-29: BUILD task created from https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/134 (Status: `draft`).
- 2026-12-29: The user approved the plan and chose to keep leaving during a conflict as a known limit. Implementation started (Status: `draft → ready → in-progress`).
- 2026-12-29: All R# verified; lint, typecheck, build and tests green (Status: `in-progress → done`).
- 2026-12-30: A code review found two more ways to lose unsaved text. Added R13 and R14 and fixed them. `FileExplorerController` got `setConflictOpen`, which `FileView` calls.
