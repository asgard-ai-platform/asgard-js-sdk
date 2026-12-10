# 對話內容

## 範圍

- 涵蓋：
  - core 怎麼把 SSE 事件折成訊息、tool-call、subagent、task，以及 task 與 subagent 清單怎麼提供給消費端。
  - channel 標題：`Channel` 上的標題狀態，以及已棄用的 `ChannelTitle` 元件。標題列（`ChatHeader`）本身的決定，仍在 `requirements/tasks/` 尚未收斂的 BUILD。
  - React 端訊息串內的呈現：文字與錯誤泡泡（含 `file://` 連結）、run 進行中指示、spinner、自組訊息列用的內容元件。
- 名稱：
  - 消費端：使用 SDK 的應用。
  - 訊息串：chat column 裡可捲動的訊息清單。原文和程式註解叫 thread（`packages/react/src/components/chatbot/chatbot.tsx`）。
  - 自組訊息列：消費端不用內建的訊息列，自己用 SDK 匯出的元件組出訊息列（見 CONVO-1）。
  - 重播：重新進入 channel 時（GET rejoin），後端把已存的 transcript 再送一次，SDK 照 transcript 重建訊息。PM 規格 F-014 叫「冷啟動重播」。這裡的「冷啟動」跟 sandbox 的冷啟動（Launch HUD）無關。
  - 終態：subagent 的狀態是 `completed`、`failed` 或 `cancelled`，也就是 `running` 以外的狀態（`packages/core/src/types/subagent.ts`）。
