<template>
  <div class="w-full px-8 py-12">
    <div class="mb-12">
      <div class="flex items-center space-x-4 mb-4">
        <span class="text-3xl">📊</span>
        <h1 class="text-4xl font-bold text-content-primary">資料呈現與過濾</h1>
      </div>
      <p class="text-content-secondary text-lg max-w-4xl">
        ChptTable（通用表格）、ChptFixedTable（固定欄位表格）、ChptPagination（分頁）、
        ChptFilter（過濾選擇）、ChptFilterBar（多欄位過濾橫列）。每個元件都附「Props / Events / Slots」與注意事項。
      </p>
    </div>

    <!-- ============ ChptTable ============ -->
    <section id="chpt-table" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">ChptTable 通用表格</h2>
      <p class="text-sm text-content-secondary mb-4">
        <strong>使用時機：</strong>以 <code>columns</code>＋<code>data</code> 驅動的中型資料表格；
        內建全文搜尋、欄位排序（可多欄）與分頁控制。適合報表／列表的快速呈現。
      </p>
      <p class="text-sm text-content-secondary mb-4">
        <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptTable } from '@/components/library'</code>
      </p>

      <ChptTable
        :columns="tableColumns"
        :data="tableData"
        search-placeholder="輸入關鍵字搜尋..."
        aria-label="員工清單"
        :default-page-size="5"
        pagination-position="bottom"
        pagination-label="基本表格分頁"
        @search="onSearch"
      />

      <div class="mt-6">
        <ChptCodeBlock :code="tableSample" />
      </div>

      <!-- 只列出資料 -->
      <h3 class="mt-10 mb-2 text-lg font-semibold text-content-primary">只列出資料</h3>
      <p class="text-sm text-content-secondary mb-3">
        頁面自己有查詢條件，或資料只有幾筆時，搜尋、分頁、排序可以各自關掉；三個都關就只剩表格，上面那一排也不佔位置。只有某幾欄要排序的，在那一欄寫 <code>sortable: true</code>。
      </p>
      <ChptTable
        :columns="plainColumns"
        :data="tableData"
        :searchable="false"
        :paginated="false"
        :sortable="false"
        aria-label="員工清單（只列出資料）"
      />
      <p class="text-sm text-content-secondary">
        關掉分頁會把每一列都畫出來：資料有幾百筆以上時留著分頁，或改用下面的虛擬捲動。
      </p>
      <div class="mt-4">
        <ChptCodeBlock :code="plainSample" />
      </div>

      <!-- 多層表頭 -->
      <h3 class="mt-10 mb-2 text-lg font-semibold text-content-primary">多層表頭</h3>
      <p class="text-sm text-content-secondary mb-3">
        欄位加上 <code>children</code> 就成為群組欄，標題橫跨底下的欄位；可以一直往下巢狀（這裡「量測結果 → 電阻」是三層）。
        沒有 children 的欄位（序號、判定）自動往下延伸到最後一層。排序與欄寬只在最底層的欄位上；
        欄位設定參考 Vuetify 的 <code>v-data-table</code> headers：<code>align</code>（<code>start</code> / <code>center</code> / <code>end</code>）讓表頭與儲存格一起對齊；
        <code>color</code> 讓整欄（表頭加儲存格）用同一個色系，設在群組上時底下的欄位一起變色 —— 這裡「量測結果」用綠色區分；
        要更細的自訂用 <code>headerProps</code>（這一欄表頭的 class、style…）與 <code>cellProps</code>（每個儲存格的屬性，可以給函式依資料決定，「判定」為 NG 時標紅）。
      </p>
      <ChptTable
        :columns="groupedColumns"
        :data="dutRows"
        :default-page-size="5"
        pagination-label="多層表頭分頁"
        pagination-position="bottom"
      />
      <div class="mt-4">
        <ChptCodeBlock :code="groupedSample" />
      </div>

      <!-- 進階：勾選 / 展開 / 點列 / 欄寬 -->
      <h3 class="mt-10 mb-2 text-lg font-semibold text-content-primary">勾選、展開明細、點列、拖曳欄寬</h3>
      <p class="text-sm text-content-secondary mb-3">
        勾選跨頁保留、已結案的工單不能勾；點 ▸ 展開明細；點整列開啟；拖曳表頭右緣（或 Tab 到把手按 ← →）調整欄寬、雙擊還原。
      </p>
      <p class="text-sm text-content-secondary mb-3">
        按住 <kbd>Shift</kbd> 勾，從上一次勾的到這一列一起勾（上一次是取消的就一起取消）。表頭的全選只勾這一頁；勾滿之後，「已選 N 筆」旁邊多一個「全選 N 筆」，一次勾起其他頁符合搜尋、篩選的。
      </p>
      <ChptTable
        v-model:selected-keys="selectedOrders"
        :columns="orderColumns"
        :data="orders"
        :default-page-size="5"
        pagination-label="工單表格分頁"
        selectable
        resizable
        :is-row-selectable="(row) => row.status !== '已結案'"
        :row-class="(row) => (row.yield < 95 ? 'warning-row' : '')"
        pagination-position="bottom"
        @row-click="(row) => (lastOpened = row.wo)"
      >
        <template #selection-actions="{ rows }">
          <ChptButton size="xs" color="primary" @click="lastBatch = `派工 ${rows.map((r) => r.wo).join('、')}`">批次派工</ChptButton>
        </template>
        <template #cell="{ column, value }">
          <ChptTag v-if="column.key === 'status'" :label="value" :color="statusColor[value]" size="xs" />
          <span v-else-if="column.key === 'yield'" :class="value < 95 ? 'font-semibold text-danger-on-subtle' : ''">{{ value.toFixed(1) }}%</span>
          <template v-else>{{ value }}</template>
        </template>
        <template #expand="{ item }">
          <dl class="grid grid-cols-2 gap-x-8 gap-y-1 text-xs md:grid-cols-4">
            <div><dt class="text-content-tertiary">料號</dt><dd class="font-mono text-content-primary">{{ item.part }}</dd></div>
            <div><dt class="text-content-tertiary">產線</dt><dd class="text-content-primary">{{ item.line }}</dd></div>
            <div><dt class="text-content-tertiary">開工</dt><dd class="text-content-primary">{{ item.start }}</dd></div>
            <div><dt class="text-content-tertiary">備註</dt><dd class="text-content-primary">{{ item.note }}</dd></div>
          </dl>
        </template>
      </ChptTable>
      <p class="text-sm text-content-secondary">
        已選：<span class="font-mono">{{ selectedOrders.join(', ') || '—' }}</span>
        ｜最後點開：<span class="font-mono">{{ lastOpened || '—' }}</span>
        ｜批次動作：<span class="font-mono">{{ lastBatch || '—' }}</span>
      </p>
      <div class="mt-4">
        <ChptCodeBlock :code="tableAdvancedSample" />
      </div>

      <!-- 排序與每一欄的篩選 -->
      <h3 id="column-filters" class="mt-10 mb-2 scroll-mt-24 text-lg font-semibold text-content-primary">排序與每一欄的篩選</h3>
      <p class="text-sm text-content-secondary mb-3">
        排序照看到的內容：<code>1,234</code>、<code>NT$500</code> 照金額，<code>2026/2/1</code> 照日期先後，<code>SMT-2</code> 在 <code>SMT-10</code> 前面，同一天的單號照流水號；沒有資料的不管哪個方向都在最後。整欄是數字、日期還是文字，看全部的資料決定，也可以用 <code>sortType</code> 指定。
      </p>
      <p class="text-sm text-content-secondary mb-3">
        打開 <code>filterable</code>，欄名旁多一個漏斗，按了篩那一欄：文字列出現有的每一個值讓人勾（超過 8 個可以搜尋），數字填最小和最大，日期填從哪天到哪天。勾了、打了馬上看得到結果，不用按確定；正在篩的條件列在表格上方，可以一個一個取消。
      </p>
      <ul class="mb-3 list-disc space-y-1 pl-5 text-sm text-content-secondary">
        <li>清單只列其他條件篩剩的值，旁邊是有幾列，按住 <kbd>Shift</kbd> 可以一次勾一段；代碼要顯示成別的名稱、要固定順序時給 <code>filterOptions</code>（下面的「狀態」）。</li>
        <li>想換一種，在欄位寫 <code>filterable: 'list'</code>、<code>'range'</code> 或 <code>'text'</code>（包含哪些字，下面的「工單」）；不要的寫 <code>false</code>。</li>
        <li>用 <code>v-model:filters</code> 拿到條件、從外面設定，或存起來下次再用；<code>persist-key</code> 只記欄位和欄寬，不記篩選。</li>
      </ul>
      <div class="mb-2 flex flex-wrap gap-2">
        <ChptButton size="sm" is-outline @click="pickFilters = { status: ['hold'], qty: { from: 1000 } }">待料、數量 1,000 以上</ChptButton>
        <ChptButton size="sm" is-outline @click="pickFilters = { due: [null] }">還沒排交期的</ChptButton>
      </div>
      <ChptTable
        v-model:filters="pickFilters"
        filterable
        aria-label="可以篩選的工單"
        pagination-label="可以篩選的工單分頁"
        :columns="pickColumns"
        :data="pickRows"
        :default-page-size="8"
      >
        <template #cell="{ column, value }">
          <ChptTag v-if="column.key === 'status'" size="xs" :color="PICK_STATUS[value].color">{{ PICK_STATUS[value].label }}</ChptTag>
          <template v-else>{{ value ?? '—' }}</template>
        </template>
      </ChptTable>
      <p class="text-sm text-content-secondary">目前的篩選：<span class="font-mono">{{ JSON.stringify(pickFilters) }}</span></p>
      <div class="mt-4">
        <ChptCodeBlock :code="tableFilterSample" />
      </div>

      <!-- 進階：伺服器端 -->
      <h3 class="mt-10 mb-2 text-lg font-semibold text-content-primary">伺服器端分頁 / 排序 / 搜尋 / 篩選</h3>
      <p class="text-sm text-content-secondary mb-3">
        <code>remote</code> 模式下表格不在前端過濾、排序、分頁；任何變動都送出 <code>change</code>（頁碼、每頁筆數、排序、關鍵字、每一欄的篩選），
        交給 API 查詢，<code>data</code> 只放當頁、<code>total</code> 給總筆數。查詢中設 <code>loading</code>，舊資料會留在遮罩下，不會閃成空白。
      </p>
      <p class="text-sm text-content-secondary mb-3">
        前端只有這一頁的資料，列不出全部的值：要勾選的欄位給 <code>filterOptions</code>，沒給的改成打字。數字、日期欄寫上 <code>sortType</code>，還沒有資料時也知道要給範圍。要打字的等打完（離開、按 <kbd>Enter</kbd>）才送，不會每打一個字就查一次。
      </p>
      <ChptTable
        remote
        filterable
        pagination-label="伺服器端表格分頁"
        :columns="remoteColumns"
        :data="remoteRows"
        :total="remoteTotal"
        :loading="remoteLoading"
        :default-page-size="10"
        selectable
        search-placeholder="搜尋序號（Enter）"
        pagination-position="bottom"
        @change="fetchRemote"
      />
      <p class="text-sm text-content-secondary">最後一次查詢：<span class="font-mono">{{ lastQuery }}</span></p>
      <div class="mt-4">
        <ChptCodeBlock :code="tableRemoteSample" />
      </div>

      <!-- 進階：固定欄與合計列 -->
      <h3 class="mt-10 mb-2 text-lg font-semibold text-content-primary">固定欄與合計列</h3>
      <p class="text-sm text-content-secondary mb-3">
        欄位設 <code>fixed: 'start'</code>（或 <code>'end'</code>）就會在橫向捲動時固定在左（右）側，勾選欄、展開欄跟著固定在最左；
        捲動時固定區邊緣有陰影，看得出後面還有內容。欄位設 <code>summary</code>（<code>'sum'</code>、<code>'avg'</code>、<code>'min'</code>、<code>'max'</code>、<code>'count'</code> 或函式）
        就會出現合計列 —— 預設對<strong>篩選後的全部資料</strong>計算（不只這一頁），搜尋時跟著變。
      </p>
      <p class="text-sm text-content-secondary mb-3">
        右上角「欄位」可以勾選要顯示的欄位；加上 <code>persist-key</code> 後，隱藏的欄位與拖曳過的欄寬會記在瀏覽器，重新整理後還在
        （試試看隱藏幾個時段、拖寬「料號」，再重新整理）。
      </p>
      <ChptTable
        :columns="lineReportColumns"
        :data="lineReport"
        :default-page-size="8"
        selectable
        resizable
        column-settings
        persist-key="docs-line-report"
        pagination-label="各線日報分頁"
      />
      <div class="mt-4">
        <ChptCodeBlock :code="tableFixedSample" />
      </div>

      <!-- 進階：分組 -->
      <h3 id="group-by" class="mt-10 mb-2 scroll-mt-24 text-lg font-semibold text-content-primary">分組與小計</h3>
      <p class="text-sm text-content-secondary mb-3">
        <code>group-by</code> 給欄位的 key，同一組的列排在一起，前面多一列寫組名和幾筆，按一下收合；有設 <code>summary</code> 的欄位，每一組都有小計。搜尋、篩選、排序、勾選、編輯照常可用。
      </p>
      <ul class="mb-3 list-disc space-y-1 pl-5 text-sm text-content-secondary">
        <li>組照名稱的先後排，欄位有給 <code>filterOptions</code> 的照選項的順序和名稱，沒有資料的在最後。點那一欄的排序，是組換先後；點別的欄位，是列在自己那一組裡排。</li>
        <li>要照月份、級距這種資料裡沒有的分，<code>group-by</code> 給函式（下面的「交期月份」）。分組的那一欄每一列都一樣，可以用 <code>hidden-columns</code> 藏起來。</li>
        <li>分頁時收合的組只佔一列，後面的往前補；一組跨兩頁的，下一頁再寫一次組名。在表格裡捲動（<code>max-height</code>、<code>virtual</code>）時，正在看的組名停在表頭下面。</li>
        <li>右上角可以全部收合；頁面自己放按鈕時呼叫 <code>ref.collapseAllGroups()</code>。搜尋時先全部打開，清掉搜尋就回到原本的。</li>
        <li><code>remote</code> 時手上只有這一頁：組照伺服器給的順序，不寫幾筆和小計，查詢請先照分組的欄位排序。</li>
      </ul>
      <ChptSegmented v-model="groupMode" :options="groupModes" aria-label="分組方式" size="sm" class="mb-3" />
      <ChptTable
        aria-label="分組的工單"
        pagination-label="分組的工單分頁"
        :columns="groupColumns"
        :data="pickRows"
        :group-by="groupMode === 'month' ? monthOf : groupMode"
        :hidden-columns="groupHidden"
        :default-page-size="12"
        selectable
      >
        <template #cell="{ column, value }">
          <ChptTag v-if="column.key === 'status'" size="xs" :color="PICK_STATUS[value].color">{{ PICK_STATUS[value].label }}</ChptTag>
          <template v-else>{{ value ?? '—' }}</template>
        </template>
      </ChptTable>
      <div class="mt-4">
        <ChptCodeBlock :code="tableGroupSample" />
      </div>

      <!-- 進階：合併相同的格子 -->
      <h3 id="merge-cells" class="mt-10 mb-2 scroll-mt-24 text-lg font-semibold text-content-primary">合併相同的格子</h3>
      <p class="text-sm text-content-secondary mb-3">
        欄位設 <code>merge: true</code>，上下相同的格子合併成一格，像 Excel 做的日報表。左邊合併的欄位不一樣時，右邊就算一樣也分開：兩條產線的「早班」是兩格。
      </p>
      <ul class="mb-3 list-disc space-y-1 pl-5 text-sm text-content-secondary">
        <li>只合併上下相鄰的，資料要先照這幾欄排好。</li>
        <li><code>merge</code> 也可以給函式，回傳的一樣才合併：同一張工單的才合併客戶，寫 <code>merge: (row) => row.wo</code>。</li>
        <li>可以編輯的格子、樹狀資料不合併；換頁、展開的明細、組名會把它分開。</li>
      </ul>
      <ChptTable
        aria-label="各線日報（合併相同的格子）"
        :columns="mergeColumns"
        :data="mergeRows"
        :searchable="false"
        :paginated="false"
        :sortable="false"
      />
      <div class="mt-4">
        <ChptCodeBlock :code="tableMergeSample" />
      </div>

      <!-- 進階：固定表頭 -->
      <h3 id="max-height" class="mt-10 mb-2 scroll-mt-24 text-lg font-semibold text-content-primary">表頭留在上面</h3>
      <p class="text-sm text-content-secondary mb-3">
        一頁列很多筆時，往下捲就看不到欄名。給 <code>max-height</code>，表格最高到那裡，超過的在裡面捲，表頭和合計列留著；資料少時跟著變矮。換頁、排序、搜尋、篩選之後回到最上面。
      </p>
      <ul class="mb-3 list-disc space-y-1 pl-5 text-sm text-content-secondary">
        <li>數字是 px，也可以寫 <code>'60vh'</code> 這類 CSS 值。</li>
        <li>要剛好填滿外層（分割的面板、儀表板的格子、彈窗）時寫 <code>'100%'</code>：工具列、分頁照原本的高度，中間的表格用剩下的空間。外層要有固定的高度，拖大拖小時跟著變。</li>
        <li>資料有幾千筆、不想分頁時用下面的虛擬捲動，一樣可以給 <code>max-height</code>。</li>
      </ul>
      <ChptTable
        :columns="tallColumns"
        :data="allSerials"
        :default-page-size="50"
        :max-height="280"
        summary-label="平均"
        aria-label="測試紀錄"
        pagination-label="測試紀錄分頁"
      />
      <h4 class="mt-6 mb-2 text-sm font-semibold text-content-primary">填滿外層（拖曳右下角改大小）</h4>
      <div class="h-80 min-h-52 resize-y overflow-hidden rounded-lg border border-stroke-default">
        <ChptTable
          :columns="tallColumns"
          :data="allSerials"
          :default-page-size="50"
          max-height="100%"
          summary-label="平均"
          container-shadow="shadow-none"
          pagination-position="bottom"
          aria-label="測試紀錄（填滿外層）"
          pagination-label="測試紀錄（填滿外層）分頁"
        />
      </div>
      <div class="mt-4">
        <ChptCodeBlock :code="tableHeightSample" />
      </div>

      <!-- 進階：樹狀資料 -->
      <h3 class="mt-10 mb-2 text-lg font-semibold text-content-primary">樹狀資料（BOM）</h3>
      <p class="text-sm text-content-secondary mb-3">
        <code>tree</code> 開啟後，<code>children</code>（<code>child-key</code> 可改）裡的子列縮排顯示在父列下方，第一欄有展開 / 收合鈕。
        排序在同一層的兄弟之間進行、不打亂父子關係；搜尋保留符合的列與它的上層並自動展開；分頁以最上層計算。
        展開狀態可用 <code>v-model:tree-expanded-keys</code> 綁定，請給 <code>row-key</code>。
      </p>
      <div class="mb-2 flex flex-wrap gap-2">
        <ChptButton size="sm" is-outline @click="bomTable?.expandAllTree()">全部展開</ChptButton>
        <ChptButton size="sm" is-outline @click="bomTable?.collapseAllTree()">全部收合</ChptButton>
      </div>
      <ChptTable
        ref="bomTable"
        v-model:tree-expanded-keys="bomExpanded"
        tree
        row-key="part"
        :columns="bomColumns"
        :data="bomRows"
        selectable
        pagination-label="BOM 分頁"
      />
      <p class="mt-2 text-xs text-content-tertiary">已展開：<span class="font-mono">{{ bomExpanded.join(', ') || '—' }}</span></p>
      <div class="mt-4">
        <ChptCodeBlock :code="tableTreeSample" />
      </div>

      <!-- 進階：行內編輯 -->
      <h3 id="inline-edit" class="mt-10 mb-2 scroll-mt-24 text-lg font-semibold text-content-primary">行內編輯</h3>
      <p class="text-sm text-content-secondary mb-3">
        欄位設 <code>editable</code> 後，格子可以直接改：雙擊或聚焦時按 <kbd>Enter</kbd> / <kbd>F2</kbd> 開始，
        <kbd>Enter</kbd> 或離開輸入框送出、<kbd>Esc</kbd> 取消。<code>editor</code> 可選文字、數字、下拉；
        <code>validate</code> 不通過時留在編輯狀態並顯示訊息。表格不會自己改資料，請在 <code>cell-change</code> 裡更新。
        下面「已結案」的列不能改備註（<code>editable</code> 給函式）。
      </p>
      <p class="text-sm text-content-secondary mb-3">
        編輯到一半資料更新了，輸入框跟著原本那一筆走，重新排序、被擠到下一頁也一樣，打到一半的字留著；那一筆不見了就不送出。打開開關，邊改邊看：
      </p>
      <ChptSwitch v-model="editLive" class="mb-3" label="模擬定時更新（每 2 秒前面多一筆）" />
      <ChptTable
        aria-label="可編輯的工單"
        :columns="editColumns"
        :data="editRows"
        :default-page-size="5"
        @cell-change="onCellChange"
      />
      <p class="mt-2 text-sm text-content-secondary">最近一次修改：<span class="font-mono">{{ lastEdit }}</span></p>
      <div class="mt-4">
        <ChptCodeBlock :code="tableEditSample" />
      </div>

      <!-- 進階：虛擬捲動 -->
      <h3 class="mt-10 mb-2 text-lg font-semibold text-content-primary">虛擬捲動（大量資料）</h3>
      <p class="text-sm text-content-secondary mb-3">
        <code>virtual</code> 開啟後不分頁，表格固定高度（<code>height</code>；資料少時要跟著變矮就給 <code>max-height</code>）上下捲，只畫看得到的列 ——
        下面是 {{ virtualRows.length.toLocaleString() }} 筆，捲起來一樣順。每列固定 <code>rowHeight</code> 高（預設 32px），
        這是能直接算出捲動位置的前提；展開的明細列高度會自動量測。排序、搜尋、勾選（全選是全部資料）、展開都照常可用；
        搭配 <code>remote</code> 時監聽 <code>reach-bottom</code> 做無限捲動。
      </p>
      <div class="mb-2 flex flex-wrap items-center gap-2 text-sm">
        <ChptButton size="sm" @click="virtualTable?.scrollToIndex(25_000)">捲到第 25,001 列</ChptButton>
        <ChptButton size="sm" is-outline @click="virtualTable?.scrollToIndex(0)">回到最上面</ChptButton>
      </div>
      <ChptTable
        ref="virtualTable"
        virtual
        height="24rem"
        :columns="virtualColumns"
        :data="virtualRows"
        selectable
      />
      <div class="mt-4">
        <ChptCodeBlock :code="tableVirtualSample" />
      </div>

      <ApiTable of="ChptTable" title="Props" :rows="tableProps" />
      <ApiTable of="ChptTable" title="Events" :rows="tableEvents" />
      <ApiTable of="ChptTable" title="Slots" :rows="tableSlots" />
      <ApiTable of="ChptTable" title="方法（ref）" :rows="tableMethods" />

      <p class="text-sm text-content-secondary mt-4">
        <strong>注意：</strong>有 <code>key</code> 的欄位預設都能排序，不要的在那一欄寫 <code>sortable: false</code>；怎麼比由資料判斷，也可以用 <code>sortType</code>（string/number/date）指定。
        分頁位置以 <code>paginationPosition</code>（top/bottom/both）控制；可自訂樣式的 class prop 皆接受 Tailwind class。
      </p>
    </section>

    <!-- ============ ChptColumnSettings ============ -->
    <section id="chpt-column-settings" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptColumnSettings 欄位設定</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>欄位很多的清單（工單、出貨、品檢紀錄），每個人關心的欄位不同。
          勾選要顯示的欄位、拖曳把手（或鍵盤：空白鍵拿起、方向鍵移動、空白鍵放下）調整順序、固定在左 / 右側，按「重設」回到預設。
          設定只記欄位的 key，用 <code>applyColumnSettings</code> 套到 ChptTable、ChptFixedTable 或自己的表格；
          給 <code>persist-key</code> 會記在瀏覽器。按住 <kbd>Shift</kbd> 勾，從上一次勾的到這一欄一起改。ChptTable 內建的 <code>column-settings</code> 只有勾選顯示，需要排序、固定時改用這個。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptColumnSettings, applyColumnSettings } from '@/components/library'</code>
        </p>

        <ChptTable :columns="woShownColumns" :data="woRows" :items-per-page="5" aria-label="工單清單">
          <template #right-controls>
            <ChptColumnSettings v-model="woSettings" :columns="woSettingColumns" persist-key="docs-work-orders" pinnable />
          </template>
        </ChptTable>
        <p class="text-xs text-content-tertiary" data-docs-column-state>目前設定：{{ woSettingsText }}</p>

        <h3 class="mt-8 mb-2 text-lg font-semibold text-content-primary">直接顯示面板</h3>
        <p class="text-sm text-content-secondary mb-3">
          放在側欄或「個人設定」頁時用 <code>inline</code>；不需要排序就設 <code>:reorderable="false"</code>。
        </p>
        <div class="max-w-xs rounded-lg border border-stroke-light bg-surface-secondary p-3">
          <ChptColumnSettings v-model="woSettings" :columns="woSettingColumns" inline :reorderable="false" />
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="columnSettingsSample" />
        </div>

        <ApiTable of="ChptColumnSettings" title="Props" :rows="columnSettingsProps" />
        <ApiTable of="ChptColumnSettings" title="Events" :rows="columnSettingsEvents" />
        <ApiTable of="ChptColumnSettings" title="方法（ref）" :rows="columnSettingsMethods" />
        <ApiTable of="-" title="ColumnSettingsColumn" :rows="columnSettingsColumnRows" />
        <ApiTable of="-" title="函式" :rows="columnSettingsFns" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>設定裡沒有的欄（勾選欄、操作欄）不會被隱藏，會跟在原本前一欄的後面。
          欄位定義新增、刪除欄時，記住的設定會自動補齊與清掉 —— 新欄放在它在預設順序裡前一欄的後面。
          表格欄位原本就有 <code>fixed</code> 的，請在 <code>columns</code> 也標上 <code>fixed</code> 當預設，面板才會顯示為已固定。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptFixedTable ============ -->
    <section id="chpt-fixedtable" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptFixedTable 固定欄位表格</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>欄位多、需左右捲動的大表格；可固定表頭與特定欄位、逐欄篩選、全文搜尋，
          適合資料密集的明細／監控表。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptFixedTable } from '@/components/library'</code>
        </p>

        <ChptFixedTable
          :columns="fixedColumns"
          :data="tableData"
          :is-keep="true"
          :is-filter="true"
          :is-fixed="true"
          :viewport-offset="200"
          show-search
          v-model:fixed-columns="fixedCols"
        />
        <div class="mt-3 text-sm text-content-secondary">
          目前固定欄位：<span class="font-mono font-semibold">{{ fixedCols.join(', ') }}</span>
          （在欄位選單中可增減固定欄）
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="fixedTableSample" />
        </div>

        <ApiTable of="ChptFixedTable" title="Props" :rows="fixedTableProps" />
        <ApiTable of="ChptFixedTable" title="Events" :rows="fixedTableEvents" />
        <ApiTable of="ChptFixedTable" title="Slots" :rows="fixedTableSlots" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>欄位以 <code>{ title, dataIndex, width }</code> 定義，設
          <code>defaultFixed</code> 可預設固定；已固定欄位可用 <code>v-model:fixed-columns</code> 外部同步，一開始就給了值時照給的，不看 <code>defaultFixed</code>。
          固定的圖示滑鼠移到欄名上才出現，用鍵盤移到時也會；用手指時一直看得到，要讓它一直顯示就在欄位上設 <code>showUnfixedIcon: true</code>。
          上千列不分頁也可以：只畫看得到的附近那幾十列，欄寬照全部的資料算，捲動時不會變。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptPagination ============ -->
    <section id="chpt-pagination" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptPagination 分頁</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>資料量大時切頁瀏覽；可獨立使用（<code>variant</code>：full／compact），
          也可作為表格分頁列。支援每頁筆數切換與總數摘要。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptPagination } from '@/components/library'</code>
        </p>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="text-sm font-semibold text-content-primary mb-2">variant="full"</p>
            <ChptPagination
              v-model:current-page="page"
              v-model:items-per-page="pageSize"
              :total-items="250"
              variant="full"
              aria-label="分頁範例（full）"
              show-summary
              show-page-size
              @change="onPageChange"
            />
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="text-sm font-semibold text-content-primary mb-2">variant="compact"</p>
            <ChptPagination
              v-model:current-page="pageC"
              v-model:items-per-page="pageSize"
              :total-items="250"
              variant="compact"
              aria-label="分頁範例（compact）"
              show-summary
              @change="onPageChange"
            />
          </div>
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="paginationSample" />
        </div>

        <ApiTable of="ChptPagination" title="Props" :rows="paginationProps" />
        <ApiTable of="ChptPagination" title="Events" :rows="paginationEvents" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>頁碼與每頁筆數採 <code>v-model:current-page</code>／<code>v-model:items-per-page</code>
          雙向綁定；<code>totalItems</code> 為總資料筆數，元件自行計算總頁數。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptFilter ============ -->
    <section id="chpt-filter" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptFilter 過濾選擇</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>單一欄位的過濾器；以 <code>type</code> 切換三種樣式——
          select（單選下拉）、dropdown（多選下拉）、tag（可搜尋多選標籤）。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptFilter } from '@/components/library'</code>
        </p>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="text-sm font-semibold text-content-primary mb-2">select（單選）</p>
            <ChptFilter v-model="filterSelect" type="select" label="部門" :options="deptOptions" />
            <p class="text-xs text-content-tertiary mt-2">目前：{{ filterSelect || '全部' }}</p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="text-sm font-semibold text-content-primary mb-2">dropdown（多選）</p>
            <ChptFilter v-model="filterDropdown" type="dropdown" label="狀態" placeholder="請選擇狀態" :options="statusOptions" />
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="text-sm font-semibold text-content-primary mb-2">tag（帶搜尋多選）</p>
            <ChptFilter v-model="filterTag" type="tag" label="標籤" :options="tagOptions" />
          </div>
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="filterSample" />
        </div>

        <ApiTable of="ChptFilter" title="Props" :rows="filterProps" />
        <ApiTable of="ChptFilter" title="Events" :rows="filterEvents" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong><code>type="select"</code> 的 modelValue 為單一值；<code>dropdown</code>／
          <code>tag</code> 為陣列。選項可傳 primitive 或 <code>{ label, value }</code>，並以 <code>valueKey</code>／
          <code>labelKey</code> 指定鍵名。送出來的是選項原本的值，數字還是數字。
        </p>
        <p class="text-sm text-content-secondary mt-2">
          <strong>一次選一段（dropdown、tag）：</strong>按住 <kbd>Shift</kbd> 選，從上一次選的到這一個一起選；上一次是取消的就一起取消。
        </p>
        <p class="text-sm text-content-secondary mt-2">
          <strong>鍵盤（dropdown）：</strong>↓ 打開並移到第一項，↑ ↓ 換項、空白鍵勾選，Esc 收起、焦點回到按鈕。焦點移到別的欄位時自己收起來。
        </p>
        <p class="text-sm text-content-secondary mt-2">
          <strong>選項很多：</strong><code>dropdown</code>、<code>tag</code> 超過 100 個時只畫看得到的附近，見<RouterLink class="text-accent underline" to="/docs/guide/best-practices#long-lists">最佳實踐：清單、選單很長時</RouterLink>。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptFilterBar ============ -->
    <section id="chpt-filterbar" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptFilterBar 多欄位過濾橫列</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>一次展示多個「單選過濾器」的橫列工具列；以 <code>filters</code> 描述欄位、
          單一物件 <code>modelValue</code> 雙向綁定，並可顯示總筆數。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptFilterBar } from '@/components/library'</code>
        </p>

        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <ChptFilterBar v-model="filterState" :filters="barFilters" :count="42" count-label="筆資料" />
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="filterBarSample" />
        </div>

        <ApiTable of="ChptFilterBar" title="Props" :rows="filterBarProps" />
        <ApiTable of="ChptFilterBar" title="Events" :rows="filterBarEvents" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>每個欄位以 <code>{ key, label, options, allLabel?, allCount? }</code> 描述；
          選項可附 <code>count</code> 顯示數量；目前選取結果由 <code>modelValue</code>（Record key→value）維護。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptActiveFilters ============ -->
    <section id="chpt-active-filters" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptActiveFilters 已套用的篩選</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>清單上方一排「產線：SMT-1 ✕」：條件藏在下拉選單、進階篩選面板或網址裡時，一眼看出現在套了哪些條件，點一下就拿掉。
          找不到資料時，使用者通常是忘了自己還套著條件。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptActiveFilters } from '@/components/library'</code>
        </p>

        <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-active-filters-demo>
          <div class="flex flex-wrap items-end gap-3">
            <div id="af-demo-search" class="w-full sm:w-64">
              <ChptSearchInput v-model="afQuery" label="搜尋工單" placeholder="工單號碼" :debounce="0" full-width />
            </div>
            <ChptFilterBar v-model="afFilters" :filters="afFilterDefs" :show-count="false" />
          </div>
          <ChptActiveFilters :items="afItems" :max="4" :return-focus="afReturnFocus" @remove="afRemove" @clear="afClear" />
          <p class="text-sm text-content-secondary" data-active-filters-count>共 {{ afRows.length }} 筆工單</p>
          <ul class="divide-y divide-stroke-light rounded-md border border-stroke-light bg-surface-primary text-sm" aria-label="工單">
            <li v-for="r in afRows" :key="r.no" class="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <span class="font-medium text-content-primary">{{ r.no }}</span>
              <span class="text-content-secondary">{{ r.line }} · {{ AF_STATUS[r.status] }}</span>
            </li>
            <li v-if="!afRows.length" class="px-3 py-6 text-center text-content-secondary">沒有符合條件的工單，試著移除一些篩選</li>
          </ul>
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="activeFiltersSample" />
        </div>

        <ApiTable of="ChptActiveFilters" title="Props" :rows="activeFiltersProps" />
        <ApiTable of="-" title="ActiveFilterItem（items 的每一筆）" :rows="activeFilterItemRows" />
        <ApiTable of="ChptActiveFilters" title="Events" :rows="activeFiltersEvents" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>元件只負責顯示與移除，條件存在哪裡（篩選列、網址、useUrlState）由你決定：把狀態轉成 <code>items</code>，
          在 <code>remove</code> / <code>clear</code> 裡改回狀態。同一欄位有多個值時，每個值一筆（key 用 <code>line:SMT-1</code>），使用者可以只拿掉其中一個。
          全部清掉時焦點移到 <code>return-focus</code>（通常是搜尋框），不會掉回頁面最上面。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptLogViewer ============ -->
    <section id="chpt-log-viewer" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptLogViewer 設備日誌</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>設備、通訊、排程的即時日誌。只畫看得到的列，幾萬筆也順。等級篩選（含各等級筆數）、搜尋並標出關鍵字
          （寫成 <code>/pattern/i</code> 是正規式）。<strong>跟隨最新</strong>：新紀錄進來時自動捲到底，往上捲就暫停並顯示「N 筆新紀錄」；這時換等級、改搜尋字，看到的那幾筆留在原位，停在一筆錯誤上打開「資訊」，前後發生的事就出現在它的上下。
          點一列看完整內容；可以複製或下載篩選後的紀錄。新的錯誤以 aria-live 念出。鍵盤：↑↓、PageUp / PageDown、Home / End、Enter 看內容。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptLogViewer, parseLogLine } from '@/components/library'</code>
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <div class="mb-3 flex flex-wrap items-center gap-3">
            <ChptSwitch v-model="logLive" label="模擬即時日誌（每 0.4 秒）" />
            <span class="text-xs text-content-secondary">目前 {{ logEntries.length.toLocaleString() }} 筆（最多保留 20,000 筆）</span>
          </div>
          <ChptLogViewer :entries="logEntries" :height="320" file-name="smt-line1" label="SMT 一線設備日誌" />
        </div>
        <ChptCodeBlock class="mt-6" :code="logSample" />
        <ApiTable of="ChptLogViewer" title="Props" :rows="logProps" />
        <ApiTable of="-" title="LogEntry" :rows="logEntryRows" />
        <ApiTable of="ChptLogViewer" title="Events" :rows="logEvents" />
        <ApiTable of="ChptLogViewer" title="方法（ref）" :rows="logMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>元件不會自己丟掉資料：長時間串流請在呼叫端只保留最後 N 筆（例如 <code>entries.splice(0, entries.length - 20000)</code>）。
          純文字日誌可以用 <code>parseLogLine()</code> 解析時間、等級與來源。
        </p>
      </DocLazy>
    </section>
  </div>
