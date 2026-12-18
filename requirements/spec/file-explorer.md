# 檔案總管

## 範圍

- 涵蓋：
  - `@asgard-js/react` 的對話側檔案總管：內建側欄、自組用的部件、controller、sandbox providers、檔案檢視。
  - core 的 SourceSet volume client（`AsgardSourceSetClient`）。
  - 兩個檔案總管共用的批次上傳佇列（`components/upload-queue/`）。
  - 取消選取：點樹的空白處，或按 `Esc`。對話側與 `SourceSetFileExplorer` 都有。
  - `SourceSetFileExplorer` 的元件本體（BUILD-061）與後續的 BUILD-064、075、076、087、092、097 還沒有收斂。
- 名稱：
  - 消費端：使用 SDK 的應用。原文的 host 指的也是消費端。
  - providers：消費端交給檔案總管的一組檔案操作函式，型別是 `FsProviders`，例如 `copy`、`move`、`upload`、`uploadMany`（`packages/react/src/components/file-explorer/types.ts`）。sandbox providers 是 SDK 為 sandbox 檔案系統做好的一組（`create-sandbox-fs-providers.ts`）。跟 React 的 context provider 無關。
  - 來源：檔案總管可以瀏覽的一個檔案系統，型別是 `FsSource`，有 `id`、`label`、`rootPath`。`sources` 是來源清單，`sourceId` 是來源的 `id`。
  - 檢視器：開啟檔案後的檔案檢視畫面（`file-view.tsx`）。
  - 原型：`asgard-chat-kit-prototype`。
  - SourceSet volume：後端的遠端檔案系統。路徑相對於 volume，根是空字串 `''`，不是 `/`。
  - `SourceSetFileExplorer`：直接掛在 SourceSet volume 上的檔案總管，不需要 `<Chatbot>`。它跟對話側檔案總管是兩套程式。
  - PM F-025、F-027 寫的 `components/chatbot/file-explorer/`，就是本 repo 的 `components/file-explorer/`。
