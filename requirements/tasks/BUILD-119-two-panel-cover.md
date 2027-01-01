# BUILD-119 Show one side panel at a time when two do not fit

## Meta

- Task ID: `BUILD-119`
- Status: `done`
- Issue: https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/189（TASK-010）
- Source spec: `references/asgard-sdk-pm/tracking/asgard-js-sdk/tasks/TASK-010-兩個面板都開且聊天框小於-1120px-時-蓋滿聊天框-一次一個.md`、`references/asgard-sdk-pm/docs/decisions/2026-12-29-two-panel-cover.md`、`references/asgard-sdk-pm/docs/spec/asgard-js-sdk/sandbox-browser.md` §8.2
- Complexity: `M`

---

## Brief

檔案總管和瀏覽器面板同時開著時，兩個面板最多佔 800px。聊天框 800px 以下時，對話寬度是 0；640px 時瀏覽器面板的關閉鈕也點不到。這張票只改聊天框 640 ～ 1119px 的行為：

1. 兩個面板都開時，SDK 讓面板蓋滿聊天框，一次顯示一個，瀏覽器面板優先。使用者關掉一個，剩下的面板回到和對話並排。
2. 瀏覽器面板開著時，使用者自己打開檔案總管，SDK 就顯示檔案總管。
3. 已經開著一個面板時，抵達的卡片不可以打開另一個面板。SDK 照樣通知消費端。

只改 `@asgard-js/react`，不增加也不移除公開 prop。

**依賴**：這張票改的是 BUILD-112（PR #532）的程式，所以分支從 #532 的分支開。#532 必須先合併。

**名稱**：「聊天框」「對話欄」「面板」「抵達」的意思和 BUILD-112 相同。PM 規格的「宿主」在這裡寫成「消費端」。「中寬」是聊天框寬度 640 ～ 1119px，原型稱為 `medium`。「蓋滿」是面板和聊天框一樣寬、一樣高。

**設計決定**：

- 是否蓋滿看兩件事：聊天框寬度，以及兩個面板是不是都開著。版面和「抵達的卡片可不可以打開面板」用同一個判斷式，避免兩邊不一致。
- 中寬時，瀏覽器面板開著、檔案總管從關變成開，SDK 就把檔案總管放在上面。中寬時抵達的卡片不可以打開第二個面板，所以這個變化一定來自使用者。檔案卡片、資料夾卡片和標題列按鈕因此走同一條規則，不必各自處理。
- 使用者關掉任一個面板，或聊天框寬度離開中寬，SDK 就取消「檔案總管在上面」。
- 兩張卡片可能在同一次畫面更新裡抵達，例如重新整理後載入歷史訊息。SDK 判斷時必須算進同一次更新裡剛打開的面板，否則兩個面板會一起打開並蓋住對話。

**Already exists:** BUILD-112 的 `use-narrow-shell.ts`（量寬度）、`.chatbot__aside--cover`（蓋滿）、`.chatbot--covered`（停用被蓋住的部分）、卡片抵達與點擊的分流，以及示範頁 `/narrow-panels`。

**不在範圍**：

- 消費端自己擺放的面板（`fileExplorer="off"`、`sandboxBrowser="off"`）。
- 面板的寬度與上限，以及只開一個面板時的 640px 門檻。
- 使用者正在編輯檔案時，新抵達的檔案卡片會不會換掉目前開的檔案。F-021 AC10 還沒定案，行為不變。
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

