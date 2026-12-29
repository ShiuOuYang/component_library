<template>
  <tr>
    <th class="grid-row-header" :class="{ 'sticky-row': isFrozen }" :style="headStyle" @mousedown.prevent="grid.selectRow(r)">
      {{ r }}
      <span class="row-resize-handle" @pointerdown.stop.prevent="grid.startResizeRow(r, $event)" @mousedown.stop.prevent></span>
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
      :class="[c === active ? 'cell-active' : c >= from && c <= to ? 'cell-selected' : '', fixed]"
      :style="style"
      :data-rc="`${r},${c}`"
      :colspan="colspan"
      :rowspan="rowspan"
    >
      <!-- ✅ 其他幾千格只有字，空白的什麼都不放：每一格都留著編輯框、控點的位置的話，要畫的多一倍 -->
      <template v-if="c === editing || c === handle">
        <input
          v-if="c === editing"
          v-bind="AS_TYPED"
          v-live
          v-model="typed"
          enterkeyhint="enter"
          class="cell-editor text-sm"
          @blur="grid.onEditorBlur"
          @keydown.stop="grid.onEditorKeydown"
        />
        <!-- 編輯時留著（只是看不見）撐住格子，列高、欄寬才不會變 -->
        <span class="cell-display" :class="{ invisible: c === editing }" :style="look">{{ text }}</span>
        <!-- 拖曳填充把手 -->
        <span v-if="c === handle" class="fill-handle" @pointerdown.stop.prevent="grid.onFillStart" @mousedown.stop.prevent></span>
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
}>()

const grid = inject(EXCEL_GRID)!
const { typed } = grid

const isFrozen = computed(() => props.r <= grid.sheet.value.freezeRows)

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
  const { rowHeights, freezeCols } = sheet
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
}
.cell-editor {
  @apply absolute inset-0 w-full h-full px-1.5 text-content-primary border-2 border-success bg-surface-primary outline-none;
}
.cell-selected {
  @apply bg-success-subtle-hover/40;
}
.cell-active {
  @apply outline outline-2 outline-offset-[-2px] outline-success bg-surface-primary;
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

.row-resize-handle {
  position: absolute;
  left: 0;
  bottom: -2px;
  width: 100%;
  height: 6px;
  cursor: row-resize;
  touch-action: none;
}

/* 用手指：把手大一點才按得到。下面會被下一格的標題蓋住，所以往上加大 */
@media (pointer: coarse) {
  .fill-handle {
    width: 10px;
    height: 10px;
  }
  .fill-handle::before,
  .row-resize-handle::before {
    content: '';
    position: absolute;
    inset: -8px;
  }
  .row-resize-handle::before {
    inset: -8px 0 0;
  }
}
</style>
