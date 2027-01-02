<template>
  <div
    ref="containerRef"
    class="chpt-excel-editor w-full rounded-xl border border-stroke-light bg-surface-primary text-content-primary shadow-sm overflow-hidden select-none"
    @pointerdown.capture="onPress"
    @mousedown="onGridMouseDown"
    @mouseup="onDocumentMouseUp"
    @keydown="onKeydown"
    @copy="onCopy"
    @cut="onCut"
    @paste="pasteFromSystem"
    tabindex="-1"
  >
    <!-- ===== 主工具列 ===== -->
    <div v-if="showToolbar" class="border-b border-stroke-light bg-surface-secondary">
      <div
        ref="toolbarRef"
        class="flex flex-wrap items-center gap-1 px-2 py-1.5 border-b border-stroke-light"
        role="toolbar"
        :aria-label="i18n.toolbar.label"
        @keydown="onToolbarKeydown"
        @focusin="syncToolStop($event.target as HTMLElement)"
      >
        <span class="px-2 text-xs font-semibold text-content-secondary">{{ i18n.excelEditor.title }}</span>

        <!-- 滑鼠按下時焦點留在表格，按完接著打字、用方向鍵移動 -->
        <template v-for="(group, g) in toolGroups" :key="g">
          <button
            v-for="tool in group"
            :key="tool.label"
            type="button"
            class="tb-btn"
            :class="[tool.look, { active: tool.on }]"
            v-disabled="!!tool.off"
            :aria-label="tool.label"
            :aria-pressed="tool.on"
            :title="tool.label"
            @mousedown.prevent
            @click="tool.run()"
          >{{ tool.text }}</button>
          <span class="tb-sep"></span>
        </template>

        <!-- 數值格式 -->
        <select
          class="h-7 px-2 text-xs text-content-primary bg-surface-primary border border-stroke-light rounded focus:outline-none focus:ring-1 focus:ring-success disabled:opacity-40 aria-disabled:opacity-40"
          :value="activeNumFmt"
          v-controlled
          v-disabled="!editable"
          @pointerdown="formatPicked = true"
          @keydown="formatPicked = false"
          @change="onFormatChange"
          :title="i18n.excelEditor.applyFormat"
          :aria-label="i18n.excelEditor.numberFormat"
        >
          <option value="">{{ i18n.excelEditor.formats.general }}</option>
          <option value="0">{{ i18n.excelEditor.formats.integer }}</option>
          <option value="0.00">{{ i18n.excelEditor.formats.decimal2 }}</option>
          <option value="#,##0">{{ i18n.excelEditor.formats.thousands }}</option>
          <option value="#,##0.00">{{ i18n.excelEditor.formats.thousandsDecimal }}</option>
          <option value="0%">{{ i18n.excelEditor.formats.percent }}</option>
          <option value="0.00%">{{ i18n.excelEditor.formats.percentDecimal }}</option>
          <option value="yyyy-mm-dd">{{ i18n.excelEditor.formats.date }}</option>
          <option value="yyyy-mm-dd hh:mm">{{ i18n.excelEditor.formats.dateTime }}</option>
          <option value="hh:mm">{{ i18n.excelEditor.formats.time }}</option>
          <option value="[h]:mm">{{ i18n.excelEditor.formats.duration }}</option>
        </select>
      </div>

      <!-- ===== 名稱框 + 公式列 ===== -->
      <div class="relative flex items-center gap-1 px-2 py-1 border-b border-stroke-light bg-surface-primary">
        <NameBox ref="nameBox" :at="cellRef(activeR, activeC)" :go="goTo" @cancel="focusGrid" />
        <template v-if="enableFormula">
          <span class="text-content-disabled">|</span>
          <button type="button"
            class="tb-btn !w-7 shrink-0"
            data-fx
            v-disabled="!editable"
            @click.stop="toggleFxPanel"
            :title="i18n.excelEditor.insertFunction"
            :aria-label="i18n.excelEditor.insertFunction"
            :aria-expanded="showFxPanel"
          >
            fx
          </button>
          <button type="button" class="tb-btn !w-7 shrink-0" data-fx v-disabled="!editable" :title="i18n.excelEditor.autoSum" :aria-label="i18n.excelEditor.autoSum" @click="autoSum">Σ</button>
        </template>
        <input
          v-bind="AS_TYPED"
          enterkeyhint="done"
          v-live
          v-model="formulaBarValue"
          ref="formulaInputRef"
          :readonly="!editable"
          class="formula-input min-w-0 flex-1 px-2 py-1 text-sm text-content-primary bg-surface-primary border border-stroke-default rounded focus:outline-none focus:ring-1 focus:ring-success"
          :placeholder="i18n.excelEditor.formulaPlaceholder"
          :aria-label="i18n.excelEditor.formulaBar"
          role="combobox"
          aria-autocomplete="list"
          :aria-expanded="formulaSuggestions.length > 0"
          :aria-controls="formulaSuggestions.length ? suggestId : undefined"
          :aria-activedescendant="formulaSuggestions.length ? `${suggestId}-${activeSuggestionIndex}` : undefined"
          @compositionstart="startDraft"
          @input="onFormulaInput"
          @keydown="onFormulaKeydown"
          @blur="onFormulaBlur"
          @focus="onFormulaFocus"
        />

        <!-- 自動完成建議 -->
        <div
          v-if="formulaSuggestions.length > 0"
          :id="suggestId"
          role="listbox"
          :aria-label="i18n.excelEditor.chooseFunction"
          v-stay-in-view
          class="absolute left-2 top-full z-dropdown mt-1 w-72 max-h-56 overflow-auto bg-surface-primary border border-stroke-default rounded-lg shadow-lg py-1"
          @mousedown.prevent.stop
        >
          <!-- 🔧 不往外傳：外層會把焦點拉回表格，公式打到一半就被寫進格子，按 Esc 也回不來 -->
          <div
            v-for="(fn, idx) in formulaSuggestions"
            :id="`${suggestId}-${idx}`"
            :key="fn.name"
            role="option"
            :aria-selected="idx === activeSuggestionIndex"
            class="px-3 py-1.5 cursor-pointer hover:bg-success-subtle"
            :class="{ 'bg-success-subtle-hover': idx === activeSuggestionIndex }"
            @mousedown="applySuggestion(fn)"
          >
            <span class="font-mono font-semibold text-success">{{ fn.name }}</span>
            <span class="text-xs text-content-tertiary ml-2">{{ describeFn(fn.name) }}</span>
          </div>
        </div>

        <!-- 函式參數提示。放在上面蓋住工具列：放下面會蓋住前兩列，那幾格就點不到、帶不進公式 -->
        <div
          v-if="formulaHint"
          class="absolute bottom-full left-24 right-2 z-40 mb-1 px-3 py-1.5 bg-info-subtle border border-info-subtle-border rounded-lg shadow-sm flex flex-wrap items-center gap-x-2"
        >
          <span class="font-mono font-semibold text-info-on-subtle">{{ formulaHint.name }}({{ formulaHint.args }})</span>
          <span class="text-xs text-accent">{{ describeFn(formulaHint.name) }}</span>
        </div>
      </div>
    </div>

    <!-- ===== 插入函式面板 ===== -->
    <div
      v-if="showFxPanel"
      data-fx
      class="border-b border-stroke-light bg-surface-secondary px-3 py-2 relative z-40"
    >
      <div class="flex items-center justify-between mb-2">
        <span class="text-xs font-semibold text-content-secondary">{{ i18n.excelEditor.chooseFunction }}</span>
        <button type="button" class="touch-target text-xs text-content-tertiary hover:text-content-primary" :aria-label="i18n.common.close" @click="showFxPanel = false">✕</button>
      </div>
      <div class="grid grid-cols-2 md:grid-cols-3 gap-1.5 max-h-40 overflow-auto">
        <button type="button"
          v-for="fn in FUNCTION_LIST"
          :key="fn.name"
          class="text-left px-2 py-1.5 text-xs bg-surface-primary border border-stroke-light rounded hover:border-success hover:bg-success-subtle transition-colors"
          @click="insertFunction(fn.name)"
        >
          <span class="font-mono font-semibold text-success">{{ fn.name }}</span>
          <span class="block text-[10px] text-content-tertiary">{{ describeFn(fn.name) }}</span>
        </button>
      </div>
    </div>

    <FindBar v-if="finding" ref="findBar" @close="closeFind" @undo="undo" />

    <!-- ===== 表格主體 ===== -->
    <!-- Tab 停在可捲動的表格區（原本停在外層，捲動區本身鍵盤到不了）；
         按鍵、複製貼上照樣冒泡到外層處理。外層 tabindex=-1，程式仍可把焦點拉回來。
         焦點在裡面的輸入框時不能停：往回離開時會先停在這裡，又被帶回去 -->
    <ChptContextMenu ref="gridMenuRef" class="relative" :items="[]" :disabled="!contextMenu" :label="menuLabel" :before-open="openGridMenu" @select="runGridMenu">
    <div
      ref="gridRef"
      class="relative overflow-auto excel-grid focus:outline-none"
      :class="{ 'has-ring': ring && !editing }"
      :style="headSize"
      :tabindex="ready ? -1 : 0"
      role="region"
      :aria-label="i18n.excelEditor.title"
      :aria-describedby="leaveId"
      @pointerdown="onCellPress"
      @mousedown="onHeadMouseDown"
      @dblclick="onDblClick"
      @keydown="onMenuKey"
      @focus="onGridFocus"
      @focusout="onGridFocusout"
    >
      <table class="grid-table" :aria-rowcount="shown.long ? rowTotal + 1 : undefined">
        <thead>
          <tr>
            <th class="grid-corner" @mousedown.prevent="isMenuPress($event) || selectAll()">
              <span class="sr-only">{{ i18n.common.selectAll }}</span>
              <span v-if="shown.long" class="row-sizer" aria-hidden="true">{{ widestNumber }}</span>
            </th>
            <th
              v-for="c in colTotal"
              :key="'c' + c"
              class="grid-col-header"
              :class="{ 'head-on': c >= selection.startC && c <= selection.endC, 'head-whole': hasWhole('col', c), 'freeze-right': c === activeSheet.freezeCols }"
              :style="colHeaderStyle(c)"
              :data-head="`col,${c}`"
            >
              {{ colName(c) }}
              <span v-if="editable" class="col-resize-handle"></span>
              <span v-for="({ text, bold }, i) in widest.get(c)" :key="i" class="col-sizer" :class="{ 'font-bold': bold }" aria-hidden="true">{{ text }}</span>
            </th>
          </tr>
        </thead>
        <tbody ref="bodyRef" class="text-sm" @mousedown="onCellMouseDown">
          <template v-for="{ key, gap, row: r, index } in shown.items" :key="key">
            <tr v-if="gap" v-bind="gap"></tr>
            <ExcelRow
              v-else
              :r="r"
              v-bind="marksOf(r)"
              :data-window-row="shown.long ? index : undefined"
              :aria-rowindex="shown.long ? r + 1 : undefined"
            />
          </template>
        </tbody>
      </table>
    </div>
    <span class="focus-cover" aria-hidden="true"></span>
    <!-- 表格裡的 Tab 是移到旁邊那格：告訴使用者怎麼離開（WCAG 2.1.2） -->
    <p :id="leaveId" :class="leave ? 'excel-leave' : 'sr-only'" data-excel-leave>{{ leave === 'ready' ? i18n.excelEditor.leaveReady : i18n.excelEditor.leaveHint }}</p>
    <!-- 按裡面的按鈕，焦點留在表格 -->
    <p v-if="tip" class="excel-leave" data-excel-tip>{{ tip }}<button v-if="offer" type="button" class="excel-offer" @mousedown.prevent.stop @click="offer.run()">{{ offer.label }}</button></p>
    </ChptContextMenu>

    <!-- ===== 工作表頁籤、選到的加起來多少 =====
         沒有頁籤時這一列一直都在：選好幾格才出現的話，下面的內容會跟著跳 -->
    <div v-if="showSheetTabs || statKeys.length" class="flex min-h-8 flex-wrap items-center border-t border-stroke-light bg-surface-secondary">
    <ChptContextMenu
      v-if="showSheetTabs"
      class="flex min-w-0 flex-[1_1_12rem] items-center gap-1 px-2 py-1.5 overflow-x-auto"
      :items="[]"
      :disabled="!contextMenu || !editable || !!renaming"
      :label="activeSheet.name"
      :before-open="openSheetMenu"
      @select="runSheetMenu"
    >
      <button v-if="editable" type="button" class="sheet-add" @click="addSheet" :title="i18n.excelEditor.addSheet" :aria-label="i18n.excelEditor.addSheet">＋</button>
      <div
        v-for="(sheet, idx) in sheets"
        :key="idx"
        class="sheet-tab"
        :class="{ active: idx === activeSheetIndex }"
        :data-sheet="idx"
        @click="pickSheet(idx)"
        @dblclick="startRenameSheet(idx)"
      >
        <input
          enterkeyhint="done"
          v-if="renaming === sheet"
          v-live
          v-model="renameSheetValue"
          ref="renameInput"
          class="sheet-rename-input text-xs"
          :maxlength="SHEET_NAME_MOST"
          @mousedown.stop
          @click.stop
          @keydown.enter.prevent="!isImeKey($event) && confirmRenameSheet()"
          @keydown.esc.prevent="!isImeKey($event) && cancelRenameSheet()"
          @blur="confirmRenameSheet"
        />
        <!-- 名稱是按鈕：鍵盤可以切換（Enter）與重新命名（F2）；原本整個頁籤是 div，鍵盤到不了 -->
        <button
          v-else
          type="button"
          class="touch-target-y px-2 py-0.5 rounded focus:outline-none focus-visible:ring-2"
          :class="idx === activeSheetIndex ? 'focus-visible:ring-content-on-solid' : 'focus-visible:ring-stroke-focus'"
          :aria-current="idx === activeSheetIndex ? 'true' : undefined"
          @click.stop="pickSheet(idx)"
          @keydown.f2.prevent="startRenameSheet(idx)"
        >{{ sheet.name }}</button>
        <!-- 焦點放回表格：按下去這顆就不見了，接著按 Ctrl+Z 才收得到 -->
        <button type="button" v-if="editable && sheets.length > 1" class="sheet-close" @mousedown.stop.prevent="focusGrid" @click.stop="dropSheet(idx)" :title="i18n.excelEditor.removeSheet" :aria-label="`${i18n.excelEditor.removeSheet} ${sheet.name}`">×</button>
      </div>
    </ChptContextMenu>
    <SummaryBar v-if="stats.length" class="ml-auto" :stats="stats" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, nextTick, watch, onMounted, onBeforeUnmount, onUpdated, provide, shallowRef, toRaw, useId } from 'vue'
// 座標工具與公式引擎都是純運算，抽到 formula/ 之下獨立測試
// （公式引擎原本整包寫在這個檔案裡，而且是用 new Function 求值）
import { cellRef, colName, overlaps, rangeRef, type CellPos, type CellRange } from './formula/cellRef'
import { isDateFormat } from './formula/dates'
import { isFormula, refOf, refsIn, tidyFormula } from './formula/draft'
import { commonFormat } from './formula/numberFormat'
import { quoteSheetName, sameSheet } from './formula/refRewrite'
import { parseTSV, toTSV } from './clipboard'
import { buildWorkbook } from './xlsxExport'
import { extendSeries } from './autofill'
import { isSingleCall, type CellAlign } from './values'
import type { MergeRange } from './sheetOps'
import { movedBy, useSheets, withFormat, withoutStyle, withRaw, type CellData, type CellStyle, type SheetData } from './editor/sheets'
import { useBlocks, type Block } from './editor/blocks'
import { COL_WIDTH, EXCEL_GRID, ROW_HEIGHT } from './editor/grid'
import { EXCEL_FIND, useFind, type Found } from './editor/find'
import { usePointing, type Pick } from './editor/pointing'
import { useReady } from './editor/ready'
import { LIST_FUNCTIONS, SUMMARY, statsOf, type ExcelSummary, type Stat } from './editor/summary'
import { nearby, totalsIn, type Look } from './editor/totals'
import { freezeTo, gridMenu, keysText, sheetMenu, type GridAction, type GridState, type SheetAction } from './editor/menus'
import { copyName, givenName, nextName } from './editor/sheetNames'
import { sortArea, sortedRows, type SortDirection } from './editor/sorting'
import ExcelRow from './editor/ExcelRow.vue'
import FindBar from './editor/FindBar.vue'
import NameBox from './editor/NameBox.vue'
import SummaryBar from './editor/SummaryBar.vue'
import ChptContextMenu, { type ContextMenuContext, type ContextMenuItem } from '../ui/ChptContextMenu.vue'
import { vDisabled } from '../shared/disabled'
import { AS_TYPED, isImeKey, isShortcut, vLive } from '../shared/typing'
import { useLocale } from '../shared/config'
import { vStayInView } from '../shared/stayInView'
import { downloadBlob } from '../shared/download'
import { safeSheetName, SHEET_NAME_MOST } from '../shared/exportData'
import { copyToClipboard, readClipboard } from '../shared/useClipboard'
import { isMac, matchHotkey } from '../shared/commandSearch'
import { isTouch, useEdgeScroll, useTouchHold } from '../shared/touchDrag'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useRowWindow } from '../shared/useRowWindow'
import { useTextMeter, type WideText } from '../shared/useTextMeter'
import { announce, clearAnnouncements } from '../shared/useAnnouncer'
import { vControlled } from '../shared/controlled'

/**
 * ChptExcelEditor（CHPT 主題）- 仿原生 Excel 試算表元件
 *
 * 功能：
 * - 多工作表（新增 / 重新命名 / 刪除）
 * - 儲存格選取（單格 / 範圍 / 整列 / 整欄）；手指直接滑是捲動，按住一下再拖是選取範圍；拖到邊緣自己捲
 * - 就地編輯 + 公式列；打公式時點格子、拖範圍、按方向鍵，位址帶進公式，用到的格子框出來
 * - 名稱框打位址跳過去（Ctrl+G）
 * - 公式引擎（SUM / AVERAGE / MIN / MAX / COUNT / IF 與四則運算）；Σ 一鍵加總（Alt+=）
 * - 選好幾格時，下面看得到平均值、個數、加總，按一下複製
 * - 格式化（粗體 / 斜體 / 底線 / 對齊 / 數字格式）
 * - 插入 / 刪除列欄、調整欄寬 / 列高
 * - 合併儲存格、凍結窗格
 * - 複製 / 剪下 / 貼上，那一塊用虛線框起來；剪下的是搬過去，整列、整欄可以插進別的列中間；復原 / 重做
 * - 尋找與取代（Ctrl+F、Ctrl+H）
 * - 右鍵選單：格子、整欄整列的標題、工作表分頁；手指長按、選單鍵（Shift+F10）也打得開
 * - 匯出 .xlsx
 *
 * 每一格的內容、公式的值、復原在 editor/sheets.ts，畫一列在 editor/ExcelRow.vue，尋找與取代在 editor/find.ts、FindBar.vue，
 * 選好格子直接打字（中文輸入法）在 editor/ready.ts，打公式時點格子在 editor/pointing.ts，
 * 平均值、個數、加總在 editor/summary.ts，Σ 要加哪幾格在 editor/totals.ts，右鍵選單有哪些項目在 editor/menus.ts，
 * 複製、剪下的一塊怎麼貼上在 editor/blocks.ts
 */

