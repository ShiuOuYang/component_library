<template>
  <div ref="containerRef" class="punch-card-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="grid.total" data-total>{{ t.total(withUnit(fmt(grid.total))) }}</span>
      <span v-if="peak" data-peak>{{ t.peak(peak.row, colText(peak.col), withUnit(fmt(peak.value))) }}</span>
      <span v-if="props.showSizeBy && grid.total" class="ml-auto inline-flex items-center gap-1.5">
        <span aria-hidden="true">{{ t.sizeBy }}</span>
        <span class="inline-flex overflow-hidden rounded-md border border-stroke-light" role="group" :aria-label="t.sizeBy" data-size-by>
          <button
            v-for="o in sizeOptions"
            :key="o.value"
            type="button"
            class="border-l border-stroke-light px-2 py-0.5 text-content-secondary first:border-l-0 hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle pointer-coarse:py-1.5"
            :aria-pressed="sizeByLocal === o.value"
            :data-size="o.value"
            @click="setSizeBy(o.value)"
          >{{ o.label }}</button>
        </span>
      </span>
    </div>
    <p v-if="sizeNote && grid.total" class="text-xs text-content-secondary" data-size-note>{{ sizeNote }}</p>

    <p v-if="!grid.total" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <div v-else class="relative">
      <svg
        ref="svgRef"
        :width="svgWidth"
        :height="svgHeight"
        class="pc-svg block"
        :class="{ 'pc-selectable': props.rangeSelectable }"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="clearHover"
        @mouseleave="clearHover"
        @pointerdown="onPointerdown"
      >
        <!-- 滑過時的十字帶：整列與整欄 -->
        <g v-if="cur" aria-hidden="true">
          <rect :x="M.l" :y="rowY(cur.r) - cellH / 2" :width="plotW" :height="cellH" :style="{ fill: chartTheme.surfaceMuted }" data-row-band />
          <rect :x="colX(cur.c) - cellW / 2" :y="M.t" :width="cellW" :height="plotH" :style="{ fill: chartTheme.surfaceMuted }" fill-opacity="0.7" data-col-band />
        </g>

        <!-- 列名、欄名 -->
        <g aria-hidden="true">
          <text
            v-for="(rn, ri) in grid.rows"
            :key="`r${ri}`"
            :x="M.l - 8"
            :y="rowY(ri)"
            dy="0.35em"
            text-anchor="end"
            font-size="11"
            :font-weight="cur && cur.r === ri ? 600 : 400"
            :style="{ fill: chartTheme.text }"
            data-row-label
          ><title v-if="rowLabelText(rn) !== rn">{{ rn }}</title>{{ rowLabelText(rn) }}</text>
          <template v-for="(cn, ci) in grid.cols" :key="`c${ci}`">
            <text
              v-if="ci % colEvery === 0 || (cur && cur.c === ci)"
              :x="colX(ci)"
              :y="M.t - 8"
              text-anchor="middle"
              font-size="10"
              :font-weight="cur && cur.c === ci ? 600 : 400"
              :style="{ fill: cur && cur.c === ci ? chartTheme.text : chartTheme.textMuted }"
              data-col-label
            >{{ colText(cn) }}</text>
          </template>
          <!-- 欄的名稱放在左上角（列名欄的上方），不和欄標籤重疊 -->
          <text v-if="props.colLabel" :x="M.l - 8" :y="M.t - 8" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }" data-col-title>{{ props.colLabel }}</text>
        </g>

        <!-- 格子 -->
        <g>
          <g
            v-for="cell in cells"
            :key="cell.key"
            v-memo="[cell, isStrong(cell.r, cell.c), dimCell(cell.r, cell.c), cellW, cellH, dotColor]"
            class="cursor-pointer"
            :data-cell="`${cell.r}-${cell.c}`"
            :data-value="cell.v"
            @mouseenter="show(cell.r, cell.c)"
            @click="onCellClick(cell.r, cell.c)"
          >
            <rect :x="cell.x - cellW / 2" :y="cell.y - cellH / 2" :width="cellW" :height="cellH" fill="transparent" />
            <circle
              v-if="cell.v > 0"
              :cx="cell.x"
              :cy="cell.y"
              :r="cell.size"
              :style="{ fill: dotColor, stroke: isStrong(cell.r, cell.c) ? chartTheme.text : 'none', opacity: dimCell(cell.r, cell.c) ? 0.3 : 1 }"
              :stroke-width="isStrong(cell.r, cell.c) ? 2 : 0"
              fill-opacity="0.85"
              data-dot
            />
            <circle v-else :cx="cell.x" :cy="cell.y" r="1" :style="{ fill: chartTheme.grid }" aria-hidden="true" />
          </g>
        </g>

        <!-- 圈選的一塊 -->
        <rect
          v-if="block"
          :x="colX(block.c0) - cellW / 2 + 0.5"
          :y="rowY(block.r0) - cellH / 2 + 0.5"
          :width="(block.c1 - block.c0 + 1) * cellW - 1"
          :height="(block.r1 - block.r0 + 1) * cellH - 1"
          rx="3"
          class="pointer-events-none"
          :style="{ fill: chartTheme.accent, stroke: chartTheme.accent }"
          fill-opacity="0.08"
          stroke-width="1.5"
          aria-hidden="true"
          data-range-rect
        />

        <!-- 合計：右側每列、下方每欄 -->
        <g v-if="props.showTotals" aria-hidden="true">
          <g v-for="(tot, ri) in grid.rowTotals" :key="`rt${ri}`" data-row-total>
            <rect
              :x="M.l + plotW + 10"
              :y="rowY(ri) - Math.min(cellH, 18) / 2 + 2"
              :width="Math.max(0, (tot / maxRowTotal) * totalsBarW)"
              :height="Math.max(2, Math.min(cellH, 18) - 4)"
              rx="2"
              :style="{ fill: cur && cur.r === ri ? dotColor : chartPalette.deemphasis }"
              :fill-opacity="cur && cur.r === ri ? 0.9 : 0.45"
            />
            <text :x="M.l + plotW + 14 + (tot / maxRowTotal) * totalsBarW" :y="rowY(ri)" dy="0.35em" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ fmt(tot) }}</text>
          </g>
          <g v-for="(tot, ci) in grid.colTotals" :key="`ct${ci}`" data-col-total>
            <rect
              :x="colX(ci) - Math.min(cellW, 18) / 2 + 1"
              :y="M.t + plotH + 8"
              :width="Math.max(2, Math.min(cellW, 18) - 2)"
              :height="Math.max(0, (tot / maxColTotal) * totalsBarH)"
              rx="2"
              :style="{ fill: cur && cur.c === ci ? dotColor : chartPalette.deemphasis }"
              :fill-opacity="cur && cur.c === ci ? 0.9 : 0.45"
            />
          </g>
          <text :x="M.l + plotW + 10" :y="M.t - 8" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ t.rowTotal }}</text>
          <text :x="M.l - 8" :y="M.t + plotH + 8 + totalsBarH / 2" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ t.colTotal }}</text>
        </g>
      </svg>

      <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
        <div
          v-if="tooltipVisible && tooltipData && props.enableTooltip"
          v-tip
          class="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
          role="tooltip"
          :style="tooltipStyle"
          data-tooltip
          data-export-ignore
        >
          <div class="font-medium text-content-primary">{{ tooltipData.row }} · {{ colText(tooltipData.col) }}</div>
          <div class="tabular-nums text-content-primary">{{ withUnit(fmt(tooltipData.value)) }}</div>
          <div class="tabular-nums text-content-secondary">{{ t.ofRow(pct(tooltipData.rowShare)) }}{{ t.separator }}{{ t.ofAll(pct(tooltipData.share)) }}</div>
        </div>
      </slot>
    </div>
    <p v-if="props.rangeSelectable && grid.total" class="flex min-h-5 flex-wrap items-center gap-x-2 text-xs text-content-secondary">
      <template v-if="block">
        <span class="tabular-nums text-content-primary" data-range-info>{{ blockText }}</span>
        <button type="button" class="pc-link touch-target" data-export-ignore data-clear-range @click="setRange(null)">{{ t.clearRange }}</button>
      </template>
      <span v-else data-export-ignore data-range-hint>{{ t.rangeHint }}</span>
    </p>
    <p v-if="selCell" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-selected-text>
      {{ t.selected(selCell.row, colText(selCell.col)) }}
      <button
        type="button"
        class="rounded px-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        data-export-ignore data-clear-selection
        @click="setSelected(null)"
      >{{ t.clear }}</button>
    </p>

    <ChartHiddenTable>
      <table>
        <caption>{{ t.tableCaption(props.title || t.title) }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ props.rowLabel || t.row }}</th>
            <th v-for="(cn, ci) in grid.cols" :key="`h${ci}`" scope="col">{{ colText(cn) }}</th>
            <th scope="col">{{ t.rowTotal }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(rn, ri) in grid.rows" :key="`b${ri}`">
            <th scope="row">{{ rn }}</th>
            <td v-for="(v, ci) in grid.values[ri]" :key="`b${ri}-${ci}`">{{ fmt(v) }}</td>
            <td>{{ fmt(grid.rowTotals[ri]) }}</td>
          </tr>
        </tbody>
      </table>
    </ChartHiddenTable>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import * as d3 from 'd3'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { usePointerDrag } from './composables/usePointerDrag'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameRows } from './composables/useFrameHeight'