</template>

<script setup>
import DocLazy from './_DocLazy.vue'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ChptTable, ChptSwitch, parseLogLine, ChptButton, ChptSegmented, ChptTag, ChptFilterBar, ChptCodeBlock, applyColumnSettings } from '@/components/library'
import { ChptActiveFilters, ChptSearchInput } from '@/components/library'
import ApiTable from './_ApiTable.vue'
import { useToast } from '@/components/library'
import { lazyDemo } from './docLazy.js'

// 只在下方段落用到的元件：段落渲染時才下載
const ChptLogViewer = lazyDemo(() => import('@/components/library/ui/ChptLogViewer.vue'))
const ChptFixedTable = lazyDemo(() => import('@/components/library/ui/ChptFixedTable.vue'))
const ChptColumnSettings = lazyDemo(() => import('@/components/library/ui/ChptColumnSettings.vue'))
const ChptPagination = lazyDemo(() => import('@/components/library/ui/ChptPagination.vue'))
const ChptFilter = lazyDemo(() => import('@/components/library/ui/ChptFilter.vue'))

/** 文件示範的事件回饋（DocLayout 掛了全域 ChptToast） */
const toast = useToast()

// ===== ChptLogViewer =====
// 固定種子的示範資料：每次重新整理都一樣
let logSeed = 20261121
const logRand = () => ((logSeed = (logSeed * 1103515245 + 12345) % 2147483648) / 2147483648)
const LOG_SOURCES = ['SMT-01', 'SMT-02', 'SMT-03', 'REFLOW', 'AOI-01', 'MES']
const LOG_MESSAGES = [
  ['debug', 'heartbeat ok, latency {n} ms'],
  ['info', '工單 WO-2611-00{n} 開始生產'],
  ['info', '換線完成，程式 PCB-A12-R3 載入'],
  ['info', '產出 +{n} pcs'],
  ['warn', '吸嘴 N{n} 真空偏低（-62 kPa）'],
  ['warn', '飛達 F{n} 剩餘料量 < 5%'],
  ['error', '軌道卡板，感測器 S{n} 逾時'],
  ['error', 'MES 回報失敗：HTTP 503（重試 {n}）'],
  ['fatal', '急停按下，所有軸停止\n位置：Z{n}\n操作員：工號 1{n}'],
]
function makeLog(time) {
  const r = logRand()
  // 越嚴重越少見
  const pick = r < 0.25 ? 0 : r < 0.5 ? 1 : r < 0.6 ? 2 : r < 0.8 ? 3 : r < 0.87 ? 4 : r < 0.93 ? 5 : r < 0.97 ? 6 : r < 0.995 ? 7 : 8
  const [level, msg] = LOG_MESSAGES[pick]
  const n = Math.floor(logRand() * 90) + 10
  return { id: `${time}-${n}-${pick}`, time, level, source: LOG_SOURCES[Math.floor(logRand() * LOG_SOURCES.length)], message: msg.replace(/\{n\}/g, n) }
}
const logStart = new Date('2026-11-21T00:00:00').getTime()
const logEntries = ref(Array.from({ length: 20000 }, (_, i) => makeLog(logStart + i * 1700)))
// 純文字也可以：parseLogLine('2026-11-21 08:30:01.123 [WARN] (SMT-02) 吸嘴真空低')
const parsedExample = parseLogLine('2026-11-21 08:30:01.123 [WARN] (SMT-02) 吸嘴真空低')
// 依時間插在正確的位置（紀錄要照時間順序）
const parsedAt = logEntries.value.findIndex((e) => e.time > new Date(parsedExample.time).getTime())
logEntries.value.splice(parsedAt, 0, { id: 'parsed', time: parsedExample.time, level: parsedExample.level, source: parsedExample.source, message: `${parsedExample.message}（由 parseLogLine 解析）` })
const logLive = ref(false)
let logTimer = null
watch(logLive, (on) => {
  clearInterval(logTimer)
  if (!on) return
  logTimer = setInterval(() => {
    const list = logEntries.value
    list.push(makeLog(Date.now()))
    if (list.length > 20000) list.splice(0, list.length - 20000)
  }, 400)
})
onBeforeUnmount(() => clearInterval(logTimer))
const logSample = `<ChptLogViewer :entries="entries" :height="320" file-name="smt-line1" />

// entries：[{ id, time: '2026-11-21T08:30:01.123', level: 'warn', source: 'SMT-02', message: '吸嘴真空低' }, ...]
// 串流：收到一筆就 push，只保留最後 20,000 筆
socket.onmessage = (e) => {
  entries.value.push(parseLogLine(e.data))   // 純文字 → { time, level, source, message }
  if (entries.value.length > 20000) entries.value.splice(0, entries.value.length - 20000)
}`
const logProps = [
  { name: 'entries', type: 'LogEntry[]', def: '—', desc: '紀錄（照時間順序，最新的在最後）。一筆一筆加在後面，或每次給整份新的（定時重新查詢）都可以' },
  { name: 'height / rowHeight', type: 'number', def: '360 / 24', desc: '清單高度／每列高度（px）' },
  { name: 'defaultLevels', type: 'LogLevel[]', def: "['info','warn','error','fatal']", desc: '預設顯示的等級（debug 預設隱藏）' },
  { name: 'defaultFollow', type: 'boolean', def: 'true', desc: '預設跟隨最新' },
  { name: 'announceLevels', type: 'LogLevel[]', def: "['error','fatal']", desc: '新紀錄是這些等級時以 aria-live 念出' },
  { name: 'timeFormat', type: '(time: Date) => string', def: 'HH:mm:ss.SSS', desc: '清單裡的時間格式' },
  { name: 'fileName', type: 'string', def: 'log-時間', desc: '下載的檔名（不含 .log）' },
  { name: 'label', type: 'string', def: '語系', desc: '清單名稱（螢幕閱讀器）' },
]
const logEntryRows = [
  { name: 'time', type: 'string | number | Date', def: '—', desc: '時間' },
  { name: 'level', type: "'debug' | 'info' | 'warn' | 'error' | 'fatal'", def: '—', desc: '等級（顏色 + 文字）' },
  { name: 'message', type: 'string', def: '—', desc: '訊息（可以有換行，點開看完整內容）' },
  { name: 'source / id', type: 'string', def: '—', desc: '來源（機台、模組）／唯一鍵：建議給，資料更新後靠它認出同一筆；沒有時看時間、等級、來源與內容' },
]
const logEvents = [{ name: 'select', params: '(entry: LogEntry | null)', desc: '選取一筆（再點一次或 Esc 取消）' }]
const logMethods = [
  { name: 'scrollToEnd()', type: '() => void', desc: '捲到最新一筆' },
  { name: 'visibleEntries()', type: '() => LogEntry[]', desc: '目前篩選後的紀錄' },
]

