# BUILD-112 Cover the chat with the side panels when the shell is narrow

## Meta

- Task ID: `BUILD-112`
- Status: `done`
- Issue: https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/177（TASK-008）
- Source spec: `references/asgard-sdk-pm/tracking/asgard-js-sdk/tasks/TASK-008-窄畫面時檔案總管與瀏覽器面板蓋滿聊天框.md`、`references/asgard-sdk-pm/docs/decisions/2026-12-28-narrow-panel-cover.md`、`references/asgard-sdk-pm/docs/spec/asgard-js-sdk/sandbox-browser.md` §8.2
- Complexity: `M`

---

## Brief

聊天框很窄時，內建的檔案總管和瀏覽器面板會把對話擠到不能用。這張票改兩件事：

1. 聊天框小於 640px 時，SDK 讓面板蓋滿整個聊天框。640px 以上維持並排。
2. SDK 分開處理「卡片抵達」和「使用者點卡片」。使用者點卡片時，SDK 一律打開面板。卡片抵達時，SDK 在窄畫面一律不打開面板；在寬畫面照消費端的設定，跟現在一樣。

只改 `@asgard-js/react`，不增加也不移除公開 prop。`autoRevealOnOpenFileCard` 和 `autoRevealOnOpenBrowserCard` 改成只管卡片抵達。

2026-12-29 在 `main`（0.3.101）的 `/sandbox-cards` 用 Chrome 重現：

- 消費端設 `autoRevealOnOpenFileCard={false}` 時，使用者點檔案卡片和資料夾卡片，面板都不打開。
- 聊天框 375px 時打開檔案總管，面板 225px，對話剩 150px。

瀏覽器卡片走同一種寫法，從程式碼看有同樣的問題。demo 還沒有內建瀏覽器面板的頁面，所以沒有實測。

**名稱**：「聊天框」是 `ChatbotContainer` 裡的 `.chatbot_container` 元素，PM 規格稱為聊天框容器。「對話欄」是 `.chatbot__chat_column`，包含 header、訊息和輸入框。「面板」是內建的檔案總管（`fileExplorer="builtin"`）和內建的瀏覽器面板（`sandboxBrowser="builtin"`）。「窄畫面」是聊天框寬度小於 640px，跟瀏覽器視窗寬度無關。「抵達」是 agent 的卡片出現在對話裡，使用者沒有點它。

**設計決定**：

- SDK 用 `ResizeObserver` 量聊天框，不用 CSS container query。`container-type: inline-size` 會讓聊天框不再由內容撐開寬度，放在 flex 列裡的消費端可能縮成 0。
- 面板蓋住對話欄時，SDK 用 `visibility: hidden` 停用對話欄，不用原型的 `inert`。工具同意視窗畫在對話欄裡，`inert` 會讓使用者看得到視窗卻按不動，agent 就一直等。`visibility` 可以讓這個視窗單獨保持可用。React 18 和 19 對 `inert` 的寫法也不同，而 SDK 兩版都支援。
- 卡片抵達時，SDK 當場量聊天框寬度，不讀上一次畫面更新留下的值。這樣對話剛載入、寬度還沒有寫進 state 時，也不會誤開面板。

**Already exists:** 兩個 controller 的 `requestFile`／`requestFolder`／`requestBrowser` 已經有 `reveal` 選項。`FileExplorerArrivalBridge` 和 `SandboxBrowserArrivalBridge` 已經負責偵測抵達。

**不在範圍**：

- 消費端自己擺放的面板（`fileExplorer="off"`、`sandboxBrowser="off"`）。
- 面板已經開著時，新抵達的檔案卡片會不會換掉目前開的檔案。F-021 AC10 還沒定案，行為不變。
- 聊天框 640px 到約 800px、兩個面板都開著時，兩個面板加起來比聊天框寬。對話欄會剩 0px，瀏覽器面板的右側會被切掉。這是現有行為，PM 規格要求 640px 以上不變。2026-12-29 實測：640px 時對話欄 0px、瀏覽器面板超出聊天框 128px，關閉鈕點不到；800px 時對話欄 0px；900px 時對話欄 100px。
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