import { useItemCursor } from './composables/useItemCursor'
import { useKeepFocus } from './composables/useKeepFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { nameClipper } from '../shared/textClip'
import { estimateTextWidth } from './utils/chartText'
import {
  labelEvery,
  punchBlockSummary,
  punchCardGrid,
  punchPeak,
  punchRadius,
  punchScaleMax,
  punchStep,
  type PunchBlock,
  type PunchBlockSummary,
  type PunchCardDatum,
  type PunchMove,
  type PunchSizeBy,
} from './utils/punchCard'
import { axisRoom } from './utils/axisLabels'
import { numberText } from './utils/numberText'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { maxOf } from './utils/extent'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * PunchCardChart —— 打卡圖（類別 × 類別的氣泡矩陣）
 *
 * 兩個類別軸交叉成格子，每格一個圓、面積和數值成正比：星期 × 小時的停機次數、產線 × 班別的不良數、
 * 機台 × 不良類別的件數。大小比熱力圖的顏色深淺好比較；右側與下方附每列、每欄的合計長條。
 *
 * - 欄是數字時自動由小到大排（0～23 時）；欄名太密時隔幾個寫一個，滑到的那一欄一定寫出來
 * - 滑過格子時整列、整欄打底，合計長條也跟著強調；tooltip 顯示數值、佔該列與佔全部的比例
 * - 點格子選取（v-model:selected）；鍵盤：Tab 進入後方向鍵移動、Home / End 到列首列尾、Enter 選取、Esc 關閉
 * - 圓點大小可改以該列或該欄的最大值為準（v-model:size-by、show-size-by），量小的列也看得出自己集中在哪
 * - range-selectable：拖曳（或 Shift + 方向鍵）圈選一塊格子，顯示合計、佔比與集中倍數（v-model:range）
 * - 附隱藏的完整資料表給螢幕閱讀器
 */

