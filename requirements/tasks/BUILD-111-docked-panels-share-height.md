# BUILD-111 Share the docked strip so neither panel collapses to its title row

## Meta

- Task ID: `BUILD-111`
- Status: `done`
- Issue: https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/137（BUG-013）
- Source spec: `references/asgard-sdk-pm/tracking/asgard-js-sdk/bugs/BUG-013-長清單塞滿-docked-固定區後-新出現的子代理列表被壓成-0-高.md`、`references/asgard-sdk-pm/tracking/asgard-js-sdk/use-cases/UC-020-subagent-面板呈現與工具清單.md`
- Complexity: `S`

---

## Brief

任務很多、固定區到達 50% 上限之後，子代理面板只剩標題列，列表高度是 0。使用者看不到有子代理正在執行，也捲不到。

原因：兩個面板是同一個 flex 欄的項目，空間不足時依各自的自然高度按比例縮小。任務清單越長，子代理面板分到的高度越少，最後低於標題列加內距。

這張票改兩件事：

1. SDK 把固定區的高度平均分給兩個面板。其中一個面板用不完的部分給另一個。
2. 有子代理在執行時，SDK 把子代理列表捲到執行中的那一列。清單依子代理出現的順序排列，執行中的通常在最後，列表較矮時會被前面已完成的擋住。

只改 `@asgard-js/react` 的樣式與 `SubagentList` 的內部行為，不改公開 API。固定區的 50% 上限不變。

2026-12-29 在 `main`（0.3.101）的 `/docked-run-chrome` 量測，固定區 252px（上限）。列數多於 demo 資料的情況，是在頁面上複製列來模擬。Chrome、Firefox、WebKit 的結果相同：

| 子代理（執行中） | 任務 | `main`：子代理列表／任務列表 | 平均分配：子代理列表／任務列表 |
| ---------------- | ---- | ---------------------------- | ------------------------------ |
| 1                | 17   | 0／122px                     | 42.5（完整）／77.5px           |
| 3                | 17   | 19.6／100px                  | 60／60px                       |
| 8                | 3    | 110／9.9px                   | 60／60px                       |
| 1                | 3    | 42.5／70.5px（沒有到上限）   | 相同                           |

執行中的一列高 42.5px，任務的一列高 23.5px。最後一欄是在頁面上暫時套用樣式量到的。列表 60px 高時，前面只要有 1 個已完成的子代理，執行中的那一列就會被切掉。

**名稱**：「固定區」是 `.chatbot_body__docked`，PM 規格稱為 docked 固定區。「子代理面板」是 `SubagentList`（介面：Subagents），「任務面板」是 `TaskList`（介面：Tasks）。「列表」是面板標題列下方可以捲動的部分。

**Already exists:** 兩個面板的列表已經可以各自捲動（`data-scrollable`）。`useResizeObserver` hook 已經存在。

**不在範圍**：

- 任務列表不會自動捲到執行中的任務。
- 固定區的 50% 上限、面板的外觀與清單的排列順序。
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

- `R1` When the docked strip reaches its 50% cap with both panels expanded, the system shall give each panel at least half of the available height, or its full content height if that is smaller. → T1
- `R2` When the strip is at the cap in the default 640px-high chatbot and one subagent is running, the system shall show that subagent's whole row, including the "Running" line, whatever the number of tasks. → T1
- `R3` When a list is taller than its share, the system shall let the user scroll that list to its last row. → T1
- `R4` When the content of both panels fits under the cap, or when only one panel is present or expanded, the system shall keep the panel sizes as before. → T1
- `R5` When the last running subagent in the list changes, when its tool line first appears, when the list is expanded, or when the list becomes shorter, the system shall scroll the subagent list so that the last running subagent in the list is visible. The system shall not scroll the thread or the host page. → T2
- `R6` While none of the R5 conditions occurs, the system shall not move a list that the user has scrolled. This includes the case where the list becomes taller because the user expands a row. → T2
- `R7` (Smoke check) When the developer runs `npm run build:core && npm run build:react` and opens `/docked-run-chrome` (`npm run serve:react-demo -- -- --port 5100`), the system shall show R1–R6 in the default and the full-width chatbot, with no page errors. → T3, T4

---

## Implementation Tasks

- [x] T1 (R1–R4): `packages/react/src/components/chatbot/chatbot-body/chatbot-body.module.scss` — `.chatbot_body__docked_content` 由 flex 欄改成 grid，每列 `minmax(0, max-content)`。同時更新這個檔案和兩個面板樣式檔裡說明縮放方式的註解。
- [x] T2 (R5, R6): `packages/react/src/components/chatbot/subagent-list/subagent-list.tsx` — 在 R5 的四種情況，只調整列表自己的 `scrollTop`。先寫會失敗的 Vitest。
- [x] T3 (R7): `apps/react-demo` 的 `/docked-run-chrome` 加一個情境：長任務清單、3 個已完成的子代理、1 個執行中的子代理。
- [x] T4 (R7): 跑 `npm run lint:packages` + `npm run format:check`，再跑 `npm run typecheck` + `npm run build:core && npm run build:react` + `npm run test:packages`。高度由瀏覽器量測，因為 Vitest 的 jsdom 不計算版面。在 Chrome、Firefox、WebKit 走過 R1–R6。

---

## Coverage

Use Cases: R1, R2, R3, R4, R5, R6, R7

Files:

- `packages/react/src/components/chatbot/chatbot-body/chatbot-body.module.scss` (modified)
- `packages/react/src/components/chatbot/subagent-list/subagent-list.tsx` (modified)
- `packages/react/src/components/chatbot/subagent-list/subagent-list.spec.tsx` (created)
- `packages/react/src/components/chatbot/subagent-list/subagent-list.module.scss` (comment only)
- `packages/react/src/components/chatbot/task-list/task-list.module.scss` (comment only)
- `apps/react-demo/src/app/routes/docked-run-chrome/docked-run-chrome.tsx`, `docked-run-chrome.module.scss` (modified)
- `apps/react-demo/src/mock-server/sse-mock.ts` (modified)

**Known limits**:

- 對話區低於約 430px 時（chatbot 總高約 570px），固定區的一半放不下完整一列執行中的子代理。更矮時兩個列表都會變得很小。使用者可以收合其中一個面板。
- 多個子代理同時執行時，SDK 只保證清單中最後一個執行中的子代理看得到。

---

## Execution Log / Change Log

- 2026-12-29: BUILD task created from https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/137 (Status: `draft`).
- 2026-12-29: Plan confirmed with the auto-scroll included. Implementation started (Status: `draft → ready → in-progress`).
- 2026-12-29: R5 and R6 reworded to match the implementation. The first draft also scrolled when the list became taller. That would move a row away from the user who had just expanded it, so the SDK now scrolls only when the list becomes shorter.
- 2026-12-29: Implementation complete. The new spec failed 4 of 5 tests before the change; the fifth guards against moving a list the user scrolled. Lint, typecheck, build and tests pass (core 460, react 890). Heights checked in Chrome, Firefox and WebKit (Status: `in-progress → done`).
