# BUILD-107 Handle deleted tasks and stopped subagents

## Meta

- Task ID: `BUILD-107`
- Status: `done`
- Issue: https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/161（BUG-018）
- Source spec: `references/asgard-sdk-pm/docs/spec/asgard-js-sdk/task-and-subagent-status.md` §2、§3、`references/asgard-sdk-pm/tracking/asgard-js-sdk/bugs/BUG-018-被刪掉的任務仍列在任務清單-被停止的子代理畫成已完成.md`
- Complexity: `S`

---

## Brief

後端會送兩個 SDK 不認得的狀態：任務的 `deleted`，以及子代理的 `stopped`。SDK 把被刪的任務畫成待辦，也算進總數；把被停止的子代理畫成打勾。

這張票在 core 的兩個 reducer 處理這兩個值。被刪的任務從清單移除，`stopped` 轉成 `cancelled`。畫面元件不用改，消費端用 `deriveTasks`、`deriveSubagents`、`tasks$`、`subagents$` 自己畫的清單也會得到相同結果。

**名稱**：「消費端」是使用 SDK 的應用程式。

**Already exists:** `reduceTaskEvents`、`reduceSubagents`、`TaskList` 的空清單與「全部完成」樣式、`SubagentList` 的 `cancelled` 樣式與三語翻譯、react-demo 的 `/task-list` 與 `/subagent-list`。

**不在範圍**：其他未知任務狀態的無障礙文字、被停止的子代理底下還沒結束的工具（PM 規格 §5 都還沒定）、跨回合累積的做法、發版與下游 bump。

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

- `R1` When a `TaskUpdate` sets a task to `deleted`, `reduceTaskEvents` shall remove that task and keep the order of the others. → T1
- `R2` When the remaining tasks are all completed, the task list shall count only them (for example `2/2`) and show the "all done" style. When no task remains, the task list shall not render. → T1
- `R3` When a `TaskUpdate` sets any other unknown status (for example `cancelled`), the system shall keep the task, its status and the neutral style, as before. → T1
- `R4` When a `subagent.complete` carries `stopped`, `reduceSubagents` shall return the same result as for `cancelled`. The results for `completed`, `failed` and `cancelled` shall not change. → T2
- `R5` The subagent list shall show a stopped subagent with the slashed circle and the accessible name 已取消, Cancelled or キャンセル, and shall count it as finished. → T2
- `R6` When a stopped subagent starts to work again, the system shall show it as running, as for the other terminal states (← spec/CONVO-13). → T2
- `R7` (Smoke check) When the developer runs `npm run build:core && npm run build:react` and opens `/task-list` and `/subagent-list` (`npm run serve:react-demo -- -- --port 5100`), the new scenarios shall show R1–R3 and R5 with no page errors. → T3, T4

---

## Implementation Tasks

- [x] T1 (R1–R3): `packages/core/src/lib/task-reducer.ts` — 收到 `deleted` 就移除那一項。
- [x] T2 (R4–R6): `packages/core/src/lib/subagent-reducer.ts` — 把 `stopped` 轉成 `cancelled`。`subagent.complete` 的狀態型別加上 `stopped`；`Subagent.status` 的四種值不變。
- [x] T3 (R7): react-demo — `/task-list` 加上「第 3 項被刪」「全部被刪」「第 3 項是沒見過的狀態」；`/subagent-list` 加上「被停止」。
- [x] T4: 補測試，先確認測試在舊程式上會失敗。跑 `npm run lint:packages` + `npm run format:check` + `npm run typecheck` + `npm run build:core && npm run build:react` + `npm run test:packages`。

---

## Coverage

Use Cases: `R1`–`R7` — all verified. See `REVIEW-107`.
Files:

- `packages/core/src/lib/task-reducer.ts`, `task-reducer.spec.ts`
- `packages/core/src/lib/subagent-reducer.ts`, `subagent-reducer.spec.ts`, `conversation.spec.ts`
- `packages/core/src/types/task.ts`（只改註解）、`subagent.ts`、`sse-response.ts`、`channel.ts`
- `packages/react/src/components/chatbot/run-list-status.spec.tsx`（只有測試，元件沒有改）
- `apps/react-demo`：`/task-list` 與 `/subagent-list` 的新情境

**設計決定**：

- 兩個值都在 reducer 處理，所以消費端自己畫的清單也得到相同結果。
- `subagent.complete` 事件和 `ConversationSubagentMessage` 保留後端送來的 `stopped`，只有 `Subagent.status` 轉成 `cancelled`。新的型別 `SubagentCompleteStatus` 描述後端送來的值。
- 任務被刪之後又收到同一個 id 的 `TaskUpdate` 時，SDK 忽略它。PM 規格 §5 沒有定義這種情況。

**Known limits**:

- `reduceTaskEvents` 不看 `TaskUpdate` 是否失敗。失敗的刪除如果沒有附上 `statusChange`，仍會移除任務。其他狀態原本就有相同的限制。
- 其他未知任務狀態的無障礙文字仍是原始 key，例如 `task.cancelled`。PM 還沒定。

---

## Execution Log / Change Log

- 2026-12-29: BUILD task created from https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/161 (Status: `draft`).
- 2026-12-29: The user approved the plan. Implementation started (Status: `draft → ready → in-progress`).
- 2026-12-29: All R# verified; lint, typecheck, build and tests green (Status: `in-progress → done`).