/** 圈選的一塊：頭尾的列名與欄名（含） */
export interface PunchCardRange {
  rows: [string, string]
  cols: [string, string]
}

export interface PunchCardSelection {
  row: string
  col: string
}

export interface PunchCardCellEvent extends PunchCardSelection {
  value: number
  rowTotal: number
  colTotal: number
  /** 佔該列合計的比例 */
  rowShare: number
  /** 佔全部的比例 */
  share: number
}

export interface PunchCardChartProps {
  data: PunchCardDatum[]
  /** 列的順序（例如 ['一', '二', …]）；不給時依資料第一次出現 */
  rows?: string[]
  /** 欄的順序；不給時依資料第一次出現（全是數字時由小到大） */
  cols?: (string | number)[]
  /** 欄名的顯示格式（例如小時 → '14 時'） */
  colFormat?: ((col: string) => string) | null
  /** 每列高度（px） */
  rowHeight?: number
  /** 顯示每列、每欄的合計長條 */
  showTotals?: boolean
  /** 圓的顏色；不給時用圖表主色 */
  color?: string | null
  /** 選取的格子（可 v-model:selected） */
  selected?: PunchCardSelection | null
  /** 圓點大小以誰的最大值為準（可 v-model:size-by） */
  sizeBy?: PunchSizeBy
  /** 顯示「全部 / 各列 / 各欄」切換 */
  showSizeBy?: boolean
  /** 可拖曳圈選一塊格子 */
  rangeSelectable?: boolean
  /** 圈選的一塊（可 v-model:range） */
  range?: PunchCardRange | null
  width?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  /** 列的名稱（資料表表頭用） */
  rowLabel?: string
  /** 欄的名稱（畫在左上角） */
  colLabel?: string
  unit?: string
  valueFormat?: ((value: number) => string) | null
  enableTooltip?: boolean
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.punchCard)