interface ExcelEditorProps {
  /**
   * 目前工作表的資料（v-model，可選）。父層換成新資料或傳 [] 會換掉內容並清空復原紀錄；
   * 原樣傳回編輯器送出的值則不重載（見下方「v-model 同步」）
   */
  modelValue?: Record<string, unknown>[]
  /** 是否顯示工具列 */
  showToolbar?: boolean
  /** 是否顯示工作表頁籤 */
  showSheetTabs?: boolean
  /** 至少幾列（預設 25）；資料比較多時全部都在 */
  rowCount?: number
  /** 至少幾欄（預設 26） */
  colCount?: number
  /** 是否可編輯 */
  editable?: boolean
  /** 是否啟用公式 */
  enableFormula?: boolean
  /** 右鍵選單。關掉的話照瀏覽器的，或在外面包一層自己的 ChptContextMenu */
  contextMenu?: boolean
  /**
   * 選好幾格時，下面顯示哪些：預設是平均值、個數、加總，給陣列可以換（'min'、'max'、'numbers' 數字幾格）；false 不顯示。
   * 沒寫的話，工具列和頁籤都不顯示時也不顯示
   */
  summary?: boolean | ExcelSummary[]
  /** 預設檔案名稱 */
  defaultFilename?: string
  /** 預設工作表名稱 */
  defaultSheetName?: string
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const props = withDefaults(defineProps<ExcelEditorProps>(), {
  modelValue: () => [],
  showToolbar: true,
  showSheetTabs: true,
  rowCount: 25,
  colCount: 26,
  editable: true,
  enableFormula: true,
  contextMenu: true,
  summary: undefined,
  defaultFilename: 'Excel_Editor',
  defaultSheetName: 'Sheet1',
})

const emit = defineEmits<{
  (e: 'update:modelValue', data: Record<string, unknown>[]): void
  (e: 'cell-change', payload: { ref: string; value: unknown }): void
  (e: 'selection-change', payload: { start: string; end: string; range: string }): void
  (e: 'sheet-add', payload: { name: string }): void
  (e: 'sheet-remove', payload: { name: string }): void
  (e: 'export-start'): void
  (e: 'export-complete', payload: { filename: string }): void
  (e: 'export-error', error: unknown): void
}>()
useKeepFocus()

// ===== 工作表狀態 =====
const book = useSheets(safeSheetName(props.defaultSheetName), () => props.enableFormula)
const { sheets, begin, put, valueOf, textOf, canUndo, canRedo } = book
const activeSheetIndex = ref(0)

const activeSheet = computed<SheetData>(() => sheets[activeSheetIndex.value])

/**
 * 一張工作表總共幾列、幾欄：至少 rowCount 列；內容比較多時全部都在，最後多留一列空的，才能往下接著打。
 *
 * ⚠️ 原本固定就是 rowCount 列：載入 40 筆、預設 25 列，後面 15 筆看不到，改一格之後送出去的也只剩 25 筆；
 *    貼上 40 列只留 25 列；最後一列有資料時在上面插入一列，最後那一筆就不見了。
 */
function sizeOf({ rows, cols, merges }: SheetData): { rows: number; cols: number } {
  const merged = Object.values(merges)
  const filled = merged.reduce((last, m) => Math.max(last, m.r + m.rows - 1), rows)
  return {
    rows: filled > props.rowCount ? filled + 1 : props.rowCount,
    cols: merged.reduce((last, m) => Math.max(last, m.c + m.cols - 1), Math.max(props.colCount, cols)),
  }
}
const rowTotal = computed(() => sizeOf(activeSheet.value).rows)
const colTotal = computed(() => sizeOf(activeSheet.value).cols)

// ===== 選取目前選取範圍 =====
const selection = reactive({ startR: 1, startC: 1, endR: 1, endC: 1 })
const activeR = ref(1)
const activeC = ref(1)

// ===== 編輯狀態 =====
const editing = ref<{ r: number; c: number } | null>(null)
const editValue = ref<string | number>('')
/**
 * 輸入模式（直接打字開始）：方向鍵提交並移動
 * 編輯模式（F2 / 雙擊）：方向鍵在文字裡移動游標
 */
const editMode = ref<'enter' | 'edit'>('edit')

/** 公式列打到一半的，和它要寫進哪一格 */
const draft = shallowRef<{ sheet: SheetData; r: number; c: number; text: string } | null>(null)
/**
 * 公式列：正在打的；沒有在打的時候是作用中那一格的內容。
 *
 * ⚠️ 原本是另外存一份，只有內容變了才更新。換到別的格子時公式列還是上一格的內容，
 *    點進公式列再離開，就把上一格的內容寫進現在這一格。
 */
const formulaBarValue = computed({
  get: () => draft.value?.text ?? String(editing.value ? editValue.value : getCellRaw(activeR.value, activeC.value)),
  set: (text) => {
    draft.value = { sheet: activeSheet.value, r: activeR.value, c: activeC.value, ...draft.value, text }
  },
})

// ===== 工具列 =====
interface Tool {
  label: string
  text: string
  /** 字的樣子（粗體按鈕的 B 是粗的） */
  look?: string
  run: () => void
  /** 開關類：現在是不是開著 */
  on?: boolean
  off?: boolean
}
const toolGroups = computed<Tool[][]>(() => {
  const t = i18n.value.excelEditor
  const { bold = false, italic = false, underline = false, align } = activeCellStyle.value
  // 唯讀：會改到內容的都停用，剩下複製和凍結
  const off = !props.editable
  return [
    [
      { label: t.undo, text: '↩', run: undo, off: off || !(canUndo.value || justCut.value) },
      { label: t.redo, text: '↪', run: redo, off: off || !canRedo.value },
    ],
    [
      { label: t.cut, text: '✂', run: () => copySelection(true), off },
      { label: t.copy, text: '⧉', run: () => copySelection() },
      { label: t.paste, text: '📋', run: pasteSelection, off },
    ],
    [
      { label: t.bold, text: 'B', look: '!font-bold', run: () => toggleStyle('bold'), on: bold, off },
      { label: t.italic, text: 'I', look: 'italic', run: () => toggleStyle('italic'), on: italic, off },
      { label: t.underline, text: 'U', look: 'underline', run: () => toggleStyle('underline'), on: underline, off },
    ],
    [
      { label: t.alignLeft, text: '⇤', run: () => setAlign('left'), on: align === 'left', off },
      { label: t.alignCenter, text: '⇔', run: () => setAlign('center'), on: align === 'center', off },
      { label: t.alignRight, text: '⇥', run: () => setAlign('right'), on: align === 'right', off },
    ],
    [
      { label: t.insertRow, text: t.insertRowShort, run: insertRow, off },
      { label: t.insertColumn, text: t.insertColumnShort, run: insertColumn, off },
      { label: t.deleteRow, text: t.deleteRowShort, run: deleteRow, off },
      { label: t.deleteColumn, text: t.deleteColumnShort, run: deleteColumn, off },
    ],
    [
      { label: t.merge, text: '⊞', run: toggleMerge, off },
      { label: t.sortAsc, text: 'A↑', run: () => sortRange('asc'), off },
      { label: t.sortDesc, text: 'A↓', run: () => sortRange('desc'), off },
      { label: t.clear, text: '🗑', run: clearSelection, off },
    ],
    [
      { label: t.freeze, text: t.freezeShort, run: freezeToActive },
      { label: t.unfreeze, text: t.unfreezeShort, run: unfreezePanes },
    ],
    [{ label: t.find.title, text: '🔍', run: () => (finding.value ? closeFind() : openFind()), on: finding.value }],
  ]
})

// 二十幾個按鈕只有一個 Tab 停靠點，← → 移動（跟 ChptToolbar 一樣），不然要按二十幾次 Tab 才到表格
const toolbarRef = ref<HTMLElement | null>(null)
const toolEls = () => [...(toolbarRef.value?.querySelectorAll<HTMLElement>('button, select') ?? [])]

/** 停在哪一個；停用了的不能停，換成第一個能用的 */
function syncToolStop(want?: HTMLElement) {
  const els = toolEls()
  const usable = els.filter((el) => !el.matches(':disabled'))
  const stop = want ?? usable.find((el) => el.getAttribute('tabindex') === '0') ?? usable[0]
  for (const el of els) el.setAttribute('tabindex', el === stop ? '0' : '-1')
}

function onToolbarKeydown(e: KeyboardEvent) {
  if (isImeKey(e) || isShortcut(e)) return
  const els = toolEls().filter((el) => !el.matches(':disabled'))
  const at = els.indexOf(e.target as HTMLElement)
  const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  const to = e.key === 'Home' ? 0 : e.key === 'End' ? els.length - 1 : step && (at + step + els.length) % els.length
  if (at < 0 || (!step && e.key !== 'Home' && e.key !== 'End')) return
  e.preventDefault()
  els[to].focus()
}

/** 數值格式是用滑鼠、手指挑的 */
const formatPicked = ref(false)
function onFormatChange(e: Event) {
  setNumFmt((e.target as HTMLSelectElement).value)
  // 挑完回到表格，不然接著打的字會變成在選單裡找選項。用鍵盤的是一格一格換，焦點留著
  if (formatPicked.value) focusGrid()
}

// ===== 用鍵盤離開表格 =====
/**
 * Tab 在表格裡是移到旁邊那格（跟 Excel 一樣），所以離開要先按 Esc，下一個 Tab 就照頁面的順序走。
 * hint：剛走進來就按 Tab，多半是想走過去，告訴使用者怎麼離開；ready：按過 Esc 了
 *
 * 🔧 在對話框裡，第一下 Esc 不傳出去，再按一次才關：原本一按就關掉，用鍵盤走不到下面的「儲存」
 */
const leave = ref<'' | 'hint' | 'ready'>('')
const leaveId = `${useId()}-leave`
/** 剛走進表格，還沒做別的事 */
const passing = ref(false)

function onGridFocus(e: FocusEvent) {
  // 從尋找列回來的不算
  if (onFocus(e)) passing.value = !(e.relatedTarget as Element | null)?.closest?.('[data-excel-find]')
}
function onGridFocusout(e: FocusEvent) {
  if (onFocusout(e)) leave.value = ''
}

/** 這次按鍵是離開表格：交給瀏覽器 */
function leaving(e: KeyboardEvent): boolean {
  if (MODIFIERS.has(e.key)) return true
  const left = leave.value === 'ready'
  hush()
  if (e.key === 'Escape') {
    if (!left && containerRef.value?.closest('[role="dialog"], dialog')) e.preventDefault()
    leave.value = 'ready'
    focusGrid()
    announce(i18n.value.excelEditor.leaveReady)
    return true
  }
  if (e.key !== 'Tab') passing.value = false
  else if (left) return true
  else if (passing.value) leave.value = 'hint'
  return false
}
const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'Meta'])

// ===== 互動狀態 =====
const isSelecting = ref(false)
const containerRef = ref<HTMLDivElement | null>(null)
const gridRef = ref<HTMLDivElement | null>(null)
const { ready, ring, focus, flush, onFocus, onFocusout, onPress, onKey, vCellInput } = useReady(() => gridRef.value)
const formulaInputRef = ref<HTMLInputElement | null>(null)
/** 正在改名的那一張。記的是工作表不是第幾張：復原、刪掉別張之後編號會變 */
const renaming = shallowRef<SheetData | null>(null)
const renameSheetValue = ref('')
/** 正在改名稱的那一個（在 v-for 裡，所以是陣列；同時只會有一個） */
const renameInput = ref<HTMLInputElement[]>([])

/** 正在改欄寬／列高；moved：動過了（只按一下不算一步復原） */
let resizing: { id: number; axis: Axis; index: number; from: number; size: number; slack: number; moved: boolean } | null = null

// ===== 取值 =====
/** 取得儲存格原始內容 */
function getCell(r: number, c: number): CellData | undefined {
  return activeSheet.value.cells[cellRef(r, c)]
}

/** 取得儲存格未計算的原始字串 */
function getCellRaw(r: number, c: number): string | number {
  return getCell(r, c)?.raw ?? ''
}

/** 取得儲存格的運算後顯示值（含公式解析） */
function getCellValue(r: number, c: number): string | number {
  return valueOf(activeSheet.value, r, c)
}

// ===== 顯示輔助 =====
/**
 * 每個被合併的格子 → 它所屬的合併範圍。
 * 算繪時每一格都要問「我在不在合併範圍裡」，原本每次都掃過全部合併範圍（格數 × 合併數）。
 */
const mergeIndex = computed(() => {
  const index = new Map<string, MergeRange>()
  for (const m of Object.values(activeSheet.value.merges)) {
    for (let r = m.r; r < m.r + m.rows; r++) {
      for (let c = m.c; c < m.c + m.cols; c++) index.set(r + ',' + c, m)
    }
  }
  return index
})

/** (r, c) 所在的合併範圍（沒有則 undefined） */
function mergeContaining(r: number, c: number): MergeRange | undefined {
  return mergeIndex.value.get(r + ',' + c)
}

/** 合併主格：傳回所在合併範圍的左上角，否則同座標 */
function mergeOrigin(r: number, c: number): { r: number; c: number } {
  const m = mergeContaining(r, c)
  return m ? { r: m.r, c: m.c } : { r, c }
}

function isMergedChild(r: number, c: number): boolean {
  const o = mergeOrigin(r, c)
  return o.r !== r || o.c !== c
}

const activeCellStyle = computed<CellStyle>(() => {
  const o = mergeOrigin(activeR.value, activeC.value)
  return getCell(o.r, o.c)?.style ?? {}
})

const activeNumFmt = computed(() => activeCellStyle.value.numFmt || '')

// ===== 欄寬、列高、凍結的位置 =====
const ROW_HEADER_WIDTH = 40
const COL_HEADER_HEIGHT = 24
const STICKY_EDGE_OVERLAP = 1

/**
 * 欄標題實際的寬度（px），0 是左上角。只量凍結的那幾欄。
 *
 * ⚠️ 原本照設定的欄寬算停在哪裡。內容比欄寬長時欄會自己撐開，凍結兩欄以上，第二欄就蓋住第一欄的字。
 */
const headWidths = shallowRef<Record<number, number>>({})
const headResize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver((entries) => {
  const next = { ...headWidths.value }
  for (const { target, borderBoxSize } of entries) next[(target as HTMLTableCellElement).cellIndex] = borderBoxSize[0].inlineSize
  headWidths.value = next
})
watch(
  [() => activeSheet.value.freezeCols, colTotal, () => gridRef.value],
  ([freeze, , el]) => {
    headResize?.disconnect()
    headWidths.value = {}
    if (freeze && el) [...el.querySelectorAll('thead th')].slice(0, freeze + 1).forEach((th) => headResize?.observe(th))
  },
  { flush: 'post' }
)
onBeforeUnmount(() => headResize?.disconnect())

function frozenLeft(c: number): number {
  let left = (headWidths.value[0] ?? ROW_HEADER_WIDTH) - STICKY_EDGE_OVERLAP
  for (let i = 1; i < c; i++) left += headWidths.value[i] ?? activeSheet.value.colWidths[i] ?? COL_WIDTH
  return left
}

function frozenTop(r: number): number {
  let top = COL_HEADER_HEIGHT - STICKY_EDGE_OVERLAP
  for (let i = 1; i < r; i++) top += activeSheet.value.rowHeights[i] ?? ROW_HEIGHT
  return top
}

/** 欄標題、列標題加上凍結的列、欄佔的大小 */
const headSize = computed(() => ({
  '--head-top': `${frozenTop(activeSheet.value.freezeRows + 1) + STICKY_EDGE_OVERLAP}px`,
  '--head-left': `${frozenLeft(activeSheet.value.freezeCols + 1) + STICKY_EDGE_OVERLAP}px`,
}))

/** 欄寬寫在標題上，下面每一列都跟著。沒調過的最少這麼寬，內容比較長就撐開；調過的就是那麼寬 */
function colHeaderStyle(c: number): Record<string, string> {
  const set = activeSheet.value.colWidths[c]
  const w = `${set ?? COL_WIDTH}px`
  const style: Record<string, string> = { minWidth: w, width: w }
  if (set) style.maxWidth = w
  if (c <= activeSheet.value.freezeCols) {
    style.left = `${frozenLeft(c)}px`
    style.zIndex = '28'
  }
  return style
}

// ===== 選取邏輯 =====
function clampR(r: number): number {
  return Math.min(Math.max(r, 1), rowTotal.value)
}
function clampC(c: number): number {
  return Math.min(Math.max(c, 1), colTotal.value)
}

// 列、欄變少了（復原、換了比較短的資料）：選到的不能留在表格外面
watch([rowTotal, colTotal], () => {
  const { rs, re, cs, ce } = getSelectionRange()
  if (re <= rowTotal.value && ce <= colTotal.value) return
  activeR.value = clampR(activeR.value)
  activeC.value = clampC(activeC.value)
  setSelectionRange({ rs: clampR(rs), re: clampR(re), cs: clampC(cs), ce: clampC(ce) })
  emitSelectionChange()
})

/** 設定選取範圍（一律擴大到完整涵蓋相交的合併格） */
function setSelectionRange(range: { rs: number; re: number; cs: number; ce: number }) {
  const { rs, re, cs, ce } = expandToMerges(range)
  selection.startR = rs
  selection.endR = re
  selection.startC = cs
  selection.endC = ce
}

/** 點選單一儲存格：作用中儲存格與選取範圍都是它（在合併範圍內時是整個合併格） */
function setActive(r: number, c: number) {
  const o = mergeOrigin(clampR(r), clampC(c))
  activeR.value = o.r
  activeC.value = o.c
  setSelectionRange({ rs: o.r, re: o.r, cs: o.c, ce: o.c })
  emitSelectionChange()
  scrollActiveIntoView()
}

/**
 * 選取範圍中「會動的那一角」：作用中儲存格的對角。
 *
 * ⚠️ 原本 Shift+點擊與拖曳都把作用中儲存格移到終點，而且沒有 Shift+方向鍵。
 *    Excel 的作用中儲存格固定在起點（錨點），Shift+方向鍵 / Shift+點擊 / 拖曳
 *    只移動對角 —— 之後輸入的內容、Ctrl+D 的來源、合併的判斷都以錨點為準。
 */
function selectionExtent(): { r: number; c: number } {
  return {
    r: activeR.value === selection.startR ? selection.endR : selection.startR,
    c: activeC.value === selection.startC ? selection.endC : selection.startC,
  }
}

/** 把選取範圍延伸到 (r, c)，作用中儲存格不動。拖曳中不用捲過去：游標就在那一格上 */
function extendSelection(r: number, c: number, follow = true) {
  r = clampR(r)
  c = clampC(c)
  setSelectionRange({
    rs: Math.min(activeR.value, r),
    re: Math.max(activeR.value, r),
    cs: Math.min(activeC.value, c),
    ce: Math.max(activeC.value, c),
  })
  emitSelectionChange()
  if (follow) scrollCellIntoView(r, c)
}

/** 選取範圍是不是只有作用中那一格（含合併格） */
function isSingleArea(): boolean {
  const m = mergeContaining(activeR.value, activeC.value)
  const rows = m?.rows ?? 1
  const cols = m?.cols ?? 1
  return (
    selection.startR === activeR.value &&
    selection.startC === activeC.value &&
    selection.endR - selection.startR + 1 === rows &&
    selection.endC - selection.startC + 1 === cols
  )
}

