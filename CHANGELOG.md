# 變更紀錄

組件庫的對外行為變更都記在這裡。其他專案升級之前，先看「⚠️ 破壞性變更」與「需要的套件」。

- 格式參考 [Keep a Changelog](https://keepachangelog.com/zh-TW/1.1.0/)：新增 / 變更 / 修正 / 移除
- 發版（`npm run release`）時，「未發布」變成那一版的段落，並列出每個入口需要的套件；版本號怎麼選見 README「發版」
- 版本號啟用以前的，依日期分段
- 改到 props、events、slots、對外型別或可觀察行為的 PR，都要在「未發布」補一筆

## 未發布

### 新增

- **`ChptTable` 可以分組**：寫 `group-by="line"`，同一組的列排在一起，前面多一列寫組名和幾筆，按一下收合；有 `summary` 的欄位，每一組都有小計。以前要自己拆成好幾張表格，或把資料轉成樹狀（沒有小計）：
  - 組照名稱的先後排（`SMT-2` 在 `SMT-10` 前面），欄位有給 `filterOptions` 的照選項的順序和名稱，沒有資料的在最後。要照月份、級距分的，`group-by` 給函式。
  - 分頁時收合的組只佔一列，一組跨兩頁的，下一頁再寫一次組名；在表格裡捲動時，正在看的組名停在表頭下面。可以一次勾整組，也可以全部收合。
  - 搜尋時先全部打開，清掉搜尋就回到原本的。要記住收合了哪幾組，綁 `v-model:collapsed-groups`；一開始全部收合寫 `default-collapse-all`；組名那一列用 `#group` 插槽自己畫。
  - 伺服器端（`remote`）手上只有這一頁：組照伺服器給的順序，不寫幾筆和小計。
- **`ChptTable` 上下相同的格子可以合併成一格**：欄位寫 `merge: true`，像 Excel 做的日報表。左邊合併的欄位不一樣時，右邊就算一樣也分開；給函式的話，回傳的一樣才合併。
- **`ChptPagination` 可以自己給總頁數**：每頁不是剛好 `items-per-page` 筆時，寫 `page-count`。
- **`ChptTable` 往下捲，欄名留在上面**：給 `max-height`，表格最高到那裡，超過的在裡面捲，表頭和合計列留著；資料少時跟著變矮。以前要開虛擬捲動才有，一頁列 50 筆的捲到下面就看不到欄名：
  - 數字是 px，也可以寫 `'60vh'`。寫 `'100%'` 是最高填滿外層（分割的面板、儀表板的格子、彈窗），工具列、分頁照原本的高度，中間的表格用剩下的空間；外層要有固定的高度。
  - 換頁、改每頁筆數、排序、搜尋、篩選之後回到最上面；列印時整張印出來。
  - 虛擬捲動（`virtual`）也可以用，資料少時不會留一大塊空白。
- **勾選清單按住 Shift 勾，從上一次勾的到這一個一起勾**，上一次是取消的就一起取消，不用另外設定。以前只有自己用 `useSelection` 做的清單可以：
  - `ChptTable` 的列、欄位清單、篩選清單，還有 `ChptCheckbox`、`ChptCheckCard`、`ChptSelect`、`ChptFilter`、`ChptTree`、`ChptTreeSelect`、`ChptTransfer`、`ChptColumnSettings`、`ChptExcelExporter`。
  - 停用的、鎖定的、被搜尋濾掉的不動，最多、最少選幾個照舊。鍵盤是 Shift + 空白鍵。
- **`ChptTable` 勾滿這一頁之後，可以一次勾起其他頁的**，不用另外設定：「已選 N 筆」旁邊多一個「全選 N 筆」，只勾符合搜尋、篩選而且可以勾的，樹狀收合起來的也算。以前要一頁一頁翻。自己放按鈕時呼叫 `ref.selectAll()`；伺服器端（`remote`）手上只有這一頁，沒有這一顆。
- **篩選條件的型別** `TableColumnFilters`、`TableColumnFilter`：把 `v-model:filters` 存起來、從外面設定時用。

### 變更

- **`useSelection` 按住 Shift 點，一定有反應**（勾選清單）：整段本來就都勾著時，當成只點了這一個。以前點了什麼都沒變。

### 修正

- **`ChptTable` 固定住的格子畫完整**，不用另外設定：
  - 固定欄的表頭左邊有一條 1px 的縫，橫向捲動時底下的字從縫裡露出來；虛擬捲動時，表頭的分隔線也會變成空白。
  - 虛擬捲動時，合計列和上面的資料之間沒有線。
  - 固定欄邊緣的陰影只有表頭有，資料列沒有。
  - 合計列的「合計」兩個字比後面的數字大，底下的線也少一段。
- **`ChptTable` 虛擬捲動寫 `height="100%"`** 會填滿外層，照樣只畫看得到的列。以前不管外層有沒有固定高度，都把每一列畫出來，幾千筆就很慢。
- **`ChptExcelExporter` 取消再勾回來的欄位，欄寬對到自己那一欄**。以前它會被當成最後一欄，它後面每一欄的寬度都錯開。

### 文件與工具

- **AI 的開發規則加上勾選清單**：一排可以勾很多個的用 `useRangeCheck()`，由 `tests/shared/rangeRules.spec.ts` 檢查，新的元件忘了接會被擋下來。

## v0.1.0（2027-01-02）

### 需要的套件

有用到那個入口才需要。

| 入口 | 套件 |
|---|---|
| `@ui` | `vue` ^3.5.0、`d3` ^7.9.0 |
| `@ui/excel` | `vue` ^3.5.0、`xlsx` ^0.18.5、`xlsx-js-style` ^1.2.0 |
| `@ui/viewer` | `vue` ^3.5.0、`@tracespace/parser` 5.0.0-alpha.0、`@tracespace/plotter` ^5.0.0-alpha.0、`d3` ^7.9.0 |
| `@ui/date-picker` | `vue` ^3.5.0、`@vuepic/vue-datepicker` ^11.0.2 |
| `@ui/rich-text` | `vue` ^3.5.0、`@tiptap/vue-3` ^3.4.5、`@tiptap/starter-kit` ^3.4.5、`@tiptap/extension-placeholder` ^3.4.5 |
| `@ui/qrcode` | `vue` ^3.5.0、`qrcode-generator` ^2.0.4 |
| `@ui/camera` | `vue` ^3.5.0、`jsqr` ^1.4.0 |

樣式需要 `tailwindcss` ^3.4.19。

### ⚠️ 破壞性變更

- **從 `@/components/library/ui` 引入這幾個元件的，改從 `@/components/library` 引入**：`ChptDatePicker`、`ChptSchemaForm`、`ChptRichTextEditor`、`ChptQRCode`、`ChptCameraScanner`、`ChptExportMenu`。
  它們需要別的套件，搬到自己的入口（見下方「新增」的第一項）；原本就從 `@/components/library` 引入的不用改。直接引用檔案的：`exportXlsx` 在 `shared/exportXlsx`，`createDetector` 在 `shared/codeDetector`。
- **`ParetoChart` 併起來的那一項依語系命名**：由固定的 `'Other'` 改成「其他」（英文語系仍是 `Other`），與 `EnterprisePareto` 一致。
  用名稱判斷的程式（`bar-click`、`v-model:selected`、`update:paretoData`）要跟著改，或指定 `other-label="Other"`。
- **`GridFacetChart`、`FacetedChart` 在沒有固定高度的容器裡會變高**：開著 `autoResize`（`GridFacetChart` 預設開啟）時，原本縮在最小高度（約 300px），
  現在照 `height`／`totalHeight`（預設 800）。要維持原本的高度，指定 `:height="300"`／`:total-height="300"`，或替容器設定高度。
- **`EnterprisePareto`、`EnterpriseHeatmap` 要跟著改的地方**（新功能見下方「變更」）：
  - 兩張圖都有內建提示框了。自己監聽 `tooltip-show` 畫提示框、又寫了 `:enable-tooltip="true"` 的，會同時出現兩個：把 `enable-tooltip` 拿掉就好。
  - `EnterprisePareto` 併出來的那一項由 `'Other'` 改成依語系的「其他」。用名稱判斷的程式改看 `data.isOther`，或指定 `other-label="Other"`。
  - `EnterprisePareto` 的 `valueDomain` 照給的範圍畫，不再取整（`[0, 187]` 原本畫到 200）。
  - `EnterpriseHeatmap` 的 `highlightMode`：指到的整列、整欄保持原色，其他地方變淡。原本相反，要看的那一列反而變淡。
  - `EnterpriseHeatmap` 的 `tooltip-show`：`pageX`、`pageY` 改成視窗座標，與其他圖表一致（配 `position: fixed`）。用 `position: absolute` 相對整頁定位的，要加上 `window.scrollX`、`window.scrollY`。
  - `EnterpriseHeatmap` 圖例放下面時，整張圖就是 `height`；原本會再加高 40px。
- **39 個業務流程元件降級為範例，移出組件庫**：它們綁定特定公司的欄位、判定規則與流程，作為共用元件只會不斷加 props 去遷就，
  使用端最後仍要複製後大改。現在改放在 `src/examples`（計算函式在 `src/examples/utils`），文件站照樣展示並標「（範例）」，
  用法是複製到專案後修改；`@/components/library` 不再匯出它們與其計算函式、型別，相關語系群組也從 `ChptLocale` 移除
  （範例的文字只有繁中，在 `src/examples/locale.ts`）。
  - ui：Chpt8DReport、ChptNcrDisposition、ChptControlPlan、ChptFmeaTable、ChptAqlSampling、ChptMeasurementSheet、ChptCalibrationBoard、
    ChptMrpGrid、ChptHeijunkaBox、ChptEcnCutIn、ChptSerialRange、ChptPickList、ChptRouteCard、ChptFeederMap、ChptPmSchedule、ChptToolLife、
    ChptDowntimeLogger、ChptRecipeEditor、ChptShiftHandover、ChptShiftRoster、ChptSkillMatrix、ChptChecklist、ChptWorkInstruction、
    ChptSupplierScorecard、ChptAndonBoard、ChptHourlyBoard、ChptAlarmCenter、ChptEquipmentWall、ChptStorageMap、ChptFloorPlan、
    ChptLotTrace、ChptValueStreamMap、ChptBomTree、ChptApprovalFlow、ChptLabelDesigner、ChptDefectAnnotator
  - charts：CapacityLoadChart、SmedChart、EnergyLoadChart
  - 仍留在組件庫的通用計算：AQL 抽樣（`aqlNormalPlan`、`aqlVerdict`…）、MRP（`mrpExplode`）、FMEA（`fmeaRpn`、`fmeaActionPriority`…）；
    `fitTransform` / `zoomAt` / `clampPan` / `ViewTransform` 改由 `shared/viewTransform` 提供（匯出名稱不變）
  - 已經複製到其他專案的版本不受影響，只是之後不會再從這裡同步更新
- **移除舊的非 Chpt 元件與 `@/components/common` 入口**：`CodeBlock`、`CommonTable`、`CommonTooltip`、`DraggableModal`、
  `FilterBar`、`FilterDropdown`、`FilterSelect`、`TagFilterDropdown`、`HeaderLogoutButton`、`ModalDock`、`PageSwitcher`、
  `Pagination`、`PaginationControls`、`SimpleDarkModeToggle`、`TabNavigation`，別名 `FixedTable`、`ExcelEditor`、
  `ExcelExporter`、`ExcelUploader`，以及 `@/components/common`（相容 facade）。它們原本都只是轉發給 Chpt 元件的薄包裝、
  開發模式下會印棄用警告。改用對應的 Chpt 元件即可，對照表見 README 的「舊元件遷移對照表」；
  `npm run check:legacy` 隨之移除（`verify` 與 CI 不再執行）。`warnDeprecated()` 保留，供之後的棄用使用。
- **內建文字的 prop 預設值改為 `undefined`**（多語系）：原本寫死中文預設值的 prop —— 例如 ChptPopconfirm 的
  `message` / `confirmText` / `cancelText`、ChptTransfer 的 `titles` / `buttonTexts`、ChptUpload 的 `buttonText`、
  各圖表的 `emptyText`、GanttChart 的 `statuses`、StateTimeline 的 `states`、ParetoChart 的各種 label ——
  預設改為不傳，沒傳時取語系。**畫面上的繁中文字不變**；只有「讀 props 預設值」的程式會看到差異
  （例如測試裡斷言 `wrapper.props('confirmText') === '確定'`）。
- **`useConfirm()` 佇列項目**：`ConfirmRequest` 的 `confirmText` / `cancelText` 沒傳時是 `undefined`，
  由 ChptConfirmHost 依語系決定。只有自己實作 Host 的專案需要調整。

- **移除沒有作用的 props**：ChptExcelExporter 的 `rawData`、EnterprisePareto 的 `highlightMode` 與
  `customRenderers`，連同型別 `ParetoHighlightMode`、`ParetoCustomRenderers`。這三個 props 從來沒被元件使用，
  傳了也不會有任何效果。請從呼叫端拿掉 —— 不拿掉不會報錯，但值會被當成一般 HTML 屬性掛在元件最外層
  （例如 `rawdata="[object Object],…"`，資料量大時字串很長）；從 `@/components/library` import 那兩個型別的
  TypeScript 程式會編譯失敗。

- **ChptExcelEditor**：`modelValue` 與 `ref.getData()` 改為依列位置輸出 —— 第 i 個元素就是第 i+1 列，
  中間（含開頭）的空白列是 `{}`，最後一列有內容之後的空白列不輸出。原本會跳過空白列，往返後資料換列。
  逐筆處理資料的程式要略過 `{}`。（#26）
- **EnterpriseHeatmap**：`chart-ready` 只在第一次畫完時發；之後每次重畫改發新的 `chart-rendered`。
  原本每次重畫都發 `chart-ready`。靠它偵測「重畫完成」的程式請改聽 `chart-rendered`。（#26）
- **ChptTable**：資料更新（即時同步、改某一列）時保留目前頁碼，只在頁數變少時拉回最後一頁。
  原本資料一變就回到第 1 頁。要從頭看時呼叫 `ref.resetPage()`。（#20）
- **ChptExcelEditor**：`modelValue` 成為完全受控 —— 父層傳入不同的資料或 `[]` 時，編輯器會換掉內容並清空復原紀錄。
  原本只在工作表是空的時候才載入。（#25）

### 新增

- **其他專案可以用 Git submodule 引用組件庫，各自決定用哪一版**，直接打包這裡的原始碼，不用發佈成 npm 套件。步驟在 README「給其他專案用」：
  - 加上 `vite.plugin.js`、`tailwind.preset.js` 兩個設定，就從 `@ui` 引入元件、圖表和共用函式。Tailwind 原有的 class 一個值都不變，專案原本的畫面照舊。
  - 主入口只需要 `vue`、`d3`。Excel、Gerber、日期選擇器、富文字、QR Code、相機掃碼各有自己的入口（`@ui/excel`、`@ui/date-picker`…），有用到才要裝那個套件。
  - 換版本用一個指令：看後來出了哪些版本、改了什麼；升級、退版以前先比對需要的套件有沒有裝，沒裝就先不換；`check` 列出專案的設定少了哪一行。
  - 只載入用到的元件，打包也只留用到的；沒有 TypeScript 的專案也能用，有的讀得到每個 prop 的型別。
- **`ChptTable` 可以只列出資料**：`:searchable="false"`、`:paginated="false"`、`:sortable="false"` 各自關掉搜尋框、分頁、排序，三個都關就只剩表格，適合取代專案原本的簡單表格。沒寫的照舊都有。
  - 以前搜尋框和分頁一定會有，只有 7 筆也分成兩頁。關掉分頁時全選就是全部、合計也是全部。
  - 只有某幾欄要排序：表格寫 `:sortable="false"`，那幾欄寫 `sortable: true`。
- **四個元件的 Props 型別可以直接引入**：`ChptKanbanProps`、`ChptListProps`、`ChptVirtualListProps`、`ChptExportMenuProps`。
- **`ChptExcelEditor` 整列、整欄插到別的列中間**：複製或剪下整列，到要插入的那一列按右鍵，選「在上方插入剪下的 3 列」，不用另外設定。原本的往下推，不會被蓋掉；剪下的，原本那幾列就拿掉。合計的範圍、別的公式都跟著，算一步。以前要先插入空的幾列、貼上，再回去刪掉原本的。
- **`ChptExcelEditor` 的 `ROW()`、`COLUMN()` 可以不給引數**：是公式自己那一格，`=ROW()-1` 就是第幾筆，插入、刪除列也跟著變。「fx」裡也有。以前顯示成打的那段字。
- **`ChptExcelEditor` 的右鍵選單**：在格子、欄列標題、工作表頁籤上按右鍵，不用另外設定。以前是瀏覽器自己的選單：
  - 格子上是剪下、複製、貼上、只貼上值、插入、刪除、清除內容、清除格式、合併、凍結。按在選好的範圍裡，就是對整個範圍；按在外面的，先選過去。選了整欄只有欄的，選了整列只有列的，還可以插在右邊、下面，或把欄寬、列高恢復成照內容。
  - 工作表頁籤上是重新命名、複製一張、往左移、往右移、刪除。複製出來的，公式、格式、欄寬、凍結都一樣，之後各改各的；換順序不影響別張的公式。以前不能複製，也不能換順序。
  - 鍵盤按 Shift + F10 或選單鍵，開在作用中那一格旁邊，關掉之後回到那一格接著打。手指是按住不放；按在選好的範圍裡，範圍留著。
  - 唯讀時只有複製、凍結。不要的話用 `:context-menu="false"`；要用自己的，再在外面包一層 `ChptContextMenu`。
- **`ChptTable` 每一欄可以自己篩選**：加上 `filterable`，欄名旁多一個漏斗，跟 Excel 一樣按了篩那一欄：
  - 文字列出現有的每一個值讓人勾，旁邊是有幾列，超過 8 個可以搜尋；數字填最小和最大，日期填從哪天到哪天。勾了、打了馬上看得到結果和符合幾筆，不用按確定。以前只有一個搜尋框，「只看待料」「數量一千以上」「這個月要交的」要自己在表格外面做。
  - 正在篩的條件列在表格上方，可以一個一個取消，欄位藏起來了也看得到；自己列的話用 `:filter-summary="false"` 關掉。總筆數、合計列照篩選後的算。
  - 整欄是數字、日期還是文字，看全部的資料決定。想換一種，在欄位寫 `filterable: 'list'`（勾選）、`'range'`（範圍）、`'text'`（包含哪些字），不要的寫 `false`；代碼要顯示成別的名稱、要固定順序時給 `filterOptions`。
  - 用 `v-model:filters` 拿到條件，也可以從外面設定：`{ status: ['hold', null], qty: { from: 1000 } }`，`null` 是沒有資料的。`ref.clearFilters()` 全部取消。
  - 伺服器端（`remote`）的條件在 `change` 的 `filters` 裡，`reason` 是 `'filter'`；要打字的等打完才送，不會每打一個字查一次。
  - 用鍵盤：Tab 到漏斗，按 Enter 或 Alt + ↓ 打開，↑↓ 選、空白鍵勾，Esc 關掉、回到漏斗；剩幾筆螢幕閱讀器會唸。
- **`ChptExcelEditor` 只貼上值**：按 Ctrl + Shift + V（Mac 是 ⌘ + ⇧ + V，Safari 是 ⌥ + ⇧ + ⌘ + V），或從右鍵選單選。公式換成複製當時算好的結果，格式照貼到的那一格；日期會帶著日期的格式，不會變成一串數字。以前按這幾個鍵，公式、格式還是一起貼。
- **`ChptExcelEditor` 選好幾格，下面就看得到平均值、項目個數、加總**，不用為了看一眼先寫一條公式，也不用另外設定：
  - 拖的時候就跟著算，按一下複製那個數字。跟 `=SUM()` 看的一樣：文字、公式算出來的文字不加；裡面有錯誤值時不寫加總，說有幾格。
  - 用鍵盤選的，螢幕閱讀器唸「A1:A4，平均值 2.5，項目個數 4，加總 10」。以前選到哪裡、加起來多少都不會唸。
  - 要看最大值、最小值、數字個數，用 `summary` 指定，例如 `:summary="['sum', 'max']"`；`:summary="false"` 不顯示。工具列和頁籤都藏起來的，預設也不顯示。
- **`ChptExcelEditor` 一鍵加總**：工具列的 Σ，或按 Alt + =（Mac 是 ⌥ + =），不用另外設定：
  - 上面連著的數字就帶進來、框起來，沒有的話看左邊；再按一次或按 Enter 收下，不對的話拖別的範圍換掉。小計加過的不會再加一次，緊接在小計下面的只加小計。
  - 選了一塊的，每一欄、每一列的結果直接寫在空著的那一列、那一欄；都有內容時寫在下面。算一步，按一次復原就回來。
  - 用「fx」選 `AVERAGE`、`MAX`、`MIN`、`COUNT` 這些算一串數字的，也一樣先帶入範圍。以前只有 `=AVERAGE(`，範圍要自己打。
- **`ChptExcelEditor` 在左上角的名稱框打位址，跳過去**：`B200`、`A1:C20`、`D:D`、`銷售!A1`，按 Enter 就到了，也選起來了；按 Ctrl + G 跳到名稱框。以前那一格只能看。用程式是 `ref.goTo('B200')`，沒有那一格時傳回 `false`。
- **`ChptExcelEditor` 打公式時，點格子就帶入位址**，不用自己看是哪一格、打 `B2`，也不用另外設定：
  - 打到 `=`、`(`、`,`、`+` 這些後面時，點一格就放進公式，再點別格是換掉；拖過去是範圍，按著 Shift 點是連過去，按著 Ctrl（⌘）點是再加一個。格子裡、公式列都可以。以前一點別的格子，打到一半的公式就寫進去了，還顯示成 `=SUM(`。
  - 點欄、列標題是整欄、整列（`D:D`、`3:3`）。點別張工作表的格子會帶上工作表的名稱，打完按 Enter 回到原本那一格。
  - 用鍵盤：選好格子直接打 `=`，接著按方向鍵選格子，按著 Shift 是範圍，選到哪一格螢幕閱讀器會唸；按 F2 換成移動游標。用手指：點一下是一格，按住一下再拖是範圍。
  - 公式用到的格子用不同的顏色框出來；平常點一下公式列就看得到，唯讀的也會。
  - 公式打完了（`=A1`、`=SUM(A1:A4)`）、不是公式的，點別的格子照舊是收下、選過去。
- **`ChptExcelEditor` 有自己的尋找與取代**，不用另外設定。按 Ctrl + F 尋找（Mac 也可以按 ⌘ + F）、Ctrl + H 取代，或工具列的 🔍：
  - 邊打邊標出來，走到第一格，旁邊寫「2 / 286」。Enter 下一格、Shift + Enter 上一格，焦點在表格上時按 F3、Shift + F3；Esc 關掉。不分大小寫、全形半形，`*`、`?` 就是那個字，不是萬用字元。
  - 上千列一樣馬上找到，沒畫出來的也找得到；以前是瀏覽器的搜尋，要先把每一列畫出來，兩千列等一兩秒。在尋找列裡再按一次 Ctrl + F 是瀏覽器的搜尋，頁面上別的地方也找得到。
  - 選了好幾格時只找裡面的，按一下改成整張找。找的是看到的結果，按「公式」才找公式本身；還可以選「整格都是這個字」「大小寫、全形半形要一樣」。
  - 「取代」一格一格換，「全部取代」算一步，旁邊就有「復原」。公式的結果、格式才有的字（`1,234` 的逗號）換不掉，會寫有幾格沒換。唯讀時只能找。
  - 程式呼叫 `ref.find('LOT-2412')`，例如從別的清單點一批跳過來；不給字就只打開。
- **`ChptConfigProvider` 的 `render-all`**：很長的清單、選單、樹每一列都畫出來，畫面外的也在 DOM 裡。用真的瀏覽器做自動化測試、要找畫面外的某一列時打開；平常不用，見下方「變更」的「清單、選單、樹很長時不再卡住」。
- **`ChptDrawer` 可以用 `open()`、`close()` 打開、關閉**：跟 `ChptModal` 一樣，不用另外準備一個變數。
- **`useOverlayTarget()` 自己寫的對話框，看板全螢幕時也看得到**：用 `<Teleport>` 寫的浮層，`to` 不要寫死 `body`，改用它的值。平常就是 `body`；有元素全螢幕時放進那個元素裡，離開時搬回來，焦點、打到一半的字、捲到哪裡都留著。
  組件庫的元件都已經有了，見下方「修正」。用法與示範見〈主題與工具元件〉的「全螢幕」。
- **`v-stay-in-view` 浮出的選單不會被切掉**：自己寫了跟著按鈕浮出來的選單、篩選、說明卡，會放在表格、對話框、有圓角的卡片裡時加上。
  下面放不下就換到上面，左右超出就移回來，兩邊都放不下就縮矮、自己捲；外面的框會切到時，畫在整頁的最上面、跟著按鈕走。位置照樣用 class 寫，放得下就不會動；元素留在原來的地方，不用搬到 `<body>`。跟欄位一樣寬的加 `.full`。
- **`v-top-layer` 對話框、訊息不會被選單蓋住**：自己用 `<Teleport>` 放到 `<body>` 的加上。從上面那種選單裡打開對話框時，`z-index` 再大也蓋不過選單，加了才會一起到最上面。
  組件庫的元件都已經有了，見下方「修正」。用法與示範見〈主題與工具元件〉的「浮出的選單不會被切掉」。
- **`ChptPopover` 的內容可以加 `data-fill`**：裡面有自己捲的清單時，加在內容最外面那一層。畫面太矮時只有清單變矮，標題與按鈕留著，不會有兩條捲軸。
- **`isShortcut(event)` 瀏覽器的快捷鍵不要攔**：自己寫的按鍵處理，最前面先問一次。按著 Ctrl、⌘、Alt 時，`event.key` 跟單獨按那個鍵一樣，不分開的話，全選（Ctrl + A）會被當成 a、上一頁（Alt + ←）會被當成 ←。
  組件庫的元件都已經分開了，見下方「修正」。用法見〈主題與工具元件〉的「打字不會被打斷」與〈最佳實踐：無障礙〉。
- **`v-uncover-focus` 固定的表頭不蓋住焦點**：自己寫的頁面有固定住的表頭、首欄、頁首、底部按鈕列時加上。用鍵盤走到被它們蓋住的按鈕、輸入框，會捲到看得到的地方；用滑鼠、手指點的不會捲。
  加在會捲的那一層（管裡面固定的），或固定的那一列上（管它自己）；`v-uncover-focus="false"` 不管。組件庫的表格、頁首、底部按鈕列都已經有了，見下方「變更」。用法與示範見〈主題與工具元件〉。
- **`.focus-cover` 不會被內容蓋住的焦點框**：跟著 `tokensPlugin` 一起提供的 class。會捲的框、滿版的圖片，畫在裡面的焦點框會被內容蓋住；
  在它後面接一個 `<span class="focus-cover" aria-hidden="true"></span>`，框就畫在最上面。寫法見 `docs/DESIGN_SYSTEM.md` 的「鍵盤與焦點」。
- **`v-tap-guard` 連點兩下不按錯**：自己寫的按鈕按了之後，同一個位置會換成別的東西（刪除一筆後面的往上補、「上鎖」換成「解鎖」）時加上，戴手套多點的那一下不會按到剛換上來的。
  `v-tap-guard.text` 是同一顆按鈕換了字也算；`v-tap-guard="false"` 是本來就會一個接一個按的。頁面呼叫過 `useKeepFocus()` 的整頁都有了，不用再加。
- **`AS_TYPED`／`useNumberKeyboard()`／`v-above-keyboard` 手機的螢幕鍵盤**：給自己寫的輸入框與對話框用。
  - `v-bind="AS_TYPED"`：編號、代碼打什麼就是什麼，不自動大寫、不換成字典裡的字。
  - `useNumberKeyboard(() => ({ negative, decimal }))`：綁到 `inputmode`，可能是負的數字才打得出負號（iPhone 的數字鍵盤沒有）。
  - `v-above-keyboard`：`position: fixed` 的對話框，鍵盤打開時縮到鍵盤上面，「確定」才按得到。
  - 用法與示範見〈主題與工具元件〉，原因見〈最佳實踐：在手機上打字、連點〉。
- **`ChptInput` 的 `code`**：料號、序號、工號這類照打的編號加上，手機鍵盤不會改字。**`ChptInputNumber` 的 `signed`**：會有負數、又沒有設 `min` 的加上。
- **`touch-target` / `no-hover:` / `pointer-coarse:` 自己寫的按鈕，手指也按得到**：跟著 `tokensPlugin` 一起提供的 Tailwind class。
  - `touch-target`（24px）、`touch-target-sm`／`-md`／`-lg`（32／40／48px）：畫面上看起來一樣大，用手指時能按的範圍往外多一圈。`touch-target-y-*` 只加高度，給左右貼得很近的按鈕。
  - `no-hover:`：沒有滑鼠的裝置才套用，讓滑過才出現的東西一直看得到（`no-hover:opacity-100`）。`pointer-coarse:`：用手指操作時才套用。
  - `sr-only-parent`：裡面有 `sr-only` 的那一層加上，藏起來的 checkbox 得到焦點時頁面才不會捲走。`w-control-xs`～`w-control-xl`：跟 `h-control-*` 同一組的寬度。
  - 用法見〈最佳實踐：沒有滑鼠也看得到、點得到〉。
- **v-value / v-live / isImeKey 打字不會被打斷**：頁面上自己寫的 `<input>`、`<textarea>`，用注音、拼音打字時選好之前的每一步也會觸發 `@input`，選字按的 Enter 也會觸發 `@keydown.enter`；
  畫面一更新，`:value` 會把打到一半的字改回去。用 `v-value` 取代 `:value`（離開才收的用 `v-value.lazy`）、`v-model` 的加上 `v-live`，按鍵先用 `isImeKey(event)` 跳過輸入法在用的；
  按鍵掛在清單、卡片外層時用 `isInnerKey(event)` 讓給裡面的輸入框與按鈕。組件庫的元件與範例都已經處理好了，見下方「變更」。
- **useKeepFocus / v-disabled 焦點不會不見**：頁面上自己寫的「刪除」「開始」「送出」，按了之後自己不見或停用時，瀏覽器會把焦點丟掉，用鍵盤的人看不出現在在哪裡，
  螢幕閱讀器回到頁首。頁面裡呼叫一次 `useKeepFocus()`，焦點就交給原本位置上的那一個；自己寫的 `<button>`、`<input>` 用 `v-disabled` 取代 `:disabled`。
  組件庫的元件與範例都已經處理好了，見下方「變更」。
- **TornadoChart 龍捲風圖 / tornado**（charts）：單因子敏感度分析。每列一個輸入變數，畫出它單獨調到偏低、偏高時結果落在哪裡，
  依擺幅由大到小排；標題列寫出前三項占總擺幅的比例，給 `target`（損益兩平、規格）時標出單獨變動就可能越過目標的變數。
  滑過顯示輸入值與結果差，點一列選取（`v-model:selected`），`limit` 收合影響小的項目；鍵盤 ↑ ↓ 逐項、Enter 選取。
- **EventDropChart 事件時間軸 / eventDrop**（charts）：依來源分列畫出每筆事件（警報、停機、換線），上方密度條標出最密集的時段。
  在密度條或主圖拖曳框選放大（`v-model:range`），點密度條的一根放大到那一段；圖例可隱藏類型，滑過顯示時間與距上一筆的間隔，
  點事件選取（`v-model:selected`）；鍵盤 ← → 逐筆、↑ ↓ 換列、+ − 縮放、0 顯示全部。
- **EcdfChart 累積分布圖 / ecdf**（charts）：每組一條階梯線，縱軸是 ≤ 該數值的比例，不用分箱也能直接讀出中位數、幾成低於規格；
  附 DKW 信賴帶，兩組時做 Kolmogorov–Smirnov 檢定並標出差距最大的位置（三組以上時拿強調的組對其餘）。`spec-limits` 寫出各組實際低於、超出規格的比例；
  滑過顯示各組在游標位置的累積比例，點圖面固定一條數值線（`v-model:probe`），點圖例強調一組（`v-model:selected`）；鍵盤 ← → 沿數值移動、↑ ↓ 換組。
- **MarginalScatterChart 邊際分布散佈圖 / marginalScatter**（charts）：散佈圖加上方與右側的直方圖。在圖上拖曳框選（`v-model:brush`），
  兩側直方圖標出框選點的分布，標題列寫出框選點數、平均與相關係數；滑過直方圖的一箱會強調那一箱的點，點一下把那一箱設成框選範圍。
  附整體的相關係數與 p 值、迴歸線；點一點選取（`v-model:selected`），分組上色可點圖例強調；鍵盤 ← → 依 X、↑ ↓ 依 Y 逐點。
- **BlandAltmanChart 一致性分析圖 / blandAltman**（charts）：比較兩種量測方法（新舊量具、兩台設備、兩位檢驗員）是否可互換；
  橫軸是兩者平均、縱軸是差值，畫出偏差與一致性界限（偏差 ± 1.96 SD）及各自的信賴區間；偏差顯著不為 0 時標示系統性偏差，
  差值隨量測大小變化時標示比例偏差（可畫迴歸線）。`acceptable-limit` 畫出可接受誤差帶並算出落在裡面的比例；`mode="percent"` 以百分比表示差值。
  點一點選取（`v-model:selected`），`group-field` 依分組上色並可點圖例強調；鍵盤 ← → 依平均逐點、n / p 跳到界限外的點。
- **RadialHeatmapChart 環狀熱度圖 / radialHeatmap**（charts）：圈 × 扇區（例如星期 × 24 小時）的熱度圖，看警報、停機集中的時段；
  資料可給明細（計算筆數）或彙總值（sum / mean / max）。標題列寫出最高的一格，中心顯示滑過的格子或合計；
  點一格選取（`v-model:selected`），點圈按鈕或扇區標籤強調整圈或整個時段並寫出合計，色階圖例點一級只看那一級；鍵盤 ← → 換扇區、↑ ↓ 換圈。
- **SurvivalChart 存活曲線 / survival**（charts）：Kaplan–Meier 存活曲線，正確處理還沒故障就結束觀察（設限）的個體；
  階梯曲線加信賴帶（Greenwood、log-log 轉換），設限畫成短直線，50% 虛線標出中位壽命；兩組以上時標題列寫出 log-rank 檢定的 p 值。
  滑過顯示各組在該時間的存活比例與仍在觀察的數量，點一下固定時間線（`v-model:probe-time`）；點圖例強調一組（`v-model:selected`）。
- **StackedAreaChart 堆疊面積圖 / stackedArea**（charts）：`mode` 可選數量、佔比、流線圖；點圖例顯示或隱藏系列（`v-model:hidden`），
  點一塊面積強調該系列（`v-model:selected`）並寫出平均佔比與佔比最高的期；滑過顯示十字線與各系列數值、佔比與合計。
- **DendrogramChart 樹狀分群圖 / dendrogram**（charts）：每個項目一組數值，階層分群成一棵樹，找出行為相似的機台、參數相近的批次。
  預設先標準化各欄位；距離可選歐氏距離或 1 − 相關係數，合併方式可選平均、最遠、最近。`clusters` 指定群數或 `v-model:cut-height` 指定切的距離，
  點或拖曳距離軸移動切線、標題列 − ＋ 調整群數；滑過樹枝看合併距離與成員，滑過一列看所屬群、最相近的項目與原始數值；點一列選取（`v-model:selected`）並加粗到樹根的路徑。
- **FanChart 分位數帶狀圖 / fanChart**（charts）：每期中位數一條線，外面一層層分位數帶（預設 P5–P95、P25–P75）；
  可由每期原始樣本計算或直接給分位數欄位。疊上實際值，跑出最外層帶的期以紅點標出並計數；`forecast-start` 之後打底標成預測；
  滑過顯示十字線與該期各層範圍，點一期選取（`v-model:selected`），← → 換期。
- **ForestPlotChart 信賴區間圖 / forestPlot**（charts）：每組一列，平均值（方塊，大小依樣本數）與信賴區間，跟目標比較；
  區間整段在目標之上或之下才算顯著不同。可直接給平均與上下限，或給原始樣本（`samples-field`）用 t 分配計算。
  依「越高越好 / 越低越好」為顯著的組上色，標題列寫出各狀態的組數；點一列選取（`v-model:selected`），↑ ↓ 換列。
- **CandlestickChart 高低圖 / candlestick**（charts）：每期一根（開、高、低、收），收高於開實心、低於開空心；
  可由原始量測依期別彙總（`mode="series"`）。超出管制上下限的期別以紅色標出並計數，可畫收值移動平均與目標線；
  滑過一期顯示十字線與開高低收、振幅、較前期變化，點一期選取（`v-model:selected`），← → 換期。
- **CyclePlotChart 週期子序列圖 / cyclePlot**（charts）：時間序列依週期內的位置分組（一月～十二月、週一～週日），
  每組一小段折線（跨年的變化）加一條平均線，同時看出季節性與各月自己的趨勢。標題列寫出平均最高 / 最低的組，最新一期實心強調；
  滑過一點，同一期在所有組一起放大。點一組選取（`v-model:selected`），← → 逐點、↑ ↓ 跳到相鄰組的同一期。
- **ScatterMatrixChart 散佈圖矩陣 / scatterMatrix**（charts）：多個參數兩兩比較，下三角散佈圖、上三角相關係數、對角線分布；
  標題列寫出相關最強的一對。在任一張散佈圖上拖曳框選（`v-model:brush`），選到的列在所有格子與分布同時強調（連動篩選）；
  滑過一點，同一列在所有格子一起放大。點上三角或鍵盤 Enter 送出 `pair-click`。
- **TernaryChart 三元圖 / ternary**（charts）：三個成分加起來是 100% 時，一筆資料畫成三角形裡的一點，
  越靠近哪個頂點那個成分越多（各機台運轉 / 待機 / 停機、三種不良原因佔比）。可畫區域（某成分 ≥ 門檻）並在標題列統計落點數、
  可畫各群組平均；滑過一點畫出三條讀數輔助線。圖例隱藏群組（`v-model:hidden-groups`）、點一下選取（`v-model:selected`），
  方向鍵往該方向移到最近的點。
- **VariwideChart 寬度可變長條圖 / variwide**（charts）：高度是比率、寬度是量，面積就是實際影響
  （不良率 × 產量 ＝ 不良數）。可畫目標線（超標的長條改警示色，標題列顯示超標項目佔總量多少）與加權平均線，
  可依比率、量或面積排序；提示框列出比率、量與佔比、面積與佔比。點一下選取（`v-model:selected`），← → 逐條查看。
- **StackedBarChart 堆疊長條圖 / stackedBar**（charts）：一個類別一根長條、系列往上疊（負值往下），
  同一份資料可切換 stacked（合計與組成）、percent（組成比例）、grouped（並排比較）。圖例點擊隱藏 / 顯示系列
  （`v-model:hidden-series`）、滑過圖例強調該系列；滑過任一段整欄打底，提示框列出該類別所有系列與合計。
  點一段選取（`v-model:selected`），← → 換類別、↑ ↓ 換系列。
- **DotPlotChart 點圖 / dotPlot**（charts）：一列一個類別、每個系列一個點畫在同一條數值軸上，點之間連線表示差距
  （各線三班不良率、今年 vs 去年）。可依差距、最大值、最小值或某系列排序，可畫參考線；標題旁列出差距最大的列。
  圖例隱藏系列、點一列選取（`v-model:selected`），↑ ↓ 換列、← → 在點之間移動。
- **RadialBarChart 環形長條圖 / radialBar**（charts）：每個項目一圈、沿圓周畫到「數值 / 最大值」，目標畫成刻度；
  有目標時依達成率上色（達標 / 接近 / 未達，附 ✓ ! ✕ 與文字），中央顯示達標項目數、滑過換成那一圈。
  名稱放在 270° 的缺口裡，整圈或起點不在 12 點鐘時改用下方圖例；半圓自動裁掉用不到的高度。
  掛載時每圈長出來（減少動態時不播）。點擊選取（`v-model:selected`），↑ ↓ 逐圈。
- **PunchCardChart 打卡圖 / punchCard**（charts）：兩個類別軸交叉成格子，每格一個圓、面積和數值成正比
  （星期 × 小時、機台 × 不良類別），右側與下方附每列、每欄合計長條。欄是數字時自動排序、欄名太密時隔幾個寫一個；
  滑過時整列整欄打底、合計長條跟著強調。點格子選取（`v-model:selected`），方向鍵在格子間移動。
- **SlopeChart 斜率圖 / slope**（charts）：每個項目在「前期」「本期」兩條直軸上各一點、連成一條線，一眼看出誰進步誰退步。
  `higherIsBetter` 決定改善 / 惡化的顏色（也可設 `false` 給不良率、工時，或 `null` 不分好壞），`flatThreshold` 以內算持平。
  兩側標籤擠在一起時自動推開並畫引線；圖例可隱藏上升 / 下降 / 持平；點線選取（`v-model:selected`，可複選）。
  ↑ ↓ 逐項、Enter 選取。工具函式 `slopeItems`、`spreadLabels`。
- **IcicleChart 冰柱圖 / icicle**（charts）：階層資料一層一欄、由左往右拆開，矩形高度和數值成正比。點矩形放大到那一層
  （`v-model:focus-path`，平滑動畫，減少動態時直接跳），點最左欄或麵包屑回上層；一次最多 `levels` 欄，窄螢幕兩欄。
  滑過強調祖先與子孫。← → 換層、↑ ↓ 同欄移動、Enter 放大、Esc 回上一層。工具函式 `icicleLayout`、`icicleStep`。
- **HexbinChart 六角密度圖 / hexbin**（charts）：上萬筆量測把平面切成六角格、數每格點數，顏色深淺表示密度（sqrt / linear / log 色階，
  或用 `colorRange` 自訂）。滑過看點數、佔比與範圍，色階上標出位置；點一格選取（`v-model:selected-bin`）並畫出格子裡的點，
  `bin-click` 帶出原始資料。方向鍵移到相鄰格、Home 跳到最密的一格。工具函式 `hexbinPixels`、`hexBinOf`。
- **CirclePackChart 圓堆積圖 / circlePack**（charts）：階層資料每個節點一個圓、子節點裝在父節點裡；點圓放大進去
  （`v-model:focus-path`，平滑縮放，減少動態時直接跳），麵包屑回上層，點最內層發 `node-click`。
  ← → 同層切換、Enter 放大、Esc 回上一層。工具函式 `packLayout`、`findPackNode`。
- **ChordDiagram 和弦圖 / chord**（charts）：一群對象彼此之間的流量（站別間不良品轉送、部門互相支援），外圈弧長是總量、
  弦的寬度是兩者之間的量；`directed` 時弦帶箭頭並分流出／流入。點一段弧鎖定（`v-model:selected`）只亮它的弦，
  tooltip 列出前幾大往來對象；← → 換對象、↓ ↑ 逐條弦、Enter 選取、Esc 取消。工具函式 `chordMatrix`、`chordGroupStats`。
- **TimeSeriesChart 時間序列圖 / timeSeries**（charts）：多條線隨時間變化，折線、面積、堆疊、百分比四種模式與直線、平滑、階梯線形；
  十字線對齊時間點、tooltip 列出所有線（堆疊時含合計），拖曳框選放大（`zoom-change`、`resetZoom()`），
  圖例切換（`v-model:hidden-series`）、參考線與事件標記，缺值處線斷開。← → 逐點、↑ ↓ 換線、Enter 發 `point-click`。
  工具函式 `normalizeSeries`、`stackBands`、`zoomSlice`。
- **PolarAreaChart 玫瑰圖 / polarArea**（charts）：有循環的類別（24 小時、星期、月份）每段等角度、依數值往外伸，
  半徑預設平方根刻度（面積與數值成正比）；可依組堆疊，圖例切換組別（`v-model:hidden-groups`）、平均線。
  滑過看 tooltip、方向鍵逐段（循環）、Enter 發 `sector-click`。工具函式 `polarAreaSectors`、`polarRadius`。
- **DivergingBarChart 發散長條圖 / divergingBar**（charts）：李克特量表問卷，負面往左、正面往右，中立可跨中線或另欄，比例或數量模式。
  點圖例依該級比例排序（列平移動畫，`sort-change`），滑過圖例只亮那一級；↑ ↓ 換列、← → 換級、Enter 發 `segment-click`。
  工具函式 `divergingRows`、`sortDivergingRows`。
- **BeeswarmChart 蜂群圖 / beeswarm**（charts）：每一筆量測畫成一個點、依組別排開不重疊，畫出中位數、平均與規格線，
  超出規格的點用警示色加外框；點太多時自動縮小。滑過看 tooltip、方向鍵逐點移動（← → 組內、↑ ↓ 換組）、Enter 點選，附隱藏統計表。
  工具函式 `beeswarmGroups`、`swarmOffsets`、`fitSwarm`。
- **WaffleChart 格子圖 / waffle**（charts）：10 × 10 格子表示組成或達成率（給 `total` 時未塗滿的格子是剩餘），
  最大餘數法分配格數。圖例按鈕滑過或 Tab 時只亮那一類並念出比例，點擊發 `item-click`。工具函式 `allocateCells`、`waffleItems`。
- **ChptFilterDp 濾網壓差 / filterDp**：依初始與更換壓差換算濾網負載，以線性趨勢推估更換日，並警示壓差驟降。
- **ChptTrailerSeal 貨櫃封條核對 / trailerSeal**：出貨上封登錄櫃號與一次性封條，到貨時比對櫃號、缺少或多出的封條與破損痕跡。
- **ChptThermography 紅外線熱影像巡檢 / thermography**：依 NETA 溫差表把熱點分成 4 個優先等級，可做負載換算，並追蹤修復期限。
- **ChptInsulationTest 絕緣電阻量測 / insulation**：依 IEEE 43 修正到 40°C、計算 PI 與 DAR，並與最低絕緣電阻及上次紀錄比較。
- **ChptCylinderStore 氣瓶管理 / gasCylinder**：依存放區登錄氣瓶入庫、狀態、固定與保護蓋，即時檢查不相容類別同區、超量與空瓶逾期未退。
- **ChptSafetyCross 安全十字 / safetyCross**：每天記錄當日最嚴重的安全事件，以十字形月曆呈現，並計算距上次失能傷害與需通報事件的天數。
- **ChptExtinguisherCheck 滅火器檢查 / extinguisher**：追蹤滅火器月檢、年度保養與水壓測試到期，月檢逐項確認，不合格自動停用，更換後恢復使用。
- **ChptMtbfTracker 設備故障間隔 / mtbf**：登錄設備故障停機與復機，依設備與期間計算 MTBF、MTTR 與可用率，對照目標並列出主要故障原因。
- **ChptSpillResponse 化學品洩漏應變 / spillResponse**：依危害類別與洩漏量判斷小量或大量洩漏，給出隔離半徑、防護等級與吸附材，依序完成應變步驟並記錄時間。
- **ChptSmedAnalysis 快速換模分析 / smed**：記錄換模步驟（可分段計時），區分內部／外部作業並標記可外部化，估算改善後停機時間與目標差距。
- **ChptPressureVessel 壓力容器定期檢查 / pressureVessel**：依檢查週期追蹤壓力容器、鍋爐、安全閥與壓力錶的到期與不合格停用，登錄結果後更新到期日。
- **ChptRadiationDose 輻射劑量累積 / radiationDose**：登錄人員劑量計月讀值，累計年度、五年與皮膚劑量並對照限值與調查基準。
- **ChptLoneWorker 單獨作業定時回報 / loneWorker**：單獨作業人員定時報平安，逾時寬限期後升級警報，並可一鍵求救。
- **ChptFirstAidKit 急救箱藥品效期 / firstAidKit**：標示急救箱品項缺少、即將到期與過期，產生補充清單，補充或換新後留下檢查紀錄。
- **ChptLadderSetup 梯子架設角度 / ladderSetup**：由梯長與底距算出架設角度與梯頂高出量，搭配五項現場確認判定合格並留下點檢紀錄。
- **ChptMusterRoll 緊急疏散點名 / musterRoll**：鎖定在場名單後在集合點以工號或姓名確認，未到人員依區域列出，計時並在超過目標時間時警示。
- **ChptHearingShift 聽力閾值偏移 / hearingShift**：輸入兩耳聽力圖並與基準比較 2k／3k／4k 平均，判斷閾值偏移與需記錄的聽力損失，保存每次比較結果。
- **ChptAirLeakCost 壓縮空氣洩漏成本 / airLeak**：由等效孔徑與壓力估算洩漏流量，換算空壓機耗電與每年成本，依成本排序並追蹤修復省下的金額。
- **ChptLeakTest 壓降洩漏測試 / leakTest**：由測試容積、時間與起始／結束壓力換算洩漏率（sccm），判定合格、洩漏或大漏，並統計良率。
- **ChptGroundResistance 接地電阻量測 / groundResistance**：三點電位降法 52%／62%／72% 量測，讀值穩定才有效，依接地種類上限判定，並追蹤各接地點年度到期。
- **ChptWindStop 強風停工管制 / windStop**：記錄現場風速，以 10 分鐘平均與瞬間風速判斷可作業、注意或停工，停工後需連續 10 分鐘未觸發才可復工，附最近 60 分鐘風速圖。
- **ChptStackStrength 紙箱堆疊強度 / stackStrength**：以 McKee 公式或實測值估算紙箱抗壓強度，乘上存放、溼度、堆疊方式等係數，求最多可堆層數並與計畫比較。
- **ChptHoodVelocity 局部排氣控制風速 / hoodStats**：依氣罩型式輸入多點風速，以最低值對照法規控制風速並估算排氣量，不合格點位標紅。
- **ChptEyewashCheck 洗眼器／沖淋設備檢查 / ewStatus**：列出各站檢查狀態，逐項勾選並量測水溫與流量，不合格即發出通知，逾期未檢查時提醒。
- **ChptFallClearance 墜落淨空距離 / fallClearance**：由掛點高度、繫索長度或自動捲揚式與水平偏移算出墜落所需淨空，比對實際淨空，自由落下過長或淨空不足即不合格。
- **ChptSafetyDistance 光柵安全距離 / safetyDistance**：依 ISO 13855 由反應時間、停止時間與解析度算出最小安全距離，比對實際安裝距離並反推可接受的最長停止時間。
- **ChptChemExposure 化學品暴露評估 / chemResult**：逐段登錄採樣濃度與時間，換算 8 小時時量平均並對照 PEL、STEL 與 Ceiling，可計算多種化學品的相加效應。
- **ChptRespiratorFit 呼吸防護具密合度測試 / fitOverall**：逐一填入各動作密合係數，即時算出整體密合係數並依面體類型判定，合格時記錄重測期限，輸入人員可看到有效或到期狀態。
- **ChptColdStress 寒冷作業 / coldSchedule**：依氣溫與風速算風寒溫度與凍傷風險，對照寒冷作業作息表給出每段最長作業時間，登記進出冷區、超時提醒，暖身未滿不能再進入。
- **ChptIlluminanceSurvey 照度量測 / ilEvaluate**：網格多點量測照度，算出平均、最低與均勻度並依作業類別判定，低於要求的點標紅，不符合時發出 fail。
- **ChptForkliftCapacity 堆高機負載換算 / flCapacity**：依荷重中心、揚升高度減額表與附屬具換算可用荷重，附荷重曲線，超載或揚升過高時擋下。
- **ChptFireWatch 動火後火警監視 / fwState**：動火結束後倒數監視時間，每個巡查間隔都要巡查，漏巡查提醒並需重新計時，可回報異常，時間到且巡查齊全才能結案。
- **ChptRiggingCheck 吊掛計算 / checkRig**：依吊索支數與吊角算出每支吊索受力並畫出示意圖，與吊索額定荷重、檢查有效期及吊車額定荷重比對，通過才能確認吊掛。
- **ChptVibrationExposure 手臂振動暴露 / vibExposure**：依工具振動值與扳機時間換算 A(8) 與暴露點數，顯示每項工具到行動值與限值還能用多久，超過限值時發出 over。
- **ChptSafetyObservation 安全行為觀察 / soSummary**：行為觀察卡，依類別記錄安全與不安全行為次數，有不安全行為必須寫說明，彙總各類別安全比例、回饋率與最需要加強的類別。
- **ChptBreakRelief 輪休頂班 / checkBrOut**：各站作業員輪流休息，只列出會做那一站且有空的頂班員，休息逾時提醒，同一班每人休一次，刷證可直接切換休息與回崗。
- **ChptGowningCheck 無塵室著裝 / checkGownStep**：刷證後依序完成著裝步驟，跳步驟會被擋下，洗手、風淋等計時步驟未滿時間不能完成，完成後記錄全程時間。
- **ChptGasBumpTest 氣體偵測器功能測試 / gbEvaluate**：掃偵測器序號輸入標準氣體讀值，依容許偏差與警報作動判定，列出所有偵測器的可用、待測、不合格與校正逾期狀態。
- **ChptConfinedSpace 局限空間進出管制 / checkCsEntry**：刷證進出局限空間，進入前檢查作業資格、監視人、氣體測定時效與人數上限；測定不合格且有人在內時發出撤離警示。
- **ChptLiftingIndex NIOSH 抬舉指數 / liftingIndex**：依 NIOSH 修訂抬舉公式即時算出建議重量上限與抬舉指數，列出各係數並指出最該改善的項目，可存成評估紀錄。
- **ChptPpeIssue 防護具發放 / ppeStatus**：刷員工證列出崗位應配的防護具與到期狀態，選尺寸發放；到期更換不能提早，損壞或遺失可隨時補發。
- **ChptChemStorage 化學品相容存放 / checkChemPlacement**：掃化學品條碼放入或取出儲櫃，依危害類別檢查不可同櫃的組合、櫃子允許類別與容量，並列出可以放的櫃子。
- **ChptNoiseDose 噪音暴露劑量 / noiseDose**：依各作業段落的音壓級與時間累計噪音劑量並換算八小時 TWA，標示行動值與超標，並可查在某音壓級還能停留多久。
- **ChptKaizenIdea 改善提案 / kaizenSummary**：現場人員填問題、做法與效益類別提案，主管依評分表核准給等級與獎金，再追蹤實施、結案與實際節省金額。
- **ChptHeatStress 熱危害作息 / wbgt**：由乾球、自然濕球、黑球溫度算出 WBGT，依工作負荷查出每小時作業與休息時間，超標時提醒停止作業，並列出各區域最新量測。
- **ChptFiveSAudit 5S 稽核 / fiveSTotal**：依整理、整頓、清掃、清潔、素養逐項打分，低分項目要寫缺失說明，即時算出各類與總分、等級，並和同區域上次稽核比較。
- **ChptWorkPermit 作業許可 / checkPermitIssue**：動火、侷限空間等危險作業開工前逐項確認安全措施與氣體偵測後開立許可，清單倒數有效時間，快到期與逾時都會標示並提醒。
- **ChptScrapLog 報廢登錄 / scrapTotals**：掃料號填數量與原因，依單位成本算出報廢金額，大額報廢需主管工號核准，並依金額排出報廢原因柏拉圖。
- **ChptDimWeight 材積重量測 / dimWeight**：掃箱號後帶入或輸入長寬高與實重，依承運商除數算出材積重與計費重，標示超過長度、周長或重量上限的超規件。
- **ChptNearMiss 虛驚事件回報 / nearMissSummary**：回報地點、類別、嚴重度與經過（可匿名），依嚴重度給改善期限，追蹤改善到結案並標示逾期。
- **ChptForkliftCheck 堆高機點檢 / forkliftVerdict**：掃車號、抄小時表、逐項點檢，關鍵項目不合格就停用車輛直到放行，一般項目列為待修，並提醒保養時數。
- **ChptMeterReading 抄表 / meterUsage**：掃錶頭標籤輸入讀數，依倍率與錶頭歸零算出用量，擋下讀數倒退，用量偏高要寫原因，並列出各單位合計。
- **ChptPatrolRoute 巡邏打點 / patrolProgress**：依路線順序掃描檢查點，記錄正常或異常說明，擋下跳點或標出漏掃，結束時送出漏點與異常清單。
- **ChptMoldLife 模具壽命 / moldStatus**：模具上機累計打數，接近時提醒，到保養打數或壽命上限擋下上機，完成保養後歸零。
- **ChptVisitorLog 訪客登記 / visitorSummary**：訪客入廠登記並確認安全須知，擋下重複使用的訪客證，刷證離廠，列出在廠訪客與逾時停留。
- **ChptDockQueue 月台排隊 / dockStats**：貨車報到排隊，月台空出時叫車種相符的下一台，掃車牌完成到位與離開，統計等候與裝卸時間。
- **ChptWasteLog 廢棄物登錄 / wasteTotals**：廢棄物分類秤重登錄，有害廢棄物必填聯單並擋下重複，依月份統計各類重量並在超過上限時提醒。
- **ChptAsnReceive 進料收貨 / asnLineStatus**：依出貨通知逐箱掃標籤點收，擋下不在通知上的料號與超收，標示短收、多收、破損並送出差異清單。
- **ChptSignInSheet 訓練簽到 / signInStatus**：依應到名單刷卡簽到，標示遲到與名單外人員，未到的人可以代簽，出席率即時更新。
- **ChptContainerLedger 周轉箱收發 / containerBalances**：周轉箱、棧板等可回收容器對客戶或供應商的發出與收回，列出各往來對象的在外結餘，收回超過結餘時擋下。
- **ChptTimeStudy 要素工時量測 / standardTime**：依作業要素連續量測多個循環，剔除異常值，依評比與寬放算出標準工時與建議循環數。
- **ChptRmaReceive 客退品收貨 / checkRmaReceive**：依 RMA 單掃序號或料號收貨，判斷保固、選故障現象，RMA 單上沒有的品項確認後記為非預期品。
- **ChptConsumableIssue 耗材領用 / checkIssue**：刷卡後掃描或點選耗材領用，依每人每期間配額擋下超領，可要求以舊換新。
- **ChptPalletBuild 棧板堆疊 / checkPalletCarton**：箱子逐一掃上棧板，畫出每層堆疊；擋下別張訂單、別的目的地、混料號與超重，滿板提示封板。
- **ChptSampleRetain 留樣登記 / retainStatus**：掃批號與儲位登記留樣與保存期限，依批號查樣品位置，過期列為待銷毀並記錄銷毀。
- **ChptLotMerge 併批 / checkMergeLot**：掃同料號的零星批合成一批，擋下凍結批、不同料號、日期差太多與超過容量；
  合併後日期與有效期限取最早的，保留來源批追溯。
- **ChptLockout 上鎖掛牌 / lockoutState**：維修前每位作業人員在每個能源點上鎖，確認零能量才可作業；
  只能解自己的鎖，全部解鎖才可復機。
- **ChptKitCheck 配件齊套確認 / checkKitScan**：封箱前每台依機種的配件清單逐一掃描，擋下清單外、超量與重複序號，
  齊套後換下一台；可要求先掃主機序號。
- **ChptLineClearance 清線確認 / summarizeClearance**：換線前逐區確認清空，掃到的殘留要移除後才能確認該區，
  確認後又找到殘留會讓確認失效；全部清空時送出 cleared。
- **ChptRouteInterlock 過站檢查 / checkRoute**：工站掃序號時依途程檢查，擋下跳站、前站不良與重複過站並說明原因，
  通過後判定良品或不良；顯示本站一次良率。
- **ChptShipmentCheck 出貨點交 / summarizeShipment**：依出貨單掃箱標籤累加數量，擋下不在單上的料號、重複的箱與超量，
  全部剛好到齊時送出 complete；掃錯可以移除。
- **ChptProgramCheck 程式版本確認 / compareProgram**：開工前掃機台與程式條碼，比對程式名稱與版本是否符合工單要求；
  要求改變時舊確認自動失效，全部通過時送出 ready。
- **ChptFirstArticle 首件放行 / firstArticleState**：作業員勾完自主檢查後送檢，品保刷卡核准放行或選原因退回；
  狀態由紀錄推算，線邊與品保畫面可共用，退回多次時提示升級處理。
- **ChptMaterialReturn 退料 / checkReturnQty**：掃料捲標籤、輸入剩餘數量並選退料原因，不可超過發料數量、同一捲不重複退料；
  不良等原因退到隔離區並可要求備註，列出今天的退料。
- **ChptCarrierBind 載具綁定 / checkBind**：掃治具、托盤或周轉箱後連續掃序號綁上去，有容量上限；
  一個序號只能綁在一個載具，可以整個載具或單件解綁。
- **ChptReelSplice 接料確認 / checkSplice**：上料點接新料時掃標籤確認料號一致、不是用過或過期的料捲，
  記下接料前後的料捲以便追溯；沒選上料點時依料號自動對應。
- **ChptPartReplace 維修換件 / checkNewPart**：掃產品序號、選位置、掃拆下與換上的零件序號並留下追溯紀錄；
  新零件要符合料號規則且不能是用過的序號，舊零件要和紀錄一致，可要求選維修原因。
- **ChptToolCheckout 工具借還 / summarizeTools**：刷識別證、掃工具借出，掃借出中的工具歸還並記錄良好或損壞；
  每件工具同時只借一人，可限制每人借用件數，列出借出中與逾期未還的工具。
- **ChptKanbanReplenish 看板補料 / summarizeReplenish**：線邊掃看板卡叫料、物料員掃卡結案，同一張卡不重複叫料；
  列出等待中的需求，超過補料時限標示逾期並統計平均補料時間。
- **ChptEsdCheck 靜電點檢 / esdStatus**：刷識別證後記錄手環、靜電鞋測試結果，通過後一段時間內有效，
  未通過或過期不能進站；列出今天測過的人，期限到了送出 expired。
- **ChptLotHold 批次凍結 / isLotHeld**：掃批號選原因凍結，選判定結果並經授權解除；列出凍結中的批，
  其他站用 isLotHeld 檢查同一份紀錄。
- **ChptErrorProofCheck 防呆驗證 / errorProofState**：每班開工前用 OK 與 NG 樣品驗證每個防呆裝置，
  全部通過才 ready，判錯即標示失效；狀態由紀錄與本班開始時間算出。
- **ChptLabelReprint 補印管控 / checkReprint**：補印要選原因、留紀錄；破損或印錯先掃回舊標籤作廢，
  免授權次數用完要主管授權，到上限就擋下，並帶出這一張是第幾張。
- **ChptDualVerify 雙人覆核 / compareEntries**：作業員簽名後由另一個人盲核重填、刷卡簽名，兩邊一致才完成；
  覆核人不能是本人、可限定職稱，不一致時列出兩人的值。
- **ChptBatchWeighing 配料秤重 / batchWeightStatus**：配方原料依序掃條碼確認拿對料，再秤到目標 ± 容差、讀值穩定後確認；
  支援同一容器累加秤重，進度由紀錄算出，重新整理會從下一種原料繼續。
- **ChptReworkLimit 重工次數管控 / checkRework**：掃序號顯示重工次數與每次原因，選原因記錄重工；達到上限就擋下，
  只能判報廢或由主管放行（放行人記在紀錄裡）。
- **ChptInspectionDue 巡檢時機 / inspectionStatus**：每 N 件或每 T 分鐘（先到者）抽檢一次；顯示離下一次還有多少，
  快到了、到期、逾期分級提醒並重複警報，記錄合格 / 不合格後重新起算，重新整理不會重算。
- **ChptTorqueSequence 鎖附順序與扭力 / checkTorque / torqueProgress**：工件圖上標出螺絲位置與順序，依起子送來的扭力與角度逐顆判定，
  不合格提示重鎖、超過次數整件 NG，全部合格可自動換下一件；支援個別位置規格、手動輸入與不限順序。
- **ChptNgLock 連續不良鎖機 / evaluateNgLock**：連續 N 件不良、或最近 W 件不良達 M 件就鎖機，鎖機中擋下後續判定，
  主管刷卡選原因後才解鎖；鎖機狀態由紀錄算出，重新整理不會跳過。
- **ChptEnvMonitor 溫溼度監控 / envLevel / pushEnvReading**：無塵室、冷藏庫、乾燥箱等多個感測點的大字讀值、上下限、預警範圍與走勢；
  超限或太久沒更新（斷線）會警報並重複提醒直到靜音，回到範圍內自動解除，可依嚴重程度排序。
- **ChptPutaway 上架 / 揀貨確認**：物品與儲位兩次掃描對上才算完成；上架先掃物品再掃儲位、揀貨先掃儲位再掃物品，
  放錯拿錯當場擋下並提示該去哪裡，儲位滿了可以改放別處，揀貨清單依儲位自然排序。
- **ChptLabelVerify 標籤比對 / verifyLabel**：掃描標籤上的條碼（GS1、資料識別碼前綴或正規表示式取值），
  逐欄和應有的料號、批號、數量、效期比對，全部相符 PASS、不符 FAIL 並列出差異；PASS 後可自動換下一張。
- **ChptTrayMap 穴位盤 / nextEmptyPosition**：托盤、治具、拼板、測試座的列 × 欄位置；點擊、Shift 框選、鍵盤標記狀態，
  缺穴略過，依逐列 / 逐欄 / 蛇行放到下一個空位，即時統計各狀態數量。
- **ChptProcessTimers 製程計時 / timerRemaining**：烤箱、固化、回溫等多個槽位同時計時；預設時間開始、暫停 / 繼續，
  快到時變色，時間到大聲提示並重複提醒直到靜音或取出，超時累計顯示；只存開始時間，重新整理後接回仍然正確。
- **ChptQualificationGate 上崗資格 / checkQualification**：作業員刷卡後對照工站要求的技能與證照，沒受過訓、等級不夠、
  證照過期就不能開始作業，快到期提醒；換人時出聲並朗讀原因，可接主管放行。
- **ChptCartonPack 裝箱 / packUnit**：包裝站逐一掃描序號裝箱，裝滿自動封箱（送出 `close` 列印箱標籤）並開下一箱；
  箱號依單號自動編，檢查格式與重複（標出在哪一箱），總數到了停止；尾箱手動封箱、補印、重開、移除序號。
- **ChptFifoCheck 先進先出檢查 / checkFifo**：發料、上料時掃描批號，依入庫日期（FIFO）或有效期限（FEFO）檢查是否該先用；
  跳批時列出應先用的批並可填原因強制使用，過期、品質凍結、沒有數量的批擋下；顯示建議批與可用順序。
- **ChptCountingScale 點數秤 / countPieces**：用重量算數量。取樣得到單重，數量大字顯示，目標數量還差 / 多幾個，
  單重隨數量增加自動修正；樣品太輕、重量落在兩個整數之間時警示；扣重、確認數量。
- **ChptFloorLife 暴露時間管理 / MSL_FLOOR_LIFE**：MSL 料盤、錫膏、膠水開封後的暴露時間。取出計時、收回乾燥櫃暫停、烘烤歸零，
  顯示剩多久與何時到期，快到期 / 到期變色並送出事件，到期的不能取出；操作記成事件（含人員），可當履歷。
- **ChptStockCount 盤點 / stockVariance**：依儲位清單輸入實盤數量，和帳面比對相符 / 容差內 / 盤盈 / 盤虧，進度與統計即時更新。
  掃描槍掃料號或箱碼跳到該項（或每掃 +1 逐件點數），盲盤不顯示帳面，篩選未盤與異常、匯出 CSV。
- **ChptLotSplit 拆批數量 / splitByPack / checkLotSplit**：一批拆成幾個子批。依包裝量拆（餘數放最後 / 第一批 / 平均）或平均分幾批，
  每批可手動改；合計對不上時標示並可一鍵補到最後一批，單批上限、只拆一部分、小數數量；子批號依格式自動編號。
- **useVoiceCommand 語音指令 / parseSpokenNumber**：用說的操作工站（開始、暫停、完成十二件、下一個）。指令可有多種說法，忽略空白標點與全半形，
  長的說法優先；可抓說法後的數字（含中文數字）或文字；依序比對瀏覽器的候選結果，安靜後自動接著聽。附 `createSimulatedSpeechRecognition()` 模擬。
- **useNfcReader 刷 NFC 卡 / nfcSerialToDecimal**：Android Chrome 的 Web NFC 讀卡。卡號整理成十六進位（可轉門禁常用的十進位）、NDEF 文字解碼，
  同一張卡短時間內重複感應只算一次，可寫入文字標籤；附 `createSimulatedNfcReader()` 模擬讀卡機。
- **ChptWeighStation 秤重站 / isStableSeries**：電子秤讀值大字顯示，穩定判斷（秤的 ST / US 或讀值變動）、軟體扣重、歸零事件，
  依規格判定過輕 / 合格 / 過重；穩定時記錄（可自動，拿走物品後才記下一筆），紀錄含淨重、毛重、扣重與判定。
- **ChptSerialCollector 序號收集 / checkSerial / serialsToCsv**：裝箱、出貨時逐一掃描序號。檢查格式、這一批重複、自訂規則與後端是否已用過（`exists`，可非同步），
  重複時標出原本那一筆；`target` 數量到了送出 `complete`。每筆可刪除，可複製、匯出 CSV（Excel 不會吃掉 0 開頭）、清空。
- **ChptHelpRequest 呼叫支援**：工站端的維修 / 品質 / 物料 / 班長呼叫大按鈕。呼叫後顯示等待時間，超過 `escalate-after`（可多級）變紅並送出 `escalate`；
  後端把狀態改成已回應時顯示誰正在前往，作業員按「已處理完成」結束，事件帶回應與全程時間。`confirm` 可要求按兩下才送出。
- **ChptKioskMode / useKioskMode 現場平板模式**：全螢幕、螢幕常亮，擋掉上一頁、長按 / 右鍵選單、縮放、重新整理與長按選取文字；
  離開全螢幕時蓋上「回到全螢幕」。長按角落後輸入 PIN 碼離開（可交給後端驗證），連續錯誤會鎖定。
- **ChptOrderProgress 工單進度 / productionRate**：良品 / 目標的大數字與進度條（不良另一段）、良率、剩餘、速率與預計完成時間。
  速率由數量變化自動計算最近 `window-minutes` 分鐘的每小時產出（停機時會下降），也可由 `rate` 直接給；`due-at` 判斷是否將逾期、
  `plan-rate` 判斷是否落後並標出應有進度。達到目標時報讀並送出 `complete`。另匯出 `productionRate`、`estimateFinish`、`orderStatus`。
- **ChptReasonPicker 原因代碼選擇 / filterReasons**：停機、不良、報廢、延遲原因用大按鈕點選，存統一的代碼。依 `category` 分頁籤，
  原因多時有搜尋（代碼、名稱、關鍵字，全形半形視同），最近選過的排在「常用」（`storage-key` 記在這台電腦）；`multiple` 複選、
  `hotkeys` 數字鍵 1 ~ 9 直接選；`tone` 色條、圖示與勾選標記輔助辨識，停用的代碼仍顯示但不能選。
- **ChptAuthorize 主管授權**：放行 NG 品、跳過防錯、修改鎖定參數這類要第二人確認的操作。視窗開著時主管可直接刷識別證或輸入授權碼，
  可選原因（`reasons`）與說明（`note`），`verify` 交給後端驗證並回傳授權人；發起人不能授權自己（`requester`），連續失敗 `max-attempts` 次鎖定。
  `v-model` 或 ref 的 `request({ action })` 開啟（Promise 得到結果或 null），結果帶授權人、原因、說明、方式與時間。
- **ChptLabelSheet 標籤排版列印 / paginateLabels**：料號標籤、箱貼、資產標籤用一般印表機印在整張標籤紙上。依規格（mm）排版，畫面等比例預覽，
  列印時以實際尺寸、邊界 0 輸出；內容由插槽決定，`copies` 每筆印幾份。用過的標籤紙點第一頁的格子改起始格（`v-model:start-at`），
  `offset-x` / `offset-y` 校正印表機偏移，`print-outline` 印格線對位，規格超出紙張時警告。內建 A4 3x8、2x7、3x11、2x4、4x10 與 Letter 3x10，
  另匯出 `paginateLabels`、`validateLabelSheet`、`labelPosition`、`LABEL_SHEET_PRESETS`。
- **ChptPhotoCapture 拍照存證 / compressImage**：巡檢異常、不良品、出貨裝箱「拍幾張照片附在單據上」。相機預覽加快門（預設後鏡頭，可切換），
  拍下或從相簿選的照片先縮小壓縮（預設最長邊 1600、JPEG 0.85），右下角印上拍攝時間與 `stamp-text`；`max` 張數上限，到上限自動關閉相機；
  縮圖可放大、刪除。`v-model` 為 PhotoItem[]（blob、url、檔名、尺寸、時間），上傳用 blob、完成後 `releasePhotos` 釋放網址。
  另匯出 `compressImage`、`fitWithin`、`photoStampText`、`photoFileName`。
- **useSerialPort 序列埠 / parseScaleReading**：電子秤、量規、PLC 這類序列設備直接在瀏覽器讀數值（Web Serial，Chrome / Edge）。`connect()` 讓使用者選擇並開啟，
  資料依 CR / LF 切行送給 `onLine`；`write()` 送指令；`remember` 重新整理後自動接回已授權的序列埠，`autoReconnect` 拔插後自動接回；使用者取消選擇不算錯誤，卸載時自動關閉。
  `parseScaleReading` 解析常見電子秤格式（數值、單位、穩定 / 不穩定、毛重 / 淨重，超載為 null）；`createSimulatedSerial` 產生模擬設備，開發與測試不用接實體設備。
- **useScanListener 全頁掃描監聽**：沒有輸入框的頁面（看板、領料站、出貨檢查）也能直接接收掃描槍輸入。依按鍵速度判斷，人手按鍵與輸入框內的輸入不受影響；
  判定為掃描時攔下結尾的 Enter / Tab。`endTimeout` 支援不送 Enter 的掃描槍，`prefix` / `suffix` / `requirePrefix` / `pattern` 過濾，`enabled` 可隨時開關。
  ChptScanInput 的 `captureGlobal` 改用它（行為不變）；另匯出 `normalizeScan`、`classifyKeystrokes`。
- **ChptShiftClock 班別時鐘 / useShift / resolveShift**：現在是哪一班、起訖時間、已過 / 剩餘、生產日、下一班。班別只要 `name` 與 `start`
  （與 DatePicker 的 `ShiftDef` 相同），跨午夜自動處理；有 `end` 時顯示「非上班時間」與下一班倒數。生產日預設以最早一班開始時間切日，
  夜班過午夜仍算前一天（`dayStart`、`dayNaming` 可調）。卡片與一行（`variant="inline"`）兩種外觀、`@change` 換班事件、`announce` 換班報讀；
  `useShift()` 每秒更新，`resolveShift` / `productionDate` 可算任一時刻。
- **ChptImportWizard 匯入精靈**：CSV / Excel 批次匯入的四個步驟：上傳（拖放或選檔，可下載範本）→ 對應欄位（依 key / label / `aliases` 自動對應，必填沒對應不能下一步，Excel 可切換工作表）
  → 檢查（`type` 轉型、`required`、`options`、`unique`、`validate`，錯誤標在儲存格上、列號和原始檔案對得上，可只看有問題的、下載錯誤清單、略過有問題的列）→ 完成。
  `submit` 回傳 Promise 時等它完成，丟出錯誤會顯示並可重試。CSV 自動判斷 UTF-8 / Big5 與 , ; Tab；解析邏輯（`parseCsv`、`autoMapColumns`、`validateImport`…）也可單獨使用。
- **parseGs1 GS1 條碼解析**：拆解 GS1-128 / GS1 DataMatrix 條碼的應用識別碼（GTIN、批號、效期、序號、數量、SSCC、重量…約 50 個常用 AI）。
  吃掃描槍原始字串（自動去掉 `]d2` 等符號識別碼、GS 分隔，`separator` 指定掃描槍代替 GS 的字元）與 `(01)…` 人讀格式；
  檢查 GTIN / SSCC / GLN 檢查碼、日期轉 `YYYY-MM-DD`（日 00 為月底）、`310n` 轉數值。另有 `formatGs1`、`buildGs1`、`isValidGtin`、`gs1CheckDigit`。
- **ChptColumnSettings 欄位設定 / applyColumnSettings**：勾選要顯示的欄位、拖曳把手或鍵盤（空白鍵拿起、方向鍵移動）
  調整順序、`pinnable` 時每欄可固定在左 / 右側，「重設」回到預設並報讀。設定只記 key（`{ order, hidden, fixed }`），
  用 `applyColumnSettings(columns, state)` 套到 ChptTable、ChptFixedTable 或任何表格；設定裡沒有的欄（勾選、操作欄）保持原位。
  `persistKey` 記在瀏覽器；欄位定義增減時 `normalizeColumnSettings` 自動補齊（新欄插在預設順序的前一欄後面）。
  鎖定欄一定顯示、不能拖；至少留 `minVisible` 欄。可用按鈕彈出（與 ChptTable 工具列同高）或 `inline` 直接顯示。
- **useBeep 提示音 / ChptSoundToggle**：用 Web Audio 產生的提示音，不需要音檔。內建 `ok`、`ng`、`warn`、`done`、`tap`，也可以給自訂的音
  （頻率、長度、延遲、波形）。全站共用一個 AudioContext，第一次點擊或按鍵時自動解鎖，解鎖前的提示音直接略過。靜音與音量是全站共用設定
  並存在 localStorage；`ChptSoundToggle` 放在頁首一鍵靜音（可加音量滑桿，打開時試播一聲）。`ChptScanInput` 的 `sound` 改用 useBeep，
  音色不變，但現在也受全站靜音控制。
- **ChptTallyCounter 計數器 / tallySummary**：目檢、抽檢、點數用的分類計數。大按鈕、數字鍵 1–9 對應分類（可自訂 `hotkey`），
  復原（按鈕、Ctrl+Z、Backspace，顯示退的是哪一類）、`tone: 'good'` 計入良率、`target` 進度與達成事件、歸零二次確認（`reset` 帶歸零前的次數）、
  `sound` 提示音（useBeep）。`v-model` 為 `{ [key]: 次數 }`。
- **ChptTextDiff 文字比對**：作業指導書、規格書、設定檔改版前後比對。逐行比對（Myers 演算法），修改的行再逐字標出改了哪裡（中文逐字、英數字逐單字，差太多時整行標示）；
  並排 / 合併檢視（`mode="auto"` 窄時自動合併）、只顯示變更與前後 `context` 行、上一處 / 下一處變更、忽略空白；`<del>` / `<ins>` 加上螢幕閱讀器狀態文字。
  `diffText` / `diffStats` / `diffSequence` 也可單獨使用。
- **useWebSocket 即時連線**：設備狀態、警報推播用。斷線自動重連（1、2、4… 秒，`reconnect` 設次數與上限，連上後歸零；`close()` 不重連），
  心跳 `heartbeat` 等不到回應就換新連線（不等瀏覽器很慢的關閉握手）；斷網時暫停、恢復網路馬上連，`closeWhenHidden` 讓背景分頁先斷線。
  `json` 自動解析，斷線期間 `send` 的訊息暫存後補送，物件自動 stringify；url 可以是 ref（改變時換連線），卸載時自動關閉。
  回傳 `status` / `retries` / `nextRetryAt` / `pausedBy` 方便顯示連線狀態與重連倒數；可注入自訂 `WebSocket` 類別做測試或模擬。
- **useEventSource 伺服器推播（SSE）**：長時間作業進度、報表產生、通知這類「伺服器單向推」的情境，比 WebSocket 簡單（一般 HTTP、沿用 Cookie 認證）。
  錯誤時不交給瀏覽器重連，改用自己的退避重連（1、2、4… 秒，伺服器回錯誤狀態碼時瀏覽器會直接放棄，這裡會繼續試）；
  `lastEventIdParam` 讓重連時把最後的事件 id 放進網址，伺服器可以接著送。`events` 或 `on(name, handler)` 聽具名事件，重連後自動重新掛上；
  `json` 自動解析；斷網暫停、恢復馬上連；url 可以是 ref（換網址時清掉事件 id）；卸載時自動關閉；可注入自訂 `EventSource` 類別。
- **ChptSavedViews 已存檢視 / useSavedViews**：把目前的篩選 / 排序 / 欄位設定存成有名字的檢視，一鍵套用（`apply` 事件交給父層套回）。
  狀態與檢視不同時顯示「已修改」並可儲存覆寫或還原；另存新檢視、重新命名（檢查空白與重名）、刪除、設為預設（載入時自動套用）。
  `builtin` 檢視不能改名、刪除、覆寫。操作結果禮貌報讀，刪除後焦點移到下一列。
  `useSavedViews(key, builtin)` 存在 localStorage（內建檢視以程式為準），要存到後端就接 `create` / `update` / `remove`。
- **ChptFormFooter 表單操作列**：長表單底部的「取消 / 捨棄變更 / 儲存」，預設黏在捲動容器底部，左側提示「有未儲存的變更」
  （`#status` 可換成 ChptSaveStatus）。放在 `<form>` 裡（或用 `form` 指定 id）時「儲存」是送出鈕，交給 ChptForm 驗證；
  Ctrl+S / ⌘S 在輸入框裡也能儲存。儲存中顯示「儲存中…」並用 `aria-disabled` 擋重複送出，焦點不會掉；
  「捨棄變更」先確認（ChptConfirmHost 或瀏覽器 confirm），捨棄後焦點移到「儲存」。
- **ChptPageHeader 頁首**：每一頁最上面的標題列：麵包屑、返回鈕、標題（h1–h3）與 `#extra` 狀態標籤、副標題、右側操作按鈕。
  操作按鈕用 ChptToolbar，窄螢幕放不下時收進「更多」；`back` 為 true 回上一頁、給路徑就前往（沒有 router 時是一般連結，可中鍵開新分頁），
  先送出 `back` 事件，`preventDefault()` 可自己處理。`sticky` 時捲動後黏在頂端並縮小（收起麵包屑與副標題，標題單行）；
  `document-title` 同步瀏覽器分頁標題、卸載時還原；`focus-title` 掛載時把焦點放到標題，換頁後螢幕閱讀器才知道到了新頁面。
- **ChptSaveStatus 自動儲存狀態 / useAutosave**：草稿、設定頁、長表單不用按「儲存」。停止輸入 1 秒後存、一直打字最久 10 秒也會存；
  一次只送一個請求，儲存中又改了就存完再送最新的一版，改回原值不送；失敗自動重試（間隔加倍），離線時先不送、恢復連線立刻補存；
  有沒存的變更時擋關閉頁面，元件卸載時把變更送出。ChptSaveStatus 顯示「尚未儲存 / 儲存中 / 已儲存 · 3 分鐘前 / 儲存失敗＋重試 / 離線中」，
  只報讀失敗、離線與恢復。
- **useUnsavedChanges 未儲存離開提醒**：追蹤表單資料與上次儲存時的快照（深比較，改回原值就不算變更）。
  有變更時關閉 / 重新整理分頁跳瀏覽器提醒（beforeunload）；換頁時用 useConfirm 問「離開 / 留下」（焦點在留下），
  沒掛 ChptConfirmHost 時退回 `window.confirm`；同路徑只改 query / hash 不攔、多個表單同時有變更只問一次。
  提供 `markSaved()`、`confirmLeave()`（關抽屜、切頁籤用）與 `bypass(fn)`（刪除後導頁不再詢問）。沒有變更時不掛任何監聽。
- **ChptActiveFilters 已套用的篩選**：清單上方一排「產線：SMT-1 ✕」，條件藏在下拉選單、進階篩選或網址裡時一眼看得出來。
  每個條件是一顆按鈕（名稱「移除篩選：產線 SMT-1」），`removable: false` 的條件只顯示；可移除的條件有 `clearMin` 個以上時顯示「清除全部」，`max` 之外收成「還有 N 個」。
  移除後焦點移到下一個條件（沒有就上一個、再沒有就「清除全部」），全部清掉時移到 `return-focus`（例如搜尋框），並禮貌報讀「已移除篩選」。支援 `v-model:items`。
- **ChptFileList 附件清單 / fileKind**：工單、客訴、簽核單下方已上傳的附件。依副檔名顯示類型圖示（圖片顯示縮圖）、大小、上傳者與相對時間；
  圖片按「預覽」開 ChptImageViewer 左右切換，PDF 在新分頁開啟，其他類型下載（帶原檔名）。刪除先在同一列確認再送出 `remove`，
  移除後焦點移到清單並報讀；`layout="grid"` 卡片排列；`javascript:` 這類網址不會變成連結。另匯出 `fileKind`、`fileExtension`、`isSafeFileUrl`。
- **ChptJobCenter 背景作業 / useBackgroundJobs**：匯出、批次匯入、產生報表這類長時間工作交給背景跑，使用者可以繼續操作、換頁。
  `useBackgroundJobs().start({ title, run })` 在任何元件都能用；`run({ signal, progress })` 回報 0–100 或不確定進度與說明文字。
  同時執行數量有上限（`concurrency`，預設 2）其餘排隊；取消時 signal 觸發並立刻釋放名額（run 沒理會也不卡佇列），失敗 / 取消可重試，
  已結束保留最近 `keepFinished` 筆。ChptJobCenter 是頁首按鈕：外圈顯示整體進度、徽章顯示進行中數量，面板列出各作業的狀態與進度條，
  可取消、重試、移除、清除已完成；`actions` 插槽放下載連結。完成 / 失敗時報讀。
- **ChptSpecGauge 規格量表 / specStatus**：量測值對照 LSL / 目標 / USL 的橫向量表：綠色規格內、黃色接近界限（`warnBand`，公差的比例）、紅色規格外，
  指針依判定變色、超出顯示範圍時貼邊；雙邊、單邊規格都可以。`specStatus()` 回傳 `'ok' | 'warn' | 'low' | 'high' | 'none'`，送出前的檢查共用；
  `role="img"`，名稱包含數值、判定與規格範圍。
- **ChptNotificationBell 通知中心**：頁首鈴鐺，徽章顯示未讀數（超過 `max` 顯示 99+），點開是通知清單（全部 / 未讀頁籤、相對時間、語氣圖示）。
  逐則或全部標示已讀（`read` / `read-all`，已讀狀態由父層維護）、點通知送 `select`；`item` / `empty` / `footer` 插槽。
  鈴鐺名稱含未讀數、徽章對報讀器隱藏；標示已讀後焦點移到同一則或下一則；新通知禮貌報讀（載入時既有的不報讀）。
- **ChptVerdict 判定大字**：檢驗站、測試治具的「這一件過不過」：整塊綠底 OK、紅底 NG（`variant="subtle"` 淡色底），下面一行寫原因。
  `v-model` 為 `'ok' | 'ng' | 'warn' | 'pending' | null`；改變時報讀（NG 為 assertive），`sound` 播放提示音，NG 出現時閃三下（減少動態效果時不閃）。
  `auto-reset` 讓 OK 顯示幾秒後回到待測，NG 預設停著直到按「確認」（`acknowledge`）或父層改值；`text` 自訂大字、`label` 顯示序號。
- **ChptSevenSegment 七段顯示器 / formatSegmentValue**：看板、儀表上遠遠看得清楚的數字（SVG 繪製，任意大小都銳利）。`digits` 固定位數靠右對齊、超出顯示 `----`，
  `decimals` / `pad="zero"`；小數點、冒號（`colonBlink` 當時鐘）與畫得出來的字母（錯誤碼 `E-01`）。未點亮的段位淡淡顯示，`tone` 跟主題變色、`panel` 黑底 LED 面板、
  `blink` 閃爍（減少動態效果時不閃）。元件是 `role="img"`，名稱為 label + 數值 + 單位。
- **ChptTowerLight 三色燈號 / towerLightPreset**：照現場塔燈顯示紅黃綠（可加藍、白），每盞可亮、閃爍（1 Hz）、快閃（2.5 Hz），頂端可顯示蜂鳴器；
  `orientation="horizontal"` 是放在清單裡的一排圓點。全頁閃爍對齊文件時間軸（Web Animations），設備牆上的燈同步閃；減少動態效果時改用虛線外框表示閃爍。
  元件是 `role="img"`，名稱為狀態文字（「SMT-1：紅燈閃爍（異常停機）、蜂鳴器響」）；`meanings` + `legend` 顯示圖例，`announce` 狀態改變時報讀。
- **ChptTaktTimer 節拍計時 / taktTime / taktPace**：產線工站的「這一件還剩多久」。大字倒數，用掉 `warnAt`（預設 80%）時變黃、超過節拍變紅並顯示 `+m:ss`；
  「完成一件」換下一件（焦點留著可連按，ref 的 `complete()` 給腳踏開關、感測器用）。顯示完成數 / 計畫數、依已生產時間算出的超前 / 落後件數、上一件與平均週期時間；
  暫停的時間不算。每件超過節拍時送 `over` 並報讀一次，達到計畫數送 `target`；`sound` 加上提示音。`taktTime(可用秒數, 需求數)` 算節拍。
- **ChptStopwatch 碼表 / formatStopwatch / lapStats**：現場量測作業週期時間。「開始」後主按鈕變成「分段」，焦點留著用空白鍵連按打點；
  即時算出次數、平均、標準差、最快、最慢，`target`（標準時間）超過的分段標紅；`maxLaps` 量到指定次數自動暫停並送 `complete`。
  量錯的一段可刪除，「複製結果」為 TSV 貼到 Excel；`v-model:laps` 可接回先前的紀錄。時間以 `performance.now()` 計算，分段與完成時報讀。
- **useInfiniteScroll 分頁載入 / ChptList 補強**：`useInfiniteScroll(load, { pageSize, watch })` 管頁碼、是否到底（筆數少於 pageSize）、
  一次只載一頁、失敗停住等重試；篩選條件改變時取消進行中的請求、清空並從第一頁重新載入，舊請求晚回來也不會混進新結果。
  `<ChptList v-bind="feed.bind.value" infinite />` 直接接上。ChptList 新增 `error`（「載入失敗・重試」，infinite 失敗時不再自動打）、
  `showEnd`（「已經到底了，共 N 筆」），並在載入下一頁後報讀新增筆數（皆為新增 props，既有用法不變）。
- **ChptRefreshControl 自動更新 / usePolling**：看板的「↻ 更新於 3 秒前 · 自動更新 [每 30 秒]」。上一次還沒回來不會再發、間隔從完成時算起；
  分頁在背景或斷線時暫停，恢復時資料已過期就馬上更新；失敗時間隔翻倍重試（`maxBackoff` 上限），成功後恢復；卸載時以 AbortSignal 取消進行中的請求。
  `persistKey` 記住使用者選的間隔；手動更新報讀結果，自動更新不打斷。
- **ChptScanSequence 防錯掃描序列 / applyScan**：組裝、包裝、出貨前依清單逐一掃描料件或標籤，掃錯料、順序錯、重複掃都擋下並大字提示。
  `items` 的 `match` 可給字串、正規表示式或函式，`qty` 同一項要掃幾次；`ordered`（預設）要照順序，關掉時任意順序。整頁監聽掃描槍也可手動輸入，
  正確 / 錯誤報讀（錯誤為 assertive）與提示音；`v-model` 為已掃紀錄可中斷後接續，完成送 `complete`，`auto-restart` 自動換下一組。判斷邏輯 `applyScan` 另外匯出。
- **ChptBadgeLogin 刷卡登入 / useOperator**：共用工站電腦用掃描槍刷識別證登入，不需要點輸入框（整頁監聽，`pattern` 只接受識別證格式）。
  `resolve(code)` 由使用端查詢作業員；已登入時別人刷卡先確認換人（再刷一次也算確認），刷自己的卡登出；`idleTimeout` 閒置自動登出並顯示最後 60 秒倒數。
  登入狀態存在 localStorage、跨分頁同步，`maxAge` 讓保存的登入過期；任何地方用 `useOperator()` 取得目前作業員。卡片版可手動輸入工號，`variant="inline"` 放頁首。
- **ChptMasterDetail 清單＋明細**：左邊清單、右邊明細；依「容器」寬度（`breakpoint`，預設 768px）自動改成兩頁：先看清單，選了進明細，「返回清單」或 Esc 回來，焦點回到剛才那一筆。
  清單是 listbox（↑↓ Home End，roving tabindex），並排時選取跟著焦點走、右邊立刻換明細；兩頁模式外部帶入選取（網址帶 id）直接顯示明細，選取的那一筆被刪掉就回清單。
  `mode` 可固定 split / stack，`autoSelect` 並排時自動選第一筆；清單與明細各自捲動。
- **ChptIdleTimeout 閒置提醒 / useIdle**：閒置太久先跳出倒數對話框（role="alertdialog"，焦點在「繼續使用」，Esc 也算繼續），
  倒數到 0 送 `timeout` 由父層登出。對話框開著時滑鼠晃動不算延長；倒數只在剩 30、10 秒與登出時報讀。
  `useIdle` 可單獨使用：閒置偵測（計時器排在下一個到期時間、活動有節流）、跨分頁同步（BroadcastChannel，
  不支援時改用 localStorage 事件）、`pause()` 只暫停本分頁的活動偵測、切回前景立即重算。
- **useClipboard / copyToClipboard 剪貼簿**：`copy(content, { html })` 先用 Clipboard API，非 https、舊瀏覽器或權限被擋時退回 `execCommand('copy')`；
  傳二維陣列寫成 TSV（貼到 Excel 一格一格），`html` 同時放一份 HTML（貼到 Word / Outlook 是表格）。`copied` / `failed` 在 `resetAfter` 後自動重設、連按只算最後一次，
  `read()` 讀剪貼簿文字（不支援或被拒回傳 null）。ChptCopyButton 改用它（行為不變）；ChptLogViewer、ChptJsonViewer 的複製也因此多了 execCommand 退路。
- **useAnnouncer / announce 報讀公告**：全域共用的報讀區，任何地方呼叫 `announce('已完成，還剩 2 張')` 螢幕閱讀器就會念出來，
  不用每個頁面自己放隱藏的 aria-live。`politeness: 'assertive'` 用在錯誤與警報；同一瞬間的多次呼叫合併成一句、同一句話再報讀也會再念；
  念完 `clearAfter` 毫秒後清空；有開啟的 aria-modal 對話框時報讀區暫時移進對話框。沒有 document（SSR）時不做事。
- **useSpeech 語音播報**：安東呼叫、設備警報用瀏覽器內建語音唸出來。`speak()` 排進佇列依序唸（回傳 Promise），`interrupt` 讓緊急的插隊，
  `repeat` 每句唸幾次、`dedupeMs` 避免同一個警報一直唸、`muted` 一鍵靜音；依 `lang` 自動挑語音（zh-TW 找不到時用 zh-HK），不支援的瀏覽器安靜回傳 false。
- **ChptFullscreenToggle / useFullscreen / useWakeLock 全螢幕與螢幕常亮**：看板、圖表卡片右上角的全螢幕按鈕，`target` 不給時整頁；
  `keepAwake` 讓全螢幕期間螢幕不會自動關閉（Screen Wake Lock，離開即釋放）。使用者按 Esc 離開時狀態與 `change` 事件會跟著更新，不支援的瀏覽器（iPhone）不顯示按鈕。
  `useWakeLock()` 可單獨使用，切回分頁時自動重新要求。
- **usePermission / ChptCan / v-can 權限控制**：登入後的版面呼叫一次 `providePermission({ permissions, roles, rolePermissions })`，
  底下用 `ChptCan`（沒權限不渲染，`#fallback` 顯示替代內容；`all` / `role` / `not`）、`v-can`（隱藏）、`v-can:disable`（停用）或 `usePermission().can()` 判斷；
  支援萬用字元（`order:*`、`*`）、角色展開、權限即時更新；路由守衛用 `createPermission()` 共用同一個 checker。沒有 provider 時一律沒有權限。
- **useTitleBadge 分頁標題未讀數**：未讀數顯示在分頁標題前（「(3) 工單管理」，超過 `max` 顯示 99+），`favicon` 在網站圖示右上角畫紅點（可帶數字），
  `attention` 讓背景分頁的標題和警示文字交替、切回分頁即停。路由或 ChptPageHeader 改標題時自動接上前綴，結束時還原標題與圖示。
- **useBroadcast / useTabLeader 跨分頁同步**：`useBroadcast(name)` 在同名頻道的分頁之間傳訊息（一個分頁登出其他分頁跟著登出、資料改了通知其他分頁），
  用 BroadcastChannel，沒有時退回 localStorage 的 storage 事件；訊息附來源分頁 id 與時間，scope 結束時自動關閉。
  `useTabLeader(name)` 用 Web Locks 在同名分頁中選出一個負責的（警報聲只響一次、輪詢只跑一份），負責的分頁關閉或 `release()` 時自動交給下一個；
  不支援時每個分頁都當自己是負責的。
- **useHistory 復原 / 重做**：記錄一個 ref 的變化，`undo()` / `redo()`、`canUndo` / `canRedo`；`batch(fn, label)` 把多個變更算一步並帶名稱（「復原：刪除『回焊爐』」），
  `debounce` 讓打字、拖曳停下來才記一步，`capacity` 限制步數，復原後再改就丟掉重做紀錄，內容沒變不記錄。`hotkeys: true` 註冊 Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y（輸入框裡交給瀏覽器），
  並登記到快捷鍵說明；`pause()` / `resume()` 讓重新載入的資料成為新起點。
- **ChptAppShell 版面骨架**：頁首 + 側欄 + 主內容的後台外框。桌面時側欄常駐、可收合成圖示列（`persistKey` 記住狀態，搭配 ChptMenu 的 `collapsed`）；
  元件寬度小於 `breakpoint`（預設 1024px）時側欄變成左側抽屜（模態對話框、焦點困住、Esc / 遮罩 / 點連結關閉、關閉後焦點回選單鈕，變寬時自動收起）。
  內建「跳到主要內容」連結（Tab 第一下出現）；`contained` 讓它放在固定大小的容器裡（文件示範、內嵌預覽）。
- **ChptRate 半顆星（`allowHalf`）**：可以評 0.5 為單位 —— 點星星左半邊是半顆、方向鍵每次 0.5、PageUp / PageDown 每次 1；
  唯讀時平均分（例如 4.3）四捨五入到 0.5 畫出半顆星，名稱念「評分 4.5 / 5」。可操作時改用 `role="slider"`（報讀「3.5 星」），
  不用在十個單選鈕之間移動。沒開時行為不變。
- **ChptShortcutHelp 快捷鍵說明**：按「?」（輸入框裡不觸發）開出目前畫面所有快捷鍵：有 `description` 的 useHotkey 自動列出、依 `group` 分組，元件卸載時自動消失；
  停用中的預設不列（`showDisabled`），`extra` 補上表格方向鍵這類不是用 useHotkey 註冊的按鍵，`groupOrder` 排序，超過 `searchThreshold` 筆時顯示搜尋框。
- **ChptErrorBoundary 錯誤邊界**：子元件在 render、setup、生命週期、watcher 或事件處理丟出錯誤時，只有這個區塊換成錯誤畫面（ChptResult，role="alert"）
  與「重試」，頁面其他部分照常運作；重試時子元件整個重新建立。`resetKeys` 改變時自動重置，`#fallback` 自訂畫面（error / info / reset），
  `error` 事件送錯誤追蹤，`propagate` 讓錯誤繼續往上傳，`showDetails` 顯示可展開的錯誤訊息。沒有錯誤時不加任何外層 DOM。
- **ChptAsyncState 非同步狀態 / useAsync**：打 API 拿資料的區塊一次處理四種狀態：第一次載入顯示骨架、失敗顯示原因與「重試」、
  載入完沒資料顯示空狀態、有資料才渲染預設插槽；重新載入時保留畫面，頂端細進度條加 `aria-busy`，不會整塊閃一下。
  `useAsync` 只採用最後一次呼叫的結果並以 AbortSignal 取消前一次（快速切換條件不會被晚回來的舊回應蓋掉），`watch` / `debounce` 自動重抓，卸載時取消。
- **useUrlState / useUrlParam 網址同步狀態**：清單頁的搜尋、篩選、分頁放在網址上，重新整理、分享連結、上一頁都保留條件。
  型別由預設值推斷（字串 / 數字 / 布林），陣列（重複參數）、日期、自訂格式用 `urlField`；等於預設值的參數不寫進網址，其他參數原樣保留，格式不對的值退回預設值。
  有 vue-router 用 router（元件外可傳 `router`），沒有時用 history API 並監聽上一頁；同一個 tick 的多組變更合併寫入；`debounce`、`history: 'push'`、`prefix`。
- **useStorage 本機儲存**：存在 localStorage / sessionStorage 的響應式狀態，改值（包括物件內部）就寫回，重新整理不會不見。
  格式由預設值推斷（字串原樣、數字 / 布林、Date、Map / Set、物件 / 陣列 JSON），也可自訂 serializer。其他分頁、同一頁的其他 useStorage 改了會同步；
  `mergeDefaults` 補上新欄位、`validate` 擋格式不對的資料、`version` + `migrate` 轉換舊格式並寫回、`ttl` 讓草稿過期、`debounce` 延遲寫入（離開頁面前補寫）。
  沒存過時不寫預設值；私密瀏覽或空間已滿寫不進去時畫面照常可用，`error` 告訴你原因。key 可以是 ref / getter（依登入者切換）。
- **ChptPeriodPicker 期間切換**：報表 / 看板用的「日 / 週 / 月 / 季 / 年」切換與「‹ 上一期 · 下一期 ›」「本週」。
  v-model 是期間開始日、v-model:unit 是單位，`change` 送出 `{ unit, start, end, nextStart }`；`min` / `max` 限制範圍。
  週一開始時週次採 ISO 8601；期間文字禮貌報讀，上一期 / 下一期按鈕名稱跟著單位變。
  同時匯出 `periodRange`、`periodStart`、`shiftPeriod`、`isSamePeriod`、`weekNumber`、`quarterOf`（月底往後一個月不會跳到下下個月）。
- **ChptSearchInput 搜尋框**：清單頁 / 表格上方的關鍵字搜尋。v-model 即時更新，`search` 事件在停止打字 `debounce`（預設 300ms）後才送，
  Enter 立刻送；✕ 與 Esc 清除；按 `/`（`hotkey`）從頁面任何地方聚焦（焦點在其他輸入框時不攔）。
  `recentKey` 記住最近搜尋（localStorage），聚焦時列出、打字時篩選，↑↓ 選、Enter 套用、Delete 移除；`resultCount` 改變時報讀「找到 N 筆」。
- **ChptUnitInput 數值＋單位**：重量、長度、溫度、壓力等有多種單位的數值，右邊選單位、切換時自動換算。v-model 一律存基準單位（g、mm、°C、kPa…），
  `v-model:unit` 是顯示單位；內建 `units` 組 mass / length / temperature / pressure / volume / time，或自訂 `UnitDef[]`（含溫度的 offset）；
  `min` / `max` 用基準單位寫；`showBase` 顯示換算結果。另匯出 `UNIT_PRESETS`、`convertUnit`、`toBaseUnit`、`fromBaseUnit`、`baseUnitOf`。
- **ChptDurationInput 時長輸入**：停機時間、標準工時這類時長一格輸入，`1h30m`、`1:30`、`90`、`1.5h`、「1 小時 30 分」、`PT1H30M` 都看得懂，
  離開欄位時換成統一寫法（`display="clock"` 時是 `1:30`）。v-model 是數字（`unit` 預設秒），輸入中預覽結果、看不懂時說明且不改值，
  ↑ / ↓ 加減 step、PageUp / PageDown 加減大一級的單位，`presets` 快選。另匯出 `parseDuration`、`formatDuration`、`roundDuration`。
- **ChptNumberRange 數值區間**：篩選列的「最小 – 最大」兩格數字輸入，v-model 是 `[最小, 最大]`（null 端不設限），最小 > 最大時自動對調。
  放進 ChptFormItem 時點標籤聚焦最小值、驗證失敗兩格一起紅框，整組 role="group" 帶標籤；焦點在兩格間移動不送 blur。
  同時匯出 `numberInRange(value, range)` 篩選函式。
  - ChptInputNumber 新增 `ariaLabel`（放在輸入框本身）與 `invalid`（強制錯誤狀態）。
- **ChptPrintArea 列印區塊 / usePrint**：只印畫面上的某一塊（報表、出貨單），列印期間把其他畫面藏起來、解開捲動與固定高度讓長表格完整分頁，印完全部還原。
  頁首 / 頁尾插槽每頁重複（thead / tfoot），`size` / `orientation` / `margin` 寫進 `@page`，`pageNumbers` 印「第 n 頁，共 m 頁」，`title` 是另存 PDF 的檔名，
  `beforePrint` 可以先載入資料或取消。`usePrint()` 可以印任何元素或選擇器。
- **useDarkMode 列印時切回淺色**：瀏覽器預設不印背景色，深色模式印出來會是白紙上的淺色字。現在列印期間（包含直接按 Ctrl+P）暫時切回淺色，不改使用者的偏好；
  新增 `holdLightForPrint()` 給自己控制列印流程的情況。
- **ChptExportMenu 匯出選單 / exportXlsx、exportCsv**：清單上方的「匯出」，選格式（Excel、CSV 或自訂，例如複製、列印）與範圍（目前頁 / 全部 / 已選取，有選取時預設已選取）。
  全部資料在後端時給 `fetchAll({ signal, onProgress })`：分批抓、顯示進度條、可以取消；完成後面板關閉、焦點回到按鈕並報讀「已匯出 N 筆」。
  檔名預設加上時間；寫檔函式可單獨使用：CSV 加 BOM 並擋掉公式開頭的文字，Excel 標題列粗體、欄寬依內容估算，寫檔套件在第一次匯出時才載入。
- **ChptDropOverlay / useDropZone 拖放檔案**：檔案拖進頁面（或 `contained` 的區塊）時出現「放開以加入檔案」覆蓋層，放開時依 `accept` / `maxSize` / `maxFiles`
  分成 `drop` 與 `reject`（附原因與訊息）；只理會檔案的拖曳、子元素不閃爍、頁面裡的 ChptUpload 已接住的不重複收到、沒接住的也不會讓瀏覽器打開檔案。
  `matchesAccept`、`formatFileSize` 從 ChptUpload 抽出到 `shared/fileType` 並匯出。
- **useSelection 範圍選取**：自己畫的清單、卡片牆要多選時的選取邏輯：點選、Ctrl / ⌘ 加選、Shift 範圍、全選與半選（`allSelected` / `someSelected`）、
  `isSelectable` 跳過停用項目、`max`、資料重新載入後只保留還存在的選取（`keepMissing` 跨頁保留）。`clickBehavior: 'replace'` 是檔案總管式；
  `handleKey` 處理 Space、Ctrl / ⌘ + A、Esc。
- **ChptBulkActionBar 批次操作列**：表格 / 清單勾選後才出現的操作列：「已選 N 筆」、批次動作、取消選取，給 `total` 時多一個「全選 N 筆」。
  動作用 ChptToolbar 排，窄螢幕放不下時收進「更多」；`strategy` 可選視窗底部（fixed）、捲動容器底部（sticky）或一般排列。
  勾選數變動時禮貌報讀、取消時報讀「已取消選取」；Esc 取消選取（輸入框裡、選單 / 對話框已處理的 Esc 不算）；
  焦點在列上時列消失，焦點回到進來之前的位置。
  - ChptTable 新增 `selectionSummary`（預設 true）：搭配批次操作列時可關掉表格上方的「已選 N 筆 / 清除」，避免重複顯示與報讀。
  - ChptToolbar 新增 `menuSide`（預設 bottom）：工具列貼在畫面底部時讓「更多」選單往上展開。
- **useMediaQuery / useBreakpoints**：在程式邏輯裡判斷螢幕寬度與使用者偏好（手機改抽屜、減少動態效果時不跑動畫）。
  斷點與 Tailwind 一致（`md` = 寬度 ≥ 768px），提供 `current`、`greater` / `smaller` / `between` 與 `sm`…`2xl` 捷徑；
  同一個 query 全站共用一個監聽、卸載自動解除；SSR 時用 `ssrValue` / `ssrWidth`。另有 `usePrefersReducedMotion`、`usePrefersDark`。
- **useOfflineQueue 離線佇列 / ChptSyncQueue**：斷線時報工、掃描、點檢結果先放進佇列（`storageKey` 存在 localStorage，重新整理、當機後仍在），
  連上後依序送出。暫時失敗（網路錯誤、5xx）間隔倍增自動重試、前一筆等待時後面的也等；4xx 視為永久失敗不重試也不擋後面，留給使用者重試或移除。
  同 `key` 未送出的新資料取代舊的；多分頁共用時以 Web Locks 確保只有一個分頁在送。每筆有唯一 `id` 供後端當 Idempotency-Key 去重。
  `ChptSyncQueue` 是頁首的雲朵按鈕：徽章顯示未送出筆數，面板列出狀態、重試倒數與失敗原因；新的失敗與全部送出時報讀。
- **ChptNetworkStatus 連線狀態 / useOnline**：斷線時在畫面頂端（或底部）顯示橫幅與「重新檢查」，恢復時短暫顯示「已恢復連線」。
  給 `pingUrl` 時實際打健康檢查（2xx 才算連上，逾時與錯誤算斷線），每 `interval` 檢查一次、背景分頁暫停、切回前景立即檢查；
  只採用最新一次檢查的結果。斷線 assertive 插話、恢復 polite 報讀，載入時就斷線不插話。
- **ChptFloatButton 懸浮按鈕**：固定在畫面角落的主要按鈕；給 `items` 時點開展開成一串快捷動作（speed dial），沒給就是一顆一般按鈕。
  四個角落、展開方向、文字標籤、`fixed`／`absolute`、`v-model:open`；fixed 時自動避開手機安全區。
  主按鈕是選單按鈕（`aria-haspopup="menu"`），方向鍵沿展開方向移動、Esc 收合回主按鈕、Tab 離開或點外面自動收合。
- **ChptPasswordStrength 密碼強度**：放在密碼欄位下方，邊打邊顯示四格強度條與等級（太弱／弱／普通／強／很強）、規則清單（✓／✗）
  與提醒（常見密碼、連續字元 1234／qwer、重複字元 aaa）。可設 `minLength`、`requirements`（小寫／大寫／數字／符號）、
  自訂 `rules`（例如不可包含帳號）、`blocklist`（公司名稱等禁用字）、`minScore`；`v-model:valid` 直接控制送出按鈕。
  強度只在等級改變時以 aria-live 播報一次；規則另有「已符合／未符合」文字。評估邏輯另匯出純函式 `passwordStrength(value, options)`。
- **ChptRelativeTime 相對時間**：「3 分鐘前」「2 小時後」「昨天」，會自己更新——全頁共用一個 30 秒的時鐘（`useNow`），分頁在背景時暫停。
  輸出 `<time datetime>`、滑過顯示完整日期時間；超過 `maxRelative`（預設 7 天）改顯示日期；「天」以日曆日計算。
  文字由 `Intl.RelativeTimeFormat` 依語系產生，語系新增 `relativeTime`。另匯出 `formatRelativeTime`、`relativeTimeParts`、`formatAbsoluteTime`、`useNow`。
- **ChptTagList 標籤清單**：表格儲存格、卡片裡的一排標籤，寬度不夠時只顯示放得下的，最後一個是「+N」按鈕，點開看其餘標籤；
  依容器寬度自動計算（ResizeObserver），也可用 `max` 固定數量或 `overflow="wrap"` 換行顯示；支援 `closable` 與每個標籤的顏色。
- **ChptAvatarGroup 頭像群組**：負責人、簽核人、線上成員的頭像疊在一起顯示；超過 `max` 時最後一格變成「+N」，點開列出其餘的人，
  滑過頭像顯示姓名。外層 `role="group"` 以 `label` 命名，「+N」按鈕的名稱以畫面文字開頭（「+4 還有 4 人」）。
  `size` / `shape` / `spacing`（tight / normal / none）。語系新增 `avatarGroup`。
- **ChptKbd 快捷鍵顯示 / useHotkey 註冊快捷鍵**：`ChptKbd hotkey="mod+k"` 在 Mac 顯示 ⌘K、其他平台顯示 Ctrl+K；符號另附螢幕閱讀器念得出來的
  文字（Command + K），語系新增 `kbd`。`useHotkey(hotkey, handler, options)` 註冊快捷鍵：注音選字中不觸發、單鍵快捷鍵在輸入框裡不觸發
  （有 Ctrl / ⌘ / Alt 的組合鍵會）、可限定 `target` 與 `enabled`、卸載時自動移除；有 `description` 的會登記到 `useHotkeyList()`，
  方便做快捷鍵說明面板。另匯出 `isEditableTarget`。
- **ChptHighlight 關鍵字標示**：把文字裡的關鍵字包成 `<mark>`（搜尋結果、表格篩選、日誌）。可給多個關鍵字（長的優先）、
  `splitWords` 以空白拆開搜尋框的字串、預設不分大小寫；`wholeWord` 只在英數字邊界生效（SPC 不標 SPCX），中文不受影響；
  `tone` 選顏色、`multicolor` 每個關鍵字不同色。切段邏輯匯出為純函式 `splitHighlight`、`countHighlight`、`matchesHighlight`，
  可在表格欄位等地方自己渲染。
- **ChptStatistic 數字滾動（`animate`）**：看板數字更新時從舊值滾到新值（`duration` 預設 800ms，先快後慢）。
  螢幕閱讀器只讀最終值（滾動中的數字 `aria-hidden`、另放一份最終值）；系統設定減少動態效果時直接跳到新值；
  沒給 `precision` 時用目標值的小數位數，滾動中不會出現一長串小數；連續更新從畫面上目前的值接著滾。預設關閉，既有用法不變。
- **ChptToolbar 響應式工具列**：表格上方的操作、看板頁首、編輯器工具列。寬度不夠時放不下的按鈕自動收進「更多」選單，
  手機上不擠成好幾行。照 WAI-ARIA toolbar：整排一個 Tab 停留點，← → 移動（略過停用、循環）、Home / End；「更多」也在輪替裡。
  支援 `iconOnly`（label 當名稱與提示）、`primary`、`danger`、`divided`；`overflow=false` 改成換行。語系新增 `toolbar`。
- **ChptCheckCard 選擇卡片**：選項需要說明時用卡片取代小圓點（選方案、選產線、選報表範本）。每張卡片裡是原生 radio / checkbox，
  單選方向鍵切換、多選 Tab + 空白鍵；名稱是標題，標籤與說明以 `aria-describedby` 補充；外層 `fieldset` + `legend`，
  在 ChptFormItem 裡沒給 `label` 時以 FormItem 標籤命名。`multiple` 可設 `max`，選滿時其他卡片暫時停用並顯示「最多 N 項，已選 M 項」。
  `minWidth` 自動排欄；預設插槽可放額外內容。語系新增 `checkCard.limit`。
- **ChptHoldButton 長按確認**：危險或不可復原的操作用「按住不放」代替確認對話框；按住時由左往右填滿，放開即退回並送 `cancel(progress)`，填滿才送 `confirm`。
  滑鼠、觸控、筆與鍵盤（按住空白鍵 / Enter）都能操作，觸控長按不叫出系統選單，確認後要放開才能再按；
  螢幕閱讀器送出的點擊改成兩段式（「再按一次確認」，5 秒內有效）。按鈕說明為「按住 1.5 秒確認」，確認時報讀並短震動。
- **ChptSplitButton 分割按鈕**：一個主動作加一顆箭頭展開其他動作（「儲存 ▾」→ 另存新檔、存成範本）。
  兩顆都是真正的按鈕，顏色、尺寸、輪廓樣式與 ChptButton 一致；箭頭是 menu button，名稱預設「更多動作」（`menuLabel` 可改），
  選單鍵盤操作沿用 ChptDropdown。`loading` 時兩顆都暫時不能按；`menuDisabled` 只停用箭頭。語系新增 `splitButton.more`。
- **ChptDropdown `#trigger` 插槽多提供 `onKeydown`**：自訂觸發鈕綁上 `@keydown="onKeydown"` 後，
  ↓ / ↑ / Enter / Space 會開啟選單並聚焦項目，與預設觸發鈕一致（原本自訂觸發鈕只能用滑鼠或 Enter 觸發 click 開啟，焦點留在觸發鈕）。

- **ChptEditableText 行內文字編輯**：產線名稱、看板標題、備註不用開對話框就能改。文字本身是按鈕，點一下變輸入框；
  Enter 儲存、Esc 取消（不會連 Modal 一起關）、點到外面預設儲存（`blurAction` 可改成取消），另有 ✓ / ✕ 按鈕且 Tab 走得到。
  `required` / `validate` 不過時留在編輯並以 `aria-describedby` 顯示錯誤；值沒變不送 `change`；`multiline` 時 Ctrl / ⌘ + Enter 儲存；
  注音選字中的 Enter 不會誤存。可用 `tag="h2"` 當標題。語系新增 `editableText`。
- **ChptPinInput 驗證碼輸入**：簡訊驗證碼、設備 PIN、授權碼這類固定長度、一格一個字的輸入。打一個字跳下一格；
  貼上或手機簡訊自動填入（`autocomplete="one-time-code"`）自動拆格；Backspace 在空格時回到前一格；只能從前往後填，值不會有洞；
  填滿送 `complete`。`type` 數字 / 英數（轉大寫）、`mask` 密碼框、`groupSize` 分組。每格名稱「標籤 第 N 位，共 M 位」，
  外層群組以標籤命名。語系新增 `pinInput.cell`。
- **ChptLoading / v-loading 區塊載入遮罩**：卡片、圖表、表單重新讀取時蓋上半透明遮罩與 Spinner，舊內容留在底下。
  外層 `aria-busy`；遮罩出現時內容 `inert`（點不到、Tab 進不去）；`delay` 讓快速的請求不閃遮罩；`#indicator` 可換成進度。
  `v-loading="loading"` / `v-loading="{ loading, text, delay }"` 指令效果相同，不用多包一層元素，遮罩讀得到 ChptConfigProvider 的語系。
- **ChptMarquee 公告跑馬燈**：產線看板、系統頂端的公告列。內容超出寬度時橫向無縫循環，放得下時不動；
  滑鼠移入、鍵盤聚焦時暫停，另有暫停鈕（`aria-pressed`）；`prefers-reduced-motion` 時改成可換行的靜態清單。
  公告是 `<ul>`，循環用的複本 `aria-hidden`；每則可有 `level` 色點與 `href` 連結，整條可設 `tone`。語系新增 `marquee`。
- **ChptTable 行內編輯**：欄位設 `editable`（或依列決定的函式）後格子可直接修改。雙擊或聚焦時按 Enter / F2 開始，
  Enter 或離開輸入框送出、Esc 取消並把焦點還給格子；`editor` 可選文字、數字、下拉（`editOptions`），`validate` 不通過時
  留在編輯狀態並以 `aria-describedby` 顯示訊息。值有變才送 `cell-change({ item, key, value, oldValue, column, index })`，
  表格不會自己改資料。`editTrigger: 'click'` 改成單擊開始。語系 `table` 群組新增 `editCell`、`invalidNumber`、`invalidValue`。
- **ChptTimeRangePicker 時間區間**：班別、停機時段這類「從幾點到幾點」，v-model 是 `[開始, 結束]`。
  兩邊各是一個完整的 ChptTimePicker；不跨日時開始與結束互相限制，`allowOvernight` 允許夜班 22:00 – 06:00 這種跨午夜區間
  （標「隔日」、時長跨日計算）。外層以標籤命名成群組，時長以 aria-describedby 念出；放在 ChptFormItem 裡時標籤指向開始時間。
- **ChptTimePicker `ariaLabel`**：沒有可見標籤時命名輸入框、時鐘鈕與面板。
- **ChptSlider `range` 區間模式**：兩個把手選一段範圍（溫度上下限、價格區間），v-model 是 `[下限, 上限]`。
  兩個原生 range 疊在同一條軌道上，各自有鍵盤操作與 aria 名稱（「標籤 最小值／最大值」）；把手不會交叉，
  `minGap` 限制兩者至少相差多少；點軌道時移動比較近的把手。顯示值與 aria-valuetext 都套用 `formatter`。
- **ChptSelect `virtual` 虛擬捲動**：上千筆選項時清單只渲染看得到的列（5,000 筆約渲染 14 列），每列固定高度 `itemHeight`
  （預設 32，有 description 時 48）。方向鍵、Home / End、打字跳選項、搜尋、分組、多選都照常；目前項目一定在畫面上，
  `aria-activedescendant` 指得到元素，選項帶 `aria-setsize` / `aria-posinset` 讓螢幕閱讀器知道總數與位置。
- **ChptOrgChart `nodeLabel`**：自訂節點的無障礙名稱 `(node, children) => string`。用 `#node` slot 在卡片上多顯示了文字（例如人數）時傳這個，
  讓名稱以卡片上看得到的文字開頭。
- **ChptTable `ariaLabel`、搜尋清除鈕與筆數報讀**：`ariaLabel` 給表格命名（一頁多個表格時螢幕閱讀器才分得出來），也用來命名捲動區；
  搜尋框有關鍵字時出現清除鈕；本地搜尋停止輸入 500ms 後以 live region 報讀「符合 N 筆」。語系 `table` 群組新增 `label`、`clearSearch`、`searchResults`。
- **ChptTreeSelect 懶載入**（ui）：新增 `load`（同 ChptTree；載入結果存在 TreeSelect 這一層，關掉面板再打開不會重新載入，
  面板關著時才回來的結果也會留著）、`cacheData`（已選值所在但還沒載入的節點，用來顯示欄位文字與路徑），
  以及轉發的 `load` / `load-error` 事件。沒給 `load` 時行為不變。
- **ChptInput 顯示密碼、字數、前後綴插槽**（ui）：`showPassword`（type="password" 時的顯示 / 隱藏切換鈕，`aria-pressed`）、
  `showCount`（「n / max」，超過上限變紅，並以 `aria-describedby` 讓報讀器讀到）、`#prefix` / `#suffix` 插槽與 `suffixIcon`
  （左右留白依前後綴實際寬度計算）、`inputAttrs`（加在原生 input 上的 `name`、`autocomplete`、`inputmode`…）、
  expose `focus` / `blur` / `select` / `input`、語系群組 `input`。修正：值為 0 時不出現清除鈕；唯讀時不再顯示清除鈕。
- **ChptCheckbox 全選、min / max**（ui）：`checkAll`（部分勾選時半選，`aria-checked="mixed"`，只動沒有停用的選項）、`checkAllLabel`、
  `min` / `max`（到上限時其餘選項停用並提示）、`ariaLabel`（群組名稱）；錯誤訊息以 `aria-describedby` 關聯到群組。
  `ChptCheckboxItem`、`ChptCheckboxProps` 型別改為對外匯出。
- **ChptTabs 鍵盤操作、可關閉 / 新增、捲動、keepAlive**（ui）：照 WAI-ARIA tabs 補上 tab ↔ tabpanel 關聯（`aria-controls` / `aria-labelledby`）、
  roving tabindex 與 ← → Home End 鍵盤切換（略過停用、頭尾循環）；新增 `closable`（或單一頁籤 `closable`，頁籤上按 Delete 也能關）、
  `addable` 與 `close` / `add` 事件（由使用端增刪 tabs）、`keepAlive`（看過的分頁保留在 DOM）、`ariaLabel`、頁籤的穩定 `key`；
  分頁太多時水平捲動並自動捲到目前頁籤。`ChptTabItem`、`ChptTabsProps` 型別改為對外匯出。既有用法不受影響。
- **ChptTree 懶載入**（ui）：新增 `load(node)` prop——沒有 `children`、也沒標 `isLeaf` 的節點顯示展開箭頭，第一次展開才取得子節點；
  載入中箭頭換成轉圈、treeitem 加 `aria-busy`，失敗時該列顯示「重試」（或按 →、收合再展開），不自動重打；回傳空陣列即成葉節點。
  受控 `expanded`、`*` 展開同層也會觸發載入；已勾選的父節點載入後子節點跟著勾選；舊的回應晚到會被丟掉。
  新增事件 `load` / `load-error`、方法 `reload(key)` / `getNode(key)`、`TreeNode.isLeaf`、語系群組 `tree`。
  篩選與 `expandAll` 只看已載入的節點。沒給 `load` 時行為不變。
- **MetricTreeChart 指標樹**（charts）：把結果指標拆成驅動因子（營收 = 出貨量 × 單價、OEE = 稼動率 × 性能 × 良率），由左往右展開。
  節點顯示實績、目標、差異率，依 `higherIsBetter` 與 `tolerance` 標示優於 / 接近 / 落後；上層沒給值時依運算子（+ − × ÷）由下層算出。
  差異最不利的葉節點框出並自動展開到它；可展開收合（全部展開 / 收合），鍵盤照 WAI-ARIA tree。工具函式 `resolveMetricTree`、
  `combineMetric`、`metricStatus`、`worstMetric`、`visibleMetrics`。新增文件頁。
- **HistogramChart 直方圖**（charts）：組寬依 Freedman–Diaconis（預設）、Sturges、Scott 規則或直接指定，取成好讀的數；多組資料共用分組，
  可疊加或堆疊（`v-model:layout`），y 軸切換筆數 / 百分比 / 密度（`v-model:normalize`）。可加核密度曲線、平均線、參考線（規格、目標），
  `range` 限定範圍並列出範圍外筆數；下方統計表列出筆數、平均、標準差、中位數、最小、最大。工具函式 `histogramBins`、`binHeight`、
  `densityCurve`、`histogramStats`、`niceBinWidth`、`rawBinWidth`。新增文件頁。
- **ChptStepForm 分步表單**（ui）：建在 ChptForm 上，每一步用 `#step-<key>` 插槽放 ChptFormItem；`steps[].fields` 決定「下一步」只驗證哪些欄位，
  最後「送出」驗證全部，前面步驟有錯時自動跳回並聚焦錯誤欄位。輸入框按 Enter 是下一步；步驟列可點回走過的步驟（`linear=false` 時任意跳），
  驗證失敗的步驟標示錯誤；換步時焦點移到該步標題並報讀。`v-model:step`、`submitting`、`#extra` 插槽，方法 `next` / `prev` / `goTo` / `submit` / `validateStep`。
- **ChptContextMenu 右鍵選單**（ui）：包住目標區域，右鍵或 Shift+F10 / 選單鍵在游標旁打開；項目沿用 DropdownItem，另有 `children`（子選單）與
  `checked`（勾選項）。`select` 事件帶回點到的元素（表格中可用 `target.closest('tr')` 找到該列），`beforeOpen` 可取消或依位置換掉項目。
  超出視窗時往內移、子選單放不下時翻到左側；鍵盤照 WAI-ARIA menu，關閉後焦點歸還；`openAt()` / `close()` 方法。
- **ChptSelect 多選、搜尋、清除、分組、遠端搜尋**（ui）：新增 `multiple`、`filterable`、`clearable`、`remote`（搭配 `search` 事件、
  `searchDelay`、`loading`）、`maxTagCount`（多的收合成 +N）、`maxCount`、`groupKey`（選項帶 `group` 時分組顯示）、`emptyText` / `noMatchText`、
  `#option` 插槽、`change` / `clear` / `visible-change` 事件與 `open()` / `close()` / `focus()` 方法。用到上述任一功能時改用 WAI-ARIA
  combobox + listbox（鍵盤 ↓ ↑ Home End Enter Escape、多選 Backspace 刪最後一個）；**沒用到時仍是原生 `<select>`，既有用法不受影響**。
  遠端搜尋換掉選項後，已選的值仍顯示原本的文字。`modelValue` 型別放寬為 `SelectModelValue`（多選時是陣列）。
- **ReliabilityGrowthChart 可靠度成長圖**（charts）：Crow-AMSAA 模型 N(t) = λt^β，log-log 座標畫累積故障數與擬合線，
  β < 1 表示可靠度在成長。可標上改善點（`v-model:changePoints`，點圖面、輸入框加入，表格裡移除），前後分段以最大概似法各自估計 β、λ
  （分段用絕對時間的冪律 NHPP）。彙總故障數、累積時間、目前 β 與趨勢、瞬時 / 累積 MTBF；給 `mtbfTarget` 時用最後一段推估達成時間並畫出延伸線。
  工具函式 `crowAmsaa`、`crowExpected`、`instantMtbf`、`timeToMtbf`、`growthSegments`。新增文件頁。
- **EnergyLoadChart 用電負載圖**（charts）：15 分鐘需量階梯曲線，底色是時間電價時段（尖峰 / 半尖峰 / 離峰，可自訂 `tou`），
  虛線是契約容量，超約區間打紅點、最高需量打圈。上方彙總用電量、最高需量與時間、負載率、電費、超約次數與最多超出多少，
  以及各時段度數與電費；滑過圖面顯示該區間讀值。多天資料可切換「每日疊圖」（`v-model:view`），預設強調最高需量那天。
  工具函式 `demandStats`、`touCost`、`overContract`、`touPeriodAt`、`splitEnergyByDay`，示意電價 `DEFAULT_TOU`。新增文件頁。
- **AbcXyzChart ABC / XYZ 分析**（charts）：依年用金額累計占比分 ABC（預設 80% / 95%，跨過門檻的那一項仍算 A），
  依各期需求的變異係數分 XYZ（預設 CV 0.5 / 1）。左邊 3 × 3 矩陣顯示每格料號數與金額占比，點一格列出料號與建議庫存策略
  （`v-model:selected`）；右邊柏拉圖依金額排序並畫出累計占比與門檻線。門檻可直接調整（`v-model:thresholds`），寬度不足時柏拉圖換到矩陣下方。
  工具函式 `abcXyz`、`abcClass`、`xyzClass`、`demandCv`、`abcItemValue`。新增文件頁。
- **ChptSerialRange 序號區間管理**（ui）：配發給工單的序號區間（前綴 + 起訖號）對照已使用的序號，列出區間重疊、起號大於訖號、
  重複使用、超出區間與無法解析的序號；每段一條橫條顯示已用、跳號、剩餘。號碼以數值比較（A0099 與 A00100 是 99 與 100），
  前綴含數字（例如 MB26）時依配發區間的前綴判斷。下方可配發同前綴的下一段區間（`v-model:allocations`、`allocate` 事件）。
  工具函式 `parseSerial`、`formatSerial`、`checkSerialRanges`、`nextSerialRange`。資料展示文件新增一節。
- **ChptEcnCutIn 工程變更切換點**（ui）：新舊料切換時，每一處舊料（在庫、在製、在途）選處置：用完、報廢、重工、退回（`v-model:buckets`）。
  選「用完」的舊料依各期需求消耗，舊料不夠的那一期就是建議切換點；設定強制切換期（`v-model:mandatory`）時，還沒用完的舊料轉成報廢並警示。
  算出報廢、重工、退回的損失與總損失，下方表格列出各期需求、用舊料、用新料與舊料剩餘。工具函式 `cutInPlan`。資料展示文件新增一節。
- **ChptSupplierScorecard 供應商評鑑**（ui）：品質（PPM 或批退率換算）、交期（準交率換算）、成本、服務依權重算總分，分成 A / B / C / D 級並排名；
  顯示與上期的變化、各期總分趨勢小圖，最近兩期都在 C 級以下的標示「需要改善」。權重可即時調整（`v-model:weights`），
  缺資料的項目不計、其餘權重依比例分配；換算範圍與分級門檻可用 `config` 調整。點供應商看各期明細。
  工具函式 `rankSuppliers`、`supplierPeriodScore`、`supplierGradeOf`。資料展示文件新增一節。
- **ChptControlPlan 控制計畫**（ui）：工序 → 特性（產品 / 製程、CC / SC）→ 規格 → 量測方法 → 樣本數與頻率 → 管制方法 → 反應計畫，
  同一工序合併顯示，表格內直接編輯；可新增工序與特性、同工序內上下移動、刪除（`v-model`）。特殊特性沒有反應計畫、產品特性沒有規格、
  沒有量測方法或頻率都會標紅並列出。給了 `fmea` 時列出高風險（AP = H、RPN 達門檻或特殊特性）卻沒有管制列的失效模式，可一鍵帶入，
  工序名稱相符時併入既有工序。工具函式 `validateControlPlan`、`fmeaCoverage`、`controlRowFromFmea`。互動元件文件新增一節。
- **ReliabilityQuadrantChart 設備可靠度象限圖**（charts）：由故障紀錄算出每台設備的 MTBF（x 軸，對數）、MTTR（y 軸）與可用度，
  以目標值（`targetMtbf` / `targetMttr`）或中位數分成四個象限：常壞又難修（優先處理）、常壞但好修（可靠度問題）、少壞但難修（維修性問題）、少壞好修；
  點的大小是停機時間。重疊的故障紀錄合併計算、裁切到觀察期間；沒有故障的設備列在圖下方。點選或按 Enter 選取設備（`v-model:selected`），
  給了 `periods` 時畫出各期的移動軌跡。工具函式 `reliabilityStats`、`quadrantTargets`、`reliabilityQuadrant`、`reliabilityTrail`。新增文件頁。
- **SmedChart 換線時間分析**（charts）：SMED 用的時間軸，每位人員一列；停機期間（紅底）裡是內部作業，停機前後是外部作業（`phase`）。
  點選或按 Enter 把作業在內部 / 外部之間切換（`v-model:elements`、`toggle` 事件），`fixed` 的作業不能轉；多人並行時停機時間取最忙的人。
  給 `baseline` 時摘要顯示改善前後的停機時間與縮短比例，另有總作業時間與內部作業比例。
  工具函式 `smedLayout`、`toggleSmedType`、`smedReduction`。新增文件頁。
- **ChptMrpGrid 物料需求計畫表**（ui）：單一料號的 MRP 時間分期展開——毛需求、預計到貨、預計在庫、淨需求、計畫收料、計畫下單。
  批量規則支援逐批、固定批量、最小批量與倍數、期間訂購量（`lotRule`），考慮安全庫存與前置時間；毛需求與預計到貨可直接修改
  （`v-model:gross`、`v-model:scheduled`），表格立即重算。照前置時間已來不及下單的需求標為逾期下單，下方列出下單建議。
  工具函式 `mrpExplode`。資料展示文件新增一節。
- **ChptHeijunkaBox 平準化箱**（ui）：各產品的需求用 goal chasing 排成數量與品種都平均分散的生產順序（需求 3:2:1 → A B A C B A），
  再分到各時段（pitch）的格子。看板卡可以拖曳（只在同一產品內換時段）或聚焦後用 ← → 移動（`v-model`、`move` 事件），
  上方即時顯示目前順序與理想比例的最大偏差，下方是各時段張數與容量（`capacity`，超過標紅）；一鍵自動平準化。
  工具函式 `levelSequence`、`slotPlan`、`mixDeviation`、`moveHeijunkaCard`。佈局與流程文件新增一節。
- **ChptCalibrationBoard 量具校驗**（ui）：量具清單依急迫程度排列（逾期、未校驗、即將到期、正常、停用），可依狀態篩選、搜尋編號 / 名稱 / 保管單位。
  展開一支量具看校驗紀錄（as-found / as-left、證書編號）並登錄新結果（`v-model:gauges`、`record` 事件）。
  **超差影響評估**：as-found 超差時，依使用紀錄（`usage`）列出從上一次合格校驗以來用這支量具量過的批號。手機寬度只留編號、名稱與狀態。
  工具函式 `calibrationStatus`、`daysUntilDue`、`impactedLots`、`recordCalibration`、`sortGauges`。表單文件新增一節。
- **ChptToolLife 刀具 / 模具壽命**（ui）：每把刀具（模具）一張卡，已用次數對比壽命上限的進度條（含警戒線）、狀態（正常 / 警戒 / 超過壽命）、
  剩餘次數與依每小時用量推算的剩餘時間；可篩選需要注意的、依剩餘壽命 / 工站 / 名稱排序。`lockExpired` 時超過壽命的標示鎖定（`isLocked(id)`）。
  換刀時選原因、填備註，用量歸零並寫入紀錄（`v-model:tools`、`replace` 事件）；紀錄統計平均實際壽命與提早換刀次數。
  工具函式 `toolStatus`、`remainingUses`、`remainingHours`、`lifeStats`、`replaceTool`、`sortTools`。佈局與流程文件新增一節。
- **ChptNcrDisposition 不合格品處置（MRB）**（ui）：把一張 NCR 的不良數分配到重工、報廢、特採、退供應商、全檢挑選，合計必須剛好等於不良數，
  還差或超過多少會直接標出，可以一鍵把剩下的數量填進某一項。特採必填理由、退供應商必填供應商（或用單頭的預設供應商）。
  即時算出損失金額（報廢 = 單位成本、重工 / 挑選 = 每件處理成本）與可向供應商求償的金額，並依處置方式與金額門檻（`rules`）列出需要的簽核角色；
  分配正確才能送出（`submit`）。工具函式 `validateDisposition`、`dispositionCost`、`requiredApprovers`。表單文件新增一節。
- **CumulativeFlowChart 累積流量圖**（charts）：每天各階段的件數疊成帶狀（完成在最下面），垂直距離是在製（WIP）、水平距離是交期，
  某條帶狀越來越寬就是瓶頸。上方摘要是平均 WIP、產出率、以利特爾法則估算的交期與瓶頸階段（期間內件數增加最多的階段，圖例同時標出）；
  滑過或聚焦後用 ←/→、PageUp/PageDown（一次七步）、Home/End 移動游標，圖上畫出當天的 WIP 與這天到達的件數要幾天才會全部完成。
  `startStage` 指定起算階段（承諾點），日期不需要等距；點選或按 Enter 送出 `select`。
  工具函式 `cfdPoints`、`summarizeFlow`、`cfdStartIndex`。新增文件頁。
- **CapacityLoadChart 產能負荷圖**（charts）：生管排程看「哪一週、哪個工作中心會塞爆」。每期一根柱子依訂單堆疊，虛線是產能（每期相同或逐期不同），
  超出產能的部分加斜線標示，柱頂是利用率；可切換工作中心（`v-model:workCenter`）。下方是平準化建議：把超載期間可移動的工作
  （優先序低、時數小的先）移到最近放得下的期間——先提早，往後不超過交期 `due`，`movable: false` 的不動，消不掉的超載會明確列出；
  可逐項或全部套用（`v-model:items`、`apply` 事件），`readonly` 時只看建議。鍵盤 ←/→/Home/End 逐期瀏覽。
  工具函式 `periodLoads`、`suggestLoadMoves`、`summarizeLoad`、`capacityOf`。新增文件頁。
- **CapabilitySummaryChart 多特性製程能力總覽**（charts）：幾十個量測特性的 Cpk（或 Ppk，`v-model:index`）一次看完。每列一個特性：點是指標、橫線是 Bissell 近似的信賴區間、
  空心菱形是另一個指標（Cpk 與 Ppk 差距大代表組間有漂移）；底色依門檻（`thresholds`，預設 1.0 / 1.33 / 1.67）分成不足 / 勉強 / 可接受 / 充足，上方列出各等級數量。
  預設能力最差的排最前面，也可依名稱或分組排序；點選或用鍵盤（↑ ↓、Enter）選一列，下方以 CapabilityHistogram 顯示分布與預估 PPM。單邊規格、資料不足或沒有變異時標為無法計算。
  工具函式 `summarizeCapability`、`capabilityInterval`、`capabilityLevel`、`capabilityCounts`。新文件頁「製程能力總覽」。
- **ChptPickList 揀料清單**（ui）：依工單從儲位揀料。掃「料號」、「料號*數量」或「料號*數量*批號」累加已揀數並記錄批號（掃描框沿用 ChptScanInput）；
  料號不在單上、超過需求（`allowOver` 可放寬）、已經揀完、無法解析都會擋下並說明，掃到替代料時先詢問。清單依儲位自然排序（A-2 在 A-10 前面）或需求順序，
  可隱藏已完成；給了庫存數會標出缺料。上方是完成項數與數量進度、下一項提示；可撤銷上一筆，全部揀完時送出 `complete`。
  工具函式 `applyPickScan`、`parsePickScan`、`pickLineStatus`、`summarizePick`、`compareStorageLocation`。佈局與流程元件文件新增一節。
- **ChptRouteCard 製程途程卡**（ui）：工單的途程與報工進度。工序依序排列，上一站的良品就是下一站的投入；每站顯示投入 / 良品 / 不良 / 在製與良率，
  狀態（完成、進行中、待開工、未到站）與目前站一目了然。上方是完成數、累計良率（1 − 累計不良 ÷ 投入，做到一半也有意義）、直通率 RTY（各站良率相乘）、
  不良與在製。有在製的站可以直接報工（預設帶入在製數，超過可報工數或數量不合法時擋下），報工比投入多時警示。
  工具函式 `summarizeRoute`、`reportRoute`。佈局與流程元件文件新增一節。
- **ChptShiftHandover 交接班紀錄**（ui）：交班人登錄交接事項（安全、品質、設備、物料、其他，可標「重要」）並寫交班說明，接班人簽收。
  未結案的事項自動帶入之後的每一班並標出已經跨了幾班（越久越紅），直到某一班結案並寫下處理結果；每一班分成「上一班帶入」「本班新增」「本班結案」三區，
  可依分類篩選。簽收前提醒未結的重要事項，簽收後那一班鎖定；← → 翻看之前的班次（`v-model:shiftId`）。事項與班次各自 v-model，
  另有 `add`、`close`、`acknowledge` 事件。工具函式 `handoverView`、`handoverAge`、`handoverOpenByCategory`。互動元件文件新增一節。
- **ChptMeasurementSheet 量測記錄表**（ui）：首件檢驗（FAI）、巡檢的量測輸入。每列一個量測項目（圖面球號、規格、特殊特性 CC / SC、量具），每欄一個樣品；
  規格可用標準值 ± 公差、上下限或單邊規格，計數值項目選 OK / NG。輸入後立即判定（界限上算合格，避免浮點誤差誤判），超差的格子標紅，
  右側是最小 / 最大值與「最偏離中心」的位置。按 Enter 跳下一格（`entryOrder`：同一樣品往下，或同一項目往右），只送 Enter 的數位量具也會寫入。
  上方是整張表的判定（合格 / 不合格 / 未完成）、完成度與不合格樣品；`change`、`complete` 事件方便逐筆存檔。
  工具函式 `judgeMeasurement`、`measureLimits`、`parseMeasure`、`summarizeMeasure`、`tolerancePosition`。表單元件文件新增一節。
- **SpaghettiDiagram 動線圖**（charts）：人員或物料在廠區內的移動路線（精實改善的義大利麵圖）。站點與背景區域（`zones`）畫在平面圖上（公尺），每條路線依序連接，
  同一段走越多趟線越粗、單向時畫箭頭、多條路線共用一段時左右錯開，紅圈標出不同路段的交叉；距離可用直線或沿走道的直角距離（`metric`，直角轉角自動避開其他站點）。
  上方是總移動距離、趟數、平均每趟、交叉與重複路段；下方是各路線的距離 × 趟數與最常走的路段，點圖例可單獨標示一條路線。
  給了改善前的路線（`baseline`，布置有變動時加 `baselineStations`）就能切換改善前 / 後或並排比較（同一比例尺），列出距離減少比例、少走的距離與交叉變化。
  工具函式 `summarizeSpaghetti`、`compareSpaghetti`、`stationDistance`。新文件頁「動線圖」。
- **AttributeAgreementChart 屬性一致性分析**（charts）：目視檢查、良 / 不良判定的量測系統分析（屬性版 Gage R&R）。兩張圖分別是評估者內與評估者 vs 標準，
  每位評估者一個點與 95% Clopper–Pearson 精確信賴區間，低於 `target` 的點以紅色標示；摘要表另列評估者之間、所有評估者 vs 標準，
  以及 Kappa（評估者內與之間用 Fleiss，vs 標準用 Cohen；≥ 0.9 很好、≥ 0.7 可接受）。誤判明細列出每人「標準 X → 判 Y」的次數與前後不一的零件數，
  零件明細標出判錯（紅）與前後不一（黃）。沒有標準答案時只分析評估者內與之間；欄位名稱可用 `part` / `appraiser` / `rating` / `standard` 指定。
  工具函式 `analyzeAgreement`、`fleissKappa`、`cohenKappa`、`clopperPearson`、`kappaLevel`。新文件頁「屬性一致性分析」。
- **ContourPlot 回應曲面等高線圖**（charts）：兩個因子對反應值擬合二次模型（ŷ = b0 + b1x1 + b2x2 + b11x1² + b22x2² + b12x1x2，計算時先編碼到 −1 ~ +1），畫成 viridis 色階的等高線與色階尺。
  標出範圍內的最佳點（`goal`：最大、最小或最接近 `target`）與駐點（最大 / 最小 / 鞍點，在範圍外時只列文字）；`spec` 的規格外區域加斜線、邊界畫虛線，並算出符合規格的比例。
  滑過或用方向鍵移動游標查看預測值（`hover` 事件，Home 跳到最佳點）。資料不足 6 點或設計估不出二次項時自動退回一次 + 交互作用或平面模型，顯示 R² 與調整後 R²。
  工具函式 `fitResponseSurface`、`stationaryPoint`、`findContourOptimum`、`predictContourGrid`。新文件頁「回應曲面等高線圖」。
- **ChptSwimlane 泳道流程圖**（ui）：跨部門 / 角色的作業流程（SOP、異常處理、ECN）。每條泳道是一個部門或角色，節點有開始 / 步驟 / 判斷 / 文件 / 結束五種形狀，
  可標負責人與作業時間；欄位依流程先後自動排列（同泳道重疊時往後推，`col` 可指定最小欄位），回頭的連線（重工、退回）自動判斷並以虛線從下方繞回，
  判斷節點的多條分支從不同頂點出去。上方是總作業時間與最長路徑（可標示），各泳道左側是該部門的時間合計。方向鍵在節點間移動（← → 沿著流程、↑ ↓ 換泳道），
  Enter 選取看詳細內容與下一步（`v-model:selected`）；可匯出整張圖的 PNG。工具函式 `layoutSwimlane`、`swimTotals`、`swimLongestPath`。佈局與流程元件文件新增一節。
- **ChptRecipeEditor 配方參數編輯**（ui）：設備配方的參數修改與送出。參數依群組列出（可收合、搜尋、只看變更），支援數字 / 文字 / 開關 / 選項，帶單位與上下限檢查；
  給了標準配方（`golden`）會逐項比較，標出與標準相同、容許範圍內（`tolerance`）或偏離，可單項或全部套用標準值。修改在草稿上進行，右側列出原值 → 新值，
  可逐項還原；關鍵參數（`critical`）要填原因才能儲存。`save` 事件送出新值、變更（含原因）與一筆可直接放進 ChptAuditTrail 的紀錄。
  工具函式 `validateRecipe`、`diffRecipe`、`recipeGoldenDiff`、`recipeAuditEntry`。資料展示元件文件新增一節，示範儲存後接到變更紀錄。
- **ChptPmSchedule 保養計畫**（ui）：設備預防保養（PM）的到期追蹤與完成登錄。每個項目依時間（`everyDays`）、用量（`everyUsage`，例如打件次數、運轉小時）或兩者先到者排程，
  下次到期從最近一次完成起算。「依設備」列出逾期 / 即將到期 / 正常（`dueSoonDays`、`dueSoonRatio`）與用量進度，現場可登錄完成（日期、用量讀值、執行人、結果、備註；
  檢查日期不在未來、不早於上一次、讀值不倒退），展開紀錄可看每次是否準時；「月曆」（`v-model:view`、`v-model:month`）顯示當月預定、已完成與逾期，
  只依用量的項目給 `usagePerDay` 就能推估日期，窄螢幕改為依日期列出。上方是準時達成率（每次完成對照當時的到期條件，`toleranceDays` 寬限，逾期未做算一次未達成）。
  工具函式 `pmPlanState`、`pmCompliance`、`projectPmDues`、`groupPmByEquipment`。佈局與流程元件文件新增一節。
- **ChptDowntimeLogger 停機原因登錄**（ui）：產線現場用的停機登錄面板。大按鈕「開始停機 / 復機」，停機中即時計時；
  原因是一棵樹（大類 → 細項），用大按鈕逐層點選（觸控友善），可以停機當下選、也可以復機後再補選；沒選原因的停機另外標示並計數。
  事件列表可展開修改開始 / 結束時間與備註，檢查結束在開始之後、不能在未來、不能與其他停機重疊；也能補登過去的停機。
  統計本班（`from` / `to`）停機合計、次數、最長一次與各大類時間，跨班的停機只算落在時段內的部分。
  原因可對應 OEE 六大損失（`oeeLoss`），`downtimeToOeeLosses` 直接換算成 OeeChart 的損失時間。
  工具函式 `summarizeDowntime`、`downtimeToOeeLosses`、`validateDowntime`、`formatDowntime` 等。互動元件文件新增一節。
- **DoeEffectsChart 實驗設計效果圖**（charts）：2^k 全因子 / 部分因子實驗的效果分析，三張圖切換（`v-model:view`）：標準化效果柏拉圖（依 t 值排序，虛線為 t 臨界值，
  顯著的項目以主色標示）、主效果圖（每個因子低 / 高水準的平均與總平均）、交互作用圖（每對因子一張，兩條線不平行就有交互作用，顯著者標 *）。
  有重複實驗時用組內變異（pure error）判斷顯著，沒有重複時用 Lenth 法（PSE、自由度 = 項目數 / 3）；分析到二階或三階交互作用（`maxOrder`）。
  因子水準自動判斷（數字由小到大）或用 `levels` 指定，略過中心點；因子不是剛好兩個水準時提示。工具函式 `analyzeDoe`、`doeCodeDesign`、`mainEffectMeans`、`interactionMeans`。
  新文件頁「實驗設計效果圖」。
- **OeeChart OEE 損失瀑布**（charts）：從計畫生產時間依序扣掉六大損失——設備故障、換線調整（稼動損失）→ 小停機、速度降低（性能損失）→ 啟動不良、製程不良（品質損失），
  剩下的是有效時間；瀑布圖以連接線串起每一段，滑過看時間與占計畫時間比例。上方列出 OEE = 稼動率 × 性能稼動率 × 良率，與目標比較（預設世界級水準 85% / 90% / 95% / 99.9%，
  `benchmark` 可自訂或關閉）並指出最大的單項損失。多台設備時下方並排比較（有效時間與三類損失的比例條），點選切換（`v-model:selected`）。
  工具函式 `computeOee`、`oeeFromCounts`（由停機時間、理想週期時間、生產數、良品數換算六大損失）。文件放在 KPI 卡片與小圖頁。
- **EwmaCusumChart 小偏移管制圖**（charts）：一般個別值管制圖對 1.5σ 以下的偏移反應很慢；EWMA 與 CUSUM 累積過去的資訊，0.5～1σ 的偏移也能在十幾點內發出訊號。
  上半部 EWMA（λ、L 可調）與隨點數展開的管制界限、原始量測值（淡）；下半部表格式 CUSUM 的 C⁺ / C⁻（C⁻ 畫在 0 下方）與決策界限 ±H（k、h 可調）。
  發出訊號時估計偏移開始的位置（虛線）與新平均；μ0、σ 不給時用資料平均與移動全距估計。`mode` 可只顯示其中一張；鍵盤（slider）逐點查看、Enter 送出 `point-click`；
  報讀用表格。工具函式 `ewma`、`cusum`（含 `shift` 估計）。文件放在 SPC 管制圖頁。
- **ChptAuditTrail 變更紀錄**（ui）：MES 參數、配方、主檔的稽核軌跡。依日期分組（今天 / 昨天）的時間軸，每筆顯示時間、人員、動作（新增 / 修改 / 刪除或自訂）、對象與備註，
  欄位變更以「原值 → 新值」呈現（`<del>` / `<ins>`，報讀器讀完整句子）。依人員、欄位、關鍵字（含欄位名稱與新舊值）、日期區間篩選；分頁顯示更多；匯出 CSV（每個欄位變更一列）。
  勾選兩筆比較那兩個時間點的完整內容（從變更推回快照，不需另外存版本）；`revertable` 時送出還原單一欄位（`revert`）或整個版本（`revert-version`）的事件。
  工具函式 `auditSnapshot`、`compareAuditSnapshots`、`filterAudit`、`groupAuditByDay` 等。
- **Chpt8DReport 8D 報告**（ui）：客訴與品質異常的問題解決流程。左邊是 D0–D8 步驟與狀態（未開始、進行中、已完成、逾期；手機上橫向捲動並自動捲到目前步驟），右邊編輯目前的步驟：
  每步都有負責人、期限與說明；D1 團隊成員（指定組長）、D2 5W2H、D3 / D5 / D6 對策（負責人、期限、完成）、D4 發生原因與流出原因各一條 5 Why 與根本原因（需勾選已驗證）、
  D7 預防再發（FMEA、管制計畫、作業標準書、教育訓練、水平展開）。「標記完成」前檢查各步的必填，沒填齊會列出缺什麼；完成後跳到下一個未完成的步驟並記錄完成日期。
  D4 有插槽（例如放 ChptFishbone）；可匯出 Markdown 文字、列印整份報告。工具函式 `eightDMissing`、`eightDProgress`、`eightDText` 等。
- **ChptValueStreamMap 價值流圖**（ui）：精實生產分析一條產品族從供應商到客戶的物流與時間。工站方塊列出週期時間 C/T、換線時間 C/O、稼動率、不良率與人數；
  工站之間是庫存三角（數量與天數，數量以每日需求換算）與物流方式（推式、拉式超市、先進先出）。底部時間梯：庫存天數在上、週期時間在下，合計前置時間、加值時間與流程效率（PCE，
  一天以客戶的每日可用時間計）。由每日需求與可用時間算出節拍時間，週期時間超過節拍的工站標紅並顯示負荷，最慢的工站標為瓶頸；可選取工站（`v-model:selected`）。
  工具函式 `vsmMetrics`、`vsmTaktTime`、`vsmInventoryDays`、`vsmProcessLoad`。
- **ChptFmeaTable FMEA 分析表**（ui）：製程 / 設計 FMEA。每列一個失效模式，評嚴重度 S、發生度 O、偵測度 D（1–10），算出 RPN 與 AIAG-VDA（2019）的處置優先等級 AP（H / M / L）——
  RPN 會讓不同組合乘出同樣的數字，AP 先看嚴重度，兩者並列。RPN 達 `threshold` 標紅、嚴重度 9–10 標紅；連續相同的製程步驟只顯示第一列。展開一列可編輯影響、原因、預防 / 偵測管制、
  特殊特性（CC / SC）、改善對策（負責人、期限、完成，逾期以當地日期判斷）與改善後重新評分（顯示 RPN 前後與新的 AP）。依 AP 篩選、依 AP / RPN / 嚴重度排序、搜尋（含對策與負責人）、
  匯出 CSV；摘要列出各 AP 數量、逾期對策、高優先卻沒有對策的項目、改善前後 RPN。工具函式 `fmeaRpn`、`fmeaActionPriority`、`fmeaSummary`、`sortFmea`、`filterFmea` 等。
- **ChptLabelDesigner 標籤設計器**（ui）：產品、外箱、棧板、物料標籤。以 mm 為單位的畫布（標籤寬高、DPI 可設），放文字（pt、粗體、對齊、多行）、Code 128 / Code 39 條碼、
  QR code、線條、方框、圖片；拖曳移動與控制點改大小，貼齊格線、其他元素的邊與中線、標籤中線（洋紅色參考線），QR code 保持正方形；旋轉、鎖定、圖層順序、複製、對齊（單選對齊標籤、
  多選對齊選取範圍）、復原 / 重做；屬性面板與可用鍵盤操作的圖層清單；方向鍵移動（Shift 10 倍、Alt 0.1 mm）、Delete、Ctrl + D / A / Z / Y。內容寫成 `{{lotNo}}` 綁定欄位
  （「插入欄位」選單），設計時顯示範例資料、預覽（`v-model:preview`）與輸出時代入；`v-model` 為版面 JSON。輸出：PNG（依 DPI）、列印（每筆一頁、頁面等於標籤大小）、
  ZPL II（`toZpl()`，Zebra 標籤機）。工具函式 `labelSvg`、`labelToZpl`、`bindLabelTemplate`。
- **MarimekkoChart 馬賽克圖**（charts）：兩個維度的組成，例如各產線的不良類型。欄寬為各欄總量、欄內高度為各類別比例（同一格多筆加總、負值與 0 略過），
  格內標出欄內百分比、欄下標出名稱與占比；`sortColumns` / `sortSegments` 依總量排序，`maxSegments` 把其餘類別併成「其他」（灰色、固定在最後）。
  `mode="residual"` 改以 Pearson 殘差上色（紅比預期多、藍比預期少）找出特別的組合，`mekkoChiSquare()` 給整體卡方值。
  滑過看數量與比例、點格子送出 `cell-click`、點圖例標示類別（`v-model:selected`）；鍵盤 ←→ 換欄、↑↓ 換類別念出、Enter 送出、Esc 取消標示；隱藏資料表。
- **ChptFishbone 魚骨圖（特性要因圖）**（ui）：品質異常分析、8D 的 D4 根本原因。右邊魚頭是問題、大骨是分類（預設 5M1E：人員、機器、材料、方法、環境、量測，可自訂），
  原因接在大骨上最多 3 層；原因可標記主要原因（紅色粗線 + ★）、已驗證（✓）、已排除（刪除線，與主要原因互斥），可附備註。`editable` 時直接在圖上操作：
  + 新增原因或次要原因、雙擊 / Enter 行內編輯（新的原因留白即取消）、選取後用工具列標記或刪除，分類名稱與問題也可以改；tree / treeitem 角色，
  ↑↓ 依序、←→ 上下層、Insert / + 新增、Delete 刪除、P / V / X 標記。`v-model` 為結構化資料；工具函式 `fishboneOutline`（文字大綱）、`fishAddCause` 等。
- **MultiVariChart 多變異圖**（charts）：變異主要來自哪裡（位置內 / 位置間 / 時間）。`factors` 由外到內 1～3 層（例如日期 → 機台 → 模穴）：最外層並排成區塊（虛線為區塊平均）、
  中間層是 x 位置（菱形為位置平均並連線）、最內層在同一位置錯開並連成一條線（各自的平均，可點圖例標示），可畫出個別量測值與規格線（`lsl` / `usl` / `target`）；
  上方依巢狀平方和列出各變異來源（各層與組內重複量測）的占比並標出最大的來源。滑過看位置統計、點選送出 `position-click`；鍵盤 ←→ 切換位置念出統計；
  位置多時變寬並左右捲動；隱藏資料表。工具函式 `buildMultiVari`。
- **ChptOrgChart 組織圖**（ui）：組織架構、產線責任歸屬、簽核層級。由上往下或由左往右（`orientation`）的樹狀版面，節點顯示頭像（沒有時為縮寫）、名稱、職稱與色條；
  節點可展開收合（顯示底下有幾個，被點的節點在畫面上不動）、`defaultExpandDepth` 預設展開層數；拖曳平移（拖過不算點擊）、Ctrl + 滾輪 / 雙指 / 按鈕縮放、全部顯示；
  搜尋名稱與職稱（自動展開上層並移到畫面中央，Enter / Shift + Enter 切換結果）；`v-model:selected` 選取並標出到根節點的路徑；
  tree / treeitem 角色，方向鍵沿著樹移動（往下層時自動展開）、Enter 選取、空白鍵展開收合、`*` 展開兄弟；`#node` slot 自訂節點；下載 PNG（`exportPng()`）。
  工具函式 `orgFromFlat`（平面清單 + parentId 轉成樹）、`layoutOrg`、`searchOrg`。
- **GageRRChart 量測系統分析圖**（charts）：量具的量測變異夠不夠小（Gage R&R，交叉設計、ANOVA 法）。二因子 ANOVA 拆出重複性、再現性（作業員與作業員 × 零件交互作用）與零件間變異，
  交互作用不顯著（`interactionAlpha`）時併入誤差重算；% 貢獻度、% 研究變異（`multiplier` 6 / 5.15）、% 公差（`tolerance`）、ndc，依 %GRR（< 10% / 10～30% / > 30%）判定。
  一次畫出六張標準圖（變異成分、依作業員的 R 圖與 X̄ 圖、依零件、依作業員盒鬚圖、交互作用圖，`panels` 可挑選），滑過同一零件跨圖高亮、作業員圖例可標示；
  附變異成分表與 ANOVA 表，依零件圖可用鍵盤 ←→ 逐一念出；資料不完整時顯示原因。工具函式 `analyzeGage`（數值已與 statsmodels / scipy 對照）。
- **ChptMaskedInput 格式化輸入**（ui）：序號、MAC、IP、電話、料號、日期碼這類固定格式。格式字串 `#` 數字、`A` 字母、`X` 英數、`H` 十六進位、`*` 任意，
  後面加 `?` 可省略（IP 每段 1～3 位數）、`\` 跳脫，也可用 `tokens` 自訂；分隔符號自動補上（自己打也接受）、不合格式的字元擋掉並提示（`reject`、螢幕閱讀器念出可輸入什麼），
  貼上時清掉多餘符號，Backspace / Delete 跳過分隔符號、游標位置正確；聚焦時以底線顯示還沒填的位置。`mask` 給陣列依長度自動選（市話 / 手機），
  `unmask` 只存填入字元，`uppercase`、`validate`（例如 `validIPv4`）、`complete` / `enter`（掃描槍）事件，可放進 ChptFormItem。
  常用格式 `MASK_PRESETS`（ipv4、mac、date、time、twMobile、twId）與工具函式 `formatMask`。
- **BumpChart 排名變化圖**（charts）：排名怎麼隨時間變（各線每月良率、供應商評分、各站停機時間）。每期依數值排名（`order` 大的或小的排前面，同分同名次）或直接給名次
  （`valueType="rank"`），名次 1 在最上、點裡寫名次，兩端標籤與首末期變化（▲ 進步 / ▼ 退步，名次相同時標籤錯開）；`display` 切換名次 / 實際值（實際值時標籤自動避讓）、
  `curve` 曲線 / 直線、缺期斷開。滑過或點選高亮一條（`v-model:selected`，高亮的疊在最上面但不改 DOM 順序，鍵盤焦點不會掉）、tooltip；
  鍵盤 ↑↓ 換序列、←→ 換期念出名次；期數多時變寬並左右捲動；隱藏名次表。工具函式 `bumpRows`、`rankPeriod`。
- **UpSetChart 集合交集圖**（charts）：哪些缺陷 / 警報 / 不良原因常一起出現（三個以上集合時取代文氏圖）。上方長條是每種組合的數量、下方矩陣的實心點與連線表示包含哪些集合、
  左側是各集合總數。資料可用 `items`（每個項目屬於哪些集合）或 `sets`（每個集合有哪些項目）；`mode` exclusive（剛好是這幾個，加總等於總數）/ inclusive（至少有這幾個）；
  `sort` 依數量 / 組合大小 / 集合順序，`minCount`、`minDegree` / `maxDegree`、`limit`、`includeEmpty` 篩選並標示略過數。滑過欄看數量與比例、滑過集合標出包含它的組合；
  點欄選取（`v-model:selected`、`combo-click` 附項目）；鍵盤 ←→ 移動、Enter 選取；窄畫面左右捲動；隱藏資料表。工具函式 `buildUpset`、`upsetCombos`。
- **ChptCommentThread 留言串**（ui）：異常處理紀錄、審查意見、工單討論。留言與回覆（兩層）、用 ChptMentionInput @ 提及、編輯（標示已編輯）、
  刪除（兩步確認；有回覆的留下「已刪除」佔位）、最上層可標記已解決（整串收起、可展開 / 重新開啟）、全部 / 未解決篩選、相對時間（每分鐘更新，滑過看完整時間）、
  附件標籤、頭像。只能改自己的留言（`moderator` 可改所有人的）、`readonly`。`create` / `edit` 事件附提及清單方便通知。資料函式 `addComment`、`updateComment`、
  `removeComment`、`countComments`。
- **HorizonChart 地平線圖**（charts）：幾十條時間序列放在同一張圖比較（各溫區、熱電偶、機台）。每條只佔一列，數值減掉基準線（`baseline`：0、`'mean'`
  或各序列的設定值）後，高於 / 低於基準各一種顏色、切成 `bands` 層摺疊，越深偏離越多；`scale` 每列各自比例或共用比例，`sort` 依最大偏離 / 平均 / 最新值 / 名稱。
  滑過時十字線對齊所有列、右側列出該時間的值與 tooltip（偏離量與基準），可用 `useChartSync` 跟 DualAxisComboChart 等同步十字線（`crosshairValue` / `crosshair-move`、`xDomain`）；
  缺值斷開；鍵盤 ←→ 移動時間、↑↓ 換列；隱藏統計表。工具函式 `horizonRows`、`sortHorizonRows`。
- **ChptMentionInput 提及輸入**（ui）：交接紀錄、異常回報、留言裡 @人員、#工單。輸入觸發字元後列出候選（`triggers` 各自給固定 `options` 或非同步 `search`，
  有防抖、丟掉過期結果），↑↓ 選擇、Enter / Tab 確定、Esc 關閉；提及以底色標籤顯示，刪除時整個移除、在名字中間打字變回一般文字；
  觸發字元前要是開頭、空白或標點（email 不會跳出）。v-model 為帶標記的字串 `@[名稱](id)`，`change` / `submit`（Ctrl / ⌘ + Enter）附純文字與提及清單，
  `mention-add` / `mention-remove`；字數上限與計數、自動長高、輸入法組字中不打斷。工具函式 `parseMentions`、`mentionMarkup`、`filterMentionOptions`。
- **ChptSortableList 拖曳排序清單**（ui）：製程步驟順序、點檢項目、選單設定、工單排程。拖曳把手排序（指標事件實作，觸控也能拖；`:handle="false"` 整列可拖），
  拖曳中有幽靈與放置指示線、Esc 取消；`maxDepth` > 1 時可巢狀（拖曳時往右成為上一項的子項、往左回上一層），有子項的可收合；
  同一個 `group` 的清單互相拖曳（`add` / `remove`、`put`）；`locked` 固定、`leaf` 不收子項、`canDrop` 自訂規則。鍵盤空白鍵拿起、方向鍵移動（←→ 調整層級）、
  空白鍵放下、Esc 取消，移動時以 aria-live 念出位置。樹狀工具函式 `sortMoveItem`、`sortFlattenTree`、`sortFindItem`。
- **ChptImageCropper 圖片裁切**（ui）：大頭照、缺陷照片、銘牌照片上傳前先裁好。拖曳框移動、拉 8 個把手調整大小、框外拖曳重畫；
  固定比例（`aspect` / 工具列 `aspectOptions`）、轉 90°（框跟著內容轉）、水平 / 垂直翻轉、滾輪與雙指縮放、中鍵平移；圓形遮罩（`shape="circle"`）、
  三分線、即時預覽。經 ref 取得 `getCanvas` / `getBlob` / `getDataURL`（指定 width / height / maxWidth、PNG / JPEG / WebP、底色）。
  鍵盤方向鍵移動、+ / − 調整大小；`v-model` 為轉過後的圖片像素座標。共用幾何函式 `cropResizeRect`、`cropRotateRect`、`cropOutputSize`。
- **RidgelineChart 山脊圖**（charts）：比較很多組的分佈形狀（各機台 / 各班 / 各批的量測值、每天的週期時間）。每組一條核密度曲線
  （頻寬 Silverman / Scott 或指定）、上下錯開部分重疊（`overlap`），曲線內畫中位數與 Q1 / Q3；`normalize` 選各自同高（比形狀）或共用比例
  （比集中程度）；`sort` 依中位數 / 平均 / 標準差 / 名稱。給 `spec`（LSL / USL / 目標）時畫規格線並在右側標出每組規格外比例。
  滑過 tooltip（n、平均 ± 標準差、中位數、Q1–Q3、範圍、規格外）、鍵盤 ↑↓ 移動、隱藏統計表。工具函式 `ridgelineGroups`、`sortRidgelineGroups`。
- **DumbbellChart 啞鈴圖 / 斜率圖**（charts）：每個項目「前 vs 後」—— 改善前後的不良率、上月與本月、目標與實際。空心點 = 前、實心點 = 後，
  依 `direction`（越大越好 / 越小越好 / 不判斷）以綠 ▲ / 紅 ▼ 標示變好或變差（`tolerance` 內算持平），圖例列出改善 / 變差 / 持平數量；
  右側變化欄（數值或百分比）、`sort` 依改善量 / 幅度 / 前值 / 後值 / 名稱排序、參考線、缺值只畫有的那一點。`mode="slope"` 改成斜率圖，
  兩側名稱自動避讓。滑過 tooltip、鍵盤 ↑↓ 移動、隱藏資料表；放不下的數值自動隱藏。工具函式 `dumbbellRows`、`sortDumbbellRows`、`dumbbellSummary`。
- **NetworkGraph 關係圖**（charts）：設備相依、警報關聯、物料共用這類「誰跟誰有關係」的資料。力導向版面（初始位置固定，同樣資料每次排出來一樣；
  資料小改時保留位置只微調）、節點大小 = 數值或連線數、線寬 = 權重、同群組同色並聚在一起；`directed` 畫箭頭。滑過 / 點選高亮相鄰節點，
  點選後 Shift + 點另一個節點顯示最短路徑（`path` 事件）；拖曳節點會釘住（雙擊放開）、拖曳空白處平移、Ctrl + 滾輪與按鈕縮放、全覽；
  點圖例隱藏群組；節點超過 `canvasThreshold` 改用 Canvas。鍵盤依連線數順序移動、Enter 選取；`v-model:selected`、`dropped-links` 回報略過的連線，
  expose `fit`、`zoomBy`、`showPath`、`relayout`、`graph`、`view`；工具函式 `buildNetwork`、`networkShortestPath`。
- **ChptScheduler 週 / 日行事曆**（ui）：設備預約、會議室、保養排程。週檢視 7 天、日檢視可依資源（`resources`）分欄；時間重疊的事件自動並排，
  跨午夜的事件兩天各畫一段。空白處拖曳建立（emit `create`，由使用端決定是否新增）、拖曳事件移動（可換天 / 換資源）、拉下緣調整長度，
  都吸附到 `snapMinutes`；同一資源時間重疊標 ⚠、`locked` 事件不能動。現在時間紅線、點週檢視日期跳到日檢視；鍵盤方向鍵移動、
  Shift + 上下調整長度、Delete 送出 `delete`。`v-model:events` / `v-model:view` / `v-model:date`，expose `scrollToHour`、`goTo`、`conflicts`；
  共用排版函式 `schedLayoutColumn`、`schedConflictsOf`、`schedWeekDays`。
- **ChptCronInput 排程設定**（ui）：不用手寫 cron 也能設排程。選「每 N 分鐘 / 每小時 / 每天 / 每週 / 每月」再點選時間，或直接改 5 欄 cron 表達式，
  兩邊同步（簡易設定表達不了的切到「自訂」）；顯示可讀說明與接下來幾次執行時間（`showNext`），表達式錯誤時指出哪一欄。
  支援範圍、清單、間隔、月份與星期名稱，日與週同時限制時其一符合。另匯出 `parseCron`、`cronNextRuns`、`describeCron`、`isCronError` 與型別。
- **ChptJsonViewer JSON 檢視器**（ui）：看 API 回應、設定檔、記錄內容。樹狀展開 / 收合（`expandDepth`）、依型別上色；搜尋鍵或值並展開到符合的位置
  （上一個 / 下一個）；複製值、路徑（`rootName` → `response.data.items[3].name`）或全部；長陣列分段顯示（`pageSize`）、長字串截斷（`maxStringLength`）。
  給 `compare` 時標出新增、刪除、變更。鍵盤：↑↓ 移動、← → 收合 / 展開、C 複製值。另匯出 `diffJson`、`searchJson`、`jsonPathString`、`jsonType` 與型別。
- **ChptQueryBuilder 條件建構器**（ui）：讓使用者自己組查詢條件。AND / OR 群組可巢狀（`maxDepth`）、可整組取反（`allowNot`）；
  欄位依型別（text / number / date / select / boolean）給對應的運算子與輸入（介於、屬於可複選、是空的）。條目可拖曳排序或拖到別的群組；
  下方顯示可讀的條件文字；`validate()` 標出沒填完整的條件。`v-model` 是條件 JSON。另匯出 `evaluateQuery`（前端篩選）、
  `validateQuery`、`describeQuery`、`createQueryRule`、`createQueryGroup`、`queryOperatorsFor` 與型別 `QbField`、`QbGroup`、`QbRule` 等。

- **ChptBomTree BOM 結構**（ui）：多階 BOM 的樹狀表格（treegrid）。用量逐階連乘成每台用量，乘上生產數量（`v-model:buildQty`）就是需求；
  給了庫存（`stock`）就算缺料，`netting` 時先扣半成品庫存、同料號多處使用時共用庫存，關鍵料標示並統計。搜尋料號 / 品名 / 位置號會展開
  到那一層並列出用在哪裡（where-used）；給舊版次（`compare`）就標出新增、刪除、用量變更。只看缺料、全部展開 / 收合、鍵盤操作、匯出 CSV。
  另匯出 `explodeBom`、`bomWhereUsed`、`diffBom`、`flattenBom` 與型別 `BomItem` 等。
- **ChptAqlSampling 抽樣檢驗**（ui）：依 ANSI/ASQ Z1.4（ISO 2859-1）單次抽樣、正常檢驗。輸入批量與檢驗水準，各缺點等級（`classes`）依 AQL
  查出樣本代字、樣本數、Ac / Re（表 II-A 的箭頭依標準換方案；樣本數 ≥ 批量時全檢）。邊檢驗邊記錄已檢數與不良數，達 Re 立刻判定拒收、
  檢完且 ≤ Ac 允收（`verdict` 事件）；依最近各批結果（`history`）提示轉換（加嚴、減量、停止）。`v-model` 保存整筆紀錄。
  另匯出 `aqlCodeLetter`、`aqlNormalPlan`、`aqlVerdict`、`aqlSwitchingAdvice`、`AQL_LEVELS`、`AQL_VALUES` 與型別 `AqlPlan` 等。
  加嚴與減量的方案表未內建。
- **ChptSkillMatrix 技能矩陣**（ui）：作業員 × 工站 / 技能的多能工管理。等級 0–4（ILUO）用圓餅圖示；等級 ≥ `qualifyLevel` 且證照未過期算合格。
  最下列每個技能的合格人數，低於 `required` 標紅；最右欄每人合格的技能數；證照快到期（`warnDays`）與已過期標示。
  篩選班別、搜尋人員；點格子循環等級（或選定等級後點）、鍵盤方向鍵移動與數字鍵 0–4 設定。`v-model:matrix` 與 `change` 事件。
  另匯出 `skillCoverage`、`skillMatrixSummary`、`setSkillLevel`、`isSkillQualified` 與型別 `SkillDef`、`SkillPerson`、`SkillMatrixData` 等。
- **ChptHourlyBoard 逐時產出看板**（ui）：產線的 hour-by-hour board。每個時段：計畫、實際（可填）、差異、累計差異、達成率；
  落後的已過時段要選原因（`reasons`），沒填的會標出來。上方摘要：目前應做（目前時段依時間比例）、實際、差異、達成率、班別預估。
  目前時段高亮、未來時段淡化；`now` 不給時用電腦時間。電視模式、匯出 CSV、跨午夜的班別。`v-model:slots` 與 `change` 事件。
  另匯出 `buildHourlySlots`（依班別、休息、產能產生時段）、`hourlySummary` 與型別 `HourlySlot` 等。
- **SunburstChart 旭日圖**（charts）：一次看好幾層的佔比（不良類別 → 原因 → 站別）。資料格式與 TreemapChart 相同；`levels` 圈數，
  點弧往下鑽、點中央或麵包屑回上層（`v-model:path`），最外圈送出 `node-click`。滑過時標出路徑、提示佔全部與佔上一層的比例；
  最內圈類別色、外圈沿用並漸淡；放得下的弧沿半徑放文字。鍵盤：← → 同一圈、↑ 往外、↓ 往內、Enter 往下、Esc 回上層。
  另匯出 `layoutSunburst` 與型別 `SunburstArc`。文件：新頁面「旭日圖」。
- **ProbabilityPlot 機率圖**（charts）：算 Cpk 前先確認分配。常態 / 對數常態 / Weibull（`v-model:distribution`），中位秩繪圖位置、
  配適線與 95% 信賴帶（帶外的點標紅），Anderson-Darling 檢定的 p 值與判定（`alpha`），算法與 Minitab 預設相同。`series` 可多組比較；
  統計表列出 N、平均 / 標準差（Weibull 為形狀 / 尺度）、AD、p 值。另匯出 `fitProbability`、`probabilityQuantile`、`normCdf`、`normInv`、
  `andersonDarling` 與型別 `ProbabilityFit` 等。文件：新頁面「機率圖（常態檢定）」。
- **LineBalanceChart 線平衡圖**（charts）：山積圖（Yamazumi）。每站一根堆疊長條（作業元素依 `kinds` 分類上色），疊上節拍線（`takt`），
  超過的站標紅；摘要顯示瓶頸、平衡率、總工時、理論最少人數。多人站週期 = 工時 ÷ 人數。`draggable` 時可把作業元素拖到別站
  （即時重新堆疊，鍵盤也能拿起 / 換站 / 放下），送出 `v-model:elements` 與 `move`。另匯出 `lineBalanceLoads`、`lineBalanceSummary`、
  `moveLineBalanceElement` 與型別 `LbStation`、`LbElement` 等。文件：新頁面「線平衡圖」。

- **ChptStorageMap 儲位圖**（ui）：倉庫 / 線邊倉的儲位配置與庫存。區 → 料架 → 層 → 格（缺的格位留空），依使用率、料號或效期上色（`v-model:mode`）；
  搜尋料號 / 品名 / 批號 / 儲位標出位置（`locate()` 可接掃描）。點儲位看明細；拖曳庫存或整格、或按「移動」再點目的儲位即可移庫
  （檢查停用與容量，`allowOverCapacity`），送出 `move` / `move-reject`。快到期（`warnDays`）與已過期標示；方向鍵在料架內移動。
  另匯出 `buildStorageLayout`、`searchStorageBins`、`checkStorageMove`、`moveStorageStocks`、`storageExpiryStatus` 與型別 `StorageBin`、`StorageStock` 等。
- **ChptFeederMap 上料防錯**（ui）：SMT / 插件線上料、換料防錯。掃站位（或點選）→ 掃料盤，跟 BOM 比對料號（含 `alternates` 代用料）：
  正確就上料並嗶一聲；錯料時紅色警示 + 警報音，必須確認才能繼續（`mismatch` 事件）。同一盤不能同時裝在兩個站位。
  站位圖依 `group` 分區，顯示料盤、剩餘數量（`lowQty` 低料、0 用完）、估計還能生產幾片（`perBoard`），可只看需要處理的。
  `v-model:loads`、`v-model:log`（含錯料）、匯出 CSV；`parseReel` 自訂料盤條碼格式。另匯出 `parseReelCode`、`feederSummary` 與型別 `FeederSlot` 等。
- **ChptWorkInstruction 作業指導書**（ui）：現場一步一步照著做（換線、保養、首件檢驗）。每一步有圖片（`marks` 編號標記）、說明、
  注意事項與規格；要勾選確認（`check.kind: 'confirm'`）或輸入量測值（`'measure'`，超出 `lsl` / `usl` 不能下一步）才能前進，
  `minSeconds` 要求至少停留幾秒。完成的步驟可以回去看、未完成的不能跳過；平板左右滑動、鍵盤 ← → 切換。
  `v-model:record` 保存每一步的時間與量測值（中斷後接著做），完成時送出 `complete(summary)`。另匯出
  `workInstructionBlockers`、`summarizeWorkInstruction`、`inSpec` 與型別 `WiStep` 等。
- **ChptAndonBoard 安東看板**：產線大螢幕的呼叫看板（維修、缺料、品質、主管，`types` 可自訂）。每站一張卡片：正常為綠；呼叫中依等待時間由藍轉黃轉紅
  （紅色閃動，`prefers-reduced-motion` 時不閃）；有人處理且未超時時為中性灰。未回應依「等了多久」、處理中依「處理了多久」升級（`thresholds`，分鐘）。
  呼叫、回應、完成都在卡片上操作（v-model 是呼叫清單；`raise` / `respond` / `resolve` 事件；同一站同一原因進行中時不重複）。
  `tv` 電視模式字更大、全螢幕按鈕、`activeFirst` 有呼叫的站排前面；新呼叫與「轉紅」以 aria-live 念出，`sound` 時響（可靜音）。
  新增 `shared/andon.ts` 與語系群組 `andon`。
- **CorrelationMatrix 相關矩陣**（charts）：找出哪些參數彼此相關、哪些跟良率有關。Pearson（線性）或 Spearman（等級，同分取平均排名），
  成對完整（缺值只排除那一對）；p 值用 t 分配（不完全 Beta 函數），不顯著（p ≥ `alpha`）的格子淡化。發散色階（`colors`），
  `v-model:clustered` 依相關性排序（平均連結聚類，距離 1 − |r|），`triangle="lower"` 只畫下三角。點一格（或 Enter）在下方畫這兩個參數的
  ScatterChart 與迴歸線、送出 `cell-click`。HTML 表格（`role="grid"`）：方向鍵、Home / End 移動，每一格有完整的 aria-label，
  目前格子的說明以 aria-live 念出；欄名直書，格子大小依寬度調整。新增 `charts/utils/correlation.ts`（`correlationMatrix`、
  `correlationPValue`、`correlationClusterOrder`）與語系群組 `correlation`；文件在「散佈圖、迴歸與相關」頁。
- **ParallelCoordinatesChart 平行座標圖**（charts）：多參數的製程視窗（哪些溫度 + 速度 + 壓力的組合良率高）。每個參數一條軸
  （`domain` 不給時依資料取整、`reverse` 越小越好），每一筆一條折線（缺值的軸斷開）。在軸上拖曳框選範圍、可多條軸一起框，
  拖動框選區平移、點一下軸清除；所有條件都符合的線保留顏色（`v-model:brushes`、`select`）。拖曳軸名稱換位置（`v-model:order`），
  鍵盤 ←→ 換位置、Delete 清除框選；窄的時候軸名稱上下交錯。`colorBy` 依數值（連續色階 `colorRange`）或文字（類別色）上色；
  線多於 `canvasThreshold` 時改畫在 Canvas。新增 `charts/utils/parallel.ts`、語系群組 `parallel` 與文件頁「平行座標圖」。
- **ChptPivotTable 樞紐分析表**：交叉分析（不良數依「線 × 不良代碼」、產量依「日期 × 機台」）。欄位拖到列、欄、值，或用欄位旁的按鈕
  （鍵盤可操作；區內可前後移、移除）；`v-model:config` 記住設定。值：加總、平均、計數、最小、最大、不重複計數（分組欄位只能計數），可同時多個。
  列可以多層，每一層小計、可展開收合（`defaultExpandDepth`）；多層欄合併標題；總計欄與總計列（`showTotals`）。熱度依數值深淺上色；
  `cell-click` 回傳這一格的條件與數值；匯出 CSV（最後一層的列 + 總計）。列多於 200 時只畫看得到的部分。
  分組值依欄位的 `order`、數字大小或字串（數字感知）排序，空白排最後。新增 `shared/pivot.ts`（`computePivot`…）與語系群組 `pivot`。
- **ChptTimeScrubber 時間軸回放**：把一段時間的資料重播（異常前後參數怎麼變、一個班怎麼演變）。播放頭（v-model，毫秒）可拖曳、
  點軌道跳過去；播放（`v-model:playing`）依倍速（`v-model:speed`、`speeds`）往前走，到結尾自動停止或 `loop`；分頁切走再回來時一次最多推進 250ms。
  事件標記（`events`：時間、說明、嚴重度或顏色）點了跳過去，另有上一個 / 下一個事件按鈕。範圍（`v-model:range`）拖兩端把手只看一段、播放只在範圍內。
  `sync` 傳入 `useChartSync()` 的結果時，播放頭同步到圖表十字線、範圍同步到 X 軸。播放頭與範圍把手都是 `role="slider"`：
  ←→（Shift ×10，步進依總長度自動取好讀的單位）、Home / End、PageUp / PageDown 跳事件、空白鍵播放。
  新增 `shared/timeScrubber.ts` 與語系群組 `timeScrubber`。
- **ChptApprovalFlow 簽核流程**：工程變更、異常處理單、採購單的簽核進度與簽核動作（v-model：`ApprovalFlowData`）。
  關卡依序進行；多人關卡可以是會簽（`mode: 'all'`，全部同意）或或簽（`'any'`，一人同意即可），任一人退回整份退回、後面的關卡不需簽核。
  每一關顯示花了 / 已經等了多久，超過 `slaHours` 標示逾時。委託（代理）：簽核人把這一關交給別人，由代理人決定。
  輪到 `operator`（或他是代理人）時出現簽核區：意見、同意、退回（`requireRejectComment` 時要寫原因）、委託（從 `delegates` 選，
  排除自己與這一關已經在簽的人）；送出 `approve` / `reject` / `delegate` 事件。新增 `shared/approval.ts` 與語系群組 `approval`。
- **TreemapChart 矩形樹圖**（charts）：階層的組成（不良依「廠 → 線 → 站 → 代碼」、成本依「部門 → 科目」）。面積是數量；
  點有子節點的方塊往下鑽，麵包屑回上層（`v-model:path`），最底層送出 `node-click`；`levels="2"` 一次看兩層（第一層有標題列）。
  `colorBy="group"` 每個子節點一個類別色，`"metric"` 依 `metric` 上色（群組依 value 加權平均）；`metricCenter` 設定時為發散色階
  （例如以目標值為中心），色階用 CSS `color-mix` 在主題色之間混色，亮 / 暗主題自動正確。放不下的方塊不放文字，文字有底色描邊。
  鍵盤：方向鍵依位置移動、Enter 往下、Esc / Backspace 回上層並把焦點放回原本那塊；附隱藏的資料表。
  新增 `charts/utils/treemap.ts`、語系群組 `treemap` 與文件頁「矩形樹圖」。
- **ScatterChart 散佈圖與迴歸**（charts）：看兩個變數的關係（爐溫與空焊率、錫膏厚度與良率）。分類用不同顏色、圖例可顯示 / 隱藏；
  直線迴歸 `regression`：`'all'`（全部一條虛線）/ `'category'`（每個分類一條）/ `'none'`，顯示迴歸式、R²、n；
  `showBand` 畫平均反應的 95% 信賴帶（t 分配）。拖曳框選 → `select` 事件，沒選到的點變淡並顯示選取數與平均；點一個點 → `point-click`。
  點數超過 `canvasThreshold`（預設 3000）時改畫在 Canvas，滑過與框選照常，主題切換時重畫；觸控時上下滑動仍可捲動頁面。
  附隱藏的迴歸統計表給螢幕閱讀器。新增 `charts/utils/scatter.ts`（`linearRegression`、`regressionBand`、`tQuantile975`）、
  語系群組 `scatter` 與文件頁「散佈圖與迴歸」。
- **ChptDiffViewer 參數比對**：比對兩組巢狀參數（配方 A / B、機台設定修改前後）。巢狀物件與陣列攤平成路徑比對，
  狀態分為變更、新增、刪除、容許內（數值差在 `tolerance` 內）與相同；數值顯示差值與百分比。`tolerances` / `units` 依路徑設定
  （`oven.zones[*].temp`、`conveyor.*`），`labels` 給路徑顯示名稱。樹狀顯示（只有一個子節點的群組併成一列，例如 `[1].temp`），
  群組摺疊時也標出底下幾處不同；`v-model:only-diff` 預設只顯示差異；各狀態數量也是篩選；搜尋路徑、名稱與值。
  窄於 560px 時改為「參數 | 基準 → 比對」兩欄，手機上不用左右捲動。新增 `shared/paramDiff.ts` 與語系群組 `diffViewer`。
- **ChptImageCompare 影像比對**：比對兩張同視野的影像（標準樣品與待測品、修改前後）。三種方式（`v-model:mode`）：
  滑桿（拖分隔線，`v-model:position`；沒放大時拖任何地方都會移動分隔線）、並排、疊圖（`v-model:opacity`，`v-model:difference`
  用差異混合：相同處變黑、缺件偏移發亮）。三種方式與並排兩格共用同一個縮放與位置 —— 縮放以「相對倍數 + 畫面中心的影像座標」記錄，
  切換方式、視窗縮放時看的仍是同一塊。雙擊放大 / 還原、Ctrl + 滾輪或兩指縮放、放大後拖曳平移（不會拖出空白）；
  鍵盤 + / − / 0、方向鍵，分隔線是 `role="slider"`。新增 `shared/imageCompare.ts` 與語系群組 `imageCompare`。
- **ChptAlarmCenter 警報中心**：要有人處理的設備 / 品質警報（v-model：`AlarmItem[]`）。依「未確認 → 已確認 → 暫停 → 已結束」、
  再依嚴重度與時間排序；嚴重度同時用顏色、圖示與文字。確認（記下 `operator` 與時間）、暫停（`shelveOptions` 分鐘，時間到自動回來）、
  升級；條件已恢復但沒人確認的仍算未確認、標「已恢復」。上方是各嚴重度未確認數量（也是篩選），檢視切換未處理 / 未確認 / 暫停 / 全部、
  搜尋訊息 / 代碼 / 來源、全部確認。未確認的嚴重警報色條閃動（`prefers-reduced-motion` 時不閃），新警報以 aria-live 念出；
  `sound` 時有未確認的嚴重 / 重要警報就定時響（可靜音）。鍵盤：↑↓ 移動、A 確認、S 暫停、E 升級、Enter 展開說明。
  事件 `ack` / `shelve` / `unshelve` / `escalate` 給後端；狀態與操作函式（`alarmState`、`sortAlarms`、`filterAlarms`、`ackAlarms`…）一併匯出。
- **RadarChart 雷達圖**（charts）：同時比較幾個對象在多個指標上的表現（供應商評分、各線 OEE 三率）。每一軸有自己的範圍
  （不給 max 時取最大值取整，`max` 讓所有軸共用刻度）；`lowerIsBetter` 的指標反轉方向、軸名稱標 ↓，整張圖「越大越好」一致。
  滑過點看數值、滑過圖例突顯、點圖例顯示 / 隱藏（aria-pressed，`visibility-change` 事件）；沒有值的軸畫在中心、不畫點。
  附隱藏的資料表（指標 × 系列）給螢幕閱讀器。新增 `charts/utils/radar.ts`（`radarScales()`、`radarRatio()`）與語系群組 `radar`。
- **ChptShiftRoster 排班表**：人員 × 日期的輪班表（v-model：`{ [人員 id]: { 'YYYY-MM-DD': 班別代碼 } }`）。填入模式：選筆刷後點格子、
  按住拖曳填一整段、Shift + 點填到上一次點的位置、橡皮擦清除（觸控拖曳是捲動，不填）；交換模式：拖到同一天另一個人身上互換。
  下方顯示每天每班排了幾人 / 需要幾人（`requirements` 可為函式，不足時紅字 ▲）；規則提醒（`rules`：兩班之間最少休息時數，含跨夜班；
  最多連續上班天數）以 ⚠ 標在格子上並列在下方，只提醒不阻止。右側統計上班天數。role="grid" 鍵盤操作：方向鍵、班別快捷鍵、
  Delete 清除、交換模式空白鍵拿起 / 放下；變更以 aria-live 念出。新增 `shared/shiftRoster.ts`（型別 `RosterShift`、`Roster` 與
  `rosterDates()`、`rosterCoverage()`、`rosterWarnings()`、`swapShifts()` 等）與語系群組 `shiftRoster`。
- **ChptFloorPlan 廠區配置圖**：把機台畫在廠區平面圖上。狀態資料與 ChptEquipmentWall 相同（`EquipmentItem` 加上 `x` / `y` / `w` / `h`），
  同一份資料可以兩種方式看。平面圖可用背景圖片（`backgroundSrc`）或區域（`zones`），座標用自己的單位。停機的外圈閃動（減少動態效果時不閃）；
  Ctrl + 滾輪 / 兩指縮放、拖曳平移、右下角按鈕（一般滾輪照常捲動頁面）；點機台看明細卡（`#detail` 插槽）；圖例可只突顯某個狀態。
  名稱放不下時縮短（放大後看到全名）、手機上框高跟著平面圖比例。鍵盤：方向鍵依位置移到最近的機台（移到畫面外會自動平移）、
  Enter / Esc、+ / − / 0 縮放。新增 `shared/floorPlan.ts`（`fitTransform()`、`zoomAt()`、`clampPan()`）與語系群組 `floorPlan`；
  狀態顏色與圖示移到 `shared/equipment.ts`（`EQUIPMENT_STATUS_COLOR`、`EQUIPMENT_STATUS_ICON`）與狀態牆共用。
- **ChptLogViewer 設備日誌**：設備、通訊、排程的即時日誌。固定列高的虛擬捲動（只畫看得到的列，幾萬筆也順）；等級篩選（含各等級筆數，
  debug 預設隱藏）、搜尋並標出關鍵字（`/pattern/i` 為正規式，寫錯時提示並退回一般搜尋）。跟隨最新：新紀錄進來時自動捲到底，
  往上捲就暫停並顯示「N 筆新紀錄」；以「上一次最後一筆」偵測新紀錄，呼叫端只保留最後 N 筆（筆數不變）時也正確。
  點一列看完整內容（多行訊息），可複製單筆或篩選後的全部、下載 .log。listbox + aria-activedescendant 鍵盤操作；新的 error / fatal 以
  aria-live 念出。新增 `shared/logViewer.ts`（`parseLogLine()`、`compileLogSearch()`、`filterLogs()`、`formatLogLine()` 等）與語系群組 `logViewer`。
- **SankeyChart 流向圖**（charts）：數量從哪裡流到哪裡 —— 各站流向與損失、不良品處置去向、物料到各線。線寬 = 數量；
  欄依最長路徑自動排、垂直位置來回調整減少交叉（自己實作，不引入 d3-sankey）；有循環的連線略過並以 `cycle` 事件回報。
  滑過節點高亮經過它的所有上下游流向、滑過連線看數量與佔來源流出比例；`linkColor`（來源 / 目標 / 中性）、`align`（justify / left）、
  節點自訂顏色、`autoResize`。窄的時候名稱依欄距截斷（完整名稱在 tooltip 與 aria-label）。鍵盤：↑↓ 同一欄、←→ 沿最大流量移動、
  Enter 點擊；附隱藏的資料表給螢幕閱讀器。新增 `charts/utils/sankey.ts`（`sankeyLayout()`、`sankeyLinkPath()`）、
  文件頁「流向圖」與語系群組 `sankey`。
- **ChptLotTrace 批號追溯圖**：客訴、召回、異常調查用。資料是「投入 → 產出」的關係（`links: { from, to, qty, unit }`），
  可往上游（用了哪些料）、下游（做成了什麼、出給誰）或雙向追溯。圖形檢視：查詢的批號在中間、上游在左、下游在右，連線標用量，
  依鄰居位置排序減少交叉；點一個批號高亮它與查詢批號之間的所有路徑。hold（隔離）紅框 + HOLD、suspect（可疑）虛線黃框；
  搜尋時其他批號變淡。清單檢視：上游、下游各一棵 ChptTree（循環資料只展開一次）。鍵盤：方向鍵沿著連線 / 同一欄移動、Enter 選取。
  新增 `shared/lotTrace.ts`（`traceLayers()`、`layoutTrace()`、`tracePath()`、`traceTree()`）與語系群組 `lotTrace`。
- **ChptChecklist 點檢表**：設備點檢、首件檢查、IPQC 巡檢用。三種項目：check（合格 / 不合格 / 不適用，大按鍵、顏色 + 圖示 + 文字、
  radiogroup 鍵盤操作）、measure（填量測值，依 `lsl` / `usl` 自動判定，可選 `numpad` 數字鍵盤）、text（記錄批號等）。
  不合格時出現原因欄（`requireNoteOnNg` 預設必填）；`allowPhotos` 可附照片（`photoReader` 可改成上傳後存網址）。
  上方進度條與不合格數，可篩選待處理 / 不合格；`validate()` 標出未填與缺原因的項目並捲到、聚焦第一個；`#footer` 插槽放簽名與送出。
  新增 `shared/checklist.ts`（`ChecklistItem`、`ChecklistResult`、`judgeMeasure()`、`checklistSummary()` 等）與語系群組 `checklist`。

- **ChptEquipmentWall 機台狀態牆**：產線看板、值班畫面用。每台一張卡：狀態（顏色 + 圖示 + 文字）、已持續多久、警報原因、
  工單 / 料號、稼動率與最多三個數值；停機的卡片整張帶紅。工具列的各狀態數量也是篩選（可多選），可搜尋名稱、編號、工單、料號，
  顯示平均稼動率。依 `group` 分組（標題顯示各狀態數量）、`sortBy="status"` 停機排前面、`density="compact"`。
  狀態改變時卡片閃外框，變成 `announceStatuses`（預設停機）時以 aria-live 念出。整面牆一個 Tab 停駐點、方向鍵依視覺位置移動。
  狀態名稱與 StateTimeline 相同（另有 offline）。新增 `shared/equipment.ts`（`EquipmentItem`、`EquipmentStatus`、
  `filterEquipment()`、`sortEquipment()`、`groupEquipment()`、`countEquipment()`、`averageUtilization()`）與語系群組 `equipment`。
- **CalendarHeatmap 日曆熱圖**（charts）：每天一格、顏色深淺代表數值；一欄一週、一列一個星期幾（`weekStart` 週一 / 週日），
  週期性規律一眼可見。預設把最小～最大值等分成 5 級（主色由淺到深），可用 `thresholds` + `colors` 改成門檻分級、
  `domain` 固定刻度；同一天多筆加總，沒有資料的日子只畫外框（和 0 不同），今天加粗外框。範圍比容器寬時可水平捲動、
  一開始捲到最近的日子，星期標籤固定在左側。鍵盤：↑↓ 一天、←→ 一週、Home / End、Enter 送出 `cell-click`，目前的格子以 aria-live 念出；
  ref 方法 `focusDate()`。新增 `charts/utils/calendarHeatmap.ts`、型別 `CalendarDatum` / `CalendarCell` 與語系群組 `calendarHeatmap`。
- **ChptDefectAnnotator 缺陷標註**：在產品照片、PCB 圖上標出缺陷位置與類型。點一下放編號標記、或切到「框」拖出範圍；
  標記可拖曳移動，選類型會套用到選取中的標記，工具列顯示各類型數量；旁邊的清單可改備註、刪除。座標存成 0–1 的比例
  （縮圖、全螢幕、列印都落在同一位置）。鍵盤：標註區按 Enter 於中央新增，標記是按鈕、方向鍵微調（Shift 加大）、Delete 刪除；
  新增 / 刪除以 aria-live 念出。`readonly` 只檢視。新增 `shared/defectMarks.ts`（`DefectMark`、`DefectType`、`rectFromCorners()`、
  `moveMark()`、`nextMarkId()`、`countByType()`、`markCenter()`）與語系群組 `defect`。
- **ChptSignaturePad 簽名板**：簽收、點檢確認、放行簽核用。線條平滑（二次貝茲曲線）、粗細隨書寫速度變化（筆有壓力值時隨壓力），
  高解析度螢幕不糊；簽名中不捲動頁面、多指觸控只取第一根手指。每簽完一筆更新 v-model（PNG data URL，空白為 null），
  可復原上一筆、清除；`trim` 只輸出有簽名的範圍、`exportBackground` / `exportType` 決定輸出格式；ref 方法 `toDataURL()`、
  `toSVG()`（向量）、`getStrokes()` / `setStrokes()`。v-model 傳入既有簽名圖時顯示在底下。簽名區固定白底（深色模式不反轉）。
  新增 `shared/signature.ts`（`createWidthTracker()`、`signatureBounds()`、`signatureToSVG()`、`signatureExportRect()`）與語系群組 `signature`。
- **ChptNumpad 數字鍵盤**：產線平板、觸控工作站用的大按鍵數字鍵盤（`size` sm / md / lg = 48 / 56 / 72px）。
  原本的值是選取狀態，直接按數字就取代；按「確定」（或 Enter）才更新 v-model 並檢查 `min` / `max`，超出範圍時顯示原因、
  不送出也不夾限。`precision`（0 = 只能整數）、`allowNegative`（有設負的 `min` 時自動顯示 ±）、`maxDigits`、
  `quickValues` 常用值、`layout`（calculator / phone）、`autofocus`（放進 ChptPopover 打開就能用實體鍵盤）。
  整組一個 Tab 停駐點，點按鍵不搶焦點；實體鍵盤支援數字、小數點（含逗號）、Backspace、Delete、Enter、Esc（只有改過時才攔下）。
  新增 `shared/numpad.ts`（`applyNumpadKey()`、`parseNumpad()`、`numpadText()`、`numpadRangeError()`、`numpadKeyFromKeyboard()`）
  與語系群組 `numpad`。
- **ChptCameraScanner 相機掃碼**：用手機或平板的相機讀條碼與 QR Code。優先用瀏覽器內建的 BarcodeDetector
  （QR、Code128、Code39、EAN 等），沒有時退回 jsQR（動態載入，只能讀 QR，畫面會提示）。`v-model:active` 開關相機；
  同一個碼在 `dedupeMs` 內只送一次 `scan`；`continuous=false` 掃到一次就關。掃到時嗶聲 / 震動 / 閃一下（`feedback`），
  並以 aria-live 念出。權限被拒、找不到相機、相機被占用、非 HTTPS 都有說明（可重試的才有重試鈕）；
  有多顆鏡頭時可切換；分頁切到背景時自動關相機、回來再開。新增 `shared/cameraScan.ts`
  （`createDetector()`、`classifyCameraError()`、`cameraAvailability()`、`createDeduper()`）與語系群組 `cameraScanner`；
  `jsqr` 從 devDependencies 移到 dependencies。

- **ChptBarcode 一維條碼**（Code 128 / Code 39）：工單、批號、箱號標籤用。Code 128 可編完整 ASCII、自動切換字集
  （連續數字兩位一組）；Code 39 可加 mod 43 檢查碼。SVG 繪製、模組寬度取整數像素、左右留靜區，深色模式不反轉；
  內容含無法編碼的字元時顯示錯誤。`toSVG()` 取得 SVG 原始碼。編碼純函式（`encodeBarcode`、`encodeCode128`、
  `encodeCode39`…）在 `shared/barcode.ts` 並匯出；以 ZXing 解碼器驗證過各種字集切換的情況都能正確讀回。新增語系群組 `barcode`。
- **ChptRichTextEditor 富文字編輯器**（Tiptap）：v-model 是 HTML（清空時為空字串，`required` 規則照常運作）。
  工具列可自訂（粗體、斜體、底線、刪除線、H2 / H3、清單、引用、程式碼區塊、連結、復原 / 重做、清除格式），
  按鈕以 aria-pressed 表示目前格式、左右方向鍵在按鈕間移動；連結輸入框在工具列下方，只接受 http / https / mailto 與站內路徑。
  放在 ChptFormItem 裡時標籤、必填、錯誤以 aria 接到編輯區；`maxLength` 顯示字數、超過時標紅（不截斷）。
  新增 `isSafeUrl()`（`shared/safeUrl.ts`）與語系群組 `richText`。
- **ChptKanban 看板**：卡片是一個扁平陣列（v-model），`columnField` 記錄所在欄、同一欄的順序就是陣列順序。
  滑鼠拖曳換欄與排序（即時預覽、Escape 取消）；鍵盤空白鍵拿起 → 方向鍵移動 → 空白鍵放下，每一步以 aria-live 念出；Enter 開啟卡片。
  欄的 `limit` 是在製上限（超過時標紅；`enforceLimit` 時不能放進已滿的欄）；`canMove(card, from, to)` 自訂流程規則
  （不允許的欄顯示禁止、鍵盤移動時跳過）；`isLocked` 鎖住卡片。資料計算的純函式（`moveCard`、`groupCards`…）在
  `shared/kanban.ts` 並匯出。新增語系群組 `kanban`。
- **ChptDashboardGrid 儀表板格線**：可拖曳移動、調整大小的區塊版面（v-model）。被擋到的區塊往下推、放開後往上靠攏，
  `static` 區塊固定不動；鍵盤 Tab 到把手後方向鍵移動、Shift + 方向鍵調整大小，以 aria-live 念出結果；Escape 取消拖曳。
  寬度小於 `stackBelow` 時改成一欄；`persistKey` 把版面記在 localStorage。版面計算的純函式（`moveItem`、`compact`、`collides`、
  `findSpace`…）在 `shared/gridLayout.ts` 並匯出。新增語系群組 `dashboardGrid`。
- **ChptCommandPalette 指令面板**：按 Ctrl / ⌘ + K（`hotkey` 可換或關閉）打幾個字就跳到頁面或執行動作。
  模糊搜尋標籤、keywords（英文代號、拼音）、群組與說明；方向鍵選擇（跳過停用的）、Enter 執行、Esc 關閉，關閉後焦點歸還。
  指令給 `to`（有 vue-router 時切換頁面）或 `perform`；`recentKey` 記住最近使用的指令。
  搜尋與快捷鍵的純函式（`fuzzyMatch`、`scoreCommand`、`matchHotkey`、`formatHotkey`…）也一併匯出。新增語系群組 `commandPalette`。
  文件站本身加上了指令面板（側欄的每一頁、每個元件錨點都搜得到）。
- **多張圖同步 `useChartSync()`**：同一條時間軸的好幾張 DualAxisComboChart 上下排在一起時，`v-bind="sync.bind()"` 就能同步
  X 縮放（框選、滾輪、拖曳 X 軸）、十字線與高亮（同一個 key）。各圖自己的重設鈕收起來，改用整組的 `sync.reset()`；
  `sync.xDomain` / `crosshairValue` / `highlightKey` 可讀可寫（例如接外部的時間區間選擇器）。
- **DualAxisComboChart 十字線**：`crosshair` 開啟時滑鼠在繪圖區畫垂直十字線與 X 讀數，並送出 `crosshair-move`（X 值，類別軸為最近的類別）；
  `crosshairValue` 由外部指定位置（時間軸可給毫秒數）。
- **BulletChart 子彈圖**：一列一個指標 —— 區間底色、實際值細長條、目標直線、前期值淡色細線；區間格式與 GaugeChart 相同，
  有 label 時右側顯示狀態（圖示 + 文字）。共用 `bands` / `max` 讓多列刻度一致；每一列是 role="meter"；綁 `@item-click` 時每一列是按鈕。
- **YieldFunnel 良率漏斗**：依製程順序列出各站剩下的數量，兩站之間標出站良率與損失，標題列為直通率（RTY）；
  損失最多的站以紅字與「最大損失」標出。`align="center"` 為漏斗外觀；綁 `@step-click` 時每一站是按鈕。
  計算在 `charts/utils/bullet.ts`（`computeFunnel`）。新增語系群組 `bullet`、`funnel`。
- **WaferMap 晶圓圖／面板圖**：每筆資料是一顆晶粒的行列座標加上 bin 或量測值。bin 模式在標題列顯示良率、圖例顯示各 bin 顆數，
  點圖例淡化該 bin（`v-model:hidden-bins`）；給 `valueField` 是數值模式（預設 viridis 色階，可用 `valueColors` / `valueDomain` 自訂）。
  `rings` 分圈算分區良率（看邊緣良率損失）、`shape="panel"` 矩形面板、`notch` 定位缺口、`flipY`、`dieAspect`、固定 `grid` 讓多片並排大小一致。
  晶粒畫在 Canvas；方向鍵逐顆移動（跳過空格）、Enter 選取，目前晶粒以 aria-live 念出。事件 `die-click` / `die-hover`。
  純計算在 `charts/utils/waferMap.ts`。新增語系群組 `waferMap`。
- **ChptSchemaForm 依設定檔產生表單**：用 `fields` 陣列描述欄位（`type`：input / number / textarea / select / radio /
  checkbox / switch / date / time / section），產生整張表單；底下仍是 ChptForm + ChptFormItem，驗證與錯誤聚焦行為相同。
  `columns` + 欄位 `span` 排版（小螢幕一欄）、`visible(model)` 條件顯示（隱藏的欄位不驗證，`clearHidden` 時清掉值）、
  `options(model)` 依資料決定選項（線別 → 機台）、`disabled(model)`、`defaultValue`（model 缺少的欄位自動補上，巢狀路徑自動建立）；
  特殊欄位用 `#field-{prop}` 插槽或 `component` 自訂。新增語系群組 `schemaForm`（submit / reset）。
- **ChptKeyValueEditor 鍵值編輯器**：設備參數、HTTP 標頭、自訂欄位這類「名稱 = 值」清單。v-model 是 `[{ key, value }]`，
  重複名稱標紅並說明（`ignoreCase` 不分大小寫）、在名稱欄貼上多行 `key=value` 或 Excel 兩欄自動拆列、值欄 Enter 到下一列、
  `keyOptions` 建議清單、`validate()`。另匯出 `toKeyValueObject`、`fromKeyValueObject`、`parseKeyValueText`、`duplicateKeyIndexes`。
- **ChptFormList 動態列**：一筆單據裡有好幾列要輸入（多筆量測值、多個料號）時使用。綁定陣列（v-model），
  每一列的內容由插槽決定；`path('value')` 給出這一列的欄位路徑（`measures.0.value`）。`min` / `max` 限制列數、
  `sortable` 上下移動、新增後聚焦到新的一列、新增 / 刪除以 aria-live 念出；每列 key 穩定（刪除中間一列不會讓下面的輸入框「換人」）
- **ChptFormItem 萬用字元規則**：ChptForm 的 rules 找不到完全相同的路徑時，會把數字索引換成 `*` 再找
  （`'measures.*.value'` 套用到每一列）

- **ChptTable 欄位設定與記憶**：`columnSettings` 在右上角加「欄位」按鈕，使用者勾選要顯示的欄位
  （多層表頭標上群組名稱；至少留一欄；群組底下全部隱藏時群組表頭也拿掉）；`v-model:hidden-columns`。
  `persistKey` 把隱藏的欄位與拖曳過的欄寬記在 localStorage，重新整理後還在（讀寫失敗時不影響表格）；
  ref 方法 `resetColumnSettings()`

- **ChptTable 樹狀資料**：`tree` 開啟後，`childrenKey`（預設 children）裡的子列縮排顯示在父列下方，第一欄有展開 / 收合鈕
  （`aria-expanded`、列帶 `aria-level`）。
  - 排序在同一層的兄弟之間進行，不打亂父子關係；搜尋保留符合的列與它的上層並自動展開（清除後恢復原本的展開狀態）
  - 分頁以最上層計算，子列跟著父列；搭配虛擬捲動、勾選（全選本頁含展開的子列）、固定欄可用
  - `v-model:tree-expanded-keys`、`defaultExpandAll`、`treeIndent`；ref 方法 `expandAllTree()`、`collapseAllTree()`

- **ChptTable 固定欄與合計列**
  - 欄位 `fixed: 'start' | 'end'`（也接受 left / right / true）：橫向捲動時固定在左 / 右側，勾選欄、展開欄跟著固定在最左；
    設在最上層欄位（含群組），左固定自動排到最前、右固定排到最後；依實際欄寬計算位置（不必給 width）；
    固定格的底色跟著斑馬紋、hover、勾選、警告列與欄位顏色；捲動時固定區邊緣有陰影
  - 欄位 `summary`（sum / avg / min / max / count 或 `(values, rows) => 值`）與 `summaryFormat`：表格底部出現合計列；
    預設對篩選後的全部資料計算（`summaryScope: 'page'` 只算這一頁）；`summaryLabel`、`#summary-cell` 插槽；
    虛擬捲動時合計列固定在底部

- **ChptDatePicker 快捷選項**：`presets` 在日曆旁加一排快捷按鈕（今天、昨天、本週、近 7 天、本月、上月；
  另有上週、近 30 天、本季、今年，以及班別的「本班 / 上一班」）。也可自訂 `{ label, value }`。
  - 區間在點下去那一刻才計算；以日為單位的區間含結束當天（到 23:59:59.999）
  - `shifts` 設定班別，夜班跨午夜正確（凌晨的「本班」是前一天開始的晚班）；`weekStart` 設定一週起始日（預設週一）
  - 純函式 `resolveDatePreset`、`resolvePresetValue`、`shiftRange` 也從正式入口匯出

- **ChptScanInput 條碼掃描輸入**：產線掃描站用，掃描槍掃一下就送出、清空、繼續掃下一個。
  - 以按鍵速度分辨掃描槍與手打（`scanSpeed`，容許前綴碼後的一次停頓）；`allowManual: false` 只接受掃描槍
  - 重複條碼 `duplicate`（allow / warn / reject）與 `duplicateWindow`；`pattern`、`validator`、`minLength`、`trim`、`transform`
  - `captureGlobal`：焦點不在任何輸入框時也接收掃描槍（只攔掃描槍速度的按鍵）；`keepFocus` 點到空白處自動聚焦回來
  - 偵測中文輸入法組字並提示切換（`ime-detected`）—— 掃描站「掃不進去」最常見的原因
  - 回饋：狀態文字（成功 polite、錯誤 alert）、`sound` 嗶聲、`vibrate` 震動、`showHistory` 掃描紀錄；
    ref `submit(value)` 供相機掃碼、RFID 走同樣的驗證
  - 判斷邏輯在 `shared/scanDetector.ts`（純函式）

- **ChptTable 虛擬捲動**：`virtual` 開啟後不分頁，表身固定高度（`height`）上下捲，只畫看得到的列，
  5 萬筆也能順暢捲動。每列固定 `rowHeight`（預設 32px）以便直接算出捲動位置；展開的明細列高度自動量測。
  - 排序、搜尋（回到最上面）、勾選（全選是全部資料）、展開、多層表頭、拖曳欄寬照常可用；表頭固定在頂端
  - 斑馬紋依絕對列序，捲動時不閃動；`aria-rowcount` / `aria-rowindex` 讓螢幕閱讀器讀到實際位置
  - `remote` 時監聽 `reach-bottom` 做無限捲動；ref 方法 `scrollToIndex(i)`、`scrollToKey(key)`
  - 新 props：`virtual`、`height`、`rowHeight`、`overscan`、`reachBottomThreshold`

- **ChptChartFrame 圖表外框與匯出**：任何一張圖放進外框，就有一致的標題 / 說明、載入中（半透明遮罩，舊的圖留在底下）、
  沒有資料、錯誤（附重試）。原本 17 張圖只有 1 張有載入狀態，空資料的處理也各自不同。
  - 匯出 PNG / SVG / CSV：圖片是「看到什麼畫什麼」—— 圖表 SVG 連同計算後的樣式、Canvas 圖層（大量資料模式）、
    HTML 圖例與標題都會畫進去；SVG 是純 SVG（不用 foreignObject），PowerPoint、Illustrator 打得開；深色模式匯出深底
  - CSV 帶 BOM（Excel 不會亂碼），以 `= + - @` 開頭的文字加上單引號，避免被試算表當成公式執行
  - `autoDownload: false` 時只送 `export` 事件（可上傳到伺服器）；ref 方法 `exportAs(format)`、`download(format)`
  - 匯出工具也可單獨使用：`exportChart`、`elementToSvg`、`svgToPng`、`toCsv`、`csvBlob`、`downloadBlob`；
    不想出現在匯出圖片裡的元素加上 `data-export-ignore`（各圖表的重設縮放鈕已加上）

- **ChptKpiCard KPI 卡片**：數字、與前期比較、趨勢線、是否達標，一個元件做完（組合 ChptStatistic 與 SparklineChart）。
  - `previous` 自動算出變化（`deltaMode`：相對 % 或差值）；前期為 0 時不顯示百分比
  - `target` / `thresholds`（[接近, 達標]）判定達標 / 接近 / 未達標：左側色條、圖示與文字一起表示，目標畫成趨勢線上的參考線；
    `higherIsBetter: false` 時門檻與好壞都反過來（不良率下降是綠色）
  - `clickable` 時整張卡片可點、鍵盤可操作（延伸點擊區，`actions` 插槽的按鈕不會變成巢狀按鈕）；`loading`、`size`

- **多語系涵蓋整個組件庫**：`ChptConfigProvider :locale="enUS"` 現在會切換所有元件的內建文字 ——
  ui 元件、圖表（螢幕閱讀器摘要、tooltip、即時播報）、PCB / Gerber 檢視器、Excel 編輯 / 匯入 / 匯出。
  原本只有分頁、空狀態、表格等十幾個字串有接語系，其餘 600 多處寫死中文。
  - 語系檔搬到 `shared/locale.ts`，`ChptLocale` 依元件分群；帶參數的句子寫成函式，語序交給各語系
  - `locale` 可巢狀部分覆寫（`{ modal: { close: '關閉視窗' } }`），群組逐層合併
  - 新增 `useLocale()`、`mergeLocale()`、型別 `ChptLocaleInput`、`ValidationMessages`
  - 純函式加上可選的語系參數（不傳為繁中）：`checkRule` / `validateValue`（`messages`）、`formatDuration`、
    `timeTiers`、`layerLabel` 等；分面圖的數字與日期格式改用語系代碼，不再寫死 `zh-TW`

- **ChptTable**：多層表頭。欄位加上 `children` 就成為群組欄，標題橫跨底下的欄位，可以一直往下巢狀；
  沒有 children 的欄位自動延伸到最後一層。排序、欄寬只在最底層的欄位上，勾選欄、展開欄跟著橫跨所有表頭列。
  欄位設定參考 Vuetify 的 `v-data-table` headers，新增 `align`（`start` / `center` / `end`，也接受 `left` / `right`），表頭與儲存格一起對齊；
  `color`（`accent` / `success` / `warning` / `danger` / `info` / `neutral`）讓整欄的表頭與儲存格一起變色，設在群組上時底下的欄位沿用；
  `headerProps` 綁到這一欄的 `<th>`（class 或 style 有顏色時取代預設的表頭顏色）；
  `cellProps` 綁到每個 `<td>`，可以給函式依資料決定。
- **StateTimeline**（機台狀態時間軸）：每台機台一列，畫出實際發生的狀態（預設運轉、待機、保養、故障，可用 `states` 自訂）。
  紀錄可以只有開始時間（下一筆開始就是這一筆結束，最後一筆畫到 `openEndTime`）；每列依像素合併，資料再多也只畫寬度個矩形，
  一個像素裡有故障就畫故障（`priority`），短暫停機不會被蓋掉。右側統計稼動率（圖示 + 文字）、停機時間與次數，
  `sortRows` 依稼動率或停機時間排序；`summary-change` 送出 MTTR、MTBF 與最長的一次停機。Ctrl + 滾輪縮放、拖曳平移，
  統計跟著可見範圍（`summaryScope`）。滑鼠或方向鍵逐段查看。
- **BoxPlotChart**（箱型圖／小提琴圖）：依組別比較分布，箱子 Q1～Q3、中位數、平均、1.5 倍 IQR 的鬚與離群值；
  `mode="violin"` 畫出核密度形狀（看得出雙峰）；`quartileMethod="exclusive"` 與 Minitab 一致；`showPoints` 畫出離群值或每一筆；
  參考線（規格上下限）、`highlightKey`、依中位數排序。滑過組看統計、滑過離群值看是哪一筆，方向鍵逐組查看。
- **WaterfallChart**（瀑布圖）：起點、增減、小計、總計（`kindField`），`totalLabel` 自動補最後的總計；
  增減帶 ▲▼ 與正負號（不只靠顏色），`increaseIsGood` 決定增加是綠還是紅；`showPercent` 標出佔起點的比例（總計就是良率）；
  `zeroBaseline=false` 讓軸從資料附近開始，起點與合計畫截斷記號。滑鼠或方向鍵逐項查看。
- **ControlChart**（SPC 管制圖）：I-MR、X̄-R、X̄-S、p、u 五種，計量值圖附副圖（MR／R／S）。
  自動計算中心線與 ±3σ 界限（子組大小或樣本數不同時逐點計算）；Nelson 8 條判異規則可選（預設 1、2、3、5、6），
  異常點畫成紅色菱形並標上規則編號；`baselineCount` 用前 N 點建立界限、`limits` 指定已核定的界限；規格線、±1σ／2σ 區帶；
  `analysis-change` 送出界限與異常點。滑鼠或方向鍵逐點查看。
- **CapabilityHistogram**（直方圖 + 製程能力）：Cp、Cpk（組內 σ：移動全距、子組全距或標準差）、Pp、Ppk（整體 σ）、
  規格外 PPM（實際與常態預估）；Cpk 依門檻顯示「達標／尚可／不足」（圖示 + 文字）；規格外的組標紅、疊常態曲線。
- **HorizontalBarChart**（水平長條圖／排行榜）：名稱橫向排開、預設由大到小；`topN` + `showOthers` 把尾巴併成「其他」；
  數值標在末端（預留空間不會被裁）、可加佔比與名次；`highlightKey` 強調一列其餘轉灰；參考線（目標）；負值往左長；選用數值軸。
- **PieChart**（圓餅圖／環圈圖）：最多 `maxSlices`（預設 6）塊，其餘併成「其他」；顏色依資料順序指定 ——
  隱藏某一塊或數值變動時其他塊不換色；圖例一定有名稱、數值與百分比，可點擊隱藏（`v-model:hidden-keys`）；
  環圈中央顯示總數，滑過時換成那一塊；只在放得下的扇形上標百分比，文字色依底色自動選。
- **SparklineChart**（迷你趨勢線）：線、面積、長條；走勢用淡化色、最新一點用強調色；最高最低點、目標線；
  可放進 `ChptStatistic` 的 `footer` 插槽做 KPI 卡片。
- **GaugeChart**（儀表）：`bands` 定義區間（未達標／注意／達標），填色代表目前的區間、軌道是同色的淡色，
  狀態同時顯示圖示與文字；目標刻度；`role="meter"`。
- **圖表類別色 `chart-1`～`chart-8`**（themed token，可用 `bg-chart-1` 等 class）：8 色、淺深色各自挑過的階，
  用調色盤驗證腳本對本專案背景驗過色盲區分。新圖表的預設色都從這裡取（`chartPalette`）；既有圖表不受影響。
- **GanttChart**：甘特圖（唯讀第一版），用於機台排程、工單、專案進度。同一列可排多個任務、沒有結束時間的任務畫成里程碑、
  依狀態著色並可從圖例隱藏、底部進度線、「今天」線、兩層時間軸（月／日、日／時…）；Ctrl（⌘）+ 滾輪或捏合縮放時間軸、
  拖曳或左右滑動平移；只畫看得到的列，上千列也能順暢捲動。`ref.scrollToTask(key)` 可捲到指定任務。
  只寫日期的字串（`'2026-10-24'`）一律當本地時間午夜，結束日預設算到那一天結束。（#30）
- **GanttChart 第二版**：
  - `editable`：拖曳移動、拖兩端調整長短（`Esc` 取消），`Tab` 選到任務後用方向鍵微調；`allowRowChange` 可拖到別的列（換機台）。
    元件不改資料 —— 改動用 `task-change` 送出（含 `previous`；資料是日期字串時存回 `displayEnd`），由呼叫端更新 `data`。
    時間依縮放程度吸附（`snap`，預設 `'auto'`：看日以天、放大到小時以 15 分）。
  - 相依箭頭：任務的 `dependsOn`（或另給 `dependencies`）畫成完成才開始的箭頭，後續任務開始得比前置任務結束早時標紅。
  - `nonWorkingDays` / `holidays`：週末、假日畫上底色。
  - 縮放中資料範圍或圖表寬度改變時，保留目前看到的時間範圍（原本會跳回全覽）。
- **StatusScatterMap**：依 PASS / NEARFAIL / FAIL 著色的座標散佈圖，Canvas 繪製、可撐數萬點。（#16）
- **DualAxisComboChart**：10 萬筆資料渲染（Canvas + 降採樣）與滑鼠滾輪縮放（#14）；`highlightKey` 連動高亮與圖層 `keyFn`（#15）。
- **事件 payload 型別**：`ChartLayerEvent`、`ChartSelectionEvent`、`ChartAxisDomainEvent`、`ChartResizeEvent`、
  `ChartReadyEvent`、`GridFacetCell`；DualAxisComboChart、FacetedChart、GridFacetChart 的事件都有明確型別。（#24）
- **對外型別**：`ChartLayer`、`TooltipPayload`、`TableColumn`、`TableChangeEvent`、`PcbData`、`ComponentSize` 等
  統一從 `@/components/library` 以 `import type` 取得，不必再 import 元件內部檔案。（#22）
- **EnterpriseHeatmap**：`chart-rendered` 事件（見上）。（#26）
- **DualAxisComboChart**：長條圖的 `layer-click` 補上 `seriesKey`（與 `layer-hover` 同名；舊名 `series` 仍保留）。（#24）

### 變更

- **`useToast()`、`useConfirm()` 每次拿到的都是同一個物件**：寫測試時可以只換掉一個函式，`vi.spyOn(useConfirm(), 'confirm').mockResolvedValue(true)`。以前每次都是新的，換掉的是測試自己那一份，頁面用的還是原本的。
- **元件的深色一律看 `<html>` 有沒有 `.dark`**，不用另外設定。以前按鈕、標籤、轉圈圈、分頁籤、深淺色切換、製程能力總表有幾個顏色用 Tailwind 的 `dark:`，專案的 `darkMode` 不是 `class` 時，會跟其他元件一深一淺。
- **全域樣式分成兩份**：元件非有不可的在 `src/styles/library.css`（焦點框、停用的樣子、浮層、iPhone 上的輸入框），`src/styles/base.css` 只剩網頁本身的樣子（字型、連結、捲軸）。引入 `src/styles/index.css` 的不用改；自己只引入 `base.css` 的，再加上 `library.css`。
- **圖示字型在 `src/styles/icons.css`**，跟組件庫放在一起，不用另外安裝 `material-symbols`。
- **`ChptExcelEditor` 剪下再貼上是搬過去，公式不會算錯**，不用另外設定：
  - 搬走的公式不變，指向它的公式跟著過去，別張工作表的也是。以前當成複製：C3 的 `=B3*2` 剪下貼到 F9，變成 `=E9*2`，算出來是 0；指向 C3 的公式還指著空掉的 C3，也變成 0。
  - 貼上之前原本的還在，按 Esc 就不剪了。以前按下去就清掉，沒有貼上的話那幾格就空了。貼到 Excel 等別的程式時，這裡的也還在，跟 Excel 一樣。
  - 算一步，按一次 Ctrl + Z 就回來，以前要按兩次。剪下之後還沒貼上就按 Ctrl + Z，只是取消剪下，上一次改的還在。
  - 加總的範圍只有頭或尾搬走時，範圍跟著撐開；不會縮小，中間有別的資料時不動，免得加錯。
- **`ChptExcelEditor` 每一列都有「看整欄」的公式時快很多**：兩千列各有一條 `=COUNTIF(A:A,A2)` 和 `=SUMIF(A:A,A2,B:B)`，改一格要等的時間從 3.2 秒變成 0.3 秒，打開從 3.8 秒變成 0.4 秒。
- **`ChptTable` 搜尋、篩選不到時寫「沒有符合條件的資料」**，不用另外設定。以前跟真的沒有資料一樣是「無資料」，看不出是條件太嚴。自己給的 `noDataText` 現在只用在真的沒有資料時。
- **`ChptExcelEditor` 的 `=A1` 跟 A1 看起來一樣**：A1 套了 `#,##0`、`0%` 這些格式時，`=A1`、`=IF(B1>0,A1,"")`、`=VLOOKUP(…)` 帶過來的也照那個格式；自己有指定格式的照自己的。以前只有數字：A1 是 12.5%，`=A1` 是 0.125。
- **`ChptExcelEditor` 複製、剪下的那一塊用虛線框起來**，看得到等一下貼的是哪裡：
  - 剪下的框會跟著走：上面插入兩列，就往下兩列。按 Esc 收起來，放在對話框裡也不會關掉對話框。
  - 複製的可以接著貼好幾次；改了別的地方就收起來，不過還是貼得上。
  - 螢幕閱讀器唸「已複製 A1:B3」「已剪下 A1:B3，貼上時搬過去」「搬到 C5:D7」。以前按了複製、貼上都不會唸。
- **`ChptExcelEditor` 整欄、整列複製貼上，寬度、高度一起過去**。以前只有內容和格式，長一點的字在新的那一欄被切掉。
- **`ChptExcelEditor` 用手指調欄寬、列高，先點標題選起來，再拖邊上的短線**。還沒選的標題，手指滑過去是捲動。滑鼠照舊，直接拖標題的邊。
- **`ChptExcelEditor` 排序時整列一起動，標題和合計留在原位**，不用先選範圍，也不用另外設定：
  - 點那一欄的任一格或欄名，按工具列的 A↑、A↓，整塊資料依那一欄排。以前只點一格沒有反應；點欄名的話只有那一欄自己動，跟旁邊的對不起來，標題也一起排進去。
  - 標題、上面的大標題、最後的合計都留在原位；凍結的列就是標題。以前選的時候連合計一起選，合計會排進資料裡，排到最上面還變成 `#REF!`。
  - 排完會說排了第幾列到第幾列。哪一列是標題是看內容猜的，猜錯了按旁邊的按鈕換過來，右鍵選單裡也有。
  - 每組有小計的，點哪一組就排哪一組。點欄名、整張表都選的時候不知道要排哪一組，會請使用者點其中一格；空一列之後還有另一張表的也是。
  - 只想動幾欄，就選那幾欄；旁邊沒有一起動的會說出來。裡面有合併的格子、沒有資料可以排時會說為什麼，以前沒有反應。
  - 右鍵選單也有「依 B 欄由小到大排序」。
- **`ChptExcelEditor` 刪掉的工作表救得回來**：新增、複製、刪除、改名、換位置都算一步，按 Ctrl + Z 復原，指向它的公式也一起回來：
  - 按 × 刪掉時，表格右下角會說刪了哪一張，旁邊就有「復原」。以前按下去就不見了，Ctrl + Z 也救不回來。程式呼叫 `removeSheet()` 的不會說，一樣可以 `undo()`。
  - 焦點在工作表頁籤、工具列的按鈕上，按 Ctrl + Z、Ctrl + Y 也有作用。以前要先點回格子。
  - 復原、重做讓工作表出現或不見時，也會發 `sheet-add`、`sheet-remove`。
- **`ChptExcelEditor` 加總、平均、最大最小的結果，照那些數字的格式顯示**：整條公式就是一個函式、那些數字的格式都一樣、那一格自己沒設過格式的才會。金額加起來是 `3,500`，工時加起來是 `40:00`。以前是 `3500`、`1.66666666666667`，要再設一次格式。
- **`ChptExcelEditor` 的數字格式多了「累計時數」**（`[h]:mm`）：加起來超過 24 小時的照樣往上加。以前只有「時間」，40 小時顯示成 `16:00`。
- **`ChptExcelEditor` 打的比格子長時，編輯框往右長，看得到整條公式**；最多長到表格的右邊，再長就在裡面捲。以前只看得到格子那麼寬的一段。Chrome、Edge 123、Safari 26.2、Firefox 152 起才會，更舊的跟原本一樣。
- **`ChptExcelEditor` 的公式少打右括號、用了全形符號也算得出來**：`＝SUM（A1，A2` 收下時變成 `=SUM(A1,A2)`，引號裡的字不動。以前當成一般文字、照樣顯示。
- **`ChptExcelEditor` 的 F4 在公式列裡也能切換 `$`**；拖出來的範圍、整欄整段一起換（`$A$1:$A$4`、`$D:$D`）。以前只有在格子裡打的時候可以。
- **`ChptExcelEditor` 打到一半按「fx」選函式，接在後面**：`=1+` 選 SUM 是 `=1+SUM(`。以前前面打的不見，只剩 `=SUM(`。
- **`ChptExcelEditor` 選好格子直接打中文**，不用先點兩下或按 F2，也不用另外設定：
  - 注音、拼音的第一個鍵就開始選字，字出現在那一格裡。以前第一個鍵會變成英文字母打進去。
  - 取消選字、什麼都沒打的話，原本的內容還在；還沒選好就點別的格子、換工作表，寫進打的那一格。表情符號、聽寫也打得進去。
  - 用手指點一下照舊只是選取，不會跳出螢幕鍵盤，點兩下才打字。
- **`ChptExcelEditor` 走到哪一格，螢幕閱讀器就唸哪一格**：「B3，LOT-12」「B3，空白」，唯讀的也會。以前焦點一直停在整張表格上，只唸得到「Excel 編輯器」。
- **`ChptExcelEditor` 按 End 走到有資料的最後一欄**，按著 Shift 是選到那裡，跟 Home 相對。以前是捲到表格最下面，選到的格子不動。
- **`ChptExcelEditor` 的欄、列標題跟 Excel 一樣好用**，不用另外設定：
  - 按著標題拖，或按著 Shift 點別的標題，連著選好幾整欄、整列；以前只選得到一欄。選到的欄、列，標題會變色。用手指時按住一下再拖。
  - 選好幾整欄再拖其中一欄的邊，一起調成一樣寬；列高也是。雙擊標題的邊恢復成照內容，鍵盤是 Alt + Shift + 0。
  - 雙擊右下角的控點，往下填到旁邊那一欄的最後一筆，不用一路拖到底。
  - 凍結的地方有一條比較深的線，捲動前就看得出凍結到哪裡。
- **`ChptExcelEditor` 貼上之後，貼到的範圍會選起來**，看得到貼到哪裡，也可以接著改格式。以前只選著第一格。
- **`ChptExcelEditor` 公式列打完按 Enter，往下一格**，跟在格子裡打一樣；Shift + Enter 往上，Ctrl + Enter 留在原地。以前都留在原地。
- **看資料的表格、清單有上百筆時不再卡住**，不用另外設定；100 筆以下跟原本一樣：
  - `ChptFixedTable`（不分頁時）、`ChptJsonViewer`、`ChptMasterDetail`、`ChptTimeline`、`ChptCommentThread`、直排的 `ChptCheckbox` 超過 100 筆時，只畫看得到的附近。以前每一筆都畫，篩選、固定一欄、收合一項都要全部再比一遍。
  - 例如 `ChptFixedTable` 兩千列、9 欄，第一次顯示 0.84 秒 → 0.04 秒，清掉搜尋字 0.43 秒 → 0.02 秒，固定一欄 0.62 秒 → 0.01 秒，篩選裡有兩千個選項時按全選 0.65 秒 → 0.04 秒；
    `ChptJsonViewer` 一千筆全部展開 0.81 秒 → 0.05 秒，收合其中一筆 0.55 秒 → 0.04 秒（4 核心的電腦、Chromium）。
  - 用插槽放的內容捲到附近才畫，畫過的就留著：輸入框裡打到一半的字、展開的明細，捲走再回來還在。
  - `ChptFixedTable` 的欄寬、`ChptJsonViewer` 左右捲得到多遠，照全部的資料算，不會一捲動就忽寬忽窄。
  - 畫面外的不在 DOM 裡，要注意的事見下面〈清單、選單、樹很長時不再卡住〉。
- **`ChptJsonViewer` 按 Home、End 到第一項、最後一項**。
- **現場作業的清單與卡片有上百筆時不再卡住**，不用另外設定；100 筆以下跟原本一樣：
  - `ChptStockCount`、`ChptSerialCollector`、`ChptMusterRoll`、`ChptEnvMonitor`、`ChptFloorLife`、`ChptMoldLife`、`ChptExtinguisherCheck`、`ChptEsdCheck`、`ChptToolCheckout`、`ChptSignInSheet`（已簽到的）、`ChptFileList` 超過 100 筆時，只畫看得到的附近。
    以前每一筆都畫，打一個字、按一個按鈕都要全部再比一遍，有倒數時間的放著不動也每秒比一遍。
  - 例如 `ChptStockCount` 盤一千項，第一次顯示 0.32 秒 → 0.03 秒，打字 0.09 秒 → 0.02 秒；`ChptFloorLife` 三百盤按一個按鈕 0.11 秒 → 0.03 秒；`ChptSerialCollector` 收了兩千個再加一個 0.06 秒 → 0.01 秒；`ChptMusterRoll` 八百人點到一個 0.07 秒 → 0.02 秒（4 核心的電腦、Chromium）。現場的平板慢好幾倍，差得更多。
  - 一排好幾張的卡片也一樣，一排放得下幾張照寬度算。畫面外的不在 DOM 裡，要注意的事見下面〈清單、選單、樹很長時不再卡住〉。
  - `ChptMusterRoll` 打字找人，符合的最多列 30 個按鈕，還沒到的排前面，其他的寫「還有 N 人沒有列出來」。以前只打一個姓，上百個按鈕就把名單推出畫面。
- **很長的清單變寬、變窄時，正在看的留在原位**（平板轉方向、收起側欄），不用另外設定：換行不一樣了，畫面也不會跳到別的地方。以前靠瀏覽器自己留住，Safari 26 以前沒有這個功能，Chrome 在外框直接改 `width` 時也不會做。
- **簽到、工具借還的統計，靜電點檢的名單，人再多也不會越算越慢**：以前每一個人都把全部的紀錄從頭找一次。`ChptEsdCheck` 四千人換一次資料 0.66 秒 → 0.02 秒。直接呼叫 `signInStatus()`、`summarizeTools()`、`esdRoster()` 的也一樣，算出來的不變。
- **`ChptExcelEditor` 上千列也不卡**，不用另外設定：超過 100 列時只畫看得到的附近那幾十列；選取、打字只重畫有變的那一兩列；復原只記改到的格子。以前每一格都畫，每改一格就把整張表複製一份。
  - 兩千列、12 欄（4 核心的電腦、Chromium）：打開 1.8 秒 → 0.1 秒，打一個字 0.76 秒 → 0.02 秒，按 Enter 0.87 秒 → 0.04 秒，復原 1.2 秒 → 0.05 秒，清掉一整欄 0.83 秒 → 0.04 秒；有公式的差不多。
  - 欄寬照全部的內容撐開，不會一捲動就忽寬忽窄。凍結的列一直都在，正在編輯的那一列捲遠了也留著，跨列合併的儲存格不會只畫一半。
  - 列印時會先把每一列畫出來，兩千列要等一兩秒，印完就收起來。Ctrl + F 是編輯器自己的尋找（見上面〈新增〉），沒畫出來的也找得到；在尋找列裡再按一次是瀏覽器的搜尋，那時才全部畫出來。
  - 用真的瀏覽器做自動化測試、要找畫面外的某一列時，先捲過去，或打開 `ChptConfigProvider` 的 `render-all`。
- **`ChptExcelEditor` 的 `row-count`、`col-count` 是「至少」幾列幾欄**：資料比較多、貼上超出去時自己變多，見下面〈修正〉。
- **清單、選單、樹很長時不再卡住**（上千筆），不用另外設定；100 列以下跟原本一樣。說明見〈最佳實踐：清單、選單很長時〉：
  - `ChptTree`、`ChptTreeSelect`、`ChptSelect`、`ChptFilter`（`dropdown`、`tag`）、`ChptCommandPalette`、`ChptTransfer`、`ChptNotificationBell` 超過 100 列時，只畫看得到的附近那幾十列。以前每一列都畫，之後每按一下都把全部的列再比一遍。
  - 例如 `ChptTreeSelect` 八千個節點打字搜尋 1.2 秒 → 0.06 秒，`ChptTree` 展開三千列第一次顯示 0.27 秒 → 0.03 秒，`ChptSelect` 兩千個選項多選時清掉搜尋字 0.28 秒 → 0.02 秒，`ChptTransfer` 兩千項全部搬到另一邊 0.28 秒 → 0.04 秒，
    `ChptNotificationBell` 三百則打開 0.25 秒 → 0.05 秒（4 核心的電腦、Chromium）。現場的平板慢好幾倍，差得更多。
  - 用起來一樣：方向鍵、Home、End、打字、全選都到得了還沒畫出來的；每一列可以不一樣高；往下捲在看時上面多了幾筆，看到的還是同樣那幾筆；瀏覽器的搜尋（Ctrl + F）與列印會先把每一列畫出來。
  - **用程式去畫面上找某一列的要注意**：超過 100 列時，畫面外的不在 DOM 裡。單元測試（jsdom）照樣每一列都畫；用真的瀏覽器測的，先捲過去，或打開 `ChptConfigProvider` 的 `render-all`。
  - `ChptSelect` 的 `virtual` 平常不用開了。它是每列固定高度的版本，照舊能用。
- **數字、時間、名稱排序的規則準備一次就重複用**，寫出來的文字與順序不變：以前每一格都重新準備一份，資料一多就慢。`ChptPivotTable` 一萬筆換一次資料 0.78 秒 → 0.14 秒；
  `ChptTable`、`ChptLogViewer`、`ChptDiffViewer`、`ChptPeriodPicker`、`ChptTimeScrubber`、`ChptStatistic`、`ChptKpiCard`、`CalendarHeatmap`、`CapabilitySummaryChart`、`AbcXyzChart`、分面圖的時間，與 `ChptExcelEditor` 的排序、千分位也改了。
- **`ChptEnvMonitor` 測點很多時按「全部靜音」不再停住**：200 個測點 0.5 秒 → 0.08 秒。以前每靜音一個就把全部重算一次；趨勢圖也改成資料換了才重算，不是每秒。
- **Excel 元件的顏色跟著主題**，不用另外設定：
  - `ChptExcelExporter` 的 `variant="primary"`：以前是固定的靛紫色，現在是品牌藍，跟其他主要按鈕一樣，改品牌色時也會跟著變。
  - `ChptExcelEditor` 目前儲存格的外框、函式清單滑過的框線：以前是固定的綠，現在淺色深一階、深色亮一階，看得比較清楚。
- **`useKeepFocus()`：不是自己按的、資料更新時不見了，焦點也不會掉**，不用另外設定：以前只管按了之後不見的，資料更新時不見的，焦點掉到頁面最上面。
  - 一列一列的：停在補上來的那一列上，不放在按鈕上，剛好按下去的 Enter 才不會刪到別筆；接著按 Tab 從這裡往後走。
  - 用方向鍵移動的（選單、樹、圖上的長條與節點）：停在外框上，方向鍵、Tab 走到它旁邊的；表格少了一列時，到旁邊那一列的同一欄。
  - 自己寫的圖表，方向鍵掛在整張圖上的，加 `movesOnly: true`，才不會從第一個開始。
- **`ChptLogViewer` 可以每次都給整份新的紀錄**（定時重新查詢）：用 `id` 認，沒有 `id` 的看時間、等級、來源與內容，照樣算得出多了幾筆、唸得出新的錯誤。往上捲在看時，前面的丟掉了、換了等級或搜尋字，看到的那幾筆留在原位；正在看的那一筆被丟掉了，完整內容留著。
- **`ChptImageViewer` 正在看的那一張換了位置時送出 `update:index`；`ChptTable` 正在編輯的那一筆被擠到別頁時送出 `update:page`**：綁著 `v-model` 的會跟著走。
- **元件不寫 `v-model` 也能用**：自己記著目前的值，只想知道改了什麼的接 `@change` 就好。以前這些元件點了只送出事件，畫面停在原本的值（有些當下動了，下一次重畫又跳回去）。寫了 `v-model` 的照舊
  - 輸入與選取：`ChptSwitch`、`ChptCheckbox`、`ChptRadio`、`ChptCheckCard`、`ChptSegmented`、`ChptSelect`、`ChptSlider`、`ChptRate`、`ChptDatePicker`、`ChptCalendar`、`ChptTimePicker`、`ChptTimeRangePicker`、`ChptColorPicker`、`ChptCascader`、`ChptTree`、`ChptTreeSelect`、`ChptTransfer`、`ChptEditableText`、`ChptReasonPicker`、`ChptQueryBuilder`。
  - 清單與版面：`ChptFilter`、`ChptFilterBar`、`ChptMasterDetail`、`ChptCommentThread`、`ChptSavedViews` 的檢視清單；`ChptPagination`（資料變少、那一頁不見了會退到最後一頁）；`ChptMenu`（沒有 router、項目都沒寫 `to` 時，標出最後點的那一項）。
  - 浮層：`ChptModal` 的 `open()`、`ChptCommandPalette` 的快捷鍵、`ChptKioskMode` 的 `enter()`，以前沒綁就打不開。
  - 現場作業：`ChptWeighStation`、`ChptCountingScale`、`ChptSerialCollector`、`ChptStockCount`、`ChptLotSplit`、`ChptHelpRequest`、`ChptLabelSheet`、`ChptPhotoCapture`、`ChptCameraScanner`、`ChptWasteLog` 的產出單位；`ChptExtinguisherCheck`、`ChptSpillResponse` 的紀錄。
- **圖表點了就標出來，不用綁 `v-model:selected`**：以前這些圖沒綁時，點了只送出事件、圖上沒有變化。只想做自己的事（開明細、換頁）、不想標出來的，寫 `:selected="null"`（`SlopeChart` 是 `:selected="[]"`）
  - 選取：`CandlestickChart`、`CyclePlotChart`、`DendrogramChart`、`DotPlotChart`、`FanChart`、`ForestPlotChart`、`PunchCardChart`、`SlopeChart`、`StackedAreaChart`、`StackedBarChart`、`SurvivalChart`、`TernaryChart`、`VariwideChart`。`ForestPlotChart`、`SurvivalChart` 的 `showComparison` 也不用再綁。
  - 點圖例隱藏：`DotPlotChart`、`StackedBarChart`、`TernaryChart`。加上的改善點：`ReliabilityGrowthChart`。
- **可以先問過再改**：拆成 `:model-value` 和 `@update:model-value`，你把值改掉之前，畫面停在原本的；按了取消、存檔失敗時什麼都不用做，再按一次會再問一次。以前單選、原生的下拉、單位的選單，瀏覽器先切過去就停在那裡，再選同一個也不會送事件
  - `ChptSwitch`、`ChptCheckbox`、`ChptCheckCard`、`ChptRadio`、`ChptSegmented`、`ChptSelect`、`ChptSlider`、`ChptRate`、`ChptDatePicker`、`ChptTimePicker`、`ChptColorPicker`、`ChptCascader`、`ChptTreeSelect`、`ChptTransfer`、`ChptPagination`、`ChptModal`、`ChptDrawer`。
  - 打字的：時間、色碼、`ChptNumberRange`、`ChptUnitInput`、`ChptDurationInput` 打了不收的值，離開後改回原本的。
  - 自己頁面用 `v-value.lazy` 加 `@change` 的輸入框也一樣。要等伺服器回應、又想馬上看到新的值，就先改過去，失敗了再改回來。
  - 寫法見最佳實踐的〈v-model 可以不寫，也可以先問過再改〉，可以按的示範在 `ChptSwitch`。
- **`ChptSelect` 是原生下拉時也送 `change`**：以前只有多選、搜尋那些自訂的清單才送。
- **`ChptOrgChart` 綁了 `v-model:selected`，點一下不會把圖移走**：以前點到的那一格會被移到正中央，手指底下換成別的。外面改了選取才會移過去。
- **`ChptFilter` 的多選下拉（`type="dropdown"`）可以用鍵盤操作**，不用另外設定：↓ 打開並移到第一項，↑ ↓ 換項、空白鍵勾選，Esc 收起、焦點回到按鈕；焦點移到別的欄位時自己收起來。清單最高由 128px 改成 256px，「全部」固定在上面；沒有選項時會寫出來。
- **`ChptExcelEditor` 的函式清單，螢幕報讀念得出來**：在公式列打到一半跳出的清單，↑ ↓ 選到哪一個就念哪一個。以前只看得到。
- **圖表用鍵盤也能縮放**，不用另外設定：＋ － 以目前這一點為中心縮放、0 看全部；放大後方向鍵走到看得到的範圍外時，畫面跟著移。那張圖本來就能縮放時才有。
  - `ControlChart`、`TimeSeriesChart`、`StateTimeline`、`GanttChart`、`EnterpriseHeatmap`、`NetworkGraph`、`DualAxisComboChart`、`FacetedChart`、`GridFacetChart`：以前只能用滑鼠、手指或工具列的按鈕。
  - `EventDropChart` 本來就可以，現在縮放後目前這一筆留在原來的位置，不會跳到正中間。
  - Home、End 是全部資料的第一點、最後一點：放大時以前只到看得到的那一段（`ControlChart`、`TimeSeriesChart`、`EventDropChart`、`DualAxisComboChart`、`FacetedChart`）。
  - `StateTimeline`、`GanttChart`、`StatusScatterMap`：提示框與選取都收起來之後，再按 Esc 回到全覽，跟其他能縮放的圖一樣。
- **圖表用鍵盤也能框選**：Shift + 方向鍵從目前這一點往那個方向框，按反方向縮回來；Enter 確定、Esc 取消，都還停在原來的點。結果與送出的事件跟拖曳框選一樣。
  - `ScatterChart`、`MarginalScatterChart`、`StatusScatterMap`；`ScatterMatrixChart` 停在左下的散佈圖時，從整格開始，按哪一邊就只留那一側的點。
  - `BeeswarmChart`：按住 Shift 移動，選從起點到目前這一點的數值。`ParallelCoordinatesChart`：Tab 到軸名稱，↑ ↓ 調整框選的下緣、Shift + ↑ ↓ 調整上緣。
  - `HexbinChart`、`BoxPlotChart`、`CapabilityHistogram`、`CalendarHeatmap` 本來就可以按 Shift 選一段，但是沒有寫出來；現在螢幕報讀停到圖上時會念。
- **`GridFacetChart`、`FacetedChart` 不用設定就能用鍵盤看**：
  - `GridFacetChart`：以前要先放大一格。現在按一次 Tab 就到圖上，← → 看這一格；Shift + 方向鍵換到隔壁那一格，停在同一個 X、同一條線，直接比較兩格同一天的數字。
  - `FacetedChart`：以前要開 `readout`、`pinnable` 或 `events`。
- **`StatusScatterMap` 的方向鍵改成移動十字線**：以前是平移整張圖，看不到任何一點的內容。現在旁邊有點時顯示它的提示框並念出來，Enter 等同點那一點；放大後走到邊緣，畫面跟著移。
- **`NetworkGraph` 工具列新增「找最短路徑」**：按了以後依序點起點與終點。以前只能 Shift + 點，用手指做不到。兩個節點之間沒有路徑時，圖下方也會寫出來，以前只有螢幕報讀念得到。
- **只用鍵盤也做得完**（不方便用滑鼠的人、接了鍵盤的工作站），不用另外設定。以前這些只能用滑鼠或手指：
  - `ChptModal` 視窗模式：Tab 到標題列的移動圖示、右下角的把手，用方向鍵移動、縮放（加 Shift 一次多一點）。
  - `ChptScheduler`：Tab 到時間格會出現一格虛線框，方向鍵選時段、Enter 送出 `create`。
  - `ChptCard`：有接 `click` 的卡片停得到，Enter 等同點擊。
  - `ChptExcelEditor`：工具列的按鈕以前用鍵盤按了沒有反應。現在整條工具列按 Tab 只停一次，← → 選按鈕；表格裡用 Alt + Shift + 方向鍵調整欄寬、列高。
  - `ChptImageCropper`：Alt + 方向鍵改裁切框的寬、高。`ChptDataTooltip` 固定顯示（`persistent`）時按 Esc 關閉。
  - `GerberViewer`、`PcbLayout`：Tab 到圖上，＋ － 縮放、方向鍵移動、0 回到整張。
  - `GanttChart`：不能編輯的圖也停得到任務，← → 看同一列的前後、↑ ↓ 換列，看得到提示框，Enter 等同點擊。有接 `row-click` 時列名也停得到。
  - `UpSetChart` 左側的集合、`SankeyChart` 的連線、`ParallelCoordinatesChart` 的線、`BeeswarmChart` 的組名、`BoxPlotChart` 的離群值、`StackedAreaChart` 的一層：方向鍵逐一看，Enter 等同點擊。
  - `GageRRChart`：六張圖都能用方向鍵逐一看，以前只有「依零件」那一張。
  - `NetworkGraph`：Alt + 方向鍵搬動節點並釘住（加 Shift 一次多一點），Delete 放開；放大之後走到畫面外的節點，圖會跟著移過去。
  - 範例元件（在 `src/examples`，已經複製到專案的要自己更新）：`ChptDefectAnnotator` 用 Alt + 方向鍵改標記的大小；`ChptShiftRoster` 用 Shift + ← → 一次填一段。
- **`BoxPlotChart` 的 ↑ ↓ 改成看這一組的點**：以前跟 ← → 一樣是換組。
- **焦點不會被固定的表頭、首欄、按鈕列蓋住**：用鍵盤走到它們底下時自動捲開，不用另外設定。
  - 裡面有固定表頭、首欄的：`ChptTable`、`ChptFixedTable`、`ChptPivotTable`、`ChptVirtualList`、`ChptScheduler`、`ChptAuditTrail`、`ChptDiffViewer`、`ChptTextDiff`、`ChptStopwatch`、`ChptTimeStudy`、`ChptTrayMap`、`ChptImportWizard`、圖表的資料表，以及九個範例元件。
  - 自己固定在頁面上的：`ChptAppShell` 的頁首、`ChptPageHeader`、`ChptAffix`、`ChptFormFooter`、`ChptBulkActionBar`。
- **`ChptTooltip` 放不下時換到對面**：以前只推回視窗裡，會蓋住觸發它的按鈕，看不到也點不到。
- **連點兩下時，第二下不會按到剛換上來的東西**（戴手套、手抖多點了一下），不用另外設定：
  - 刪掉一筆之後往上補的下一筆、「上鎖」換成的「解鎖」、剛好跳在手指底下的「確定」：放開後 0.3 秒內又按在同一個地方的不算，也不會勾選、不會跳出螢幕鍵盤。
  - 一直按同一顆（＋、－、下一頁）、很快地按旁邊的另一顆、一個接一個關掉標籤與分頁都照常。用滑鼠時，系統認定是連點兩下的才算；鍵盤、掃描槍、`element.click()` 不受影響。
  - 模擬手指的自動化測試，在同一個位置接著按兩顆不同的按鈕時，要隔 0.3 秒以上。
- **用手機鍵盤打編號，打什麼就是什麼**，不用另外設定：
  - 掃描、搜尋、篩選，以及五十多個元件手動輸入編號的地方：iPhone 不會把第一個字母改成大寫、不會把不認得的字換成字典裡的。以前多半在離開那一格時才換，不會發現。
  - 按 Enter 會查詢、新增的輸入框，Android 的鍵盤上就是 Enter；以前後面還有別的輸入框時會變成「下一個」，按了只跳到下一格。`ChptInput`、`ChptInputNumber`、`ChptMaskedInput` 有接 `@keydown` 之類的才會加。
  - `ChptInputNumber`：`min` 是負的、或加了 `signed`，手機打得出負號；`precision` 是 0 的跳出沒有小數點的鍵盤；中文鍵盤打的全形數字、「12。5」照收。
  - `ChptSerialCollector` 只有設了 `uppercase` 才跳出大寫的鍵盤。
- **螢幕鍵盤打開時，對話框、清單、提示都讓到鍵盤上面**（手機、平板），鍵盤收起來就還原：
  - `ChptModal`、`ChptDrawer`、`useConfirm()` 的對話框、`ChptAuthorize`、`ChptCommandPalette`、`ChptKioskMode` 的 PIN、`ChptAppShell` 的側欄：以前下半截在鍵盤後面，「確定」看不到也按不到。正在打的那一格留在看得到的地方；橫拿手機只剩一小條時，標題與按鈕跟內容一起捲。
  - 跟著輸入框的清單（`ChptAutocomplete`、`ChptMentionInput`、`ChptSelect`、`ChptTreeSelect` 等）自己捲到看得到的地方；`ChptPopover`、`ChptTooltip`、`ChptDataTooltip`、`ChptContextMenu`、`ChptTour` 不會放到鍵盤後面；`ChptToast`、`ChptNotificationHost` 的訊息移到鍵盤上面。
  - `ChptTreeSelect` 用手指打開時先看清單，點了搜尋框才跳出鍵盤。
- **iPhone 上點輸入框，整頁不會被放大、左右晃**：小於 16px 的輸入框在 iPhone 上放大到 16px（`src/styles/base.css`），下拉選單、日期、時間與其他裝置不變。
  已經複製樣式的專案要一起更新 `src/styles/base.css` 與 `components.css`；自己把字級寫在 `<style>` 裡的輸入框要改成 class（`text-sm`、`text-xs`）。
- **`ChptModal` 視窗模式的標題與頁尾固定**，只有內容捲動；以前內容比較長時，頁尾要捲到最下面才看得到。
- **沒有滑鼠也看得到、點得到**（手機、平板、機台旁的觸控螢幕），不用另外設定。用滑鼠時看起來、點得到的範圍都照舊：
  - 清除、移除、排序、圖例、標籤的 × 這些小按鈕，用手指時能按的範圍往外多一圈，至少 24px。八十張圖表與五十多個元件都改了。
  - 滑過才出現的，沒有滑鼠時一直看得到：`ChptEditableText` 的鉛筆、`ChptNotificationBell` 的標示為已讀、`ChptImage` 的放大鏡、`ChptFixedTable` 的固定圖示、`ChptTable` 可以編輯的格子底下的虛線。
    `ChptJsonViewer` 點一下那一列，就出現複製。
  - `ChptFixedTable` 的固定與篩選、`ChptPageSwitcher` 的細長條改成按鈕：用鍵盤按得到、手指點得開，Esc 收起。以前只有滑鼠能用。
  - `ChptTable`：手指點整格都是勾選，不會按偏變成點整列；欄寬的把手左右各多一點。
  - `ChptSlider` 的把手用手指時是 24px，按偏一點也拖得動。`NetworkGraph` 的小節點周圍補到 24px。`DualAxisComboChart` 的圖例整項（色塊、文字與中間的空隙）都點得到。
  - `ChptPopover` 設 `trigger="hover"` 時，手指點一下打開、再點一下收起，以前收不起來。
- **手指點過的東西不會卡在「滑過」的樣子**：
  - 按鈕、清單的列點完之後恢復原本的顏色，以前要點別的地方才恢復，看起來像還按著。
    使用端的 `tailwind.config.js` 要加 `future: { hoverOnlyWhenSupported: true }`，元件的 class 才會跟著改（見 README「使用端要提供什麼」）。
  - `ChptCarousel`、`ChptMarquee`、`ChptNotificationHost` 的通知，手指點過之後會繼續播、繼續倒數，以前一直停在暫停。`ChptCarousel` 用滑鼠或手指按了箭頭、指示點之後也會繼續播，用鍵盤移到裡面才停。
  - 在自己的測試裡用 `mouseenter`、`mouseleave` 模擬滑過這三個元件與 `ChptPageSwitcher` 的，要改送 `pointerenter`、`pointerleave`。
- **點選之後上方多出一行，手指底下的內容留在原位**，接著點下一項不會點錯：
  - `ChptTable` 勾選後的「已選 N 筆」、`ChptFishbone` 選取後的工具列、`ChptReasonPicker` 的最近使用，頁面會自己把捲動補回來。`ChptInputNumber` 連按 ＋、－ 時按鈕不會跑掉。
  - 整天按同一顆按鈕的，先把那一行的位置留著：`ChptStopwatch`、`ChptNgLock`、`ChptWeighStation`、`ChptCountingScale`（還沒扣重時寫「扣重 —」）。
- **窄畫面放得下**：
  - 浮出的面板靠近畫面邊緣時會推回來，以前有一截在外面看不到、點不到：`ChptSelect`、`ChptAutocomplete`、`ChptSearchInput`、`ChptCascader`、`ChptTreeSelect`、`ChptTimePicker`、`ChptDropdown`、`ChptPopconfirm`、`ChptMenu` 的子選單。
  - `ChptTable` 的固定欄（`fixed`）留給其他欄位不到 100px 時暫時放開，先放開右側、再放開左側靠內的；變寬後自動恢復。以前固定欄佔滿畫面，中間的欄位怎麼捲都看不到。
  - `ChptMenu` 水平模式、`ChptSegmented`、`ChptNumberRange` 放不下時換行；`ChptBarcode` 比容器寬時自己左右捲；表單欄位的名稱太長時換行。以前會把整頁撐寬。
  - 表單、彙整這類並排好幾欄的元件（`ChptKaizenIdea`、`ChptWorkPermit` 等十九個），在手機上不會被最寬的內容撐開。
- **能拖的元件用手指也拖得動，手指放在上面往上下滑，頁面照樣捲**（手機、平板），不用另外設定。滑鼠照舊，按下去就能拖：
  - 按住一下再拖，直接滑是捲動：`ChptKanban` 的卡片、`ChptSortableList` 整列都能拖的（`:handle="false"`）、`ChptScheduler` 的事件與空白處。
    以前手指一動就拿起來，這些東西佔滿手機畫面時頁面滑不動。`ChptScheduler` 的空白處點一下還是照預設長度建立。
  - `ChptExcelEditor` 按住一下再拖是選取範圍，填滿的把手、欄寬、列高也拉得動；`ChptModal` 視窗模式可以移動、改大小；
    `ChptDashboardGrid` 可以搬卡片、改大小。這些以前只有滑鼠能用。
  - `ChptSplitter` 的分隔線一路拖到底，以前拖一小段就停住。
  - 還沒放大、移動過的 `ChptOrgChart` 與 `ChptImageCompare`，手指上下滑是捲動頁面；之後往哪裡滑都是移動圖，按「全部顯示」「顯示整張」恢復。
  - `ChptImageCropper` 的框外、`ChptTimeScrubber` 的軌道，手指上下滑是捲動頁面，以前頁面不動，還會重畫裁切框、改掉時間；`ChptSlider` 區間的軌道，手指滑過去不會改到值。
  - `ChptContextMenu` 用手指長按也會打開。iPhone、iPad 不會送右鍵事件，以前打不開。
  - `ChptImageViewer` 左右滑換張、兩指縮放、點兩下放大點到的地方（滑鼠也可以），滾輪對著游標縮放；放大後拖曳不會整張拖出畫面。
  - 在自己的測試裡用 `mousedown`、`mousemove`、`mouseup` 模擬拖 `ChptModal` 視窗，或 `ChptExcelEditor` 的填滿把手、欄寬、列高的，要改送 `pointerdown`、`pointermove`、`pointerup`。
- **拖到邊緣會自己捲**，滑鼠、手指都會：`ChptKanban`、`ChptSortableList`、`ChptScheduler`、`ChptDashboardGrid`，以及 `ChptExcelEditor` 選取範圍與填滿時。
- **`GerberViewer`、`PcbLayout` 用手指也能看，手機上也放得下**：
  - 兩指縮放、左右滑移動；還沒放大時，手指上下滑是捲動頁面。
  - 點兩下放大點到的地方，再點兩下回到整張。以前滑鼠點兩下只有回到整張。
  - 寬度不到 480px 時，圖層改排在圖的上面，圖例只留需要的，不會蓋住半張圖。
- **`ChptExcelEditor` 唯讀時也能用滑鼠選取範圍、複製**：以前設了 `:editable="false"`，點格子沒有反應。

- **用注音、拼音打字不會被打斷、不會誤觸**，所有元件都適用，不用另外設定：
  - 選字時按的 Enter、Esc、方向鍵、Tab 是輸入法在用的，不會送出、選選項、換格子或關掉視窗（`ChptSelect`、`ChptAutocomplete`、`ChptInputTag`、`ChptTable`、`ChptConfirmHost`、`ChptCommandPalette`、`ChptExcelEditor`、圖表的搜尋框等三十多個）。
    Safari 是選好字才送 Enter，也認得。
  - 還沒選好的注音不送出去：`update:modelValue`、`search` 選好字才送一次，不會拿「ㄋㄧˇ」去搜尋。原本每打一個注音就送一次，**自己在 `update:modelValue` 裡算字數、查資料的，次數會變少**。
  - Android 的英文鍵盤打完一個字才更新，現在邊打邊更新，清單跟著篩選。
  - 內容被改寫時（轉大寫、只留數字）游標留在原來的地方，不跳到最後。
- **打到一半畫面更新，打的字還在**：離開或按 Enter 才收的欄位，頁面定時刷新、別人更新了資料時不會改回去。`ChptPagination` 的頁碼與每頁筆數、`ChptQueryBuilder` 的值、`MetricTreeChart` 的模擬值，
  以及範例 `ChptHourlyBoard`、`ChptChecklist`、`ChptMeasurementSheet`、`ChptFmeaTable`、`ChptControlPlan`、`ChptMrpGrid`、`Chpt8DReport` 等。綁的內容換了就跟著換；同一張表單會換成另一筆時加上 `:key`，見〈主題與工具元件：打字不會被打斷〉。
- **不綁 `v-model` 也打得進去**：`ChptInput`、`ChptTextarea`、`ChptSearchInput`、`ChptAutocomplete`、`ChptInputNumber`、`ChptPinInput`、`ChptInputTag` 沒綁時自己記著打的內容。原本畫面一更新就變回空的，
  只想接 `@search`、`@select`、`@complete` 也得綁一個用不到的變數。有綁時照舊，完全聽外面的。
- **`ChptTable`** 搜尋框改成按下 Enter 時搜尋（原本是放開時）。測試裡用 `keyup` 觸發的要改成 `keydown`。
- **`ChptStepForm`**：欄位自己用掉的 Enter（`ChptInputTag` 加標籤、`ChptAutocomplete` 選建議）不再跳到下一步。
- **用鍵盤操作時，按了之後焦點不會不見**，所有元件都適用，不用另外設定。文件站的按鈕逐一用鍵盤按過：原本 1,907 顆裡有一百多顆按了之後焦點就不見了，
  現在只剩清單的「載入更多」要等載入好了才交回來（故意移開焦點的示範不算）：
  - 按了之後不見的（標籤、提示、通知的 ✕，清單裡的刪除，清除選取，開始與結束）：交給原本位置上的那一個。刪掉一列就是下一列的同一顆，刪的是最後一列就往前一個；
    換成別的內容時是新內容的第一個；都沒有了就停在元件上，接著按 Tab 從這裡往後走。
  - 按了之後停用的（翻到最後一頁的「下一頁」、移到最後的「下移」、送出中的按鈕）：焦點還在上面，再按沒有反應，按 Tab 照常離開。
  - 在選單、確認視窗裡按的：關掉後原本那一列已經不在了，就到下一列。
  - 上移、下移、重新排序：焦點跟著同一個項目。
  - 剛交過去的 0.4 秒內，按著不放或連著按的 Enter 不算，不會連下一列一起刪掉；掃描槍送的 Enter 也不算。用滑鼠、手指操作時跟原本一樣。
  - **自己蓋過停用樣式的要注意**：有焦點時停用，元素上是 `aria-disabled="true"`（輸入框另外有 `readonly`），焦點離開後才是 `disabled`。用 `:disabled` 寫的樣式與測試要一起看這個屬性。
    `src/styles/base.css` 也有改，複製到其他專案的要一起更新。
- **`ChptPhotoCapture`** 用鍵盤開啟相機後，焦點在快門上，再按就拍；按 Tab 的順序也改成快門在前、相簿在後。
- **`ChptFileList`** 刪除後焦點到接著的那個檔案，原本回到整張清單。
- **資料很多時圖表不再卡住**（幾千到二十萬筆），不用另外設定；幾百筆時跟原本一樣。資料怎麼給見〈最佳實踐：圖表：資料很多時〉：
  - 畫得快、滑過不卡。例如 `ProbabilityPlot` 二十萬筆 8.8 秒 → 0.4 秒，`MarginalScatterChart` 二十萬筆 7.4 秒 → 0.3 秒，`SurvivalChart` 五萬筆 16 秒 → 0.2 秒，
    `EwmaCusumChart` 五千筆 0.9 秒 → 0.1 秒；`EcdfChart` 二十萬筆滑過一次 169 毫秒 → 2 毫秒，`EventDropChart` 五萬個事件 159 → 4 毫秒（4 核心的電腦、Chromium）。
  - 折線、面積超過 2,000 個點時，每一格像素寬只畫頭、尾、最高、最低，尖峰與斷點都看得到：`ControlChart`、`CumulativeFlowChart`、`EcdfChart`、`FanChart`、`HorizonChart`、`SparklineChart`、`StackedAreaChart`、`SurvivalChart`、`TimeSeriesChart`。
  - 圓點超過 1,500 個時合成幾條路徑，不再一點一個元素，滑過、點選照樣指到最近的那一點：`BeeswarmChart`、`BlandAltmanChart`、`ContourPlot`、`ControlChart`、`EventDropChart`、`FanChart`、`MarginalScatterChart`、`ProbabilityPlot`、
    `ScatterMatrixChart`、`SurvivalChart`、`TernaryChart`、`TimeSeriesChart`。
  - 點多到疊成一片時看得出哪裡密、哪裡疏：散佈類的點越多畫得越小（最小 1.5px），不同顏色混著疊，`ScatterChart` 畫在 Canvas 時也是。`BeeswarmChart` 一組超過 1,500 筆又放不下時，改成依密度散開。
  - `EwmaCusumChart`、`MultiVariChart` 很寬時只畫看得到的那一段，捲到哪裡畫到哪裡；從 `ChptChartFrame` 匯出的圖片還是完整的一張。
  - 給螢幕閱讀器的表格最多列 500 筆，標題寫明總共幾筆：`BlandAltmanChart`、`CandlestickChart`、`EwmaCusumChart`、`FanChart`、`MultiVariChart`、`NetworkGraph`、`StackedAreaChart`、`TernaryChart`、`TimeSeriesChart`（原本只列 200 筆，沒有說還有）。
  - 項目很多時滑過只更新有變的那一項：`BumpChart`、`CandlestickChart`、`GanttChart`、`HorizontalBarChart`、`MultiVariChart`、`PunchCardChart`、`StateTimeline`、`SunburstChart`。
- **資料放在 `ref` 裡也不會慢好幾倍**：同一個值不再反覆讀，少走很多次 Vue 的響應式代理。`SpaghettiDiagram`（60 站、50 條路線）6.5 秒 → 0.3 秒，`ScatterChart` 二十萬個點 3.8 秒 → 0.5 秒，
  `CorrelationMatrix`、`HexbinChart`、`ParallelCoordinatesChart` 也快了。上萬筆還是建議用 `shallowRef`。
- **`CorrelationMatrix`** 用 Spearman 時每一欄只排序一次：兩萬筆 × 20 欄從 4.1 秒 → 0.3 秒，結果不變。
- **匯出的圖片跟畫面上看到的一樣**（`ChptChartFrame` 的 PNG、SVG、複製圖片，以及 `exportChart`、`elementToSvg`），不用另外設定：
  - 文字的位置、字型、粗細，截短的「…」，直排的欄名、轉過的軸標題，都照畫面。原本 PNG 的字會換成電腦裡的另一種，中文的粗體變成一般粗細；
    現在把圖上用到的網頁字型一起放進去（`embedFonts`，SVG 預設不放），字型主機連不上時最多等 3 秒，改用電腦裡的字型。
  - 色階圖例、變淡的項目、單邊的框線、表格的格線、圖示、輸入框與下拉選單的值、勾選框與滑桿也畫得出來。
  - 操作用的東西不畫：清除、重設、縮放、上一個下一個這些按鈕，「點一下…」「拖曳…」的提示，還沒輸入的搜尋框，還沒選的比較選單。
    麵包屑、圖例、切換的選項這些看懂圖要用到的留著。
  - SVG 用簡報、繪圖軟體打開也一樣：原本在 LibreOffice 裡，半透明的顏色與看不見的感應區變成全黑，有白邊的文字被自己的白邊蓋住。檔案大小約是原本的五分之一。
  - `ChptChartFrame` 的標題與說明用整個寬度寫，不再照旁邊有工具列時的寬度換行；「3 分鐘前更新」那一行不留空白。
  - 整張超過瀏覽器的上限時（攤開的長表格）自動降低倍率，原本會匯出失敗。
  - `exportChart`、`elementToSvg` 也可以只給一個 `<svg>`。
- **資料定時更新時，正在看的不會跳掉**（看板、即時監控），所有圖表都適用，不用另外設定。資料怎麼給見〈最佳實踐：圖表：資料定時更新〉，`ChptChartFrame` 的說明頁有會自己更新的示範：
  - 提示框：開著時換成新的數字。滑鼠停著不動時，寫的是游標底下現在的那一項；用鍵盤、手指打開的，順序變了還是同一項，不在了才收起。
  - 選取、比較、排除、釘選：跟著同一項，不是留在同一個位置。用名稱選取的，那一項不在這次的資料裡時不算選取，之後又出現就恢復。
  - 記的是**第幾筆**的 `v-model`，那一筆換了位置時會送出新的位置，不在了送出 `null`（清單則拿掉那一個）：`BeeswarmChart`、`BlandAltmanChart`（含 `excluded`）、`ControlChart`、`EventDropChart`、
    `EwmaCusumChart`、`MarginalScatterChart`、`ProbabilityPlot`、`ReliabilityGrowthChart`、`SparklineChart`、`TornadoChart` 的 `selected`，`BulletChart`、`YieldFunnel` 沒給 `key` 時的 `selectedKeys`，
    `ControlChart`、`PolarAreaChart` 的 `range`，`WaterfallChart` 的 `selectedRange`，`BumpChart` 的 `compare`，`TornadoChart` 的 `scenario`，`ChptKpiCard` 的 `trendIndex`。
    只寫 `:selected="4"` 沒有接事件時照給的位置，跟原本一樣。
  - 展開與收合過的、下鑽到的那一層維持原樣；那一層不在了，退到還在的上一層（`IcicleChart`、`CirclePackChart` 原本回到最上層）。
  - 縮放：看的範圍不變。新資料完全不在那一段時，`StateTimeline` 移到最近的一端，其他的回到全覽並通知外面（`EventDropChart` 的 `range` 例外，沒有事件也照樣顯示那段時間）。`ControlChart` 放大看著最新的一段時，新的樣本進來會跟著往前。
  - 往回捲著看的時候（`EwmaCusumChart`、`BumpChart`、`CalendarHeatmap`、`MultiVariChart`），正在看的那一段留在原處。
  - 鍵盤焦點還在同一個項目上；拖到一半時拖的還是同一個。
  - `NetworkGraph` 加入新的節點時，原本的節點留在原處，不整張重排；縮放、平移、拖曳過的位置都還在。
  - 先清空再填回來也一樣，只有開著的提示框會收起、分面圖單獨放大一格的 Y 軸會回到全覽。
- **滑過的那一項從資料裡消失時送出一次 `null`**，外面跟著顯示的內容才知道要收起：`AttributeAgreementChart` `appraiser-hover`、`DendrogramChart` `node-hover`、`DoeEffectsChart` `term-hover`、
  `EcdfChart` `value-hover`、`MarginalScatterChart`／`ScatterMatrixChart` `point-hover`、`RadarChart` `axis-hover`、`RadialHeatmapChart` `cell-hover`、`TornadoChart` `row-hover`、`WaferMap` `die-hover`。
  `HorizonChart` 的十字線超出新的時間範圍時，`crosshair-move` 送出 `null`。
- **圖表的名稱很長也看得清楚**，不用先在資料裡截短：
  - 放不下的名稱截短加「…」，不會寫到圖外面、也不會疊在一起；滑過去看得到全名。
  - 前面都一樣的代號（`SMT_LINE_02_REFLOW_1`～`6`）截短後仍分得出是哪一個：改留後面（`…REFLOW_1`），或留有差別的那一段（`…-01…`）。
    原本一律留前面，手機寬度下有 19 張圖整排變成同樣的字。
  - X 軸的日期、期別、代號放不下時，隔幾個寫一個、寫全名，不寫成「2026-…」。
  - `NetworkGraph` 的名稱互相壓到時，大的節點優先，其他的寫在節點上面或寫短一點，還是放不下就先不寫，放大後出現；最外面的節點連名稱一起留位置。
    指到、點到、拖曳名稱都跟節點一樣。`SankeyChart`、`RadialBarChart` 的名稱也可以指、可以點。
  - `TreemapChart` 放不下的名稱改成截短，原本整個不寫。
  - `DualAxisComboChart`、`EnterpriseHeatmap`、`EnterprisePareto` 的提示框裡，很長的名稱換行寫完。
  - `PolarAreaChart` 平均的文字會壓到刻度時改寫在左邊，不再少標一個刻度。
  - `ChptChartFrame` 的資料表裡，含秒的日期時間不再折成兩行。
- **圖表的數字照實寫**，不用另外設定（規則見〈最佳實踐：圖表：數字怎麼寫〉，要別的寫法給 `valueFormat`）：
  - 整數部分一位都不少：1,234,567 件就寫 1,234,567，9,123,456 元就寫 9,123,456。原本依圖表不同，會寫成 1,234,570、9,123,000、1.234e+4 或 12,300。
  - 刻度的小數位剛好分得出每一個。數值都很接近時（10,000.1～10,000.4）也看得出差別；原本有 20 張圖的刻度整排寫成 10,000 或 1e+4。
  - 資料都是整數（件數、次數）時只標整數，不會出現 0.5 件：`HorizontalBarChart`、`StackedBarChart`、`StackedAreaChart`、`TimeSeriesChart`（X 是序號時也是）、`DivergingBarChart`、
    `EnterprisePareto`、`WaterfallChart`、`DumbbellChart`、`DotPlotChart`、`CyclePlotChart`、`VariwideChart`、`BumpChart`、`CumulativeFlowChart`、`HistogramChart`、`UpSetChart`、`DualAxisComboChart` 與分面圖。
  - 大數縮寫一律是 k、M、B；縮寫後分不出來就寫完整。小於 1 的照寫 0.5，不寫成 500m。
  - `DualAxisComboChart` 與分面圖的提示框留 4 位有效數字、至少到小數兩位；軸的範圍很窄時再多留幾位。負號一律是「−」。
  - `ControlChart` 的界限比量測值多寫兩位小數（最多四位）：量測值是整數時寫 UCL 18.45，原本固定寫 18.4468。
  - 算出來的平均、差值剛好一半時進位（1.45 → 1.5），原本有時是 1.4。
- **座標軸旁邊的留白照刻度的長度**：`CapabilityHistogram`、`ContourPlot`、`ControlChart`、`CumulativeFlowChart`、`DoeEffectsChart`、`EwmaCusumChart`、`GageRRChart`、`HexbinChart`、
  `HistogramChart`、`LineBalanceChart`、`MultiVariChart`、`OeeChart`、`ParallelCoordinatesChart`、`PunchCardChart`、`ScatterChart`、`ScatterMatrixChart`、`TimeSeriesChart`
  的數字長時自動留寬，一般長度時跟原本一樣。`GridFacetChart` 是最左、最右兩欄留寬，同一欄的每一列一樣寬。
  `ControlChart`、`CapabilityHistogram` 的 `margin` 可以只給其中幾邊，沒給的照樣自動；給了四邊的畫面不變。
- **要左右捲的圖表與表格，捲到哪裡都看得懂**，不用另外設定：
  - 往右捲時，左邊的東西固定住：座標軸的刻度與單位（`EwmaCusumChart`、`MultiVariChart`、`OeeChart`、`UpSetChart`、`BumpChart` 的數值模式）、集合名稱（`UpSetChart`）、
    各條線的名稱（`BumpChart`，照看得到的第一期的名次排）、列標題（`GridFacetChart`）。固定的名稱照樣可以指、可以點。
  - 表格的第一欄固定住：`ChptChartFrame` 切換成的資料表、`CorrelationMatrix`、`GageRRChart`、`AttributeAgreementChart`、`HistogramChart`、`ProbabilityPlot`、
    `ReliabilityGrowthChart`、`SpaghettiDiagram`、`AbcXyzChart` 的明細。第一欄比框的一半還寬時不固定，不然看不到別的欄位。
  - 還有沒看到的那一側畫一道淡淡的陰影；手機與 macOS 平常不顯示捲軸，原本看不出來可以捲。固定寬度的圖放在 `ChptChartFrame` 裡也有。
  - `EwmaCusumChart`、`BumpChart` 一開始看最新的（最右邊），停在最右邊時資料增加也跟著看最新的；已經有選取的點時先看它。
  - 鍵盤從看得到的地方開始走，走到哪裡就捲到哪裡；跳到下一個訊號、差異最大的位置、比較的期間，或由程式改了選取時也會捲過去。用滑鼠、手指點的不會捲，圖留在原處。
  - 資料表與 `AbcXyzChart` 明細裡的短文字與數值不折行，每一列一樣高。
  - 匯出圖片與報讀器看到的都是完整的原圖，沒有固定的那一份。
- **圖表的提示框照實際大小放**，不用另外設定：
  - 放在指到的標記旁邊：先放右邊，放不下換左邊，再換下方、上方。不會超出畫面，也不會蓋住正在看的點；標記很大（長條、色塊、面積）時跟著游標走。手指點的放在上方，不會被手擋住。
  - 圖放在會切掉內容的卡片（`overflow-hidden`）或左右捲的容器裡，裡面放不下時跳到框外；原本超出的部分看不到。名稱很長、比畫面還寬時自動換行。
  - 所有內建提示框的框線、底色、圓角、陰影與字級一致，都有 `role="tooltip"`，匯出圖片時都不會畫進去。
  - `DoeEffectsChart` 交互作用的四個平均排成兩欄，提示框不會太高。
  - 用 `#tooltip` 插槽換成自己的，位置照原本的方式自己給（`HexbinChart`、`CirclePackChart`、`ParetoChart` 的插槽在提示框裡面，位置一樣是自動的）。
- **圖表在手機寬度也看得清楚**，不用另外設定：
  - `autoResize` 的圖最窄畫到 200px。原本有 20 多張圖停在 220～360px，小手機上會超出卡片。
  - 名稱不再切成剩一兩個字。長條下方的名稱放不下時全部斜著寫（`LineBalanceChart`、`WaterfallChart`、`VariwideChart`、`MarimekkoChart`、`GageRRChart`、`AttributeAgreementChart`）；期別與刻度改成隔幾個寫一個，寫的是全名（`CyclePlotChart`、`BumpChart`、`TernaryChart`）。
  - 會相疊的文字自己讓開，擠不下的留給提示框：`ControlChart` 的規則編號、`ReliabilityQuadrantChart` 的設備名稱、`SpaghettiDiagram` 的站名、`CapabilityHistogram` 與 `RidgelineChart` 的規格文字、`WaterfallChart` 的數值。`SankeyChart` 的節點名稱在旁邊放不下時直著寫。
  - 兩側的欄位不把圖擠掉：`CapabilityHistogram` 的統計改放下方；`GanttChart` 的列名欄最多佔三分之一；`CapabilitySummaryChart` 的名稱欄最多四成；`DumbbellChart` 斜率圖的兩條軸至少隔兩成寬；`AbcXyzChart` 的矩陣跟著縮。
  - 欄位多的表格不換行，在自己的框裡左右捲，鍵盤也捲得到（`HistogramChart`、`AttributeAgreementChart`、`ReliabilityGrowthChart`、`SpaghettiDiagram`）。`GageRRChart` 的兩張表並排放不下時改成上下排。
  - 文件站「最佳實踐」補上把圖放進 Grid、Flex 時要注意什麼。
- **所有圖表都能用手指操作**（手機、平板），不用另外設定：
  - 點一下顯示提示框，點圖外面收起。圖佔滿手機寬度時，往上下滑照樣捲動頁面，不會變成框選，也不會留下提示框。
  - 不能框選的圖，手指按住左右移動時，十字線與提示框跟著走。
  - 選一段、框選、放大、拖門檻線、切割線、指針、排程任務、節點：滑鼠、手指、觸控筆都一樣。拖到一半按 Esc，或手指改成捲動頁面，就回到拖之前的樣子，不送事件。
  - 門檻線、範圍邊緣這類很細的把手，在觸控螢幕上能按的範圍加寬到 28px。
  - `GanttChart`、`StatusScatterMap` 可以用兩指縮放。`StatusScatterMap` 還在全覽時左右拖是框選，放大以後才是平移。
  - 文件站「最佳實踐」新增一節：有哪些手勢，以及把圖表放進手機頁面時要注意什麼。
- **點圖、拖圖、按按鈕時，圖與按鈕留在原處**。原本選了一筆，上方就多出一行「已選 …」，整張圖往下掉，手指接著點到別筆：
  - 選取、範圍統計、探針讀數、模擬結果這些文字，約 30 張圖都改寫在**圖的下方**，上方只留固定的內容。用樣式或測試去找這些文字的，要留意位置變了。
  - 圖例排在會變動的統計文字前面；＋ － 與 ‹ › 這種會連續按的按鈕不會移位；排序箭頭、＋／－ 記號畫在按鈕的留白裡，按鈕不會變寬。
  - `TimeSeriesChart`、`StateTimeline` 的「重設縮放」疊在圖的右上角，放大後不再多出一列。
  - `SunburstChart`、`TreemapChart`、`CirclePackChart`、`IcicleChart` 的路徑固定一行，在最外層時也在；放不下的名稱用「…」。
  - `GageRRChart` 點零件打開的明細，接在點的那張圖下面，不在最上面。
  - `LineBalanceChart` 的「幾站超過節拍」、`ReliabilityQuadrantChart` 的「幾台優先處理」，0 也寫出來。
  - 拖曳途中圖的大小不變：旁邊的文字變多行、容器變寬窄，都等放開才調整，而且只更新一次、只送一次 `chart-resize`。
- **`ParallelCoordinatesChart` 的細線好對準了**：游標在線的附近就算指到，不用剛好壓在線上；線很多、改用 Canvas 時也能指。

- **圖表第一眼就是容器的大小**：`autoResize` 的圖原本先用預設大小（例如 800 寬）畫一次，再縮放成容器的大小，看起來會閃一下；
  現在掛載時先量好再畫。切到別的分頁再切回來也不重畫；執行中切換 `autoResize` 馬上生效。
- **`ParetoChart` 跟著容器與參數重畫**：
  - 容器寬度、`chartWidth`、`chartHeight`、門檻、顏色、文字、語系改變時馬上重畫（原本只有資料改變才會）。重畫時鍵盤焦點與指到的項目留在原處。
  - 新增 `loading`（資料載入中顯示 `loadingText`）與 `otherLabel`（併起來的那一根叫什麼）。
  - 項目名稱放得下就橫著寫，放不下才斜著寫；長條太窄時，數字與百分比隔幾根標一個；累積點剛好在長條頂端時，數量改寫在長條裡。數量都是整數時刻度不出現小數。
  - 名稱空白或數量不是數字的資料會略過，開發模式在主控台提醒略過幾筆。
- **雙軸圖與分面圖的動畫**：
  - `DualAxisComboChart` 資料更新時，長條從原來的高度與位置移過去；原本每次都從 0 重新長出來。圖層隱藏、顯示時，其他長條不動。
  - 改大小時直接到位，系統設定「減少動態效果」時不做動畫。
  - `FacetedChart`、`GridFacetChart` 改大小時直接調整，不再整張重建。
  - 長條的 DOM 不再依圖層分組（沒有 `.bar-layer-N` 了）：用 `:deep()` 調整樣式的，改選 `.bar`、`.stacked-bar`。
- **`PieChart` 圖例的位置**：`legendPosition="right"` 而圓會小於 160px 時，先把右側圖例縮到內容的寬度，還是不夠就改放下方，兩種都不夠時挑圓比較大的（原本只看寬度，矮的容器改放下方反而更小）；圓不到 120px 時只寫百分比。
- **`EnterpriseHeatmap` 內建提示框、同一格多列合併、整欄整列操作**：
  - 內建提示框：X、Y 名稱與數值，色塊就是格子的顏色。滑到座標軸上的名稱時，強調整欄（整列）並列出合計、平均、最大、最小。
  - `aggregate`：同一格有好幾列時可以取 `sum`、`mean`、`min`、`max`，或用 `count` 直接算筆數（不需要數值欄位）；提示框寫出合併了幾筆。預設 `last`，與原本相同。
  - `selectable` 時，點座標軸上的名稱選整欄、整列；鍵盤在格子上按 C、R。選取統計移到右上角，不再蓋住左上的格子。
  - 圖例標出指到的格子在色階上的哪裡。沒指定位置時，圖很窄（不到 480px）就放下面；直的圖例改成大的在上。新增 `colorLegendFormat`。
  - 鍵盤移動時顯示提示框與外框；Esc 依序收提示框、清除選取、回到全覽，都沒有時交給外層（關閉對話框、結束放大檢視）。
  - `cell-click`、`cell-hover` 多帶 `x`、`y`、`value`、`rows`：欄位換了名稱也讀得到。`customRenderers.cell` 多一個參數 `layout`（每一格的位置與大小）。新增型別 `HeatmapCellDetail`、`HeatmapCellLayout`、`HeatmapAggregate`。
  - 數值預設加千分位；沒有資料的格子改用較明顯的灰色，與有數值的淺色格子分得開；整張圖沒有資料時顯示「沒有資料」（`emptyText` 可自訂）；圖例標題預設依語系（原本是 `Value`）。
  - 超過 1500 格或改變大小時不跑動畫；框選放大可以只往一個方向拖。
- **`EnterprisePareto` 內建提示框、整欄都能指、鍵盤操作**：
  - 內建提示框：數值、佔比、累積百分比，「其他」列出併進去的前 5 項；指到時從累積點拉一條線到右軸。
  - 整欄與 X 軸名稱都可以滑、可以點：很矮的長條不用對準。
  - `valueDomain="total"`：左軸到全部的合計，兩軸對齊，累積線從第一根長條的頂端開始（傳統柏拉圖的畫法）。
  - 鍵盤：整張圖一個 Tab 停駐點，← → 逐欄、Home／End 到頭尾、Enter 選取；`bar-click` 用鍵盤也會送出。Esc 先收提示框再清除選取。
  - 數值預設加千分位、最多兩位小數。長條很窄時，數值與百分比隔幾個標一個；數值、累積點、百分比靠在一起時互相讓開。
  - 沒有累積線也沒有參考線時不畫右軸；沒有資料時顯示文字（`emptyText` 可自訂）。
- **`EnterprisePareto`、`EnterpriseHeatmap` 的版面依內容決定**：
  - `margin` 可以只給其中幾邊，沒給的依標題、刻度文字的長度與圖例決定。**原本靠預設留白排版的地方，繪圖區會變大**；要維持原狀就把 `margin` 寫出來（柏拉圖四邊 80；熱力圖上下 80、左 100、右 120）。
  - `xAxisAngle` 沒給時，標籤放得下就放平，放不下才轉 45 度；太長的截短、完整文字放在 `<title>`，太密就隔幾個標一個。
  - 標題與選取統計碰在一起時，寬的圖標題靠左，窄的圖排成兩行。
- **`DualAxisComboChart` 內建提示框、鍵盤操作、自動留白**：
  - 內建提示框：滑到長條、點或參考線時，列出同一個 X 的每個系列（數值照座標軸的格式、指到的加粗、堆疊長條附合計）。原本不用插槽就完全沒有提示框。用了 `#tooltip` 插槽或監聽 `tooltip-show` 時不顯示；`enableTooltip` 可以明確開關。
  - `tooltipTrigger`：`'axis'` 時滑鼠在繪圖區任何位置都讀最近的 X，並畫導引線與每條線的位置。預設 `'auto'`：有線沒畫圓點時自動用它（原本這種線滑過去什麼都沒有）。
  - 鍵盤：圖表是一個 Tab 停駐點，← → 換 X、↑ ↓ 換系列、Enter 送出 `layer-click`、Esc 先收提示框再重設縮放，讀屏會唸出數值。`keyboard: false` 關閉。
  - `tooltip-show` 多帶 `items`（同一個 X 的每一筆：名稱、數值、格式化文字、顏色），自己做提示框時不必再回頭找資料。新增型別 `TooltipItem`。
  - 圖層新增 `tooltip: false`：不列進提示框與鍵盤讀數，例如只用來把散點連起來的線。`FacetedChart` 的同步讀數也適用。
  - `margin` 可以只給其中幾邊，沒給的依內容決定：沒標題時上方不再空 60px，標籤轉了角度、圖例排成兩列時下方自動加高，圖很窄時左右縮小。**原本靠預設留白（上下 60）排版的地方，繪圖區會變大一點**；要維持原狀就把 `margin` 寫出來。
  - 圖例依文字寬度排列、放不下換列（原本每項固定 100px，長的疊在一起）；X 標籤放不下時截短或隔幾個標一個；圖表標題太長時截短。
  - 沒有資料時中間顯示「沒有資料」，`emptyText` 可自訂。
  - 時間軸刻度預設改為 24 小時制、月份依語系（原本中文畫面也是「08 PM」「September」）；`TimeSeriesChart` 相同。
  - 拖曳框選可以只往一個方向拖：`xy` 模式只橫著拖就只縮放 X；拖不到 6px 當作點擊。
  - 圖層的 `colorScale` 型別放寬：可以是一般函式或「段名 → 色碼」的表。
- **圖表在 ChptChartFrame 裡配合外框的高度**：外框給 `height`、圖表開 `autoResize` 就好，圖例、摘要與旁邊的說明文字扣掉後都留給圖
  - 放大檢視撐滿整個視窗：有 29 張圖原本放大後還是原來的大小，或反而超出畫面（和弦圖、圓堆積、三元圖、柏拉圖、散佈圖矩陣、OEE…）
  - 圖表自己給了 `height`、`size` 或 `chartHeight` 就照圖表的，放大時才撐滿；不在外框裡的圖表不受影響
  - 外框裡兩張圖上下排時各自維持原本的高度，並排時各自配合；只有其中一張給了高度時，剩下的都給另一張
  - 內容真的放不下時在外框裡捲動，可以用鍵盤捲
- **高度由列數決定的圖也配合外框**：點圖、信賴區間、發散長條、龍捲風、水平長條（`autoHeight`）、事件時間軸、地平線、狀態時間軸、打卡圖、
  樹狀分群、啞鈴、山脊、能力彙總、子彈圖、良率漏斗、UpSet、效果圖的柏拉圖檢視、日曆熱度圖、相關矩陣
  - 有剩時每列一起加高，最多兩倍（日曆格子三倍）；差一點放不下時每列縮一點（到七成、不低於 16px），不用捲就看得完
  - 自己給了 `rowHeight`、`barHeight`、`cellSize` 或 `maxCell` 就照給的，放大檢視時才加高
- **StateTimeline 圖窄時把空間留給時間軸**：統計欄固定 240px，放進半寬的卡片時時間軸只剩不到 100px；現在先收掉停機欄、再收掉評等文字
- **GridFacetChart 的最小尺寸依欄列數**：欄列少、放大成一格時不必撐到 600 × 400；格子裡不再畫圖例（固定畫在圖下方，只會露出上半截），
  要圖例就開 `sharedLegend`，或在圖層設 `legend.show: true`
- **窄容器裡的排版改看容器寬度，不看視窗寬度**：OeeChart 的指標、ParetoChart 的統計、SpaghettiDiagram 的明細放進窄的卡片時不再擠在一起
- **ParetoChart、EnterprisePareto 圖矮時刻度變少**，數字不再疊在一起；ParetoChart 的軸標題讓開刻度，下緣依項目名稱的長度留空間

- **ChptChartFrame 放大檢視、資料表、複製、資料更新時間**
  - `expandable`（`v-model:expanded`）放大到整個視窗：圖表不重新掛載，縮放與選取都留著；<kbd>Esc</kbd> 先給圖表清選取，沒有人用掉才收合
  - `viewSwitchable`（`v-model:view`）切換成資料表：點標題排序、數字對齊小數位；CSV 與複製也照目前的排序。看資料表時匯出圖片仍是圖表
  - `copyable` 在選單加上「複製圖片」「複製資料」（TSV 與 HTML 表格），事件 `copy`
  - `updatedAt` / `staleAfter` 顯示多久前更新、太久時提醒；手動或定時更新用既有的 `ChptRefreshControl` 放進 `#actions`
  - `#default` 插槽多了 `{ expanded }`、`#actions` 多了 `{ expanded, view }`；`csvColumns` 的 `format` 只影響資料表；方法 `copy`、`setView`、`setExpanded`
  - 窄畫面放不下時工具列換到下一行，不再把標題擠掉
- **TimeSeriesChart 在 ChptChartFrame 裡配合外框高度**：開了 `autoResize` 而沒有指定 `height` 時，高度跟著外框的 `height`（原本固定 320，會超出外框）；放大檢視時撐滿
- **ChptKpiCard 期間進度、多個比較基準、趨勢選取、連續期數、資料更新時間**
  - `elapsed`（期間過了多少）：累計值改用「到現在應該有多少」判定，並推估期末；`paceTolerance` 決定差多少算略微落後
  - `comparisons`（`v-model:comparison`）同時和好幾個基準比，點一個寫出當時的數字，趨勢線的虛線也換成它
  - `trendSelectable`（`v-model:trendIndex`）點趨勢線上的一期和現在比；`showStreak` / `trendUnit` 寫出連續幾期達標
  - `updatedAt` / `staleAfter`；方法多了 `pace`、`streak`；匯出 `kpiStatus`、`kpiPace`、`kpiStreak`
  - 修正：趨勢線的提示框會被卡片切掉；可點的卡片沒有念出變化，數字也不是畫面上的寫法
- **SparklineChart 提示框超過一半就往左翻**：原本只在離右緣 60px 內才翻，放在窄卡片裡會超出去
- **FacetedChart 同步讀數、事件前後比較、摘要、分面展開**
  - `readout` 游標停在哪一天，每個分面都寫出當天的數字；`pinnable`（`v-model:pinned`）釘住一天，和游標所在的一天比差異
  - `events`（`v-model:selectedEvent`）標出換線、停機等事件，選取後比較前後各 `eventWindow` 點的平均
  - `stat` 在分面標題寫出範圍內的平均、最大、最小或最新值；`expandable`（`v-model:expanded`）點標題把一個分面拉高
  - `v-model:zoom`；方法 `setZoom`、`setPinned`、`selectEvent`、`setExpanded`、`readoutAt`、`eventSummary`
  - 修正：長條分面與折線分面的同一天沒有對齊；框選縮放只有被拖的那個分面重算 Y 軸；滑鼠移動會重畫所有分面；窄畫面標題蓋到圖例
- **TimeSeriesChart 可選一段比較、畫移動平均、標出超出上下限的點**：`rangeSelectable` 與 `v-model:range` 拖曳（或 Shift + ← →）選一段，列出每條線在這段的平均與其他時間的差，再按「放大這段」；
  `smooth`、`smoothOptions` 切換移動平均；`limits` 圈出超出的點並計數，‹ › 或 n / p 逐一跳過去。新增方法 `setRange()`、`rangeSummary()`、`setSmooth()`、`outOfLimits()`、`jumpOut()`
  與工具函式 `movingAverage`、`spanStats`、`limitBreaches`
- **GanttChart 可檢查排程**：`showCritical` 標出關鍵路徑、按一下只強調它們（`v-model:criticalOnly`），提示框寫任務還能延後多久；`showOverdue` 標出逾期的任務（`doneStatuses` 指定哪些狀態算完成）；
  `showConflicts` 標出同一列時間重疊的地方；‹ › 逐一跳過去。新增方法 `checks()`、`jumpCheck()`
- **GridFacetChart 每格可寫摘要、依摘要排列、放大單格**：`stat`（合計、平均、最大、最小、最後一筆）、`sortable` 與 `v-model:sort`、`expandable` 與 `v-model:expanded`。
  新增方法 `setExpanded()`、`setSort()`、`stats()` 與工具函式 `facetStat`、`rankFacetValues`。
  **修正**：GridFacetChart、FacetedChart 的共用圖例點堆疊長條的某一段時，圖上會真的拿掉那一段（原本只有圖例變空心）；
  GridFacetChart 隱藏系列後，Y 軸範圍改成只看顯示中的系列（和 FacetedChart 一致），資料的欄列有增減時會先還原框選縮放，不再套到別格
- **DendrogramChart 說明每一群的特徵、建議群數、切換算法**：`showProfile` 寫出每群哪些欄位偏高、偏低；`showQuality` 列出分群清楚度、建議的群數（一鍵調整）與比較像別群的項目；
  `methodSwitchable` 切換合併方式與距離（`v-model:linkage`、`v-model:metric`），群數不變。新增方法 `setClusters()`、`setLinkage()`、`setMetric()`、`profiles()`、`quality()`
  與工具函式 `clusterProfiles`、`clusterQuality`、`bestClusterCount`。**修正**：有幾次合併的距離剛好相同時，按「＋」不再卡在同一個群數
- **ScatterMatrixChart 框選後可比較，並可用等級相關、畫趨勢線**：`showComparison` 列出選到的與其他的在每個參數差幾個標準差，上三角另寫框選範圍內的相關係數；
  `methodSwitchable` 與 `v-model:method` 切換線性、等級相關；`showRegression` 畫趨勢線；`topPairs` 列出最相關的幾對。新增方法 `setMethod()`、`pairs()`、`comparison()`
  與工具函式 `rankedPairs`、`compareSelection`；`pairCorrelation`、`strongestPair` 多了選用的算法參數
- **ParallelCoordinatesChart 可一鍵框出結果最好的參數範圍**：`outcome` 指定結果欄位，框選後列出選到的與其他的平均差；`windowFinder` 框出結果最好那群集中的參數範圍；
  `showBrushList` 列出每條軸的範圍並可單獨取消；`reversible` 與 `v-model:reversed` 上下反轉軸。新增方法 `findWindow()`、`outcomeSummary()` 與工具函式 `bestWindow`、`compareOutcome`
- **HexbinChart 可調格子大小、圈出涵蓋範圍、框選一塊、畫迴歸線**：`radiusAdjustable` 與 `v-model:radius`（− / + 鍵也可以）；`coreSwitchable` 與 `v-model:core` 圈出涵蓋 50% / 80% / 95% 點的最密格子；
  `brushable` 與 `v-model:brush` 拖曳（或 Shift + 方向鍵）框選，列出點數、平均與相關係數；`showRegression` 畫迴歸線。
  新增方法 `setRadius()`、`setCore()`、`coreArea()`、`setBrush()`、`brushedItems()` 與工具函式 `hexCore`、`hexOutline`。**修正**：改變 `radius` 後，選取會跟著換成原位置的新格子，不再跳到別的地方
- **EventDropChart 可標出連續密集的事件、看前後相關事件、比較發生頻率、依筆數排列**：`burst` 圈出同一來源短時間內連續發生的事件（‹ › 或 n / p 逐段放大）；`relatedMinutes` 在選取一筆後標出前後的其他事件與別的來源最近的前一筆；
  `showRate` 比較放大的這段與其他時間；`sortable` 與 `v-model:sort`。新增方法 `bursts()`、`jumpBurst()`、`related()`、`rate()`、`setSort()` 與工具函式 `eventBursts`、`eventsAround`、`eventRate`
- **TernaryChart 可篩選區域、與目標比較、畫變化路徑**：`zoneSelectable` 與 `v-model:zone` 點標題列的區域篩選並列出各群組落點數；`target` 標出目標組成、列出最接近與最遠的點；`showPath` 依資料順序連線並列出頭尾差。
  Esc 沒有提示時會依序取消篩選與選取。新增方法 `setZone()`、`nearest()`、`paths()` 與工具函式 `ternaryDistance`、`ternaryNearest`、`ternaryZoneGroups`、`ternaryPaths`
- **FanChart 可選一段期間比較、檢查範圍準不準、跳到跑出範圍的期**：`rangeSelectable` 與 `v-model:range` 拖曳（或 Shift + ← →）選一段，與其他期比較中位數與分布寬度；
  `showCoverage` 列出實際值落在每一層的比例與理論值，明顯不符時標出太窄或太寬；有期別跑出範圍時標題列多了 ‹ › 按鈕，鍵盤 n / p 也可以跳。
  新增方法 `coverage()`、`setRange()`、`rangeSummary()`、`jumpOutside()` 與工具函式 `fanCoverage`、`fanSpanSummary`、`nextFanOutside`
- **RadialHeatmapChart 可選一段時段（可跨午夜）、切換彙總方式**：`spanSelectable` 與 `v-model:span` 列出一段時段的合計、佔比與平均分布時的比例；
  `aggregateSwitchable` 與 `v-model:aggregate`。新增方法 `setAggregate()`、`setSpan()`、`spanSummary()` 與工具函式 `radialSpan`、`combineCells`。
  **修正**：`aggregate` 為 `mean`、`max` 時，圈、扇區與中心的數字原本是把各格相加，現在用同一種方式彙總（全部資料的平均、最大值），也不再顯示沒有意義的佔比；
  有 `valueField` 而 `aggregate` 為 `count` 時，數字後面改接「筆」，不再接數值的單位
- **MarginalScatterChart 可畫規格界限、框內外比較、分組迴歸**：`limits` 標出超出規格的點並計數（‹ › 或 n / p 逐一跳過去）；`showComparison` 列出框內外的平均差與規格外比例；
  `showGroupStats` 每組各一條迴歸線、相關係數與斜率。新增方法 `outOfLimits()`、`jumpOut()`、`comparison()`、`groupStats()` 與工具函式 `marginalOut`、`marginalGroupStats`、`compareBrush`
- **CyclePlotChart 可看各組趨勢、季節指數、比較兩期**：`showTrend` 每組畫直線趨勢，標題列寫出上升、下降最多的組；`showIndex` 在組名下方寫季節指數；
  `comparable` 與 `v-model:compare` 選兩期，每組上方寫出變化（`higherIsBetter` 決定顏色）。新增方法 `trends()`、`setCompare()`、`comparison()`
  與工具函式 `cycleTrends`、`cycleIndexes`、`cycleCompare`
- **EcdfChart 可讀分位數、可選一段數值範圍**：`quantileSelectable`、`quantiles` 與 `v-model:quantile` 畫分位數線並列出各組的值與最大相差；
  `rangeSelectable` 與 `v-model:range` 拖曳（或 Shift + ← →）選一段，列出各組落在裡面的比例。新增方法 `between()`、`setQuantile()`、`setRange()` 與工具函式 `ecdfBetween`
- **BlandAltmanChart 可排除樣品重新計算、分組看偏差、切換差值與百分比**：`excludable` 與 `v-model:excluded` 排除選取的樣品（鍵盤 x），對照排除前後的偏差與界限寬度；
  `showGroupStats` 列出各組自己的偏差與界限；`modeSwitchable` 與 `v-model:mode`。新增方法 `setMode()`、`setExcluded()`
- **StackedAreaChart 可選一段期間比較、內建模式切換、可換底層系列**：`rangeSelectable` 可左右拖曳或 Shift + ← → 選一段（`v-model:range`），
  列出各系列段內的每期平均與其他期的差；`modeSwitchable` 與 `v-model:mode`；`rebaseable` 與 `v-model:base-series` 把一個系列移到最底層。
  新增方法 `setMode()`、`setBase()`、`setRange()`、`rangeSummary()` 與工具函式 `stackSpanSummary`
- **CandlestickChart 可選一段期間、看振幅、跳到超出界限的期別**：`rangeSelectable` 與 `v-model:range` 看一段期間的開到收、最高最低與平均振幅；
  `showAmplitude` 在下方加每期振幅的小圖，超過 `amplitudeLimit` 的標紅；有期別超出界限時，標題列多了 ‹ › 按鈕，鍵盤 n / p 也可以跳。
  新增方法 `setRange()`、`rangeSummary()`、`jumpBreach()` 與工具函式 `candleSpanSummary`、`nextCandleBreach`
- **SurvivalChart 可切換壽命水準、看觀察中數量、兩兩比較**：`lifeLevel`（`v-model:life-level`）與 `lifeSelectable` 可看 B10、B25、B50；
  `showAtRisk` 在圖下列出各時間仍在觀察的數量；`showComparison` 在強調一組後列出與其他組的平均壽命差與兩兩 log-rank 檢定（Holm 校正）。
  新增方法 `setLifeLevel()`、`comparison()` 與工具函式 `numberAtRisk`、`restrictedMean`、`compareSurvival`
- **TornadoChart 可試算多個變數同時變動**：`showCombined` 加一列全部變數同時變動的均方根合併範圍並寫出極端範圍；
  `scenarioSelectable` 可點基準線左右側（鍵盤 ← →）挑幾個變數試算結果（`v-model:scenario`），以各自的影響相加估計、不含交互作用。
  新增方法 `combined()`、`setScenario()`、`scenarioResult()` 與工具函式 `tornadoCombined`、`tornadoScenario`、`tornadoSideAt`
- **ForestPlotChart 可兩兩比較、依狀態篩選**：`showComparison` 在選取一組後列出它與其他各組平均差的信賴區間（Welch）；
  `filterable` 把標題列的組數改成篩選按鈕（`v-model:status-filter`）。無顯著差異的組，提示框會估計約需多少樣本才看得出來。
  新增方法 `comparison()`、`setStatusFilter()` 與工具函式 `forestDiff`、`forestRequiredN`
- **StackedBarChart 內建模式切換、可換底層系列、可比較兩個類別**：`modeSwitchable` 與 `v-model:mode`；`rebaseable` 與 `v-model:base-series`
  把一個系列移到最底層，各類別都從 0 開始才好比較；`comparable` 與 `v-model:compare` 列出兩個類別之間各系列的增減。
  新增方法 `setMode()`、`setBase()`、`setCompare()`、`comparison()` 與工具函式 `stackCompare`、`baseFirst`
- **PunchCardChart 可換大小基準、圈選一塊格子**：`v-model:size-by`（`all`／`row`／`col`）與 `showSizeBy` 讓圓點改以該列或該欄的最大值為準，
  量小的列也看得出自己集中在哪；`rangeSelectable` 開啟後拖曳或 Shift 加方向鍵圈選，顯示合計、佔比與平均每格是整體的幾倍（`v-model:range`）。
  新增方法 `setRange()`、`rangeSummary()` 與工具函式 `punchScaleMax`、`punchBlockSummary`
- **VariwideChart 可試算改善效果**：`showExcess` 列出超標項目降到目標可減少多少面積，點選項目試算改善後的總量與加權平均（`v-model:improved`），
  圖上以虛線框保留原本的高度；`sortable` 在標題列顯示排序切換（`v-model:sort`）。
  新增方法 `excess()`、`improvement()`、`setImproved()` 與工具函式 `variwideExcess`、`variwideImprove`
- **DotPlotChart 可比較兩個系列、標出超標的點**：`v-model:compare` 與 `comparable` 讓每列畫出起點到終點的箭頭並寫出差值，
  `sort` 多 `diff-desc`、`diff-asc`；`higherIsBetter` 決定顏色。`limitSide` 把超過（或低於）參考線的點加紅框並統計各系列點數。
  新增方法 `setCompare()` 與工具函式 `dotDiff`、`dotDiffSummary`、`dotBeyond`、`isDotBeyond`
- **CorrelationMatrix 可聚焦一個參數**：點參數名稱（或在對角線的格子按 Enter）後其他格子淡化，下方由強到弱列出與它顯著相關的參數，點一筆看散佈圖。
  `v-model:focus-field`、`showRanking`（沒有聚焦時列出全部最強的配對）、`rankingCount`；Esc 先關散佈圖、再取消聚焦。
  新增方法 `setFocusField()`、`ranking()` 與工具函式 `correlationPairs`
- **AbcXyzChart 可搜尋料號、排序明細**：搜尋（`v-model:highlight`，預設開啟，`searchable`）列出料號在哪一格並在柏拉圖上標出位置；
  明細可依料號、金額、平均需求、CV 排序；點料號發 `item-click` 並在柏拉圖上標出。新增方法 `search()`、`clearSearch()`、`matches()` 與 `searchAbcXyz`、`sortAbcXyzRows`。
  手機寬度時柏拉圖不再超出容器，放不下的矩陣可以左右捲動
- **CapabilitySummaryChart 可篩選，並說明離達標還差多少**：等級的數量改成按鈕，點一下只看那一級（`v-model:levels`，可複選）；
  搜尋名稱與分組（`v-model:query`，預設開啟，`searchable`）。點選一列後說明平均移到中心就夠，還是標準差要再降多少；Esc 關閉明細。
  新增方法 `setLevels()`、`clearFilter()` 與工具函式 `capabilityGap`
- **RadialBarChart 加上時間進度、狀態篩選與差距明細**：
  - `pace`（0～1）：班中看板用。狀態改以「目標 × 進度」判定，圈上多一條虛線刻度表示此刻應有的數值，抬頭與中央改顯示跟上進度的項目數
  - `filterable` 與 `v-model:status-filter`：依達標／接近／未達篩選，方向鍵只走符合的圈
  - `detail`：圖下方列出選取項目距目標多少、此刻超前或落後多少、照目前速度結束時約多少
  - `RadialBarItem` 多 `expected`、`forecast`（有 `pace` 才有）；新增 `radialPace`、方法 `setSelected()`、`setStatusFilter()`
  - ⚠️ 沒有綁定 `selected` 時，點擊現在會由元件自己記住選取（原本只發事件、畫面沒有反應）；Esc 在提示關閉後會清除選取，與文件一致
  - 圈的底色加上細框，放在淺灰背景上時也看得出整圈的範圍
- **PolarAreaChart 可選取連續區段**：`selectable` 開啟後點一段選取，Shift + 點或 Shift + ← → 延伸，可跨過頭尾（20 時 → 7 時）；
  圖下方顯示合計、佔比、平均與整體平均的差異。`v-model:range`、方法 `setRange()`、`rangeSummary()`，新增 `polarRangeIndices`、`summarizePolarRange`
- **CirclePackChart**：新增搜尋（`v-model:highlight`、`searchable`），用法與 TreemapChart、SunburstChart、IcicleChart 一致。在整棵樹裡找名稱，符合的圓加粗框、其他淡化（符合節點的祖先與子孫保留），還在深層沒畫出來的用虛線框標出所在的圓，圖下方列出結果（最多 8 筆）；點一筆（或在搜尋框按 Enter 跳到第一筆）會放大到它的上一層並顯示它的 tooltip。Esc 或「清除搜尋」清空。新增 `search()`、`clearSearch()`、`matches()` 方法與 `searchPack()`。
- **SlopeChart**：圖例隱藏的方向改為可雙向綁定（`v-model:hiddenDirections`）；新增 `showMovers`、`moverCount`，在圖下方列出改善與惡化（不分好壞時為上升與下降）最多的項目，點一筆選取；選取兩項以上時顯示前後平均與變化。Esc 改為先關閉 tooltip 再清除選取。新增 `movers()`、`selectionStats()` 方法與 `slopeMovers()`、`slopeSelectionStats()`、`SlopeSelectionStats`。
- **IcicleChart**：新增搜尋（`v-model:highlight`、`searchable`）。在整棵樹裡找名稱，符合的方塊加框、其他淡化（符合節點的祖先與子孫保留），圖下方列出結果（最多 8 筆）；點一筆（或在搜尋框按 Enter 跳到第一筆）會放大到它的上一層並顯示它的 tooltip。Esc 或「清除搜尋」清空。新增 `search()`、`clearSearch()`、`matches()` 方法與 `searchIcicle()`。
- **ChordDiagram**：新增明細面板（`detailPanel`，預設開啟）與最小流量門檻（`v-model:minValue`、`thresholdControl`）。選取對象後圖下方列出流出、流入、淨流量與往來對象，點往來對象固定高亮兩者之間的帶子並送出 `link-click`；滑桿隱藏小於門檻的帶子（外圈的弧不變），顯示隱藏了幾條、佔多少。Esc 依序收掉鍵盤所在、固定的往來、選取。新增 `setMinValue()`、`hiddenLinks()`、`clearSelection()` 方法與 `chordLinksBelow()`、`chordMaxLink()`、`ChordHiddenLinks`。
- **UpSetChart**：新增集合篩選（`filterable`、`v-model:setFilter`）。點上方的集合標籤或左側的集合列，依序切換「必須包含 → 排除 → 不限」，只留符合的組合，並列出符合的項目數與比例；選取的組合被篩掉時一併取消選取。Esc 先取消選取再清除篩選。新增 `setSetFilter()`、`filteredItems()` 方法與 `matchesSetFilter()`、`filterCombosBySets()`、`upsetFilterItems()`、`cycleSetFilter()`、`UpsetSetFilter`。
- **BumpChart**：新增「比較兩期」（`comparable`、`v-model:compare`）。挑兩期後畫出比較區間、兩端期別加粗，線尾的名次變化改成這兩期之差，下方列出進步與退步最多的序列（點一筆高亮該線）。Esc 先取消高亮再清除比較。新增 `setCompare()`、`movers()` 方法與 `compareBumpPeriods()`、`BumpMover`。
- **NetworkGraph**：新增搜尋（`v-model:highlight`、`searchable`）。依名稱或 id 找節點，符合的節點加框並顯示名稱、其他淡化，下方列出結果（依連線數排序，隱藏的群組不列入）；點一筆（或在搜尋框按 Enter 跳到第一筆）選取它並把畫面移到中央。Esc 或「清除搜尋」清空。新增 `search()`、`clearSearch()`、`matches()`、`focusNode()` 方法與 `searchNetwork()`。
- **WaferMap**：新增 `regionSelect` 與 `v-model:region`。在圖上拖曳框出一塊區域（或聚焦後按住 Shift 用方向鍵），下方顯示區域內的顆數、良率與全片差幾個百分點；數值模式改顯示平均、最小、最大。拖曳中顯示預覽框，拖出範圍時夾在邊上；Esc 先清除區域再收掉游標。新增 `setRegion()`、`clearRegion()`、`regionSummary()` 方法與 `summarizeWaferRegion()`。
- **EnterpriseHeatmap**：新增 `selectable` 與 `v-model:selected`。點格子（或 Enter）選取／取消，可複選，左上角顯示選取格子的合計、平均、最小、最大（縮放後看不到的格子仍算在內）。格子改為可用鍵盤操作：Tab 進入、方向鍵移動、Home／End 到列頭列尾、Enter 點擊，Esc 先清除選取再重設縮放。修正開著 Brush（預設）時滑鼠點格子不會發出 `cell-click`：點一下沒拖現在等於點那一格。新增 `selectCells()`、`clearSelection()`、`selection()`、`selectionStats()`、`resetZoom()` 方法與 `summarizeHeatmapCells()`。
- **TreemapChart**：新增搜尋（`v-model:highlight`、`searchable`）。在整棵樹裡找名稱，符合的方塊加框、其他淡化（符合節點的祖先與子孫維持不透明），下方列出每個符合節點的路徑、數量與占比，點一筆跳到它所在的那一層並聚焦；Esc 或「清除搜尋」清空。新增 `search()`、`clearSearch()`、`matches()` 方法。搜尋邏輯抽成共用的 `searchTreemap()`（`searchSunburst` 改為它的別名）。
- **LineBalanceChart**：新增 `draggableTakt`、`taktStep` 與 `v-model:takt`。節拍線可上下拖曳（或聚焦握把用方向鍵，Shift 一次 10 倍）試算換節拍後哪些站會超過、理論最少人數；拖曳中 y 軸不動，放開才送出，上方顯示原本的節拍並可還原；expose `setTakt`、`takt`。
- **SunburstChart**：新增搜尋（`v-model:highlight`、`searchable`）。在整棵樹裡找名稱，符合的弧加框、其他淡化，下方列出每個符合節點的位置、數量與占比，點一筆跳到它所在的那一層，Esc 清除；匯出 `searchSunburst`；expose `search`、`clearSearch`、`matches`。
- **OeeChart**：新增改善模擬。點損失長條（或鍵盤 Enter）選擇減少 10%／25%／50%／100%，顯示模擬後的 OEE、增加的百分點與多出的有效時間，瀑布圖標出會減少的那一截與模擬後的有效時間；`v-model:improvements`、`simulatable`，Esc 先關面板再清除；匯出 `simulateOeeImprovement`；expose `simulate`、`clearImprovements`、`simulation`。
- **DualAxisComboChart**：圖例可點選（或用鍵盤 Enter／空白鍵）隱藏／顯示圖層，新增 `v-model:hidden-layers` 與 `layerToggle`；隱藏只影響繪製、座標軸範圍不變，左上角顯示隱藏數量並可一鍵顯示全部；expose `toggleLayer`、`showAllLayers`、`hiddenLayers`。
- **EnterprisePareto**：新增 `v-model:selected` 多選長條（點擊或鍵盤 Enter／空白鍵，Esc 清除），選到的長條加外框、其他淡化，右上角顯示合計與占比並可一鍵清除；匯出 `summarizeParetoSelection`；expose `select`、`clearSelection`、`selection`。
- **StateTimeline**：圖例改為狀態篩選按鈕（`v-model:highlightState`），其他狀態淡化並依累計時間列出各機台；點段落或 Enter 選取機台（`v-model:selectedRow`），列出狀態分布、稼動率、停機次數、MTTR 與 MTBF；Esc 依序收提示、取消選取、取消篩選；新增 `stateRanking`、`rowStateBreakdown`、型別 `StateRankRow`／`StateShare` 與 ref 方法 `highlight`／`selectRow`／`stateRanking`。
- **ContourPlot**：點擊或 Enter 釘選比較點（`v-model:pins`，`maxPins` 預設 2），下方列出各點預測值、是否在規格內與和 A 點的差；「釘選最佳點」捷徑；Esc 先收游標再清除釘選點，Delete 移除最後一點；新增 `evaluateContourPins`、型別 `ContourPinRow` 與 ref 方法 `pin`／`pins`／`clearPins`。
- **GaugeChart**：目標刻度可拖曳或用方向鍵調整（`draggableTarget`、`targetStep`，送出 `update:target`）；`previous` 在弧外畫前次標記並顯示「較前次」；`showGap` 顯示與目標的差；新增 ref 方法 `target`／`setTarget`。
- **MetricTreeChart**：選取節點打開明細（`v-model:selected`，Esc 關閉）；明細可輸入模擬值或按 ±5%（`v-model:overrides`），上層依運算子重算並標「模擬」，上方列出對根指標的影響；新增 `simulateMetricTree` 與 ref 方法 `select`／`simulate`／`clearSimulation`。
- **MarimekkoChart**：點欄標籤或按 C 選取欄（`v-model:columns`，最多兩欄），選一欄列出各段占比，選兩欄列出占比差（百分點），其他欄淡化；殘差模式上方列出偏離最大的格子捷徑（`topResiduals`）；Esc 先清除欄選取再取消段落；新增 `mekkoColumnProfile`、`compareMekkoColumns`、`topMekkoResiduals` 與 ref 方法 `selectColumns`／`columnSelection`／`columnComparison`。
- **ReliabilityQuadrantChart**：圖例改為象限篩選按鈕（`v-model:quadrant`），列出該象限設備（依停機時間排序，點名稱選取）；目標線可拖曳或用方向鍵調整（`draggableTargets`，送出 `update:targetMtbf`／`update:targetMttr`）；Esc 依序收提示、取消選取、取消篩選；新增 `quadrantMembers`、`niceTarget` 與 ref 方法 `filterQuadrant`／`members`。
- **CapabilityHistogram**：點組選取、Shift + 點或 Shift + 方向鍵延伸範圍（`v-model:range`），統計面板列出範圍內筆數、平均與規格外筆數；LSL／USL 可拖曳或用方向鍵調整（`draggableSpecs`），指標即時重算並送出 `update:lsl`／`update:usl`；新增型別 `CapabilityRangeStats` 與 ref 方法 `range`／`selectRange`／`rangeStats`。
- **DivergingBarChart**：點列名或色段切換選取（`v-model:selected`，最多兩列），選兩列時列出正面、負面與淨分的差（百分點），沒選的列淡化；tooltip 加上淨分；Esc 先收 tooltip 再清除選取；新增 `divergingNet`、`compareDivergingRows` 與 ref 方法 `select`／`selection`／`comparison`。
- **EwmaCusumChart**：新增訊號導覽（‹ › 或 N / P 在訊號點之間跳）、估計偏移區間的底色（`showShiftRegion`）、點擊或 Enter 選取樣本並列出明細（`v-model:selected`，Esc 取消）；新增 `signalPositions`、`nextSignal` 與 ref 方法 `signals`／`jumpSignal`／`select`。
- **MultiVariChart**：點位置或 Enter 選取（`v-model:selected`，最多兩個），列出兩位置的平均差、全距與各最內層水準的差；圖例標示改為 `v-model:innerLevel`；上方「全距最大」捷徑；Esc 依序收 tooltip、清除選取、取消標示；新增 `multiVariPositionId`、`compareMultiVariPositions`、`widestMultiVariPosition` 與 ref 方法 `select`／`selection`／`comparison`／`pinInner`。
- **DumbbellChart**：新增 `v-model:selected`（可複選），下方列出所選項目的前後合計、變化與平均變化；摘要的「▲改善／▼變差／持平」改成按鈕，點一下只看那一類（`v-model:statusFilter`）；Esc 分層清除；新增 `select()`、`selection()`、`selectionSummary()` 與 `dumbbellSelectionSummary()`。
- **HorizonChart**：拖曳（或 Shift + ← →）框選一段時間（`v-model:range`、`range-select`），列出偏高、偏低最多的序列，右側數值改為期間平均；點一列或 Enter 釘選到最上面（`v-model:selected`、`pinSelected`）；Esc 分層清除；新增 `range()`、`selectRange()`、`select()`、`selection()` 與 `horizonRangeStats()`、`summarizeHorizonRange()`。
- **BeeswarmChart**：點擊切換選取（`v-model:selected`），列出所選的筆數、平均與範圍；沿數值軸拖曳框選範圍（`v-model:valueRange`、`range-select`），範圍外淡化並列出各組筆數；Esc 分層清除；新增 `select()`、`selection()`、`range()`、`selectRange()` 與 `beeswarmRangeSummary()`、`beeswarmSelectionStats()`。
- **WaffleChart**：新增 `v-model:selected`（可複選，`selectable` 可關閉）；點圖例或格子切換選取，選取後列出合計與比例並淡化其他類；tooltip 加上排名；格子區可用鍵盤逐格移動（←→↑↓、Home／End、Enter 選取、Esc 分層清除）；新增 `select()`、`selection()`。
- **CumulativeFlowChart**：拖曳（或 Shift + ← →）框選期間，列出新進、完成、WIP 變化、產出率與瓶頸（`v-model:range`、`range-select`）；`v-model:selected` 選定某天；圖例可固定強調某一階段；tooltip 顯示各階段比前一天的變化；新增 `range()`、`selectRange()` 與 `summarizeCfdRange()`。
- **RidgelineChart**：新增數值游標（`showValueCursor`），各組顯示 ≤ 該值的比例；`v-model:selected` 選兩組比較平均差、中位數差、標準差比與規格外差；Esc 分層清除；新增 `comparison()`、`shareAtOrBelow()`、`compareRidgelineGroups()`。
- **SpaghettiDiagram**：可選取路線與站點（`v-model:selected-route`、`v-model:selected-station`）。滑過路段顯示方向、趟數與距離，滑過站點顯示進出趟數，
  滑過紅圈顯示是哪兩條路線交叉；點路段（或圖例、路線表的名稱）選取路線，點站點只留與它相連的路段並在下方列出進出路段與趟數。
  圖面可 Tab 進入：← → 逐站、↑ ↓ 切換路線、Enter 選取站點、Esc 依序清除。新增 `route-click`、`station-click` 事件、`enableTooltip`、`tooltip` slot、
  `stationFlows()` 方法與 `stationFlows(summary, id)` 計算函式（型別 `SpaghettiTooltip`、`SpaghettiStationFlows`）。
- **StatusScatterMap**：Shift + 拖曳框選一塊區域，左上角列出框內各狀態的筆數與比例，框外的點淡化（`dimOpacity`）；框選範圍是資料座標，
  縮放、平移後仍對得上（`v-model:selection`、`selection-change` 事件、`getSelection()` / `setSelection()` / `clearSelection()` 方法）。
  圖可 Tab 聚焦：方向鍵平移、+ − 縮放、0 重設、Esc 清除框選。新增 `StatusScatterSelection`、`StatusScatterSelectionInfo` 型別。
- **SparklineChart**：提示框附上與前一點的差異（`higherIsBetter` 決定紅綠）；開啟 `selectable` 後點一下選取某一點（`v-model:selected`），
  再滑過其他點就顯示與它的差異並標出兩點之間的區間。`keyboard` 開啟時可 Tab 聚焦，← → 逐點、Home / End、Enter 選取、Esc 清除。
  新增 `point-click` 事件與 `select()` 方法；`SparklineTooltip` 新增 `delta`、`deltaPct`、`compare`。
- **AttributeAgreementChart**：兩張圖可滑過、點選與鍵盤操作。滑過一欄顯示該評估者的評估者內 / vs 標準一致率、Kappa、誤判次數與前後不一的零件數；
  點一下（或摘要表裡的名字）選取評估者（`v-model:selected`），兩張圖與摘要、誤判表同步標示，零件明細可勾選「只看他有問題的零件」。
  圖面可 Tab 進入：← → 切換、Enter 選取、Esc 依序關閉。新增 `appraiser-hover`、`appraiser-click` 事件、`tooltip` slot 與 `appraiser()` 方法。
- **GageRRChart**：可選取零件與作業員（`v-model:selected-part`、`v-model:selected-operator`）。點依零件圖的零件（或 Enter）後六張圖都標示它，
  上方列出每位作業員的量測值、全距與「與零件平均差」並標出偏差最大的人；點 R / X̄ / 交互作用圖上的點同時選取零件與作業員；
  有 R 超出 UCL 時可用按鈕依序跳到每一格。新增 `cell-click`、`part-click` 事件與 `selectPart()`、`selectOperator()` 方法。
- **CalendarHeatmap**：區間選取——拖曳、Shift + 點擊或 Shift + 方向鍵選一段日子，點月份選整月（`v-model:selected`），圖下方顯示天數、合計、日均與最高，
  區間外淡化；圖例色塊可點選只看某一級距；tooltip 附「比前 7 天平均」的變化。新增 `cell-hover`、`range-select` 事件、`tooltip` slot、
  `selectRange()`、`rangeSummary()` 方法，以及 `summarizeRange`、`trailingMean` 函式。

- **DoeEffectsChart**：三張圖都可以滑過與選取。滑過顯示效果、係數、標準化效果與是否顯著，主效果附兩個水準的平均、交互作用附四種組合的平均；
  點一個項目選取（`v-model:selected`），切換圖時保留選取，相關的主效果與交互作用小圖加上外框、無關的變淡。
  圖面可 Tab 進入：柏拉圖 ↑ ↓、主效果與交互作用 ← → 逐項，Enter 選取，Esc 依序關閉。新增 `term-hover`、`term-click` 事件與 `effect()` 方法。
- **ReliabilityGrowthChart**：滑過故障點顯示第幾次故障、累積時間、累計 MTBF 與擬合的瞬時 MTBF；點故障點選取（`v-model:selected`），
  點圖面空白處仍是加改善點；區段表可滑過或點按鈕強調某一段（其他段變淡）。圖面可 Tab 進入：← → 逐次故障、Enter 選取、
  C 在這次故障設或取消改善點、Esc 依序關閉。新增 `point-hover`、`point-click`、`segment-click` 事件與 `point()` 方法。
- **ProbabilityPlot**：可用鍵盤操作（← → 逐點、↑ ↓ 換組、Enter 選取），點一點選取（`v-model:selected`）並在標題列寫出數值與累積機率；
  點圖面固定一條百分位線（`v-model:probe`），寫出各組配適分配在該累積機率的值（例如 Weibull 的 B10 壽命），Shift + 上下在常用百分位之間移動；
  新增 `spec-limits`，畫出規格界限並依配適分配估計低於 LSL、高於 USL 的比例；新增 `point-hover` 事件與 `quantile()`、`beyond()` 方法。
- **ControlChart**：新增 `selectable` 與 `v-model:selected`，點一點選取並在工具列寫出數值與觸發的規則；工具列可在異常點之間跳轉（鍵盤 n / p）。
  新增 `zoomable` 與 `v-model:range`，在圖上左右拖曳放大一段（界限仍以全部資料計算），工具列顯示範圍並可還原；Esc 依序關提示框、清選取、還原縮放。
- **BoxPlotChart**：新增 `selectable` 與 `v-model:selected`，點兩組比較中位數差、平均差、四分位距倍數與箱子是否重疊（第三次點取代最早選的組）；
  新增 `probeable` 與 `v-model:probe`，點或拖曳數值軸拉出門檻線，各組上方標出 ≥ 門檻的比例，提示框也多一列；Shift + 上下移動門檻線，Esc 依序關提示框、清選取、清門檻線。
- **SankeyChart**：新增 `selectable` 與 `v-model:selected`，點節點固定追蹤它的上下游流向，標題列寫出源頭 / 終點數、流入流出與未流出的損失；
  提示框另列中間站「未流出」的量與比例、連線佔目標流入的比例；新增 `tooltip` 插槽；Esc 先關提示框再取消追蹤。
- **WaterfallChart**：新增 `selectable` 與 `v-model:selected-range`。點長條選取、Shift＋點擊（或 Shift＋左右鍵）擴大成一段，
  標題下方顯示這一段的增減合計與佔起點比例，區間外的長條變淡；Esc 先關提示框、再按一次清除選取。並匯出 `waterfallRange`。
- **YieldFunnel**：滑過或聚焦一站顯示提示框（站良率、累計、損失佔總損失、這站做到 100% 時的直通率；`tooltip` 插槽、
  `step-hover` 事件）；整張圖只有一個 Tab 停點，↑ ↓ / Home / End 逐站、Esc 關閉；新增 `selectable`（single / multiple）
  與 `v-model:selected-keys`，標題列即時算出「選取的站都改善到 100%」後的直通率；並匯出 `computeFunnel`、`funnelWhatIf`。
- **BulletChart**：滑過或聚焦一列顯示提示框（數值、目標、達成率、狀態、與前期的差；`tooltip` 插槽、`item-hover` 事件）；
  整張圖只有一個 Tab 停點，↑ ↓ / Home / End 逐列、Esc 關閉；新增 `selectable`（single / multiple）與
  `v-model:selected-keys`，選取的列加框、其他變淡；新增 `sort`（依達成率排序，最差排最上面）。
- **HorizontalBarChart**：列可用鍵盤操作 —— 只有一個 Tab 停點，↑ ↓ 逐列、Home / End、Enter 等同點擊、Esc 關閉；
  新增 `selectable`（single / multiple）與 `v-model:selected-keys`，選取的列加框、其他轉灰；
  新增 `expandOthers`：點「其他」展開成完整排名（原本在「其他」裡的列顏色較淡），上方出現「只看前 N 名」收合按鈕
  （`others-toggle` 事件）。操作結果會唸給螢幕閱讀器。
- **PieChart**：扇形可用鍵盤操作 —— 只有一個 Tab 停點，方向鍵順著圓周切換、Home / End、Enter 等同點擊、Esc 關閉；
  新增 `selectable`（single / multiple）與 `v-model:selected-keys`，選取的扇形突出、其他變淡，環圈中央顯示選取合計與佔比；
  新增 `drillOthers`：點「其他」展開它包含的項目，上方出現返回按鈕（`drill-change` 事件）。操作結果會唸給螢幕閱讀器。右側圖例放不下（圓小於 120px，例如手機）時自動改放下方。
- **ParetoChart**：新增 tooltip（數量、佔比、累積百分比）與 tooltip 插槽、`enableTooltip`；整欄都是感應區（很矮的長條也點得到），
  滑過時其他長條變淡，累積點拉一條虛線到右側軸。點擊選取（`v-model:selected`、`bar-click`、`bar-hover`）；
  圖可用鍵盤操作：← → 逐項、Enter 選取、Esc 取消。
- **ScatterChart**：滑過的點畫十字線並在兩軸標出數值（`showCrosshair`）；新增 tooltip 插槽、`enableTooltip`、`v-model:hidden-categories`、
  `point-hover` 事件；滑過或 Tab 到圖例只亮該分類。圖可用鍵盤操作：方向鍵移到那個方向最近的點、Home / End、Enter 點選、Esc 取消。
- **RadarChart**：新增 `target`（每一軸的目標畫成虛線多邊形，未達標的值標示）、`v-model:hidden-series`、`enableTooltip` 與 tooltip 插槽；
  滑過軸附近或軸名稱時比較所有系列在這一軸的值並發 `axis-hover` / `axis-click`，點系列上的點發 `point-click`；
  圖表可用鍵盤操作（← → 逐軸、↑ ↓ 切換系列、Enter 選取），目前的值會念出。
- **HistogramChart 互動強化**：滑過整欄顯示 tooltip（同時列出各組筆數與百分比）、其他欄淡化；
  圖表可用 Tab 進入後 ← → 逐組查看、Enter 選取，目前的組會念給螢幕閱讀器。新增 `bin-click`、`bin-hover` 事件與 `tooltip` 插槽；
  多組時圖例改成切換按鈕，可隱藏某一組（`v-model:hidden-series`，至少留一組）。原本長條上的原生 `<title>` 提示移除。
- **ChptInput**：`inputAttrs` 裡的 `aria-describedby` 會和內部的值（錯誤訊息、字數）合併，不再被蓋掉；
  可用來讓密碼欄位指向 ChptPasswordStrength。
- **快捷鍵比對（`parseHotkey` / `matchHotkey`，ChptCommandPalette 也受惠）**：支援別名（esc、up、space、del、plus、pgup…）與 `'mod++'`；
  要按 Shift 才打得出的符號（`?`）不必寫 shift；按鍵不是英文字母時（俄文等非拉丁鍵盤、Mac ⌥ 組合、Shift+數字）改以實體按鍵位置比對。
  原本比對得到的快捷鍵行為不變。
- **無障礙名稱改成以畫面上的文字開頭**（WCAG 2.5.3 Label in Name，axe `label-content-name-mismatch`）：語音操作的人照著畫面念才點得到。
  有用 `aria-label` 找元素的測試要跟著改。
  - ChptScheduler 事件：`標題，時段，日期，資源…`（原本日期在時段前面）。
  - ChptSwimlane 節點：負責人直接接在名稱後面，拿掉畫面上沒有的「負責：」前綴。
  - ChptRichTextEditor 標題按鈕：`H2 標題 2`（`title` 提示不變）。
  - ChptDarkModeToggle simple 模式：`☀️ Light 切換為深色模式`，並補上 `title`。
  - ChptOrgChart：展開鈕改為跟 treeitem 並列（外面多一層定位用的 div，`[data-node]` 不再帶 `left` / `top`）並對輔助科技隱藏，
    鍵盤本來就用 ← / → 展開收合；頭像縮寫改用 CSS 產生；展開鈕名稱改為「展開，底下 N 個」。
  - 圖表（charts）：
    - CapabilitySummaryChart 列：`名稱：值（Cpk，下限 ~ 上限），等級`；依群組排序時名稱帶群組。
    - AbcXyzChart 格子：`AX：10 項，37%（金額占比）。策略`。
    - MetricTreeChart 節點：`營收 1,229 萬元，目標 1,200 萬元，+2.4%（差異），…`。
    - OeeChart 比較列：`SMT-1 82.3%（OEE），稼動率…`。
    - SankeyChart 節點：顯示數量時以 `名稱 數量` 開頭。
  - 圖表把按鈕裡跟名稱無關的可見文字移到旁邊的 `aria-hidden` 圖層，滑鼠照樣可點：
    - BumpChart：點裡的名次與兩端標籤，新屬性 `[data-series-labels]`。
    - DumbbellChart：數值、變化欄與斜率圖兩側標籤，新屬性 `[data-row-values]`。
    - RidgelineChart：規格外比例，`[data-out]` 的值改為組名。
  - ChptScheduler 事件：標題與時段之間補空白，標題結尾是英數字時不會跟時間黏成一個詞。
  - 範例（examples）：
    - ChptEquipmentWall：可點的卡片改從卡片文字取名，工單、稼動率前面補 sr-only 說明；不可點時仍用 `aria-label` 摘要。
    - ChptDowntimeLogger：停機列改從文字取名，前面補 sr-only「編輯」；語系 `downtime.edit` 改為字串。
    - ChptFeederMap：站位名稱照卡片上的順序：站位、料號、說明、料盤、剩餘、片數，最後才是狀態。
    - SmedChart：作業條上的文字移出按鈕。
- **浮層開啟時的初始焦點**（ChptModal、ChptDrawer）：原本聚焦第一個可聚焦元素，通常是標題列的關閉鈕；表單對話框打開後還要再 Tab 一次。
  現在順序是：內容裡標了 `autofocus` / `data-autofocus` 的元素 → 內容與頁尾裡第一個可聚焦元素 → 標題列。
  `useOverlay` 新增 `moveFocus` 選項（開啟時移入焦點、關閉時歸還，預設跟 `trapFocus` 相同），讓非模態浮層也能移入焦點而不困住 Tab；
  內容或頁尾容器加上 `data-overlay-body` 即參與初始焦點判斷。關閉時若焦點已在浮層外（使用者點了別處），不再把焦點搶回觸發鈕。
- **元件 id 改用 `useId()`**：ChptRadio（沒給 `name` 時的群組名稱）、GanttChart、EnterpriseHeatmap、DualAxisComboChart、EnterprisePareto
  原本用 `Math.random()` 產生 id，SSR 時伺服器與用戶端算出不同的值，造成 hydration 不一致、clip-path / 漸層參照錯位。
  `useId()` 在同一個 app 內唯一；同一頁掛多個 Vue app 時，請設定 `app.config.idPrefix` 區分。
- **重複程式整併**（行為不變，除下列註明處）：
  - 圖表標籤截斷：10 份一樣的迴圈（BumpChart、DumbbellChart、RidgelineChart、HorizonChart、UpSetChart、SankeyChart、
    MultiVariChart、MarimekkoChart、GageRRChart、魚骨圖）改用 `shared/textClip` 的 `clipText`。
    GageRRChart 的零件名稱原本按字數截斷，中文名稱會超出，現在中文算兩格。
  - LineBalanceChart 的 `fitText` 改用 `truncateText`（從 horizontalBar 移到 chartText，舊路徑仍可匯入）；
    原本放得下「一個字 + …」時也回傳空字串。
  - log Γ：spc（c4）與 correlation（p 值）各一份、精度不同，統一為 Lanczos 版本（`charts/utils/gamma`）。
  - 下載檔案：ChptLogViewer、ChptExcelEditor、ChptExcelExporter 在 `click()` 後立刻釋放網址，部分瀏覽器會下載失敗；
    與 ChptLabelDesigner、ChptOrgChart 一起改用 `downloadBlob`（移到 `shared/download`，`chartExport` 仍匯出）。
  - QR Code 矩陣：ChptQRCode 與標籤設計器共用 `shared/qrMatrix`。
- **ChptTable**：表頭改為淡藍底（`headerBgGradient` 預設 `from-accent-subtle to-accent-subtle`）、標題用主要文字色，
  欄與欄之間加分隔線；群組標題用強調色（新 prop `groupHeaderTextColor`）。排序圖示從標題右緣的 ▲▼ 改成緊接在標題後面的上下箭頭，
  排序中的方向用強調色。要維持舊的灰底，傳 `header-bg-gradient="from-surface-secondary to-surface-tertiary"`、
  `header-text-color="text-content-secondary"`。
- **DualAxisComboChart 滾輪縮放改成像 Allegro**：在繪圖區滾動時，以游標那一點為中心 **X 與 Y 同時縮放**
  （雙 Y 軸用同一個倍率、游標底下的資料點留在原地）；原本只縮放 X。在 X 軸或左右 Y 軸的刻度上滾仍只縮放那一軸。
  新增**按住滑鼠中鍵拖曳平移** X 與 Y（送出 `axis-drag`）。要維持只縮放 X，設 `wheel-zoom-axes="x"`。
  **縮小與平移不再受資料範圍限制**：可以縮到比全覽還小、平移到資料範圍外（沒縮放時也能平移）；
  因此游標在圖上時滾輪一律由圖表處理、不再「全覽時交還頁面捲動」，往外縮也不會自動回到全覽（按「重設縮放」）。
  要恢復原本的限制設 `limit-zoom-to-data`；類別軸與對數軸一律限制。
  繪圖區的一次滾動現在會依序送出 X、左 Y、右 Y 各一個 `wheel-zoom` 事件（原本只有 X）。分面圖的 Y 只縮放游標所在的那一格。
- **重設縮放按鈕**：DualAxisComboChart、EnterpriseHeatmap 的「🔄 Reset」改為與其他圖表一致的「重設縮放」。（#25）
- **ParetoChart**：事件 `chartRendered` 改名為 `chart-rendered`；模板寫 `@chartRendered` 或 `@chart-rendered` 都接得到。（#24）
- **DualAxisComboChart / StatusScatterMap**：設定軸範圍後，滾輪縮放可以超出該範圍看到其餘資料；
  「重設縮放」回到設定的範圍。（#17、#18）

### 修正

- **元件放在深色底、白字的頁面上，字也看得到**，不用另外設定：以前 60 幾個元件（輸入框、下拉框、卡片、對話框、表格、圖表的提示框）有自己的底色，字色卻跟著網頁；
  文件站的網頁剛好是同一個顏色，看不出來，放到深色底、白字的頁面就是白底白字。整個專案都是深色的，還是要在 `<html>` 加 `class="dark"`，元件才會換成深色的樣子。
- **`ChptBadge` 的 `position`、`offset` 有作用了**：以前不管怎麼設都疊在內容的左上角。
  - 裡面沒有放內容時，徽章跟旁邊的文字排在一起，不會疊在後面的字上。`ChptTabs` 頁籤上的數字也是，以前會蓋住關閉鈕。
  - `is-dot` 同時給了 `count` 時，圓點看得到。
- **圖示的顏色對了**：
  - 搜尋框的放大鏡、下拉框的箭頭這類圖示是灰色的，選到的卡片、`color="accent"` 的 `ChptRate` 是主色；以前跟文字一樣黑。自己寫 `<ChptIcon color="current" class="text-accent">` 也有作用了。
  - `ChptToast` 的成功、注意、提示圖示，`ChptEmpty` 的圖示有顏色；以前是黑的。
- **`ChptTable` 靠左、靠右的欄，標題跟下面的內容對齊**：以前標題多縮進去 2px。
- **沒有安裝 `vue-router` 的專案也用得了導覽元件**：`package.json` 寫著選用，但以前用到分頁籤、麵包屑、選單的頁面，沒裝就打包不過。
  - `ChptTabNavigation` 沒有 router、由外面用 `active-path` 決定選哪一個時，點頁籤只送 `select`。以前瀏覽器會整頁換到那個網址。
  - `ChptBreadcrumb` 沒有 router 時是一般的連結。以前點了沒有反應。
- **`ChptExcelEditor` 貼上之後，沒有藏在合併格下面的數字**：以前兩格貼到一個合併的格子上，第二個在它底下，看不到，加總、匯出卻算進去。現在貼上的有幾格就看得到幾格；複製的裡面有合併的，貼過去也是合併的，以前只剩左上角那一格的內容。
- **`ChptExcelEditor` 手打的 `1,234`、`12.5%`、`NT$500`、`2026/2/1`、`8:30` 都算得出來**，不用另外設定：
  - 加總、平均、最大、比大小、條件（`COUNTIF`）、對齊都把它們當數字，跟 Excel 一樣。以前是文字：加總是 0，`=A1+1` 是 `#VALUE!`；`=IF(A2<TODAY(),"逾期","")` 交期過了也不會是逾期，`2026/10/1` 還比 `2026/2/1` 早。
  - 算出來的照打的寫法顯示：`2026/2/1` 加 7 是 `2026/2/8`，`17:45` 減 `8:30` 是 `9:15`，`1,200` 和 `800` 用 Σ 加起來是 `2,000`。接成文字的（`=A1&"元"`、`LEFT`）還是打的那些字。
  - 下面那一列的平均值、加總也是；Σ 不會把第一列的日期加進去。同一欄有日期也有數字時，`SUM`、`MAX`、`AVERAGE` 這些只算數字，這裡跟 Excel 不同：Excel 會把日期當成四萬多加進去。
  - `3/4`、`2/1`、`100元`、`(1)` 這種還是文字；`(1,234)` 是負數。
- **`ChptTable` 排序照看到的內容**，不用另外設定：
  - 日期、時間照先後：`2026/2/1` 在 `2026/10/1` 前面，`12:05` 在 `12:45` 前面。以前只看最前面的數字，同一年的都算一樣，點了不會動。
  - 金額照大小：`NT$800`、`NT$1,200`、`NT$15,000`。以前 `1,234` 當成 1，`NT$15,000` 排在 `NT$800` 前面。
  - 編號照裡面的數字：`L2` 在 `L10` 前面，`機台2` 在 `機台10` 前面，`V1.9` 在 `V1.10` 前面，同一天的單號照流水號。
  - 沒有資料的（空白、`—`、`N/A`）不管哪個方向都在最後。以前有的在最前面、有的在最後面；數字裡只要有一個 `N/A`，整欄就變成 `100`、`12`、`3`。
  - 是數字、日期還是文字，看全部的資料決定，不是只看前幾筆；要自己指定時一樣用 `sortType`。
  - 正在排序的那一欄藏起來了，還是照它排；`defaultSort` 也可以寫表格上沒有的欄位。以前一藏順序就跑掉。
- **`ChptActiveFilters` 放在 `ChptTable` 的插槽裡，用鍵盤取消最後一個條件，焦點回到 `returnFocus` 指定的地方**。以前跑到表格自己的搜尋框。
- **`ChptTable` 的合計列，十幾萬筆也算得出最小、最大**：以前超過十二萬筆左右，`summary: 'min'`、`'max'` 會讓整張表格畫不出來。
- **`ChptExcelEditor` 的編號、條碼不會變成別的**：
  - `00123` 拿去加總是 123，`=A1`、`=A1&"-1"`、`=LEFT(A1,3)` 還是 `00123`、`00123-1`、`001`，`=VLOOKUP("00123",…)` 找得到。以前這些都只剩 `123`，用 `"00123"` 找不到。
  - 超過 15 位的條碼照文字比，一個字都不差。以前最後幾位不一樣的兩個算同一個，`COUNTIF` 數成 2，帶到別格變成 `123456789012346000`。
  - `12E4` 這種批號帶到別格還是 `12E4`，以前變成 120000。
- **`ChptExcelEditor` 往下填滿，日期、條碼都對**：
  - 日期一天一天，跨月、跨年都對；選了兩格照它們的間隔，月底接月底。以前只把最後的數字加 1，`2026/2/28` 接著是 `2026/2/29`、`2026/2/30`，`2026-12-31` 接著是 `2026-12-32`。
  - 時間一小時一小時，以前 `8:59` 接著是 `8:60`。
  - 條碼一號一號，一位都不差。以前 13 位的填出來都是同一號，18 位的後面幾位變成 0。
  - 選了兩格以上，`1,000`、`2,000` 接著是 `3,000`，`5%`、`10%` 接著是 `15%`；以前是照抄。只選一格的金額是照抄，以前 `NT$500` 接著是 `NT$501`。
- **`ChptExcelEditor` 匯出的 `.xlsx` 跟畫面上一樣**：
  - 手打的 `1,234`、`12.5%`、`NT$500`、`2026/2/1` 在檔案裡是真的數字、日期，可以接著算、排序；以前是文字。`00123`、超過 15 位的條碼照原樣，以前變成 `123`、`123456789012345680`。
  - Excel 打開檔案會自己再算一次，結果不一樣的公式換一種寫法：`=A1&"～"&B1` 接的是日期時，寫成 `TEXT(A1,"yyyy/m/d")`，才不會變成 `46054～46055`。
  - 用到 `IFS`、`XLOOKUP`、`TEXTJOIN`、`CONCAT`、`MAXIFS`、`STDEV.S` 這些新函式的，以前檔案裡少寫了 `_xlfn.`，重新計算時是 `#NAME?`。寫錯的公式（`=1+`）存成文字，以前照樣寫成公式，檔案裡是壞的。
  - 沒調過的欄放得下裡面的字，日期不會變成 `####`；調過的列高跟畫面一樣，以前高了三分之一。`=TODAY()` 這種沒有另外設格式的也顯示成日期。
- **`ChptExcelEditor` 的公式算得跟 Excel 一樣**：
  - `=SUM(A1,B1)`、`=AVERAGE(A1,B1)` 一格一格指的，裡面有文字就略過，跟指一整塊一樣；以前是 `#VALUE!`。
  - 四捨五入照 Excel：`1.005` 顯示兩位是 `1.01`，`-2.5` 顯示整數是 `-3`；以前是 `1.00`、`-2`。
  - `TEXT()` 看得懂 `"NT$"#,##0`、`0" 件"`、`#,##0;(#,##0)`、`[Red]0` 這些格式。以前 `[Red]0` 寫成 `[Re5]0`，其他的當成沒有格式。
  - 資料裡的 `0.30000000000000004` 顯示成 `0.3`；`=TIMEVALUE("2026/9/1 6:30")*24` 是 `6.5`，以前是 `6.50000000005821`。
- **`ChptExcelEditor` 用手指點兩下不會蓋掉資料，標題點得到**：
  - 在格子右邊點兩下也是打字。以前靠右邊那一段（80px 寬的欄大約三成）算成點到填滿的把手，往下填滿，底下的資料整排被蓋掉。
  - 點列標題選起整列，按住打開選單。以前整條列標題都算調列高的把手：點了沒有反應，選單打不開，手指滑過去想捲動就改到列高；欄標題右邊那一段也是。
  - 選了一格之後，旁邊的格子整格都點得到。以前靠近把手的那一角點了沒有反應。
- **`ChptExcelEditor` 手打的日期、時間照先後排**：`2026/2/1` 在 `2026/10/1` 前面，`8:30` 在 `10:15` 前面。以前當成文字一個字一個字比，10 月排在 2 月前面。
- **`ChptExcelEditor` 的「複製」「貼上」按鈕，跟別的程式之間不會弄錯**：
  - http 的網站，按「複製」「剪下」也寫得進系統剪貼簿。以前只有 https 的寫得進去，貼到 Excel 是更早之前複製的東西（按 Ctrl + C 的沒有這個問題）。
  - 瀏覽器不讓網頁讀剪貼簿時（http 的網站、使用者不同意），從 Excel 複製過來再按「貼上」，會請使用者按 Ctrl + V。以前貼的是更早之前在這張表裡複製的。剛在這張表複製的，照樣貼得上。
- **工作表名稱打了 `2026/01`、超過 31 個字，不會匯出失敗**：Excel 不收的字換成空白，太長的剪短。`ChptExcelEditor` 改名、`default-sheet-name`，和 `ChptExcelExporter` 的都是。以前整個檔案匯出失敗。
- **`ChptContextMenu` 關掉之後，頁面不會跳走，焦點不會不見**：
  - 焦點還在上面的搜尋框，到下面用手指長按、選了一項，頁面留在原地。以前跳回最上面。
  - 捲動、改變視窗大小時關掉的，焦點回到打開前的地方。以前焦點不見了。
  - 手指長按打開之後放開，焦點留在選單裡，底下的東西不會又被點一下。按住時那一格剛好更新了，`target` 是現在那裡的元素；以前是已經拿掉的，找不到是哪一列。
  - 選單包著選單時，按 Shift + F10 只打開最裡面的，以前兩個一起打開。在選單上按右鍵，不會再跳出瀏覽器的選單。
- **`copyToClipboard()`、`useClipboard()` 在 http 的網站複製完，頁面不會跳走**：以前會捲回焦點在的地方，例如最上面的搜尋框。
- **`ChptExcelEditor` 關掉公式（`:enable-formula="false"`）時，不再出現「fx」、函式提示**：以前按得到、選得到，寫進去的卻只是一串字。
- **`ChptExcelEditor` 的公式用整欄、整列時，位址會跟著改**：`=SUM(A:A)`、`=SUM(一月!1:2)` 遇到插入刪除列欄、填滿、工作表改名，跟 `A1:A9` 一樣處理。以前不會動：左邊插入一欄後加到別欄去，工作表改名後變成 `#REF!`。
- **`ChptExcelEditor` 打公式時，參數提示不會蓋住前兩列**：改放在公式列上面。以前第 1、2 列被蓋住，看不到也點不到。
- **`ChptExcelEditor` 打公式打到一半，切到別的視窗查資料再回來，還在打**：以前一離開就寫進去了。
- **`ChptExcelEditor` 的公式列，中文還沒選好就點別的格子，不會寫錯格**：以前整句寫進點到的那一格、蓋掉原本的內容，要改的那格反而沒改。
- **在 `ChptExcelEditor` 的格子裡打字、按方向鍵，不會再觸發頁面的快捷鍵**：以前打 `?` 會同時打開頁面的說明，按 Ctrl + Z 連頁面的也一起復原（用 `useHotkey()`、`useHistory()` 的頁面）。F9、Ctrl + S、Esc 這些表格沒有用到的照舊。
  自己在外面一層聽 `keydown` 的，表格用掉的鍵收不到了；要收就改用 `@keydown.capture`。
- **`ChptExcelEditor` 唯讀時，改內容的鍵還給瀏覽器**：以前按 Ctrl + R 不會重新整理、按 Ctrl + D 不會加入書籤，什麼都沒發生。
- **`ChptExcelEditor` 放在對話框裡，只用鍵盤也走得到下面的按鈕**：第一下 Esc 是準備離開表格，接著按 Tab 就到下一個東西，再按一次 Esc 才關對話框。以前一按 Esc 整個對話框就關了。
- **`ChptExcelEditor` 換工作表再換回來，還在原本的地方**：選到哪裡、捲到哪裡都跟離開時一樣，以前一律回到 A1。換工作表時會發 `selection-change`，以前沒發，外面記的還是上一張的範圍。
- **`ChptExcelEditor` 的欄可以調得比內容窄**：後面切掉，看得到「…」。以前拖了沒有反應，內容多寬就多寬。
- **`ChptExcelEditor` 在選好的範圍裡按右鍵，範圍留著**，按在外面的才換過去。以前變成只選那一格，按著右鍵拖還會重新選一塊。
- **`ChptFixedTable` 固定的欄位不會重複、不會不見**：
  - 外面用 `v-model:fixed-columns` 拿掉一欄，那一欄回到原本的位置；多給一欄，那一欄移到最前面。以前拿掉的整欄不見，多給的變成兩欄。
  - 一開始就給了 `fixed-columns` 的照給的，以前被欄位的 `defaultFixed` 蓋掉。
  - 兩個表格共用同一份 `columns` 時，固定一個不會動到另一個，以前直接改了傳進來的欄位。
- **`ChptJsonViewer` 搜尋找到的一定看得到**：藏在「還有 N 項」裡時，自己列到那一項；`reveal()` 也一樣。以前寫著「1 / 1」，畫面上卻沒有。
- **`ChptJsonViewer` 比對時，被刪掉的物件、陣列寫得出有幾項**，以前一律寫 0。
- **`ChptExcelEditor` 的資料不會少、不會寫錯格**：
  - **資料比 `row-count`（預設 25）、`col-count`（預設 26）多**：全部都在，下面多留一列空的可以接著打。以前後面的看不到，改一格之後 `v-model` 送出來的也只剩 25 筆；貼上時超出去的被切掉；最後一列有資料時在上面插入一列，最後那一筆就不見了；選一整欄、排序、Ctrl + End 都只到第 25 列。
  - **公式列跟著選到的那一格**：以前換到別格，公式列還是上一格的內容，點進去再離開就把它寫進現在這一格。
  - **函式提示**用滑鼠挑的，不會先把打到一半的寫進去，按 Esc 回得去；按在清單的捲軸上，清單不會關掉。**「插入函式」**等打完才寫進去，以前一按就先寫進 `=SUM(`。
  - **編輯到一半去點頁面上別的輸入框**：打的收進那一格，焦點在點的那裡。以前焦點會被搶回表格。
  - **唯讀**（`:editable="false"`）時，公式列、插入函式、工作表的新增與刪除也不能用。
  - **工作表**：刪掉前面的一張，繼續看原本那張，以前跳到下一張；編輯到一半用程式呼叫 `addSheet()`，打的留在原本那張。
  - **合併儲存格**：複製出去只有左上角那一格有字，以前蓋住的每一格都重複一次；換進來的資料被合併範圍蓋住時拆開，以前看不到。
  - 把一格打成空白，格式留著；以前粗體、底色也一起不見。
  - 鍵不是欄名（`lot`、`qty`）的資料，開發時在主控台列出是哪幾個；以前只是不顯示。
- **`ChptExcelEditor` 的公式一格接一格超過 256 列（累計）不會算錯**：以前從第 257 列起，前面加的都當成 0。一格最多 32,767 個字，超過是 `#VALUE!`，跟 Excel 一樣；以前 `=REPT("8",123456789)` 會讓分頁當掉。匯出的 `.xlsx` 也一樣。
- **`ChptExcelEditor` 的凍結與欄寬照實際的大小**：
  - 內容把欄撐寬時，凍結兩欄以上，第二欄不會蓋住第一欄的字；拖欄寬從現在的寬度開始，以前內容把欄撐到 160px 時，要先拖過 80px 才會動。
  - 凍結的格子看得到選取的顏色，凍結的標題不會透出捲過去的字；凍結的列不會愈下面愈對不齊。
  - 手機上公式列右邊不會超出畫面。
- **資料定時更新時，正在做的事不會被打斷**，不用另外設定：以前很多元件記的是「第幾個」，每次更新也都當成換了一份資料。現在認的是哪一筆；抓回來的內容一樣時，什麼都不動。
  - **用方向鍵停在某一項**：前面多一筆、少一筆、順序變了，還是同一項；那一項不見了，按 Enter 什麼都不選，方向鍵、Tab 從它的位置接著走。
    - 以前停到別的項目上，按 Enter 就選錯：`ChptSelect`、`ChptAutocomplete`、`ChptCommandPalette`、`ChptCascader`、`ChptDropdown`、`ChptMasterDetail`、`ChptLogViewer`。`ChptTabs`、`ChptToolbar`、`ChptSegmented` 是接著按方向鍵時停在原地或跳過一個。
    - 以前那一項不見了，焦點就掉到頁面最上面，要重新走一次：`ChptTree`、`ChptTreeSelect`、`ChptCascader`、`ChptDropdown`、`ChptMenu`、`ChptFloatButton`、`ChptTabs`、`ChptToolbar`、`ChptSegmented`、`ChptMasterDetail`、`ChptJsonViewer`、`ChptOrgChart`、`ChptFishbone`、`ChptSwimlane`、`ChptSortableList`，
      與 `BulletChart`、`BumpChart`、`CapabilitySummaryChart`、`CorrelationMatrix`、`DumbbellChart`、`GanttChart`、`HorizontalBarChart`、`LineBalanceChart`、`NetworkGraph`、`PieChart`、`RidgelineChart`、`SankeyChart`、`SunburstChart`、`TreemapChart`、`UpSetChart`、`YieldFunnel`；`EnterprisePareto`、`EnterpriseHeatmap` 還在播離場動畫時方向鍵沒有反應。
  - **`ChptTable` 就地編輯到一半**：跟著原本那一筆走，重新排序、換頁、虛擬捲動都一樣，打到一半的字留著；那一筆不見了就不送出，回來了接著打；沒動過就離開的也不送，不會蓋掉別人剛改的。
    以前輸入框會自己關掉、把打到一半的數字送出去；資料沒有編號（`row-key`，預設 `id`）的，輸入框跑到別筆上，按 Enter 改到的是別筆。
  - **資料沒有編號的清單**：前面多一筆時，每一列還是原本那一列，焦點、打到一半的字、開著的提示不會跑到別筆上。`ChptTable`、`ChptFixedTable`、`ChptList`、`ChptFormList`、`ChptFileList`、`ChptTagList`、`ChptAvatarGroup`、`ChptDescriptions`、`ChptTimeline`、`ChptTimeScrubber`、`ChptToolbar`。
    `ChptFormList` 每打一個字就換一個新物件（`{ ...item, qty }`）時，也不會每打一個字焦點就不見。
  - **收起來的、選好的、填到一半的**：
    - 收起來的不會又全部打開，搜尋停在第幾個也不會回到第一個：`ChptOrgChart`、`ChptJsonViewer`、`ChptDiffViewer`。
    - `ChptMasterDetail` 在窄畫面回到清單後，不會自己又跳進明細。
    - `ChptFirstArticle` 勾到一半的、`ChptSafetyObservation` 數到一半的人數、`ChptRespiratorFit` 選好的尺寸、`ChptKitCheck` 剛掃到的結果不會清掉；`ChptPasswordStrength`、`ChptQualificationGate` 結果沒變時不會再送一次 `change`。
    - `GerberViewer`、`PcbLayout` 關掉的圖層不會每次更新又打開。
  - **拖到一半**：放下時照現在的資料，這段時間別人新增、改過的都還在；拿著的那一個被刪掉、鎖住了就取消，並唸出來。以前送出去的是拿起來那一刻的整份資料，別人改的就被蓋掉，拿著的不見了有時還會出錯。
    `ChptKanban`、`ChptSortableList`、`ChptDashboardGrid`、`ChptScheduler`、`ChptPivotTable`、`ChptQueryBuilder`。`ChptKanban` 開了 `enforce-limit` 時，要放的那一欄剛被別人放滿也放不進去。
  - **掃到之後，等著填數量、按確認的那一筆**：用的是現在的單價、上次讀數、額度，不是掃到那一刻的；已經不在資料裡的留著最後看到的，填到一半的不會不見。
    `ChptMeterReading`、`ChptScrapLog`、`ChptForkliftCheck`、`ChptPatrolRoute`、`ChptChemStorage`、`ChptGasBumpTest`、`ChptWasteLog`、`ChptPartReplace`、`ChptGowningCheck`、`ChptPpeIssue`、`ChptConsumableIssue`、`ChptProgramCheck`、`ChptReelSplice`、`ChptToolCheckout`。
    `ChptAsnReceive` 以前等數量時收貨單更新過，按確認會出錯；`ChptToolCheckout` 問要不要歸還時，別站已經還了就回到上一頁。
  - **往下捲在看的位置**：上面多了、少了幾筆，看到的還是同樣那幾筆：`ChptVirtualList`、`ChptLogViewer`、虛擬捲動的 `ChptSelect` 與 `ChptTable`。以前會往下跑，`ChptSelect` 還會跳回最上面。捲在最上面時照常看到新的。
  - **正在看的圖片**：`ChptImage`、`ChptImageViewer` 前面多了幾張時還是同一張，放大與旋轉也留著；以前換成別張。這一張被拿掉了就看遞補上來的。
- **`ChptContextMenu` 開著時資料更新、旁邊的清單自己捲動，不會關掉**：以前頁面上任何地方一捲就關。現在點到的東西自己被捲走了才關。
- **`ChptCountdown` 寫成 `:value="new Date(…)"` 也數得完**：以前外面每次重畫就重新計時，`change`、`finish` 送不出來。
- **`ChptMentionInput` 的候選清單**：
  - 打開著的時候名單才載入、多了一個人，清單跟著換；以前要關掉重打才看得到。
  - 還在搜尋、清單還沒出來時，按方向鍵不會動到看不見的那一份舊清單。
  - 還在搜尋時換成不用搜尋的觸發字元，不會一直停在「搜尋中」。
  - 內容很多行時用注音、拼音選字，輸入框不會縮回原本那幾行。
- **`ChptScheduler` 用 ← 把事件移到前一天，焦點還在事件上**：以前焦點掉到頁面最上面，要重新走回來才能再按。
- **`PieChart`、`HorizontalBarChart` 按 Esc 收起提示框後，方向鍵從有焦點的那一項接著走**，Enter 也按得到它：以前回到第一個，Enter 沒有反應。
- **`ChptTabs` 徽章的數字更新時，自己捲過去看的頁籤列不會被拉回來**；`ChptToolbar` 前面多一顆按鈕時，最後一顆不會先被收進「更多」。
- **`ChptList` 按「載入更多」時剛好又有新的插在最前面，焦點停在剛載入的第一筆**：以前停在最前面那一筆。
- **`ChptCommandPalette` 一開始就是開著的，也看得到「最近使用」**：以前要關掉再開。
- **`ChptKanban` 欄位的代號一邊是數字、一邊是文字（`1` 與 `'1'`）時，順序也算得對**。
- **範例元件**（在 `src/examples`，已經複製到專案的要自己更新）資料更新時：
  - 停著的那一項不見了，方向鍵從它的位置接著走：`ChptAlarmCenter`、`ChptBomTree`、`ChptEquipmentWall`、`ChptFloorPlan`、`ChptLotTrace`、`ChptShiftRoster`、`ChptSkillMatrix`、`CapacityLoadChart`。
  - `ChptBomTree` 收起來的不會又打開；`ChptDowntimeLogger` 填到一半的原因與備註、`ChptRecipeEditor` 改到一半的值還在。
  - `ChptShiftRoster` 交換、拖曳填入時名單重新排序，換到的還是原本那個人；`ChptDefectAnnotator` 拖曳標記時，別人加的標記、改的備註留著。
  - `ChptMrpGrid` 填到一半計畫往後捲了一期，填的還是同一期；`ChptControlPlan` 改了工序名稱接著填下一格，打到一半的字不會不見。
  - `CapacityLoadChart` 時間往前推時，提示框還是原本那一期的數字。
- **`ChptSplitter` 的 `resize-end` 送出調整後的大小**：綁了 `v-model` 時，用鍵盤調整或收合，以前送的是調整前的，存下來的大小會差一步。
- **圖表的兩個比較選單可以只清掉一邊**（`StackedBarChart`、`DotPlotChart`、`CyclePlotChart` 綁了 `v-model:compare` 時）：以前清掉一邊，另一邊也跟著不見。
- **`SlopeChart` 選取的項目換了資料已經不在、或被圖例收起來時，其他的不會是淡的**：以前整張圖都變淡（已經不在資料裡的，下面還寫著「已選 1 項」）。
- **`DendrogramChart` 移動切線時，螢幕報讀念的是新的群數**：綁了 `v-model:cut-height` 時，以前念的是移動前的。
- **`ChptMaskedInput` 換了格式（切換國碼、料號種類），已經打的字照新的格式排好**：以前要再打一個字才會換。
- **`ChptSearchInput` 按 Enter，送出的是框裡看到的字**：外面晚一點才收下時，以前送的是前一次的。
- **`ChptTimeScrubber` 沒綁 `v-model:range` 時，拖出來的範圍看得到**：以前只有兩端的把手會動，沒有範圍的顏色與起訖時間。
- **`ChptRefreshControl`、`usePolling()` 的更新函式一呼叫就丟出錯誤時，照樣顯示、寫出錯誤**：以前整個元件畫不出來。
- **`ChptImageCropper` 綁了 `v-model:aspect` 時，換比例只送一次事件**：以前 `update:modelValue`、`change` 各送兩次。
- **`ChptCartonPack` 沒寫 `v-model` 時，「共幾箱」會跟著加**：以前一直是 0。
- **看板、圖表全螢幕時，對話框、訊息、提示看得到了**，不用另外設定：瀏覽器只畫全螢幕的那個元素，外面的整個停用。以前這時候打開對話框，畫面上什麼都沒有、也按不到，頁面卻在等它回答，看起來像當掉。現在放進全螢幕的元素裡，離開時搬回來。
  - `ChptModal`（視窗模式與 `ChptModalDock`）、`ChptDrawer`、`ChptConfirmHost`、`ChptAuthorize`、`ChptCommandPalette`、`ChptContextMenu`、`ChptImageViewer`、`ChptTour`、`ChptIdleTimeout`、`ChptToast`、`ChptNotificationHost`、`ChptTooltip`、`ChptDataTooltip`、
    `ChptChartFrame` 的放大檢視、`ChptAppShell` 的側邊選單、`ChptDropOverlay`、`ChptSortableList` 拖曳中的項目。
  - 打開之後才進出全螢幕的也跟著搬：打到一半的字、捲到哪裡、焦點都留著。
  - 對話框裡的圖表全螢幕時，那個對話框不動，從圖表打開的才放進圖表裡。
  - `announce()` 念得到了：以前全螢幕時，螢幕報讀讀不到外面的報讀區。
- **深色模式下，`ChptToast` 的訊息不會有一圈亮白的框**：框線改成跟卡片一樣的顏色，左邊那條顏色不變。
- **浮出的清單、選單、泡泡不會被切掉**，不用另外設定：以前放在表格的最後一列、對話框、抽屜、有圓角（`overflow-hidden`）的卡片裡，會被外面的框切掉，只看得到第一項，或完全看不到；表格還會多出一條捲軸。現在整塊都看得到，捲動時跟著按鈕走。
  - 欄位：`ChptSelect`、`ChptAutocomplete`、`ChptCascader`、`ChptTreeSelect`、`ChptTimePicker`、`ChptColorPicker`、`ChptSearchInput`、`ChptFilter`、`ChptMentionInput`、`ChptExcelEditor` 的函式清單。
  - 按鈕：`ChptDropdown`（`ChptSplitButton`、`ChptToolbar` 的「更多」、`ChptChartFrame` 的選單）、`ChptMenu` 的子選單、`ChptPopconfirm`、
    `ChptPopover`（`ChptNotificationBell`、`ChptJobCenter`、`ChptSyncQueue`、`ChptSavedViews`、`ChptColumnSettings`、`ChptExportMenu`、`ChptAvatarGroup`、`ChptTagList`、`ChptTable` 的欄位設定）。
  - 按鈕在畫面最下面時，換到上面打開。以前只有 `ChptSelect` 與用 `ChptPopover` 的會，其他的有一大截在畫面外。上下都放不下時縮矮，標題與按鈕留著，只有清單在捲。
  - 打開之後才載入的清單、轉手機方向時，會重新量一次。沒有「最上層」的舊瀏覽器（Chrome 114、Safari 17、Firefox 125 以前）也不會被切掉。
- **`ChptTable` 格子裡的選單、泡泡跟在別的地方一樣**：以前選單的項目橫著排成一列，泡泡裡的文字跟著格子置中。
- **`ChptCascader`、`ChptTreeSelect`、`ChptTimePicker` 的選單緊貼著欄位**：有錯誤訊息、說明文字時，以前開在那行字的下面。
- **用 ↑ ↓ 選的時候，看不到的那一項會捲出來**：`ChptMentionInput` 的候選清單、`ChptSearchInput` 的最近搜尋、`ChptExcelEditor` 的函式清單。以前選到清單外面，不知道選了哪一個。
- **`ChptMentionInput` 的候選清單不會蓋住正在打的字**：下面放不下時，開在那一行的上面。
- **`ChptFilter` 沒有作用的設定補齊**：
  - `type="dropdown"`：`label`、`disabled` 以前沒有作用，寫了也看不到、停不掉。只選一項時顯示選項的名稱，以前顯示的是值（`2` 而不是「夜班」）。按 Esc 收得起來，外面的對話框不會跟著關。
  - `type="select"`：選項的值是數字時，送出來的還是數字，以前變成字串。有框線了，跟旁邊的欄位一樣。
  - `type="tag"`：`disabled` 有作用了；搜尋框預設寫「搜尋」，以前寫「全部」。
- **深色模式下，這些輸入框的底色跟別的欄位一樣了**：`ChptFilter`、`ChptPagination`、`ChptFixedTable` 的搜尋與篩選、`ChptExcelEditor` 的公式列、`ChptExcelExporter` 的檔名。以前是瀏覽器預設的灰底；`ChptFixedTable` 的框線是亮白色的。
- **焦點停在元件上時，瀏覽器的快捷鍵照常能用**：以前只看按了哪個鍵，沒有看是不是按著 Ctrl、⌘、Alt。
  - 會改到資料的：`ChptScheduler`、`ChptRate`、`ChptSegmented` 按上一頁（Alt + ←）會搬動事件、改掉分數與選項；`ChptTrayMap` 切換分頁（Ctrl + 1～9）會標記穴位；
    `ChptInputNumber` 按 Ctrl + Home／End 或 Shift + Home／End 會變成下限、上限，現在是捲動與選取文字；`ReliabilityGrowthChart` 按 Ctrl + C 會加上或取消改善點，`MarimekkoChart` 會選取一欄。
  - 按了沒有反應的：八十幾張圖裡有七十幾張，上一頁、列印、放大網頁、回到頁首這些至少有一個；`ChptImageViewer`、`ChptImageCompare`、`ChptImageCropper` 的放大網頁。
  - 範例元件（在 `src/examples`，已經複製到專案的要自己更新）：`ChptAlarmCenter` 按全選、存檔（Ctrl + A、Ctrl + S）會確認、擱置警報；`ChptHeijunkaBox`、`ChptChecklist` 按上一頁會搬動卡片、改掉答案；`ChptFloorPlan` 的放大網頁。
- **各格自己縮放的分面圖，放大之後回得去**：`FacetedChart` 的 `:sync-brush="false"`、`GridFacetChart` 的 `sync-mode="none"`（`brush-mode="x"` 時還有 `"row"`），以前框選放大之後沒有「重設縮放」可以按，只能重新整理頁面。現在每一格各有自己的按鈕。
- **窄畫面上「重設縮放」不會蓋住標題與圖例**：`GanttChart`、`StatusScatterMap` 的圖例以前被蓋住、點不到，`DualAxisComboChart` 的標題被遮住一截。放不下時，按鈕改放在圖裡。
- **`TimeSeriesChart` 放大後，← → 不會停在圖外面**：以前左右兩邊各會多停一點，十字線畫到座標軸外。
- **用鍵盤離得開 `ChptPinInput`、`ChptExcelEditor`**：
  - `ChptPinInput`：以前還沒填完時按 Tab，一直被送回第一個空格，走不到後面的欄位。現在整組只停一次，再按就到下一個欄位。
  - `ChptExcelEditor`：以前 Tab 一直在格子之間移動，出不去。現在按 Esc 再按 Tab 就離開，走進表格就按 Tab 時會提示怎麼離開；一打開也不會把頁面上別的欄位的焦點搶走。
- **`ChptExcelEditor` 的公式列、數值格式，用滑鼠點得到了**：以前點公式列沒有反應，數值格式的選單打不開。
- **用鍵盤時，看得到焦點停在哪裡**：
  - 焦點框被內容、固定的表頭蓋住：`ChptTable`、`ChptFixedTable`、`ChptVirtualList`、`ChptExcelEditor`、`ChptTextDiff`、`ChptImage`、`ChptChartFrame`、`FacetedChart`、`GanttChart`、`GerberViewer`、`PcbLayout`。
  - 藍底的選中按鈕上畫藍色的框，看不出來：`ChptCalendar`、`ChptScheduler`、`ChptCronInput`、`ChptQueryBuilder`、`ChptCommentThread`、`ChptImageCropper`、`ProbabilityPlot`。
  - 少一邊、被切掉：`ChptPagination`、`ChptFilter`、`ChptMarquee`、`PieChart` 的圖例。深色照片上的箭頭看不出來：`ChptCarousel`、`ChptImageViewer`。
  - 沒有畫：`ChptTimeScrubber` 的播放位置、`SunburstChart` 中間的「回上層」、`ChptSelect` 多選、可搜尋的那一種；`ChptSplitter` 只有一條細線變色、`ChptJsonViewer` 只有底色變一點點，現在都看得清楚。
  - 離開之後還留著，畫面上同時有兩個焦點框：`ChptFishbone`、`ChptOrgChart`。`ParallelCoordinatesChart` 用滑鼠拖過軸名稱之後，框也不會留在上面。
- **`ChptList` 用鍵盤按「載入更多」**：載完焦點停在第一筆新的上面。以前跟著按鈕到最底下，新的都沒看到就略過了。
- **`ChptModalDock` 的「還原」「關閉」念得出是哪一個視窗**；`ChptTabs` 沒有內容的面板，按 Tab 不會多停一次。
- **`ChptTable`、`ChptExcelEditor` 就地編輯時，欄寬、列高不會跳**：以前點進去編輯，`ChptTable` 那一欄會變寬、整列變高，旁邊的內容跟著跑。
- **`ChptModal` 視窗模式**：打開時標題列的上緣不會被切掉 2px；最大化時用畫面的四邊撐滿，手機的網址列露出來時最下面那一截也看得到，頁面有捲軸時不會蓋住視窗自己的捲軸。
- **範例元件**（在 `src/examples`，已經複製到專案的要自己更新）：`ChptMeasurementSheet`、`ChptChecklist` 規格下限是負的項目，手機打得出負號；`ChptMeasurementSheet` 收中文鍵盤打的全形數字。
- **點開關、選檔案時，整頁不再捲成一片空白**：內容區自己捲的版面（側欄固定的後台）裡，點 `ChptSwitch`、`ChptUpload`、`ChptExcelUploader`、`ChptImportWizard`、`ChptDualVerify` 的勾選框，
  瀏覽器會把整頁捲到不存在的位置。元件裡只給螢幕閱讀器的文字，也不會再讓這種頁面底下多出一大段空白。
- **`ChptTable` 多層表頭的欄寬有作用了**：開著 `resizable` 時，群組底下的子欄會被壓到剩幾 px，數字被切掉，拖曳調整也沒有反應。沒設 `width` 的子欄現在是 140px，跟單層表頭一樣。
- **`ChptFixedTable` 的資料、欄位可以晚一點才到**：篩選的選項原本只記一開始的資料，非同步載入的表格，選單一直是空的；`columns` 換掉時表格也不會變。使用者固定的欄位留著。
- **`ChptToolbar` 只有圖示的按鈕、`ChptEditableText` 的儲存與取消是正方形**：寬度的 class 沒有定義，工具列的圖示鈕只有 18px 寬。
- **`ChptFilter` 的選項很多時可以捲**：高度上限的 class 沒有定義，以前會一直往下長。
- **`DualAxisComboChart`、`FacetedChart`、`GridFacetChart`**：下方留白放不下、整列都在圖外的圖例不畫。以前看不到，用鍵盤按 Tab 卻會停在上面。
- **拖到一半被中斷（來電、跳出通知、瀏覽器改成捲動）會放回原位**：
  - `ChptSplitter`、`ChptTable` 的欄寬、`ChptImageViewer`：以前手指離開之後還停在拖曳中，下次碰到畫面又繼續跟著跑。
  - `ChptImageCompare` 的分隔線、`ChptImageCropper` 的框、`ChptTimeScrubber` 的時間與範圍、`ChptOrgChart`、`ChptSortableList`：以前停在中斷的地方，當成已經放開。
- **`GerberViewer`、`PcbLayout` 的圖會被切掉右邊一塊**：左邊有圖層面板時沒扣掉它的寬度，圖有 160px 畫到外面去。
- **`GerberViewer`、`PcbLayout` 放大之後，容器變寬窄、重新載入，會留在原本看的地方**：以前回到整張，再滾一下滾輪又突然跳到更大。
- **`GerberViewer` 沒有接在一起的走線之間不會多出一條斜線**，繞一整圈的圓弧也畫得出來。
- **`ChptModal` 視窗模式**：比畫面大的視窗縮小後放在正中間，以前貼在左上角；拉超過 `maxWidth`、`maxHeight` 時，視窗的位置不會跟著跑。
- **`ChptImageViewer`**：縮圖多到放不下時，最前面幾張捲得到了，換張時現在這張的縮圖也會捲到看得到的地方；從圖的旁邊開始拖、拖到圖外面才放開，不會把檢視器關掉。
- **`ChptExcelEditor`**：
  - 用鍵盤移動時，選到的格子不會被欄標題、列標題、凍結的列與欄蓋住。
  - 拖曳選取經過標題、拖到表格外面時，選到最靠近的那一格，以前停住不動。
  - 只按一下欄寬、列高的把手（沒有拉）不會多出一步復原。
- **`ChptSortableList` 整列都能拖時，列裡的輸入框可以用滑鼠選字**，在按鈕、輸入框上按著移動不會把整列拿起來。
- **範例元件**（在 `src/examples`，已經複製到專案的要自己更新）：
  - `ChptDefectAnnotator`：手指滑過照片是捲動頁面，以前會多一個標記。
  - `ChptShiftRoster`：手指滑過去不會改到班別；用手指也能填一整段、交換，以前只能點一格。
  - `ChptLabelDesigner`：手指滑過標籤是捲動頁面；手機上畫布不會超出卡片；放大之後左邊捲得到。
  - `ChptFloorPlan`：手指上下滑是捲動頁面，移動或縮放過之後才是移動圖。
  - `ChptWorkInstruction`：用滑鼠選一段文字不會翻頁。

- **放在元件裡的輸入框打不出空白、方向鍵沒有作用，按鈕按 Enter 沒有反應**：`ChptTree`（`label`、`extra`）、`ChptMasterDetail`（`item`）、`ChptOrgChart`（`node`）、`ChptCalendar`（`date-cell`）、`ChptCarousel`、`ChptTour`（`content`）、
  整列可拖的 `ChptSortableList`、範例 `ChptEquipmentWall`（`extra`），以及用 `useSelection` 的 `handleKey` 做的清單（在列裡的輸入框按 Ctrl + A 會變成全選清單）。
- **`ChptExcelEditor`** 在公式列按 Tab 沒有反應，焦點也出不去；現在跟 Excel 一樣，收下內容並移到右邊那一格（Shift + Tab 往左）。
- **搜尋框取消選字時整個被清空**：瀏覽器在 `type="search"` 按 Esc 會清掉全部，選字時按的也算。
- **對話框的最後一個欄位**用 Tab 選候選字，焦點跳回第一個欄位。
- **範例 `ChptLabelDesigner`、`ChptDefectAnnotator`** 屬性、備註打到一半就點畫面上別的地方，打的字不見。
- **對話框裡按 Tab 會走到外面的頁面**：`ChptModal`、`ChptDrawer` 這些視窗裡，最後一個是 `ChptTabs`、`ChptSegmented`（一排裡只有一個走得到）時，原本把後面走不到的當成最後一個。
- **`ChptSortableList`** 固定不能拖的那一列，把手看起來跟可以拖的一樣；現在變淡，游標是禁止。
- **資料很多時圖表整張不見**（十二萬筆以上，`Maximum call stack size exceeded`）：`BeeswarmChart`、`BlandAltmanChart`、`CapabilityHistogram`、`ContourPlot`、`ControlChart`、`EwmaCusumChart`、`HistogramChart`、`ScatterMatrixChart`、`SparklineChart`。
- **直接改某一筆裡面的值，圖沒有跟著變**（`rows.value[3].count = 5`）：`ControlChart`、`CapabilityHistogram`、`NetworkGraph`。
- **`CapabilitySummaryChart`** 資料更新後，新出現的等級（例如「不足 2 項」）沒有顯示，已經沒有的留著「0 項」。
- **`ScatterChart`** 點很多、畫在 Canvas 時：滑過圖例，其他分類沒有變淡；最後一個分類整片蓋住前面的。
- **`ParallelCoordinatesChart`** 的 `colorRange` 只給一個顏色時整張圖出錯，現在改用預設的顏色。
- **`ChptChartFrame`** 匯出捲到一半的圖時，圖片左邊多一條灰色的陰影（畫面上用來表示左邊還有）。
- **`EcdfChart`、`EventDropChart`** 伺服器端渲染（SSR）時，伺服器與瀏覽器產生的 id 不同。
- **匯出的圖片失敗或不對**：
  - `CirclePackChart`、`IcicleChart` 匯出 PNG 失敗，SVG 檔打不開。
  - `DivergingBarChart` 的每一列疊在一起；`HexbinChart` 的色階圖例是全黑的；`CorrelationMatrix` 直排的欄名、`FacetedChart` 的 Y 軸標題變成橫的，只剩半個字。
  - `CorrelationMatrix`、`MarimekkoChart`、`ParallelCoordinatesChart`、`TreemapChart`、`WaferMap` 的色階圖例整條不見。
  - 只有下面一條的框線不見，只有上面一條的變成四邊都有。
- **`ChptChartFrame`** 用鍵盤匯出或複製後焦點不見，下一次按 Tab 從整頁最上面開始。
- **資料更新時（`setInterval`、WebSocket）圖表出錯或寫錯**：
  - 出錯、畫面停在舊的樣子：游標停在最後幾筆時資料變短（`EwmaCusumChart`、`UpSetChart`），或滑過的零件不在了（`GageRRChart`）。
  - 開著的提示框還是舊的數字：`BoxPlotChart`、`CapabilityHistogram`、`ControlChart`、`FacetedChart`、`GridFacetChart`、`GageRRChart`、`HorizontalBarChart`、`PieChart`、`SankeyChart`（連線）、`SparklineChart`、`WaterfallChart`。
  - 滑鼠停著時，提示框說的是已經移到別處的那一項，動一下滑鼠才會更正：`ParetoChart`、`EnterprisePareto`、`StateTimeline`、`BlandAltmanChart`、`CumulativeFlowChart`、`EwmaCusumChart`、`FanChart`、`StackedAreaChart`。`FacetedChart` 的分面換了順序後，原本那一格的提示框一直開著。
  - 順序變了，選取變成別的項目或被清掉：`BeeswarmChart`、`BlandAltmanChart`、`BulletChart`、`ControlChart`、`CorrelationMatrix`、`DendrogramChart`、`MetricTreeChart`、`PolarAreaChart`、`RadialHeatmapChart`、`TornadoChart` 等；
    `OeeChart` 換了機台順序後，模擬變成套在別台上。
  - 滑過或選取的項目不在了，其他的一直是淡的（二十多張，例如 `PieChart`、`SankeyChart`、`StackedBarChart`、`ScatterChart`）；`ParetoChart`、`TreemapChart`、`UpSetChart` 等 10 張按 Esc 時像是還有選取，要多按一次才會關掉外面的對話框。
- **資料內容沒變、只是重抓一次，圖就回到原樣**：`MetricTreeChart` 的展開收合、`DendrogramChart` 拖過的群數、`RadialHeatmapChart` 的選取、`StatusScatterMap` 的縮放、`GanttChart` 跳到的逾期與衝突標記、
  `PieChart` 與 `HorizontalBarChart` 展開的「其他」、`ScatterChart` 框選的點都不見；`NetworkGraph` 整張重排；`ChordDiagram`、`SankeyChart`、`EventDropChart` 的提示框收掉。
- **縮放後換了一段完全不同的時間**：`GanttChart`、`FacetedChart` 是一張空的圖；`TimeSeriesChart` 沒有送出 `zoom-change`（`null`）、`StatusScatterMap` 沒有送出 `zoom-reset`。
- **`HexbinChart`**：軸的範圍或格子大小變了，選取的格子指到別的點。現在是原本那些點最多的那一格；點都不在圖上時取消。
- **`PieChart`** 下鑽時 `drill-change` 的 `slice.share` 固定是 1，現在是那一塊在上一層的佔比。
- **`DualAxisComboChart`**：放大到只剩一根長條時，長條只有一半寬；放大後新出現的 X 刻度蓋在可以拖曳的那一層上面，從那裡拖不動。
- **`GridFacetChart`** 放大一格再回到整張時，原本的縮放不見了。
- **`CalendarHeatmap`** 的「今天」停在開啟頁面的那一天，看板開過夜也不會變。
- **`RadarChart`** 指到軸上的點時沒有送出 `axis-hover`；**`WaferMap`** 用鍵盤打開的提示框，焦點移開後還留著。
- **報讀器唸的滑桿範圍**：資料變短後 `CumulativeFlowChart`、`MultiVariChart` 的目前值超過最大值；`ReliabilityQuadrantChart` 的目標線、`CapabilityHistogram` 的規格線沒有最小與最大值，被當成 0～100。
- **名稱很長時被切掉、疊在一起，或看不到全名**：
  - 超出圖的邊緣：`PolarAreaChart`、`RadarChart`、`RadialHeatmapChart`、`NetworkGraph`，以及 `CandlestickChart`、`ControlChart`、`FanChart`、`StackedAreaChart`、`StackedBarChart` 的 X 軸頭尾；
    `MultiVariChart` 上方的變異來源凸出卡片。
  - 疊在一起：`ControlChart`、`ParallelCoordinatesChart`、`PolarAreaChart`、`NetworkGraph`。
  - 大寫英文的代號少算了寬度，字尾被切掉：`BeeswarmChart`、`BumpChart`、`DumbbellChart`、`EventDropChart`、`HorizonChart`、`IcicleChart`、`RidgelineChart`、`TornadoChart`、`EnterpriseHeatmap`、`EnterprisePareto` 等。
  - 截短了，滑過去卻看不到全名：`BeeswarmChart`、`BumpChart`、`CyclePlotChart`、`EventDropChart`、`GageRRChart`、`HorizonChart`、`LineBalanceChart`、`MarimekkoChart`、`MetricTreeChart`、`OeeChart`、`PunchCardChart`、`RadialBarChart`、`WaffleChart`。
- **圖表的數字**：
  - 很長的刻度被圖的邊緣切掉（百萬以上、或小數位很多時）。`ControlChart` 右邊的界限數值也是，例如 UCL 162,473.2392 只看得到前面。
  - `UpSetChart` 的刻度寫成 1、1、1、0、0、0；`HistogramChart` 的筆數軸寫成 0、500m、1。
  - `MarimekkoChart` 把 1.5 寫成 2、0.25 寫成 0；`OeeChart` 沒有損失時寫成 −0。
  - `ReliabilityGrowthChart` 很小的 λ 寫成 6.52e-9，現在是 6.52×10⁻⁹。
  - `ScatterMatrixChart` 格子很窄時，下面的範圍疊在一起。
  - 很小的數寫成 0：`ChptKpiCard` 的目標與比較、`ChptChartFrame` 的資料表、`GridFacetChart` 與 `FacetedChart` 的每格摘要（0.00012 只剩 0 或 0.0000）。
  - `EcdfChart` 吸附到資料點時，用的是四捨五入到 6 位的值；比原本的小時，算出來的比例就少了那一點。`value-hover`、`v-model:probe` 現在給的是資料裡的值。
  - `MetricTreeChart` 模擬百萬以上的指標時，輸入框與「±5%」的結果少了個位數（9,123,456 變成 9,123,460）。
- **左右捲動的圖表**：
  - `EwmaCusumChart` 在手機上用手指捲不動，只看得到最前面幾點。
  - 沒開 `autoResize` 的圖放在左右捲的容器或 `ChptChartFrame` 裡，其中 18 張（`ScatterChart`、`TimeSeriesChart`、`BeeswarmChart`、`GanttChart` 等可以拖曳的圖）
    手指左右滑捲不動，或變成框選。現在圖比容器寬時，左右滑就是捲動；放得下時照樣框選。
  - `GridFacetChart` 在窄的卡片裡凸出去（最小寬度 600px 或每格 160px）。現在不會比容器寬，格子在自己的框裡左右捲，標題列留在原處。
  - 會顯示捲軸的系統（Windows）上，`EwmaCusumChart`、`MultiVariChart`、`UpSetChart` 多出一條上下的捲軸，`BumpChart` 的最下面被捲軸蓋住。
  - `BumpChart` 的鍵盤外框畫在第一期的位置，晚幾期才開始的線在那裡沒有點。
  - 用 Tab 移到圖上時，外框只剩四個角落看得到。
- **沒開 `autoResize` 的圖**：
  - `ScatterChart`、`ParallelCoordinatesChart` 的高度只剩標題那一行，圖蓋到下面的內容；在 `ChptChartFrame` 裡只看得到一小條。
  - `OeeChart` 放在比 `width` 窄的卡片裡時，四個指標的數字疊在一起。
- **圖表的提示框收不起來，或跳到別的地方**：
  - 滑鼠從標記移到圖上的空白處，上一筆的提示框還留著，要移出整張圖才收起（`HistogramChart`、`ParetoChart`、`StackedAreaChart`、`SlopeChart` 等三十多張）。現在離開標記一小段距離就收起，手指點空白處也會收起。
  - 點一下標記再移開，提示框一直留在圖上：`CumulativeFlowChart`、`LineBalanceChart`、`MarimekkoChart`、`SunburstChart`、`TreemapChart`。
  - 移到同一張圖的別種東西上，前一筆的提示框沒換掉：`MarginalScatterChart` 從點移到邊緣的長條、`BeeswarmChart` 從點移到組名、`YieldFunnel` 移到兩站之間、`ScatterMatrixChart` 移到同一格的空白處。
  - 點一下 `HorizontalBarChart` 的長條、`PieChart` 的扇形，提示框從游標旁邊跳到長條末端、扇形中央；點 `GageRRChart` 的零件圖，跳到鍵盤停的那個零件。
  - 點 `MarimekkoChart`、`MultiVariChart` 的空白處，冒出第一格的提示框。
  - `CapabilityHistogram` 滑過平均線、規格線時，長條的提示框閃一下。
  - `HorizonChart` 從色帶移到同一列的名稱上，那一列的強調消失。
- **圖放在 Grid 或 Flex 的格子裡，視窗變窄時不會跟著縮**：格子被圖原來的寬度撐住，要重新整理才會好。現在會跟著變窄、也會跟著變寬（放在 Flex 裡時，裝圖的那一格要有 `flex-1` 或固定的寬度）。
  樣式放在新的 `src/styles/charts.css`，由 `src/styles/index.css` 載入。
- **文字壓在一起**：
  - `DivergingBarChart` 左邊最長的長條頂到最左邊時，合計壓在列名上。
  - `StatusScatterMap` 的圖例、`WaterfallChart` 的標題列換行時蓋住圖。
  - `PolarAreaChart` 的平均壓在刻度數字上；除不盡的平均寫出一長串小數，現在是四位有效數字。
  - `FanChart` 的單位貼著最上面的刻度；`MultiVariChart` 只有兩個因子時，單位有一半在圖外面。
- **`CumulativeFlowChart`** 期間很短時，同一天的日期標了兩次。
- **手機上圖表會卡住頁面**：`CumulativeFlowChart`、`NetworkGraph` 等圖攔下所有手指動作，圖佔滿螢幕時頁面捲不過去。
- **手指往上滑之後，拖曳還沒結束**：可以框選的圖上滑一下捲動頁面，下一次點別的地方會突然冒出一段範圍。
- **滑過的強調收不掉**：手指點過圖例、資料點以後，點別的地方，其他項目還是淡的、提示框也還在；`BeeswarmChart` 滑鼠離開後那一點仍然放大。
- **`NetworkGraph`**：節點很多（改用 Canvas）時，按住 Shift 點第二個節點可以找最短路徑了；拖節點到一半取消，被拉動的鄰居也回到原位。
- **`LineBalanceChart`、`ReliabilityQuadrantChart`**：拖曳節拍線、界線途中上方文字換行，圖往下移，數值跟著亂跳。
- **`HorizonChart`**：關掉 `crosshair` 時拖不出期間。
- **`MultiVariChart`**：第一次點圖時，提示框跳到第一個位置，不在點的地方。
- **`CumulativeFlowChart`**：滑鼠停在圖上、或用手指點開的提示，按 Esc 收不掉。
- **圖放在沒有固定高度的容器裡**（`autoResize`）：
  - `ScatterChart`、`ParallelCoordinatesChart`、`StatusScatterMap`、`WaferMap` 高度變成 0，整張圖看不到；`PieChart`、`NetworkGraph` 越縮越小；`FacetedChart`、`GridFacetChart` 縮在最小高度，各格擠成一團。現在高度就是 `height`（`FacetedChart` 是 `totalHeight`）。
  - 之後改 `height` 沒有反應，要等視窗大小改變才會更新。
  - `PieChart` 的圓比可以用的空間小一圈（留白扣了兩次）。
- **圖畫出來時從左上角飛進來**：`DualAxisComboChart`、`FacetedChart`、`GridFacetChart` 的圓點、散點與觸發線，第一次出現時會從左上角滑到自己的位置；`EnterprisePareto`、`EnterpriseHeatmap` 的刻度會慢慢淡入。
- **`DualAxisComboChart`**：
  - 散點的 Y 是空值時，點會畫在圖的最上緣；現在不畫。
  - 觸發線的值改變後，點擊送出的還是舊的值；拿掉 `label` 之後文字還留在圖上。
- **`ParallelCoordinatesChart`** 改大小時軸慢半拍，和線對不上；現在只有換順序時才滑動。
- **`ParetoChart`**：
  - `showStatistics` 的類型數、最大項、前三項占比把併起來的那一項也算進去。
  - `enableTooltip` 關閉又沒有用 `tooltip` 插槽時，滑過會出現一個空的框。
  - 指著的項目在新資料裡不見時，提示框留在原地。
- **傳了沒有作用的參數**：`ContourPlot` 的 `responseLabel` 現在寫在色階上方、提示框與念出來的文字裡；`ChptFilter` 的 `labelClass` 套到標籤上；`ChptSpinner` 的 `color` 接受語意名稱（`success`、`danger`…）或文字顏色的 class，不給時跟著外層的文字顏色，與原本相同。
- **`ContourPlot`**：規格外的斜線和規格線貼齊（原本邊緣是鋸齒）；手機寬度的卡片裡不再超出右邊。
- **類別照數字大小排**：熱力圖與分面圖沒指定順序時，`W10` 原本排在 `W2` 前面。
- **手機上手指從圖上往下滑，頁面不會動**：`EnterpriseHeatmap` 與 `DualAxisComboChart` 開著框選時攔住了所有觸控；現在上下滑是捲動頁面，左右拖是框選。
- **`DualAxisComboChart`**：`xy` 模式剛好拖成水平或垂直的一條線時，原本被當成點一下，沒有縮放。
- **`EnterpriseHeatmap`**：
  - 格子很小時（例如一整年 365 欄），邊框把整格蓋掉，只看到底色；現在間距、邊框、圓角跟著縮小。
  - 名稱裡有底線時（`A_1` × `2` 與 `A` × `1_2`），兩格的資料會互相蓋掉。
  - 放大後換一批資料，框到的類別都不在了，會是一張空的圖；標題、軸標題清空後還留在圖上。
  - 沒有間距時，選取與指到的外框被旁邊的格子蓋掉一半。
- **`EnterprisePareto`、`ParetoChart` 的合併與排序**：
  - 同一個類別有好幾列時加總；原本幾根長條疊在同一個位置，看起來只有一根，合計卻全部算進去。
  - 資料裡本來就有一項和併出來的那一項同名時，兩根長條疊在一起；現在一起併到最後。只剩一項時不併，保留原本的名稱。
- **`EnterprisePareto`**：小於 1 的數值（不良率 0.35）顯示成 0；負數會讓累積百分比超過 100% 再掉回來，現在當作 0；
  軸標題、格式、留白、顏色等參數改了不會重畫；標題、軸標題清空後還留在圖上。
- **`DualAxisComboChart`、`FacetedChart`、`GridFacetChart` 的座標軸範圍**：
  - 沒有指定範圍時，負值的長條與堆疊長條的負值段會不見（範圍固定從 0 開始）；現在往下延伸，堆疊時正的往上、負的往下。
  - 對數 Y 軸沒有指定範圍時整張圖是空的；現在從最小的正值開始。拖曳、滾輪縮放對數軸時，游標底下的點不再跑掉。
  - 全部是 0 的線畫在圖的正中間，現在畫在底部。
  - 右軸（或左軸）的圖層拿掉、資料清空後，舊的刻度與格線一直留著。
  - 資料換一批後，框選只認得第一次的類別、拖曳座標軸會跳回舊資料的範圍；放大中的範圍和新資料完全沒有重疊時整張圖是空的，現在回到全覽。
- **`DualAxisComboChart`**：框選開著（預設）時，點長條、點、參考線沒有反應，`layer-click` 不會送出；大量資料模式的 Canvas 也是。`xAxisLabel`、`yLeftAxisLabel`、`yRightAxisLabel` 設了不會畫出來。參考線被框選的覆蓋層擋住，滑不到。X 軸的拖曳範圍蓋住繪圖區最下面 10px。`enableAxisDrag` 中途關掉後還拖得動。
- **`FacetedChart`、`GridFacetChart` 共用圖例與提示框的顏色**：沒有指定顏色的長條、堆疊長條，圖例是黑色、圖上是色盤的顏色；隱藏其中一項後，剩下的還會換成別的顏色。`colorScale` 給「段名 → 色碼」的表時會拋錯。`FacetedChart` 同一個 X 有兩筆、第一筆沒有值時，讀數顯示「—」。
- **ChptChartFrame 內容比外框高時不再蓋到下面**：給了 `height` 但圖表比較高（多張圖的量測系統分析、手機寬度的長圖例）時，原本會直接畫到外框外面
- **匯出圖片不再缺一角**：外框裡、圖表裡要捲動才看得到的部分（瀑布圖右半邊、明細表後面幾欄）原本不在圖片裡；匯出後捲動位置不變
- **DotPlotChart、ForestPlotChart、DendrogramChart、PunchCardChart 的名稱不再被多截**：六個字以上的中文名稱原本不管圖多寬都會少一兩個字
- **DumbbellChart、RidgelineChart 開 `autoResize` 時，掛載後才改 `height` 沒有作用**
- **PieChart 環太薄時百分比不再超出環**：改用整數，還放不下的那幾塊不標
- **EnterprisePareto 的門檻文字不再被自己的虛線穿過**，文字改用主題的文字色（原本的綠字對比不足）；累計百分比壓在長條上時加上底色描邊
- **SpaghettiDiagram 沒有標題時不再留一列空白**
- **FacetedChart 在 400px 以下的容器不再超出**：最小寬度改為 280px，容器變窄時一定跟著縮；GaugeChart 在矮的容器裡不再超出

- **Esc 一次只關一層**：在 ChptModal、ChptDrawer、ChptConfirmHost、圖表的放大檢視裡按 Esc，原本會直接關掉整個浮層，
  就算只是想收起展開的下拉選單 —— 填到一半的內容跟著不見。現在裡面的控制項先用：展開的選單與面板、輸入到一半的文字、
  編輯中的格子、用鍵盤或滑鼠拿起來的卡片、顯示中的提示、圖表的提示與選取，都收完了才關浮層。
  - 控制項以 `preventDefault()` 或 `stopPropagation()` 表示這次用掉了；自己寫的控制項放進浮層時照這個約定即可
  - 注音、倉頡選字中的 Esc 只取消選字，不會關對話框；不能用 Esc 關的對話框開著時，背景頁面也不會收到
  - 沒有遮罩的多個視窗：關的是焦點所在的那一個（原本一律關最後開的）
  - 69 個圖表：Esc 有東西可清（提示、選取、篩選、放大）才攔下來，清完就放行；原本沒東西可清也攔，或清了卻沒有標記
  - AbcXyzChart 的格子、OeeChart、ReliabilityQuadrantChart、ParallelCoordinatesChart 的軸標題補上 Esc 分層清除
  - AbcXyz、能力彙總、圓堆積、冰柱、關聯、旭日、矩形樹圖的搜尋框：有字才清掉，空的時候放行
  - ChptTimePicker：焦點停在時鐘按鈕上時也能用 Esc 收起面板；ChptDatePicker：選單沒開時不再攔下 Esc
  - ChptPopover：裡面的控制項用掉的 Esc 不會連氣泡框一起關
  - ChptSortableList、ChptKanban、ChptDashboardGrid、GanttChart：拖曳中按 Esc 只取消拖曳
  - ChptTooltip：在對話框裡先收提示；ChptBulkActionBar：清除勾選時不會連工作視窗一起關
  - ChptImageCompare 的分隔把手、CapabilityHistogram 的規格把手不再擋住 Esc；ChptExcelEditor 的公式列按 Esc 只放棄輸入
- **ChptPopover `*-end` 位置推不回畫面內**：`bottom-end` / `top-end` 以 `right: 0` 定位，超出左緣時原本設的 `margin-left` 不會移動元素（例如手機上頁首右上角的卡片跑出左邊）；改用負的 `margin-right`。
- **全站無障礙掃描歸零**（手機 390 與桌面 1280、延遲區塊全部展開，67 頁）：清掉 33 個既有項目
  - LineBalanceChart、廠區配置圖範例：方塊上縮短的文字（「扭力確…」）移到按鈕外、對輔助科技隱藏的圖層，
    按鈕名稱與畫面文字不再不一致
  - BulletChart：可點（綁 `@item-click`）時每列是按鈕，按鈕不能同時是 meter；數值、目標與狀態併入按鈕名稱。不可點時仍是 meter
  - ChptMentionInput：多行文字框不能當 combobox（ARIA 只允許單行 input），改為一般文字框並保留
    `aria-autocomplete`、`aria-controls`、`aria-activedescendant`；候選數量照舊由 live region 播報
  - ChptTable、GanttChart、GageRRChart：可捲動框由 region 改為 group（同一頁兩張表不再是重名地標）；
    GageRRChart 的數值表改用 `v-scroll-region`，只在超出時可聚焦
  - ChptPivotTable、簽核流程範例：元件內不再寫死 `<h4>`（會打亂頁面的標題層級）
  - ProbabilityPlot 的組名欄、技能矩陣範例的角落儲存格：不再是空白欄標題
  - 標籤設計器範例的「預覽」按鈕在窄螢幕也有名稱；產能負荷圖範例的建議區塊不再是重名地標
- **窄螢幕可捲動區塊可用鍵盤操作**：表格、固定寬度的圖表在手機上會在自己的框裡左右捲，以前鍵盤聚焦不到、無法用方向鍵捲。
  新增內部指令 `v-scroll-region`：內容真的超出時才加上 `tabindex="0"` 與 `role="group"` + 名稱（取 caption 或 aria-label），
  不超出時拿掉，寬螢幕不會多一個 Tab 停靠點。套用到 AttributeAgreementChart、DoeEffectsChart、OeeChart、ProbabilityPlot、
  ChptFixedTable，以及 ECN 切換範例與文件站的 API 表格、固定寬度圖表框。
- **手機上整頁可以左右滑動**：17 個圖表給螢幕閱讀器的隱藏資料表（`sr-only`）直接放在 `<table>` 上，表格不會縮成 1px，
  欄數多時把頁面撐到上千 px 寬（BumpChart、MarimekkoChart、RidgelineChart、EwmaCusumChart 等）；改成外包 `<div class="sr-only">`。
  另外表格外層的捲動容器（31 處）與 ChptKanban、ChptAuditTrail、ChptValueStreamMap 的捲動區加上 `relative`，
  裡面的 sr-only 文字（例如「操作」欄標題）不再跑出容器、撐寬頁面。文件站 67 頁在 320 / 390 / 768 / 1280 寬都不再出現水平捲動，
  並加了測試防止 `<table class="sr-only">` 再出現。
- **ChptTabs 頁籤列結構不合法**：可關閉的頁籤旁有關閉鈕，讓 `role="tablist"` 底下多了不是 tab 的按鈕（axe critical：aria-required-children），
  螢幕閱讀器報讀頁籤數也會算錯。關閉鈕改為 `aria-hidden`（原本就不在 Tab 順序裡），頁籤本身標 `aria-keyshortcuts="Delete"` 告知可用 Delete 關閉。
- **ChptSelect 多選標籤的移除圖示對比不足**：淺色模式下 4.34:1，改用 `content-secondary` 達到 4.5:1。

- **ChptSelect 選單不跟著方向鍵捲動**：選單最高 16rem，用 ↓ 移到第 9 個之後的項目被選到了卻看不見；現在目前項目會捲進可視範圍。
  欄位在視窗底部、下方空間不夠時選單改往上開（原本被切掉或撐出捲軸）。不能搜尋時可直接打字跳到開頭相符的選項
  （同一字母重複按會輪替，WAI-ARIA select-only combobox 的行為）。
- **ChptCheckbox / ChptRadio 使用端屬性被丟掉**：群組、上限提示、錯誤訊息原本是並列的多個根節點，`<ChptCheckbox class="mt-2">` 之類的
  class / style / data-* 沒有地方掛、會被丟掉並印出警告。現在包在單一根節點裡，屬性掛在最外層。
- **ChptCheckbox 錯誤與上限提示的關聯**：有錯誤時每個核取方塊加上 `aria-invalid`；「最多可選 N 項」提示也關聯到群組，
  並在出現時禮貌報讀（勾到上限那一刻，其餘選項為什麼突然不能勾）。新增 `change(value, item)` 事件（全選時 item 為 null）。
- **ChptDatePicker 標籤、名稱與焦點**：`label` 沒有關聯到輸入框 —— 點標籤不會聚焦，螢幕閱讀器念的是套件預設的英文「Datepicker input」；
  選單裡的按鈕也都是英文（Previous month、Open months overlay…）。現在 label 以 `for` 關聯、作為輸入框名稱（沒有 label 時用 placeholder），
  選單按鈕名稱跟著語系（語系 `datePicker.aria`）。`errorText` 現在會在輸入框加上 `aria-invalid` 並以 `aria-describedby` 關聯。
  在選單裡關閉（Escape、選日期、按確定）後焦點回到輸入框 —— 原本掉到 `<body>`，鍵盤使用者得從頁首重新 Tab。
- **ChptTable 搜尋停在舊頁碼**：本地模式邊打邊篩，卻要按 Enter 才回第 1 頁 —— 停在第 3 頁打字時，結果只剩兩頁就被拉到最後一頁、
  還有三頁以上就停在原頁，前面符合的資料看不到。現在關鍵字一變就回第 1 頁（送出 `update:page`）；`search` 事件仍只在 Enter / 清空時送出。
- **ChptTable 可捲動區用鍵盤捲不到**：手機上寬表格只能左右捲，捲動區卻不能聚焦。內容超出（或虛擬捲動）時捲動區成為可聚焦、
  有名稱的 region，可用方向鍵捲動。搜尋框焦點框改用主題的 `stroke-focus`（原本固定 primary-100，深色模式不翻轉）。
- **ChptDrawer 進出場動畫、手機尺寸**：位移 class 原本放在 enter-active-class，整段動畫期間面板都停在畫面外、結束時才瞬間跳進來；
  離場時外層直接移除，滑出動畫根本沒跑。現在進場會滑入、關閉會滑出（滑出期間外層不擋點擊），偏好減少動態時不做動畫；
  `size` 超過視窗時以視窗為上限（原本 360 寬的手機開 380 的抽屜，左邊被切掉 20px）。
- **ChptModal window 模式的焦點**：原本開啟後焦點留在觸發鈕上，鍵盤使用者要 Tab 過整頁才進得去；有遮罩時 `aria-modal="true"`
  卻沒有焦點陷阱。現在一律把焦點移進視窗、關閉後還回去；有遮罩（`backdropOpacity > 0`）時 Tab 困在視窗內，遮罩為 0 的非模態多視窗不困住。
- **ChptModal window 標題列深色模式看不到標題**：`headerBgColor` 預設由固定的 primary-50 / 100 漸層改為 `from-accent-subtle to-surface-secondary`。
- **ChptRadio 鍵盤焦點看不到、群組語意與錯誤關聯**：輸入框本身透明、外圈又沒有焦點樣式，用鍵盤操作時看不出焦點在哪；
  現在焦點畫在外圈。群組加上 `role="radiogroup"` 與新的 `ariaLabel` prop，錯誤訊息以 `aria-describedby` 關聯（並加 `aria-invalid`），
  錯誤色改用主題的 `danger`（原本固定的 `danger-400` 深色模式不翻轉）。新增 `change(value, item)` 事件；`ChptRadioItem`、`ChptRadioProps` 型別改為對外匯出。
- **傳色名的 prop 只有部分顏色有效**：`ChptIcon` 的 `color` / `hoverColor`、`ChptDivider` 的 `color`、`ChptCheckbox` 的 `bgColor` / `borderColor`、
  `ChptFixedTable` 的 `divideColor` / `divideOpacity` / `divideSize` / 字級，class 在元件裡才組出來，Tailwind 掃不到——
  沒在別處寫過完整 class 的色名靜靜沒有樣式。`tailwind.config.js` 新增並匯出 `dynamicClassSafelist`，保證所有主題角色
  （text / hover:text / bg / border / divide）與這些字級、格線都會產生；**複製組件庫到其他專案時，Tailwind 設定也要加上這份 safelist**（見 README）。
  帶數字的色階（如 `primary-300`）不在保證內。
- **ChptFixedTable 格線深色模式不翻轉**：`divideColor` 預設 `'neutral-200'` 的 class 從沒產生，格線退回固定的 `#e5e7eb`；
  預設改為主題的 `'stroke-light'`（淺色模式外觀幾乎相同，深色模式跟著翻轉）。
- **ChptCheckbox 勾選後看不出來**：方框顏色用 `` `bg-${bgColor}` `` 組出 class，Tailwind 掃描不到，預設的 `bg-primary-500` 根本沒有產生 ——
  勾選時方框是透明的、白色勾勾在白底上看不見（ChptFixedTable 的欄位篩選、ChptSchemaForm 的勾選欄位也一樣）。改用主題 token
  （`bg-accent-solid`、`text-content-on-solid`），深色模式也正確；`bgColor` 預設改為空（跟著主題），有傳時照舊使用。
  方框尺寸改用 inline style（原本只有剛好在別處出現過的 `w-*` 才有效）；錯誤文字改用對比足夠的 `text-danger`。
- **文件站表單頁手機版水平溢出**：富文字編輯器「延遲載入」說明裡的長程式碼不會換行，整頁多出 120px 寬。改為可在任意字元換行。
- **鍵盤操作與 ARIA 結構**（無障礙稽核）：原本只能用滑鼠點的元素改成按鈕，axe 回報的結構錯誤一併修正。
  - **ChptBreadcrumb**：nav 有名稱（「麵包屑導覽」），最後一項標 `aria-current="page"`；沒有連結的項目改為按鈕（原本是 span，鍵盤到不了）。
  - **ChptFilter** 標籤模式、**GerberViewer / PcbLayout** 圖層列：改為切換按鈕，`aria-pressed` 反映狀態。
  - **ChptExcelEditor**：工作表名稱改為按鈕（Enter 切換、F2 改名、目前的表標 `aria-current`），新增 / 刪除鈕有名稱；
    焦點在按鈕或下拉選單時，編輯器不再把 Enter / 空白鍵 / F2 攔去移動作用格或開始編輯。
  - **ChptPivotTable**：有 `@cell-click` 時，數值格內放按鈕（可用鍵盤點）；沒有監聽就維持純文字。
  - **ChptTable**：樹狀模式表格為 `treegrid`，有子項目的列帶 `aria-expanded`。
  - **ChptStorageMap**：格子包在 `role="row"` 裡（grid 必須有 row）。**ChptFormList**：分組改用 `role="group"`，不再放在 list 底下錯置角色。
  - **ChptQueryBuilder**：改為一般清單（層級放在 `aria-level`）。原本是 `role="tree"`，但列裡有選單、按鈕，也沒有樹狀的方向鍵操作，報讀器會進入錯的模式。
  - **ChptFishbone**：「新增原因」按鈕移出 tree（tree 裡只能是 treeitem / group）。**WaferMap**：分區良率 dl 改由 dl 外的標題命名。
  - **GanttChart / GageRRChart / ChptExcelEditor**：可捲動區域可以用 Tab 進入（`tabindex="0"`、`role="region"` 與名稱），鍵盤使用者也能捲動。
    ExcelEditor 的 Tab 停駐點從外框移到表格區（外框改 `tabindex="-1"`，程式仍可聚焦），聚焦時顯示焦點框。
  - **ChptImage**：載入失敗時的替代文字改用次要文字色（原本對比 4.3）。

- **深色模式的狀態文字對比不足**（axe 掃描：9 頁、110 處，對比只有 2.5～3.3）：紅 / 綠 / 黃的狀態文字用了填色用的 `*-solid` 色（`chartPalette.critical` 等），
  深色模式不會變亮。改用文字色 token（`danger` / `success` / `warning` / `info`，深色模式會變亮）；邊框、底色、圖例色塊仍用 `*-solid`。
  涉及 LineBalanceChart、DumbbellChart、YieldFunnel、ProbabilityPlot、BumpChart、ChptStorageMap、ChptSkillMatrix、ChptQueryBuilder、ChptJsonViewer、
  ChptHourlyBoard（當前時段的底色淡一半）、ChptBomTree、ChptFeederMap、ChptAndonBoard。`chartTheme` 新增 `success` 文字色。
  ChptLogViewer 的等級標籤改用成對的 `*-subtle` 底 / `*-on-subtle` 字；ChptJsonViewer 的數字改用 `info` 文字色（原本 `chart-1` 在淺色底只有 4.4）。
- **CorrelationMatrix 不顯著的格子看不清**：原本整格 opacity 0.35（連數字一起淡化，淺色模式對比只有 2.2），|r| > 0.6 用白字在中間色階上也不夠。
  改為底色濃度上限 60%、不顯著的只用四成濃度並以次要文字色顯示數字。
- **淡色底上的次要文字**：ChptEquipmentWall 的工單、ChptFeederMap 的料號說明與料捲、ChptDiffViewer 的參數說明在狀態色底上改用 `content-secondary`（原本 tertiary 不到 4.5）。
- **ChptTable / ChptPagination**：窄螢幕（手機、平板直式）時上方工具列、下方分頁列與 compact 分頁器不會換行，
  分頁與欄位設定被推到表格外面（整頁出現水平捲軸）。改為 flex-wrap：放不下時換行、右側那組靠右。寬螢幕的外觀不變。
- **ChptFixedTable**：搜尋框寫死英文「Search...」，改為依語系。

- **ChptDatePicker 日曆語系**：原本沒有把語系傳給底層的 vue-datepicker，月份、星期、「Select / Cancel」一直是英文；
  現在跟著 ChptConfigProvider（繁中為「週一…週日」「取消 / 確定」）。

- **StatusScatterMap**：繪圖區還沒有尺寸時（容器剛掛載、尚未排版，例如放進外框或分頁），
  `createImageData(0, h)` 丟出 IndexSizeError。現在沒有尺寸時跳過繪製，等尺寸量到再畫。

- **DualAxisComboChart**：拖曳、平移、滾輪縮放更順。
  - 沒縮放就直接用中鍵平移時，原本每次移動都跑 750ms 動畫，畫面一路落後游標、放開後還在滑，也沒有「重設縮放」。
  - 動畫關閉時，折線、散點、參考線和座標軸改成立刻更新。原本會比長條慢一個 frame，拖曳時看起來在抖。
- **DualAxisComboChart**：類別軸（band）連續滾幾格放大時，游標底下的類別會被推出畫面 —— 現在一定留在游標底下。
- **GerberViewer**：`src` / `layers` 快速切換時，舊請求不再蓋掉新結果或誤報「所有圖層均載入失敗」；
  只改顏色不再重新抓檔，並保留目前的縮放。（#24）
- **ChptAutocomplete**：debounce 期間舊查詢的結果不再短暫顯示。（#26）
- **ChptTable**：已勾選列的內容更新後，`selection-actions` 插槽與 `selectedRows` 跟著更新（#25）；
  跨頁勾選的快取只保留需要的列（#20）。
- **ChptCheckbox**：宣告了 `click` 事件卻從未發出 —— 現在切換選項時會送出該選項。（#24）
- **ChptVirtualList**：資料變少時校正捲動位置，不會畫出空白；`itemHeight` 不是正數時退回 1px。（#26）
- **useOverlay**：焦點被移到浮層外時，正向 Tab 也會拉回浮層。（#26）
- **ChptModal**：window 模式拖曳或縮放到一半被卸載時，body 的游標（move）與 user-select: none 會留著，
  整頁游標卡住、文字選不起來 —— 卸載時一併還原。
- **正式入口**：補上漏匯出的 StatusScatterMap。（#21）
- **開發環境**：`facetShared.scss` 造成的 `Cannot read properties of undefined (reading 'scoped')`（#19）；
  qrcode-generator 的 504 Outdated Optimize Dep。

### 移除

- **不再需要 `@vueuse/core`**：只用到「點了外面就收起來」這一個函式，改成自己寫的，行為一樣。
- 文件站外殼：`GlobalNotifications.vue` 與 `composables/useApi.js`（全域 API 狀態）。唯一會改變那份狀態的 `useApiCall()` 從來沒有人呼叫，
  通知元件永遠不會出現；`httpStatus.js` 只被它用到的四個分類函式一併移除。
- `useAuth()` 的 `getAvatarUrl()` 與沒有人用的 `useUser()`：預設頭像會把使用者名稱送到第三方網站（ui-avatars.com）。
- 沒有程式使用的相依套件：`lodash`、`plotly.js-dist-min`。
- 文件站不再載入 FontAwesome：全站只有全域通知用到 4 個圖示，改用組件庫統一的 Material Symbols（入口 CSS 少約 100 KB，另有字型檔）。
- ChptExcelExporter `rawData`、EnterprisePareto `highlightMode` / `customRenderers` 與其型別（見上方破壞性變更）。
- 沒有路由連到、內容過時的文件頁：`/chpt-table-guide`、CommonTableDoc、DraggableModal、TagFilterDropdown、
  FilterBar、FilterDropdown、FilterSelect 示範頁。對應元件以現行文件頁為準。（#23、#25）

### 文件與工具

- **發版指令 `npm run release -- 0.2.0`**：改版本號、把「未發布」改成那一版並列出需要的套件、產生型別檔（`types/`）與 class 清單（`tailwind.classes.txt`），最後印出要執行的 git 指令。有破壞性變更、版本號卻看不出來時會擋下。GitLab 上推 tag 時，再核對一次內容。
- **新增 `npm run check:entries`**：主入口的元件多用到一個 npm 套件就擋下來。在這裡不會壞（套件本來就裝著），壞的是別的專案升級之後的打包。
- **`ChptFixedTable` 的插槽寫進說明頁**：`td-{dataIndex}` 自己畫某一欄、`header` 換掉搜尋框那一排。本來就有，以前沒有列出來。
- **資料很多時的寫法也有檢查了**：元件庫、範例與 AI 用的模板裡，排序、數字、時間要用 `shared/intl.ts`，很長的清單用 `useRowWindow()` 並標好每一列，由 `tests/shared/longListRules.spec.ts` 檢查。
  原因與寫法在 `docs/DESIGN_SYSTEM.md`「資料很多時」，AI 開發元件的說明（`.agents/skills/component-library/SKILL.md`）也加上了。
- **AI 工具打開專案就讀得到規則**：新增 `AGENTS.md`（先找現成的、做頁面的寫法、大檔案怎麼讀、不能動的地方），步驟與模板從 `skill/component-library-skill/` 搬到 `.agents/skills/component-library/`。ZooCode 兩個都會自動讀，Claude Code 會讀 `AGENTS.md`。`skill/` 留下只能貼檔案的工具用的副本。
- **新增 `.gitlab-ci.yml`**：匯入 GitLab 時跑跟 GitHub 一樣的檢查；Runner 連不到外網時要設的兩個變數寫在檔案最上面。
- **AI 開發元件的模板與說明跟上現在的規範，之後也不會再脫節**。以前的模板還在用 `bg-blue-500`、`:disabled`，拿掉外框卻沒有補焦點樣式；說明寫著「專案沒有測試」，指到早就移除的檔案：
  - 模板重寫成真的能用的元件、圖表（新增）、文件頁：主題角色的顏色、`v-disabled`、鍵盤焦點、注音、手機、深色模式、資料定時更新都已經寫好，複製後改名稱就能用。
  - 模板跟正式元件跑同一套檢查與測試：`check:*`、ESLint、`vue-tsc`、`tests/shared/` 的規則、跨圖表的測試。改了規範沒有改模板，CI 不會過。
  - 元件與函式清單改由 `npm run inventory` 從原始碼產生，`npm run check:inventory` 檢查有沒有過期。以前是手寫的，371 個元件漏了 278 個，還列了兩個不存在的。
  - `SKILL.md` 重寫：每一條寫法旁邊寫著由哪個檢查擋下，檢查失敗時怎麼處理。`tests/skill/docs.spec.ts` 核對說明裡寫到的檔案、指令、元件、函式都存在，新的規則測試也一定要寫進去。
- **原本沒有檢查會擋下的，補上了**：
  - `check:theme`：Tailwind 自己的色名（`bg-blue-500`、`text-red-600`）與 `bg-[#3b82f6]`。以前只擋白色與灰階。新做的頁面（`src/views/` 底下）也會檢查，以前只看文件站、登入頁與 404 頁。
  - `check:inventory`：寫了元件卻忘了在 `index.ts` 匯出。
  - `check:docs`：文件頁或段落沒有放進側邊欄，搜尋（Ctrl + K）也找不到。`ChptImportWizard` 就是這樣漏掉的，現在找得到了。
  - ESLint：元件庫的元件要寫 `lang="ts"`。
- `docs/DESIGN_SYSTEM.md`、`README.md`、最佳實踐頁過時的段落改成現況：目錄、層級表用到的元件、深色模式的寫法（用主題角色，沒有對應角色的才寫 `dark:`）、元件與測試的數量。
- **設計系統文件新增「資料更新時」**：要記的東西（停在哪一項、展開了哪些、拖到一半的）各自用什麼寫法。
  - `tests/shared/refreshRules.spec.ts` 檢查寫法：`v-for` 裡不能用第幾個當 `ref`、`key`。
  - `tests/ui/liveData.spec.ts`、`tests/examples/liveData.spec.ts` 把每個吃清單的元件重新載入一次（內容一樣、物件是新的），畫面、焦點、事件、元素都要跟沒更新一樣。新的元件要加一份假資料。
  - `liveRows`、`liveCursor`、`liveFocus`、`liveState`、`liveScroll` 檢查前面多一筆、少一筆、順序變了之後的樣子。
- 最佳實踐新增〈v-model 可以不寫，也可以先問過再改〉；`ChptSwitch` 加了先問過再切換的示範；`ChptModal`、`ChptDrawer` 補上方法表。
- `tests/ui/ownValue.spec.ts`、`tests/charts/ownValue.spec.ts`：每個元件、圖表寫與不寫 `v-model` 各掛一次，按一樣的按鈕、打一樣的字，每一步的畫面都要一樣。新元件要在 `tests/ui/ownValueSamples.ts` 加一筆參數。
- `tests/shared/controlledRules.spec.ts`：原生的勾選框、單選、下拉、滑桿綁 `:checked`、`:value` 時要有 `v-controlled`。`tests/shared/realEvent.ts`：真的瀏覽器每呼叫完一個監聽就先處理 Promise，jsdom 不會；要看先後順序的測試用它送事件。
- 〈主題與工具元件〉的「全螢幕」補上對話框與訊息，示範看板加了「呼叫支援」；最佳實踐的浮層與 `docs/DESIGN_SYSTEM.md` 的「浮出的面板」補上寫法。
- `tests/shared/floatingRules.spec.ts` 多檢查一項：所有元件與範例的 `<Teleport>` 都用 `useOverlayTarget()` 決定放在哪裡。`tests/ui/topLayer.spec.ts` 把每一種浮層在全螢幕裡打開、打開之後再全螢幕各試一遍。
- `tests/design/borderColor.spec.ts` 檢查所有元件與範例：有框線的都寫了顏色。只寫 `border` 的，深色模式會變成亮白的線。
- 〈主題與工具元件〉新增「浮出的選單不會被切掉」與可以比較的示範；最佳實踐的浮層補上寫法，`docs/DESIGN_SYSTEM.md` 新增「浮出的面板」。
- `tests/shared/floatingRules.spec.ts` 檢查所有元件與範例：跟著按鈕浮出來的有 `v-stay-in-view`，位置寫成 class、外面有定位、裡面自己捲的縮得矮；傳送到別處的浮層有 `v-top-layer`。`tests/ui/topLayer.spec.ts` 檢查對話框、訊息、提示打開後蓋得過這種選單。
- `tests/design/nativeFields.spec.ts` 檢查自己寫的輸入框、下拉框有底色。
- 用深色模式看文件的人，打開〈主題與工具元件〉不會整站變回淺色：示範把 `v-model:dark-mode` 的初始值寫死成 `false`。說明改成不用綁 `v-model`，也寫出綁了要注意什麼。
- 最佳實踐新增「圖表：鍵盤」（每張圖都一樣的按法）與無障礙裡的快捷鍵，〈主題與工具元件〉新增 `isShortcut()`，`docs/DESIGN_SYSTEM.md` 新增「瀏覽器的快捷鍵」。各圖的說明頁補上縮放與框選的按鍵。
- `tests/shared/shortcutRules.spec.ts` 檢查所有元件與範例：用方向鍵、字母、數字、＋－ 操作的，要先放行按著 Ctrl、⌘、Alt 的。`tests/charts/shortcuts.spec.ts` 把常用的快捷鍵在每一張圖上按一遍；`tests/charts/keyBox.spec.ts` 檢查用到 Shift 的功能有寫出來。
- 〈主題與工具元件〉新增「固定的表頭不蓋住焦點」與可以比較的示範；最佳實踐的無障礙新增焦點框畫在哪裡、固定的表頭；`docs/DESIGN_SYSTEM.md` 新增「鍵盤與焦點」。
- `tests/shared/keyOnlyRules.spec.ts` 檢查所有元件與範例：按鈕不能只聽按下、點得到的東西鍵盤也停得到、拿掉外框的要自己畫、記住焦點的離開時要清掉、會捲的框與藍底的按鈕不用看不見的畫法、有固定的表頭或按鈕列就要有 `v-uncover-focus`。
- 〈主題與工具元件〉新增「連點兩下不按錯」與「手機的螢幕鍵盤」，各有一個可以用手機打開比較的示範；最佳實踐新增「在手機上打字、連點」，`docs/DESIGN_SYSTEM.md` 新增「螢幕鍵盤」與「連點兩下」。
- `tests/shared/keyboardRules.spec.ts` 檢查所有元件與範例：打編號的輸入框不自動改字、按 Enter 要做事的有 `enterkeyhint`、只有正數的是數字鍵盤、有輸入框的浮層會讓到鍵盤上面、不用 `window.innerHeight` 算位置、輸入框的字級寫成 class。
- `tests/shared/tapRules.spec.ts` 檢查：傳送到別處的浮層、按了會換成別的按鈕的元件，連點兩下的第二下不會按到剛換上來的。
- 最佳實踐新增「沒有滑鼠也看得到、點得到」，`docs/DESIGN_SYSTEM.md` 新增「手機、平板與觸控螢幕」：小按鈕、滑過才出現的東西、`sr-only`、窄畫面的寫法。
- `tests/shared/noMouseRules.spec.ts` 檢查所有元件與範例：`:hover` 只在有滑鼠時套用、滑過才出現的東西沒有滑鼠時也看得到、`sr-only` 外面有定位、`grid` 有手機的欄數、矮的按鈕有加大能按的範圍。
- `GerberViewer`、`PcbLayout` 的文件頁有可以操作的示範了；這兩頁與 `Whiteboard` 頁的程式碼範例正常換行，以前擠成一行、中間夾著 `\n`。
- 最佳實踐新增「拖曳與縮放：手機與平板」：手指在元件上怎麼操作，以及自己寫會拖的東西時要注意什麼。
- `tests/shared/touchRules.spec.ts` 檢查會拖的元件：不能只聽滑鼠事件，要處理 `pointercancel`、要設 `touch-action`。
- **打字不會被打斷的檢查**：`tests/shared/typingRules.spec.ts` 檢查所有元件與範例 —— 打字的輸入框用 `v-value` 不用 `:value`、`v-model` 有加 `v-live`、輸入框上與外層的按鍵處理有分辨輸入法、沒有用 `@keyup.enter`；
  `tests/ui/typing.spec.ts` 對三十多個輸入框逐一模擬組字與選字。寫法見〈最佳實踐：無障礙〉與 README「打字不會被打斷」。
- `<template v-if>` 上寫 `:key` 沒有作用（Vue 會忽略），`tests/shared/deadDirectives.spec.ts` 會抓出來。
- **焦點不會不見的檢查**：`tests/shared/focusRules.spec.ts` 檢查所有元件與範例 —— 會停用的控制項用 `v-disabled`、停用的樣式 `disabled:` 與 `aria-disabled:` 都寫、有按鈕會不見的都登記了 `useKeepFocus`；
  `tests/ui/keepFocus.spec.ts` 是「用鍵盤按了哪一顆、焦點到哪裡」的對照。寫法見〈最佳實踐：無障礙〉與 README「焦點不會不見」。
- **圖表的大量資料檢查**：
  - ESLint 擋下 `Math.max(...values)`、`list.push(...rows)`：資料多時會超過瀏覽器的參數上限，改用 `charts/utils/extent.ts` 的 `minOf`、`maxOf`、`extentOf`。
  - `tests/charts/memo.spec.ts` 把每個 `v-memo` 關掉再比一次，少寫相依而停在舊畫面的會失敗；`inPlace.spec.ts` 直接改資料裡的一筆，檢查每張圖都跟著變；`readCount.spec.ts` 數同一個值讀了幾次。
  - `tests/shared/deadDirectives.spec.ts` 檢查所有元件：`v-for` 用固定的清單、元素上又只有 `v-show` 這類指令時，Vue 3.5 更新畫面時不會再執行它。
- **圖表測試多了窄畫面檢查**：`tests/charts/narrowLayout.spec.ts` 把每張圖在 240、320、800px 寬的容器裡各畫一次（每格有最小尺寸的 `GridFacetChart` 除外），圖比容器寬、文字出界或相疊就失敗。新的圖表補了測試資料就會一起檢查。
- `WaferMap`、`StatusScatterMap` 文件頁的示範跟著卡片寬度，不再撐出卡片。
- **API 表格在手機上看得懂了**：說明欄原本被擠成一行兩個字，現在留最小寬度，表格左右捲動。
- **`check:doc-api` 多檢查一件事：每個參數都真的有作用**。元件宣告了、文件也寫了，但程式從來沒有讀它的參數會列出來 —— 傳了沒有任何效果，型別檢查與測試都不會發現。
- 熱力圖、柏拉圖的文件頁重寫：補上多列合併、選取、自訂畫法的示範與插槽說明，示範改成跟著頁面寬度。
- **文件頁示範元件改為用到才下載**：18 個文件頁裡只在下方段落用到的 105 個元件（範例與較大的組件）改用 `lazyDemo()` 非同步載入，
  段落渲染時才下載。互動元件頁的頁面檔 372 KB → 134 KB（gzip 112 → 45 KB）；在 4 Mbps、RTT 150ms 下切到該頁要下載的 JS
  從 269 KB 降到 71 KB（gzip），載入 1.45 秒 → 0.65 秒；表單、佈局、資料呈現頁幅度相近。跳到段落時會等元件下載完再捲動，位置不偏。
- **文件頁段落捲到附近才渲染**：57 個文件頁（共 242 段）除第一段外改由 `_DocLazy.vue` 包住，捲到上下 800px 內才掛上示範。
  在 4 倍 CPU 降速下，互動元件頁從切換到載入完成 2.8 秒 → 0.85 秒、主執行緒阻塞 1.8 秒 → 0.3 秒、DOM 節點 6,460 → 831；
  其他大頁（資料呈現、佈局、表單、狀態時間軸）幅度相近。側邊欄、指令面板、網址 `#錨點` 跳轉會先渲染目標以上的段落再捲動，位置不偏；
  列印前與 `npm run a11y:scan` 會全部渲染。限制：還沒捲到的段落用瀏覽器 Ctrl + F 搜不到。
- **文件站側邊欄元件名稱改為中文**：子項目從 `ChptInput`、`ChptEquipmentWall（範例）` 改成「輸入框」「機台狀態牆（範例）」，名稱取自各區塊標題；
  英文元件名保留在滑鼠提示（`title`），搜尋（Ctrl / ⌘ K）輸入英文名一樣找得到。頁面項目 `PCB Layout`、`Schematic Viewer`、`ChptExcelEditor` 等也一併改為中文。
- **無障礙自動掃描 `npm run a11y:scan`**：用 axe-core（WCAG 2.1 A / AA 規則）把文件站每個頁面在淺色、深色各掃一次，依規則彙整違規、
  有 critical / serious 時以非零結束。可帶路徑片段只掃部分頁面（`npm run a11y:scan -- form`），`--json <檔案>` 輸出完整結果。
  第一輪修掉頁籤列結構、ChptSelect 對比，以及兩個範例（ChptSerialRange 清單外包 `role="status"`、ChptEcnCutIn 深色模式切換欄文字對比）。
- **文件站表單頁延遲載入富文字編輯器**：ChptRichTextEditor（Tiptap）改用 `defineAsyncComponent`，表單頁的程式碼從 541 kB 降到 199 kB，
  編輯器（343 kB）捲到範例時才下載；文件也補上延遲載入的寫法。
- **補測試**（覆蓋率偏低的元件）：
  - DualAxisComboChart 的框選縮放與拖曳座標軸：x / xy / 類別軸框選、重設、overlay 底下的提示穿透、X / 時間軸 / 左右 Y 軸拖曳（`useBrushZoom` 38% → 98%、`useAxisDrag` 48% → 99%）。
  - ChptCodeBlock（0% → 100%）、ChptFilter 的 select / dropdown / tag 選取行為（84% → 100%）、
    GerberViewer 手動解析的四種焊墊、走線、含內洞的 region，tracespace 區域，縮放與尺寸變更重畫（81% → 98%）。
- **文件站手機版**：側欄原本固定佔 288px，手機上內容區只剩一百多 px、每個區塊被擠到約 66px 寬。
  寬度小於 1024px 時側欄改成從左側滑出的抽屜（頂端列有選單、站名、搜尋；遮罩、Esc、換頁都會關閉；
  打開時焦點移進抽屜、關閉時還給選單鈕，關閉時以 inert 移出 Tab 順序）。各頁也一併修正：
  沒有寫基本欄數的 grid 補上 `grid-cols-1`（否則單欄會被長程式碼撐到 800 多 px）、區塊內距在手機上縮小、
  固定寬度的圖表範例在自己的框裡水平捲動。37 頁在手機（412px）與平板直式（768px）都沒有水平溢出；桌面版畫面不變。
- 文件站外殼不再於啟動時初始化認證：原本 `App.vue` 呼叫 `useAuth()`，每次打開文件站都載入使用者 store 與 axios，
  瀏覽器存著舊 token 時還會打一次後端驗證。需要登入的頁面由路由守衛延遲初始化（行為不變）。
- 移除外殼程式（App、路由守衛、使用者 store、API 攔截器）的除錯用 `console.log`，以及把使用者資料與權限印到 console 的警告；
  錯誤仍以 `console.error` / `console.warn` 記錄。
- **DualAxisComboChart 拆分**（行為不變）：原本 3,340 行的單一檔案拆成元件本身（props、狀態、生命週期、主渲染循環，約 790 行）
  與 `charts/composables/dualAxis/` 下的模組 —— `useBrushZoom`（框選、重設）、`useAxisDrag`（拖曳座標軸）、
  `useWheelZoom`（滾輪縮放、中鍵平移）、`useLargeData`（Canvas 與命中測試）、`useHighlight`（連動高亮）、
  `useCrosshair`（十字線）、`useTooltip`、`useLayerRenderers`（長條、堆疊、折線、散點、參考線）、
  `useFrameRenderers`（網格、座標軸、標題、圖例），共用狀態由 `context.ts` 的 `DualAxisContext` 傳入。
  程式本體逐段搬移、沒有改寫；文件站 21 張圖的截圖與 18 個互動情境（hover、滾輪縮放、中鍵平移、框選、拖曳軸、重設）
  拆分前後逐位元組相同。新增對外型別 `DualAxisComboChartProps`。
- 內部整理（行為不變）：localStorage 的安全讀寫收斂到 `shared/safeStorage.ts`（ChptTable、ChptCommandPalette、
  ChptDashboardGrid、useDarkMode 原本各寫一份 try/catch）；四張圖表各自的滾輪修飾鍵判斷收斂為 `wheelModifierPressed()`。
- 文件站在 DocLayout 掛一份全域 ChptToast（原本各頁自己掛，同一則提示可能出現兩次）；文件示範的事件回饋從 `console.log` 改為 toast。
- 組件庫、文件頁與測試的 lint 警告清零（ChptButton 的 `class` 預設值、ChptCodeBlock `tip` 的 v-html 加上說明）。
- `npm run check:i18n`：用 Vue 與 TypeScript 的 AST 掃描組件庫裡寫死的中文介面文字（含 template 運算式），
  已加入 `verify` 與 CI。確定是資料（例如 Excel 自動填滿要辨識的「星期一」）時以 `i18n-ignore` 註解標註。
- 測試：zhTW / enUS 的欄位與函式參數必須一致、enUS 不得含中文、切換 enUS 後元件文字正確。

- `npm run check:boundary`：組件庫內部不再允許任何 `@/` 別名（含 `@/components/library` 與 `@/design`），一律用相對路徑 ——
  組件庫要打包給其他 repo 安裝，別名在使用端會解析失敗。應用程式端照樣用 `@/components/library`。（#44）
- `npm run check:doc-api`：文件 API 表列的 props / events / 插槽 / 方法必須是元件真的有的。（#23）
- `npm run check:docs` 會擋下沒有路由連到的孤兒文件頁。（#23）
- 對外 API 測試：子入口的元件與對外型別都必須能從正式入口取得。（#21、#22）
- 文件補齊：所有有 props / events 的公開元件都有 API 表（原本 18 個元件沒有任何表，例如 EnterprisePareto、
  GerberViewer、PcbLayout、ChptExcelExporter / Uploader）；`check:doc-api` 改為雙向，漏寫也會擋。

## 2026-09

組件庫重構至 `@/components/library` 後的第一輪整理（#2–#13）。重點：

- 全庫 TypeScript 化；legacy 元件收斂為轉發給 canonical `Chpt*` 的薄包裝（預定下一個主要版本移除）
- 深色模式真正生效：語意色接上 CSS 變數，遷移全庫寫死的淺色，並加 CI 檢查
- 新增 Form / FormItem、Upload、Tree、Popover、Autocomplete、Cascader、Transfer、Rate、ColorPicker、Calendar、
  Menu、TimePicker、TreeSelect、Image / ImageViewer、Anchor、BackTop、Notification、ConfigProvider 等元件
- ChptExcelEditor 對齊 Office Excel（數字格式、排序、合併、鍵盤操作），公式引擎改為語法樹、支援跨工作表
- 建置：宣告 `sideEffects`，初始載入 gzip 減少 389 kB；拆包與無障礙（axe）修正