const props = withDefaults(defineProps<PunchCardChartProps>(), {
  rows: () => [],
  cols: () => [],
  colFormat: null,
  rowHeight: 30,
  showTotals: true,
  color: null,
  selected: null,
  sizeBy: 'all',
  showSizeBy: false,
  rangeSelectable: false,
  range: null,
  width: 720,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  rowLabel: '',
  colLabel: '',
  unit: '',
  valueFormat: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'cell-click', cell: PunchCardCellEvent): void
  (e: 'cell-hover', cell: PunchCardCellEvent | null): void
  (e: 'update:selected', cell: PunchCardSelection | null): void
  (e: 'update:sizeBy', sizeBy: PunchSizeBy): void
  (e: 'update:range', range: PunchCardRange | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()
/** 目前選取的；沒綁 v-model:selected 時自己記著 */
const picked = useOwnValue<PunchCardSelection | null>(() => props.selected, (v) => emit('update:selected', v), 'selected')
useKeepFocus()

const containerRef = ref<HTMLElement | null>(null)
const svgRef = ref<SVGSVGElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, { clear: clearHover, marks: '[data-cell]' })

// === 資料 ===
const grid = computed(() => punchCardGrid(props.data, { rows: props.rows, cols: props.cols }))
const peak = computed(() => punchPeak(grid.value))
const maxRowTotal = computed(() => maxOf(grid.value.rowTotals, 1e-9))
const maxColTotal = computed(() => maxOf(grid.value.colTotals, 1e-9))

// === 文字 ===
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v))
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
const pctFormat = d3.format('.1%')
const pct = (v: number) => pctFormat(v)
const colText = (c: string) => (props.colFormat ? props.colFormat(c) : c)

