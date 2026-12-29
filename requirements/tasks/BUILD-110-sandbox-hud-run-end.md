# BUILD-110 Clear the sandbox launch HUD when the run ends before ready

## Meta

- Task ID: `BUILD-110`
- Status: `done`
- Issue: https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/135（BUG-011）
- Source spec: `references/asgard-sdk-pm/tracking/asgard-js-sdk/bugs/BUG-011-run-在-sandbox-ready-之前結束時-sandbox-啟動中-hud-一直不消失.md`、`references/asgard-sdk-pm/tracking/asgard-js-sdk/use-cases/UC-029-sandbox-冷啟動-hud-顯示門檻與退場生命週期.md` ALT2
- Complexity: `S`

---

## Brief

run 在收到 `asgard.sandbox.ready` 之前就結束時，「Sandbox 啟動中」HUD 一直留在畫面上，要到下一輪才消失。原因是 `Channel` 只在下一輪開始（`run.init`）或收到 `run.error` 時清掉啟動狀態，run 結束時不清。

這張票讓 `Channel` 在 run 結束時，把還停在「啟動中」的狀態改回閒置，HUD 就會跟進度線一起消失。已經收到 `ready` 時不改，「就緒」的收尾動畫照常播完。只改 `@asgard-js/core` 的內部行為，不改公開 API。

2026-12-29 在 `main`（0.3.101）的 `/sandbox-hud` 重現三種情況：

1. `run.done` 到達，但沒有 `ready`：HUD 6 秒後還在（票上的情況）。
2. 啟動途中連線中斷，沒有收到任何結束事件：HUD 8 秒後還在。
3. 第 1 種情況之後再送一則訊息：舊的 HUD 直接沿用到新一輪，沒有重新等 1 秒。

同一天在 Sindri dev 測真實後端，開新對話，在 sandbox 啟動時按「停止生成」，共 7 次：

- 4 次出現第 1 種情況：約 1 秒後收到 `run.done`，沒有 `ready`，HUD 留在畫面上。
- 3 次後端沒有停止，仍送出 `ready` 並把整輪跑完。其中 2 次記錄到後端回 204，另 1 次沒有記錄回應。

第 2 種情況在真實後端比較少見。後端的事件帶有續傳編號（SSE `id`），連線中斷後 SDK 會自動重連，run 還沒結束，HUD 留著是對的。重連被後端拒絕，或中斷前沒有收到編號時，run 才以錯誤結束。

**名稱**：「HUD」是 `SandboxLaunchHud`。「啟動狀態」是 `Channel` 的 `sandboxPhase$`，值是 `idle`（閒置）、`launching`（啟動中）、`ready`（就緒）。

**Already exists:** `Channel.settleRun()` 是所有 run 結束的共同出口，正常結束、連線錯誤與停止都經過這裡，進度線也在這裡熄滅。`useSandboxLaunch` 收到閒置就立即隱藏 HUD。

**不在範圍**：

- HUD 的外觀、1 秒門檻與「就緒」收尾動畫。
- 後端在 sandbox 啟動時收到停止，有時仍把整輪跑完。這是後端行為。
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

- `R1` When a run ends while the sandbox phase is `launching`, the system shall set the phase to `idle`, and the HUD shall disappear together with the run indicator. → T1
- `R2` When the connection fails while the sandbox phase is `launching`, the system shall do the same as R1. → T1
- `R3` When a run ends after `asgard.sandbox.ready` arrived, the system shall keep the phase `ready`, and the HUD shall finish the ready beat and the fade-out, as before. → T1
- `R4` When the next run launches a sandbox after R1 or R2, the HUD shall appear only after the 1 s threshold has passed again. → T1
- `R5` (Smoke check) When the developer runs `npm run build:core && npm run build:react` and opens `/sandbox-hud` (`npm run serve:react-demo -- -- --port 5100`), the system shall show R1–R4 with no page errors, and a warm start shall stay silent. → T2, T3

---

## Implementation Tasks

- [x] T1 (R1–R4): `packages/core/src/lib/channel.ts` — `settleRun()` 在啟動狀態是 `launching` 時改回 `idle`。`channel.spec.ts` 先補會失敗的測試（正常結束、連線錯誤、`ready` 後結束），再改既有的兩個測試：它們把「run 結束後仍是 `launching`」寫成預期結果。
- [x] T2 (R5): `apps/react-demo` 的 `/sandbox-hud` 加兩個按鈕，模擬「`ready` 前就結束」與「啟動中斷線」，讓驗收不必改寫 `fetch`。
- [x] T3 (R5): 跑 `npm run lint:packages` + `npm run format:check`，再跑 `npm run typecheck` + `npm run build:core && npm run build:react` + `npm run test:packages`。在 demo 走過 R1–R4。

---

## Coverage

Use Cases: `R1`–`R5` — all verified. See `REVIEW-110`.
Files:

- `packages/core/src/lib/channel.ts`、`channel.spec.ts`
- `apps/react-demo/src/app/routes/sandbox-hud/sandbox-hud.tsx`
- `apps/react-demo/src/mock-server/sse-mock.ts`

**設計決定**：

- 清除放在 `settleRun()`，不放在 `run.done` 的處理。連線中斷時後端不會送任何結束事件，只看事件會漏掉這種情況。
- 只清 `launching`，不清 `ready`。`run.done` 可能在「就緒」動畫播完之前到達，清掉 `ready` 會讓動畫中斷。

**Known limits**:

- 在 Sindri dev，sandbox 啟動時按「停止生成」不一定有效：7 次中有 3 次，後端仍把整輪跑完。這是後端行為，這次沒有處理，由 asgard-ai-platform/asgard-sindri-pm#368 追蹤。
- 連線中斷後 SDK 自動重連的期間，HUD 仍顯示「啟動中」。run 還沒結束，所以不清掉。

---

## Execution Log / Change Log

- 2026-12-29: BUILD task created from https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/135 (Status: `draft`).
- 2026-12-29: The user approved the plan, including the lost-connection case. Implementation started (Status: `draft → ready → in-progress`).
- 2026-12-29: More runs on Sindri dev reproduced the ticket case with the real backend. The Brief was corrected. The demo got a second button for the lost connection.
- 2026-12-29: All R# verified; lint, typecheck, build and tests green (Status: `in-progress → done`).