/** 填充控點在選取範圍的右下角（Excel）；原本跟著作用中儲存格 */
const fillHandleCell = computed(() => mergeOrigin(selection.endR, selection.endC))

function scrollCellIntoView(r: number, c: number) {
  nextTick(() => {
    const o = mergeOrigin(r, c)
    const el = containerRef.value?.querySelector(`[data-rc="${o.r},${o.c}"]`) as HTMLElement | null
    el?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  })
}

function scrollActiveIntoView() {
  scrollCellIntoView(activeR.value, activeC.value)
}

function emitSelectionChange() {
  const { startR: rs, startC: cs, endR: re, endC: ce } = selection
  emit('selection-change', { start: cellRef(rs, cs), end: cellRef(re, ce), range: rangeRef({ rs, re, cs, ce }) })
}

// ===== 選到的加起來多少 =====
const statKeys = computed<readonly ExcelSummary[]>(() => {
  const { summary = props.showToolbar || props.showSheetTabs } = props
  return typeof summary === 'object' ? summary : summary ? SUMMARY : []
})
const stats = computed<Stat[]>(() => (statKeys.value.length && !isSingleArea() ? statsOf(book.summarize(activeSheet.value, getSelectionRange()), statKeys.value) : []))

/** 用鍵盤選的，唸出選到哪裡、加起來多少。按得很快、按著不放時，只唸最後停在哪裡 */
function tellSelection() {
  const { selected, summary } = i18n.value.excelEditor
  clearAnnouncements()
  announce(selected(rangeRef(getSelectionRange()), stats.value.map(({ key, text }) => `${summary.names[key]} ${text}`)))
}

// ===== 跳到打的位址 =====
const nameBox = ref<InstanceType<typeof NameBox> | null>(null)

/** 跳到 B200、A1:C20、B:B、Sheet2!A1，選起來；沒有這一格、看不懂的傳回 false */
function goTo(address: string): boolean {
  const { sheet = null, range } = refOf(address) ?? {}
  const idx = sheet === null ? activeSheetIndex.value : sheets.findIndex(({ name }) => sameSheet(name, sheet))
  if (!range || !sheets[idx]) return false
  const { rs, cs } = range
  const { rows, cols } = sizeOf(sheets[idx])
  if (rs > rows || cs > cols) return false
  switchSheet(idx)
  tabStartC = null
  selectArea({ rs, re: Math.min(range.re, rows), cs, ce: Math.min(range.ce, cols) })
  scrollActiveIntoView()
  focusGrid()
  // 只有一格的，焦點過去就會唸
  if (!isSingleArea()) tellSelection()
  return true
}

function selectAll() {
  selection.startR = 1
  selection.startC = 1
  selection.endR = rowTotal.value
  selection.endC = colTotal.value
  activeR.value = 1
  activeC.value = 1
  emitSelectionChange()
}

/** 選一塊，作用中的是左上角那一格 */
function selectArea(range: CellRange) {
  const o = mergeOrigin(range.rs, range.cs)
  activeR.value = o.r
  activeC.value = o.c
  setSelectionRange(range)
  emitSelectionChange()
}

const selectColumn = (c: number) => selectArea({ rs: 1, re: rowTotal.value, cs: c, ce: c })
const selectRow = (r: number) => selectArea({ rs: r, re: r, cs: 1, ce: colTotal.value })

type Axis = 'row' | 'col'
/** 第幾欄（列） */
type Edge = [axis: Axis, index: number]

/** 連著選好幾整欄（列）：從作用中的那一欄到第 index 欄 */
function extendWhole(axis: Axis, index: number) {
  const from = axis === 'col' ? activeC.value : activeR.value
  const [first, last] = [Math.min(from, index), Math.max(from, index)]
  setSelectionRange(axis === 'col' ? { rs: 1, re: rowTotal.value, cs: first, ce: last } : { rs: first, re: last, cs: 1, ce: colTotal.value })
  emitSelectionChange()
}

/** 選的是整欄（列），而且包含第 index 欄 */
function hasWhole(axis: Axis, index: number): boolean {
  const { rs, re, cs, ce } = getSelectionRange()
  return axis === 'col' ? rs === 1 && re === rowTotal.value && cs <= index && index <= ce : cs === 1 && ce === colTotal.value && rs <= index && index <= re
}

/** 按右鍵。Mac 的 Ctrl + 點擊也是 */
const isMenuPress = ({ button, ctrlKey }: MouseEvent): boolean => button === 2 || (button === 0 && ctrlKey && isMac())

/** 事件發生在哪一欄、哪一列的標題上 */
function headOf(target: EventTarget | null): { axis: Axis; index: number } | null {
  const [axis, index] = (target as Element | null)?.closest?.<HTMLElement>('[data-head]')?.dataset.head!.split(',') ?? []
  return axis ? { axis: axis as Axis, index: Number(index) } : null
}

/** 點標題選整欄、整列；按著拖、按著 Shift 點別的標題，連著選好幾欄 */
function onHeadMouseDown(event: MouseEvent) {
  const head = headOf(under(event.target))
  if (!head) return
  const { axis, index } = head
  event.preventDefault()
  tabStartC = null
  if (event.button !== 0 || isMenuPress(event)) return
  if (!pick(axis, firstOf(axis, index), event)) {
    if (event.shiftKey) extendWhole(axis, index)
    else selectWhole(axis, index)
  }
  startDrag(axis)
}
const selectWhole = (axis: Axis, index: number) => (axis === 'col' ? selectColumn(index) : selectRow(index))
/** 那一欄（列）的第一格 */
const firstOf = (axis: Axis, index: number): CellPos => (axis === 'col' ? { r: 1, c: index } : { r: index, c: 1 })

/** 事件發生在哪一格；不在格子上（列標題、沒畫出來的那一段）是 null */
function cellOf(target: EventTarget | null): { r: number; c: number } | null {
  const cell = (target as Element | null)?.closest?.<HTMLElement>('[data-rc]')
  if (!cell) return null
  const [r, c] = cell.dataset.rc!.split(',').map(Number)
  return { r, c }
}

/** 按到的格子、標題在選好的範圍裡 */
function isPicked(target: EventTarget | null): boolean {
  const head = headOf(target)
  const cell = cellOf(target)
  const { rs, re, cs, ce } = getSelectionRange()
  return head ? hasWhole(head.axis, head.index) : !!cell && rs <= cell.r && cell.r <= re && cs <= cell.c && cell.c <= ce
}

/** 選起按到的那一格、那一整欄（列）、整張表 */
function pickAt(target: EventTarget | null) {
  const head = headOf(target)
  const cell = cellOf(target)
  if (head) selectWhole(head.axis, head.index)
  else if (cell) setActive(cell.r, cell.c)
  else if ((target as Element | null)?.closest?.('.grid-corner')) selectAll()
}

function onDblClick({ target }: MouseEvent) {
  const grip = gripOf(target)
  const head = headOf(target)
  if (grip && head) return fitSize([head.axis, head.index])
  // 🔧 手指點兩下是要打字。原本點在格子右邊都算填滿的把手：底下的資料整排被蓋掉
  if (grip && !pressed.touch) return fillDown()
  const cell = cellOf(target)
  // 打公式時連點兩下，也只是點那一格
  if (cell && !point.ready()) startEditing(cell.r, cell.c)
}

function onCellMouseDown(event: MouseEvent) {
  const cell = cellOf(under(event.target))
  // 編輯中的格子：點哪裡游標就到哪裡
  if (!cell || (event.target as Element).closest('input')) return
  const { r, c } = cell
  event.preventDefault()
  tabStartC = null
  if (event.button !== 0 || isMenuPress(event)) return
  if (!pick('cell', cell, event)) {
    if (event.shiftKey) extendSelection(r, c)
    else setActive(r, c)
  }
  startDrag('cell')
}

/** 正在用拖的選：一格一格，還是整列、整欄 */
let dragged: Axis | 'cell' = 'cell'
function startDrag(what: typeof dragged) {
  dragged = what
  isSelecting.value = true
  // 掛載 document 層級監聽，確保滑鼠移出容器仍能持續拖曳選取
  document.addEventListener('mousemove', onDocumentMouseMove)
  document.addEventListener('mouseup', onDocumentMouseUp)
}

/** 夾在範圍內；範圍是空的（還沒排版）就不動 */
const within = (v: number, lo: number, hi: number) => (hi > lo ? Math.min(Math.max(v, lo), hi) : v)

/** 依據座標計算所在儲存格（不依賴事件綁定元素）；在標題上、在表格外面時，算最靠近的那一格 */
function cellFromPoint(clientX: number, clientY: number): { r: number; c: number } | null {
  const grid = gridRef.value
  const corner = grid?.querySelector('.grid-corner')?.getBoundingClientRect()
  const table = grid?.querySelector('table')?.getBoundingClientRect()
  if (grid && corner && table) {
    const { left, top } = grid.getBoundingClientRect()
    clientX = within(clientX, Math.max(corner.right, 0) + 1, Math.min(left + grid.clientWidth, table.right, window.innerWidth) - 2)
    clientY = within(clientY, Math.max(corner.bottom, 0) + 1, Math.min(top + grid.clientHeight, table.bottom, window.innerHeight) - 2)
  }
  return cellOf(document.elementFromPoint(clientX, clientY))
}

/** 拖到邊緣時自己捲，選得到畫面外的格子；拖標題的只往那個方向捲 */
const edges = {
  cell: useEdgeScroll(() => gridRef.value),
  col: useEdgeScroll(() => gridRef.value, { axes: ['x'] }),
  row: useEdgeScroll(() => gridRef.value, { axes: ['y'] }),
}

/** 選取範圍延伸到游標底下；作用中儲存格留在拖曳起點（Excel 行為） */
function extendTo(e: MouseEvent) {
  const pos = cellFromPoint(e.clientX, e.clientY)
  const at = selectionExtent()
  if (pos && pointing) point.drag(pos)
  else if (pos && dragged === 'cell' && (pos.r !== at.r || pos.c !== at.c)) extendSelection(pos.r, pos.c, false)
  else if (pos && dragged === 'col' && pos.c !== at.c) extendWhole('col', pos.c)
  else if (pos && dragged === 'row' && pos.r !== at.r) extendWhole('row', pos.r)
  edges[dragged].track(e, extendTo)
}

function onDocumentMouseMove(e: MouseEvent) {
  if (isSelecting.value) extendTo(e)
}

function onDocumentMouseUp() {
  if (isSelecting.value) edges[dragged].stop()
  isSelecting.value = pointing = false
  document.removeEventListener('mousemove', onDocumentMouseMove)
  document.removeEventListener('mouseup', onDocumentMouseUp)
}

function onGridMouseDown(e: MouseEvent) {
  hush()
  const on = e.target as Element
  const forMenu = isMenuPress(e) && gridRef.value?.contains(on)
  // 點的帶進公式了；公式打到一半去拖捲軸、點工作表，是要找格子來點，按 fx 是要找函式，按右鍵沒有作用：接著打
  if (pointing || (point.ready() && (forMenu || on === gridRef.value || on.closest?.('.sheet-tab, [data-fx]')))) return e.preventDefault()
  // 🔧 公式列、下拉選單、編輯中的格子要自己拿焦點：一律攔下來的話，用滑鼠點公式列沒有反應、數值格式的選單打不開。
  //    唯讀的公式列也要：選得到字才能複製
  if (on.closest?.('input:not([readonly]), .formula-input, select')) return
  // 點擊容器任一處時取得焦點，使鍵盤事件能觸發
  focusGrid()
  e.preventDefault?.()
  // 按右鍵：選好的留著，按在外面的才換過去
  if (forMenu && !isPicked(on)) pickAt(on)
}

/** 焦點放回表格上；正在編輯的先收下 */
function focusGrid() {
  settle()
  focus()
}

// ===== 打公式時點格子 =====
const point = usePointing({
  input: () => {
    const el = document.activeElement
    const typing = el === formulaInputRef.value || (editing.value && gridRef.value?.contains(el) && el?.matches('.cell-editor'))
    return typing && props.editable && props.enableFormula ? (el as HTMLInputElement) : null
  },
  text: () => formulaBarValue.value,
  retype: (text) => {
    if (editing.value) editValue.value = text
    else {
      formulaBarValue.value = text
      updateFormulaSuggestions()
    }
  },
  write: ({ axis, from, to }, before) => {
    const name = (r: number, c: number) => (axis === 'cell' ? cellRef(r, c) : axis === 'col' ? colName(c) : String(r))
    // A1: 後面只差另一頭
    if (/[:\uff1a]\s*$/.test(before)) return name(to.r, to.c)
    const sheet = home() === activeSheet.value ? '' : `${quoteSheetName(activeSheet.value.name)}!`
    if (axis === 'cell' && from.r === to.r && from.c === to.c) return sheet + name(to.r, to.c)
    const box = { rs: Math.min(from.r, to.r), re: Math.max(from.r, to.r), cs: Math.min(from.c, to.c), ce: Math.max(from.c, to.c) }
    const { rs, re, cs, ce } = axis === 'cell' ? expandToMerges(box) : box
    return `${sheet}${name(rs, cs)}:${name(re, ce)}`
  },
})

/** 正在用拖的把範圍帶進公式 */
let pointing = false

/** 點的格子、標題帶進打到一半的公式；不是在打公式、游標那裡放不下位址的，傳回 false */
function pick(axis: Pick['axis'], at: CellPos, { shiftKey, ctrlKey, metaKey }: MouseEvent): boolean {
  pointing = !!point.start({ axis, from: at, to: at }, { extend: shiftKey, add: ctrlKey || metaKey })
  return pointing
}

/** 用方向鍵選要放進公式的格子：從正在打的那一格開始走，按著 Shift 是選一塊 */
function pointByKey(e: KeyboardEvent): boolean {
  if (e.altKey || !point.ready()) return false
  const now = point.current()
  const from = now?.to ?? { r: activeR.value, c: activeC.value }
  const to = walk(e, from)
  if (!to) return false
  const at = mergeOrigin(clampR(to.r), clampC(to.c))
  // 已經在最邊上，沒有別格可以選
  if (!now && at.r === from.r && at.c === from.c) return true
  const ref = point.start({ axis: 'cell', from: at, to: at }, { extend: e.shiftKey })
  scrollCellIntoView(at.r, at.c)
  // 按得很快、按著不放：只唸最後停在哪裡
  clearAnnouncements()
  announce(e.shiftKey ? ref : i18n.value.excelEditor.cell(ref, String(textOf(activeSheet.value, at.r, at.c))))
  return true
}

/** 正在打的公式是哪一張表的 */
const home = (): SheetData => draft.value?.sheet ?? activeSheet.value

/** 打到一半的公式用到的格子，在看的這張表上的：框出來 */
const used = computed(() => {
  if (!props.enableFormula || !(editing.value || inBar.value)) return []
  const { name } = activeSheet.value
  return refsIn(formulaBarValue.value).filter(({ sheet }) => (sheet === null ? home() === activeSheet.value : sameSheet(sheet, name)))
})

/** 點工作表。公式打到一半的，是要去點那張表的格子 */
function pickSheet(idx: number) {
  if (idx !== activeSheetIndex.value && point.ready()) moveToBar()
  switchSheet(idx)
}

/** 格子裡打到一半的公式搬到公式列接著打：換到別張表就看不到那一格了 */
function moveToBar() {
  const bar = formulaInputRef.value
  if (!bar) return
  startDraft()
  if (!editing.value) return
  const { selectionStart, selectionEnd } = document.activeElement as HTMLInputElement
  stopEditing()
  bar.focus()
  nextTick(() => bar.setSelectionRange(selectionStart, selectionEnd))
}

/** 去別張表點完了：回到打公式的那一張 */
function goHome() {
  if (home() !== activeSheet.value) switchSheet(sheets.indexOf(home()))
}

// ===== 手指：直接滑是捲動，按住一下再拖是選取範圍 =====
const hold = useTouchHold(() => gridRef.value)
let picking: number | null = null
/** 按住的是選好的範圍裡面：多半是要打開選單，範圍先留著。拖到別格、放開了，才換成按到的那一格 */
let kept: { at: CellPos; on: Element | null } | null = null
function unkeep() {
  if (kept) pickAt(kept.on)
  kept = null
}

function onCellPress(e: PointerEvent) {
  pressed = { x: e.clientX, y: e.clientY, touch: isTouch(e) }
  const target = under(e.target) as Element
  const cell = cellOf(target)
  const head = headOf(target)
  const at = head ? firstOf(head.axis, head.index) : cell
  if (picking !== null || onGripPress(e) || !at || target.closest('input')) return
  const lift = () => {
    dragged = head?.axis ?? 'cell'
    if (pick(dragged, at, e)) return
    // 公式列、格子裡打到一半的，離開時會收下
    focusGrid()
    // 裡面的字重畫時會換掉，格子不會
    const on = target.closest('th, td')
    if (isPicked(on)) kept = { at, on }
    else pickAt(on)
  }
  if (!hold.press(e, lift, endPick)) return
  picking = e.pointerId
  document.addEventListener('pointermove', onPick)
  document.addEventListener('pointerup', onPickEnd)
  document.addEventListener('pointercancel', onPickEnd)
}
function onPick(e: PointerEvent) {
  if (e.pointerId !== picking || !hold.ready(e)) return
  if (kept) {
    const to = cellFromPoint(e.clientX, e.clientY)
    // 手指抖一下不算
    if (!to || ((dragged === 'col' || to.r === kept.at.r) && (dragged === 'row' || to.c === kept.at.c))) return
    unkeep()
  }
  extendTo(e)
}
function onPickEnd(e: PointerEvent) {
  if (e.pointerId !== picking) return
  if (e.type === 'pointerup') unkeep()
  endPick()
}
function endPick() {
  if (picking === null) return
  picking = kept = null
  pointing = false
  hold.release()
  edges[dragged].stop()
  document.removeEventListener('pointermove', onPick)
  document.removeEventListener('pointerup', onPickEnd)
  document.removeEventListener('pointercancel', onPickEnd)
}

// ===== 把手：標題邊上的調大小，選取範圍右下角的填滿 =====
const GRIPS = '.col-resize-handle, .row-resize-handle, .fill-handle'
/** 剛才按在哪裡（視窗座標）、是不是手指（觸控筆） */
let pressed = { x: 0, y: 0, touch: false }

/** 按到的把手。🔧 手指要先點標題、整欄整列選起來才有：原本滑過標題想捲動，會改到列高 */
function gripOf(target: EventTarget | null): Element | null {
  const grip = (target as Element).closest(GRIPS)
  return pressed.touch && !grip?.closest('.head-whole, td') ? null : grip
}

/**
 * 按到的是哪一格、哪個標題。按在把手上的，看按下去的位置底下是哪一個。
 *
 * 🔧 把手加大過，瀏覽器又會把手指附近的點都算到它上面：原本旁邊的格子有一角點不到，列標題整條都點不到
 */
function under(target: EventTarget | null): EventTarget | null {
  if (!(target as Element | null)?.closest(GRIPS)) return target
  return document.elementsFromPoint?.(pressed.x, pressed.y).find((el) => el.matches('[data-rc], [data-head]')) ?? target
}