// === 版面 ===
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
const labelW = computed(() => {
  const longest = d3.max(grid.value.rows, (r) => estimateTextWidth(r, 11)) ?? 20
  return Math.min(svgWidth.value * 0.25, longest + 6)
})
/** 右邊的小計：長條加上數字，數字長的照文字留 */
const totalsShare = computed(() => Math.min(90, svgWidth.value * 0.16))
const totalsBarW = computed(() => Math.max(10, totalsShare.value - 40))
const totalsW = computed(() => (props.showTotals ? axisRoom(grid.value.rowTotals.map(fmt), 10, { min: totalsShare.value, beside: totalsBarW.value + 8, max: svgWidth.value * 0.35 }) : 0))
const totalsBarH = 28
const M = computed(() => ({ l: labelW.value + 12, r: 8 + totalsW.value, t: 26, b: props.showTotals ? totalsBarH + 14 : 8 }))
const plotW = computed(() => Math.max(10, svgWidth.value - M.value.l - M.value.r))
const cellW = computed(() => plotW.value / Math.max(1, grid.value.cols.length))
/** 每列的高度：在 ChptChartFrame 裡配合外框加高或縮一點，其他地方就是 rowHeight */
const cellH = useFrameRows(props, {
  rowHeight: () => props.rowHeight,
  rows: () => grid.value.rows.length,
  extra: () => M.value.t + M.value.b,
})
const plotH = computed(() => cellH.value * Math.max(1, grid.value.rows.length))
const svgHeight = computed(() => M.value.t + plotH.value + M.value.b)
const colX = (c: number) => M.value.l + (c + 0.5) * cellW.value
const rowY = (r: number) => M.value.t + (r + 0.5) * cellH.value
const maxR = computed(() => Math.max(2, Math.min(cellW.value, cellH.value) / 2 - 1))
const sizeByLocal = ref<PunchSizeBy>(props.sizeBy)
watch(
  () => props.sizeBy,
  (v) => (sizeByLocal.value = v),
)
const scaleMax = computed(() => punchScaleMax(grid.value, sizeByLocal.value))
/** 每一格。✅ 位置與大小先算好，滑過時只重畫換了樣子的格子（攤成一層：v-memo 放在巢狀的 v-for 裡沒有作用） */
const cells = computed(() => {
  const { rows, cols, values } = grid.value
  return values.flatMap((row, r) =>
    row.map((v, c) => ({ key: `${rows[r]}\n${cols[c]}`, v, r, c, x: colX(c), y: rowY(r), size: punchRadius(v, scaleMax.value(r, c), maxR.value) })),
  )
})
const sizeOptions = computed<{ value: PunchSizeBy; label: string }[]>(() => [
  { value: 'all', label: t.value.sizeAll },
  { value: 'row', label: t.value.sizeRow },
  { value: 'col', label: t.value.sizeCol },
])
const sizeNote = computed(() => (sizeByLocal.value === 'row' ? t.value.sizeRowNote : sizeByLocal.value === 'col' ? t.value.sizeColNote : ''))
function setSizeBy(v: PunchSizeBy): void {
  if (v === sizeByLocal.value) return
  sizeByLocal.value = v
  emit('update:sizeBy', v)
}
const colEvery = computed(() => {
  const widest = d3.max(grid.value.cols, (c) => estimateTextWidth(colText(c), 10)) ?? 10
  return labelEvery(grid.value.cols.length, cellW.value, widest)
})
const rowLabelText = computed(() => nameClipper(grid.value.rows, labelW.value, { size: 11 }))
const dotColor = computed(() => props.color ?? chartPalette.primary)

// === 互動 ===
const activeRow = useItemCursor(() => grid.value.rows, clearHover)
const activeCol = useItemCursor(() => grid.value.cols, clearHover)
const tooltipVisible = ref(false)
const liveText = ref('')
const cur = computed(() => (tooltipVisible.value && activeRow.value !== null && activeCol.value !== null ? { r: activeRow.value, c: activeCol.value } : null))
const selCell = computed(() => {
  const s = picked.value
  if (!s) return null
  const r = grid.value.rows.indexOf(String(s.row))
  const c = grid.value.cols.indexOf(String(s.col))
  return r < 0 || c < 0 ? null : { r, c, row: grid.value.rows[r], col: grid.value.cols[c] }
})
const isStrong = (r: number, c: number) => (cur.value?.r === r && cur.value?.c === c) || (selCell.value?.r === r && selCell.value?.c === c)
const dimCell = (r: number, c: number) => {
  const b = block.value
  if (b) return r < b.r0 || r > b.r1 || c < b.c0 || c > b.c1
  if (cur.value) return cur.value.r !== r && cur.value.c !== c
  return !!selCell.value && !(selCell.value.r === r && selCell.value.c === c)
}