// ===== ChptTable / ChptFixedTable 共用資料 =====
const tableColumns = [
  { key: 'id', title: 'ID', sortable: true, sortType: 'number' },
  { key: 'name', title: '姓名', sortable: true },
  { key: 'department', title: '部門' },
  { key: 'position', title: '職稱' },
  { key: 'status', title: '狀態' },
]
const plainColumns = tableColumns.map(({ key, title }) => ({ key, title, align: 'start' }))
const tableData = [
  { id: 1, name: '張三', department: '研發部', position: '前端工程師', status: '啟用' },
  { id: 2, name: '李四', department: '品保部', position: '測試工程師', status: '啟用' },
  { id: 3, name: '王五', department: '製造部', position: '製程工程師', status: '停用' },
  { id: 4, name: '趙六', department: '資訊部', position: '後端工程師', status: '啟用' },
  { id: 5, name: '陳七', department: '設備部', position: '設備工程師', status: '停用' },
  { id: 6, name: '吳九', department: '研發部', position: 'UI 設計師', status: '啟用' },
  { id: 7, name: '鄭十', department: '業務部', position: '業務代表', status: '啟用' },
]
function onSearch(q) {
  toast.info(`搜尋：${q}`)
}

// ===== ChptTable 進階：勾選 / 展開 / 點列 / 欄寬 =====
const orderColumns = [
  { key: 'wo', title: '工單', width: 130 },
  { key: 'product', title: '產品', width: 160 },
  { key: 'qty', title: '數量', sortType: 'number', width: 90 },
  { key: 'yield', title: '良率', sortType: 'number', width: 90 },
  { key: 'status', title: '狀態', width: 100, sortable: false },
]
const products = ['主機板 A1', '電源板 P3', '控制板 C7', '顯示板 D2']
const statuses = ['生產中', '待料', '已結案', '生產中', '暫停']
const orders = Array.from({ length: 13 }, (_, i) => ({
  id: i + 1,
  wo: `WO-2609-${String(i + 101)}`,
  product: products[i % products.length],
  qty: 200 + ((i * 137) % 900),
  yield: 93 + ((i * 29) % 70) / 10,
  status: statuses[i % statuses.length],
  part: `PN-${7300 + i * 11}`,
  line: `SMT-0${(i % 4) + 1}`,
  start: `9/${10 + (i % 18)} 08:00`,
  note: i % 3 === 0 ? '客戶急單，優先排程' : '—',
}))
const statusColor = { 生產中: 'primary', 待料: 'warning', 已結案: 'success', 暫停: 'danger' }
const selectedOrders = ref([])
const lastOpened = ref('')
const lastBatch = ref('')