/** 按在把手上：開始拖，傳回 true */
function onGripPress(e: PointerEvent): boolean {
  if (resizing || fillPointer !== null) return true
  const grip = gripOf(e.target)
  if (!grip) return false
  // 滑鼠的到這裡為止，不然會一邊拖一邊選。手指沒有拖就放開是點一下，按住不動是打開選單，跟按在標題、格子上一樣
  if (!pressed.touch) e.preventDefault()
  const head = headOf(grip)
  if (head) startResize(e, head)
  else onFillStart(e)
  return true
}

// ===== 拖曳填充 =====
/**
 * 填充控點。
 *
 * ⚠️ 原本只會往下 / 往右循環複製：=A1+B1 往下拉還是 =A1+B1（結果全錯），
 *    1、2 往下拉是 1、2、1、2，週一往下拉還是週一。
 *
 * 現在與 Excel 相同：
 *   - 公式的相對參照跟著平移（shiftFormula）
 *   - 數字、「項目 1」、星期、月份延伸成數列（autofill.ts）
 *   - 四個方向都能拉；以拖曳距離較遠的那個軸為準
 */
let fillPointer: number | null = null
interface Fill {
  axis: Axis
  dir: 1 | -1
  to: number
}
const fillOrigin = ref<CellRange | null>(null)
const fillTarget = ref<Fill | null>(null)

/** 滑鼠只認左鍵 */
const isMain = (e: PointerEvent) => e.pointerType !== 'mouse' || e.button === 0

function onFillStart(e: PointerEvent) {
  if (!props.editable || !isMain(e)) return
  fillPointer = e.pointerId
  fillOrigin.value = getSelectionRange()
  fillTarget.value = null
  document.addEventListener('pointermove', onFillMove)
  document.addEventListener('pointerup', onFillEnd)
  document.addEventListener('pointercancel', onFillEnd)
}

function onFillMove(e: PointerEvent) {
  if (fillPointer !== e.pointerId || !fillOrigin.value) return
  edges.cell.track(e, onFillMove)
  const pos = cellFromPoint(e.clientX, e.clientY)
  if (!pos) return
  const { rs, re, cs, ce } = fillOrigin.value
  const down = pos.r - re
  const up = rs - pos.r
  const right = pos.c - ce
  const left = cs - pos.c
  const vert = Math.max(down, up, 0)
  const horiz = Math.max(right, left, 0)

  // 還在來源範圍內：沒有要填
  let next: Fill | null = null
  if (vert > 0 || horiz > 0) {
    next =
      vert >= horiz
        ? { axis: 'row', dir: down > 0 ? 1 : -1, to: pos.r }
        : { axis: 'col', dir: right > 0 ? 1 : -1, to: pos.c }
  }
  fillTarget.value = next

  // 預覽：選取框涵蓋來源加上要填的範圍
  selection.startR = next?.axis === 'row' && next.dir === -1 ? next.to : rs
  selection.endR = next?.axis === 'row' && next.dir === 1 ? next.to : re
  selection.startC = next?.axis === 'col' && next.dir === -1 ? next.to : cs
  selection.endC = next?.axis === 'col' && next.dir === 1 ? next.to : ce
  emitSelectionChange()
}

function onFillEnd(e: PointerEvent) {
  if (fillPointer !== e.pointerId) return
  if (e.type === 'pointerup') {
    if (fillTarget.value) performFill(fillOrigin.value!, fillTarget.value)
  } else if (fillOrigin.value) {
    // 手勢被系統收走：不填，選取範圍回到原本的樣子
    setSelectionRange(fillOrigin.value)
    emitSelectionChange()
  }
  stopFill()
}

function stopFill() {
  if (fillPointer === null) return
  fillPointer = null
  fillOrigin.value = null
  fillTarget.value = null
  edges.cell.stop()
  document.removeEventListener('pointermove', onFillMove)
  document.removeEventListener('pointerup', onFillEnd)
  document.removeEventListener('pointercancel', onFillEnd)
}

/**
 * 沿一條線（一欄或一列）往外填 count 格。
 * @param line 來源座標，依填充軸由小到大排列
 */
function fillLine(line: { r: number; c: number }[], count: number, dir: 1 | -1, axis: 'row' | 'col') {
  const sheet = activeSheet.value
  const n = line.length
  const src = line.map((p) => getCell(p.r, p.c))
  const values = src.map((cell) => cell?.raw ?? '')
  const series = extendSeries(values, count, dir, src.map((cell) => cell?.style?.numFmt))
  const anchor = dir === 1 ? line[n - 1] : line[0]

  for (let k = 0; k < count; k++) {
    const offset = dir * (k + 1)
    const target = axis === 'row' ? { r: anchor.r + offset, c: anchor.c } : { r: anchor.r, c: anchor.c + offset }
    // 循環對應的來源：往下 / 右是 0,1,2,0…；往上 / 左是從最後一個往回
    const si = dir === 1 ? k % n : n - 1 - (k % n)
    const from = src[si]
    put(sheet, target.r, target.c, series ? withRaw(from, series[k]) : movedBy(from, target.r - line[si].r, target.c - line[si].c))
  }
}

function performFill({ rs, re, cs, ce }: CellRange, t: Fill) {
  const count = t.axis === 'row' ? (t.dir === 1 ? t.to - re : rs - t.to) : t.dir === 1 ? t.to - ce : cs - t.to
  if (count <= 0) return
  begin(activeSheet.value)
  if (t.axis === 'row') {
    for (let c = cs; c <= ce; c++) {
      const line = Array.from({ length: re - rs + 1 }, (_, i) => ({ r: rs + i, c }))
      fillLine(line, count, t.dir, 'row')
    }
  } else {
    for (let r = rs; r <= re; r++) {
      const line = Array.from({ length: ce - cs + 1 }, (_, i) => ({ r, c: cs + i }))
      fillLine(line, count, t.dir, 'col')
    }
  }
  emitModelValue()
}

/** 雙擊控點：往下填到旁邊那一欄連著的最後一列。先看左邊，左邊沒有才看右邊（跟 Excel 一樣） */
function fillDown() {
  const { rs, re, cs, ce } = getSelectionRange()
  const lastOf = (c: number) => {
    let r = re
    while (hasContent(r + 1, c)) r++
    return r
  }
  const to = lastOf(cs - 1) > re ? lastOf(cs - 1) : lastOf(ce + 1)
  if (to === re) return
  performFill({ rs, re, cs, ce }, { axis: 'row', dir: 1, to })
  setSelectionRange({ rs, re: to, cs, ce })
  emitSelectionChange()
}

// ===== 就地編輯 =====
function startEditing(r: number, c: number, initial?: string) {
  if (!props.editable) return
  const o = mergeOrigin(r, c)
  editing.value = { r: o.r, c: o.c }
  const value = initial !== undefined ? initial : getCellRaw(o.r, o.c)
  editValue.value = value
  editMode.value = initial !== undefined ? 'enter' : 'edit'
  scrollActiveIntoView()
  nextTick(() => {
    const input = gridRef.value?.querySelector<HTMLInputElement>('.cell-editor')
    input?.focus()
    // 游標放在最後（Excel 的 F2）；原本是全選，一按鍵就把整格內容蓋掉
    const end = String(value).length
    input?.setSelectionRange(end, end)
    makeRoom()
  })
}

/** 編輯框可以往右長多寬：到表格看得到的右邊為止 */
function makeRoom() {
  const grid = gridRef.value
  const cell = grid?.querySelector('.cell-editing')
  if (grid && cell) grid.style.setProperty('--room', `${Math.floor(grid.getBoundingClientRect().left + grid.clientLeft + grid.clientWidth - cell.getBoundingClientRect().left)}px`)
}

/** 這次編輯是輸入法開始組字才開始的 */
let composed = false

/** 看不見的輸入框裡有字了（輸入法開始組字、表情符號、語音輸入）：從這裡開始編輯。一般的鍵走 handleKeydown */
function onTyping(e: Event) {
  if (editing.value || (e.type === 'input' && !(e.target as HTMLInputElement).value)) return
  composed = e.type === 'compositionstart'
  editing.value = mergeOrigin(activeR.value, activeC.value)
  editMode.value = 'enter'
  leave.value = ''
  passing.value = false
  scrollActiveIntoView()
  nextTick(makeRoom)
}

/** 取消選字、什麼都沒打：當作沒開始，原本的內容還在 */
function onComposed(e: Event) {
  if (composed && !(e.target as HTMLInputElement).value) stopEditing()
  composed = false
}

/** 不編輯了。打的清掉：接下來同一個輸入框是空的，等著下一次打字 */
function stopEditing() {
  editing.value = null
  editValue.value = ''
}

/** 打的字：公式少打的右括號、全形的字補正 */
const tidied = (text: string): string => (props.enableFormula ? tidyFormula(text) : text)

/**
 * =SUM(B2:B9) 這種整條就是一個函式的，照它算的那幾格顯示：金額的加總有千分位，工時的加總看得到總共幾小時（Excel 也會）。
 * 那幾格的格式不一樣、不是這種公式的，是空的
 */
function formatFor(sheet: SheetData, text: string): string {
  const format = LIST_FUNCTIONS[/^=\s*(\w+)/.exec(text)?.[1].toUpperCase() ?? '']
  if (!props.enableFormula || !format || !isSingleCall(text)) return ''
  const formats = refsIn(text).flatMap(({ sheet: name, range }) => {
    const from = name === null ? sheet : sheets.find((one) => sameSheet(one.name, name))
    return from ? [...book.summarize(from, range).formats] : []
  })
  const numFmt = commonFormat(formats)
  return isDateFormat(numFmt) ? '' : format(numFmt)
}
/** 把打的寫進一格；沒有變就不算一步。清空只清內容，格式留著（與 Excel 相同） */
function writeCell(sheet: SheetData, r: number, c: number, typed: string) {
  const cell = sheet.cells[cellRef(r, c)]
  const text = tidied(typed)
  if ([typed, text].includes(String(cell?.raw ?? ''))) return
  begin(sheet)
  put(sheet, r, c, withFormat(withRaw(cell, text), formatFor(sheet, text)))
  emit('cell-change', { ref: cellRef(r, c), value: text })
  emitModelValue()
}

/** 收下格子裡打的 */
function commitEditing() {
  if (!editing.value) return
  const { r, c } = editing.value
  const text = String(editValue.value)
  stopEditing()
  writeCell(activeSheet.value, r, c, text)
}

/** 離開正在編輯的格子。🔧 點的是頁面上別的欄位就讓它拿到焦點：原本會搶回表格，要點第二次才點得進去 */
function onEditorBlur(e: FocusEvent) {
  const at = editing.value
  const from = cellOf(e.target)
  // 還沒開始打的；換到別格編輯，拿掉的是原本那一格的輸入框
  if (!at || from?.r !== at.r || from.c !== at.c) return
  // 公式還等著放位址，去別的視窗查資料：回來接著打
  if (point.ready()) return
  commitEditing()
  if (!e.relatedTarget) focusGrid()
}

/** 要換到別的地方了：打到一半的先收下 */
function settle() {
  if (!editing.value) return
  // 還在組字的，焦點移開才收得到
  flush()
  commitEditing()
}

/**
 * 編輯中的按鍵。
 *
 *   Enter / Tab         提交並移動（多格選取時在選取範圍內循環）；Shift 反向
 *   Ctrl+Enter          提交到選取範圍內的每一格（公式的相對參照逐格平移）
 *   方向鍵              「輸入模式」（直接打字開始的）提交並移動；「編輯模式」（F2 / 雙擊）移動游標。
 *                       輸入模式的公式等著放位址時（=、逗號、運算子後面），是選要用的格子；其他時候移動游標
 *   F2                  切換輸入模式 / 編輯模式
 *   F4                  切換游標所在參照的 $（A1 → $A$1 → A$1 → $A1 → A1）
 */
function onEditorKeydown(e: KeyboardEvent) {
  // 還沒開始打：跟焦點在表格上一樣，外層處理
  if (!editing.value) return
  e.stopPropagation()
  if (isImeKey(e) || onFindKey(e) || onSumKey(e)) return
  if (e.key === 'Enter') {
    e.preventDefault()
    e.stopPropagation()
    if (e.ctrlKey || e.metaKey) {
      commitToSelection()
      return
    }
    commitEditing()
    moveEnter(e.shiftKey ? -1 : 1)
  } else if (e.key === 'Tab') {
    e.preventDefault()
    e.stopPropagation()
    commitEditing()
    moveTab(e.shiftKey ? -1 : 1)
  } else if (e.key === 'Escape') {
    e.preventDefault()
    stopEditing()
  } else if (e.key === 'F2') {
    e.preventDefault()
    editMode.value = editMode.value === 'enter' ? 'edit' : 'enter'
  } else if (e.key === 'F4') {
    e.preventDefault()
    point.cycle()
  } else if (editMode.value === 'enter' && pointByKey(e)) {
    e.preventDefault()
  } else if (ARROWS[e.key] && !isShortcut(e) && editMode.value === 'enter' && !isFormula(String(editValue.value))) {
    e.preventDefault()
    e.stopPropagation()
    commitEditing()
    const [dr, dc] = ARROWS[e.key]
    moveActive(dr, dc)
  }
}

const ARROWS: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
}

/** 從 (r, c) 往 (dr, dc) 走一格；在合併格上時跳過整個合併範圍 */
function step({ r, c }: CellPos, dr: number, dc: number): CellPos {
  const m = mergeContaining(r, c)
  return { r: m && dr > 0 ? m.r + m.rows : r + dr, c: m && dc > 0 ? m.c + m.cols : c + dc }
}

/** 往 (dr, dc) 移動一格 */
function moveActive(dr: number, dc: number) {
  const to = step({ r: activeR.value, c: activeC.value }, dr, dc)
  setActive(to.r, to.c)
  focusGrid()
}

/**
 * Tab 之後按 Enter 回到開始 Tab 的那一欄（Excel：一列一列輸入表單時的行為）。
 * 任何其他移動都會重設。
 */
let tabStartC: number | null = null

/**
 * Enter：往下（Shift 往上）。
 * 多格選取時在選取範圍內移動，到底換下一欄，選取範圍不變。
 */
function moveEnter(dir: 1 | -1) {
  if (!isSingleArea()) {
    cycleInSelection('col', dir)
    return
  }
  if (tabStartC !== null && dir === 1) {
    const c = tabStartC
    tabStartC = null
    const m = mergeContaining(activeR.value, activeC.value)
    setActive((m ? m.r + m.rows - 1 : activeR.value) + 1, c)
    focusGrid()
    return
  }
  tabStartC = null
  moveActive(dir, 0)
}

/** Tab：往右（Shift 往左）。多格選取時在選取範圍內移動，到邊換列 */
function moveTab(dir: 1 | -1) {
  if (!isSingleArea()) {
    cycleInSelection('row', dir)
    return
  }
  if (tabStartC === null) tabStartC = activeC.value
  moveActive(0, dir)
}

/**
 * 在選取範圍內循環移動作用中儲存格，選取範圍不變。
 * major = 'col'：先往下，到底換欄（Enter）；major = 'row'：先往右，到邊換列（Tab）。
 * 會跳過被合併格蓋住的格子。
 */
function cycleInSelection(major: 'row' | 'col', dir: 1 | -1) {
  const { startR: rs, endR: re, startC: cs, endC: ce } = selection
  const rows = re - rs + 1
  const cols = ce - cs + 1
  const total = rows * cols
  // 把格子攤平成一維序號
  const toIndex = (r: number, c: number) =>
    major === 'col' ? (c - cs) * rows + (r - rs) : (r - rs) * cols + (c - cs)
  const fromIndex = (i: number) =>
    major === 'col'
      ? { r: rs + (i % rows), c: cs + Math.floor(i / rows) }
      : { r: rs + Math.floor(i / cols), c: cs + (i % cols) }
  let i = toIndex(activeR.value, activeC.value)
  for (let step = 0; step < total; step++) {
    i = (((i + dir) % total) + total) % total
    const { r, c } = fromIndex(i)
    if (!isMergedChild(r, c)) {
      activeR.value = r
      activeC.value = c
      break
    }
  }
  emitSelectionChange()
  scrollActiveIntoView()
  focusGrid()
}

/** 儲存格本身有沒有內容（Excel 的 Ctrl+方向鍵看的是儲存格，不是顯示值） */
function hasContent(r: number, c: number): boolean {
  return getCellRaw(r, c) !== ''
}

/**
 * Ctrl+方向鍵：跳到資料區的邊緣（Excel 規則）
 *   - 目前這格與下一格都有內容 → 沿著連續的資料走到最後一格
 *   - 否則 → 跳到下一個有內容的格子；沒有就到工作表邊界
 */
function dataEdge(r: number, c: number, dr: number, dc: number): { r: number; c: number } {
  const inside = (rr: number, cc: number) => rr >= 1 && rr <= rowTotal.value && cc >= 1 && cc <= colTotal.value
  if (!inside(r + dr, c + dc)) return { r, c }
  if (hasContent(r, c) && hasContent(r + dr, c + dc)) {
    while (inside(r + dr, c + dc) && hasContent(r + dr, c + dc)) {
      r += dr
      c += dc
    }
    return { r, c }
  }
  r += dr
  c += dc
  while (!hasContent(r, c) && inside(r + dr, c + dc)) {
    r += dr
    c += dc
  }
  return { r, c }
}

/** 最後一個有內容的列與欄（End、Ctrl+End） */
function usedRangeEnd(): { r: number; c: number } {
  const { rows, cols } = activeSheet.value
  const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1)
  return {
    r: upTo(rows).reverse().find((r) => upTo(cols).some((c) => hasContent(r, c))) ?? 1,
    c: upTo(cols).reverse().find((c) => upTo(rows).some((r) => hasContent(r, c))) ?? 1,
  }
}

/** 一頁有幾列（PageUp / PageDown） */
function pageRows(): number {
  const h = containerRef.value?.querySelector('.excel-grid')?.clientHeight ?? 0
  return Math.max(1, Math.floor(h / ROW_HEIGHT) - 1) || 20
}

/** 導覽鍵從 (r, c) 走到哪一格（可能在表格外面）；不是導覽鍵的是 null */
function walk(e: KeyboardEvent, { r, c }: CellPos): CellPos | null {
  const ctrl = e.ctrlKey || e.metaKey
  const arrow = ARROWS[e.key]
  if (arrow) return ctrl ? dataEdge(r, c, ...arrow) : step({ r, c }, ...arrow)
  if (e.key === 'Home') return { r: ctrl ? 1 : r, c: 1 }
  if (e.key === 'End') {
    const end = usedRangeEnd()
    return { r: ctrl ? end.r : r, c: end.c }
  }
  if (e.key === 'PageDown' || e.key === 'PageUp') return { r: r + (e.key === 'PageDown' ? 1 : -1) * pageRows(), c }
  return null
}

/**
 * 導覽鍵：移動作用中儲存格；按著 Shift 時改成延伸選取範圍（作用中儲存格不動）。
 * 回傳 false 表示不是導覽鍵。
 */