- `R1` While both built-in panels are open and the shell is 640px to 1119px wide, the system shall show one panel at the full width and height of the shell, with its close button visible and clickable, and shall hide the other panel and the chat column. The system shall show the browser panel unless `R3` applies. (AC2) → T1
- `R2` When the user closes one of the two panels while the shell is 640px to 1119px wide, the system shall show the remaining panel beside the chat column, with its open file or browser connection kept. (AC3, AC4) → T1
- `R3` When the user opens the File Explorer with a file card, a folder card, or the header button while the browser panel is open and the shell is 640px to 1119px wide, the system shall show the File Explorer over the browser panel, at the file or folder that the card names. (AC4, AC5) → T1
- `R4` When the user closes either panel, or the shell width leaves 640px to 1119px, the system shall stop keeping the File Explorer on top, so that the browser panel comes first the next time both panels are open. (AC11) → T1
- `R5` When a card arrives while the shell is 640px to 1119px wide and the other built-in panel is open, the system shall not open the panel for that card, whatever the values of the two `autoReveal*` props. When both panels are open, the system shall not change which panel is on top. In both cases the system shall still call the matching `onSandboxOpen*` callback once per card. (AC6, AC7) → T2
- `R6` When a file card and a browser card arrive together while no panel is open, the shell is 640px to 1119px wide, and both `autoReveal*` props are `true`, the system shall open only one panel. → T2
- `R7` When a card arrives while no panel is open and the shell is 640px or wider, the system shall behave as before. (AC8) → T2
- `R8` While the shell is 1120px or wider and both panels are open, the system shall show the chat column, the File Explorer, and the browser panel side by side, with the chat column at least 320px wide. (AC9) → T1
- `R9` When the shell width crosses 1120px or 640px while both panels are open, the system shall change only the layout: the open file stays open and the browser does not reconnect. (AC10) → T1
- `R10` While one panel covers the shell, the system shall keep keyboard focus out of the chat column and out of the hidden panel. When the user closes the covering panel, the system shall make the remaining panel and the chat column focusable again. (AC12) → T1
- `R11` When a tool call needs consent while a panel covers the shell, the system shall show the built-in consent dialog above the panel, and the user shall be able to answer it. (AC13) → T1
- `R12` While only one panel is open, or the shell is narrower than 640px, the system shall behave as it does after BUILD-112. (AC14, AC15) → T1, T2
- `R13` (Smoke check) When the developer runs `npm run build:core && npm run build:react` and opens `/narrow-panels` in the react-demo, the page shall offer 1119px and 1120px, and the system shall show R1–R12 with no page errors. (AC1) → T3, T5

---

## Implementation Tasks

- [x] T1 (R1–R4, R8–R12): `packages/react/src/components/chatbot/` — 寬度從「窄／不窄」改成三段；`Chatbot` 用寬度和兩個面板的狀態決定蓋滿與誰在上面。只換 class，不換元素。先寫會失敗的 Vitest。
- [x] T2 (R5–R7, R12): `chatbot.tsx` — 抵達的卡片改用「打開後會不會蓋住對話」判斷，並算進同一次更新裡剛打開的面板。先寫會失敗的 Vitest。
- [x] T3 (R13): `apps/react-demo` 的 `/narrow-panels` 加 1119 和 1120，並更新說明文字。
- [x] T4: `packages/react/README.md` 和 `chatbot.tsx` 的型別註解補上：另一個面板已經開著、聊天框小於 1120px 時，抵達的卡片也不會打開面板。
- [x] T5 (R13): 跑 `npm run lint:packages` + `npm run format:check`，再跑 `npm run typecheck` + `npm run build:core && npm run build:react` + `npm run test:packages`。版面與 Tab 順序在瀏覽器驗證。瀏覽器面板不重新連線，用本機的真實 neko 容器驗證（做法見 `/neko-lab`）。

---

## Coverage

Use Cases: R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13

Files:

- `packages/react/src/components/chatbot/chatbot.tsx`, `chatbot.module.scss` (modified)
- `packages/react/src/components/chatbot/use-shell-width.ts` (renamed from `use-narrow-shell.ts`, modified)
- `packages/react/src/components/chatbot/use-panel-layout.ts` (created)
- `packages/react/src/components/chatbot/narrow-shell-panels.spec.tsx` (modified)
- `packages/react/README.md` (modified)
- `apps/react-demo/src/app/routes/narrow-panels/narrow-panels.tsx` (modified)

**Known limits**:

- 檔案卡片和瀏覽器卡片在同一次更新裡抵達時，SDK 打開檔案總管，不看哪一張卡片先出現。PM 規格沒有規定順序。

---

## Execution Log / Change Log

- 2027-01-01: BUILD task created from https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/189 (Status: `draft`).
- 2027-01-01: Plan confirmed, stacked on the branch of PR #532 before it merges. Implementation started (Status: `draft → ready → in-progress`).
- 2027-01-01: Implementation complete. 15 of the 17 new test cases failed before the change. Lint, typecheck, build and tests pass (core 460, react 919). AC1–AC15 checked in Chrome, Firefox and WebKit, with a real neko container for the browser stream (Status: `in-progress → done`).