// ===== ChptTable 進階：固定欄與合計列 =====
const hours = Array.from({ length: 12 }, (_, i) => `${String(8 + i).padStart(2, '0')}:00`)
const lineReportColumns = [
  { key: 'line', title: '產線', fixed: 'start', width: 90, summary: 'count', summaryFormat: (n) => `${n} 條線` },
  { key: 'part', title: '料號', fixed: 'start', width: 120 },
  {
    title: '每小時產出（pcs）',
    children: hours.map((h) => ({ key: h, title: h, align: 'end', width: 76, sortable: true, sortType: 'number', summary: 'sum' })),
  },
  { key: 'total', title: '合計', align: 'end', color: 'accent', sortable: true, sortType: 'number', summary: 'sum' },
  { key: 'yield', title: '良率 %', align: 'end', summary: 'avg', summaryFormat: (v) => (v == null ? '—' : `${v.toFixed(2)}（平均）`) },
  { key: 'status', title: '狀態', fixed: 'end', width: 80 },
]
const lineReport = Array.from({ length: 18 }, (_, i) => {
  const row = { id: i + 1, line: `L${String(i + 1).padStart(2, '0')}`, part: `PN-${7300 + i * 7}` }
  let total = 0
  hours.forEach((h, k) => {
    const v = 80 + ((i * 37 + k * 53) % 70)
    row[h] = v
    total += v
  })
  row.total = total
  row.yield = 95 + ((i * 13) % 50) / 10
  row.status = i % 7 === 3 ? '停機' : i % 5 === 0 ? '換線' : '生產中'
  return row
})
const tableFixedSample = `const columns = [
  { key: 'line', title: '產線', fixed: 'start', summary: 'count', summaryFormat: (n) => \`\${n} 條線\` },
  { key: 'part', title: '料號', fixed: 'start' },
  { title: '每小時產出', children: hours.map((h) => ({ key: h, title: h, align: 'end', width: 76, summary: 'sum' })) },
  { key: 'yield', title: '良率 %', summary: 'avg' },
  { key: 'status', title: '狀態', fixed: 'end' },
]

<ChptTable :columns="columns" :data="rows" selectable resizable column-settings persist-key="line-report" />
<!-- 只算這一頁：summary-scope="page"；自訂某格：#summary-cell="{ column, value, rows }" -->`

// ===== ChptTable 進階：樹狀資料（BOM） =====
const bomTable = ref(null)
const bomExpanded = ref(['MB-100'])
const bomColumns = [
  { key: 'part', title: '料號', align: 'start', sortable: true },
  { key: 'name', title: '品名', align: 'start' },
  { key: 'qty', title: '用量', align: 'end', sortable: true, sortType: 'number' },
  { key: 'unit', title: '單位' },
]
const bomRows = [
  {
    part: 'MB-100', name: '主機板組', qty: 1, unit: 'PCS',
    children: [
      { part: 'PCB-100', name: '六層板', qty: 1, unit: 'PCS' },
      {
        part: 'PWR-210', name: '電源模組', qty: 2, unit: 'PCS',
        children: [
          { part: 'C-0402-10U', name: '積層電容 10µF', qty: 8, unit: 'PCS' },
          { part: 'L-2520-1U', name: '功率電感 1µH', qty: 3, unit: 'PCS' },
        ],
      },
      { part: 'CN-USB-C', name: 'USB-C 連接器', qty: 2, unit: 'PCS' },
    ],
  },
  { part: 'CS-300', name: '機殼', qty: 1, unit: 'SET', children: [{ part: 'SC-M3', name: 'M3 螺絲', qty: 12, unit: 'PCS' }] },
  { part: 'DOC-01', name: '說明書', qty: 1, unit: 'PCS' },
]
const tableTreeSample = `<!-- bom = [{ part, name, qty, children: [...] }] -->
<ChptTable
  v-model:tree-expanded-keys="expanded"
  tree
  row-key="part"
  :columns="columns"
  :data="bom"
/>

table.value.expandAllTree()   // 全部展開；collapseAllTree() 全部收合`

// ===== ChptTable 進階：行內編輯 =====
const editStatus = [
  { label: '進行中', value: 'open' },
  { label: '暫停', value: 'hold' },
  { label: '已結案', value: 'closed' },
]
const editColumns = [
  { key: 'wo', title: '工單' },
  { key: 'part', title: '料號' },
  {
    key: 'qty',
    title: '計畫數量',
    align: 'end',
    editable: true,
    editor: 'number',
    validate: (v) => (v == null ? '請輸入數量' : v <= 0 || !Number.isInteger(v) ? '數量須為正整數' : true),
  },
  { key: 'status', title: '狀態', editable: true, editor: 'select', editOptions: editStatus },
  { key: 'note', title: '備註', editable: (row) => row.status !== 'closed' },
]
const editRows = ref([
  { id: 1, wo: 'WO-24120', part: 'MB-100', qty: 500, status: 'open', note: '' },
  { id: 2, wo: 'WO-24121', part: 'PS-220', qty: 120, status: 'hold', note: '等待來料' },
  { id: 3, wo: 'WO-24122', part: 'CS-300', qty: 80, status: 'closed', note: '已入庫' },
  { id: 4, wo: 'WO-24123', part: 'MB-100', qty: 300, status: 'open', note: '' },
])
// 模擬別人也在開工單：每次抓回來的每一筆都是新的物件，跟真的 API 一樣
const editLive = ref(false)
let editTimer = null
let editNo = 24123
watch(editLive, (on) => {
  clearInterval(editTimer)
  if (!on) return
  editTimer = setInterval(() => {
    const rows = editRows.value.map((row) => ({ ...row }))
    editNo++
    editRows.value = [{ id: editNo, wo: `WO-${editNo}`, part: 'PS-220', qty: 100, status: 'open', note: '' }, ...(rows.length < 8 ? rows : rows.slice(-4))]
  }, 2000)
})
onBeforeUnmount(() => clearInterval(editTimer))
const lastEdit = ref('—')
function onCellChange({ item, key, value, oldValue }) {
  item[key] = value
  lastEdit.value = `${item.wo}.${key}：${JSON.stringify(oldValue)} → ${JSON.stringify(value)}`
}
const tableEditSample = `const columns = [
  { key: 'wo', title: '工單' },
  { key: 'qty', title: '計畫數量', editable: true, editor: 'number',
    validate: (v) => (v > 0 && Number.isInteger(v)) || '數量須為正整數' },
  { key: 'status', title: '狀態', editable: true, editor: 'select',
    editOptions: [{ label: '進行中', value: 'open' }, { label: '已結案', value: 'closed' }] },
  // 已結案的列不能改備註
  { key: 'note', title: '備註', editable: (row) => row.status !== 'closed' },
]

<ChptTable :columns="columns" :data="rows" @cell-change="onCellChange" />

// 表格不會自己改資料：在這裡更新（或送 API，失敗時不改）
function onCellChange({ item, key, value, oldValue }) {
  item[key] = value
}`

