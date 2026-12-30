# Task Index

## Config

- SPEC_DIR: `references/asgard-sdk-pm/tracking/asgard-js-sdk`
- framework_profile: `ts-library-nx-vite`
- ui_stack: `react-component-lib`

> Static reference (not a running server): `references/asgard-chat-kit-prototype` (chat kit prototype). The spec source of truth is SPEC_DIR (`features/` + `use-cases/` + `tasks/`) linked from a PM issue on `asgard-sdk-pm`. See `requirements/_index.md` → "Working from a PM issue".

## Convention

- Each unit of work is a BUILD/REVIEW pair: `BUILD-NNN-<slug>.md` from `_build_template.md`, `REVIEW-NNN-<slug>.md` from `_review_template.md`. Acceptance criteria use EARS `R#` and map to implementation tasks. `_template.md` is the older single-file format; do not create new tasks from it.
- When a pair is accepted (conditions in `../spec/README.md`), it is folded into `requirements/spec/` and removed from this queue. Its number moves to `requirements/spec/converged-tasks.md` and is never reused.
- Full rules: `docs/spec-driven-development.md`.

## Status Legend

- `draft` — 撰寫中，尚未定案。
- `ready` — 規格完成、通過 readiness gate，可被指派實作（需使用者明確指示才開工）。
- `in-progress` — 實作進行中。
- `done` — 驗收條件達成、驗證完成。

> 一律使用 `in-progress`（連字號），**禁止**使用 `in_progress`（底線）。Task spec 的 `Meta` status 與本表必須同步更新。

## Covered Specs

