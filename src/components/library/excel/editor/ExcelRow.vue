<template>
  <tr>
    <th class="grid-row-header" :class="{ 'head-on': from, 'head-whole': from === 1 && to === grid.cols.value, 'sticky-row': isFrozen, 'freeze-bottom': r === grid.sheet.value.freezeRows }" :style="headStyle" :data-head="`row,${r}`">
      {{ r }}
      <span v-if="grid.editable()" class="row-resize-handle"></span>
    </th>
    <!--
      合併範圍：主格用 colspan / rowspan 撐開，被蓋住的格子不算繪。
      ⚠️ 原本主格沒有 colspan，只把被蓋住的格子設成 display:none ——
         那一列少了幾個 <td>，右邊的格子整排往左位移（合併 A1:C1 後 D1 跑到 B 欄底下）。
    -->
    <td
      v-for="{ c, colspan, rowspan, text, look, style, fixed } in cells"
      :key="c"
      class="grid-cell"
      :class="[c === editing ? 'cell-editing' : c === active ? 'cell-active' : c >= from && c <= to ? 'cell-selected' : '', found.has(c) && 'cell-found', frames.has(c) && 'cell-ref', dashes.has(c) && 'cell-mark', fixed]"
      :style="frames.has(c) || dashes.has(c) ? { ...style, '--frame': frames.get(c), '--mark': dashes.get(c) } : style"
      :data-rc="`${r},${c}`"
      :colspan="colspan"
      :rowspan="rowspan"
    >
      <!-- ✅ 其他幾千格只有字，空白的什麼都不放：每一格都留著編輯框、控點的位置的話，要畫的多一倍 -->
      <template v-if="c === field || c === handle">
        <!-- 還沒開始打的也在，只是看不見：見 ready.ts -->
        <input
          v-if="c === field"
          v-cell-input
          v-bind="AS_TYPED"
          v-live
          v-model="typed"
          enterkeyhint="enter"
          :readonly="!grid.editable()"
          class="cell-input text-sm"
          :class="c === editing ? 'cell-editor' : 'cell-ready'"
          :data-standby="c === editing ? undefined : ''"
          :aria-label="grid.nameOf(r, c, text)"
          :aria-describedby="hint"
          @compositionstart="grid.onTyping"
          @compositionend="grid.onComposed"
          @input="grid.onTyping"
          @blur="grid.onEditorBlur"
          @keydown="grid.onEditorKeydown"
          @contextmenu="onMenu"
        />
        <!-- 編輯時留著（只是看不見）撐住格子，列高、欄寬才不會變 -->
        <span class="cell-display" :class="{ invisible: c === editing }" :style="look">{{ text }}</span>
        <!-- 拖曳填充把手 -->
        <span v-if="c === handle" class="fill-handle"></span>
      </template>
      <span v-else-if="text !== ''" class="cell-display" :style="look">{{ text }}</span>
    </td>
  </tr>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import { cellRef } from '../formula/cellRef'
import { generalAlign } from '../values'
import { AS_TYPED, vLive } from '../../shared/typing'
import { EXCEL_GRID, ROW_HEIGHT } from './grid'

/**
 * ChptExcelEditor 的一列。
 *
 * ✅ 一列一個元件：換一格只重畫前後兩列，打字只重畫那一列，其他列不用再比一次
 */

const props = defineProps<{
  r: number
  // 以下是第幾欄；不在這一列的是 0
  /** 作用中的 */
  active: number
  /** 選取範圍的頭尾 */
  from: number
  to: number
  /** 填充控點 */
  handle: number
  /** 正在編輯的 */
  editing: number
  /** 放輸入框的：正在編輯的，或焦點在這裡、隨時可以打字的 */
  field: number
  /** 找到的，一欄一個逗號：「3,7,」 */
  hits?: string
  /** 打到一半的公式用到的，一塊一段：「從第幾欄,到第幾欄,是不是第一列,到第幾列,第幾個;」。離最後一列還遠的只寫下一列，拖的時候中間的列才不用重畫 */
  refs?: string
  /** 複製、剪下的：「從第幾欄,到第幾欄,是不是第一列,到第幾列」 */
  mark?: string
}>()