// ===== ChptTable 進階：虛擬捲動 =====
const virtualTable = ref(null)
const virtualColumns = [
  { key: 'id', title: '#', sortable: true, sortType: 'number', align: 'end', width: 80 },
  { key: 'sn', title: '序號', sortable: true },
  { key: 'station', title: '站別', sortable: true },
  { key: 'result', title: '結果' },
  { key: 'ct', title: 'CT (s)', sortable: true, sortType: 'number', align: 'end' },
]
const virtualRows = Array.from({ length: 50_000 }, (_, i) => ({
  id: i + 1,
  sn: `SN-${String(1_000_000 + i * 13)}`,
  station: ['ICT', 'FCT', 'AOI', 'Burn-in'][i % 4],
  result: i % 23 === 0 ? 'NG' : 'PASS',
  ct: (30 + ((i * 53) % 400) / 10).toFixed(1),
}))
const tallColumns = [
  { key: 'sn', title: '序號' },
  { key: 'station', title: '站別' },
  { key: 'result', title: '結果' },
  { key: 'ct', title: 'CT (s)', align: 'end', summary: 'avg' },
]
const tableHeightSample = `<ChptTable :columns="columns" :data="rows" :default-page-size="50" max-height="60vh" />

<!-- 填滿外層：外層要有固定高度 -->
<div class="h-full">
  <ChptTable :columns="columns" :data="rows" max-height="100%" />
</div>`
const tableVirtualSample = `<ChptTable
  ref="table"
  virtual
  height="24rem"
  :row-height="32"
  :columns="columns"
  :data="rows"
  selectable
/>

<!-- 無限捲動：remote + reach-bottom，載入時設 loading -->
<ChptTable virtual remote :data="rows" :total="total" :loading="loading" @reach-bottom="loadMore" />

table.value.scrollToIndex(25000)`

// ===== ChptTable：排序與每一欄的篩選（數量、交期跟 API 給的一樣是文字） =====
const PICK_STATUS = {
  run: { label: '生產中', color: 'success' },
  hold: { label: '待料', color: 'warning' },
  wait: { label: '未開工', color: 'light' },
  done: { label: '已完成', color: 'primary' },
}
const pickColumns = [
  { key: 'no', title: '工單', filterable: 'text' },
  { key: 'line', title: '產線' },
  { key: 'status', title: '狀態', filterOptions: Object.entries(PICK_STATUS).map(([value, { label }]) => ({ value, label })) },
  { key: 'qty', title: '數量', align: 'end' },
  { key: 'due', title: '交期', align: 'end' },
  { key: 'note', title: '備註', filterable: false },
]
const pickRows = Array.from({ length: 64 }, (_, i) => ({
  id: i + 1,
  no: `202609${String(1 + (i % 9)).padStart(2, '0')}-${String(1 + ((i * 7) % 64)).padStart(3, '0')}`,
  line: ['SMT-1', 'SMT-2', 'SMT-10', 'DIP-1', '組裝線'][(i * 3) % 5],
  status: ['run', 'hold', 'wait', 'done', 'run'][(i * 7 + (i >> 3)) % 5],
  qty: (60 + ((i * 397) % 4200)).toLocaleString('en-US'),
  due: i % 13 === 5 ? null : `2026/${9 + (i % 3)}/${1 + ((i * 11) % 28)}`,
  note: i % 10 === 3 ? '客戶要求提前' : '',
}))
const pickFilters = ref({})

// ===== ChptTable 進階：分組（跟上面同一批工單） =====
const groupModes = [
  { label: '產線', value: 'line' },
  { label: '狀態', value: 'status' },
  { label: '交期月份', value: 'month' },
]
const groupMode = ref('line')
/** 2026/9/12 → 2026/09；還沒排交期的自己一組 */
function monthOf(row) {
  const [year, month] = row.due?.split('/') ?? []
  return month ? `${year}/${month.padStart(2, '0')}` : null
}
const groupColumns = pickColumns.map((column) => ({ ...column, filterable: false, summary: column.key === 'qty' ? 'sum' : undefined }))
// 組名已經寫了那一欄，就不用再列一次
const groupHidden = computed(() => [groupMode.value])
const tableGroupSample = `const columns = [
  { key: 'no', title: '工單' },
  { key: 'line', title: '產線' },
  // 有給選項的：照選項的順序分組，組名寫 label
  { key: 'status', title: '狀態', filterOptions: [{ value: 'run', label: '生產中' }, { value: 'hold', label: '待料' }] },
  // 有 summary 的：每一組都有小計
  { key: 'qty', title: '數量', align: 'end', summary: 'sum' },
]

<ChptTable :columns="columns" :data="rows" group-by="line" :hidden-columns="['line']" />

<!-- 資料裡沒有的，給函式 -->
<ChptTable :columns="columns" :data="rows" :group-by="(row) => row.due?.slice(0, 7)" />

<!-- 一開始全部收合；要記住收合了哪幾組，改綁 v-model:collapsed-groups="collapsed"（['SMT-1', null]，null 是沒有資料的那一組） -->
<ChptTable :columns="columns" :data="rows" group-by="line" default-collapse-all />

<!-- 自己畫組名那一列 -->
<ChptTable :columns="columns" :data="rows" group-by="line">
  <template #group="{ label, rows }">
    {{ label }}：{{ rows.length }} 張，{{ rows.filter((row) => row.status === 'hold').length }} 張待料
  </template>
</ChptTable>`

// ===== ChptTable 進階：合併相同的格子 =====
const mergeColumns = [
  { key: 'line', title: '產線', merge: true },
  { key: 'shift', title: '班別', merge: true },
  { key: 'part', title: '產品' },
  { key: 'plan', title: '計畫', align: 'end', summary: 'sum' },
  { key: 'done', title: '實際', align: 'end', summary: 'sum' },
  { key: 'rate', title: '達成率', align: 'end' },
]
const mergeRows = [
  ['SMT-1', '早班', 'MB-100', 480, 470],
  ['SMT-1', '早班', 'MB-120', 120, 120],
  ['SMT-1', '早班', 'PS-220', 200, 184],
  ['SMT-1', '晚班', 'PS-220', 560, 531],
  ['SMT-1', '晚班', 'CS-300', 160, 160],
  ['SMT-2', '晚班', 'CS-300', 640, 602],
  ['SMT-2', '晚班', 'MB-100', 80, 76],
  ['DIP-1', '早班', 'PS-220', 300, 288],
  ['DIP-1', '晚班', 'PS-220', 260, 260],
].map(([line, shift, part, plan, done], i) => ({ id: i + 1, line, shift, part, plan, done, rate: `${((done / plan) * 100).toFixed(1)}%` }))
const tableMergeSample = `const columns = [
  { key: 'line', title: '產線', merge: true },
  { key: 'shift', title: '班別', merge: true },
  { key: 'part', title: '產品' },
  { key: 'plan', title: '計畫', align: 'end', summary: 'sum' },
  { key: 'done', title: '實際', align: 'end', summary: 'sum' },
]

<ChptTable :columns="columns" :data="rows" :searchable="false" :paginated="false" :sortable="false" />`

// ===== ChptTable 進階：伺服器端（以 setTimeout 模擬 API） =====
const remoteColumns = [
  { key: 'sn', title: '序號' },
  { key: 'station', title: '站別', filterOptions: ['ICT', 'FCT', 'AOI', 'Burn-in'] },
  { key: 'result', title: '結果', filterOptions: ['PASS', 'NG'] },
  { key: 'ct', title: 'CT (s)', sortType: 'number' },
]
const allSerials = Array.from({ length: 237 }, (_, i) => ({
  id: i + 1,
  sn: `SN-${String(880000 + i * 7)}`,
  station: ['ICT', 'FCT', 'AOI', 'Burn-in'][i % 4],
  result: i % 17 === 0 ? 'NG' : 'PASS',
  ct: 30 + ((i * 53) % 400) / 10,
}))
const remoteRows = ref([])
const remoteTotal = ref(0)
const remoteLoading = ref(false)
const lastQuery = ref('—')
let requestId = 0
/** 後端怎麼篩：勾選的值、包含的字、範圍 */
function meets(value, filter) {
  if (Array.isArray(filter)) return filter.includes(value)
  if (typeof filter === 'string') return String(value).includes(filter.toUpperCase())
  return value >= (filter.from ?? -Infinity) && value <= (filter.to ?? Infinity)
}
function fetchRemote({ page, pageSize, sortColumns, query, filters }) {
  const id = ++requestId
  remoteLoading.value = true
  lastQuery.value = `page=${page} size=${pageSize} sort=${sortColumns.map((s) => `${s.key}:${s.direction}`).join(',') || '—'} q=${query || '—'} filters=${JSON.stringify(filters)}`
  setTimeout(() => {
    if (id !== requestId) return // 只採用最後一次查詢的結果
    let rows = allSerials.filter((r) => (!query || r.sn.includes(query.toUpperCase())) && Object.entries(filters).every(([key, filter]) => meets(r[key], filter)))
    for (const s of [...sortColumns].reverse()) {
      rows = [...rows].sort((a, b) => (a[s.key] < b[s.key] ? -1 : a[s.key] > b[s.key] ? 1 : 0) * (s.direction === 'asc' ? 1 : -1))
    }
    remoteTotal.value = rows.length
    remoteRows.value = rows.slice((page - 1) * pageSize, page * pageSize)
    remoteLoading.value = false
  }, 600)
}
fetchRemote({ page: 1, pageSize: 10, sortColumns: [], query: '', filters: {} })

const fixedColumns = [
  { title: 'ID', dataIndex: 'id', width: 80, defaultFixed: true },
  { title: '姓名', dataIndex: 'name', width: 120 },
  { title: '部門', dataIndex: 'department', width: 150 },
  { title: '職稱', dataIndex: 'position', width: 150 },
  { title: '狀態', dataIndex: 'status', width: 120 },
]
const fixedCols = ref(['id'])

// ===== ChptPagination =====
const page = ref(1)
const pageC = ref(1)
const pageSize = ref(20)
function onPageChange(p) {
  toast.info(`切換到第 ${p} 頁`)
}

// ===== ChptFilter =====
const filterSelect = ref('')
const filterDropdown = ref([])
const filterTag = ref([])
const deptOptions = [
  { value: 'rd', label: '研發部' },
  { value: 'qa', label: '品保部' },
  { value: 'mfg', label: '製造部' },
]
const statusOptions = ['啟用', '停用', '待審核', '已刪除']
const tagOptions = ['Vue', 'React', 'Angular', 'Svelte', 'Solid']

// ===== ChptFilterBar =====
const filterState = ref({})
const barFilters = [
  {
    key: 'status',
    label: '狀態',
    options: [
      { value: 'active', label: '啟用', count: 20 },
      { value: 'disabled', label: '停用', count: 12 },
      { value: 'pending', label: '待審核', count: 10 },
    ],
  },
  {
    key: 'dept',
    label: '部門',
    options: [
      { value: 'rd', label: '研發', count: 15 },
      { value: 'qa', label: '品保', count: 10 },
      { value: 'mfg', label: '製造', count: 17 },
    ],
  },
]

// ---- 程式碼範例（字串，避免模板解析） ----
const tableMethods = [
  { name: 'resetPage()', type: '() => void', desc: '回到第 1 頁；父層換了一批不相干的資料、要從頭看時呼叫' },
  { name: 'clearSelection()', type: '() => void', desc: '清除勾選' },
  { name: 'selectAll()', type: '() => void', desc: '勾選符合搜尋、篩選，而且可以勾的全部（其他頁、樹狀收合的都算）；remote 時只有這一頁' },
  { name: 'clearFilters()', type: '() => void', desc: '取消每一欄的篩選' },
  { name: 'selectedRows', type: 'DataRow[]', desc: '目前勾選的列（含 remote 模式其他頁勾選的列）' },
  { name: 'resetColumnSettings()', type: '() => void', desc: '欄位設定還原：全部顯示、預設欄寬' },
  { name: 'expandAllTree() / collapseAllTree()', type: '() => void', desc: '樹狀：全部展開 / 全部收合' },
  { name: 'expandAllGroups() / collapseAllGroups()', type: '() => void', desc: '分組：全部展開 / 全部收合' },
  { name: 'scrollToIndex(index)', type: '(index: number) => void', desc: 'virtual 時捲到第 index 列（篩選、排序後的順序；超出範圍夾到兩端）；在收合的組裡會先打開' },
  { name: 'scrollToKey(key)', type: '(key) => boolean', desc: 'virtual 時捲到某個列鍵；找不到回傳 false' },
]