- `F-002` Last-Event-ID 斷線續傳 (UC-003 透明續傳, UC-004 無 cursor 不重送) → BUILD-002 / REVIEW-002 (done, **merged** via PR #292). R4/R5 deferred (dev backend).
- `F-001` thinking message 顯示 (UC-001 串流、UC-002 完成) → BUILD-004 / REVIEW-004 (done, **merged to main** via PR #294). roadmap ② 顯示層第一張。Depends F-011 (assembly robustness). 完成態固定「Thought for a moment」不計耗時（EXT-001 已取消）。
- `F-007` Write/Edit diff 與統一狀態呈現 (UC-011/UC-012; pinned spec §6/§3.5) → BUILD-009 / REVIEW-009 (done, **merged to main** via PR #299). roadmap ③ 第四張。React-only。Write=`+content 行數`、Edit=old↔new 行級 LCS 概算 `+/-`（右側）；狀態 completed 不加標記 / running 琥珀 spinner / error 紅 alert；不動 core（IsError 判定另案 F-009）。
- `F-008` tool-call 展開內容對齊 Initial/Result (UC-013; pinned spec §8) → BUILD-010 / REVIEW-010 (done, **merged to main** via PR #300). roadmap ③ 第五張。React-only。展開 Initial/Result JsonViewer 已存在，本張把標題 localize（加 `expand.*` catalog key、locale 串進 ToolCallGroup）；無內容不顯示 chevron；不動 core。
- `F-010` Task Check List 面板（TaskCreate/TaskUpdate 累積） (UC-015/UC-016; pinned spec @ `4b879b7`) → BUILD-012 / REVIEW-012 (done, **merged to main** via PR #302). roadmap ④ 第一張。**動 core**：SSE `ToolCallCompleteEventData` 加 `toolUseResultSidecar?`、`ConversationToolCallMessage` 加 `sidecar?`；core 新增 framework-agnostic `isTaskTool` + `reduceTaskEvents` + `Task`/`TaskStatus`（資料層 SoT，為 F-013 泛化 store 鋪路）。react：`groupMessages` 把 task 工具攔出群組、新 docked `<TaskList>`（三態、activeForm、可展開、header 計數）置於 RunningIndicator seam 之上、`task.*` i18n。
- `F-012` Subagent 清單面板（Agent tool-call + subagent._） (UC-019/UC-020; pinned spec @ `f73545c`) → BUILD-013 / REVIEW-013 (done, **merged to main** via PR #303). roadmap ④ 第二張。**動 core 較多**：新 `SUBAGENT_START/COMPLETE` 事件 + Fact；`toolUseId?`/`parentToolUseId?` 上 tool-call wire 型別 + `ConversationToolCallMessage`；新 `ConversationSubagentMessage` 變體 + `onSubagentStart/Complete`；core 新增 framework-agnostic `isAgentTool`/`isSubagentChildTool`/`reduceSubagents` + `Subagent`/`SubagentStatus`/`SubagentEvent`。**關鍵**：subagent 狀態只由 `subagent.complete` 驅動，非 Agent 的 tool_call.complete（async_launched 早退）。react：`groupMessages` 再排除 Agent + child 工具、新 docked `<SubagentList>`（疊在 TaskList 之上、自動收合、current-tool/tool-count、展開 child 工具）、`subagent._`i18n。**順修 i18n bug**：footer 移進`AsgardTemplateContextProvider`（一併修好 F-010 TaskList i18n）。
- `F-015` 進房初始化編排與 autoResetChannel metadata-gated 改版 (UC-024/UC-025/UC-026; 決議 `2026-07-13-transcript-first-class-init-lifecycle`) → BUILD-017 / REVIEW-017 (done, **merged to main** via PR #309). roadmap ⑥ 最後一張（整合票）。**動 core + react**：core 新增 `client.channelMetadata()`（`GET /channel/metadata`，404→null）+ `ChannelMetadata`/`ChannelRunState` 型別 + `Channel.restore()`（seed 標題 + `rejoinSse` 重播 + `isConnecting` 閘門；抽共用 `buildRunHandlers`）。react：`use-channel.ts` mount 改 metadata-gated 三向（restore / reset / 空狀態）+ 非 404 安全 fallback。**Breaking behavior**：`autoResetChannel` 語意「mount 無條件 reset」→「僅在房不存在時 reset」（修「進已存在的房砍歷史」資料流失；預設仍 true）。**依賴**：F-014（GET replay）+ F-016（title seed）+ F-003（isConnecting）。驗證靠 core Vitest（+8）+ `/join-init` mock-client demo（無真後端）。roadmap ①–⑥ 至此全數完成。

- `F-018` Sandbox 冷啟動指示浮層 Launch HUD (UC-029/UC-030/UC-031; UI 權威=pinned prototype @ `aa0899d`) → BUILD-019 (done) / REVIEW-019 (ready). Issue #24。**動 core + react**：core 補 `SANDBOX_LAUNCH`/`SANDBOX_READY` 事件 + `SandboxEventData {sandboxName, blueprintName}` Fact、新 `SandboxPhase` 型別 + `Channel.sandboxPhase$`（BehaviorSubject + distinctUntilChanged，mirror `channelTitle$`）+ `getSandboxPhase()`、`ChannelStates.sandboxPhase`（launch→launching / ready→ready / init·error→idle）。react：port latch hook `useSandboxLaunch`（1s 門檻靜音熱啟動、ready 收尾拍 → 慢速 fade）+ `SandboxLaunchHud`（grid 掃描、`--asg-color-*` token、`.module.scss`、reduced-motion、i18n `sandbox.*`），`position:absolute` 掛 `ChatbotContainer`（與 `RunningIndicator` 獨立、`pointer-events:none`）。prototype 為視覺權威、以本 repo SCSS-module + token + i18n 慣例落地（非逐行照抄）。

- `BUG-003` docked Task / Subagent 面板落在訊息 scroll 匡內，對話進行中閃爍／位移（違反 F-010 / F-012 的定位 AC，related UC-016 / UC-019）→ BUILD-031 / REVIEW-031 (done, **merged to main** via PR #365). Issue #32。**react-only**，不動 core、不動公開 API。把 `chatbot_body__docked` 從 `overflow-y` scroll 匡（`scrollContainerRef` → `chatbot_body__content` 尾端、`margin-top: auto`）移出，改成 `.chatbot_body_wrapper` 內、scroll 匡之後的 `flex-shrink: 0` 固定區 + 吃 `--asg-color-border` 的 `border-top`；內層帶 `contentStyles` 對齊 thread／composer。**關鍵**：舊實作同時落在 scroll flow 內**與** auto-scroll `ResizeObserver` 觀察的 `contentRef` 內，兩者疊加才造成串流中反覆位移。**第二輪覆查補的 `R9`**：`flex-shrink: 0` 無高度上限會把 thread 擠成 0px 並溢出 `.chatbot__thread_area` 的 `overflow: hidden`（面板底部捲不到，相對 `main` 屬回歸），故加 `max-height: 50%` + `overflow-y: auto` + `data-scrollable="true"`（否則 `ChatbotContainer` 的 wheel handler 會 `preventDefault`）。新增 demo route `/docked-run-chrome`（三情境：一般 run／長清單／無 run chrome）。**未發版**。

- `BUG-004` `Channel.nudge()` 未帶 payload，NUDGE turn 的 `prevPayload` 為空（違反 F-021 AC4 / UC-038 Main Flow 2-4）→ BUILD-032 / REVIEW-032 (done, **merged to main** via PR #367；說明更正見 PR #368). Issue #39。**動 core + react**，additive、不破公開 API。nudge 是唯一沒過 `resolvePayload()`（core）與 `onBeforeSendMessage`（react）的 outbound，使用端根本無從讓 payload 跟著 NUDGE 出去；而後端 `prevPayload` 每 turn 從 incoming payload 重建、不沿用上一輪，SandboxBlueprint 的 `Agents`/`SourceSetMounts`/`WorkingDirectory`/`completionModel` 全讀它且都有 falsy fallback ⇒ 空 payload 會**靜默**喚出一台空 sandbox。core `nudge(options?, payload?)` 補 `resolvePayload(payload)`；react `useChannel().nudge` 開放 payload、provider 新增 `wrappedNudge` 並把「以 `text: ''` 過 callback、只取回傳 payload」抽成共用的 `resolveOutboundPayload`（consent 回覆同用，§6）。**與 spec 的刻意偏離**：BUG-004 寫 `nudge(payload?, options?)`，實作改成 payload 加在**尾端**（比照 `replyToolCallConsents`），否則既有 `nudge({ onSseMessage })` 呼叫端會把 options 當 payload、反而違反同一份 spec 的「不破 public API」。新增 demo route `/nudge-payload`（真實 bot provider，可在 DevTools 直接讀 request body）。**已發版 `0.3.29`**。**兩則跨 repo 追蹤皆已收斂**：(a) Sindri 的 `onBeforeSendMessage` 對無內容 outbound 會原樣早退（守衛本身為保護 consent／reset，須保留），改在呼叫端帶 payload 繞開 —— `asgard-ai-agent-hub-web#64` 已合併；(b) **BUG-005**（asgard-sdk-pm#40）的後端修復 `asgard-core#156` 已合併，dev 上已重現不出來。**重要更正**：本票 (b) 段的「靜默喚出空 sandbox」影響評估**不適用 Sindri** —— 它走 hub-api（`asgard-agent-hub-api`），`agent_hub.*` 由服務端注入（`channel_v2.go:320-341`，且該路徑無 NUDGE 分支），前端**不得**自行寫入該 key；前端唯一可提議的是頂層 `completion_model_name`。已於 asgard-sdk-pm#39 留言請 PM 於票面補範圍註記。

- `BUG`（內部票，無 PM issue）`Channel.nudge()` 缺少 `ChannelBusyError` 守衛 —— run 進行中 nudge 會覆寫 `currentRun`（不 unsubscribe，訂閱洩漏）並把 `runStatus.kind` 蓋成 `nudge`，使用者自己的 run 因 `canStop` 要求 `kind === 'user'` 而**永久失去停止能力**（違反 F-023 AC2/AC8），且兩個 run 同時寫同一份 transcript → BUILD-033 / REVIEW-033 (done, **merged to main** via PR #369)。源自 REVIEW-032 發版前覆查的 Findings，**非近期改動造成，`0.3.29` 之前即存在**。**動 core + react**：core 的 `nudge` 補上與 `sendMessage` 同型的 busy 守衛（F-023 AC6 / UC-045 「一個 channel 同時只能有一個 run」）；react `FileExplorerPanel` 新增 optional prop `nudgeDisabled` + `handleNudge` 加 `catch`（否則被拒的 nudge 會從 click handler 變成 unhandled rejection），內建接線傳 `nudgeDisabled={isRunning}`。TDD：4 個新案例先 3 red 1 green，修後 4/4 green，core Vitest 159/159（+4）。觸發窗口為「送出訊息到 sandbox 起來之間、File Explorer 正處於空狀態」。**已發版 `0.3.30`**；Sindri 端的 `nudgeDisabled` 接線見 `asgard-ai-agent-hub-web#65`（自行擺放面板的消費端需自接，core 守衛則無條件生效）。

- `F-034` sandbox open-folder 卡片與檔案總管目錄 reveal (UC-060, UC-061) → BUILD-080 / REVIEW-080 (done，本地驗收通過，PR [#474](https://github.com/asgard-ai-platform/asgard-js-sdk/pull/474) 待轉 ready)。Issue [`asgard-sdk-pm#102`](https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/102)，UI 權威為 prototype @ `38cf0f5`。**動 core + react + demo**。詳見〈▶ Next Task〉。
- `F-035` sandbox 瀏覽器面板 — SDK 內渲染 WebRTC 與接管 (UC-034 fallback 保留, UC-036) → BUILD-081 / REVIEW-081（core 協定層）+ BUILD-082 / REVIEW-082（react 面板）(draft)。Issue [`asgard-sdk-pm#109`](https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/109)，規格為 `docs/spec/asgard-js-sdk/sandbox-browser.md`（§3–§7 平台中立），UI／行為權威為 prototype @ `d1d05b1`。**動 core + react + demo**。詳見〈▶ Next Task〉。
- asgard-sdk-pm#116 SourceSetFileExplorer 唯讀補兩個選項（Sindri F-052／Mimir F-010 共用）：`hideEntry` 隱藏指定項目（`.` 開頭目錄）、右鍵導覽項目（開啟／展開／收合）→ BUILD-087 / REVIEW-087 (done)。Issue [`asgard-sdk-pm#116`](https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/116)，仍為 `To Do`、PM 未回兩題，經使用者 2026-10-01 決定先照提案與原型開工。**react only、additive**。
- `F-038` sandbox 下載卡（download-file）與 channel 層共用喚醒 (UC-062, UC-063, UC-064) → BUILD-088 / REVIEW-088（core 共用喚醒 store + File Explorer 改讀）+ BUILD-089 / REVIEW-089（下載卡）(done)。Issue [`asgard-sdk-pm#118`](https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/118)，規格為 `docs/spec/asgard-js-sdk/sandbox-download.md`（§3–§7 平台中立），原型 @ `bb14a65`。**動 core + react + demo**。計畫階段決定：任何被接受的 `nudge()` 都驅動喚醒 store、`wakeSandbox` 的 `sandboxName` 選填、未傳 `wakePhase` 的宿主保留 local 轉圈。agent-hub-web 的 `isArtifactCardMessage` 排除 download-file 不在本 repo。
- asgard-js-sdk#485 第 1、3、4 項：`hideEntry` 交給 `useSourceSetExplorer`（被隱藏的已展開目錄不再被 list、選取變隱藏由 hook 清掉、過濾結果記住）＋ `SourceSetFileExplorer` 預覽的 frontmatter（同 BUILD-090，邏輯搬到中立模組 `components/markdown-frontmatter/` 兩邊共用）→ BUILD-092 / REVIEW-092 (done)。Issue [`asgard-js-sdk#485`](https://github.com/asgard-ai-platform/asgard-js-sdk/issues/485)；第 2 項（新建隱藏名稱是否提示）需產品決定、另議。**react only、hook 加選填參數**。
- `F-038` PM 驗收回報（[asgard-sdk-pm#118 留言](https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/118#issuecomment-6022279521)）：下載卡右側的下載圖示點了沒反應 → BUILD-093 / REVIEW-093 (done)。idle 的圖示是按鈕外的裝飾 span，卡片外框 padding 與 gap 也點不到；改成整張 idle 卡都是下載按鈕，取消／重試維持獨立按鈕。**react only、不改公開 API**。
- `F-039` 清除對話保留檔案：`clearChannel` 與 reset 鈕 `resetMode` (UC-041) → BUILD-094 / REVIEW-094 (done, §1 18/18、§3 R1–R12 全 Pass、0 BLOCKERs；2026-10-12 授權完成 cycle，PR [#491](https://github.com/asgard-ai-platform/asgard-js-sdk/pull/491) 已轉 ready)。Issue [`asgard-sdk-pm#121`](https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/121)，規格為 `docs/spec/asgard-js-sdk/channel-clear.md`，UI 參考 prototype @ `86db8d5`。後端 `POST {base}/channel/clear` 清對話、保留 Channel Home 檔案；`<Chatbot resetMode>` 預設 `'delete'` 向下相容。**動 core + react + demo，公開 API 只增不改**。
- `F-040` 預覽模式下動作卡照樣顯示、呈現 disabled + tooltip → BUILD-095 / REVIEW-095 (done, §1 18/18、§3 R1–R11 全 Pass、0 BLOCKERs；2026-11-02 授權完成 cycle，PR [#493](https://github.com/asgard-ai-platform/asgard-js-sdk/pull/493) 已轉 ready)。Issue [`asgard-sdk-pm#124`](https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/124)，規格為 `docs/spec/asgard-js-sdk/preview-mode-cards.md`，決議見 `docs/decisions/2026-10-31-preview-mode-disabled-cards.md`，UI 參考 prototype @ `6541a3f`。五種靠連線的卡（sandbox open-browser／open-file／open-folder／download-file、`channel-home://`）在 `botProviderEndpoint: 'skip'` 時照樣顯示但 disabled + tooltip；`<Chatbot disabledActionTooltip>` 整句覆寫。**react + demo，公開 API 只增不改**。
- asgard-sdk-pm#98 `SourceSetFileExplorer` 工具列右端插槽 `toolbarRight`、開檔檢視時整條工具列不顯示（Odin UC-032，決議 `2026-08-28-drive-list-and-files-redesign`）→ BUILD-097 / REVIEW-097 (done, §1 18/18、§3 R1–R6 全 Pass、0 BLOCKERs；2026-11-03 授權完成 cycle，PR [#495](https://github.com/asgard-ai-platform/asgard-js-sdk/pull/495) 已轉 ready)。Issue [`asgard-sdk-pm#98`](https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/98)，issue body 與 2026-10-06 回覆即規格，形狀權威為 chat-kit prototype `SourceSetFileExplorer.tsx`（chat-kit#21）。**react only、additive**；開檔隱藏工具列為預設行為、不加開關。

## ▶ Next Task

None — awaiting task selection.

還沒收斂的任務卡在哪：

- **BUILD 本身還沒結案**：`BUILD-028`（in-progress）、`BUILD-040`（draft，未動工）、`BUILD-071`（in-progress）。
- **衍生自還沒驗收的票，跟著來源票一起收**：`BUILD-025`（← REVIEW-024）、`BUILD-029-attachment-chip-browser-icon`（← BUILD-022）、`BUILD-033`（← REVIEW-032／F-023）、`BUILD-058`（← UC-043／F-022）、`BUILD-072`（← F-032）、`BUILD-076`（← BUILD-075）、`BUILD-092`（← BUILD-087）。
- **其餘**：引用的 PM issue 還沒到 Done（多數在 sdk-pm 看板 In review）。

已驗收的工作在 [`../spec/`](../spec/_index.md)，編號在 [`../spec/converged-tasks.md`](../spec/converged-tasks.md)。這一節原本是逐張的出貨紀錄，收斂前的版本見 [`_index.md` @ `5974b91`](https://github.com/asgard-ai-platform/asgard-js-sdk/blob/5974b919afbfb1b691b7571362ddbf468fcc7bc8/requirements/tasks/_index.md)。

**下一張候選**：`F-027`（共用 UI 葉節點抽離）—— 規格檔已存在、`status: backlog` / `priority: low`。F-025 為了「既有模組零變更」而在 `source-set-explorer/` 複製了 `icons` / `code-editor` / `dialog` / `file-view` 四份（約 970 行含 scss），F-027 就是把它們收回共用位置。

**Theme audit（asgard-sdk-pm#31）**：第一階段 `BUILD-039`（待驗收）與 `BUILD-040`（draft）。**第二階段**（SCSS 硬編色 token 化）尚未開票。**第三階段被外部前置卡死**：PM 定調要依賴的 `@asgard/design-tokens` 尚未發上 npm，在它上架前連 spec 都不該起草。

**Backlog（尚未開票）**：(1) 重啟 `ci.yml`（目前仍 `if: false`，型別閘門只在本機 `pre-push` 生效）；(2) **F-020 sandbox 動作卡視覺**（port prototype 的 `SandboxBrowserHandoffCard` / `SandboxOpenFileCard`）；(3) BUG-003 衍生 —— `TaskList` 在任務全部完成後不會自動收合（`SubagentList` 會），已於 asgard-sdk-pm#32 留言告知 PM，待其決定是否開票。

## Task Queue

| Task ID      | Title                                                       | Priority | Status | Spec                                                                                                     |
| ------------ | ----------------------------------------------------------- | -------- | ------ | -------------------------------------------------------------------------------------------------------- |
| `BUILD-002`  | Last-Event-ID Resume                                        | High     | done   | [BUILD-002-last-event-id-resume.md](./BUILD-002-last-event-id-resume.md)                                 |
| `REVIEW-002` | Review: Last-Event-ID Resume                                | —        | done   | [REVIEW-002-last-event-id-resume.md](./REVIEW-002-last-event-id-resume.md)                               |
| `BUILD-004`  | Thinking Message Display                                    | High     | done   | [BUILD-004-thinking-message-display.md](./BUILD-004-thinking-message-display.md)                         |
| `REVIEW-004` | Review: Thinking Message Display                            | —        | done   | [REVIEW-004-thinking-message-display.md](./REVIEW-004-thinking-message-display.md)                       |
| `BUILD-009`  | Write/Edit Diff + Unified Status                            | High     | done   | [BUILD-009-write-edit-diff-status.md](./BUILD-009-write-edit-diff-status.md)                             |
| `REVIEW-009` | Review: Write/Edit Diff + Unified Status                    | —        | done   | [REVIEW-009-write-edit-diff-status.md](./REVIEW-009-write-edit-diff-status.md)                           |
| `BUILD-010`  | Tool-Call Expanded Content + Localized Titles               | High     | done   | [BUILD-010-tool-call-expand-localize.md](./BUILD-010-tool-call-expand-localize.md)                       |
| `REVIEW-010` | Review: Tool-Call Expanded Content                          | —        | done   | [REVIEW-010-tool-call-expand-localize.md](./REVIEW-010-tool-call-expand-localize.md)                     |
| `BUILD-012`  | Task Check List Panel                                       | High     | done   | [BUILD-012-task-check-list.md](./BUILD-012-task-check-list.md)                                           |
| `REVIEW-012` | Review: Task Check List Panel                               | —        | done   | [REVIEW-012-task-check-list.md](./REVIEW-012-task-check-list.md)                                         |
| `BUILD-013`  | Subagent List Panel                                         | High     | done   | [BUILD-013-subagent-list.md](./BUILD-013-subagent-list.md)                                               |
| `REVIEW-013` | Review: Subagent List Panel                                 | —        | done   | [REVIEW-013-subagent-list.md](./REVIEW-013-subagent-list.md)                                             |
| `BUILD-017`  | Join-Init Orchestration + metadata gate                     | High     | done   | [BUILD-017-join-init-metadata-gate.md](./BUILD-017-join-init-metadata-gate.md)                           |
| `REVIEW-017` | Review: Join-Init Orchestration                             | —        | done   | [REVIEW-017-join-init-metadata-gate.md](./REVIEW-017-join-init-metadata-gate.md)                         |
| `BUILD-019`  | Sandbox Launch HUD                                          | High     | done   | [BUILD-019-sandbox-launch-hud.md](./BUILD-019-sandbox-launch-hud.md)                                     |
| `REVIEW-019` | Review: Sandbox Launch HUD                                  | —        | done   | [REVIEW-019-sandbox-launch-hud.md](./REVIEW-019-sandbox-launch-hud.md)                                   |
| `BUILD-022`  | sandbox:// Handoff Cards                                    | High     | done   | [BUILD-022-sandbox-handoff-cards.md](./BUILD-022-sandbox-handoff-cards.md)                               |
| `REVIEW-022` | Review: sandbox:// Handoff Cards                            | —        | done   | [REVIEW-022-sandbox-handoff-cards.md](./REVIEW-022-sandbox-handoff-cards.md)                             |
| `BUILD-023`  | File Explorer Side Panel — Cycle 1                          | High     | done   | [BUILD-023-file-explorer-panel.md](./BUILD-023-file-explorer-panel.md)                                   |
| `REVIEW-023` | Review: File Explorer Side Panel — Cycle 1                  | —        | done   | [REVIEW-023-file-explorer-panel.md](./REVIEW-023-file-explorer-panel.md)                                 |
| `BUILD-024`  | File Explorer Mutations + Context Menu + Nudge              | High     | done   | [BUILD-024-file-explorer-mutations.md](./BUILD-024-file-explorer-mutations.md)                           |
| `REVIEW-024` | Review: File Explorer Mutations + Nudge                     | —        | done   | [REVIEW-024-file-explorer-mutations.md](./REVIEW-024-file-explorer-mutations.md)                         |
| `BUILD-025`  | Guard the File Explorer glyphs against drift                | Normal   | done   | [BUILD-025-file-explorer-icon-guard.md](./BUILD-025-file-explorer-icon-guard.md)                         |
| `BUILD-027`  | Unified Chat Heading Bar (ChatHeader)                       | High     | done   | [BUILD-027-unified-chat-header.md](./BUILD-027-unified-chat-header.md)                                   |
| `REVIEW-027` | Review: Unified Chat Heading Bar                            | —        | done   | [REVIEW-027-unified-chat-header.md](./REVIEW-027-unified-chat-header.md)                                 |
| `BUILD-028`  | Chat-kit Composer (SDK footer rewrite)                      | High     | draft  | [BUILD-028-chat-kit-composer.md](./BUILD-028-chat-kit-composer.md)                                       |
| `BUILD-029`  | File Explorer Cycle 3 — watch + lifecycle                   | High     | done   | [BUILD-029-file-explorer-watch-and-lifecycle.md](./BUILD-029-file-explorer-watch-and-lifecycle.md)       |
| `BUILD-030`  | Stop generation suspends the background run                 | High     | done   | [BUILD-030-stop-generation-suspend-run.md](./BUILD-030-stop-generation-suspend-run.md)                   |
| `REVIEW-030` | Review: Stop generation suspends background run             | —        | done   | [REVIEW-030-stop-generation-suspend-run.md](./REVIEW-030-stop-generation-suspend-run.md)                 |
| `BUILD-031`  | Dock run-chrome panels outside thread scroll box            | High     | done   | [BUILD-031-docked-run-chrome-out-of-scroll-box.md](./BUILD-031-docked-run-chrome-out-of-scroll-box.md)   |
| `REVIEW-031` | Review: Dock run-chrome outside thread scroll box           | —        | done   | [REVIEW-031-docked-run-chrome-out-of-scroll-box.md](./REVIEW-031-docked-run-chrome-out-of-scroll-box.md) |
| `BUILD-032`  | Carry payload on the NUDGE outbound                         | High     | done   | [BUILD-032-nudge-payload.md](./BUILD-032-nudge-payload.md)                                               |
| `REVIEW-032` | Review: Carry payload on the NUDGE outbound                 | —        | done   | [REVIEW-032-nudge-payload.md](./REVIEW-032-nudge-payload.md)                                             |
| `BUILD-033`  | Refuse a nudge while a run holds the channel                | High     | done   | [BUILD-033-nudge-busy-guard.md](./BUILD-033-nudge-busy-guard.md)                                         |
| `REVIEW-033` | Review: Refuse a nudge while a run holds channel            | —        | done   | [REVIEW-033-nudge-busy-guard.md](./REVIEW-033-nudge-busy-guard.md)                                       |
| `BUILD-039`  | Export theme type surface + wire phantom tokens             | High     | done   | [BUILD-039-theme-api-and-token-wiring.md](./BUILD-039-theme-api-and-token-wiring.md)                     |
| `REVIEW-039` | Review: Theme type surface + phantom tokens                 | —        | done   | [REVIEW-039-theme-api-and-token-wiring.md](./REVIEW-039-theme-api-and-token-wiring.md)                   |
| `BUILD-040`  | Anchor chat column rows; allow a null header                | Normal   | draft  | [BUILD-040-explicit-grid-rows.md](./BUILD-040-explicit-grid-rows.md)                                     |
| `REVIEW-040` | Review: Explicit chat column rows                           | —        | draft  | [REVIEW-040-explicit-grid-rows.md](./REVIEW-040-explicit-grid-rows.md)                                   |
| `BUILD-058`  | Hoist the header L3 escape hatch to Chatbot                 | High     | done   | [BUILD-058-hoist-header-render-slot.md](./BUILD-058-hoist-header-render-slot.md)                         |
| `REVIEW-058` | Review: hoist the header L3 escape hatch                    | —        | done   | [REVIEW-058-hoist-header-render-slot.md](./REVIEW-058-hoist-header-render-slot.md)                       |
| `BUILD-061`  | Standalone SourceSet File Explorer                          | High     | done   | [BUILD-061-standalone-source-set-explorer.md](./BUILD-061-standalone-source-set-explorer.md)             |
| `REVIEW-061` | Review: Standalone SourceSet File Explorer                  | —        | done   | [REVIEW-061-standalone-source-set-explorer.md](./REVIEW-061-standalone-source-set-explorer.md)           |
| `BUILD-064`  | Host extension points on the SourceSet File Explorer        | High     | done   | [BUILD-064-explorer-host-extension-points.md](./BUILD-064-explorer-host-extension-points.md)             |
| `REVIEW-064` | Review: host extension points on the SourceSet Explorer     | —        | done   | [REVIEW-064-explorer-host-extension-points.md](./REVIEW-064-explorer-host-extension-points.md)           |
| `BUILD-071`  | Wire `deleteChannel` and retire `RESET_CHANNEL`             | High     | done   | [BUILD-071-delete-channel-and-reset-retirement.md](./BUILD-071-delete-channel-and-reset-retirement.md)   |
| `REVIEW-071` | Review: wire `deleteChannel` and retire `RESET_CHANNEL`     | —        | done   | [REVIEW-071-delete-channel-and-reset-retirement.md](./REVIEW-071-delete-channel-and-reset-retirement.md) |
| `BUILD-072`  | Close the three reset follow-ups                            | High     | done   | [BUILD-072-reset-follow-ups.md](./BUILD-072-reset-follow-ups.md)                                         |
| `REVIEW-072` | Review: close the three reset follow-ups                    | —        | done   | [REVIEW-072-reset-follow-ups.md](./REVIEW-072-reset-follow-ups.md)                                       |
| `BUILD-075`  | Host actions under readOnly, highlight and auto-expand      | M        | done   | [BUILD-075-explorer-search-path-affordances.md](./BUILD-075-explorer-search-path-affordances.md)         |
| `REVIEW-075` | Review: readOnly host actions, highlight and auto-expand    | —        | done   | [REVIEW-075-explorer-search-path-affordances.md](./REVIEW-075-explorer-search-path-affordances.md)       |
| `BUILD-076`  | Announce the highlight levels, not only paint them          | S        | done   | [BUILD-076-highlight-accessible-name.md](./BUILD-076-highlight-accessible-name.md)                       |
| `REVIEW-076` | Review: announce the highlight levels                       | —        | done   | [REVIEW-076-highlight-accessible-name.md](./REVIEW-076-highlight-accessible-name.md)                     |
| `BUILD-078`  | Message feedback (Good / Bad response)                      | L        | done   | [BUILD-078-message-feedback.md](./BUILD-078-message-feedback.md)                                         |
| `REVIEW-078` | Review: message feedback (Good / Bad response)              | —        | done   | [REVIEW-078-message-feedback.md](./REVIEW-078-message-feedback.md)                                       |
| `BUILD-080`  | Sandbox open-folder card and directory reveal               | L        | done   | [BUILD-080-sandbox-open-folder-reveal.md](./BUILD-080-sandbox-open-folder-reveal.md)                     |
| `REVIEW-080` | Review: sandbox open-folder card and directory reveal       | —        | done   | [REVIEW-080-sandbox-open-folder-reveal.md](./REVIEW-080-sandbox-open-folder-reveal.md)                   |
| `BUILD-081`  | Sandbox browser protocol layer in core                      | L        | done   | [BUILD-081-sandbox-browser-protocol-core.md](./BUILD-081-sandbox-browser-protocol-core.md)               |
| `REVIEW-081` | Review: sandbox browser protocol layer in core              | —        | done   | [REVIEW-081-sandbox-browser-protocol-core.md](./REVIEW-081-sandbox-browser-protocol-core.md)             |
| `BUILD-082`  | Sandbox browser panel and input forwarding in react         | L        | done   | [BUILD-082-sandbox-browser-panel-react.md](./BUILD-082-sandbox-browser-panel-react.md)                   |
| `REVIEW-082` | Review: sandbox browser panel and input forwarding          | —        | done   | [REVIEW-082-sandbox-browser-panel-react.md](./REVIEW-082-sandbox-browser-panel-react.md)                 |
| `BUILD-087`  | SourceSetFileExplorer hideEntry and menu navigation         | M        | done   | [BUILD-087-source-set-readonly-options.md](./BUILD-087-source-set-readonly-options.md)                   |
| `REVIEW-087` | Review: SourceSetFileExplorer hideEntry and menu navigation | —        | done   | [REVIEW-087-source-set-readonly-options.md](./REVIEW-087-source-set-readonly-options.md)                 |
| `BUILD-088`  | Shared channel-level sandbox wake                           | L        | done   | [BUILD-088-shared-sandbox-wake.md](./BUILD-088-shared-sandbox-wake.md)                                   |
| `REVIEW-088` | Review: shared channel-level sandbox wake                   | —        | done   | [REVIEW-088-shared-sandbox-wake.md](./REVIEW-088-shared-sandbox-wake.md)                                 |
| `BUILD-089`  | Sandbox download-file card                                  | L        | done   | [BUILD-089-sandbox-download-card.md](./BUILD-089-sandbox-download-card.md)                               |
| `REVIEW-089` | Review: sandbox download-file card                          | —        | done   | [REVIEW-089-sandbox-download-card.md](./REVIEW-089-sandbox-download-card.md)                             |
| `BUILD-092`  | SourceSet hideEntry in the hook and frontmatter fields      | M        | done   | [BUILD-092-hide-entry-follow-ups.md](./BUILD-092-hide-entry-follow-ups.md)                               |
| `REVIEW-092` | Review: SourceSet hideEntry and frontmatter                 | —        | done   | [REVIEW-092-hide-entry-follow-ups.md](./REVIEW-092-hide-entry-follow-ups.md)                             |
| `BUILD-093`  | Make the whole idle download card its click target          | S        | done   | [BUILD-093-download-card-click-target.md](./BUILD-093-download-card-click-target.md)                     |
| `REVIEW-093` | Review: whole idle download card as its click target        | —        | done   | [REVIEW-093-download-card-click-target.md](./REVIEW-093-download-card-click-target.md)                   |
| `BUILD-094`  | Clear the conversation but keep the files (resetMode)       | M        | done   | [BUILD-094-channel-clear-reset-mode.md](./BUILD-094-channel-clear-reset-mode.md)                         |
| `REVIEW-094` | Review: clearChannel and resetMode                          | —        | done   | [REVIEW-094-channel-clear-reset-mode.md](./REVIEW-094-channel-clear-reset-mode.md)                       |
| `BUILD-095`  | Show action cards disabled with a tooltip in preview mode   | M        | done   | [BUILD-095-preview-mode-disabled-cards.md](./BUILD-095-preview-mode-disabled-cards.md)                   |
| `REVIEW-095` | Review: preview-mode disabled action cards                  | —        | done   | [REVIEW-095-preview-mode-disabled-cards.md](./REVIEW-095-preview-mode-disabled-cards.md)                 |
| `BUILD-097`  | Add a toolbarRight slot and hide the toolbar on open        | S        | done   | [BUILD-097-source-set-toolbar-right.md](./BUILD-097-source-set-toolbar-right.md)                         |
| `REVIEW-097` | Review: toolbarRight and toolbar hidden on open             | —        | done   | [REVIEW-097-source-set-toolbar-right.md](./REVIEW-097-source-set-toolbar-right.md)                       |
| `BUILD-100`  | Converge Accepted Tasks Into a Current-State Spec           | M        | done   | [BUILD-100-converge-done-tasks-into-spec.md](./BUILD-100-converge-done-tasks-into-spec.md)               |
| `REVIEW-100` | Review: Converge Accepted Tasks Into a Current-State Spec   | —        | ready  | [REVIEW-100-converge-done-tasks-into-spec.md](./REVIEW-100-converge-done-tasks-into-spec.md)             |
| `BUILD-101`  | Render the [NEEDS_INPUT]: Line as a Callout                 | Normal   | done   | [BUILD-101-needs-input-callout.md](./BUILD-101-needs-input-callout.md)                                   |
| `REVIEW-101` | Review: Render the [NEEDS_INPUT]: Line as a Callout         | —        | done   | [REVIEW-101-needs-input-callout.md](./REVIEW-101-needs-input-callout.md)                                 |
| `BUILD-102`  | Render a Very Long Bot Text Message in Batches              | S        | done   | [BUILD-102-long-message-truncation.md](./BUILD-102-long-message-truncation.md)                           |
| `REVIEW-102` | Review: Render a Very Long Bot Text Message in Batches      | —        | done   | [REVIEW-102-long-message-truncation.md](./REVIEW-102-long-message-truncation.md)                         |
| `BUILD-103`  | Show the Needs-Input Callout Below "Show More"              | S        | done   | [BUILD-103-needs-input-below-show-more.md](./BUILD-103-needs-input-below-show-more.md)                   |
| `REVIEW-103` | Review: Show the Needs-Input Callout Below "Show More"      | —        | done   | [REVIEW-103-needs-input-below-show-more.md](./REVIEW-103-needs-input-below-show-more.md)                 |
| `BUILD-105`  | Keep a Bot Reply Mounted Until It Completes                 | M        | done   | [BUILD-105-message-complete-flicker.md](./BUILD-105-message-complete-flicker.md)                         |
| `REVIEW-105` | Review: Keep a Bot Reply Mounted Until It Completes         | —        | done   | [REVIEW-105-message-complete-flicker.md](./REVIEW-105-message-complete-flicker.md)                       |
| `BUILD-114`  | Pin the sent message and follow on request                  | L        | done   | [BUILD-114-pin-sent-message.md](./BUILD-114-pin-sent-message.md)                                         |
| `REVIEW-114` | Review: pin the sent message and follow on request          | —        | done   | [REVIEW-114-pin-sent-message.md](./REVIEW-114-pin-sent-message.md)                                       |
| `BUILD-116`  | Show Older Replies' Feedback Bar Only on Hover              | M        | done   | [BUILD-116-feedback-bar-on-hover.md](./BUILD-116-feedback-bar-on-hover.md)                               |
| `REVIEW-116` | Review: Show Older Replies' Feedback Bar Only on Hover      | —        | done   | [REVIEW-116-feedback-bar-on-hover.md](./REVIEW-116-feedback-bar-on-hover.md)                             |
| `BUILD-117`  | Do not draw an empty user message                           | S        | done   | [BUILD-117-empty-user-message.md](./BUILD-117-empty-user-message.md)                                     |
| `REVIEW-117` | Review: do not draw an empty user message                   | —        | done   | [REVIEW-117-empty-user-message.md](./REVIEW-117-empty-user-message.md)                                   |