const grid = inject(EXCEL_GRID)!
const { typed, hint, vCellInput } = grid

/** 打字的地方按右鍵是瀏覽器自己的選單；還沒開始打的，是格子的 */
function onMenu(e: Event) {
  if (props.editing) e.stopPropagation()
}

const isFrozen = computed(() => props.r <= grid.sheet.value.freezeRows)
const found = computed(() => new Set(props.hits?.split(',').map(Number)))

const headStyle = computed(() => {
  const style: Record<string, string> = { height: `${grid.sheet.value.rowHeights[props.r] ?? ROW_HEIGHT}px` }
  return isFrozen.value ? { ...style, top: `${grid.frozenTop(props.r)}px`, zIndex: '24' } : style
})

interface Cell {
  c: number
  colspan?: number
  rowspan?: number
  text: string | number
  /** 字的樣子 */
  look?: Record<string, string>
  /** 格子的樣子 */
  style: Record<string, string>
  /** 凍結的 */
  fixed: string[]
}

const cells = computed<Cell[]>(() => {
  const { r } = props
  const sheet = grid.sheet.value
  const { rowHeights, colWidths, freezeRows, freezeCols } = sheet
  const out: Cell[] = []
  for (let c = 1; c <= grid.cols.value; c++) {
    const merge = grid.mergeContaining(r, c)
    if (merge && (merge.r !== r || merge.c !== c)) continue

    /** 合併主格是它涵蓋的所有列高的總和；寬度照欄標題 */
    let height = 0
    for (let i = r; i < r + (merge?.rows ?? 1); i++) height += rowHeights[i] ?? ROW_HEIGHT
    const own = sheet.cells[cellRef(r, c)]?.style ?? {}
    const text = grid.textOf(sheet, r, c)
    const look: Record<string, string> = {}
    // 有指定對齊就照指定；沒有就用 Excel「通用」格式的規則（數字靠右）
    if (text !== '') look.textAlign = own.align ?? generalAlign(grid.valueOf(sheet, r, c))
    const style: Record<string, string> = {}
    // 一行字剛好是沒調過的列高，不用另外寫
    if (height !== ROW_HEIGHT) {
      style.height = `${height}px`
      look.maxHeight = `${height - 1}px`
    }
    // 調過的欄就是那麼寬，放不下的切掉；沒調過的由內容撐開
    const spans = Array.from({ length: merge?.cols ?? 1 }, (_, i) => colWidths[c + i])
    if (text !== '' && spans.every(Boolean)) look.maxWidth = `${spans.reduce((sum, w) => sum + w, -1)}px`
    if (own.bold) style.fontWeight = 'bold'
    if (own.italic) style.fontStyle = 'italic'
    if (own.underline) style.textDecoration = 'underline'
    if (own.color) style.color = own.color
    if (own.bg) style.backgroundColor = own.bg

    const fixed: string[] = []
    if (c <= freezeCols) {
      fixed.push('sticky-col')
      style.left = `${grid.frozenLeft(c)}px`
    }
    if (isFrozen.value) {
      fixed.push('sticky-row')
      style.top = `${grid.frozenTop(r)}px`
    }
    if (fixed.length) style.zIndex = fixed.length > 1 ? '26' : '12'
    if (c + (merge?.cols ?? 1) - 1 === freezeCols) fixed.push('freeze-right')
    if (r + (merge?.rows ?? 1) - 1 === freezeRows) fixed.push('freeze-bottom')

    out.push({
      c,
      colspan: merge?.cols,
      rowspan: merge?.rows,
      text,
      look,
      style,
      fixed,
    })
  }
  return out
})

/** 這一格在那一塊的哪幾邊上；不在裡面的是 null */
function edgesOf({ c, colspan = 1, rowspan = 1 }: Cell, [cs, ce, first, last]: number[]) {
  const right = c + colspan - 1
  if (right < cs || c > ce) return null
  return { left: c <= cs, right: right >= ce, top: !!first, bottom: props.r + rowspan - 1 >= last }
}

