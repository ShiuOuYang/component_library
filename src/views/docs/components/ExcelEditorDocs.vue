<template>
  <div class="w-full px-8 py-12">
    <div class="mb-12">
      <div class="flex items-center space-x-4 mb-4">
        <span class="text-3xl">📑</span>
        <h1 class="text-4xl font-bold text-content-primary">Excel 編輯器</h1>
      </div>
      <p class="text-content-secondary text-lg max-w-4xl">
        ChptExcelEditor — 仿原生 Excel 的試算表元件：多工作表、就地編輯、公式引擎、
        格式化、合併儲存格、尋找取代、複製貼上、復原重做，並可匯出 <code>.xlsx</code>。
      </p>
    </div>

    <!-- ============ 主要示範 ============ -->
    <section id="excel-demo" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">完整試算表示範</h2>
      <p class="text-sm text-content-secondary mb-4">
        <strong>使用時機：</strong>需要在網頁內直接編輯表格資料（如報表填寫、資料匯入前檢核）。
        <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptExcelEditor } from '@/components/library/excel'</code>
      </p>

      <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light mb-4">
        <ChptExcelEditor
          ref="editorRef"
          default-filename="銷售報表"
          default-sheet-name="銷售"
          @export-complete="handleExport"
        />
      </div>

      <div class="mt-6">
        <ChptCodeBlock :code="editorSample" />
      </div>

      <ApiTable of="ChptExcelEditor" title="Props" :rows="editorProps" />
      <ApiTable of="ChptExcelEditor" title="Events" :rows="editorEvents" />
      <ApiTable of="ChptExcelEditor" title="Expose（ref）" :rows="editorExpose" />

      <p class="text-sm text-content-secondary mt-4">
        <strong>注意：</strong>範例提供工具列與工作表頁籤；資料可經 <code>v-model</code> 或
        <code>ref.getData()</code> 取得，匯出功能直接輸出 <code>.xlsx</code> 檔。
      </p>
    </section>

    <!-- ============ 放進自己的資料 ============ -->
    <section id="excel-data" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">放進自己的資料</h2>
        <p class="text-sm text-content-secondary mb-2">
          <code>v-model</code> 的每一筆是一列，鍵是<strong>欄名</strong>：第一欄 <code>A</code>、第二欄 <code>B</code>，超過 26 欄接著是 <code>AA</code>、<code>AB</code>。後端給的 <code>lot</code>、<code>qty</code> 要先換成欄名；沒換的不會顯示，開發時會在主控台列出是哪幾個鍵。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          資料比 <code>row-count</code> 多時全部都在，下面再多一列空的可以接著打。超過 100 列時只畫看得到的附近那幾十列，兩千列照樣馬上打開、打字、復原。
        </p>

        <div class="mb-3 flex flex-wrap items-center gap-2 text-sm text-content-secondary">
          <ChptButton size="sm" is-outline color="secondary" data-excel-rows="20" @click="lots = toSheet(makeLots(20))">放 20 筆</ChptButton>
          <ChptButton size="sm" is-outline color="secondary" data-excel-rows="2000" @click="lots = toSheet(makeLots(2000))">放 2,000 筆</ChptButton>
          <ChptButton size="sm" is-outline color="secondary" data-excel-find-demo @click="lotsRef.find('PCB-B220')">找 PCB-B220</ChptButton>
          <ChptButton size="sm" is-outline color="secondary" data-excel-goto-demo @click="lotsRef.goTo(`A${lots.length}`)">跳到最後一筆</ChptButton>
          <span role="status">現在 {{ (lots.length - 1).toLocaleString() }} 筆，不良合計 {{ ngTotal.toLocaleString() }} 片</span>
        </div>
        <ChptExcelEditor ref="lotsRef" v-model="lots" default-filename="批號不良" :col-count="8" :show-sheet-tabs="false" />

        <div class="mt-6">
          <ChptCodeBlock :code="dataSample" />
        </div>
      </DocLazy>
    </section>

    <!-- ============ 功能特色 ============ -->
    <section id="excel-features" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">功能特色</h2>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">📑 多工作表</p>
            <p class="text-xs text-content-secondary">可新增、重新命名、複製、換順序、刪除工作表，底部頁籤切換。這些都算一步，按 <code>Ctrl+Z</code> 復原；按 × 刪掉時，右下角也有「復原」，公式一起回來。換回看過的工作表，選到哪裡、捲到哪裡都跟離開時一樣。名稱打了 <code>2026/01</code> 這種 Excel 不收的，會換成收得下的，匯出才不會失敗。</p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">🧮 公式引擎與提示</p>
            <p class="text-xs text-content-secondary">
              約 100 個函式：彙總（<code>SUM</code>／<code>SUMIFS</code>／<code>AVERAGEIF</code>…）、查找（<code>VLOOKUP</code>／<code>XLOOKUP</code>／<code>INDEX</code>+<code>MATCH</code>）、
              邏輯、文字、日期。型別轉換與錯誤值傳遞照 Excel。
              輸入 <code>=</code> 自動完成函式、<code>(</code> 後顯示<strong>參數提示</strong>，或點「fx」開啟函式面板。打的比格子長時，編輯框往右長，看得到整條公式。
            </p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light" data-excel-typed-card>
            <p class="font-semibold text-content-primary mb-1">🔢 打什麼就認得什麼</p>
            <p class="text-xs text-content-secondary">
              <code>1,234</code>、<code>12.5%</code>、<code>NT$500</code>、<code>2026/2/1</code>、<code>8:30</code> 都是數字：算得出來、比得出大小，顯示照打的。<code>00123</code> 拿去加總是 123，接成文字、帶到別格還是 <code>00123</code>。超過 15 位的條碼照文字比，一位都不會變。<code>3/4</code>、<code>100元</code> 這種是文字。
              第一列打著日期的欄，加總、取最大時不算那個日期（Excel 會把它當成四萬多加進去）。
            </p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">➕ 一鍵加總</p>
            <p class="text-xs text-content-secondary">
              選好放結果的那一格，按 Σ 或 <code>Alt+=</code>，上面（沒有的話是左邊）連著的數字就帶進來、框起來；再按一次或按 <code>Enter</code> 收下，不對的話拖別的範圍換掉。選了一塊的，每一欄、每一列的結果直接寫在空著的那一列、那一欄，算一步。小計加過的不會再加一次。用「fx」選 <code>AVERAGE</code>、<code>MAX</code> 這些也一樣。結果照那些數字的格式顯示：金額有千分位，工時加起來是 40:00。
            </p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">📊 選起來就看得到</p>
            <p class="text-xs text-content-secondary">選了好幾格，下面就有平均值、項目個數、加總，按一下複製。跟 <code>=SUM()</code> 看的一樣；裡面有錯誤值時，說有幾格。要看最大、最小，或都不要，用 <code>summary</code>。</p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">📍 跳到某一格</p>
            <p class="text-xs text-content-secondary">在左上角的名稱框打 <code>B200</code>、<code>A1:C20</code>、<code>D:D</code>、<code>銷售!A1</code>，按 <code>Enter</code> 就到了，也選起來了。按 <code>Ctrl+G</code> 跳到名稱框。用程式是 <code>ref.goTo('B200')</code>。</p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">🎯 點格子帶入位址</p>
            <p class="text-xs text-content-secondary">
              打到 <code>=</code>、<code>(</code>、<code>,</code>、<code>+</code> 這些後面，點一格就放進公式，再點別格是換掉。拖過去是範圍，按著 <code>Shift</code> 點是連過去，按著 <code>Ctrl</code> 點是再加一個；點標題是整欄、整列，也可以點別張工作表的。鍵盤是方向鍵，按 <code>F2</code> 換成移動游標；<code>F4</code> 切換 <code>$</code>。公式用到的格子用不同的顏色框出來，點一下公式列就看得到。少打的右括號會補上，全形的括號、逗號換成半形。
            </p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light" data-excel-menu-card>
            <p class="font-semibold text-content-primary mb-1">🗂️ 右鍵選單</p>
            <p class="text-xs text-content-secondary">
              在格子、標題、工作表頁籤上按右鍵：剪下、複製、貼上、只貼上值、插入、刪除、清除內容或格式、排序、合併、凍結；頁籤上是改名、複製、換順序。按在選好的範圍裡，就是對整個範圍；選了整欄只有欄的，選了整列只有列的，還可以插在右邊、下面。鍵盤是 <code>Shift+F10</code> 或選單鍵，手指是按住不放。要用自己的選單，寫 <code>:context-menu="false"</code>，在外面包一層 <code>ChptContextMenu</code>。
            </p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light" data-excel-sort-card>
            <p class="font-semibold text-content-primary mb-1">↕️ 排序</p>
            <p class="text-xs text-content-secondary">
              點那一欄的任一格或欄名，按工具列的 <code>A↑</code>、<code>A↓</code>：整列一起動，標題和最後的合計留在原位，空白的在最後面，手打的日期、時間照先後。排完會說排了第幾列到第幾列；標題是看內容猜的，猜錯了按旁邊的按鈕換過來。每組有小計的，點哪一組就排哪一組。只想動幾欄，就選那幾欄。
            </p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">🎨 格式化工具列</p>
            <p class="text-xs text-content-secondary">粗體／斜體／底線、對齊、插入／刪除列欄、合併儲存格。</p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">🔍 尋找與取代</p>
            <p class="text-xs text-content-secondary">
              <code>Ctrl+F</code> 尋找、<code>Ctrl+H</code> 取代，或按工具列的 🔍。邊打邊標出來、走到第一格，<code>Enter</code> 下一格、<code>Shift+Enter</code> 上一格。
              不分大小寫、全形半形，<code>*</code> 和 <code>?</code> 就是那個字；選了好幾格時只找裡面的。公式找的是結果，按「公式」才找公式本身；公式的結果換不掉，會說有幾格沒換。全部取代算一步，按一次復原就回來。
            </p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">↔️ 欄寬、列高</p>
            <p class="text-xs text-content-secondary">
              沒調過的欄照內容撐開。拖標題的邊調整，選了好幾整欄就一起調；比內容窄時後面切掉、看得到「…」。雙擊標題的邊恢復成照內容。用手指時先點標題選起來，再拖邊上的短線。鍵盤是 <code>Alt+Shift+方向鍵</code> 調整、<code>Alt+Shift+0</code> 恢復。
            </p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">✍️ 直接打中文</p>
            <p class="text-xs text-content-secondary">選好格子就能打，注音、拼音的第一個鍵就開始選字，不用先點兩下或按 <code>F2</code>；取消選字的話，原本的內容還在。用手指時點一下是選取，點兩下才打字、跳出螢幕鍵盤。</p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">⌨️ 鍵盤捷徑</p>
            <p class="text-xs text-content-secondary">方向鍵移動、<code>Home</code> 到第一欄、<code>End</code> 到有資料的最後一欄、Enter／Tab、<code>F2</code> 編輯、<code>Delete</code> 清除、<code>Ctrl+Z/Y/C/X/V/B/I/U</code>、<code>Ctrl+Shift+V</code> 只貼上值、<code>Ctrl+F/H/G</code>、<code>Alt+=</code>、<code>Shift+F10</code> 右鍵選單。公式列打完按 <code>Enter</code> 也是往下一格。工具列按 Tab 只停一次，用 ← → 選按鈕。在表格裡按 <code>Esc</code> 再按 Tab，焦點會離開表格到下一個東西；有虛線框時，第一下先收起框。</p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">🪟 放在頁面、對話框裡</p>
            <p class="text-xs text-content-secondary">表格用到的鍵（打字、方向鍵、<code>Ctrl+Z</code>）不會觸發頁面的快捷鍵，<code>F9</code>、<code>Ctrl+S</code> 這些照舊。在對話框裡，第一下 <code>Esc</code> 是準備離開表格，按 Tab 就到下面的按鈕，再按一次才關對話框。走到哪一格，螢幕閱讀器就唸「B3，LOT-12」，唯讀的也會。</p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">🖱️ 範圍選取／拖曳多選</p>
            <p class="text-xs text-content-secondary">拖曳多選矩形範圍，拖到邊緣會自己捲；拖曳右下角綠色把手往四個方向填滿，雙擊它就往下填到旁邊那一欄的最後一筆：日期一天一天，跨月、跨年都對；選了兩格照它們的間隔，月底接月底；條碼一號一號，金額只選一格是照抄。點列／欄標題選取整列欄，拖過去、按著 <code>Shift</code> 點別的標題連著選好幾欄。用手指時直接滑是捲動，按住一下再拖是選取範圍，拖綠色把手是填滿。</p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">📋 複製選取範圍</p>
            <p class="text-xs text-content-secondary">複製的那一塊用虛線框起來，按 <code>Esc</code> 收起來。複製單格後多選貼上會自動<strong>填滿整個範圍</strong>；貼上之後選起來，看得到貼到哪裡；合併的格子貼過去也是合併的，整欄、整列連寬度、高度一起。同時寫入<strong>系統剪貼簿</strong>（TSV＋HTML），可貼到 Excel／Word，也支援 <code>Ctrl+V</code> 貼入，http 的網站也可以。<code>Ctrl+Shift+V</code> 或選單的「只貼上值」，貼的是複製當時算好的結果，格式照貼到的那一格。瀏覽器不讓網頁讀剪貼簿時，按「貼上」會請使用者自己按 <code>Ctrl+V</code>，不會拿之前複製的來貼。</p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light" data-excel-cut-card>
            <p class="font-semibold text-content-primary mb-1">✂️ 剪下、插到別的列中間</p>
            <p class="text-xs text-content-secondary">剪下再貼上是<strong>搬過去</strong>：貼上之前原本的還在，按 <code>Esc</code> 就不剪了；搬走的公式不變，指向它的公式跟著過去，別張工作表的也是。算一步，按一次 <code>Ctrl+Z</code> 就回來。複製、剪下整列之後，到要插入的那一列按右鍵，選「在上方插入剪下的 3 列」，原本的往下推，不會被蓋掉；整欄也可以。</p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">📅 日期與時間</p>
            <p class="text-xs text-content-secondary">
              <code>TODAY</code>／<code>NOW</code>／<code>DATE</code>／<code>EDATE</code>／<code>EOMONTH</code>／<code>DATEDIF</code>／<code>NETWORKDAYS</code>／<code>WORKDAY</code>／<code>WEEKDAY</code>…
              手打的 <code>2026/2/1</code>、<code>2026-02-01</code>、<code>2026年2月1日</code> 就是日期：<code>=IF(A2&lt;TODAY(),"逾期","")</code>、<code>=A2+7</code>、<code>=MAX(A:A)</code> 直接用，結果照打的寫法顯示；<code>=B1-A1</code> 就是相差天數。
              時間也是：下班減上班是 <code>9:15</code>，加起來超過一天的是 <code>40:00</code>，乘 24 是幾小時。數字格式選單也有日期、時間格式；自己套格式時，加起來超過一天的用「累計時數」，40 小時才不會變成 16:00。
            </p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">🔗 跨工作表參照</p>
            <p class="text-xs text-content-secondary">
              <code>=SUM(Sheet1!B2:B10)</code>、<code>='Q1 Data'!A1</code>，整欄、整列是 <code>Sheet1!B:B</code>、<code>Sheet1!2:2</code>。在 Sheet1 插入 / 刪除列欄時，別張表指向它的參照會跟著移動（復原也一起還原）；
              工作表改名時所有公式跟著改名，刪除工作表則指向它的參照變成 <code>#REF!</code>。
            </p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">📤 匯出 .xlsx</p>
            <p class="text-xs text-content-secondary">檔案裡的跟畫面上一樣：<code>1,234</code>、<code>2026/2/1</code> 是真的數字、日期，可以接著算；<code>00123</code>、條碼不會變成別的；公式也在，改了數字會重算。樣式、合併儲存格、欄寬、列高都保留，多工作表一次匯出。</p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">📏 上千列</p>
            <p class="text-xs text-content-secondary">
              只畫看得到的附近，欄寬不會跟著捲動忽寬忽窄。列印時會先把全部的列畫出來（兩千列要等一兩秒），印完就收起來。<code>Ctrl+F</code> 是編輯器自己的尋找，沒畫出來的也找得到；在尋找列裡再按一次，才是瀏覽器的搜尋。
            </p>
          </div>
        </div>
      </DocLazy>
    </section>

    <!-- ============ 匯出 / 匯入按鈕 ============ -->
    <section id="excel-io" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptExcelExporter / ChptExcelUploader</h2>
        <p class="text-sm text-content-secondary mb-4">
          不需要編輯器、只要「把表格資料匯出成 .xlsx」或「讓使用者上傳 Excel 讀成資料」時，用這兩顆按鈕。
          匯出前可以勾要哪些欄位，按住 Shift 勾一整段。上傳器在解析前會檢查檔案簽章：把 .txt 改名成 .xlsx 會送出 error，而不是一份空資料。
        </p>
        <ApiTable of="ChptExcelExporter" title="ChptExcelExporter Props" :rows="exporterProps" />
        <ApiTable of="ChptExcelExporter" title="ChptExcelExporter Events" :rows="exporterEvents" />
        <ApiTable of="ChptExcelUploader" title="ChptExcelUploader Props" :rows="uploaderProps" />
        <ApiTable of="ChptExcelUploader" title="ChptExcelUploader Events" :rows="uploaderEvents" />
      </DocLazy>
    </section>

    <!-- ============ ChptImportWizard ============ -->
    <section id="chpt-import-wizard" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptImportWizard 匯入精靈</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>讓使用者用 Excel / CSV 批次建立資料：工單、料號主檔、人員名單、保養計畫。
          比單純的上傳按鈕多了三件事：<strong>對應欄位</strong>（檔案標題和系統欄位不一樣也能匯）、<strong>匯入前先檢查</strong>（錯誤標在哪一列哪一格，和 Excel 的列號對得上）、
          <strong>決定錯誤怎麼處理</strong>（回去改檔案，或略過有問題的列）。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptImportWizard } from '@/components/library'</code>
        </p>

        <div class="mb-3 flex flex-wrap items-center gap-2 text-sm text-content-secondary">
          <span>沒有檔案？用範例試試：</span>
          <ChptButton size="sm" is-outline color="secondary" data-import-sample="ok" @click="loadSample(false)">正確的檔案</ChptButton>
          <ChptButton size="sm" is-outline color="secondary" data-import-sample="bad" @click="loadSample(true)">有錯誤的檔案</ChptButton>
        </div>
        <ChptImportWizard ref="wizardRef" :fields="importFields" :submit="fakeImport" template-name="工單匯入範本" @complete="onImported" />

        <div class="mt-6">
          <ChptCodeBlock :code="importSample" />
        </div>

        <ApiTable of="ChptImportWizard" title="Props" :rows="importProps" />
        <ApiTable of="-" title="欄位定義（ImportField）" :rows="importFieldApi" />
        <ApiTable of="ChptImportWizard" title="Events" :rows="importEvents" />
        <ApiTable of="ChptImportWizard" title="Slots" :rows="importSlots" />
        <ApiTable of="ChptImportWizard" title="方法（ref）" :rows="importExpose" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>前端檢查是為了讓使用者在送出前就看到問題，<strong>後端仍要再檢查一次</strong>（例如工單號是否已存在）；
          後端回傳錯誤時，在 <code>submit</code> 裡丟出 <code>Error</code>，訊息會顯示在精靈裡、使用者可以重試。
          CSV 會自動判斷 UTF-8 / Big5 與 , ; Tab 分隔；Excel 的日期儲存格會轉成 <code>YYYY-MM-DD</code>。
          資料一次在瀏覽器裡處理，上萬筆以上請改走後端批次匯入。
        </p>
      </DocLazy>
    </section>
  </div>
</template>

<script setup>
import DocLazy from './_DocLazy.vue'
import { computed, ref, shallowRef } from 'vue'
import { ChptExcelEditor, ChptCodeBlock } from '@/components/library'
import { ChptImportWizard, ChptButton } from '@/components/library'
import ApiTable from './_ApiTable.vue'
import { useToast } from '@/components/library'

/** 文件示範的事件回饋（DocLayout 掛了全域 ChptToast） */
const toast = useToast()

const editorRef = ref(null)

function handleExport(payload) {
  toast.success(`匯出完成：${payload.filename}`)
}

// ---- 程式碼範例（字串，避免模板解析） ----
const editorSample = `<ChptExcelEditor
  ref="editorRef"
  default-filename="銷售報表"
  default-sheet-name="銷售"
  @export-complete="handleExport"
/>`

// ---- 放進自己的資料 ----
const makeLots = (n) =>
  Array.from({ length: n }, (_, i) => ({ lot: `LOT-${String(26120001 + i)}`, part: ['PCB-A100', 'PCB-B220', 'PCB-C330'][i % 3], qty: 500 + ((i * 37) % 400), ng: (i * 7) % 23 }))
const toSheet = (rows) => [
  { A: '批號', B: '料號', C: '投入', D: '不良', E: '不良率 %' },
  ...rows.map(({ lot, part, qty, ng }, i) => ({ A: lot, B: part, C: qty, D: ng, E: `=ROUND(D${i + 2}/C${i + 2}*100,2)` })),
]
const lots = shallowRef(toSheet(makeLots(20)))
const lotsRef = ref(null)
const ngTotal = computed(() => lots.value.slice(1).reduce((sum, { D }) => sum + (Number(D) || 0), 0))
const dataSample = `<ChptExcelEditor v-model="sheet" />

// 一筆是一列，鍵是欄名；字串以 = 開頭的是公式
const toSheet = (rows) => [
  { A: '批號', B: '料號', C: '投入', D: '不良', E: '不良率 %' },
  ...rows.map((r, i) => {
    const n = i + 2   // 第 1 列是標題
    return { A: r.lot, B: r.part, C: r.qty, D: r.ng, E: '=ROUND(D' + n + '/C' + n + '*100,2)' }
  }),
]
// 存檔時換回來；公式在這裡已經是算好的結果
const toLots = (sheet) =>
  sheet.slice(1).map(({ A, B, C, D }) => ({ lot: A, part: B, qty: C, ng: D }))

const sheet = shallowRef([])
onMounted(async () => { sheet.value = toSheet(await api.getLots()) })
const save = () => api.saveLots(toLots(sheet.value))`

// ---- API 資料（依元件使用方式整理，細節以元件為準） ----
const exporterProps = [
  { name: 'data', type: 'Record<string, unknown>[]', def: '[]', desc: '要匯出的資料（已格式化好的值）' },
  { name: 'columns', type: 'ExcelExporterColumn[]', def: '[]', desc: '欄位 { key, title? }，決定匯出哪些欄與順序；沒給時用 data 第一列的所有鍵' },
  { name: 'cellStyles', type: 'ExcelExporterCellStyle[]', def: '[]', desc: '個別儲存格樣式 { row, col, style }' },
  { name: 'defaultFilename / defaultSheetName', type: 'string', def: "'WIP_Report' / 'WIP_Data'", desc: '預設檔名與工作表名稱' },
  { name: 'showOptions', type: 'boolean', def: 'false', desc: '按下時先開設定視窗（檔名、工作表名稱），否則直接匯出' },
  { name: 'buttonLabel / buttonClass', type: 'string', def: "'匯出 Excel' / ''", desc: '按鈕文字與額外 class' },
  { name: 'size', type: "'xs' | 'sm' | 'md' | 'lg'", def: "'sm'", desc: '按鈕尺寸' },
  { name: 'variant', type: "'green' | 'blue' | 'primary' | 'outline' | 'soft'", def: "'green'", desc: '按鈕樣式' },
]
const exporterEvents = [
  { name: 'export-start', params: '—', desc: '開始匯出' },
  { name: 'export-complete', params: '{ filename, recordCount }', desc: '匯出完成' },
  { name: 'export-error', params: '(error)', desc: '匯出失敗' },
]
const uploaderProps = [
  { name: 'label / loadingText', type: 'string', def: "'匯入 Excel' / '上傳中...'", desc: '按鈕文字與讀檔中的文字' },
  { name: 'inputId', type: 'string', def: "'excel-upload'", desc: '內部 file input 的 id；同一頁有多個上傳器時要各自不同' },
  { name: 'size', type: "'sm' | 'md'", def: "'sm'", desc: '尺寸' },
  { name: 'variant', type: "'solid-green' | 'solid-blue' | 'solid-red' | 'outline-gray' | 'soft-blue' | 'ghost' | 'primary'", def: "'solid-green'", desc: '按鈕樣式' },
  { name: 'customClass', type: 'string', def: "''", desc: '額外 class' },
  { name: 'showFileName', type: 'boolean', def: 'false', desc: '在按鈕旁顯示上傳的檔名' },
]
const uploaderEvents = [
  { name: 'data-loaded', params: '(rows: unknown[])', desc: '讀到第一張工作表的資料列' },
  { name: 'upload-start / upload-success', params: '—', desc: '開始讀檔／讀檔成功' },
  { name: 'upload-error / error', params: '(error) / (message: string)', desc: '讀檔失敗（含檔案不是 Excel）；兩個事件同時發，error 帶可顯示給使用者的訊息' },
]

// ---- ChptImportWizard ----
const wizardRef = ref(null)
const importFields = [
  { key: 'orderNo', label: '工單號', required: true, unique: true, aliases: ['Order No', 'WO'], example: 'WO-24050001' },
  { key: 'partNo', label: '料號', required: true, example: 'PCB-A100' },
  { key: 'line', label: '產線', options: ['SMT-1', 'SMT-2', 'DIP-1'], example: 'SMT-1' },
  { key: 'qty', label: '數量', type: 'integer', required: true, example: '500', validate: (v) => v > 0 || '數量要大於 0' },
  { key: 'due', label: '交期', type: 'date', example: '2024-05-31' },
  { key: 'rush', label: '急單', type: 'boolean', example: '否' },
]
const sampleOk = `工單號,料號,產線,數量,交期,急單
WO-24050001,PCB-A100,SMT-1,500,2024/5/31,否
WO-24050002,PCB-A100,SMT-2,"1,200",2024-06-03,是
WO-24050003,PCB-B220,DIP-1,80,2024-06-05,否`
const sampleBad = `Order No,料號,產線,數量,交期,急單,備註
WO-24050001,PCB-A100,SMT-1,500,2024/5/31,否,
WO-24050002,,SMT-3,1200,2024-06-31,是,料號漏填
WO-24050001,PCB-B220,DIP-1,-5,2024-06-05,否,重複工單
WO-24050004,PCB-C330,SMT-2,300,,maybe,
WO-24050005,PCB-C330,smt-2,120.5,2024-06-10,否,`
function loadSample(bad) {
  wizardRef.value?.reset()
  wizardRef.value?.loadFile(new File([bad ? sampleBad : sampleOk], bad ? '工單_有錯誤.csv' : '工單.csv', { type: 'text/csv' }))
}
const fakeImport = (rows) => new Promise((resolve) => setTimeout(() => resolve(rows), 600))
function onImported(summary) {
  toast.success(`已匯入 ${summary.imported} 筆`)
}
const importSample = `<ChptImportWizard :fields="fields" :submit="importOrders" @complete="reload" />

const fields = [
  { key: 'orderNo', label: '工單號', required: true, unique: true, aliases: ['Order No'] },
  { key: 'line', label: '產線', options: ['SMT-1', 'SMT-2'] },
  { key: 'qty', label: '數量', type: 'integer', required: true, validate: (v) => v > 0 || '數量要大於 0' },
  { key: 'due', label: '交期', type: 'date' },
]
// rows：[{ orderNo: 'WO-1', line: 'SMT-1', qty: 500, due: '2024-05-31' }, ...]
async function importOrders(rows) {
  const res = await api.importOrders(rows)
  if (res.failed.length) throw new Error(\`\${res.failed.length} 筆工單號已存在\`)
}`
const importProps = [
  { name: 'fields', type: 'ImportField[]', def: '—', desc: '要匯入的欄位（見下表）' },
  { name: 'submit', type: '(rows, ctx) => Promise | void', def: '—', desc: '實際匯入；等它完成才到「完成」，丟出錯誤會顯示訊息並可重試。沒給時發出 import 事件' },
  { name: 'accept', type: 'string', def: "'.csv,.tsv,.txt,.xlsx,.xls'", desc: '檔案選擇器的類型' },
  { name: 'maxRows', type: 'number', def: '10000', desc: '最多幾筆資料' },
  { name: 'maxSize', type: 'number', def: '10 MB', desc: '檔案大小上限（bytes）' },
  { name: 'encoding', type: 'string', def: "'auto'", desc: "CSV 編碼；'auto' 先試 UTF-8，失敗用 Big5" },
  { name: 'previewLimit', type: 'number', def: '200', desc: '檢查步驟最多顯示幾筆（全部都會檢查）' },
  { name: 'allowSkipInvalid', type: 'boolean', def: 'true', desc: '有錯誤時可勾選「略過有問題的，只匯入正確的」' },
  { name: 'templateName', type: 'string', def: "'匯入範本'", desc: '範本檔名；空字串不顯示「下載範本」' },
]
const importFieldApi = [
  { name: 'key / label', type: 'string', def: '—', desc: '資料屬性名稱 / 顯示名稱（也是範本標題）' },
  { name: 'required', type: 'boolean', def: 'false', desc: '必填：沒對應不能下一步，空白的列標錯' },
  { name: 'type', type: "'string' | 'number' | 'integer' | 'date' | 'boolean'", def: "'string'", desc: '轉型：數字可有千分位；日期轉成 YYYY-MM-DD；布林接受 是 / 否、true / false、1 / 0、y / n' },
  { name: 'aliases', type: 'string[]', def: '—', desc: '檔案標題的其他寫法（自動對應用，不分大小寫、忽略空白與底線）' },
  { name: 'options', type: 'string[]', def: '—', desc: '只能是這些值（不分大小寫，轉成這裡的寫法）' },
  { name: 'unique', type: 'boolean', def: 'false', desc: '同一個檔案裡不能重複' },
  { name: 'example', type: 'string', def: '—', desc: '範本裡的範例值' },
  { name: 'validate', type: '(value, row) => string | boolean', def: '—', desc: '自訂檢查，回傳錯誤訊息或 false；row 是整列轉好的值' },
]
const importEvents = [
  { name: 'import', params: '(rows, { fileName, total, skipped })', desc: '沒有 submit 時，按下匯入發出' },
  { name: 'complete', params: '({ fileName, imported, skipped })', desc: '匯入完成' },
]
const importSlots = [{ name: 'done', params: '{ summary }', desc: '完成畫面的額外內容（例如「前往工單清單」）' }]
const importExpose = [
  { name: 'loadFile(file)', params: '(file: File) => Promise<boolean>', desc: '用程式載入檔案（例如從別處拖進來的檔案）' },
  { name: 'reset()', params: '—', desc: '回到第一步' },
]

const editorProps = [
  { name: 'modelValue', type: 'Record<string, unknown>[]', def: '[]', desc: '目前工作表的值（v-model）。依列位置對應：第 i 個元素就是第 i+1 列，中間的空白列是 {}；每列以欄名 A、B… 為鍵（不是欄名的鍵不會顯示）。手打的是照打的文字（1,234、2026/2/1），公式是計算結果，算出來的日期是 Excel 的序號（46054 是 2026/2/1）。父層換成新資料或傳 [] 時，編輯器會跟著換並清空復原紀錄；把編輯器送出的值原樣（或同內容的複本）傳回則不會重載。公式、格式、合併儲存格、其他工作表不在這裡，要完整保存請用匯出' },
  { name: 'showToolbar', type: 'boolean', def: 'true', desc: '顯示格式化工具列' },
  { name: 'showSheetTabs', type: 'boolean', def: 'true', desc: '顯示工作表頁籤' },
  { name: 'rowCount / colCount', type: 'number', def: '25 / 26', desc: '至少幾列、幾欄。資料比較多、貼上或填充超出去時自己變多' },
  { name: 'editable', type: 'boolean', def: 'true', desc: '是否可編輯；false 時仍可選取範圍、複製、切換工作表' },
  { name: 'enableFormula', type: 'boolean', def: 'true', desc: '是否啟用公式；false 時照原樣顯示 =A1+B1' },
  { name: 'contextMenu', type: 'boolean', def: 'true', desc: '右鍵選單：格子、標題、工作表頁籤；手指長按、Shift + F10 也打得開。false 時照瀏覽器的，或在外面包一層自己的 ChptContextMenu' },
  { name: 'summary', type: "boolean | ('average' | 'count' | 'numbers' | 'min' | 'max' | 'sum')[]", def: '—', desc: "選好幾格時，下面顯示哪些：true 是平均值、項目個數、加總；給陣列就照那個順序，另外還有最大值、最小值、數字個數；false 不顯示。沒寫的話，工具列和頁籤有一個在就顯示。陣列的型別是 ExcelSummary[]" },
  { name: 'defaultFilename', type: 'string', def: "'Excel_Editor'", desc: '匯出預設檔名' },
  { name: 'defaultSheetName', type: 'string', def: "'Sheet1'", desc: '第一個工作表名稱' },
]
const editorEvents = [
  { name: 'update:modelValue', params: '(data)', desc: '資料變更（v-model）；公式送出的是計算結果' },
  { name: 'cell-change', params: "({ ref: 'B3', value })", desc: '打完一格（格子裡或公式列）；公式的 value 是原式。貼上、清除、取代、復原只發 update:modelValue' },
  { name: 'selection-change', params: "({ start: 'A1', end: 'C5', range: 'A1:C5' })", desc: '選取範圍變更；切換工作表也會發' },
  { name: 'sheet-add / sheet-remove', params: '({ name })', desc: '新增（複製一張也是）／移除工作表；復原、重做讓工作表出現或不見時也會發' },
  { name: 'export-start / export-complete / export-error', params: '— / ({ filename }) / (error)', desc: '匯出流程事件' },
]
const editorExpose = [
  { name: 'exportExcel()', params: '—', desc: '程式化匯出 .xlsx' },
  { name: 'getData()', params: '—', desc: '目前工作表的值，格式同 modelValue（依列位置、空白列為 {}）' },
  { name: 'getCell(r, c)', params: '(row, col)', desc: '第幾列、第幾欄的值（從 1 起算）；公式是計算結果' },
  { name: 'undo() / redo()', params: '—', desc: '復原／重做；新增、複製、刪除、改名、換位置整張工作表也各算一步' },
  { name: 'addSheet()', params: '—', desc: '新增工作表並切換過去' },
  { name: 'switchSheet(index) / removeSheet(index)', params: '(index: number)', desc: '切換到第幾張、刪除第幾張工作表（從 0 起算）；最後一張不能刪，刪掉的可以 undo()' },
  { name: 'clear()', params: '—', desc: '清空選取範圍的內容，格式留著（跟按 Delete 一樣）' },
  { name: 'find(text?)', params: '(text?: string)', desc: '打開尋找（跟按 Ctrl + F 一樣）；給了文字就直接找，走到第一格' },
  { name: 'goTo(address)', params: '(address: string) => boolean', desc: "跳到 'B200'、'A1:C20'、'D:D'、'銷售!A1'，選起來，焦點也過去；沒有這一格的傳回 false" },
]
</script>