function navigate(e: KeyboardEvent): boolean {
  const from = e.shiftKey ? selectionExtent() : { r: activeR.value, c: activeC.value }
  const to = walk(e, from)
  if (!to) return false
  tabStartC = null
  const arrow = ARROWS[e.key]
  if (!e.shiftKey) setActive(to.r, to.c)
  else if (!arrow || e.ctrlKey || e.metaKey) extendSelection(to.r, to.c)
  else {
    // Shift+方向鍵：碰到合併格時要一次跨過整個合併格，選取範圍才會改變
    const key = () => `${selection.startR},${selection.endR},${selection.startC},${selection.endC}`
    const before = key()
    let { r, c } = from
    while (key() === before) {
      const nr = clampR(r + arrow[0])
      const nc = clampC(c + arrow[1])
      if (nr === r && nc === c) break
      r = nr
      c = nc
      extendSelection(r, c)
    }
  }
  focusGrid()
  // 作用中的沒有換，焦點不會動，螢幕閱讀器就沒有東西唸
  if (e.shiftKey) tellSelection()
  return true
}

/**
 * Ctrl+D / Ctrl+R：向下 / 向右填滿（複製第一列 / 第一欄）。
 * 選取範圍只有一列（一欄）時，來源是上面那一列（左邊那一欄）。
 * 公式的相對參照逐格平移，格式一起複製（與 Excel 相同）。
 */
function fillFromEdge(axis: 'row' | 'col') {
  if (!props.editable) return
  const range = getSelectionRange()
  let { rs, cs } = range
  const { re, ce } = range
  if (axis === 'row' && rs === re) rs = Math.max(1, rs - 1)
  if (axis === 'col' && cs === ce) cs = Math.max(1, cs - 1)
  if ((axis === 'row' && rs === re) || (axis === 'col' && cs === ce)) return
  begin(activeSheet.value)
  for (let r = rs; r <= re; r++) {
    for (let c = cs; c <= ce; c++) {
      const sr = axis === 'row' ? rs : r
      const sc = axis === 'col' ? cs : c
      put(activeSheet.value, r, c, movedBy(getCell(sr, sc), r - sr, c - sc))
    }
  }
  emitModelValue()
}

/**
 * Ctrl+Enter：把編輯中的內容寫進選取範圍的每一格。
 * 公式以作用中儲存格為準，其他格子的相對參照跟著平移。
 */
function commitToSelection() {
  if (!editing.value) return
  const value = tidied(String(editValue.value))
  const { r: ar, c: ac } = editing.value
  const numFmt = formatFor(activeSheet.value, value)
  begin(activeSheet.value)
  eachSelected((r, c, cell) => {
    if (!isMergedChild(r, c)) put(activeSheet.value, r, c, withFormat(withRaw(cell, movedBy({ raw: value }, r - ar, c - ac)!.raw!), numFmt))
  })
  stopEditing()
  emitModelValue()
}

// ===== 復原 / 重做 =====
/** 復原、重做一步，帶你回到改到的那張表（Excel 也是） */
function travel(move: () => SheetData | undefined) {
  if (!props.editable) return
  hush()
  // 打到一半的先收下，復原的就是它
  settle()
  commitFormulaBar()
  confirmRenameSheet()
  const [current, was] = [activeSheet.value, [...sheets]]
  const sheet = move()
  if (!sheet) return
  if (sheet !== current) {
    views.set(toRaw(current), currentView())
    showSheet(sheets.indexOf(sheet))
  } else activeSheetIndex.value = sheets.indexOf(sheet) // 換過位置的
  for (const { name } of was.filter((one) => !sheets.includes(one))) emit('sheet-remove', { name })
  for (const { name } of sheets.filter((one) => !was.includes(one))) emit('sheet-add', { name })
  emitModelValue()
}
/** 剛剪下、還沒做別的：復原的就是剪下，再上一次改的還在 */
const undo = () => travel(() => (justCut.value ? dropMark() : book.undo()))
const redo = () => travel(book.redo)

// ===== 格式化 =====
/** 選取範圍裡的每一格 */
function eachSelected(run: (r: number, c: number, cell: CellData | undefined) => void) {
  const { rs, re, cs, ce } = getSelectionRange()
  for (let r = rs; r <= re; r++) for (let c = cs; c <= ce; c++) run(r, c, getCell(r, c))
}

/** 改選取範圍每一格的格式；給 undefined 的是拿掉 */
function restyle(change: CellStyle) {
  if (!props.editable) return
  begin(activeSheet.value)
  eachSelected((r, c, cell) => {
    const style = Object.entries({ ...cell?.style, ...change }).filter(([, value]) => value !== undefined)
    put(activeSheet.value, r, c, { ...cell, style: Object.fromEntries(style) })
  })
  emitModelValue()
}

function toggleStyle(prop: 'bold' | 'italic' | 'underline') {
  restyle({ [prop]: !activeCellStyle.value[prop] })
}

function setAlign(align: CellAlign) {
  restyle({ align })
}

function setNumFmt(numFmt: string) {
  restyle({ numFmt: numFmt || undefined })
}

// ===== 公式列 =====
/**
 * 開始組字：先記下是哪一格的。
 *
 * ⚠️ 組字中的字選好了才收得到。整句還有底線就去點別的格子時，要等焦點移開才收，那時作用中的已經是點到的那一格：
 *    整句寫進那裡，蓋掉原本的內容，要改的那格反而沒改
 */
function startDraft() {
  draft.value ??= { sheet: activeSheet.value, r: activeR.value, c: activeC.value, text: formulaBarValue.value }
}

/** 收下公式列的內容。🔧 不動焦點：離開公式列時也會呼叫，搶回表格的話，使用者點的那個欄位就點不進去 */
function commitFormulaBar() {
  const typed = draft.value
  dropDraft()
  if (typed) writeCell(typed.sheet, typed.r, typed.c, typed.text)
}

/** 公式列打到一半的不要了 */
function dropDraft() {
  draft.value = null
  formulaSuggestions.value = []
  formulaHint.value = null
}

function resetFormulaBar() {
  goHome()
  dropDraft()
  focusGrid()
}

// ===== 公式插入 / 自動完成 =====
interface FunctionDef {
  name: string
  args: string
}

/** 函式說明（語系 excelEditor.functions） */
function describeFn(name: string): string {
  return i18n.value.excelEditor.functions[name] ?? ''
}

const FUNCTION_LIST: FunctionDef[] = [
  { name: 'SUM', args: 'number1, [number2], ...' },
  { name: 'AVERAGE', args: 'number1, [number2], ...' },
  { name: 'MIN', args: 'number1, [number2], ...' },
  { name: 'MAX', args: 'number1, [number2], ...' },
  { name: 'COUNT', args: 'value1, [value2], ...' },
  { name: 'COUNTA', args: 'value1, [value2], ...' },
  { name: 'IF', args: 'logical_test, [value_if_true], [value_if_false]' },
  { name: 'IFS', args: 'test1, value1, [test2, value2], ...' },
  { name: 'IFERROR', args: 'value, value_if_error' },
  { name: 'AND', args: 'logical1, [logical2], ...' },
  { name: 'OR', args: 'logical1, [logical2], ...' },
  { name: 'NOT', args: 'logical' },
  { name: 'SUMIF', args: 'range, criteria, [sum_range]' },
  { name: 'SUMIFS', args: 'sum_range, criteria_range1, criteria1, ...' },
  { name: 'COUNTIF', args: 'range, criteria' },
  { name: 'COUNTIFS', args: 'criteria_range1, criteria1, ...' },
  { name: 'AVERAGEIF', args: 'range, criteria, [average_range]' },
  { name: 'AVERAGEIFS', args: 'average_range, criteria_range1, criteria1, ...' },
  { name: 'VLOOKUP', args: 'lookup_value, table_array, col_index_num, [range_lookup]' },
  { name: 'HLOOKUP', args: 'lookup_value, table_array, row_index_num, [range_lookup]' },
  { name: 'XLOOKUP', args: 'lookup_value, lookup_array, return_array, [if_not_found], [match_mode], [search_mode]' },
  { name: 'INDEX', args: 'array, row_num, [column_num]' },
  { name: 'MATCH', args: 'lookup_value, lookup_array, [match_type]' },
  { name: 'ROW', args: '[reference]' },
  { name: 'ROUND', args: 'number, num_digits' },
  { name: 'ROUNDUP', args: 'number, num_digits' },
  { name: 'ROUNDDOWN', args: 'number, num_digits' },
  { name: 'INT', args: 'number' },
  { name: 'ABS', args: 'number' },
  { name: 'MOD', args: 'number, divisor' },
  { name: 'SUMPRODUCT', args: 'array1, [array2], ...' },
  { name: 'MEDIAN', args: 'number1, [number2], ...' },
  { name: 'LARGE', args: 'array, k' },
  { name: 'SMALL', args: 'array, k' },
  { name: 'RANK', args: 'number, ref, [order]' },
  { name: 'LEN', args: 'text' },
  { name: 'LEFT', args: 'text, [num_chars]' },
  { name: 'RIGHT', args: 'text, [num_chars]' },
  { name: 'MID', args: 'text, start_num, num_chars' },
  { name: 'TRIM', args: 'text' },
  { name: 'UPPER', args: 'text' },
  { name: 'LOWER', args: 'text' },
  { name: 'CONCAT', args: 'text1, [text2], ...' },
  { name: 'TEXTJOIN', args: 'delimiter, ignore_empty, text1, ...' },
  { name: 'SUBSTITUTE', args: 'text, old_text, new_text, [instance_num]' },
  { name: 'FIND', args: 'find_text, within_text, [start_num]' },
  { name: 'SEARCH', args: 'find_text, within_text, [start_num]' },
  { name: 'TEXT', args: 'value, format_text' },
  { name: 'VALUE', args: 'text' },
  { name: 'ISBLANK', args: 'value' },
  { name: 'ISNUMBER', args: 'value' },
  { name: 'ISERROR', args: 'value' },
  // 日期與時間（值是 Excel 日期序號；=TODAY() 這類儲存格自動顯示成日期）
  { name: 'TODAY', args: '' },
  { name: 'NOW', args: '' },
  { name: 'DATE', args: 'year, month, day' },
  { name: 'TIME', args: 'hour, minute, second' },
  { name: 'YEAR', args: 'date' },
  { name: 'MONTH', args: 'date' },
  { name: 'DAY', args: 'date' },
  { name: 'WEEKDAY', args: 'date, [return_type]' },
  { name: 'WEEKNUM', args: 'date, [return_type]' },
  { name: 'EDATE', args: 'start_date, months' },
  { name: 'EOMONTH', args: 'start_date, months' },
  { name: 'DATEDIF', args: 'start_date, end_date, "Y"|"M"|"D"|"YM"|"MD"|"YD"' },
  { name: 'DAYS', args: 'end_date, start_date' },
  { name: 'NETWORKDAYS', args: 'start_date, end_date, [holidays]' },
  { name: 'WORKDAY', args: 'start_date, days, [holidays]' },
  { name: 'DATEVALUE', args: 'date_text' },
]

const showFxPanel = ref(false)
const formulaSuggestions = ref<FunctionDef[]>([])
const activeSuggestionIndex = ref(0)
const suggestId = `${useId()}-suggest`
/** 目前匹配函式的參數 / 語法提示 */
const formulaHint = ref<FunctionDef | null>(null)

function toggleFxPanel() {
  showFxPanel.value = !showFxPanel.value
  // 關閉面板時清除建議
  if (!showFxPanel.value) {
    formulaSuggestions.value = []
    formulaHint.value = null
  }
}

function onFormulaInput() {
  updateFormulaSuggestions()
}

/** 焦點在公式列 */
const inBar = ref(false)
function onFormulaFocus() {
  inBar.value = true
  updateFormulaSuggestions()
}
function onFormulaBlur() {
  // 公式還等著放位址，去別的視窗查資料：回來接著打
  if (point.ready()) return
  inBar.value = false
  commitFormulaBar()
}