// === 圈選一塊格子 ===
const rangeLocal = ref<PunchCardRange | null>(props.range)
watch(
  () => props.range,
  (v) => (rangeLocal.value = v),
)
/** 拖曳中：起點與目前的格子（移到別格才開始，沒移動就是一般點擊） */
const drag = ref<{ r: number; c: number; r2: number; c2: number } | null>(null)
const toBlock = (r: number, c: number, r2: number, c2: number): PunchBlock => ({ r0: Math.min(r, r2), r1: Math.max(r, r2), c0: Math.min(c, c2), c1: Math.max(c, c2) })
const block = computed<PunchBlock | null>(() => {
  if (!props.rangeSelectable) return null
  const d = drag.value
  if (d) return toBlock(d.r, d.c, d.r2, d.c2)
  const v = rangeLocal.value
  if (!v) return null
  const g = grid.value
  const r = g.rows.indexOf(String(v.rows[0]))
  const r2 = g.rows.indexOf(String(v.rows[1]))
  const c = g.cols.indexOf(String(v.cols[0]))
  const c2 = g.cols.indexOf(String(v.cols[1]))
  // 🔧 資料改變後找不到頭尾時不畫（不要猜一個範圍）
  return Math.min(r, r2, c, c2) < 0 ? null : toBlock(r, c, r2, c2)
})
const blockSummary = computed<PunchBlockSummary | null>(() => (block.value ? punchBlockSummary(grid.value, block.value) : null))
const spanText = (a: string, b: string) => (a === b ? a : t.value.span(a, b))
const blockText = computed(() => {
  const b = block.value
  const s = blockSummary.value
  if (!b || !s) return ''
  const g = grid.value
  const head = t.value.rangeText(spanText(g.rows[b.r0], g.rows[b.r1]), spanText(colText(g.cols[b.c0]), colText(g.cols[b.c1])), withUnit(fmt(s.total)), pct(s.share))
  return s.lift === null ? head : `${head}${t.value.separator}${t.value.rangeLift(pct(s.cellShare), s.lift.toFixed(1))}`
})
function setRange(v: PunchCardRange | null): void {
  rangeLocal.value = v
  emit('update:range', v)
  liveText.value = v ? blockText.value : t.value.rangeCleared
}
function setBlock(b: PunchBlock): void {
  const g = grid.value
  setRange({ rows: [g.rows[b.r0], g.rows[b.r1]], cols: [g.cols[b.c0], g.cols[b.c1]] })
}
/** 滑鼠位置在哪一格（clamp：拖出圖外時停在最邊的一格） */
function cellAt(ev: PointerEvent, clamp: boolean): { r: number; c: number } | null {
  const box = svgRef.value?.getBoundingClientRect()
  if (!box) return null
  const R = grid.value.rows.length
  const C = grid.value.cols.length
  const c = Math.floor((ev.clientX - box.left - M.value.l) / cellW.value)
  const r = Math.floor((ev.clientY - box.top - M.value.t) / cellH.value)
  if (!clamp && (r < 0 || c < 0 || r >= R || c >= C)) return null
  return { r: Math.min(R - 1, Math.max(0, r)), c: Math.min(C - 1, Math.max(0, c)) }
}
const { onPointerdown, consumeClick } = usePointerDrag({
  start: (ev) => (props.rangeSelectable ? cellAt(ev, false) : null),
  move: (ev, from) => {
    const at = cellAt(ev, true)
    if (at && (drag.value || at.r !== from.r || at.c !== from.c)) drag.value = { ...from, r2: at.r, c2: at.c }
  },
  end: () => {
    const d = drag.value
    drag.value = null
    // 還在同一格：算點一下
    if (!d) return false
    // 拖出去又拖回起點：等於沒有選
    if (d.r !== d.r2 || d.c !== d.c2) setBlock(toBlock(d.r, d.c, d.r2, d.c2))
  },
  cancel: () => (drag.value = null),
})
function onCellClick(r: number, c: number): void {
  if (!consumeClick()) toggleSelect(r, c)
}
/** Shift + 方向鍵的起點；放開 Shift 移動後重新計算 */
let anchor: { r: number; c: number } | null = null