const tableSlots = [
  { name: 'cell', params: '{ item, column, value }', desc: '自訂單一格內容（其他格照 columns 預設顯示）' },
  { name: 'summary-cell', params: '{ column, value, rows, group? }', desc: '自訂合計列、每一組小計的某一格（有設定 summary 的欄位）；是小計時 group 是那一組的值' },
  { name: 'group', params: '{ value, label, rows, column, collapsed, continued }', desc: '自己畫組名那一列，前面的收合鈕、後面的小計照舊。value 是那一組的值（沒有資料的是 null）、label 是組名、rows 是整組的每一列、continued 是接著前一頁的' },
  { name: 'expand', params: '{ item, index }', desc: '展開明細；提供時自動多一個展開欄' },
  { name: 'selection-actions', params: '{ keys, rows, clear }', desc: '有勾選時出現在「已選 N 筆」旁的批次動作' },
  { name: 'table-row', params: '{ item, index }', desc: '整列自訂（需自行輸出 <tr>）；不提供時依 columns 畫出每一格。用它時勾選、展開、row-click 要自己處理' },
  { name: 'footer', params: '—', desc: '表格底部（<tfoot> 內容）' },
  { name: 'left-controls / right-controls', params: '—', desc: '上方控制列左右兩側（搜尋框旁）' },
  { name: 'bottom-left-controls / bottom-right-controls', params: '—', desc: '下方控制列左右兩側' },
  { name: 'modals', params: '—', desc: '元件最後面的額外內容（例如與表格相關的對話框）' },
]

// 多層表頭：DutInfo 兩層、量測結果三層
const groupedColumns = [
  { key: 'seq', title: '序號', align: 'start', width: 72 },
  {
    title: 'DutInfo',
    children: [
      { key: 'bump', title: 'Die.Bump', align: 'end' },
      { key: 'net', title: 'Die.NetName', align: 'end' },
      { key: 'channel', title: 'Function Channel', align: 'end' },
    ],
  },
  {
    title: '量測結果',
    // 整欄的顏色：表頭與底下所有欄位的儲存格一起變色
    color: 'success',
    children: [
      {
        title: '電阻（mΩ）',
        children: [
          { key: 'rMin', title: 'Min', align: 'end' },
          { key: 'rMax', title: 'Max', align: 'end' },
        ],
      },
      // 儲存格依資料上色（同 Vuetify 的 cellProps）
      { key: 'judge', title: '判定', cellProps: ({ value }) => ({ class: value === 'NG' ? 'font-semibold bg-danger-subtle text-danger-on-subtle' : '' }) },
    ],
  },
]

const dutRows = Array.from({ length: 12 }, (_, i) => {
  const rMin = +(18 + ((i * 7) % 9) * 0.37).toFixed(2)
  const rMax = +(rMin + 0.8 + ((i * 3) % 5) * 0.21).toFixed(2)
  return {
    id: i + 1,
    seq: i + 1,
    bump: `B${String(101 + i * 3).padStart(4, '0')}`,
    net: ['VDD', 'VSS', 'CLK', 'DQ0', 'DQ1', 'ADDR3'][i % 6],
    channel: `CH${(i % 8) + 1}`,
    rMin,
    rMax,
    judge: rMax > 21.5 ? 'NG' : 'OK',
  }
})

const groupedSample = `<ChptTable :columns="columns" :data="rows" />

const columns = [
  { key: 'seq', title: '序號', align: 'start' },
  {
    title: 'DutInfo',                       // 群組欄：只有標題，橫跨底下的欄位
    children: [
      { key: 'bump', title: 'Die.Bump', align: 'end' },
      { key: 'net', title: 'Die.NetName', align: 'end' },
      { key: 'channel', title: 'Function Channel', align: 'end' },
    ],
  },
  {
    title: '量測結果',
    color: 'success',                       // 整欄（含底下所有欄位與儲存格）用綠色
    children: [
      { title: '電阻（mΩ）', children: [      // 可以再往下巢狀
        { key: 'rMin', title: 'Min', align: 'end' },
        { key: 'rMax', title: 'Max', align: 'end' },
      ] },
      { key: 'judge', title: '判定',          // 沒有 children：自動延伸到最後一層
        cellProps: ({ value }) => ({ class: value === 'NG' ? 'font-semibold bg-danger-subtle text-danger-on-subtle' : '' }) },
    ],
  },
]`

const tableAdvancedSample = `<ChptTable
  v-model:selected-keys="selected"
  :columns="columns"
  :data="orders"
  row-key="id"
  selectable
  resizable
  :is-row-selectable="row => row.status !== '已結案'"
  :row-class="row => (row.yield < 95 ? 'warning-row' : '')"
  @row-click="row => router.push(\`/orders/\${row.id}\`)"
>
  <template #selection-actions="{ rows }">
    <ChptButton size="xs" @click="dispatch(rows)">批次派工</ChptButton>
  </template>
  <template #expand="{ item }">…工單明細…</template>
</ChptTable>`

const tableFilterSample = `<ChptTable v-model:filters="filters" filterable :columns="columns" :data="orders" />

const columns = [
  { key: 'no', title: '工單', filterable: 'text' },     // 打字：包含哪些字
  { key: 'line', title: '產線' },                       // 文字：勾選現有的值
  { key: 'status', title: '狀態', filterOptions: [{ value: 'run', label: '生產中' }, { value: 'hold', label: '待料' }] },
  { key: 'qty', title: '數量', align: 'end' },          // 數字：最小～最大
  { key: 'due', title: '交期' },                        // 日期：從哪天到哪天
  { key: 'note', title: '備註', filterable: false },
]

const filters = ref({})   // TypeScript：ref<TableChangeEvent['filters']>({})
// 勾選的是陣列（null 是沒有資料的）、打字的是字串、範圍頭尾都算，可以只給一邊
filters.value = { status: ['hold', null], no: '20260901', qty: { from: 1000 }, due: { from: '2026-10-01', to: '2026-10-31' } }`

const tableRemoteSample = `<ChptTable
  remote
  filterable
  :columns="columns"    <!-- 要勾選的欄位給 filterOptions，數字、日期欄寫 sortType -->
  :data="rows"          <!-- 只放當頁 -->
  :total="total"
  :loading="loading"
  @change="fetch"       <!-- { page, pageSize, sortColumns, query, filters, reason } -->
/>

async function fetch({ page, pageSize, sortColumns, query, filters }) {
  loading.value = true
  const res = await api.list({ page, pageSize, sort: sortColumns, q: query, filters })
  rows.value = res.items
  total.value = res.total
  loading.value = false
}`

const tableSample = `<ChptTable
  :columns="[{ key: 'name', title: '姓名', sortable: true }]"
  :data="rows"
  :default-page-size="5"
  pagination-position="bottom"
  @search="onSearch"
/>`

const plainSample = `<ChptTable
  :columns="[{ key: 'name', title: '姓名', align: 'start' }]"
  :data="rows"
  :searchable="false"
  :paginated="false"
  :sortable="false"
/>`

const fixedTableSample = `<ChptFixedTable
  :columns="[{ title: 'ID', dataIndex: 'id', width: 80, defaultFixed: true }]"
  :data="rows"
  is-keep
  is-filter
  show-search
  v-model:fixed-columns="fixedCols"
/>`

const paginationSample = `<ChptPagination
  v-model:current-page="page"
  v-model:items-per-page="size"
  :total-items="250"
  variant="full"
  show-summary
  @change="onPageChange"
/>`

const filterSample = `<ChptFilter v-model="value" type="select" label="部門" :options="options" />

<ChptFilter v-model="multi" type="dropdown" label="狀態" :options="options" />

<ChptFilter v-model="multi" type="tag" label="標籤" :options="options" />`

const filterBarSample = `<ChptFilterBar
  v-model="state"
  :filters="barFilters"
  :count="42"
  count-label="筆資料"
/>`