/** 游標前正在輸入的函式名稱（=A1+SU → "SU"）；前面必須是開頭、運算子、括號或逗號 */
function typingName(body: string): string | null {
  const m = body.match(/(^|[-+*/^&=<>(,\s])([A-Za-z][A-Za-z0-9.]*)$/)
  return m ? m[2].toUpperCase() : null
}

/** 游標前最內層、還沒關閉的函式（字串常值裡的括號不算） */
function openFunction(body: string): string | null {
  const stack: (string | null)[] = []
  let inString = false
  for (let i = 0; i < body.length; i++) {
    const ch = body[i]
    if (ch === '"') inString = !inString
    if (inString) continue
    if (ch === '(') {
      const name = body.slice(0, i).match(/([A-Za-z][A-Za-z0-9.]*)$/)
      stack.push(name ? name[1].toUpperCase() : null)
    } else if (ch === ')') stack.pop()
  }
  for (let i = stack.length - 1; i >= 0; i--) if (stack[i]) return stack[i]
  return null
}

/**
 * 公式列的自動完成（與 Excel 相同）：
 *   - 正在打函式名稱 → 列出開頭相符的函式（公式中間也可以：=A1+SU）
 *   - 在函式的括號裡 → 顯示最內層那個函式的引數提示
 * ⚠️ 原本只有整條公式就是「一個函式」時才有提示，=ROUND(SUM( 之後就沒了
 */
function updateFormulaSuggestions() {
  const v = formulaBarValue.value
  if (!props.editable || !props.enableFormula || !v.startsWith('=')) {
    formulaSuggestions.value = []
    formulaHint.value = null
    return
  }
  const body = v.slice(1)
  const name = typingName(body)
  const matches = name ? FUNCTION_LIST.filter((fn) => fn.name.startsWith(name)) : []
  if (matches.length) {
    formulaSuggestions.value = matches
    activeSuggestionIndex.value = 0
    formulaHint.value = null
    return
  }
  formulaSuggestions.value = []
  const open = openFunction(body)
  formulaHint.value = (open && FUNCTION_LIST.find((f) => f.name === open)) || null
}

function onFormulaKeydown(e: KeyboardEvent) {
  if (isImeKey(e) || onSumKey(e)) return
  const suggesting = formulaSuggestions.value.length > 0 && !isShortcut(e)
  if (e.key === 'Enter') {
    goHome()
    commitFormulaBar()
    // 跟在格子裡打一樣，收下就往下一格；Ctrl+Enter 留在原地
    if (isShortcut(e)) focusGrid()
    else moveEnter(e.shiftKey ? -1 : 1)
  } else if (e.key === 'Escape') resetFormulaBar()
  else if (e.key === 'F4') point.cycle()
  else if (e.key === 'ArrowDown' && suggesting) suggestionMove(1)
  else if (e.key === 'ArrowUp' && suggesting) suggestionMove(-1)
  else if (e.key === 'Tab') {
    if (suggesting) suggestionApply()
    // 🔧 沒有改內容：只是經過，照頁面的順序走。一律移到旁邊那格的話，往回也出不去
    else if (home() === activeSheet.value && formulaBarValue.value === String(getCellRaw(activeR.value, activeC.value))) return
    else {
      goHome()
      // 跟 Excel 一樣收下並移到旁邊那格
      commitFormulaBar()
      moveTab(e.shiftKey ? -1 : 1)
    }
  } else return
  e.preventDefault()
}
function suggestionMove(dir: number) {
  if (formulaSuggestions.value.length === 0) return
  activeSuggestionIndex.value =
    (activeSuggestionIndex.value + dir + formulaSuggestions.value.length) % formulaSuggestions.value.length
  // 清單裡看不到的捲出來
  document.getElementById(`${suggestId}-${activeSuggestionIndex.value}`)?.scrollIntoView?.({ block: 'nearest' })
}

function suggestionApply() {
  if (formulaSuggestions.value.length === 0) return
  applySuggestion(formulaSuggestions.value[activeSuggestionIndex.value])
}

function applySuggestion(fn: FunctionDef) {
  // 把正在打的名稱換成完整的函式名稱，前面已經打好的部分保留
  const body = formulaBarValue.value.slice(1)
  const partial = typingName(body) ?? ''
  formulaBarValue.value = '=' + body.slice(0, body.length - partial.length) + fn.name + '('
  formulaSuggestions.value = []
  formulaHint.value = fn
  // focus 回公式列
  nextTick(() => {
    formulaInputRef.value?.focus()
  })
}

/**
 * 從函式面板插入：接在打到一半的公式後面。沒有在打的話，選了一塊的直接寫好每一欄、每一列的結果，
 * 其他的開始編輯目前的儲存格，接著輸入參數。
 * ⚠️ 原本先把 =SUM( 寫進去：按 Esc 不要了，原本的內容也已經沒了
 */
function insertFunction(name: string) {
  showFxPanel.value = false
  const words = `${name}(`
  if (point.ready()) {
    // 連點兩下的只放一次
    if (!formulaBarValue.value.endsWith(words)) point.insert(words)
    return
  }
  finish()
  const lists = name in LIST_FUNCTIONS
  if (!lists || isSingleArea() || !writeTotals(name)) startFunction(name, lists)
}

/** 打到一半的收下，不管是在格子裡還是公式列 */
function finish() {
  goHome()
  commitFormulaBar()
  focusGrid()
}

// ===== Σ 自動加總 =====
/** 每一格是什麼。合併蓋住的，跟著左上角那一格 */
const look: Look = {
  kind(r, c) {
    const o = mergeOrigin(r, c)
    const covered = o.r !== r || o.c !== c
    if (book.isAddend(activeSheet.value, o.r, o.c)) return covered ? 'empty' : 'number'
    if (getCellValue(o.r, o.c) !== '') return 'text'
    return covered || hasContent(r, c) ? 'empty' : 'blank'
  },
  raw: getCellRaw,
}

/** 開始打一個函式。要算一串數字的，先帶入旁邊那一段；點別的格子就換掉 */
function startFunction(name: string, lists: boolean) {
  const parts = lists ? nearby(look, { r: activeR.value, c: activeC.value }, name === 'SUM') : []
  const last = parts[parts.length - 1]
  startEditing(activeR.value, activeC.value, `=${name}(${parts.slice(0, -1).map((part) => `${rangeRef(part)},`).join('')}`)
  if (!last) return
  nextTick(() => {
    point.start({ axis: 'cell', from: { r: last.rs, c: last.cs }, to: { r: last.re, c: last.ce } })
    announce(formulaBarValue.value)
  })
}

/** 選了一塊：每一欄、每一列的結果直接寫好，算一步。沒有數字可以算的傳回 false */
function writeTotals(name: string): boolean {
  const { rs, re, cs, ce } = getSelectionRange()
  // 選整欄、整列的，算到最後有內容的地方
  const end = usedRangeEnd()
  const area = { rs, re: re < rowTotal.value ? re : Math.max(rs, end.r), cs, ce: ce < colTotal.value ? ce : Math.max(cs, end.c) }
  const totals = totalsIn(look, area, name === 'SUM')
  if (!totals.length) return false
  const sheet = activeSheet.value
  begin(sheet)
  for (const { r, c, parts } of totals) {
    const text = `=${name}(${parts.map(rangeRef).join(',')})`
    put(sheet, r, c, withFormat(withRaw(getCell(r, c), text), formatFor(sheet, text)))
  }
  const [first, last] = [totals[0], totals[totals.length - 1]]
  // 寫在外面的選起來：看得到寫在哪裡，接著設粗體。選整欄的，兩千列下面才是結果
  if (last.r > area.re || last.c > area.ce) {
    selectArea({ rs: first.r, re: last.r, cs: first.c, ce: last.c })
    scrollActiveIntoView()
  }
  emitModelValue()
  // 右邊、下面都有的分開唸
  const lines = [totals.filter(({ r, parts }) => parts[0].rs === r), totals.filter(({ r, parts }) => parts[0].rs !== r)]
  announce(i18n.value.excelEditor.totalled(totals.length, lines.filter((line) => line.length).map((line) => rangeRef({ rs: line[0].r, re: line[line.length - 1].r, cs: line[0].c, ce: line[line.length - 1].c }))))
  return true
}

/** Σ：要加的那一段放好了，再按一次（連點兩下）就收下 */
function autoSum() {
  if (point.current() && /^=SUM\([^()]*$/i.test(formulaBarValue.value)) finish()
  else insertFunction('SUM')
}

/** Alt+=。Mac 的 Option+= 打出來的字是不等號 */
function onSumKey(e: KeyboardEvent): boolean {
  if (!e.altKey || e.ctrlKey || e.metaKey || !/^[=\u2260]$/.test(e.key) || !props.editable || !props.enableFormula) return false
  e.preventDefault()
  autoSum()
  return true
}

// ===== 剪貼簿 =====
const blocks = useBlocks(book, sizeOf)

/**
 * 內部剪貼簿：保留原始公式與樣式，並記住來源位置，
 * 貼上時才能把相對參照平移（B1 的 =A1*2 貼到 B2 → =A2*2）。
 *
 * text 是同一次複製寫進系統剪貼簿的文字。貼上時若系統剪貼簿的內容
 * 與它相同，代表使用者貼的是自己剛複製的東西 → 走內部路徑（保留公式）；
 * 否則是從外部（Excel、網頁）複製來的 → 當成純文字解析。
 */
const clipboard = shallowRef<{
  block: Block
  text: string
  /** 剪下的：框還在的時候，貼上是搬過去。貼上之前原本的還在 */
  cut: boolean
  /** 複製、剪下的時候做到哪一步 */
  step: typeof book.last.value
  /** 用虛線框起來 */
  framed: boolean
} | null>(null)

/**
 * 框起來的那一塊現在在哪裡；沒有的是 null。
 *
 * 剪下的，做了別的也還在，插入幾列就跟著移動，到貼上、那幾格自己改了為止。
 * 複製的，做了別的就收起來（Excel 也是），不過還是貼得上
 */
const marked = computed(() => {
  const clip = clipboard.value
  if (!clip?.framed || !sheets.includes(clip.block.sheet)) return null
  const { sheet, range } = clip.block
  const now = clip.cut ? book.follow(sheet, range, clip.step) : clip.step === book.last.value ? range : null
  return now && { sheet, range: now, cut: clip.cut }
})

/** 剛剪下，還沒做別的 */
const justCut = computed(() => !!marked.value?.cut && clipboard.value?.step === book.last.value)

/** 收起虛線框。剪下的就不剪了，之後貼上是複製 */
function unmark(): undefined {
  if (clipboard.value) clipboard.value = { ...clipboard.value, framed: false }
}

/** 使用者不要了（按 Esc、復原）：說一聲 */
function dropMark(): undefined {
  announce(i18n.value.excelEditor.clip[marked.value?.cut ? 'cutOff' : 'copyOff'])
  return unmark()
}

/** 系統剪貼簿裡的應該還是上面那一份。離開過視窗、在頁面別的地方複製過，就說不準了 */
let latest = false
const outdated = () => {
  latest = false
}

/** 取得目前選取範圍（歸一化後） */
function getSelectionRange() {
  const rs = Math.min(selection.startR, selection.endR)
  const re = Math.max(selection.startR, selection.endR)
  const cs = Math.min(selection.startC, selection.endC)
  const ce = Math.max(selection.startC, selection.endC)
  return { rs, re, cs, ce }
}

/** 選取範圍的每一格，排成一列一列 */
function mapSelection<T>(run: (r: number, c: number) => T): T[][] {
  const { rs, re, cs, ce } = getSelectionRange()
  return Array.from({ length: re - rs + 1 }, (_, i) => Array.from({ length: ce - cs + 1 }, (__, j) => run(rs + i, cs + j)))
}

/** 將矩陣轉為 HTML 表格（供貼到 Excel / Word 保留格線） */
function valuesToHTML(rows: (string | number)[][]): string {
  const body = rows
    .map((row) => '<tr>' + row.map((v) => `<td>${escapeHtml(String(v))}</td>`).join('') + '</tr>')
    .join('')
  return `<table>${body}</table>`
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** 建立內部剪貼簿，回傳要寫進系統剪貼簿的文字與 HTML */
function captureSelection(cut: boolean): { text: string; html: string } {
  // 寫進系統剪貼簿的是畫面上看到的值，與 Excel 相同
  const values = mapSelection((r, c) => textOf(activeSheet.value, r, c))
  const text = toTSV(values)
  const range = getSelectionRange()
  clipboard.value = { block: blocks.copy(activeSheet.value, range), text, cut, step: book.last.value, framed: true }
  latest = true
  announce(i18n.value.excelEditor.clip[cut ? 'cut' : 'copied'](rangeRef(range)))
  return { text, html: valuesToHTML(values) }
}

/** 焦點在表格外面的輸入框（公式列、工作表改名）：按鍵、剪貼簿交給瀏覽器。格子裡的看 editing，還沒開始打的不算 */
function isTextInputTarget(e: Event): boolean {
  const t = e.target as HTMLElement | null
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable) && !gridRef.value?.contains(t)
}

/**
 * 原生 copy 事件：同步寫入 clipboardData。
 *
 * 比 navigator.clipboard.write() 可靠 —— 後者是非同步、需要權限，
 * 在部分瀏覽器與 iframe 內會直接失敗（原本只 console.warn）。
 */
function onCopy(e: ClipboardEvent, cut = false) {
  if (isTextInputTarget(e) || editing.value) return
  const { text, html } = captureSelection(cut)
  e.clipboardData?.setData('text/plain', text)
  e.clipboardData?.setData('text/html', html)
  e.preventDefault()
}

function onCut(e: ClipboardEvent) {
  if (props.editable) onCopy(e, true)
}

/**
 * 工具列、右鍵選單的「複製」：沒有原生事件可用，改走剪貼簿 API。
 * 🔧 原本只有 https 的網站寫得進系統剪貼簿，http 的只能在這張表裡貼，貼到 Excel 是之前複製的東西
 */
async function copySelection(cut = false) {
  if (editing.value) return
  const { text, html } = captureSelection(cut)
  try {
    await copyToClipboard(text, { html })
  } catch (e) {
    // 真的寫不進去：這張表裡還是貼得上
    console.warn('寫入系統剪貼簿失敗，改用內部剪貼簿', e)
  }
  latest = true
}

/** 貼上內部剪貼簿。剪下的搬過來；只貼上值的換成算好的結果，格式照貼到的那一格。見 editor/blocks.ts */
function pasteInternal(only: boolean) {
  const clip = clipboard.value
  if (!clip) return
  const shown = marked.value
  const sheet = activeSheet.value
  const { rs, re, cs, ce } = getSelectionRange()
  const { moved, pasted } = i18n.value.excelEditor.clip
  if (shown?.cut) {
    const { sheet: from, range } = shown
    if (from !== sheet || range.rs !== rs || range.cs !== cs) return afterPaste(blocks.move(from, range, sheet, { r: rs, c: cs }, only), moved)
    // 貼回原本的地方：沒有要搬
    if (!only) return dropMark()
  }
  // 選到的是一個合併的格子，算一格
  const to = blocks.paste(clip.block, sheet, isSingleArea() ? { rs, re: rs, cs, ce: cs } : { rs, re, cs, ce }, only)
  // 貼上不算做了別的：還框著，可以接著貼。蓋到原本那幾格的不框，已經不是複製的時候那樣了
  if (shown && !shown.cut && !(shown.sheet === sheet && overlaps(shown.range, to))) clipboard.value = { ...clip, step: book.last.value }
  afterPaste(to, pasted)
}

/** 貼上外部文字（從 Excel、網頁複製來的 TSV）。剪下的不算了：剪貼簿裡已經是別的 */
function pasteText(text: string) {
  const rows = parseTSV(text)
  if (rows.length === 0) return
  unmark()
  const { rs, cs } = getSelectionRange()
  afterPaste(blocks.pasteText(rows, activeSheet.value, { r: rs, c: cs }), i18n.value.excelEditor.clip.pasted)
}

/** 貼上的選起來：看得到貼到哪裡，也可以接著改格式、清掉 */
function afterPaste(to: CellRange, say: (range: string) => string) {
  selectArea(to)
  announce(say(rangeRef(to)))
  emitModelValue()
}

/**
 * 原生 paste 事件（Ctrl+V / 右鍵貼上 / 選單貼上都會走這裡）。
 *
 * ⚠️ 原本 handleKeydown 在 Ctrl+V 時 preventDefault()，
 *    這會讓瀏覽器根本不觸發 paste 事件 —— 真實 Chromium 實測 paste 事件 0 次，
 *    從 Excel 複製過來按 Ctrl+V 完全沒反應。這支 handler 雖然一直存在，
 *    卻從來沒被鍵盤觸發過。
 */
function pasteFromSystem(e: ClipboardEvent) {
  // 貼進公式列或儲存格編輯器時交給瀏覽器，不要順便貼進網格
  if (isTextInputTarget(e) || editing.value) return
  if (!props.editable) return
  e.preventDefault()
  paste(e.clipboardData?.getData('text/plain') ?? '', pasteOnly)
  pasteOnly = false
  hush()
}
/** 接下來的 paste 只貼上值：按的是那幾個鍵，或從選單選了「只貼上值」、瀏覽器要使用者自己按（提示還在） */
let pasteOnly = false
/** Ctrl + Shift + V（Mac 是 ⌘）；Safari 要再按著 ⌥ */
const isValuesKey = (e: KeyboardEvent): boolean => matchHotkey(e, 'mod+shift+v') || matchHotkey(e, 'mod+alt+shift+v')

/** 剛在這張表複製的，公式、格式一起貼；從別的地方來的是一列一列的文字 */
function paste(text: string, only: boolean) {
  if (text === clipboard.value?.text) pasteInternal(only)
  else if (text) pasteText(text)
}

/**
 * 工具列、右鍵選單的「貼上」。瀏覽器不讓網頁讀剪貼簿時（http 的網站、使用者不同意），貼的是剛在這張表複製的。
 *
 * 🔧 說不準剪貼簿裡還是不是那一份時，請使用者按 Ctrl + V：原本不管怎樣都貼這張表裡的，
 *    從 Excel 複製過來，按「貼上」貼的是更早之前在這張表複製的東西
 */
async function pasteSelection(only = false) {
  if (!props.editable) return
  let text = latest ? clipboard.value?.text : undefined
  try {
    text = await readClipboard()
  } catch {
    if (text === undefined) {
      tell(i18n.value.excelEditor.pasteByKey(keysText('mod+v')))
      pasteOnly = only
      return
    }
  }
  paste(text ?? '', only)
}

/** 右下角的一句話；按了別的就收起來 */
const tip = ref('')
/** 那句話旁邊的按鈕：剛做完那一步，接著可以做什麼 */
const offered = shallowRef<{ label: string; run: () => void; step: unknown } | null>(null)
/** 又做了別的（程式刪了一張工作表）、變成唯讀就沒有了 */
const offer = computed(() => (props.editable && offered.value?.step === book.last.value ? offered.value : null))
function tell(text: string, label = '', run = () => {}) {
  hush()
  // 說的是別的事了：接著按 Ctrl + V 不是在回答上一句
  pasteOnly = false
  tip.value = text
  offered.value = label ? { label, run, step: book.last.value } : null
  announce(text)
}
function hush() {
  leave.value = tip.value = ''
}

// ===== 插入 / 刪除列欄 =====
/**
 * 插入 / 刪除列欄都走 applyStructuralChange（見 sheetOps.ts）。
 *
 * ⚠️ 原本四個函式各自只搬動儲存格的 key，公式、合併、列高欄寬、
 *    凍結窗格全部留在原地 —— A3 的 =A1+A2 在上方插入一列後
 *    從 30 默默變成 10（已在真實瀏覽器重現）。
 *
 * 與 Excel 相同：選取幾列就插入 / 刪除幾列，不再固定只動一列。
 *
 * after：插在選到的下面、右邊，插好的選起來
 */
function applyChange(axis: Axis, mode: 'insert' | 'after' | 'delete') {
  if (!props.editable) return
  const sheet = activeSheet.value
  const { rs, re, cs, ce } = getSelectionRange()
  const [from, to] = axis === 'row' ? [rs, re] : [cs, ce]
  const span = to - from + 1
  const at = mode === 'after' ? to + 1 : from
  book.restructure(sheet, { axis, at, count: mode === 'delete' ? -span : span })
  // 刪除後游標留在原位置（Excel 行為）
  if (mode === 'delete') setActive(axis === 'row' ? rs : activeR.value, axis === 'col' ? cs : activeC.value)
  if (mode === 'after') {
    // 選到的已經是最後一列（欄）：表格變大，才看得到
    const size = axis === 'row' ? 'rows' : 'cols'
    sheet[size] = Math.max(sheet[size], to + span)
    selectWhole(axis, at)
    extendWhole(axis, to + span)
    nextTick(() => gridRef.value?.querySelector(`[data-head="${axis},${to + span}"]`)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }))
  }
  emitModelValue()
}

function insertRow() {
  applyChange('row', 'insert')
}

function deleteRow() {
  applyChange('row', 'delete')
}

function insertColumn() {
  applyChange('col', 'insert')
}

function deleteColumn() {
  applyChange('col', 'delete')
}

/** 凍結是怎麼看，不是改內容：唯讀也可以用，那時候不能復原，所以不留紀錄 */
function freeze(rows: number, cols: number) {
  const sheet = activeSheet.value
  if (sheet.freezeRows === rows && sheet.freezeCols === cols) return
  if (props.editable) begin(sheet)
  sheet.freezeRows = rows
  sheet.freezeCols = cols
}

function freezeToActive() {
  freeze(activeR.value - 1, activeC.value - 1)
}

function unfreezePanes() {
  freeze(0, 0)
}

// ===== 合併儲存格 =====
/** 把範圍擴大到完整涵蓋與它相交的合併範圍（Excel 的選取不會只選到合併格的一部分） */
function expandToMerges(range: { rs: number; re: number; cs: number; ce: number }) {
  let { rs, re, cs, ce } = range
  let changed = true
  while (changed) {
    changed = false
    for (const m of Object.values(activeSheet.value.merges)) {
      const mre = m.r + m.rows - 1
      const mce = m.c + m.cols - 1
      const intersects = m.r <= re && mre >= rs && m.c <= ce && mce >= cs
      if (!intersects) continue
      if (m.r < rs || mre > re || m.c < cs || mce > ce) {
        rs = Math.min(rs, m.r)
        re = Math.max(re, mre)
        cs = Math.min(cs, m.c)
        ce = Math.max(ce, mce)
        changed = true
      }
    }
  }
  return { rs, re, cs, ce }
}

/**
 * 「合併儲存格」按鈕（Excel 的「跨欄置中」切換）：
 *   - 作用中儲存格在合併範圍內 → 取消選取範圍內的所有合併
 *   - 否則把選取範圍合併成一格；範圍內原有的合併併入新的合併
 *
 * 合併只保留一個值：左上角那格；左上角是空的就取第一個有值的格子（由左到右、由上到下），
 * 移到左上角。其餘格子的內容與格式清掉 —— 與 Excel 一致。
 *
 * ⚠️ 原本合併時其他格子的值原封不動留在 cells 裡：畫面上看不到，
 *    但 SUM 照樣算進去、匯出也照樣寫出，取消合併後又冒出來。
 */
function toggleMerge() {
  if (!props.editable) return
  const sheet = activeSheet.value
  const { rs, re, cs, ce } = expandToMerges(getSelectionRange())
  const outside = Object.entries(sheet.merges).filter(([, m]) => m.r < rs || m.r + m.rows - 1 > re || m.c < cs || m.c + m.cols - 1 > ce)

  if (mergeContaining(activeR.value, activeC.value)) {
    begin(sheet)
    sheet.merges = Object.fromEntries(outside)
    emitModelValue()
    return
  }

  if (rs === re && cs === ce) return

  setSelectionRange({ rs, re, cs, ce })
  begin(sheet)
  let kept = getCellRaw(rs, cs)
  eachSelected((r, c, cell) => {
    if (r === rs && c === cs) return
    if (kept === '') kept = cell?.raw ?? ''
    put(sheet, r, c)
  })
  if (kept !== getCellRaw(rs, cs)) put(sheet, rs, cs, withRaw(getCell(rs, cs), kept))
  sheet.merges = Object.fromEntries([...outside, [cellRef(rs, cs), { r: rs, c: cs, rows: re - rs + 1, cols: ce - cs + 1 }]])
  activeR.value = rs
  activeC.value = cs
  emitModelValue()
}

// ===== 排序 =====
/** 剛排好的那一次，標題是猜的：猜錯了換過來再排。右鍵選單裡也有，用鍵盤的人按得到 */
let headFix: (NonNullable<typeof offered.value> & { where: string }) | null = null
const whereNow = () => `${activeSheetIndex.value}!${rangeRef(getSelectionRange())}`
/** 又做了別的事、選了別的地方就不算了 */
const headFixNow = () => (headFix?.step === book.last.value && headFix?.where === whereNow() ? headFix : null)

/**
 * 依作用中那一欄排序，整列一起動（Excel「從 A 到 Z 排序」）。排哪幾列見 editor/sorting.ts。
 *
 * ⚠️ 整列搬家時公式要改寫：C2 的 =A2*B2 搬到第 5 列是 =A5*B5，原封不動的話算的是別人那一列。
 *    Excel 也是把相對參照當成「複製到新位置」
 *
 * @param flip 標題猜錯了，換過來
 */
function sortRange(direction: SortDirection, picked = isSingleArea() ? null : getSelectionRange(), at = { r: activeR.value, c: activeC.value }, flip = false) {
  if (!props.editable) return
  const { sort } = i18n.value.excelEditor
  const sheet = activeSheet.value
  const look = book.lookOf(sheet)
  const area = sortArea(look, picked, at, flip)
  if ('stop' in area) return tell(area.stop === 'nothing' ? sort.nothing : area.stop === 'merged' ? sort.merged(rangeRef(area.at)) : sort[area.stop](area.at))

  const { rs, re, cs, ce, key, head, guessed, partial } = area
  const order = sortedRows(look, area, direction)
  const changed = order.some((from, i) => from !== rs + i)
  if (changed) {
    // 先全部拿出來：放的時候會蓋掉還沒搬的
    const rows = order.map((from) => Array.from({ length: ce - cs + 1 }, (_, i) => getCell(from, cs + i)))
    begin(sheet)
    rows.forEach((cells, i) => cells.forEach((cell, j) => put(sheet, rs + i, cs + j, movedBy(cell, rs + i - order[i], 0))))
    emitModelValue()
  }

  const notes = [head ? sort.head(head) : '', partial ? sort.partial(colName(cs), colName(ce)) : ''].filter(Boolean)
  const label = !guessed ? '' : head === guessed ? sort.withHead(guessed) : sort.asHead(guessed)
  tell(sort[changed ? 'done' : 'same'](rs, re, colName(key), direction === 'desc', notes), label, () => {
    if (changed) undo()
    sortRange(direction, picked, at, !flip)
  })
  headFix = offered.value && { ...offered.value, where: whereNow() }
}