function cellEvent(r: number, c: number): PunchCardCellEvent {
  const g = grid.value
  const value = g.values[r][c]
  return {
    row: g.rows[r],
    col: g.cols[c],
    value,
    rowTotal: g.rowTotals[r],
    colTotal: g.colTotals[c],
    rowShare: g.rowTotals[r] > 0 ? value / g.rowTotals[r] : 0,
    share: g.total > 0 ? value / g.total : 0,
  }
}
const tooltipData = computed<PunchCardCellEvent | null>(() => (cur.value ? cellEvent(cur.value.r, cur.value.c) : null))
const vTip = useTooltipFit()
const tooltipStyle = computed(() => (cur.value ? tooltipPlacement(colX(cur.value.c), rowY(cur.value.r), svgWidth.value, svgHeight.value) : {}))

function cellText(e: PunchCardCellEvent): string {
  return t.value.cellText(e.row, colText(e.col), withUnit(fmt(e.value)), pct(e.rowShare))
}
function show(r: number, c: number): void {
  if (!grid.value.values[r] || grid.value.values[r][c] === undefined) return
  if (cur.value?.r === r && cur.value.c === c) return
  activeRow.value = r
  activeCol.value = c
  tooltipVisible.value = true
  const e = cellEvent(r, c)
  liveText.value = cellText(e)
  emit('cell-hover', e)
}
function clearHover(): void {
  if (!tooltipVisible.value) return
  tooltipVisible.value = false
  emit('cell-hover', null)
}

function setSelected(s: PunchCardSelection | null): void {
  picked.value = s
  if (!s) liveText.value = t.value.cleared
}
function toggleSelect(r: number, c: number): void {
  const e = cellEvent(r, c)
  emit('cell-click', e)
  const was = selCell.value?.r === r && selCell.value?.c === c
  picked.value = was ? null : { row: e.row, col: e.col }
  liveText.value = `${e.row} · ${colText(e.col)}${t.value.separator}${was ? t.value.unselected : t.value.isSelected}`
}

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const g = grid.value
  if (!g.rows.length || !g.cols.length) return
  const moves: Record<string, PunchMove> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Home: 'rowStart', End: 'rowEnd' }
  const k = event.key
  if (k in moves) {
    event.preventDefault()
    if (!cur.value) {
      // 第一次按：從最大的一格開始
      const p = peak.value
      show(p ? p.r : 0, p ? p.c : 0)
      return
    }
    const from = cur.value
    const n = punchStep(g, from.r, from.c, moves[k])
    show(n.r, n.c)
    if (event.shiftKey && props.rangeSelectable) {
      anchor ??= { r: from.r, c: from.c }
      setBlock(toBlock(anchor.r, anchor.c, n.r, n.c))
    } else anchor = null
    return
  }
  if ((k === 'Enter' || k === ' ') && cur.value) {
    event.preventDefault()
    toggleSelect(cur.value.r, cur.value.c)
    return
  }
  // Esc：先關提示，再清除圈選
  if (k === 'Escape') {
    anchor = null
    if (cur.value) clearHover()
    else if (rangeLocal.value) setRange(null)
    else return
    event.preventDefault()
  }
}

const ariaLabel = computed(() => {
  const p = peak.value
  const name = props.title || t.value.title
  return `${t.value.summary(name, grid.value.rows.length, grid.value.cols.length, withUnit(fmt(grid.value.total)), p ? `${p.row} · ${colText(p.col)}` : '', p ? withUnit(fmt(p.value)) : '')}${t.value.keyHint}${props.rangeSelectable ? t.value.rangeKeyHint : ''}`
})

defineExpose({
  /** 格子、每列 / 每欄合計 */
  grid: () => grid.value,
  /** 最大的一格 */
  peak: () => peak.value,
  /** 圈選一塊格子；null 清除 */
  setRange,
  /** 圈選範圍的合計、佔比與集中倍數；沒有圈選時為 null */
  rangeSummary: () => blockSummary.value,
})
</script>

<style scoped>
.pc-svg {
  overflow: visible;
  outline: none;
}

.pc-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

/* 拖曳圈選時不要選到文字；觸控保留上下捲動 */
.pc-selectable {
  user-select: none;
  touch-action: var(--chart-pan, pan-y) pinch-zoom;
}

.pc-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .pc-link:hover {
    text-decoration: underline;
  }
}

.pc-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