- PM 規格：[F-024 SourceSet volume core client](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-024-sourceset-volume-core-client.md)、[F-026 SourceSet volume 大目錄分頁載入](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-026-sourceset-volume-大目錄分頁載入.md)、[BUG-008 SourceSet File Explorer 上傳](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/bugs/BUG-008-sourceset-file-explorer-上傳仍是舊的逐檔迴圈-沒有上傳資料夾入口-沒有進度面板-撞名即中止整批.md)、[BUG-009 選取資料夾後無法取消](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/bugs/BUG-009-file-explorer-選取資料夾後無法取消-focus-上傳目標永遠鎖在該資料夾.md)、[F-021 sandbox working directory File Explorer 側欄](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-021-sandbox-working-directory-file-explorer-側欄.md)、[F-025 SourceSet File Explorer 元件](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-025-sourceset-file-explorer-元件.md)、[F-031 對話 File Explorer 批次上傳(多檔 / 資料夾遞迴)](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-031-對話-file-explorer-批次上傳-多檔-資料夾遞迴.md)。其餘來源是 [sdk-pm#49](https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/49)、[sdk-pm#68](https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/68)、[sdk-pm#69](https://github.com/asgard-ai-platform/asgard-sdk-pm/issues/69)、[heimdall-pm#375](https://github.com/asgard-ai-platform/asgard-heimdall-pm/issues/375)，以及本 repo 的 issue #427、#446、#476、#482。
- 優先順序：產品規則以 PM 規格為準。實際行為以程式為準。本章只記兩者都讀不出來的決定、差異與限制。

## 設計決定

| 編號 | 決定 | 類型 | 為什麼 | 出處 |
|---|---|---|---|---|
| FILES-5 | 沒有 download handler 時，檢視器的下載鈕停用，不隱藏。下載的是磁碟上的內容，不是編輯中的緩衝。 | PM 未定義、前端先決定 | 原型是隱藏下載鈕。Sindri 規格只寫標題列有下載鈕，沒寫沒有 handler 時怎麼辦。前端在 sdk-pm#69 提出改成停用，與工具列的下載一致。下載的內容依原型決定：原型檢視器的下載鈕和檔案樹用同一個下載呼叫（`GET fs/file`），讀的是磁碟上的檔案。所以 Sindri 規格 panels〈檔案檢視器〉寫的「以檔案目前內容產生下載」，指的是檔案目前在磁碟上的內容，不是編輯中還沒存檔的緩衝。 | 原 BUILD-054 |
| FILES-6 | 新增、重新命名時的名稱輸入，以及刪除確認，都用 SDK 內的對話框。不要改回 `window.prompt` 或 `window.confirm`。 | 刻意的行為 | 原生對話框無法在地化，不受主題影響，而且會凍住整個分頁。Sindri 驗收時，連 CDP 指令都進不去。核准：PM 端 [F-031](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-031-對話-file-explorer-批次上傳-多檔-資料夾遞迴.md) AC9（:118-121，對話框「絕不是 `window.confirm`」），以及 [`prototype-gaps.md`](../../references/asgard-sdk-pm/docs/prototype-gaps.md):24 PG-003（沿用 SDK 對話框風格，而非 `window.confirm`）。 | 原 BUILD-038 |
| FILES-7 | SDK 不新增讓消費端設定唯讀的 API，改依 provider 是否存在決定：沒有 `copy` 時，停用複製；沒有 `move` 時，停用剪下和重新命名。 | PM 未定義、前端先決定 | 已知的消費端（Heimdall `asgard-ai-auto-post-web` 的 ed-chat 素材庫）切到唯讀來源時，本來就會換成一份不含寫入操作的 providers。改成依 provider 判斷後，唯讀就自然生效。 | 原 BUILD-084 |
| FILES-10 | `setClipboard` 原樣存入，參照穩定。缺少的 `sourceId`，在 layout effect 裡以那次 commit 的目前來源補上。 | 刻意的行為 | 這樣 `setClipboard` 不依賴任何 state，放進消費端的 effect deps 也不會重跑。同一個 handler 先切來源、再設剪貼簿時，補上的是新來源。 | 原 BUILD-091 |
| FILES-11 | 剪貼簿的來源從 `sources` 消失時，剪貼簿就清空。來源只是暫時掉出清單，也一樣清空。不要為了「換 channel」另外加清空用的 prop。 | 刻意的行為 | sandbox 名稱會被重複使用，同一個 id 可能已經是另一台機器（2026-11-02 決定）。各消費端換 channel 時，都會重掛檔案總管，所以那個 prop 沒有真實情境，已撤回。如果消費端讓檔案總管跨 channel 存在，由消費端自己呼叫 `setClipboard(null)`。 | 原 BUILD-096 |
| FILES-14 | 拖放符合下列所有條件時，面板在 root 接走拖放，不冒泡到 `<Chatbot>`：沒有開啟中的檔案；有 `upload` 或 `uploadMany` provider；拖曳的內容包含檔案。只要有一項不符合，拖放就照常冒泡。不要把處理位置移回 body。 | 刻意的行為 | 如果只在 body 處理，拖放到來源列、路徑、工具列與上傳進度面板時，仍會漏給 composer，變成附件。整批上傳期間，上傳進度面板停靠在樹的下方，也在 body 之外。 | 原 BUILD-066 |
| FILES-16 | markdown 的 frontmatter 畫成欄位表，不只是剝掉。解析用 `js-yaml` 的 `FAILSAFE_SCHEMA`，不自己寫。 | 理由 | Sindri 的目錄與對話檔案面板也用這個元件。如果只剝掉、不顯示，`SKILL.md` 的 `name` 和 `description` 會消失。FAILSAFE 只產生字串、陣列、物件，所以 `1.0`、日期、`yes` 不會被轉型。`SKILL.md` 會用 `>-` 多行折疊。 | 原 BUILD-090 |
| FILES-24 | 在可寫的來源上，所有非圖片檔都有 preview／source 切換。唯讀來源（沒有 `onSaveFile`）不顯示切換。 | 理由 | 這是照 SDK 的 [F-021](../../references/asgard-sdk-pm/tracking/asgard-js-sdk/features/F-021-sandbox-working-directory-file-explorer-側欄.md) AC3：文字與程式碼檔都要有 preview↔edit 切換。Sindri 規格同一節前後不一致：`panels.md:93` 寫切換「僅 markdown 檔顯示」，`:96` 又寫其他文字／程式碼檔「可切換為可編輯」。F-039 也把「文字／程式碼唯讀 ↔ 編輯」列為既有行為（[`asgard-sindri-pm` `ee477dd`](https://github.com/asgard-ai-platform/asgard-sindri-pm/blob/ee477dd8fd40005e7f3b3e04ecc05fc8b530ebc8/docs/spec/asgard-sindri/panels.md#L93)）。SDK 跟 `:96` 與 F-021 一致。不要為了 `:93` 那一句，把切換限縮成只有 markdown。`:93` 的矛盾記在 Sindri 規格（FILES-19），待 PM 統一。 | 原 BUILD-054、BUILD-084 |
| FILES-32 | 工具列有「新增檔案」與「重新命名」，跟右鍵選單提供同一組動作。工具列的順序照 PM 規格的動作清單。 | 刻意的行為 | 原型（`asgard-chat-kit-prototype` 的 `FileExplorerPanel.tsx`）沒有這兩顆鈕。這裡照的是 PM 規格：Sindri F-004 AC3（`F-004-directory-頁-檔案-tab-共用檔案系統.md:50`）與 `panels.md:78` 要求工具列與右鍵選單提供同一組動作。sdk-pm#68 依此回報。 | 原 BUILD-053 |
| FILES-33 | 兩個檔案總管的批次上傳共用 `components/upload-queue/` 的同一份佇列。佇列不含 sandbox 或 volume 的概念：單檔上限、同時上傳數與文案都由呼叫端傳入。失敗原因回傳代碼，不回傳翻好的字串。不要從 `components/index.ts` 匯出這個模組。內建側欄的上限常數 `SANDBOX_MAX_UPLOAD_BYTES` 也不從套件入口匯出，消費端用 `<Chatbot>` 的 `fileExplorerMaxUploadBytes` 調整上限。 | 刻意的行為 | F-031 AC16、AC17 要求兩邊共用一份，不可複製第二份。sandbox 有單檔上限，SourceSet volume 沒有，所以上限不能寫成常數。兩邊的文案在不同的 i18n 命名空間，所以佇列不能自帶文案。`components/index.ts` 的內容全部會變成公開 API，加進去之後只能標 `@deprecated`，不能拿掉。目前沒有消費端需要直接用佇列。細節在 `upload-queue/index.ts` 與 `use-upload-queue.ts` 開頭的註解。 | 原 BUILD-065、BUILD-069（asgard-ai-platform/asgard-sdk-pm#84、#88） |
| FILES-34 | 批次上傳的一次嘗試失敗後，如果佇列還會重試，sandbox providers 不把這次失敗算進「sandbox 已消失」的計數。只有最後一次嘗試失敗才算。 | 刻意的行為 | sandbox providers 連續遇到 3 次 `412` 或 `5xx`，就把這台 sandbox 從清單移除（F-021 AC5）。佇列退避重試的是 `429`、`5xx` 與網路錯誤，正好跟計數的狀態碼重疊。如果每次嘗試都算，伺服器只是暫時忙碌，也會移除還活著的 sandbox。佇列在每次寫入前告訴 providers 這是不是最後一次嘗試（`use-upload-queue.ts` 的 `lastAttempt`），providers 據此決定要不要計數（`create-sandbox-fs-providers.ts` 的 `countFailure`）。兩邊要一起改。這個旗標有一個缺口，見 FILES-49。 | 原 BUILD-065（asgard-ai-platform/asgard-sdk-pm#84） |
| FILES-35 | 對話側與 `SourceSetFileExplorer` 各有一份取消選取的處理：點樹的空白處，以及按 `Esc`。不要把兩份抽成共用的函式。 | 刻意的行為 | F-025 要求兩邊獨立：`SourceSetFileExplorer` 從 `components/file-explorer/` 只能引用 `context-menu` 與 `types`。`source-set-explorer/module-boundary.spec.ts` 只檢查這個引用方向。把處理放進 `components/file-explorer/` 給兩邊用，就違反這個邊界。放在兩個目錄之外的共用函式，測試擋不到，但一樣會把兩邊綁在一起。點空白處的判斷，兩邊都是「點到的元素就是樹本身」（`target === currentTarget`）。 | 原 BUILD-070、REVIEW-070（asgard-ai-platform/asgard-sdk-pm#89） |
| FILES-36 | 按 `Esc` 取消選取的處理放在檔案總管最外層的元素，這個元素設 `tabIndex={-1}`。右鍵選單或上傳選單開著時，以及檔案開著時，`Esc` 不取消選取。這個處理不呼叫 `stopPropagation`。 | 刻意的行為 | 點樹的空白處後，焦點落在最外層的元素。沒有 `tabIndex={-1}`，焦點會落到 `body`，`Esc` 就收不到。SDK 的對話框在 `Esc` 時自己停止冒泡，不會傳到這裡。右鍵選單在 `document` 上關閉，而且晚於這裡的處理，所以要另外判斷。不判斷的話，一次 `Esc` 會同時關掉選單和取消選取。檔案開著時，樹不在畫面上，取消選取看不出來，回到樹時才發現選取不見了。不呼叫 `stopPropagation`，是讓這裡不處理的 `Esc` 仍能傳到消費端。改右鍵選單或對話框的 `Esc` 處理時，要一起檢查這裡。兩邊的程式（`file-explorer-parts.tsx` 的 `FileExplorerRoot`、`source-set-file-explorer.tsx`）有完整註解。 | 原 BUILD-070、REVIEW-070（asgard-ai-platform/asgard-sdk-pm#89） |
| FILES-37 | `AsgardSourceSetClient` 是獨立的類別，不繼承也不引用 `AsgardServiceClient`。volume 的型別跟 sandbox fs 的型別分開宣告，形狀相同也不合併。遇到 409 時，SDK 不另立錯誤類別，呼叫端用 `HttpError` 的狀態碼判斷。 | 理由 | SourceSet volume 一直存在，沒有 channel、sandbox 與生命週期要協調。兩組型別是兩個後端的契約：路徑規則、分頁方式不同，volume 也沒有 watch。共用宣告會把兩份能各自改變的契約綁在一起。`HttpError` 已經帶狀態碼，F-024 只要求呼叫端認得出 409。再加一個錯誤類別，只是多一條平行的 API。 | 原 BUILD-060（asgard-ai-platform/asgard-sdk-pm#75） |
| FILES-38 | 只有能證明拿到整個目錄時，`listAll` 才回報 `complete` 為 true。下列四種情況回報 false：還沒拿滿分頁資訊的總數，就讀到上限 `maxEntries`；還沒拿滿總數，後端就回傳空頁；回應沒有分頁資訊，而且這一頁是滿的；回應的頁碼跟要求的不同。上限只在每一頁讀完後檢查，所以回傳的筆數可能比上限多，總數剛好等於上限時也回報 true。回應沒有分頁資訊時，`list` 回報 `paging: null`。不要用已拿到的筆數補一個總數。 | 刻意的行為 | 用筆數補總數，`listAll` 會把結果當成整個目錄：relay 省略分頁資訊時，3000 個檔只顯示前 1000 個，而且看起來是完整的。relay 不理會頁碼時，會一直回第一頁，同一個檔出現兩次。沒有分頁資訊就丟錯誤的做法被否決，因為只有一頁的目錄在那個 relay 上是正常的。幾種原因共用一個布林值，因為對使用者的意思相同。所以樹上的「還有 N 筆沒載入」不代表一定是讀到上限。 | 原 BUILD-060、REVIEW-060（asgard-ai-platform/asgard-sdk-pm#75、#77），commit `34567ea9` |

## 跟 PM 不一致的地方

| 編號 | PM 寫的 | 實際 | 為什麼 | 待誰處理 |
|---|---|---|---|---|
| FILES-39 | 修 BUG-009 時，一併在原型 `asgard-chat-kit-prototype` 的 `FileExplorerPanel.tsx` 與 `SourceSetFileExplorer.tsx` 補上取消選取，重新 pin，並記進原型的 `docs/figma-make-patches.md`（BUG-009〈prototype 待補〉）。 | 只修了 SDK。原型沒有改。目前 pin 的原型（`b0831e4`）仍然不能點空白處或按 `Esc` 取消選取。 | 2026-08-26 決定這張票只做 SDK。票上的兩個前提不成立：BUG-007 那一輪沒有改原型，只把原型當參考解；pin 的原型裡也沒有 `docs/figma-make-patches.md`。前端在 asgard-ai-platform/asgard-sdk-pm#89 留言請 PM 裁示，PM 沒有回覆，2026-12-14 以 Done 結案。 | PM（asgard-ai-platform/asgard-sdk-pm#89） |
| FILES-40 | 遇到 `429` 或 `5xx` 時退避重試並降低同時上傳數；連續失敗達到門檻時，才中止整批（F-031 AC6）。 | 佇列不會因為失敗而中止整批。每個檔案遇到暫時性錯誤（`429`、`5xx`、網路錯誤）時最多試 4 次，仍失敗就標成失敗，佇列繼續處理其他檔案。處理撞名的重送不算在這 4 次裡。整批只在三種情況中止：使用者取消、在衝突對話框取消、元件卸載。 | F-031 指定的設計規格（原型 `docs/superpowers/specs/2026-08-20-batch-upload-design.md`）只寫了降低同時上傳數與退避，沒有中止整批的規則。BUILD-065 沒有收 AC6 的這一句，也沒有留下理由。PM 2026-12-14 驗收時把 AC6 記為 PASS，沒有提到這一點。 | PM（asgard-ai-platform/asgard-sdk-pm#84） |
| FILES-41 | 每個方法都接受選填的 `signal`，並交給 `fetch`（F-024 AC）。 | `AsgardSourceSetClient` 只有 `write` 與 `mkdir` 接受 `signal`。`list`、`listAll`、`stat`、`read`、`remove`、`removeAll`、`copy`、`move` 都不接受。收合一個正在分頁載入的大目錄時，剩下的頁仍會依序送出。結果照樣存起來，重新展開時直接使用，所以狀態不會錯，只是使用者已經不看的請求無法中止。 | 批次上傳的取消只需要 `write` 與 `mkdir` 能中斷，BUG-008 只補了這兩個。補其他方法只是加一個選填參數，不會破壞相容。PM 2026-12-14 驗收時記下這個缺口，並核准 Done。 | 需另立票 |

## 已知限制

| 編號 | 限制 | 原因 | 待誰處理 |
|---|---|---|---|
| FILES-25 | 使用者最後一次編輯後、存檔請求完成前按下載，拿到的是磁碟上的舊內容。 | 存檔請求在最後一次編輯 400 毫秒後才送出。檢視器下載的是磁碟上的內容，不是編輯中的緩衝（FILES-5）。 | 不處理 |
| FILES-26 | 消費端省略 `FileExplorerRoot` 自組時，沒有拖放區。 | 拖放區跟著 root 部件。沒有 root 的組法，本來也缺右鍵選單的定位容器、對話框與上傳進度面板。 | 不處理 |
| FILES-27 | 剪貼簿剛設好的那一次 commit，`sourceId` 還是 `undefined`。 | SDK 在 paint 之前就補上 `sourceId`，那時 `canPaste` 為 false。但消費端對 `clipboard` 的 effect，可能先看到一次還沒補上的值。 | 不處理 |
| FILES-28 | frontmatter 有幾種邊角情況。 | 第一，BOM 開頭、結尾 `---` 後有空白，或用 `...` 收尾時，不當成 frontmatter。第二，文件以 `---` 開頭、下一行不是空行、內容又不是 key/value 時，會被當成原樣區塊顯示，例如以 `---` 加 `## Slide 1` 開頭的投影片。第三，數字樣式的 key 排在最前面。第四，標題含行內 markdown 時，不會和 `title` 對上。第五，YAML 折疊時，中文兩行之間會多一個空白。 | 不處理 |
| FILES-29 | `SourceSetFileExplorer` 沒有剪貼簿的修正。 | 它有自己的剪貼簿，FILES-10、FILES-11 不涵蓋它。frontmatter 欄位表已經補上。 | 需另立票 |
| FILES-30 | `file-explorer/file-view.tsx` 與 `source-set-explorer/file-view.tsx` 的 `scheduleSave` 都有 React hook 相依警告。 | 這是既有警告。SourceSet 那份是對話側的複製版，結構相同。修它會改變存檔行為。 | 需另立票 |
| FILES-31 | demo `/file-explorer` 的 composer 附件上傳會 404。 | 該路由的 mock 只實作 sandbox fs，沒有 blob 上傳的 stub。 | 需另立票 |
| FILES-42 | 消費端只提供單檔的 `upload`、沒有 `uploadMany` 時，批次上傳一次只傳一個檔案。SDK 不能要求 provider 不可覆寫，所以撞名時通常直接覆寫。取消時，正在傳的那個檔案不會中斷。 | `upload` 的簽名是公開 API，不能改（F-031 AC12）。這個簽名沒有地方帶「不可覆寫」的選項，也沒有地方帶中斷用的 `signal`。provider 自己丟出狀態碼 409 的 `HttpError` 時，佇列仍會跳衝突對話框。資料夾結構仍然保留。PM 驗收這條路徑時只看單元測試。 | 不處理 |
| FILES-43 | 未驗證：接近 64 MiB 的檔案真的寫進 sandbox。 | 內建側欄的單檔上限預設是 64 MiB（`chatbot-file-explorer.tsx` 的 `SANDBOX_MAX_UPLOAD_BYTES`），後端在 asgard-ai-platform/asgard-core#230 把上限提高到 64 MiB。SDK 的 REVIEW 與 PM 2026-12-14 的驗收，都只驗了瀏覽器端的預檢：超過上限的檔案不送出。補驗條件：在 dev 的 sandbox 上傳一個剛好 67108864 bytes 的檔案，確認寫入成功。 | 不處理 |
| FILES-44 | 兩邊的樹都不能用方向鍵在列之間移動。「新增檔案」對話框關閉後，焦點沒有回到檔案總管，這時按 `Esc` 不會取消選取。 | 兩邊的樹都沒有方向鍵導覽。`Esc` 要焦點在檔案總管裡才收得到。第二點是 PM 2026-12-14 驗收時在「新增檔案」對話框記下的觀察（BUG-009 E2），沒有開票。其他對話框沒有實測。 | 需另立票 |
| FILES-45 | `create-sandbox-fs-providers.ts` 另外宣告了一份 `FsUpload`、`FsMutatePath`、`FsMutateSrcDst`，跟 `types.ts` 的同名型別重複。 | 兩份的形狀相同，只有第一個參數的名稱不同，所以目前沒有型別錯誤。改其中一份時，另一份不會跟著改。 | 需另立票 |
| FILES-46 | demo `/source-set-explorer` 的 `.env` 有 `VITE_SOURCE_SET_ENDPOINT=` 但沒有值時，樹顯示 `Failed to construct 'URL': Invalid URL`。 | 路由用「端點是否為空」決定要不要裝 mock，所以空字串會裝 mock。但傳給元件的端點用 `??` 取值，空字串會留下來。照 `.env.example` 複製出來的 `.env` 就是這種狀態。只影響 demo。 | 需另立票 |
| FILES-47 | 未驗證：從作業系統桌面真的把資料夾拖進檔案總管。兩邊都是。 | 開發時用手動建立的 `DragEvent` 與 `DataTransfer` 驗證：遞迴讀取的迴圈有跑到，瀏覽器自己產生的拖曳項目沒有跑到。PM 2026-12-14 的驗收也是自動化工具跑的。補驗條件：手動從桌面把一個含子資料夾與空資料夾的資料夾，分別拖進 demo 的 `/file-explorer` 與 `/source-set-explorer`。 | 需另立票 |
| FILES-48 | 上傳介面的文案物件 `UploadLabels`，在兩個檔案總管各組一份，大約 45 行。 | 兩份只差命名空間（`fileExplorer.*` 與 `sourceSetExplorer.*`）。抽成共用函式，會把固定的 key 改成組出來的字串。`t()` 的 key 型別是 `string`，repo 也沒有檢查 key 是否存在的測試，所以打錯字只會靜默顯示退回值。 | 不處理 |
| FILES-49 | 批次上傳時，第一次寫入就遇到 `412` 這類不重試的錯誤，這次失敗不算進「sandbox 已消失」的計數。上傳途中 sandbox 消失時，批次上傳本身不會把它從清單移除。 | 佇列在送出前就決定這是不是最後一次嘗試，依據是已經用掉的重試次數，不是這次錯誤能不能重試。第一次嘗試永遠標成「不是最後一次」，所以不重試的錯誤也不計數。列目錄、讀檔等其他操作照常計數。修法是改成在失敗後、依錯誤能不能重試來決定要不要計數。 | 需另立票 |