// ===== 尋找與取代 =====
const find = useFind({
  active: () => ({ r: activeR.value, c: activeC.value }),
  many: () => !isSingleArea(),
  range: getSelectionRange,
  search: (finder, formulas, within) => book.search(activeSheet.value, finder, formulas, within),
  go({ r, c }, stay) {
    if (!stay) return setActive(r, c)
    activeR.value = r
    activeC.value = c
    emitSelectionChange()
    scrollActiveIntoView()
  },
  change: changeTyped,
  step: () => book.last.value,
})
const { open: finding } = find
const findBar = ref<InstanceType<typeof FindBar> | null>(null)
provide(EXCEL_FIND, { ...find, many: () => !isSingleArea(), range: getSelectionRange })

/** 換掉這幾格打的內容，算一步；傳回換了幾格 */
function changeTyped(cells: Found[], next: (typed: string) => string): number {
  if (!props.editable) return 0
  const sheet = activeSheet.value
  const changed = cells.flatMap(({ r, c }) => {
    const cell = getCell(r, c)
    const was = String(cell?.raw ?? '')
    const text = next(was)
    return text === was ? [] : [{ r, c, cell: withRaw(cell, text) }]
  })
  if (!changed.length) return 0
  begin(sheet)
  for (const { r, c, cell } of changed) put(sheet, r, c, cell)
  emitModelValue()
  return changed.length
}

function openFind(replacing = false) {
  // 正在找，接著要取代：找什麼已經打好了，換打取代成什麼
  const part = replacing && finding.value && find.text.value ? 'to' : 'text'
  find.show()
  if (replacing) find.replacing.value = true
  nextTick(() => findBar.value?.focus(part))
}

function closeFind() {
  finding.value = false
  focusGrid()
}

/**
 * Ctrl+F 尋找、Ctrl+H 取代；找的時候 F3、Ctrl+G 下一個（按著 Shift 上一個），沒有在找的時候 Ctrl+G 是跳到打的位址。
 * 焦點已經在尋找列時再按一次 Ctrl+F，是瀏覽器的搜尋：頁面上別的地方也找得到
 */
function onFindKey(e: KeyboardEvent): boolean {
  const ctrl = (e.ctrlKey || e.metaKey) && !e.altKey
  const key = e.key.toLowerCase()
  const inBar = !!(e.target as Element).closest?.('[data-excel-find]')
  if (isImeKey(e)) return false
  if (ctrl && !e.shiftKey && key === 'f' && !inBar) openFind()
  else if (ctrl && !e.shiftKey && key === 'h' && props.editable) openFind(true)
  else if (finding.value && (key === 'f3' || (ctrl && key === 'g'))) find.step(e.shiftKey ? -1 : 1)
  // 公式還等著放位址的不跳：焦點一離開就收下了。⌘G 是瀏覽器的尋找下一個
  else if (ctrl && !e.metaKey && !e.shiftKey && key === 'g' && nameBox.value && !point.ready()) nameBox.value.focus()
  else return false
  e.preventDefault()
  return true
}

// ===== 工作表操作 =====
function addSheet() {
  const name = nextName(props.defaultSheetName, sheets.map((s) => s.name))
  settle()
  switchSheet(sheets.indexOf(book.add(name, activeSheet.value)))
  emit('sheet-add', { name })
}

/** 複製現在這一張，放在它後面，接著看複製出來的 */
function copySheet() {
  const name = copyName(activeSheet.value.name, sheets.map((s) => s.name))
  const copy = book.duplicate(activeSheet.value, name)
  views.set(toRaw(copy), currentView())
  switchSheet(sheets.indexOf(copy))
  emit('sheet-add', { name })
}

/** 現在這一張往左、往右移一個位置 */
function moveSheet(by: 1 | -1) {
  const idx = activeSheetIndex.value + by
  book.reorder(activeSheet.value, idx)
  activeSheetIndex.value = idx
  // 用鍵盤在頁籤上按的：焦點跟著它走
  if (document.activeElement?.closest('[data-sheet]')) nextTick(() => containerRef.value?.querySelector<HTMLElement>(`[data-sheet="${idx}"] button`)?.focus())
}

function switchSheet(idx: number) {
  // 先把編輯中的內容寫回「目前這張」表，再切換（Excel 行為）。
  // ⚠️ 用滑鼠點頁籤時輸入框會先 blur 而自動提交，但透過公開 API
  //    switchSheet() 切換時沒有 blur，輸入到一半的內容原本會直接消失
  //    （真實瀏覽器實測：C3 從 TYPED_THEN_API 變成空白）。
  if (!sheets[idx] || idx === activeSheetIndex.value) return
  settle()
  views.set(toRaw(activeSheet.value), currentView())
  showSheet(idx)
}

/** 選到哪裡、捲到哪裡 */
interface View {
  active: CellPos
  range: CellRange
  left: number
  top: number
}
/** 每張工作表離開時的樣子 */
const views = new WeakMap<SheetData, View>()
const HOME: View = { active: { r: 1, c: 1 }, range: { rs: 1, re: 1, cs: 1, ce: 1 }, left: 0, top: 0 }
const currentView = (): View => ({
  active: { r: activeR.value, c: activeC.value },
  range: getSelectionRange(),
  left: gridRef.value?.scrollLeft ?? 0,
  top: gridRef.value?.scrollTop ?? 0,
})

/** 換一張來看。看過的回到離開時的地方，沒看過的從 A1 開始 */
function showSheet(idx: number) {
  hush()
  activeSheetIndex.value = idx
  const { active, range, left, top } = views.get(toRaw(activeSheet.value)) ?? HOME
  // 離開之後可能變小了：在別張表按復原
  activeR.value = clampR(active.r)
  activeC.value = clampC(active.c)
  setSelectionRange({ rs: clampR(range.rs), re: clampR(range.re), cs: clampC(range.cs), ce: clampC(range.ce) })
  emitSelectionChange()
  nextTick(() => gridRef.value?.scrollTo?.({ left, top, behavior: 'instant' }))
}

function startRenameSheet(idx: number) {
  // 打公式時點兩下工作表，也只是要看那一張
  if (!props.editable || point.ready()) return
  renameSheetValue.value = sheets[idx].name
  renaming.value = sheets[idx]
  nextTick(() => {
    const input = renameInput.value[0]
    input?.focus()
    input?.select()
  })
}

function confirmRenameSheet() {
  const target = renaming.value
  if (!target) return
  renaming.value = null
  const others = sheets.flatMap((sheet) => (sheet === target ? [] : [sheet.name]))
  book.rename(target, givenName(renameSheetValue.value, others) || target.name)
}

function cancelRenameSheet() {
  renaming.value = null
}

/** 畫面上實際的欄寬：沒調過的會被內容撐開 */
const widthOf = (c: number): number => gridRef.value?.querySelectorAll('th')[c]?.offsetWidth || (activeSheet.value.colWidths[c] ?? COL_WIDTH)

/** 要一起調的：選了好幾整欄（列），調其中一個就全部一樣 */
function sizedWith(axis: Axis, index: number): number[] {
  if (!hasWhole(axis, index)) return [index]
  const { rs, re, cs, ce } = getSelectionRange()
  const [first, last] = axis === 'col' ? [cs, ce] : [rs, re]
  return Array.from({ length: last - first + 1 }, (_, i) => first + i)
}

/** 換掉一欄的寬、一列的高；沒給就是照內容 */
function setSize(axis: Axis, index: number, size?: number) {
  const key = axis === 'col' ? 'colWidths' : 'rowHeights'
  const next = { ...activeSheet.value[key] }
  for (const i of sizedWith(axis, index)) {
    if (size === undefined) delete next[i]
    else next[i] = Math.max(axis === 'col' ? 48 : 20, size)
  }
  activeSheet.value[key] = next
}

/** 調過大小的；選了好幾整欄的，有一欄調過就算 */
const isSized = ([axis, index]: Edge): boolean => sizedWith(axis, index).some((i) => i in activeSheet.value[axis === 'col' ? 'colWidths' : 'rowHeights'])

/** 照內容的大小：雙擊標題的邊，或按 Alt + Shift + 0。沒調過的不用動，也不算一步 */
function fitSize(...edges: Edge[]) {
  const set = edges.filter(isSized)
  if (!props.editable || !set.length) return
  begin(activeSheet.value)
  for (const [axis, index] of set) setSize(axis, index)
}

/** 作用中的欄、列。選了整欄的只管那幾欄，選了整列的只管那幾列 */
function edgesHere(): Edge[] {
  const here: Edge[] = [['col', activeC.value], ['row', activeR.value]]
  const whole = here.filter((edge) => hasWhole(...edge))
  return whole.length ? whole : here
}

function startResize(e: PointerEvent, { axis, index }: { axis: Axis; index: number }) {
  if (!props.editable || !isMain(e)) return
  // 從現在實際的大小開始拖。🔧 原本從設定的開始算：內容把欄撐到 160px 的，要先拖過 80px 才會動
  const tall = () => (e.target as Element).closest('th')?.offsetHeight || (activeSheet.value.rowHeights[index] ?? ROW_HEIGHT)
  const [from, size] = axis === 'col' ? [e.clientX, widthOf(index)] : [e.clientY, tall()]
  // 手指抖一下不算
  resizing = { id: e.pointerId, axis, index, from, size, slack: pressed.touch ? 4 : 1, moved: false }
  document.addEventListener('pointermove', onResizeMove)
  document.addEventListener('pointerup', onResizeEnd)
  document.addEventListener('pointercancel', onResizeEnd)
}

function onResizeMove(e: PointerEvent) {
  if (!resizing || resizing.id !== e.pointerId) return
  const { axis, index, from, size, slack } = resizing
  const by = (axis === 'col' ? e.clientX : e.clientY) - from
  if (Math.abs(by) < slack && !resizing.moved) return
  if (!resizing.moved) begin(activeSheet.value)
  resizing.moved = true
  setSize(axis, index, size + by)
}

/** 滑鼠是拖標題的邊；鍵盤按 Alt + Shift + 方向鍵，改作用中那一欄的寬、那一列的高，Alt + Shift + 0 恢復成照內容 */
function resizeByKey(e: KeyboardEvent): boolean {
  if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey) return false
  // 按著 Shift 時打出來的是「)」：看是哪一顆鍵
  if (e.code === 'Digit0') {
    fitSize(...edgesHere())
    return true
  }
  const arrow = ARROWS[e.key]
  if (!arrow) return false
  if (!props.editable) return true
  const [dr, dc] = arrow
  const { rowHeights } = activeSheet.value
  const [axis, index, from, least] = dc
    ? (['col', activeC.value, widthOf(activeC.value), 48] as const)
    : (['row', activeR.value, rowHeights[activeR.value] ?? ROW_HEIGHT, 20] as const)
  const to = Math.max(least, from + dc * 8 + dr * 4)
  if (to === from) return true
  // 按著不放算一步復原
  if (!e.repeat) begin(activeSheet.value)
  setSize(axis, index, to)
  scrollActiveIntoView()
  return true
}

function onResizeEnd(e: PointerEvent) {
  if (!resizing || resizing.id !== e.pointerId) return
  // 手勢被系統收走：回到原本的大小，也不留復原紀錄
  if (e.type === 'pointercancel' && resizing.moved) book.cancel()
  stopResize()
}

function stopResize() {
  resizing = null
  document.removeEventListener('pointermove', onResizeMove)
  document.removeEventListener('pointerup', onResizeEnd)
  document.removeEventListener('pointercancel', onResizeEnd)
}

function removeSheet(idx: number) {
  const removed = sheets[idx]
  if (sheets.length <= 1 || !removed) return
  settle()
  confirmRenameSheet()
  if (draft.value?.sheet === removed) commitFormulaBar()
  const current = activeSheet.value
  const next = book.remove(removed)
  // 🔧 刪的是別張：繼續看原本這張。原本只看編號，刪掉前面的就跳到下一張
  if (current === removed) {
    views.set(toRaw(removed), currentView())
    showSheet(sheets.indexOf(next))
  } else activeSheetIndex.value = sheets.indexOf(current)
  emit('sheet-remove', { name: removed.name })
}

/** 使用者刪的：說一聲，按錯了可以馬上拿回來 */
function dropSheet(idx: number) {
  const { name } = sheets[idx]
  removeSheet(idx)
  tell(i18n.value.excelEditor.sheetRemoved(name), i18n.value.excelEditor.restore, undo)
}

/**
 * 目前工作表的值（公式為計算結果），依列位置對應：rows[i] 就是第 i+1 列。
 *
 * ⚠️ 原本跳過空白列，載入時卻依陣列位置放回 —— 第 3 列的資料往返後跑到第 2 列。
 *    現在中間（含開頭）的空白列輸出成 {}，只省略最後一列有內容之後的空白列。
 *    公式、格式、合併儲存格、其他工作表不在 modelValue 裡；要完整保存請用匯出。
 */
function toModelValue(): Record<string, unknown>[] {
  return book.rowsOf(activeSheet.value)
}

// ===== 匯出 .xlsx =====
// 工作表 → WorkBook 的轉換在 xlsxExport.ts（純函式，可以對真正的 .xlsx 位元組做往返測試）

async function performExport(): Promise<void> {
  try {
    emit('export-start')
    // xlsx-js-style 約 640 KB：按下匯出才載入（原本開啟編輯器就整包下載）
    const XLSX = await import('xlsx-js-style')
    const wb = buildWorkbook(sheets.map((sheet) => toRaw(sheet)), props.enableFormula, meter.value ?? undefined)
    const timestamp = new Date().toISOString().slice(0, 19).replace(/[:-]/g, '')
    const filename = `${props.defaultFilename}_${timestamp}.xlsx`
    try {
      const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array', cellStyles: true })
      const blob = new Blob([wbout], { type: 'application/octet-stream' })
      downloadBlob(blob, filename)
    } catch {
      XLSX.writeFile(wb, filename)
    }
    emit('export-complete', { filename })
  } catch (error) {
    emit('export-error', error)
  }
}

// ===== 鍵盤快捷鍵 =====
/** 🔧 用掉的鍵不再往外傳：原本在格子裡打 ? 會打開頁面的說明，按 Ctrl+Z 頁面也跟著復原 */
function onKeydown(e: KeyboardEvent) {
  handleKeydown(e)
  if (e.defaultPrevented) e.stopPropagation()
}

/** 復原、重做的鍵 */
const isTravel = (e: KeyboardEvent): boolean => ['mod+z', 'mod+shift+z', 'mod+y'].some((keys) => matchHotkey(e, keys))

/** 改內容的鍵。Ctrl+A 是全選，Ctrl+C 是複製 */
function isChange(e: KeyboardEvent, ctrl: boolean): boolean {
  return ctrl ? /^[^ac]$/i.test(e.key) : /^([^ ]|Delete|Backspace|F2)$/.test(e.key)
}

function handleKeydown(e: KeyboardEvent) {
  // 焦點在工具列、公式列、頁籤上也可以找
  if (onFindKey(e)) return
  // 編輯模式交由輸入框處理
  if (editing.value) return
  // 若焦點在輸入框（公式列等），交由輸入框處理，避免誤觸發開始編輯
  if (isTextInputTarget(e)) return
  pasteOnly = (pasteOnly && !!tip.value) || isValuesKey(e)
  const target = e.target as HTMLElement | null
  // 輸入法在用的：字打進看不見的輸入框，從那裡開始編輯（onTyping）
  if (isImeKey(e)) return
  // 複製、剪下的不要了。焦點在工具列上也可以：剛按的就是那裡的「剪下」
  if (e.key === 'Escape' && marked.value) {
    e.preventDefault()
    hush()
    dropMark()
    return
  }
  // 焦點在按鈕 / 下拉選單（工作表頁籤、工具列）：Enter / 空白鍵 / F2 是按鈕自己的操作，
  // 不能被當成「移動作用格」或「開始編輯」攔掉。🔧 復原、重做可以：改了工作表的名稱、換了位置，焦點就在頁籤上
  if (target && (target.tagName === 'BUTTON' || target.tagName === 'SELECT') && !isTravel(e)) return
  onKey()
  if (e.key === 'Escape' && finding.value) {
    e.preventDefault()
    closeFind()
    return
  }
  if (leaving(e)) return
  if (resizeByKey(e)) {
    e.preventDefault()
    return
  }
  // Alt + ← 是上一頁
  if (onSumKey(e) || e.altKey) return
  const ctrl = e.ctrlKey || e.metaKey
  // Shift+空白鍵選取整列、Ctrl+空白鍵選取整欄（要在「打字開始編輯」之前判斷）
  if (e.key === ' ' && (e.shiftKey || ctrl) && !(e.shiftKey && ctrl)) {
    e.preventDefault()
    if (e.shiftKey) selectRow(activeR.value)
    else selectColumn(activeC.value)
    tellSelection()
    return
  }
  // 🔧 唯讀時沒有作用，留給瀏覽器和頁面：原本按 Ctrl+R 不會重新整理
  if (!props.editable && isChange(e, ctrl)) return
  // 一般字元 / 數字：直接開始編輯 active 儲存格
  if (e.key.length === 1 && !ctrl) {
    e.preventDefault()
    startEditing(activeR.value, activeC.value, e.key)
    return
  }
  if (navigate(e)) {
    e.preventDefault()
    return
  }
  if (ctrl) {
    const k = e.key.toLowerCase()
    if (k === 'z') {
      e.preventDefault()
      if (e.shiftKey) redo()
      else undo()
    } else if (k === 'y') {
      e.preventDefault()
      redo()
    } else if (k === 'c' || k === 'x' || k === 'v') {
      // 不要 preventDefault：讓瀏覽器觸發原生 copy / cut / paste 事件，
      // 由 onCopy / onCut / pasteFromSystem 處理（才讀寫得到系統剪貼簿）
      return
    } else if (k === 'a') {
      e.preventDefault()
      selectAll()
      tellSelection()
    } else if (k === 'd') {
      e.preventDefault()
      fillFromEdge('row')
    } else if (k === 'r') {
      e.preventDefault()
      fillFromEdge('col')
    } else if (k === 'b') {
      e.preventDefault()
      toggleStyle('bold')
    } else if (k === 'i') {
      e.preventDefault()
      toggleStyle('italic')
    } else if (k === 'u') {
      e.preventDefault()
      toggleStyle('underline')
    }
    return
  }
  switch (e.key) {
    case 'Tab':
      e.preventDefault()
      moveTab(e.shiftKey ? -1 : 1)
      break
    case 'Enter':
      e.preventDefault()
      moveEnter(e.shiftKey ? -1 : 1)
      break
    case 'Delete':
      e.preventDefault()
      clearSelection()
      break
    case 'Backspace':
      // Excel：Backspace 只清掉作用中那一格並進入輸入模式（Delete 才是清除整個選取範圍）
      e.preventDefault()
      startEditing(activeR.value, activeC.value, '')
      break
    case 'F2':
      e.preventDefault()
      startEditing(activeR.value, activeC.value)
      break
  }
}

/**
 * 清除選取範圍：只清內容、保留格式（Delete 鍵；Excel 的「清除內容」）。
 *
 * ⚠️ 原本 Delete 鍵連格式一起刪掉，與 Excel 不同：在 Excel 裡設好粗體與底色的
 *    表頭，按 Delete 清掉文字後重新輸入，格式應該還在。
 */