// ---- API 資料（與元件 props/emits 對齊） ----
const tableProps = [
  { name: 'data', type: 'DataRow[]', def: '[]', desc: '資料列（每列為物件）；更新時保留目前頁碼（頁數變少時拉回最後一頁），搜尋與排序才回到第 1 頁' },
  { name: 'columns', type: 'Column[]', def: '[]', desc: "欄位（參考 Vuetify 的 headers）：{ key, title, sortable?, sortType?, align?: 'start' | 'center' | 'end', width?, minWidth?, resizable?, children?, color?, headerProps?, cellProps?, fixed?: 'start' | 'end', summary?, summaryFormat?, filterable?, filterOptions?, merge? }。有 children 的是群組欄（多層表頭，可巢狀），本身不排序、不顯示資料；color（'accent' | 'success' | 'warning' | 'danger' | 'info' | 'neutral'）讓整欄的表頭與儲存格一起變色，設在群組上時底下的欄位沿用；headerProps 綁到這一欄的 <th>（class 或 style 有顏色時取代表格預設的表頭顏色）；cellProps 綁到每個 <td>，可以是物件或 ({ item, value, column, index }) => 屬性；fixed 讓欄位在橫向捲動時固定在左（start）或右（end），設在最上層欄位，左固定排到最前、右固定排到最後，容器太窄、留給其他欄位不到 100px 時暫時放開；summary 為合計列的彙總方式（'sum' | 'avg' | 'min' | 'max' | 'count' 或 (values, rows) => 值），summaryFormat 為顯示格式；行內編輯見下方 editable / editor / editOptions / validate" },
  { name: 'columns[].filterable', type: "boolean | 'list' | 'range' | 'text'", def: '—', desc: '這一欄要不要篩選鈕（需要 key），沒寫的看 filterable。true 時看內容：文字用勾選清單，數字、日期用範圍；也可以指定勾選清單、範圍、包含哪些字' },
  { name: 'columns[].filterOptions', type: '({ value, label } | string | number)[]', def: '—', desc: '勾選清單列哪些、照什麼順序、叫什麼名字；沒給的列現有的每一個值，下拉編輯的欄位用 editOptions。remote 時要給才列得出全部' },
  { name: 'columns[].merge', type: 'boolean | (row) => unknown', def: '—', desc: '上下相同的格子合併成一格；給函式時，回傳的一樣才合併。左邊合併的欄位不一樣、換頁、隔著明細或組名就分開，可以編輯的格子和 tree 不合併' },
  { name: 'columns[].editable', type: 'boolean | (row) => boolean', def: '—', desc: '行內編輯：這一欄的格子可以直接改（需要 key）；給函式時依那一列決定' },
  { name: 'columns[].editor / columns[].editOptions', type: "'text' | 'number' | 'select' / { label, value }[]", def: "'text' / —", desc: '編輯器；下拉時的選項（格子顯示選項的 label，送出選項原本的值）。數字欄清空得到 null' },
  { name: 'columns[].validate', type: '(value, row) => string | boolean | void', def: '—', desc: '送出前檢查：回傳錯誤訊息或 false 時不送出，留在編輯狀態並顯示訊息' },
  { name: 'editTrigger', type: "'dblclick' | 'click'", def: "'dblclick'", desc: '可編輯的格子怎麼開始編輯；鍵盤一律是 Enter / F2' },
  { name: 'searchable', type: 'boolean', def: 'true', desc: '搜尋框；頁面自己有查詢條件時設 false。打字篩選到一半關掉，會回到全部的資料' },
  { name: 'paginated', type: 'boolean', def: 'true', desc: '分頁；false 時一次列出全部，也不顯示總筆數，全選就是全部。資料多時不要關，或改用 virtual' },
  { name: 'sortable', type: 'boolean', def: 'true', desc: '點欄名排序；欄位自己有寫 sortable 的照欄位的' },
  { name: 'searchPlaceholder', type: 'string', def: "'輸入關鍵字搜尋...'", desc: '搜尋框提示；本地模式邊打邊篩並回到第 1 頁，停止輸入後報讀符合筆數，有關鍵字時出現清除鈕' },
  { name: 'ariaLabel', type: 'string', def: 'undefined', desc: '表格的無障礙名稱，也用來命名可捲動的區域（內容超出時可用 Tab 聚焦、方向鍵捲動）。一頁多個表格時請給' },
  { name: 'noDataText', type: 'string', def: "'無資料'", desc: '沒有資料時的文字；有資料、只是都不符合搜尋或篩選時，顯示「沒有符合條件的資料」' },
  { name: 'defaultPageSize', type: 'number', def: '5', desc: '每頁預設筆數' },
  { name: 'defaultSort', type: 'object', def: '{ column: null, direction: asc }', desc: '預設排序' },
  { name: 'customFilter', type: '(data, query)=>[]|null', def: 'null', desc: '自訂過濾函數' },
  { name: 'paginationPosition', type: "'top'|'bottom'|'both'", def: "'top'", desc: '分頁列位置' },
  { name: 'paginationLabel', type: 'string', def: "''", desc: '分頁導航的名稱；同一頁有多個表格時各給一個，螢幕閱讀器才分得出來' },
  { name: 'containerBgColor / containerRounded / containerShadow', type: 'string', def: '…', desc: '容器樣式 class' },
  { name: 'headerBgGradient / headerTextColor / groupHeaderTextColor', type: 'string', def: "'from-accent-subtle to-accent-subtle' / 'text-content-primary' / 'text-accent'", desc: '表頭底色（漸層 class）、欄位標題文字色、群組標題文字色' },
  { name: 'evenRowBgColor / hoverRowBgColor', type: 'string', def: 'rgb(var(--t-surface-secondary)) / rgb(var(--t-accent-subtle))', desc: '偶數列／hover 列底色（CSS 色值；用主題變數才會跟著深色模式）' },
  { name: 'fontSize', type: 'string', def: "'text-xs'", desc: '字級 class' },
  { name: 'rowKey', type: "string | (row) => key", def: "'id'", desc: '每列唯一鍵；勾選、展開跨頁保留，資料更新後還在編輯同一筆，都靠它（沒有時看內容與列序推測，不穩定）' },
  { name: 'selectable', type: "boolean | 'single'", def: 'false', desc: '勾選列：多選或單選。多選時按住 Shift 勾一整段；表頭的全選只勾這一頁' },
  { name: 'selectedKeys', type: 'key[]', def: '—', desc: '已勾選的鍵（v-model:selected-keys）' },
  { name: 'isRowSelectable', type: '(row) => boolean', def: '—', desc: '哪些列可以勾' },
  { name: 'selectionSummary', type: 'boolean', def: 'true', desc: '上方的「已選 N 筆 / 全選 N 筆 / 清除」摘要，全選在勾滿這一頁、別頁還有時才出現；搭配 ChptBulkActionBar 時設 false' },
  { name: 'expandedKeys / isRowExpandable', type: 'key[] / (row) => boolean', def: '—', desc: '已展開的列（v-model:expanded-keys）；需提供 #expand 插槽' },
  { name: 'remote / total', type: 'boolean / number', def: 'false / —', desc: '伺服器端模式：不在前端過濾排序分頁，送 change 事件' },
  { name: 'loading / loadingText', type: 'boolean / string', def: "false / '載入中'", desc: '半透明遮罩＋Spinner，table 設 aria-busy' },
  { name: 'resizable', type: 'boolean', def: 'false', desc: '可拖曳欄寬（欄位可設 width / minWidth / resizable:false）；開啟後沒設 width 的欄位是 140px，最窄 48px，有篩選鈕的 72px' },
  { name: 'rowClass', type: 'string | (row, index) => class', def: '—', desc: '每列額外的 class（例如內建的 warning-row）' },
  { name: 'summaryLabel / summaryScope', type: "string / 'all' | 'page'", def: "語系（繁中「合計」）/ 'all'", desc: "合計列的標籤；合計範圍（篩選後的全部資料或這一頁）。欄位設 summary（'sum' | 'avg' | 'min' | 'max' | 'count' | (values, rows) => 值）與 summaryFormat 時出現合計列" },
  { name: 'groupBy', type: 'string | (row) => unknown', def: '—', desc: '分組：欄位的 key，或給函式自己決定。同一組排在一起，前面一列寫組名、幾筆、小計（有 summary 的欄位），可以收合。remote 時組照伺服器給的順序，不寫幾筆和小計；不能跟 tree 一起用' },
  { name: 'collapsedGroups', type: '(string | number | boolean | null)[]', def: '—', desc: '收合的組（v-model:collapsed-groups），寫那一組的值，沒有資料的是 null；沒綁時自己記著' },
  { name: 'defaultCollapseAll', type: 'boolean', def: 'false', desc: '一開始全部收合，之後才出現的組也是（沒綁 collapsedGroups 時）' },
  { name: 'columnSettings', type: 'boolean', def: 'false', desc: '右上角「欄位」按鈕：使用者勾選要顯示的欄位（至少留一欄；群組底下全部隱藏時群組表頭也拿掉）' },
  { name: 'hiddenColumns', type: 'string[]', def: '—', desc: '隱藏的欄位（欄位 key，沒有 key 時用 title；v-model:hidden-columns）' },
  { name: 'filterable', type: 'boolean', def: 'false', desc: '欄名旁顯示篩選鈕；個別欄位用 columns[].filterable 決定' },
  { name: 'filters', type: 'TableColumnFilters', def: '—', desc: "每一欄的篩選（v-model:filters），欄位的 key 對應條件：勾選的值 ['異常', null]（null 是沒有資料的）、包含的字 '馬達'、範圍 { from, to }（頭尾都算，可以只給一邊；日期寫 '2026-10-01'）。沒打開 filterable 也能從外面篩" },
  { name: 'filterSummary', type: 'boolean', def: 'true', desc: '正在篩的條件列在表格上方，可以一個一個取消，藏起來的欄位也看得到；自己用 ChptActiveFilters 列出來時設 false' },
  { name: 'persistKey', type: 'string', def: '—', desc: '把隱藏的欄位與欄寬記在 localStorage（鍵為 chpt-table:{persistKey}），重新整理後還在；每張表格給不同的值' },
  { name: 'tree / childrenKey', type: 'boolean / string', def: "false / 'children'", desc: '樹狀資料：子列縮排顯示在父列下方；排序在兄弟之間、搜尋保留上層並自動展開、分頁以最上層計算。請給 rowKey' },
  { name: 'treeExpandedKeys / defaultExpandAll / treeIndent', type: 'key[] / boolean / number', def: '— / false / 16', desc: '已展開的節點（v-model:tree-expanded-keys）、一開始全部展開、每層縮排（px）' },
  { name: 'maxHeight', type: 'number | string', def: '—', desc: "表格（含表頭）最高到哪裡，超過就在裡面上下捲，表頭與合計列留著；資料少時跟著變矮。數字是 px，也可以給 CSS 值；百分比算整個元件（含工具列、分頁），'100%' 是最高填滿外層，外層要有固定高度" },
  { name: 'virtual', type: 'boolean', def: 'false', desc: '虛擬捲動：不分頁，表格固定高度上下捲，只畫看得到的列；全選是全部資料' },
  { name: 'height', type: 'string', def: "'28rem'", desc: "virtual 時表格（含表頭）的高度（CSS 值）；百分比算整個元件，'100%' 是填滿外層。資料少時要跟著變矮，改給 maxHeight" },
  { name: 'rowHeight', type: 'number', def: '32', desc: 'virtual 時每列的高度（px）。儲存格內容比它高會撐高列、捲動位置偏移，請配合內容設定' },
  { name: 'overscan', type: 'number', def: '8', desc: 'virtual 時可視範圍上下各多畫幾列' },
  { name: 'reachBottomThreshold', type: 'number', def: '120', desc: 'virtual 時距離底部多少 px 送出 reach-bottom' },
  { name: 'controlBgColor / bottomControlBgColor', type: 'string', def: "'bg-surface-primary' / 'bg-surface-secondary'", desc: '上方／下方控制列的背景 class' },
]
const tableEvents = [
  { name: 'update:page', params: '(page: number)', desc: '頁碼變更' },
  { name: 'update:pageSize', params: '(pageSize: number)', desc: '每頁筆數變更' },
  { name: 'search', params: '(query: string)', desc: '按 Enter、清空或按清除鈕時送出（打字當下不送；遠端模式在這裡查詢）' },
  { name: 'sort', params: '(info)', desc: '排序變更（多欄依點擊順序）' },
  { name: 'change', params: '({ page, pageSize, sortColumns, query, filters, reason })', desc: '任何會影響查詢的變動（remote 模式接 API 用）' },
  { name: 'update:filters', params: '(filters)', desc: '使用者改了某一欄的篩選' },
  { name: 'update:selectedKeys / selection-change', params: '(keys) / (keys, rows)', desc: '勾選變更；rows 含其他頁已勾的列' },
  { name: 'update:expandedKeys', params: '(keys)', desc: '展開變更' },
  { name: 'row-click', params: '(row, index, event)', desc: '點列或列聚焦時按 Enter；點列內按鈕 / 核取方塊不算。有監聽時列才可聚焦' },
  { name: 'column-resize', params: '({ key, width })', desc: '欄寬調整完成（可存到使用者偏好）' },
  { name: 'update:treeExpandedKeys', params: '(keys)', desc: '樹節點展開 / 收合' },
  { name: 'update:collapsedGroups', params: '(values)', desc: '組收合 / 展開；搜尋時先全部打開，那時候的收合不送' },
  { name: 'update:hiddenColumns', params: '(keys)', desc: '使用者在欄位設定裡顯示 / 隱藏欄位' },
  { name: 'reach-bottom', params: '—', desc: 'virtual 時捲到接近底部（無限捲動載入下一批；loading 時不送，資料變多前只送一次）' },
  { name: 'cell-change', params: '({ item, key, value, oldValue, column, index })', desc: '行內編輯送出（值有變才送）；表格不會自己改資料，請在這裡更新。編輯到一半資料更新了，item 是現在的那一筆' },
]

const fixedTableProps = [
  { name: 'columns', type: 'ChptFixedTableColumn[]', def: '[]', desc: '欄位：{ title, dataIndex, width, defaultFixed?, format?, showUnfixedIcon? }。showUnfixedIcon 讓固定的圖示一直顯示；晚一點才載入或換掉時，已經固定的欄位留著' },
  { name: 'data', type: 'Record<string, unknown>[]', def: '[]', desc: '資料列' },
  { name: 'isKeep', type: 'boolean', def: 'true', desc: '啟用欄位固定功能' },
  { name: 'isFilter', type: 'boolean', def: 'true', desc: '啟用欄位篩選' },
  { name: 'filterColumns', type: 'string[]', def: '[]', desc: '已套用篩選欄位（v-model:filter-columns）' },
  { name: 'isFixed', type: 'boolean', def: 'true', desc: '固定表頭（垂直捲動）' },
  { name: 'fixedColumns', type: 'string[]', def: '[]', desc: '已固定欄位（v-model:fixed-columns），照這個順序排在最前面。沒給時照欄位的 defaultFixed' },
  { name: 'showSearch', type: 'boolean', def: 'true', desc: '顯示全文搜尋框' },
  { name: 'searchText', type: 'string', def: "''", desc: '外部搜尋文字（v-model:search-text）' },
  { name: 'viewportOffset', type: 'number|string', def: '0', desc: '視口偏移（配合固定 header）' },
  { name: 'isPagination', type: 'boolean', def: 'false', desc: '啟用分頁' },
  { name: 'defaultPageSize', type: 'number', def: '50', desc: '分頁每頁筆數' },
  { name: 'headerFontSize / cellFontSize', type: 'string', def: 'sm / xs', desc: '表頭／內容字級' },
  { name: 'divideColor / divideOpacity / divideDirection / divideSize', type: 'string', def: "'stroke-light' / '100' / 'y' / '1'", desc: '格線樣式；顏色用主題色名（組成 divide-{color}）' },
]
const fixedTableEvents = [
  { name: 'update:fixedColumns', params: '(value: string[])', desc: '固定欄位變更' },
  { name: 'update:searchText', params: '(value: string)', desc: '搜尋文字變更' },
  { name: 'update:filterColumns', params: '(value: string[])', desc: '篩選欄位變更' },
]
const fixedTableSlots = [
  { name: 'td-{dataIndex}', params: '{ column, row, rowIndex }', desc: '自己畫某一欄的內容，例如 td-status；其他欄照常。可以放輸入框、按鈕，捲走再回來時還在' },
  { name: 'header', params: '—', desc: '換掉表格上面的搜尋框那一排' },
]

const paginationProps = [
  { name: 'currentPage', type: 'number', def: '1', desc: '目前頁碼（v-model:current-page）。不綁時元件自己記著，資料變少、那一頁不見了會退到最後一頁' },
  { name: 'itemsPerPage', type: 'number', def: '—', desc: '每頁筆數（v-model:items-per-page）' },
  { name: 'totalItems', type: 'number', def: '0', desc: '總資料筆數' },
  { name: 'pageCount', type: 'number', def: '—', desc: '總頁數；每頁不是剛好 itemsPerPage 筆時自己給，沒給的用筆數算。給了之後摘要只寫共幾筆' },
  { name: 'variant', type: "'full'|'compact'", def: "'full'", desc: '完整或精簡樣式' },
  { name: 'pageSizeOptions', type: 'number[]', def: '—', desc: '可選每頁筆數' },
  { name: 'showSummary', type: 'boolean', def: 'false', desc: '顯示總數摘要' },
  { name: 'showPageSize', type: 'boolean', def: 'false', desc: '顯示每頁筆數切換' },
  { name: 'bgColor', type: 'string', def: "''", desc: 'compact 背景 class' },
  { name: 'ariaLabel', type: 'string', def: 'locale', desc: '分頁導航的名稱；同一頁有兩個分頁時要各自取名' },
]
const paginationEvents = [
  { name: 'update:currentPage', params: '(page: number)', desc: '頁碼變更' },
  { name: 'update:itemsPerPage', params: '(size: number)', desc: '每頁筆數變更' },
  { name: 'change', params: '(page: number)', desc: '切頁完成' },
]