/** 框住公式用到的格子的顏色，輪流用。避開選取範圍的綠色，和在白底上看不清楚的 */
const FRAMES = [1, 8, 7, 2].map((n) => `var(--t-chart-${n})`)

/** 第幾欄 → 要畫的框。用內陰影，同一格在好幾塊裡也都畫得出來 */
const frames = computed(() => {
  const out = new Map<number, string>()
  const refs = props.refs?.split(';').map((ref) => ref.split(',').map(Number)) ?? []
  if (!refs.length) return out
  for (const cell of cells.value) {
    const lines: string[] = []
    const tints: string[] = []
    for (const ref of refs) {
      const edges = edgesOf(cell, ref)
      if (!edges) continue
      const color = FRAMES[ref[4] % FRAMES.length]
      const line = (x: number, y: number) => lines.push(`inset ${x}px ${y}px rgb(${color})`)
      if (edges.left) line(2, 0)
      if (edges.right) line(-2, 0)
      if (edges.top) line(0, 2)
      if (edges.bottom) line(0, -2)
      tints.push(`inset 0 0 0 99px rgb(${color} / 0.1)`)
    }
    if (tints.length) out.set(cell.c, [...lines, ...tints].join())
  }
  return out
})

/** 第幾欄 → 虛線：上、右、下、左各多長多粗，沒有的是 0 */
const dashes = computed(() => {
  const out = new Map<number, string>()
  const mark = props.mark?.split(',').map(Number)
  if (!mark) return out
  for (const cell of cells.value) {
    const { top, right, bottom, left } = edgesOf(cell, mark) ?? {}
    if (top || right || bottom || left) out.set(cell.c, [top && '100% 2px', right && '2px 100%', bottom && '100% 2px', left && '2px 100%'].map((size) => size || '0 0').join())
  }
  return out
})
</script>

<style scoped>
.grid-row-header {
  @apply sticky z-20 left-0 text-center text-xs font-semibold text-content-secondary bg-surface-tertiary border-l border-r border-b border-stroke-default w-10 min-w-[40px] px-1;
  position: sticky;
  user-select: none;
}
.grid-cell {
  @apply border-r border-b border-stroke-light p-0 m-0 align-middle;
  position: relative;
  /* 點兩下是編輯，不要放大頁面 */
  touch-action: manipulation;
  /* 捲過去時留出欄標題、列標題、凍結窗格的位置，選到的格子才不會被蓋住 */
  scroll-margin: var(--head-top) 0 0 var(--head-left);
}
/* 上下留白加上字高剛好 23px，加格線是 24px；調得更矮時另外限制高度：凍結的列停的位置是照設定的列高算的 */
.cell-display {
  @apply block w-full h-full px-1.5 text-content-primary overflow-hidden whitespace-nowrap;
  padding-block: 2px;
  line-height: 19px;
  /* 欄調得比內容窄：看得出來後面還有，數字才不會看成少幾位的 */
  text-overflow: ellipsis;
}
.cell-input {
  @apply absolute inset-0 w-full h-full px-1.5 text-content-primary border-2 border-success bg-surface-primary outline-none;
}
/* 蓋在旁邊的格子和格線上面，框才是完整的 */
.cell-editor {
  z-index: 11;
  width: calc(100% + 1px);
  height: calc(100% + 1px);
}
/* 打的比格子長就往右長，看得到整條公式；最多到表格右邊（--room），再過去的話一打字整張表就跟著捲。不支援的瀏覽器在格子裡捲 */
@supports (field-sizing: content) {
  .cell-editor {
    field-sizing: content;
    right: auto;
    width: auto;
    min-width: calc(100% + 1px);
    max-width: max(100% + 1px, var(--room, 0px));
  }
}
/* 還沒開始打：看不見、點不到。大小跟打字時一樣，輸入法的選字視窗才會在這一格旁邊 */
.cell-ready {
  @apply opacity-0 pointer-events-none;
}
.cell-selected {
  @apply bg-success-subtle-hover/40;
}
.cell-active {
  @apply outline outline-2 outline-offset-[-2px] outline-success bg-surface-primary;
}