function clearSelection() {
  if (!props.editable) return
  begin(activeSheet.value)
  eachSelected((r, c, cell) => put(activeSheet.value, r, c, withRaw(cell, '')))
  emitModelValue()
}

function clearFormats() {
  if (!props.editable) return
  begin(activeSheet.value)
  eachSelected((r, c, cell) => put(activeSheet.value, r, c, withoutStyle(cell)))
  emitModelValue()
}

// ===== 右鍵選單 =====
const gridMenuRef = ref<InstanceType<typeof ChptContextMenu> | null>(null)
/** 選單的名稱：打開時選到哪裡。跟著選取範圍變的話，每移動一格都要重畫一次 */
const menuLabel = ref('')

function gridState(): GridState {
  const { freezeRows, freezeCols } = activeSheet.value
  return {
    range: getSelectionRange(),
    active: { r: activeR.value, c: activeC.value },
    rows: rowTotal.value,
    cols: colTotal.value,
    frozen: { rows: freezeRows, cols: freezeCols },
    merged: !!mergeContaining(activeR.value, activeC.value),
    sized: edgesHere().some(isSized),
    clip: clipHere(),
    headFix: headFixNow()?.label,
    editable: props.editable,
  }
}

/** 框起來的是整列（整欄）：可以插到選到的那一列上面（那一欄左邊） */
function clipHere() {
  const { sheet, range, cut } = marked.value ?? {}
  if (!range || (range.re === Infinity) === (range.ce === Infinity)) return undefined
  const { rs, re, cs, ce } = getSelectionRange()
  const byRow = range.ce === Infinity
  const [first, last] = byRow ? [range.rs, range.re] : [range.cs, range.ce]
  // 合併的格子不會被切成兩半：插在它的上面
  const area = expandToMerges(byRow ? { rs, re, cs: 1, ce: colTotal.value } : { rs: 1, re: rowTotal.value, cs, ce })
  const at = byRow ? area.rs : area.cs
  // 插在自己中間不行；剪下的插在自己旁邊，等於沒有動
  const off = sheet === activeSheet.value && (cut ? first <= at && at <= last + 1 : first < at && at <= last)
  return { axis: byRow ? ('row' as const) : ('col' as const), count: last - first + 1, cut: !!cut, at, off }
}

/** 插入複製、剪下的那幾列（欄），插好的選起來 */
function insertClip() {
  const [clip, shown, here] = [clipboard.value, marked.value, clipHere()]
  if (!props.editable || !clip || !shown || !here) return
  const { axis, count } = here
  const { to, block } = blocks.insert(clip.block, shown.cut ? shown.range : null, activeSheet.value, here.at)
  // 複製的還框著，可以接著插入
  if (!shown.cut) clipboard.value = { ...clip, block, step: book.last.value }
  selectWhole(axis, to)
  extendWhole(axis, to + count - 1)
  scrollActiveIntoView()
  announce(i18n.value.excelEditor.clip[shown.cut ? 'moved' : 'pasted'](rangeRef(getSelectionRange())))
  emitModelValue()
}

/** 按在空白的地方、公式還等著放位址的時候不打開 */
function openGridMenu(context: ContextMenuContext): ContextMenuItem[] | false {
  const target = under(context.target) as Element | null
  // 手指正在拖把手的也不打開
  if (!target?.closest('th, td') || point.ready() || resizing?.moved || fillTarget.value) return false
  stopResize()
  stopFill()
  hush()
  if (!isPicked(target)) pickAt(target)
  const state = gridState()
  menuLabel.value = rangeRef(state.range)
  return gridMenu(i18n.value.excelEditor.menu, state)
}

const GRID_ACTIONS: Record<GridAction, () => void> = {
  cut: () => copySelection(true),
  copy: () => copySelection(),
  paste: () => pasteSelection(),
  pasteValues: () => pasteSelection(true),
  insertClip,
  insertRows: insertRow,
  insertRowsBelow: () => applyChange('row', 'after'),
  insertColumns: insertColumn,
  insertColumnsRight: () => applyChange('col', 'after'),
  deleteRows: deleteRow,
  deleteColumns: deleteColumn,
  clear: clearSelection,
  clearFormats,
  sortAsc: () => sortRange('asc'),
  sortDesc: () => sortRange('desc'),
  sortHead: () => headFixNow()?.run(),
  merge: toggleMerge,
  unmerge: toggleMerge,
  fit: () => fitSize(...edgesHere()),
  freeze: () => {
    const { rows, cols } = freezeTo(gridState())
    freeze(rows, cols)
  },
  unfreeze: unfreezePanes,
}
const runGridMenu = ({ key }: ContextMenuItem) => GRID_ACTIONS[key as GridAction]()

/** 選單鍵、Shift + F10：開在作用中那一格旁邊；捲到外面的，開在表格的邊上 */
function onMenuKey(e: KeyboardEvent) {
  if (!props.contextMenu || !(e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey))) return
  const cell = gridRef.value!.querySelector(`[data-rc="${activeR.value},${activeC.value}"]`)
  if (!cell) return
  e.preventDefault()
  e.stopPropagation()
  const { left, bottom } = cell.getBoundingClientRect()
  const grid = gridRef.value!.getBoundingClientRect()
  gridMenuRef.value!.openAt(within(left + 8, grid.left, grid.right), within(bottom, grid.top, grid.bottom), cell)
}

/** 在頁籤上按右鍵：跟 Excel 一樣，先換到那一張 */
function openSheetMenu({ target }: ContextMenuContext): ContextMenuItem[] | false {
  const idx = target?.closest<HTMLElement>('[data-sheet]')?.dataset.sheet
  if (!idx || point.ready()) return false
  switchSheet(Number(idx))
  return sheetMenu(i18n.value.excelEditor.menu, Number(idx), sheets.length)
}

const SHEET_ACTIONS: Record<SheetAction, () => void> = {
  rename: () => startRenameSheet(activeSheetIndex.value),
  duplicate: copySheet,
  left: () => moveSheet(-1),
  right: () => moveSheet(1),
  remove: () => dropSheet(activeSheetIndex.value),
}
const runSheetMenu = ({ key }: ContextMenuItem) => SHEET_ACTIONS[key as SheetAction]()

// ===== v-model 同步 =====
//
// ⚠️ 原本只在「目前工作表是空的」時才載入 modelValue：父層換了新資料（重新查詢）或傳入 [] 清空，
//    只要編輯器裡有東西就被忽略。但也不能改成「一變就重載」——
//    v-model 每次編輯都會把值送出去、父層再原樣傳回來；那時重載會把公式換成計算結果、
//    清掉復原紀錄、打斷正在進行的操作。
//    所以：父層傳回的就是剛送出的那一份（同一個陣列，或內容相同的複本）→ 不動；其他才算外部換資料。

/** 最後一次送給父層的值；父層原樣傳回時用來辨認 */
let lastEmitted: Record<string, unknown>[] | null = null

function emitModelValue(): void {
  lastEmitted = toModelValue()
  emit('update:modelValue', lastEmitted)
}

/** 兩份列資料內容是否相同（數字與文字以字串比較，空值不算） */
function sameRows(a: Record<string, unknown>[], b: Record<string, unknown>[]): boolean {
  if (a.length !== b.length) return false
  const filled = (row: Record<string, unknown>) =>
    Object.entries(row).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  return a.every((row, i) => {
    const x = filled(row)
    const y = filled(b[i])
    return x.length === y.length && x.every(([k, v]) => k in b[i] && String(v) === String(b[i][k]))
  })
}

watch(
  () => props.modelValue,
  (val) => {
    // 父層用 ref 存的話，傳回來的是包過的同一份
    const rows = toRaw(val ?? [])
    if (rows === lastEmitted || sameRows(rows, toModelValue())) return
    // 外部換了資料：結束編輯（別把打到一半的內容寫進新資料）、換內容、清掉復原紀錄，剛才說的也不算了
    stopEditing()
    dropDraft()
    hush()
    unmark()
    headFix = null
    const strange = book.load(activeSheet.value, rows, props.colCount)
    if (import.meta.env.DEV && strange.length) {
      console.warn(`[ChptExcelEditor] modelValue 的鍵是欄名（A、B、AA）；這些不是，沒有放進表格：${strange.join('、')}`)
    }
  },
  { immediate: true }
)

// ===== 畫每一列 =====
provide(EXCEL_GRID, {
  sheet: activeSheet,
  cols: colTotal,
  editable: () => props.editable,
  formulas: () => props.enableFormula,
  textOf,
  alignOf: book.alignOf,
  mergeContaining,
  frozenLeft,
  frozenTop,
  typed: editValue,
  nameOf: (r, c, text) => i18n.value.excelEditor.cell(cellRef(r, c), String(text)),
  hint: computed(() => (passing.value ? leaveId : undefined)),
  vCellInput,
  onTyping,
  onComposed,
  onEditorBlur,
  onEditorKeydown,
})

/** 這張表裡框起來的那一塊 */
const frame = computed(() => {
  if (!marked.value || marked.value.sheet !== activeSheet.value) return null
  const { rs, re, cs, ce } = marked.value.range
  return { rs, re: clampR(re), cs, ce: clampC(ce) }
})

/** 這一列裡作用中的、選到的、填充控點、正在編輯的、放輸入框的是第幾欄；沒有的是 0 */
function marksOf(r: number) {
  const { startR, endR, startC, endC } = selection
  const picked = r >= startR && r <= endR
  const { value: handle } = fillHandleCell
  const edited = editing.value?.r === r ? editing.value.c : 0
  return {
    active: r === activeR.value ? activeC.value : 0,
    from: picked ? startC : 0,
    to: picked ? endC : 0,
    // 編輯的時候收起來（Excel 也是）：編輯框比格子長時，會浮在字的中間
    handle: props.editable && !editing.value && r === handle.r ? handle.c : 0,
    editing: edited,
    field: edited || (ready.value && !editing.value && r === activeR.value ? activeC.value : 0),
    hits: find.hits.value.get(r),
    refs: used.value.flatMap(({ range, nth }) => spanOn(r, range)?.concat(`,${nth}`) ?? []).join(';') || undefined,
    mark: frame.value ? spanOn(r, frame.value) : undefined,
  }
}

/** 這一列在那一塊裡的哪裡，見 ExcelRow 的 refs */
function spanOn(r: number, { rs, re, cs, ce }: CellRange): string | undefined {
  if (r < rs || r > re) return undefined
  /** 跨列合併的，這一格最多往下到第幾列 */
  const last = (rowGroups.value.get(r - 1)?.[1] ?? r - 1) + 1
  return [cs, ce, r === rs ? 1 : 0, Math.min(re, last + 1)].join()
}

const bodyRef = ref<HTMLTableSectionElement | null>(null)
const rowNumbers = computed(() => Array.from({ length: rowTotal.value }, (_, i) => i + 1))

/** 跨列合併的，那幾列要一起畫；第幾列（從 0 起算）→ 那一組的頭尾。有重疊的併成一組 */
const rowGroups = computed(() => {
  const spans: [number, number][] = []
  const tall = Object.values(activeSheet.value.merges).filter((m) => m.rows > 1)
  for (const { r, rows } of tall.sort((a, b) => a.r - b.r)) {
    const last = spans[spans.length - 1]
    if (last && r - 1 <= last[1]) last[1] = Math.max(last[1], r + rows - 2)
    else spans.push([r - 1, r + rows - 2])
  }
  return new Map(spans.flatMap((span) => Array.from({ length: span[1] - span[0] + 1 }, (_, i) => [span[0] + i, span] as const)))
})

// 欄寬會跟著內容撐開。只畫一部分時，沒畫出來的那幾列也要算進去，不然一捲動每一欄就忽寬忽窄
const meter = useTextMeter(() => bodyRef.value)
/** 跨欄合併的標題比那幾欄寬：一直畫著 */
const wideTitles = computed(() => (meter.value ? book.wideTitles(activeSheet.value, meter.value) : []))

// ✅ 上千列時只畫看得到的附近那幾十列：打開、選取、打字都不用等
const shown = useRowWindow({
  rows: () => rowNumbers.value,
  keyOf: (r) => r,
  box: () => bodyRef.value,
  estimate: (r) => activeSheet.value.rowHeights[r] ?? ROW_HEIGHT,
  // 要捲過去的那一格先畫出來才捲得到；凍結的列一直看得到
  keep: () => {
    const refs = used.value.flatMap(({ range }) => [clampR(range.rs), clampR(range.re)])
    return [activeR.value, selection.startR, selection.endR, ...refs, ...rowNumbers.value.slice(0, activeSheet.value.freezeRows), ...wideTitles.value].map((r) => r - 1)
  },
  together: (index) => rowGroups.value.get(index) ?? [index, index],
})

/** 每一欄最寬的幾格，放在欄標題裡（看不見） */
const widest = computed(() => (shown.long && meter.value ? book.widest(activeSheet.value, meter.value) : new Map<number, WideText[]>()))
/** 一樣多位數裡最寬的列號，放在左上角 */
const widestNumber = computed(() => {
  const width = (digit: string) => meter.value?.(digit, true) ?? 0
  return [...'0123456789'].reduce((most, digit) => (width(digit) > width(most) ? digit : most)).repeat(String(rowTotal.value).length)
})

onMounted(() => {
  syncToolStop()
  // 一打開就能打字；頁面上已經有別的東西拿著焦點時不搶（用方向鍵切換頁籤、開著對話框）
  if (!document.activeElement || document.activeElement === document.body) focusGrid()
  // 在這裡複製的，之後 onCopy、copySelection 會再記起來
  window.addEventListener('blur', outdated)
  document.addEventListener('copy', outdated, true)
  document.addEventListener('cut', outdated, true)
})
onUpdated(() => syncToolStop())

onBeforeUnmount(() => {
  onDocumentMouseUp()
  endPick()
  stopFill()
  stopResize()
  window.removeEventListener('blur', outdated)
  document.removeEventListener('copy', outdated, true)
  document.removeEventListener('cut', outdated, true)
})

// 公開 API
defineExpose({
  exportExcel: performExport,
  getData: toModelValue,
  getCell: (r: number, c: number) => getCellValue(r, c),
  undo,
  redo,
  addSheet,
  removeSheet,
  switchSheet,
  clear: clearSelection,
  /** 打開尋找；給了文字就直接找 */
  find(text?: string) {
    openFind()
    if (text !== undefined) find.text.value = text
  },
  /** 跳到 'B200'、'A1:C20'、'Sheet2!B3'，選起來；沒有這一格的傳回 false */
  goTo,
})
</script>

<style scoped>
/* ===== 工具列按鈕 ===== */
.tb-btn {
  @apply inline-flex items-center justify-center min-w-8 h-7 px-1 whitespace-nowrap text-sm font-medium text-content-primary bg-surface-primary border border-stroke-light rounded transition-colors duration-150;
  @apply hover:bg-surface-tertiary hover:border-stroke-default disabled:opacity-40 aria-disabled:opacity-40 disabled:cursor-not-allowed aria-disabled:cursor-not-allowed;
}
.tb-btn.active {
  @apply bg-success-subtle-hover text-success-on-subtle border-success-subtle-border;
}
.tb-sep {
  @apply w-px h-5 bg-surface-muted mx-1;
}

.excel-grid {
  max-height: 480px;
}
/* 焦點在裡面看不見的輸入框時，焦點框一樣畫在表格上 */
.excel-grid.has-ring ~ .focus-cover {
  display: block;
}

.excel-leave {
  @apply absolute bottom-2 right-3 z-40 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-x-2 gap-y-1 rounded border border-stroke-default bg-surface-primary px-2 py-1 text-xs text-content-primary shadow-md pointer-events-none;
}
.excel-offer {
  @apply pointer-events-auto min-h-6 rounded border border-stroke-light px-1.5 font-medium text-content-primary transition-colors duration-150 hover:border-stroke-default hover:bg-surface-tertiary;
}

/* ===== 表格 =====
 * table 使用 border-collapse: separate 而非 collapse。
 * 原因：collapse 模式下相鄰儲存格會「共用同一條邊框線」，
 * 當其中一格是 position: sticky（會被瀏覽器提升為獨立合成層）
 * 而相鄰格是一般文件流時，Chromium/Edge 對這條共用邊框線的
 * 算繪會出現鋸齒/虛線的已知 bug（凍結窗格交界處線條斷續消失）。
 * 改用 separate 後，每條格線都只由「單一元素」擁有
 * （右邊框/下邊框），不再有共用邊框，從根本避免此算繪缺陷。
 */
.grid-table {
  border-collapse: separate;
  border-spacing: 0;
}
.grid-corner {
  @apply sticky z-30 top-0 left-0 w-10 min-w-[40px] h-6 min-h-[24px] bg-surface-tertiary border border-stroke-default;
}
.grid-col-header {
  @apply sticky top-0 text-center text-xs font-semibold text-content-secondary bg-surface-tertiary border-t border-r border-b border-stroke-default h-6 min-h-[24px] px-1 whitespace-nowrap;
  z-index: 22;
  position: sticky;
  user-select: none;
}
/* 選到的欄 */
.head-on {
  @apply bg-surface-muted text-content-primary;
}
/* 凍結到這裡：捲動時看得出哪些不會動 */
.freeze-right {
  border-right-color: rgb(var(--t-content-tertiary));
}
/* 撐開欄寬用的，看不見；左右的留白跟格子裡的字一樣寬 */
.col-sizer {
  @apply block h-0 overflow-hidden invisible px-1.5 text-sm font-normal whitespace-nowrap;
  margin-inline: -4px;
}
.row-sizer {
  @apply block h-0 overflow-hidden invisible px-1 text-xs font-semibold;
}

.col-resize-handle {
  position: absolute;
  top: 0;
  right: -2px;
  width: 6px;
  height: 100%;
  cursor: col-resize;
}
/* 用手指：整欄選起來才調得了大小，其他的滑過去是捲動 */
.head-whole .col-resize-handle {
  touch-action: none;
}

/* 看得到要拖哪裡；把手大一點才按得到，右邊會被下一欄的標題蓋住，所以往左加大 */
@media (pointer: coarse) {
  .head-whole .col-resize-handle {
    background: linear-gradient(rgb(var(--t-content-tertiary)) 0 0) left / 3px 14px no-repeat;
  }
  .head-whole .col-resize-handle::before {
    content: '';
    position: absolute;
    inset: 0 0 0 -20px;
  }
}

/* ===== 工作表頁籤 ===== */
.sheet-add {
  @apply flex items-center justify-center w-6 h-6 text-lg font-bold text-content-tertiary hover:text-success hover:bg-success-subtle rounded transition-colors;
}
.sheet-tab {
  /* 點兩下是改名，不要放大頁面 */
  touch-action: manipulation;
  @apply flex items-center gap-1 px-1 py-0.5 text-sm text-content-secondary border border-stroke-default rounded-md cursor-pointer transition-colors;
}
.sheet-tab.active {
  @apply bg-success-solid text-white border-success-solid;
}
.sheet-close {
  @apply flex items-center justify-center w-4 h-4 text-xs rounded hover:bg-surface-primary/20;
}
@media (pointer: coarse) {
  .sheet-close {
    @apply w-6 h-6;
  }
}

.sheet-rename-input {
  @apply w-24 px-1.5 py-0.5 text-content-primary bg-surface-primary border border-success-subtle-border rounded outline-none;
}
</style>