const filterProps = [
  { name: 'type', type: "'select'|'dropdown'|'tag'", def: "'select'", desc: '過濾器樣式' },
  { name: 'modelValue', type: 'string|number|Array', def: "''", desc: '選取值（select 單值；多選為陣列）' },
  { name: 'options', type: 'Array<string|number|{label,value}>', def: '[]', desc: '選項' },
  { name: 'label', type: 'string', def: "''", desc: '標籤；螢幕閱讀器也用它念出這是哪一個篩選' },
  { name: 'placeholder', type: 'string', def: "'全部'；tag 是 '搜尋'", desc: '沒選時顯示的字；tag 模式是搜尋框的提示' },
  { name: 'valueKey / labelKey', type: 'string', def: "'value' / 'label'", desc: '物件選項鍵名' },
  { name: 'showAllOption / allValue', type: 'boolean / string | number', def: "true / ''", desc: '是否顯示「全部」選項與它代表的值（select 模式）' },
  { name: 'showClearAll', type: 'boolean', def: 'true', desc: 'tag 模式是否顯示「清空」' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
  { name: 'size', type: "'xs' | 'sm' | 'md' | 'lg'", def: "'sm'", desc: '尺寸（select、dropdown 模式）' },
  { name: 'fullWidth', type: 'boolean', def: 'false', desc: '撐滿容器寬度（select 模式；dropdown 本來就撐滿）' },
  { name: 'selectClass / labelClass', type: 'string', def: "''", desc: '附加在下拉框（select 模式）／標籤上的 class' },
]
const filterEvents = [
  { name: 'update:modelValue', params: '(value)', desc: '選取值變更' },
]

// ---- ChptActiveFilters 示範 ----
const AF_STATUS = { running: '生產中', abnormal: '異常', done: '已完工' }
const AF_ROWS = [
  { no: 'WO-2412-0031', line: 'SMT-1', status: 'running' },
  { no: 'WO-2412-0032', line: 'SMT-1', status: 'abnormal' },
  { no: 'WO-2412-0033', line: 'SMT-2', status: 'running' },
  { no: 'WO-2412-0034', line: 'SMT-2', status: 'done' },
  { no: 'WO-2412-0035', line: 'DIP-1', status: 'abnormal' },
  { no: 'WO-2412-0036', line: 'DIP-1', status: 'running' },
]
const afFilterDefs = [
  { key: 'line', label: '產線', options: ['SMT-1', 'SMT-2', 'DIP-1'].map((v) => ({ value: v, label: v })) },
  { key: 'status', label: '狀態', options: Object.entries(AF_STATUS).map(([value, label]) => ({ value, label })) },
]
const afQuery = ref('WO-2412')
const afFilters = ref({ line: 'SMT-1', status: 'All' })
const afItems = computed(() => {
  const items = []
  if (afQuery.value) items.push({ key: 'q', label: '關鍵字', value: afQuery.value })
  for (const def of afFilterDefs) {
    const v = afFilters.value[def.key]
    if (v && v !== 'All') items.push({ key: def.key, label: def.label, value: def.options.find((o) => o.value === v)?.label ?? v })
  }
  // 權限限定的廠區：只顯示、不能移除
  items.push({ key: 'plant', label: '廠區', value: '竹科', removable: false })
  return items
})
const afRows = computed(() =>
  AF_ROWS.filter(
    (r) =>
      (!afQuery.value || r.no.includes(afQuery.value)) &&
      (!afFilters.value.line || afFilters.value.line === 'All' || r.line === afFilters.value.line) &&
      (!afFilters.value.status || afFilters.value.status === 'All' || r.status === afFilters.value.status),
  ),
)
function afRemove(item) {
  if (item.key === 'q') afQuery.value = ''
  else afFilters.value = { ...afFilters.value, [item.key]: 'All' }
}
function afClear() {
  afQuery.value = ''
  afFilters.value = { line: 'All', status: 'All' }
}
const afReturnFocus = () => document.querySelector('#af-demo-search input')
const activeFiltersSample = `<ChptActiveFilters
  :items="activeItems"
  return-focus="#wo-search"
  @remove="(item) => (filters[item.key] = '')"
  @clear="resetFilters"
/>

// 把篩選狀態轉成 items
const activeItems = computed(() => [
  filters.q && { key: 'q', label: '關鍵字', value: filters.q },
  filters.line && { key: 'line', label: '產線', value: filters.line },
  { key: 'plant', label: '廠區', value: '竹科', removable: false }, // 只顯示
].filter(Boolean))`
const activeFiltersProps = [
  { name: 'items', type: 'ActiveFilterItem[]', def: '[]', desc: '目前套用的條件；也可以用 v-model:items' },
  { name: 'max', type: 'number', def: '0', desc: '最多顯示幾個，其餘收成「還有 N 個」；0 = 全部顯示' },
  { name: 'clearMin', type: 'number', def: '2', desc: '可移除的條件有幾個以上才顯示「清除全部」；0 = 不顯示' },
  { name: 'showLabel', type: 'boolean', def: 'true', desc: '前面顯示「篩選：」' },
  { name: 'label', type: 'string', def: "'篩選'", desc: '群組名稱' },
  { name: 'clearText', type: 'string', def: "'清除全部'", desc: '「清除全部」的文字' },
  { name: 'returnFocus', type: 'string | HTMLElement | () => HTMLElement', def: '—', desc: '全部清掉後焦點移到哪裡（例如搜尋框）' },
  { name: 'size', type: "'xs' | 'sm' | 'md' | 'lg' | 'xl'", def: "'md'", desc: '尺寸' },
]
const activeFilterItemRows = [
  { name: 'key', type: 'string', def: '—', desc: '唯一識別' },
  { name: 'label', type: 'string', def: '—', desc: '欄位名稱（產線）' },
  { name: 'value', type: 'string', def: '—', desc: '顯示的值（SMT-1）' },
  { name: 'removable', type: 'boolean', def: 'true', desc: 'false 時只顯示、不能移除' },
]
const activeFiltersEvents = [
  { name: 'remove', params: '(item)', desc: '移除一個條件' },
  { name: 'clear', params: '(removed: ActiveFilterItem[])', desc: '按「清除全部」（只含可移除的條件）' },
  { name: 'update:items', params: '(items)', desc: 'v-model:items：剩下的條件' },
]

const filterBarProps = [
  { name: 'filters', type: 'FilterItem[]', def: '[]', desc: '欄位：{ key, label, options, allLabel?, allCount? }' },
  { name: 'modelValue', type: 'Record<string,string>', def: '{}', desc: '各欄選取值（key→value）' },
  { name: 'showCount / count / countLabel', type: 'boolean/number/string', def: '—', desc: '結果筆數顯示' },
]
const filterBarEvents = [{ name: 'update:modelValue', params: '(value)', desc: '選取狀態變更' }]
// ===== ChptColumnSettings =====
const woColumns = [
  { key: 'wo', title: '工單號', sortable: true },
  { key: 'line', title: '產線' },
  { key: 'product', title: '品名' },
  { key: 'qty', title: '數量', align: 'right' },
  { key: 'due', title: '交期' },
  { key: 'status', title: '狀態' },
  { key: 'owner', title: '負責人' },
  { key: 'note', title: '備註' },
]
const woSettingColumns = [
  { key: 'wo', label: '工單號', locked: true },
  { key: 'line', label: '產線' },
  { key: 'product', label: '品名' },
  { key: 'qty', label: '數量' },
  { key: 'due', label: '交期' },
  { key: 'status', label: '狀態' },
  { key: 'owner', label: '負責人', hidden: true },
  { key: 'note', label: '備註', hidden: true },
]
const woRows = Array.from({ length: 12 }, (_, i) => ({
  id: i + 1,
  wo: `WO-2412-${String(i + 1).padStart(3, '0')}`,
  line: ['SMT-1', 'SMT-2', 'DIP-1'][i % 3],
  product: ['主機板 A', '電源板 B', '控制板 C', '感測模組 D'][i % 4],
  qty: 200 + ((i * 137) % 900),
  due: `12/${String(10 + (i % 15)).padStart(2, '0')}`,
  status: ['生產中', '待料', '已完成'][i % 3],
  owner: ['王小明', '陳美玲', '林志豪'][i % 3],
  note: i % 4 === 0 ? '急件' : '',
}))
const woSettings = ref(null)
const woShownColumns = computed(() => applyColumnSettings(woColumns, woSettings.value))
const woSettingsText = computed(() => {
  const s = woSettings.value
  if (!s) return '—'
  const pinned = Object.entries(s.fixed).filter(([, v]) => v).map(([k, v]) => `${k}→${v}`)
  return `隱藏 ${s.hidden.join('、') || '無'}；固定 ${pinned.join('、') || '無'}`
})
/* eslint-disable no-useless-escape -- 範例字串裡的結束標籤必須跳脫，否則 SFC 解析器會把 script 區塊提前收尾 */
const columnSettingsSample = `<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChptTable, ChptColumnSettings, applyColumnSettings, type ColumnSettingsState } from '@/components/library'

const columns = [
  { key: 'wo', title: '工單號' },
  { key: 'line', title: '產線' },
  { key: 'qty', title: '數量' },
  { key: 'note', title: '備註' },
]
// 面板上的名稱與預設值（可以只列一部分欄位）
const settingColumns = [
  { key: 'wo', label: '工單號', locked: true }, // 一定顯示、不能拖
  { key: 'line', label: '產線' },
  { key: 'qty', label: '數量' },
  { key: 'note', label: '備註', hidden: true }, // 預設隱藏
]
const settings = ref<ColumnSettingsState | null>(null) // 建立後元件會送出記住的設定或預設值
const shownColumns = computed(() => applyColumnSettings(columns, settings.value))
<\/script>

<template>
  <ChptTable :columns="shownColumns" :data="rows">
    <template #right-controls>
      <ChptColumnSettings v-model="settings" :columns="settingColumns" persist-key="work-orders" pinnable />
    </template>
  </ChptTable>
</template>`
/* eslint-enable no-useless-escape */
const columnSettingsProps = [
  { name: 'columns', type: 'ColumnSettingsColumn[]', def: '—', desc: '可以設定的欄位：key、顯示名稱、預設隱藏 / 固定、鎖定' },
  { name: 'modelValue', type: 'ColumnSettingsState | null', def: 'null', desc: 'v-model：{ order, hidden, fixed }；沒給時建立後送出一次（記住的設定或預設值）' },
  { name: 'persistKey', type: 'string', def: "''", desc: '記在瀏覽器（localStorage，chpt-columns:{persistKey}）；外部給 v-model 時以外部為準' },
  { name: 'reorderable', type: 'boolean', def: 'true', desc: '可以拖曳 / 鍵盤調整順序' },
  { name: 'pinnable', type: 'boolean', def: 'false', desc: '每欄顯示「固定在左側 / 右側」切換鈕' },
  { name: 'minVisible', type: 'number', def: '1', desc: '至少顯示幾欄（最後幾欄的勾選框停用）' },
  { name: 'inline', type: 'boolean', def: 'false', desc: '直接顯示面板，不用按鈕彈出' },
  { name: 'label', type: 'string', def: '「欄位」', desc: '按鈕文字' },
  { name: 'placement', type: "'bottom-end' | …", def: "'bottom-end'", desc: '彈出面板的位置' },
  { name: 'size', type: "'sm' | 'md'", def: "'sm'", desc: '按鈕大小（sm 與 ChptTable 工具列同高）' },
]
const columnSettingsEvents = [
  { name: 'update:modelValue', params: '(state)', desc: '設定改變（含建立時補送的初始值、欄位定義變更後的補齊）' },
  { name: 'change', params: '(state)', desc: '使用者改了設定（勾選、排序、固定、重設）' },
  { name: 'reset', params: '()', desc: '按下「重設」' },
]
const columnSettingsMethods = [{ name: 'reset()', params: '—', desc: '回到預設設定' }]
const columnSettingsColumnRows = [
  { name: 'key', type: 'string', def: '—', desc: '對應表格欄位的 key（沒有 key 的欄用 title）' },
  { name: 'label', type: 'string', def: '—', desc: '面板上顯示的名稱' },
  { name: 'locked', type: 'boolean', def: 'false', desc: '一定顯示、不能拖曳' },
  { name: 'hidden', type: 'boolean', def: 'false', desc: '預設隱藏' },
  { name: 'fixed', type: "'start' | 'end'", def: '—', desc: '預設固定在左 / 右側' },
]
const columnSettingsFns = [
  { name: 'applyColumnSettings(columns, state, { keyOf? })', type: 'C[]', def: '—', desc: '套到表格欄位：拿掉隱藏、照順序排、套用固定；state 為 null 時原樣回傳' },
  { name: 'normalizeColumnSettings(columns, state, minVisible?)', type: 'ColumnSettingsState', def: '—', desc: '依目前欄位整理設定（從後端讀回來時用）' },
  { name: 'defaultColumnSettings(columns)', type: 'ColumnSettingsState', def: '—', desc: '預設設定' },
  { name: 'sameColumnSettings(a, b)', type: 'boolean', def: '—', desc: '兩份設定是否相同' },
  { name: 'orderedColumnKeys(state)', type: 'string[]', def: '—', desc: '依顯示順序排好的 key（固定在左的在前、右的在後）' },
]
</script>