- `R1` While the shell is narrower than 640px and a built-in panel is open, the system shall show that panel at the full width and height of the shell, with its close button visible and clickable. When the user closes it, the system shall show the whole chat column again. (AC1, AC3) → T1
- `R2` When the shell width crosses 640px while a panel is open, the system shall switch between covering (639px and below) and side by side (640px and above) without remounting the panel: the open file stays open and the browser does not reconnect. (AC2) → T1
- `R3` When a file, folder, or browser card arrives while the shell is narrower than 640px, the system shall not open a closed panel, whatever the values of `autoRevealOnOpenFileCard` and `autoRevealOnOpenBrowserCard`. The system shall still call `onSandboxOpenFile`, `onSandboxOpenFolder`, or `onSandboxOpenBrowser`, and shall still record the target, so that the panel shows it when the user opens the panel later. (AC4) → T2
- `R4` When the user clicks a file, folder, or browser card, the system shall open the matching built-in panel at the file, folder, or sandbox that the card names, at any shell width and whatever the values of the two `autoReveal*` props. (AC5) → T2
- `R5` While a panel covers the chat column, the system shall keep keyboard focus out of the chat column. When no panel covers it, the system shall make the chat column focusable again. (AC6) → T1
- `R6` When a tool call needs consent while a panel covers the chat column, the system shall show the built-in consent dialog above the panel, and the user shall be able to answer it with the mouse and the keyboard. → T1
- `R7` When a card arrives while the shell is 640px or wider, the system shall behave as before: file and folder cards open the File Explorer unless `autoRevealOnOpenFileCard` is `false` or the open file has unsaved edits; browser cards open the browser panel only when `autoRevealOnOpenBrowserCard` is `true`. (AC7) → T2
- `R8` While both panels are open and the shell is narrower than 640px, the system shall show only the browser panel and keep focus out of the File Explorer. When the user closes the browser panel, the system shall show the File Explorer. When the user closes that too, the system shall show the chat column. (AC8) → T1
- `R9` While the shell is full screen on a device with safe-area insets, the system shall keep the content of a covering panel inside those insets. → T1
- `R10` (Smoke check) When the developer runs `npm run build:core && npm run build:react` and opens the new demo route (`npm run serve:react-demo -- -- --port 5100`), the system shall show R1–R9 with no page errors. → T3, T5

---

## Implementation Tasks

- [x] T1 (R1, R2, R5, R6, R8, R9): `packages/react/src/components/chatbot/` — `ChatbotContainer`（含全螢幕版）把聊天框元素交給 `Chatbot`；`Chatbot` 量寬度，在窄畫面只換面板和對話欄的 class，不換元素。工具同意視窗在對話欄停用時保持可用。先寫會失敗的 Vitest。
- [x] T2 (R3, R4, R7): `chatbot.tsx` — 把三個共用的 handler 拆成「抵達」和「點擊」兩條路。先寫會失敗的 Vitest。
- [x] T3 (R10): `apps/react-demo` 加一個示範頁：聊天框寬度可以調整、兩個面板都是內建、可以模擬三種卡片抵達。`/sandbox-cards` 裡說明設定用途的註解跟著更新。
- [x] T4: `packages/react/README.md` 和 `chatbot.tsx` 的型別註解寫明：兩個 `autoReveal*` 只管卡片抵達，而且窄畫面一律不自動打開。
- [x] T5 (R10): 跑 `npm run lint:packages` + `npm run format:check`，再跑 `npm run typecheck` + `npm run build:core && npm run build:react` + `npm run test:packages`。版面、Tab 順序與連線在瀏覽器驗證，因為 Vitest 的 jsdom 不計算版面。瀏覽器面板的連線不中斷，用本機的真實 neko 容器驗證。

---

## Coverage

Use Cases: R1, R2, R3, R4, R5, R6, R7, R8, R9, R10

Files:

- `packages/react/src/components/chatbot/chatbot.tsx`, `chatbot.module.scss` (modified)
- `packages/react/src/components/chatbot/use-narrow-shell.ts` (created)
- `packages/react/src/components/chatbot/narrow-shell-panels.spec.tsx` (created)
- `packages/react/src/components/chatbot/chatbot-container/chatbot-container.tsx`, `chatbot-full-screen-container.tsx` (modified)
- `packages/react/src/components/tool-call-consent/tool-call-consent-modal.module.scss` (modified)
- `packages/react/README.md` (modified)
- `apps/react-demo/src/app/routes/narrow-panels/` (created)
- `apps/react-demo/src/app/routes/sandbox-cards/sandbox-cards.tsx` (comment only)
- `apps/react-demo/src/app/app.tsx`, `src/app/components/layout/layout.tsx`, `src/mock-server/sse-mock.ts`, `vite.config.ts` (modified)

**Known limits**:

- WebKit 在頁面載入時，偶爾發出 `ResizeObserver loop completed with undelivered notifications`。條件是聊天框的高度在樣式載入完成前改變。開發伺服器 4 次載入出現 1 次；正式打包的示範頁 10 次載入都沒有出現。版面不受影響。

---

## Execution Log / Change Log

- 2026-12-29: BUILD task created from https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/177 (Status: `draft`).
- 2026-12-29: Plan confirmed. Implementation started (Status: `draft → ready → in-progress`).
- 2026-12-29: Implementation complete. The new spec failed 14 of 17 tests before the change; the other 3 guard the unchanged behavior at 640px and wider. Lint, typecheck, build and tests pass (core 460, react 902). R1–R9 checked in Chrome, Firefox and WebKit, with a real neko container for the browser stream (Status: `in-progress → done`).
