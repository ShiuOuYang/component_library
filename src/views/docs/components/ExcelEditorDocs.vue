<template>
  <div class="w-full px-8 py-12">
    <div class="mb-12">
      <div class="flex items-center space-x-4 mb-4">
        <span class="text-3xl">📑</span>
        <h1 class="text-4xl font-bold text-content-primary">Excel 編輯器</h1>
      </div>
      <p class="text-content-secondary text-lg max-w-4xl">
        ChptExcelEditor — 仿原生 Excel 的試算表元件：多工作表、就地編輯、公式引擎、
        格式化、合併儲存格、複製貼上、復原重做，並可匯出 <code>.xlsx</code>。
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

    <!-- ============ 功能特色 ============ -->
    <section id="excel-features" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">功能特色</h2>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">📑 多工作表</p>
            <p class="text-xs text-content-secondary">可新增／重新命名／刪除工作表，底部頁籤切換。</p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">🧮 公式引擎與提示</p>
            <p class="text-xs text-content-secondary">
              約 100 個函式：彙總（<code>SUM</code>／<code>SUMIFS</code>／<code>AVERAGEIF</code>…）、查找（<code>VLOOKUP</code>／<code>XLOOKUP</code>／<code>INDEX</code>+<code>MATCH</code>）、
              邏輯、文字、日期。型別轉換與錯誤值傳遞照 Excel。
              輸入 <code>=</code> 自動完成函式、<code>(</code> 後顯示<strong>參數提示</strong>，或點「fx」開啟函式面板。
            </p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">🎨 格式化工具列</p>
            <p class="text-xs text-content-secondary">粗體／斜體／底線、對齊、插入／刪除列欄、合併儲存格、排序。</p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">⌨️ 鍵盤捷徑</p>
            <p class="text-xs text-content-secondary">方向鍵移動、Enter／Tab、<code>F2</code> 編輯、<code>Delete</code> 清除、<code>Ctrl+Z/Y/C/X/V/B/I/U</code>。</p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">🖱️ 範圍選取／拖曳多選</p>
            <p class="text-xs text-content-secondary">拖曳多選矩形範圍；拖曳右下角綠色把手可向下／向右填滿；點擊列／欄標題選取整列欄。</p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">📋 複製選取範圍</p>
            <p class="text-xs text-content-secondary">複製單格後多選貼上會自動<strong>填滿整個範圍</strong>；同時寫入<strong>系統剪貼簿</strong>（TSV＋HTML），可貼到 Excel／Word，也支援 <code>Ctrl+V</code> 貼入。</p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">📅 日期與時間</p>
            <p class="text-xs text-content-secondary">
              <code>TODAY</code>／<code>NOW</code>／<code>DATE</code>／<code>EDATE</code>／<code>EOMONTH</code>／<code>DATEDIF</code>／<code>NETWORKDAYS</code>／<code>WORKDAY</code>／<code>WEEKDAY</code>…
              日期是 Excel 序號（與 .xlsx 互通），<code>=B1-A1</code> 就是相差天數；手打 <code>2026-09-28</code> 可直接運算。
              <code>=TODAY()</code> 這類儲存格自動顯示成日期，數字格式選單也有日期 / 時間格式。
            </p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">🔗 跨工作表參照</p>
            <p class="text-xs text-content-secondary">
              <code>=SUM(Sheet1!B2:B10)</code>、<code>='Q1 Data'!A1</code>。在 Sheet1 插入 / 刪除列欄時，別張表指向它的參照會跟著移動（復原也一起還原）；
              工作表改名時所有公式跟著改名，刪除工作表則指向它的參照變成 <code>#REF!</code>。
            </p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <p class="font-semibold text-content-primary mb-1">📤 匯出 .xlsx</p>
            <p class="text-xs text-content-secondary">保留樣式、合併儲存格、欄寬，多工作表一次匯出。</p>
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
          上傳器在解析前會檢查檔案簽章：把 .txt 改名成 .xlsx 會送出 error，而不是一份空資料。
        </p>
        <ApiTable of="ChptExcelExporter" title="ChptExcelExporter Props" :rows="exporterProps" />
        <ApiTable of="ChptExcelExporter" title="ChptExcelExporter Events" :rows="exporterEvents" />
        <ApiTable of="ChptExcelUploader" title="ChptExcelUploader Props" :rows="uploaderProps" />
        <ApiTable of="ChptExcelUploader" title="ChptExcelUploader Events" :rows="uploaderEvents" />
      </DocLazy>
    </section>
  </div>
</template>

<script setup>
import DocLazy from './_DocLazy.vue'
import { ref } from 'vue'
import { ChptExcelEditor, ChptCodeBlock } from '@/components/library'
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

const editorProps = [
  { name: 'modelValue', type: 'Record<string, unknown>[]', def: '[]', desc: '目前工作表的值（v-model）。依列位置對應：第 i 個元素就是第 i+1 列，中間的空白列是 {}；每列以欄名 A、B… 為鍵，公式為計算結果。父層換成新資料或傳 [] 時，編輯器會跟著換並清空復原紀錄；把編輯器送出的值原樣（或同內容的複本）傳回則不會重載。公式、格式、合併儲存格、其他工作表不在這裡，要完整保存請用匯出' },
  { name: 'showToolbar', type: 'boolean', def: 'true', desc: '顯示格式化工具列' },
  { name: 'showSheetTabs', type: 'boolean', def: 'true', desc: '顯示工作表頁籤' },
  { name: 'rowCount / colCount', type: 'number', def: '—', desc: '預設列數／欄數' },
  { name: 'editable', type: 'boolean', def: 'true', desc: '是否可編輯' },
  { name: 'enableFormula', type: 'boolean', def: 'true', desc: '是否啟用公式' },
  { name: 'defaultFilename', type: 'string', def: "''", desc: '匯出預設檔名' },
  { name: 'defaultSheetName', type: 'string', def: "''", desc: '第一個工作表名稱' },
]
const editorEvents = [
  { name: 'update:modelValue', params: '(data)', desc: '資料變更（v-model）；公式送出的是計算結果' },
  { name: 'cell-change', params: '(cell)', desc: '儲存格變更' },
  { name: 'selection-change', params: '(range)', desc: '選取範圍變更' },
  { name: 'sheet-add / sheet-remove', params: '(sheet)', desc: '新增／移除工作表' },
  { name: 'export-start / export-complete / export-error', params: '(payload)', desc: '匯出流程事件' },
]
const editorExpose = [
  { name: 'exportExcel()', params: '—', desc: '程式化匯出 .xlsx' },
  { name: 'getData()', params: '—', desc: '目前工作表的值，格式同 modelValue（依列位置、空白列為 {}）' },
  { name: 'getCell(r, c)', params: '(row, col)', desc: '取得指定儲存格' },
  { name: 'undo() / redo()', params: '—', desc: '復原／重做' },
  { name: 'addSheet()', params: '—', desc: '新增工作表' },
  { name: 'clear()', params: '—', desc: '清空內容' },
]
</script>
