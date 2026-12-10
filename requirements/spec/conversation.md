# 對話內容

## 範圍

- 涵蓋：
  - core 怎麼把 SSE 事件折成訊息、tool-call、subagent、task，以及 task 與 subagent 清單怎麼提供給消費端。
  - channel 標題：`Channel` 上的標題狀態，以及已棄用的 `ChannelTitle` 元件。標題列（`ChatHeader`）本身的決定，仍在 `requirements/tasks/` 尚未收斂的 BUILD。
  - React 端訊息串內的呈現：文字與錯誤泡泡（含 `file://` 連結）、問卷卡、畫布卡、run 進行中指示、spinner、自組訊息列用的內容元件。
  - 輸入框的下一句建議：placeholder 顯示建議，按 Tab 採用。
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
| CONVO-44 | 訊息、思考、畫布各有一組 start／delta／complete handler，寫法幾乎一樣。不要抽成共用。 | 刻意的行為 | 每一組有自己的終態判斷（`isTerminalBot`、`isTerminalThinking`、`isTerminalCanvas`），complete 的規則也不同：畫布的 complete 取代累積的內容，沒有 template 時刪掉整張卡。抽成共用會把這些差異藏起來。tool-call 的 start 與 complete 也照同樣的寫法。 | 原 REVIEW-055 |
| CONVO-45 | 畫布卡的外框（`canvas-template.module.scss` 的 `.card`）自己宣告 `color`。不要拿掉這個宣告。 | 刻意的行為 | 這是跨檔案的約束。`resolve-canvas-theme.ts` 讀外框的 computed `color` 當畫布的前景色 `--canvas-fg`。少了這個宣告，外框會繼承瀏覽器預設的黑色，深色主題下畫布變成黑字配深底（實測對比 1.3:1）。背景色從外框往上找第一個不透明的背景，外框自己就有背景色，所以實務上不會往上找。 | 原 BUILD-056、REVIEW-056 |
| CONVO-46 | 畫布超過高度上限（預設 520px）時，捲動發生在 iframe 自己的文件裡。卡片 `.body` 的 `overflow: auto` 不會啟動。 | 理由 | `.body` 的高度被夾在上限值，iframe 撐滿 `.body`（`height: 100%`），所以 `.body` 的內容不會超出它自己。超出的部分在 iframe 的文件裡捲動。要改捲動行為，要改 iframe 裡的文件，改 `.body` 沒有作用。 | 原 REVIEW-056 |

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
| CONVO-47 | 下一句建議很長時，placeholder 尾端的 `⇥ Tab` 提示會被裁掉，使用者可能看不出可以按 Tab。 | placeholder 是「建議＋提示」單行顯示，跟原型 `ChatInput.tsx` 一樣。後端把建議限制在大約 2～12 個詞、100 字元以內，實務上很少發生。如果要改成輸入框旁的獨立元素，會動到版面，要由 PM 決定。 | 不處理 |
| CONVO-48 | 對話還不到兩則 assistant 訊息，或上一輪的 token 用量超過 10000 時，後端不發 `asgard.prompt_suggestion`。 | 這是後端的兩個跳過條件：`early_conversation`，以及 `cache_cold`（上一輪 input、cache_creation、output 合計超過 10000）。2026-08-12 消費端實機驗收時，用輸出大的回合連問四輪都拿不到建議，改用兩個輸出小的回合後才穩定出現。驗證這個功能時，要用輸出小的回合。 | 後端 |
| CONVO-49 | 問卷卡送出的答案顯示在使用者泡泡裡時，看得到字面的 `---`。 | 答案用 markdown 排版，題目之間用 `---` 分隔，這是給模型讀的格式（`compose-question-answers.ts`）。使用者泡泡不渲染 markdown，所以照原文顯示。F-029 沒有規定使用者泡泡怎麼顯示。PM 在 2026-11-27 實測時記下這點，列為待 PM 決定的設計分歧（sdk-pm `docs/test-runs/2026-11-27-asgard-js-sdk-review-bot-sdk-review.md:87`）。 | PM |
| CONVO-50 | 消費端只改 `--asg-color-surface` 或 `--asg-color-text-primary` 其中一個時，畫布的前景與背景可能對比不足。消費端用外層元素的 `color` 設文字色時，畫布不會跟著變。 | 畫布的前景色與背景色實際上只由這兩個 token 決定（CONVO-45）。2026-08-13 讀過三個第一方消費端（Mimir、Sindri、Odin）的原始碼，三者都成對設定這兩個 token。 | 不處理 |
| CONVO-51 | `canvas-runtime-behavior.spec.ts` 會讓 lint 報一個 `no-new-func` 警告。 | 這支測試用 `new Function` 執行實際出貨的 iframe runtime 字串。runtime 跑在 iframe 裡，宿主與 jsdom 都碰不到，不這樣做就沒有測試涵蓋 morph、script 只執行一次與骨架畫面。用 `eslint-disable` 壓掉警告違反 `FRONTEND_RULE_COMMON.md` §1.2，所以保留警告。 | 不處理 |
| CONVO-52 | 未驗證：真的 agent 畫出的畫布，以及畫布在第一方消費端裡的樣子。 | SDK 端的驗證（REVIEW-056）與 PM 的驗收（2026-11-27）都用 demo 的模擬串流。補驗條件：要有開了 `show_canvas` 的 dev bot，以及它的 API key。 | 需另立票 |