- PM 規格：[F-001 thinking message 顯示](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-001-thinking-message-顯示.md)、[F-003 run 進行中指示改綁連線並移至輸入交界](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-003-run-進行中指示改綁連線並移至輸入交界.md)、[F-004 內建工具 tool-call variants 顯示與 label 合成](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-004-內建工具-tool-call-variants-顯示與-label-合成.md)、[F-005 tool-call i18n locale prop](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-005-tool-call-i18n-locale-prop.md)、[F-006 tool-call 分組與 group summary](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-006-tool-call-分組與-group-summary.md)、[F-007 Write Edit diff 與統一狀態呈現](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-007-write-edit-diff-與統一狀態呈現.md)、[F-008 tool-call 展開內容對齊 Initial Result](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-008-tool-call-展開內容對齊-initial-result.md)、[F-009 tool-call 失敗判定改用後端 isError](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-009-tool-call-失敗判定改用後端-iserror.md)、[F-010 Task Check List 面板呈現當前任務清單](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-010-task-check-list-面板呈現當前任務清單.md)、[F-011 message 與 thinking 串流組裝健壯性](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-011-message-與-thinking-串流組裝健壯性.md)、[F-012 Subagent 清單面板呈現當前子代理](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-012-subagent-清單面板呈現當前子代理.md)、[F-013 衍生狀態以 framework-agnostic store 對外暴露](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-013-衍生狀態以-framework-agnostic-store-對外暴露.md)、[F-014 transcript 冷啟動重播內核與 message.user 事件](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-014-transcript-冷啟動重播內核與-message-user-事件.md)、[F-016 channel title 動態狀態與 title.update 事件](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-016-channel-title-動態狀態與-title-update-事件.md)、[F-017 channel title 顯示 UI 與客製 renderer](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-017-channel-title-顯示-ui-與客製-renderer.md)、[F-028 下一句建議 placeholder 與 Tab 採用](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-028-下一句建議-placeholder-與-tab-採用.md)、[F-029 問卷卡(QUESTION template)](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-029-問卷卡-question-template.md)、[F-030 畫布卡片:sandboxed iframe 渲染與串流](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-030-畫布卡片-sandboxed-iframe-渲染與串流.md)、[F-033 回應評價(Good/Bad response)](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-033-回應評價-good-bad-response.md)、[BUG-001 subagent 訊息（parentToolUseId 非空）被當成 main agent 訊息顯示給終端用戶](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/bugs/BUG-001-subagent-訊息-parenttooluseid-非空-被當成-main-agent-訊息顯示給終端用戶.md)、[BUG-003 docked Task/Subagent 面板落在訊息 scroll 匡內，對話進行中閃爍/位移](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/bugs/BUG-003-docked-task-subagent-面板落在訊息-scroll-匡內對話進行中閃爍位移.md)、[BUG-007 loading spinner 相位不同步，多列同時轉時開口方向各異（看起來像蠕動）](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/bugs/BUG-007-loading-spinner-相位不同步-多列同時轉時開口方向各異-看起來像蠕動.md)。另有 [heimdall-pm#200](https://github.com/asgard-ai-platform/asgard-heimdall-pm/issues/200)、[sindri-pm#142](https://github.com/asgard-ai-platform/asgard-sindri-pm/issues/142)、[sindri-pm#350](https://github.com/asgard-ai-platform/asgard-sindri-pm/issues/350)（`file://` 連結）。
- 優先順序：產品規則以 PM 規格為準。實際行為以程式為準。本章只記兩者都讀不出來的決定、差異與限制。

## 設計決定

| 編號 | 決定 | 類型 | 為什麼 | 出處 |
|---|---|---|---|---|
| CONVO-1 | SDK 讓消費端自組訊息列，做法是匯出有主題的內容元件（`BotMessageText`、`UserMessageText`）。SDK 不加 `hideAvatar` 之類的開關 prop。 | PM 未定義、前端先決定 | 開關 prop 已被明確排除，方向是「讓消費端自己客製訊息」。外框 `TemplateBox` 本來就公開，缺的只是有主題的內容。 | 原 BUILD-026、BUILD-042 |
| CONVO-5 | run 進行中指示線是 chat column grid 的獨立一列，畫在 footer slot 之前。不要把它搬回 `ChatbotFooter`。`RunningIndicator` 也不匯出。自訂 `renderFooter` 的消費端，不要再畫自己的上緣分隔線。 | 刻意的行為 | 指示線綁的是整條連線的狀態。如果放在 footer 裡，會被 `renderFooter` 一起換掉（heimdall-pm#200）。指示線在所有 footer 路徑上都已出現，消費端不需要自己掛。如果消費端自己再畫一條分隔線，會和指示線疊成雙線。 | 原 BUILD-034 |
| CONVO-8 | spinner 共用同一個相位：SDK 用 Web Animations API，並把 `startTime` 釘在 0。不要用 CSS animation。也不要在元件裡自己寫 spin `@keyframes`。 | 刻意的行為 | CSS animation 從各自掛載的那一刻起算，沒有共同的時間原點。滿畫面不同相位的 spinner 看起來像在扭動（BUG-007）。目前有一個例外沒有遵守這條，見 CONVO-37。 | 原 BUILD-050 |
| CONVO-9 | `prefers-reduced-motion` 時，所有 spinner 一律停轉，包括原本只是減速的 chat header。不要把 chat header 改回減速。 | 刻意的行為 | BUG-007 驗收標準第 3 條寫「停轉行為維持不變」，但七處裡只有 chat header 原本是減速。統一停轉後，PM 的回歸紀錄把這一處記為附帶修正，並判 PASS（sdk-pm `docs/test-runs/2026-08-07-asgard-js-sdk-bug-007-spinner-regression.md:25`）。只是 BUG-007 那句驗收標準的原文沒有跟著改。 | 原 BUILD-050、REVIEW-050；PM 回歸紀錄 2026-08-07 |
| CONVO-13 | 已到終態的 subagent 再收到 `subagentStart`，或再收到子 tool-call 的 `toolStart` 時，狀態回到 `running`，並清掉上一次的 `summary`。不要把狀態改回「只會收斂」。 | 刻意的行為 | 有新活動，就表示 subagent 又在跑。核准：asgard-ai-platform/asgard-js-sdk#382（sdk-pm 主要作者 2026-08-05 留言要求保留）。F-012、UC-019 已依此改寫（PM 裁示 2026-11-20（asgard-ai-platform/asgard-sdk-pm#126））。asgard-core#171 在 2026-08-05 合併後，後端在跨 turn 恢復時會補發 `subagent.start` 和 `subagent.complete`，這條規則因此成了後備。後端的 owner id 查詢是 best-effort。查不到 owner id 時，lifecycle event 仍會被丟掉，只剩子 tool-call 能讓卡片顯示 subagent 仍在活動。所以消費端不能把「出現終態」當成一次性事件。 | 原 BUILD-041 |
| CONVO-15 | subagent 的子 tool-call 結果原樣交出，不截斷、不遮蔽。欄位名跟 `ConversationToolCallMessage` 一致（`result`、`sidecar`），不跟 wire 上的名稱。 | 理由 | 遮蔽與截斷已裁決由呈現端負責。如果同一個值在兩個 SDK 型別上叫兩個名字，會讓人以為是兩種東西。 | 原 BUILD-083 |
| CONVO-36 | 使用者泡泡的 `max-width: 75%` 留在 `.text--user`。機器人那邊的寬度則放在 `.text--bot-default`。兩邊刻意不對稱。不要「對齊」兩邊。 | 刻意的行為 | 機器人的寬度上限移出去，是為了讓自組的機器人列填滿閱讀寬度。使用者那邊的 75% 是泡泡外觀的一部分，自組的使用者列也該是泡泡。要改寬度，用 `className`。 | 原 BUILD-042 |
| CONVO-38 | 錯誤泡泡與思考區塊的「顯示詳情」鈕，只在展開時帶 `aria-controls`。收合時，SDK 直接移除內容區塊，不用 `hidden` 藏著。 | 理由 | 收合時如果指向不存在的 id，就是懸空的 IDREF，比不帶更糟。捨棄的方案是：詳情區塊一律掛上，收合時用 `hidden` 藏起來。這樣 `aria-controls` 可以無條件帶，但對話裡每個錯誤泡泡都要先掛一份 JSON，不管有沒有人打開。 | 原 REVIEW-063 |
| CONVO-40 | 內建的 task 清單與 subagent 清單面板（`TaskList`、`SubagentList`）用 `deriveTasks`、`deriveSubagents` 從 conversation 推導，不訂閱 channel 的 `tasks$`、`subagents$`。不要改成訂閱 channel。 | 刻意的行為 | 預覽模式（`botProviderEndpoint: 'skip'`）沒有 channel，conversation 由 `initMessages` 建立。改成訂閱 channel 後，預覽模式就不會顯示這兩個面板。代價是 conversation 每變一次，面板就重新推導一次。channel 上的 store 只在清單真的改變時才通知，是給在 `<Chatbot>` 外面畫清單的消費端用的。 | 原 BUILD-014 |

## 跟 PM 不一致的地方

| 編號 | PM 寫的 | 實際 | 為什麼 | 待誰處理 |
|---|---|---|---|---|
| CONVO-41 | tool-call 的 `start` 與 `complete` 靠 `toolUseId` 配對（F-006 AC1）。 | core 用 `${processId}-${callSeq}` 配對 `start` 與 `complete`。這個值也是 tool-call 訊息在 conversation 裡的 key。 | 這個 key 在 F-006 之前就在用。每個 tool-call frame 都有 `processId` 與 `callSeq`。`toolUseId` 在型別上是選填，F-012 才加進來。兩種做法都用 id 配對、不靠相鄰，所以串流交錯時結果相同。PM 在 2026-11-27 驗收時記下這個差異，請 RD 確認是不是刻意的（sdk-pm `docs/test-runs/2026-11-27-asgard-js-sdk-review-bot-sdk-review.md:87`）。要不要改 AC1 的寫法，由 PM 決定。 | PM |

## 已知限制

| 編號 | 限制 | 原因 | 待誰處理 |
|---|---|---|---|
| CONVO-27 | 重播出的 tool-call，時間是「現在」，不是原始時間。 | 所以跨 rejoin 以 `time` 排序不準。畫面依串流順序與 `${processId}-${callSeq}` 排列，目前看不出差異。需要依時間排序時再處理。 | 不處理 |
| CONVO-28 | 未驗證：跨 turn 恢復的 subagent，如果後端查不到 owner id，subagent 結束後卡片不會回到終態。 | asgard-core#171 在 2026-08-05 合併後，後端會在恢復時補發 `subagent.start` 和 `subagent.complete`。只有 owner id 查詢失敗時（best-effort），這兩個事件才會被丟掉，卡片停在 running。CONVO-13 是這種情況的後備。依據只有合併紀錄與 asgard-ai-platform/asgard-js-sdk#382 的留言，dev 沒有實測。補驗條件：在 dev 讓一個 subagent 跨 turn 恢復後結束，確認卡片回到終態。 | 不處理 |
| CONVO-29 | 重播出的 subagent 卡片缺資料。 | 重播不含 subagent 的 lifecycle event。只由子 tool-call 重建的卡片，沒有 `subagentType` 和 `description`，而且一直顯示 running。history 要帶什麼，由後端決定。 | 後端 |
| CONVO-31 | 自組訊息列不帶 `asgard-text-template--user` class。 | 那是 `TextTemplate` 自己掛的 global class，`BotMessageText` 也一樣不帶。消費端要對這個 class 下樣式，得自己掛。 | 不處理 |
| CONVO-35 | 未驗證：tool-call 群組與檔案總管的 spinner 沒有在瀏覽器實測過。 | 兩者的 loading 在 demo 裡是瞬時的。依據是樣式原文核對、型別檢查與測試。補驗條件：要有一個能停在 pending 的 demo 路由。 | 需另立票 |
| CONVO-37 | sandbox 瀏覽器面板「連線中」的 spinner 不走共用相位。 | F-035 加入這個 spinner 時，用了自己的 CSS `@keyframes spin`（`sandbox-browser-panel.tsx:825`、`sandbox-browser-panel.module.scss:390-404`），沒有用 `useSyncedSpin` 或 `Spinner`。它跟對話裡其他 spinner 同時出現時，相位可能不同（CONVO-8）。reduced-motion 時它一樣停轉。 | 需另立票 |
| CONVO-42 | 機器人回覆裡的 `file://` 連結畫成連結文字、完整路徑與複製鈕（BUG-025）。瀏覽器不讓 SDK 寫剪貼簿時（非安全來源、權限被拒），按複製鈕沒有反應，也不顯示錯誤。 | 路徑可以整段選取（`user-select: all`），使用者可以手動複製。第一方消費端都跑在 https，所以 BUG-025 的修正沒有處理這種情況。 | 不處理 |
| CONVO-43 | 「瀏覽器能不能寫剪貼簿」的判斷有兩份：`file://` 連結的複製鈕一份（`streamdown-components.tsx`），sandbox 瀏覽器面板的 `clipboardWritePlausible` 一份。 | 抽成共用函式會動到 sandbox 瀏覽器面板，所以 BUG-025 的修正沒有一起做。 | 需另立票 |