/* 找到的：蓋一層顏色在格子的底色上，自己設了底色的也看得出來 */
.cell-found {
  box-shadow: inset 0 0 0 99px rgb(var(--t-warning) / 0.25);
}
.cell-found.cell-active {
  box-shadow: inset 0 0 0 99px rgb(var(--t-warning) / 0.5);
}

/* 公式用到的：蓋在格子上面，自己的底色、選到的顏色都還在；連格線一起蓋，框才不會斷斷續續 */
.cell-ref::after {
  content: '';
  position: absolute;
  inset: 0 -1px -1px 0;
  box-shadow: var(--frame);
  pointer-events: none;
}

/* 複製、剪下的：虛線框。一段綠一段底色，疊在作用中那一格的綠框上也看得出來 */
.cell-mark::before {
  --across: repeating-linear-gradient(90deg, rgb(var(--t-success)) 0 5px, rgb(var(--t-surface-primary)) 5px 8px);
  --down: repeating-linear-gradient(rgb(var(--t-success)) 0 5px, rgb(var(--t-surface-primary)) 5px 8px);
  content: '';
  position: absolute;
  inset: 0 -1px -1px 0;
  background-image: var(--across), var(--down), var(--across), var(--down);
  background-position: top, right, bottom, left;
  background-size: var(--mark);
  background-repeat: no-repeat;
  pointer-events: none;
}

/* 拖曳填充把手 */
.fill-handle {
  position: absolute;
  right: -1px;
  bottom: -1px;
  width: 6px;
  height: 6px;
  touch-action: none;
  /* Excel 的填充控點是綠色；外圈用背景色隔開，深色模式下才不會是一圈白邊 */
  background: rgb(var(--t-success-solid));
  border: 1px solid rgb(var(--t-surface-primary));
  cursor: crosshair;
  z-index: 20;
}

/* 選到的列 */
.head-on {
  @apply bg-surface-muted text-content-primary;
}
/* 凍結到這裡：捲動時看得出哪些不會動 */
.freeze-right {
  border-right-color: rgb(var(--t-content-tertiary));
}
.freeze-bottom {
  border-bottom-color: rgb(var(--t-content-tertiary));
}

/* ===== 凍結窗格 =====
 * 蓋在捲過去的格子上面，底色不能透明（走主題變數，深色模式下才不會是一塊白的）；
 * 選到的顏色是半透明的，疊在底色上面
 */
.grid-cell.sticky-col,
.grid-cell.sticky-row {
  position: sticky;
  background-color: rgb(var(--t-surface-primary));
}
.cell-selected.sticky-col,
.cell-selected.sticky-row {
  background-image: linear-gradient(rgb(var(--t-success-subtle-hover) / 0.4) 0 0);
}
.sticky-col {
  scroll-margin-left: 0;
}
.sticky-row {
  scroll-margin-top: 0;
}
/* 右邊也是凍結的，畫在後面：蓋得住它，但還在凍結的欄、標題下面 */
.cell-editing.sticky-col,
.cell-editing.sticky-row {
  z-index: 13 !important;
}
.cell-editing.sticky-col.sticky-row {
  z-index: 27 !important;
}

.row-resize-handle {
  position: absolute;
  left: 0;
  bottom: -2px;
  width: 100%;
  height: 6px;
  cursor: row-resize;
}
/* 用手指：整列選起來才調得了大小，其他的滑過去是捲動 */
.head-whole .row-resize-handle {
  touch-action: none;
}

/* 看得到要拖哪裡；把手大一點才按得到，下面會被下一格的標題蓋住，所以往上加大 */
@media (pointer: coarse) {
  .fill-handle {
    width: 10px;
    height: 10px;
  }
  .head-whole .row-resize-handle {
    background: linear-gradient(rgb(var(--t-content-tertiary)) 0 0) top / 14px 3px no-repeat;
  }
  .fill-handle::before,
  .head-whole .row-resize-handle::before {
    content: '';
    position: absolute;
    inset: -8px;
  }
  .head-whole .row-resize-handle::before {
    inset: -8px 0 0;
  }
}
</style>
