# BUILD-104 Keep the question card's submit button disabled until the run ends

## Meta

- Task ID: `BUILD-104`
- Status: `done`
- Issue: https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/152（BUG-016）
- Source spec: `references/asgard-sdk-pm/tracking/asgard-js-sdk/bugs/BUG-016-回合還沒結束就送出問卷卡-卡片顯示已回覆但答案沒有送出.md`、`references/asgard-sdk-pm/tracking/asgard-js-sdk/use-cases/UC-049-填答問卷卡並送出.md`
- Complexity: `S`

---

## Brief

問卷卡出現時，產生它的 run 可能還沒結束。使用者這時按「送出回答」，卡片先變成「已回覆」，core 再拒絕送出。答案因此遺失，畫面也沒有提示。

這張票讓 `QuestionTemplate` 在 run 結束前停用「送出回答」，並把按鈕旁的提示換成「回覆結束後就能送出。」。使用者仍然可以先選答案。run 結束後，使用者自己按下按鈕才會送出。

**名稱**：「run」就是 PM 規格的「回合」。「提示」是「送出回答」按鈕旁的那句文字。

**Already exists:** `QuestionTemplate`、`useAsgardContext` 的 `isConnecting`／`isStopping`／`isRunning`／`pendingConsent`、`QuickReplies` 的停用條件、`/question-template` demo。

**不在範圍**：core 拒絕送出的規則、發版與下游 bump。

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

- `R1` While a run is in progress, a stop is pending, or the transcript is loading, the system shall keep the submit button disabled, shall not call `sendMessage`, and shall not mark the card as answered. → T2
- `R2` While a run is in progress, including a pending stop and a run rejoined after a page reload, the system shall replace the hint with 「回覆結束後就能送出。」 (en-US "You can send once the reply finishes.", ja-JP 「返信が終わると送信できます。」). → T1, T2
- `R3` While the transcript is only loading, or when no question is answered and no run is in progress, the system shall keep the original hint. → T2
- `R4` While a run is in progress, the system shall let the user pick options and type free text. When the run ends, the system shall keep those answers, restore the original hint, enable the submit button, and shall not submit by itself. → T2
- `R5` When the user submits after the run ends, the system shall send the answers as a user message and collapse the card, as before. → T2
- `R6` While a tool-call consent is pending, the system shall keep the submit button disabled and shall keep the original hint. → T2
- `R7` (Smoke check) When the developer runs `npm run build:core && npm run build:react` and walks `/question-template` (`npm run serve:react-demo -- -- --port 5100`) in the full-bleed and the 375×640 shell, the system shall show R1–R5 with no build errors. → T4, T5

---

## Implementation Tasks

- [x] T1 (R2): `i18n.ts` — 加 `question.waitHint` 三種語言的文案。
- [x] T2 (R1–R6): `question-template.tsx` — 加停用條件與提示切換。用 `aria-describedby` 把提示連到停用的按鈕。更正檔頭「run 已經結束」的註解。
- [x] T3 (R1–R6): `question-template.spec.tsx` — 每條 R# 加測試。先確認新測試在舊程式上會失敗。
- [x] T4 (R7): demo 加「慢」腳本。卡片出現後約 10 秒，假資料才結束 run。
- [x] T5-1: `npm run lint:packages` + `npm run format:check` + `npm run typecheck` + `npm run build:core && npm run build:react` + `npm run test:packages`
- [x] T5 (R7): 在兩個寬度走過 R1–R5，包含按下停止的情況。

---

## Coverage

Use Cases: `R1`–`R7` — all verified. See `REVIEW-104`.
Files:

- `packages/react/src/components/templates/question-template/question-template.tsx`, `question-template.spec.tsx`
- `packages/react/src/i18n.ts`
- `apps/react-demo/src/app/routes/question-template/question-template.tsx`, `apps/react-demo/src/mock-server/sse-mock.ts`

**Known limits**: 等待使用者同意工具呼叫時，按鈕停用，但提示沒有說明原因。PM 規格沒有定這個情況的文案。

---

## Execution Log / Change Log

- 2026-12-28: BUILD task created from https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/152 (Status: `draft`).
- 2026-12-28: The user approved the plan, including `R6`. Implementation started (Status: `draft → ready → in-progress`).
- 2026-12-28: All R# verified; lint, typecheck, build and tests green (Status: `in-progress → done`).
