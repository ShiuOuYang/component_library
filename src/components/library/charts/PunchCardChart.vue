<template>
  <div ref="containerRef" class="punch-card-chart flex flex-col gap-2" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="grid.total" data-total>{{ t.total(withUnit(fmt(grid.total))) }}</span>
      <span v-if="peak" data-peak>{{ t.peak(peak.row, colText(peak.col), withUnit(fmt(peak.value))) }}</span>
      <span v-if="selCell" class="inline-flex items-center gap-1" data-selected-text>
        {{ t.selected(selCell.row, colText(selCell.col)) }}
        <button
          type="button"
          class="rounded px-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          data-clear-selection
          @click="setSelected(null)"
        >{{ t.clear }}</button>
      </span>
    </div>

    <p v-if="!grid.total" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <div v-else class="relative">
      <svg
        :width="svgWidth"
        :height="svgHeight"
        class="pc-svg block"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="clearHover"
        @mouseleave="clearHover"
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
          >{{ rowLabelText(rn) }}</text>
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
          <template v-for="(row, ri) in grid.values" :key="`g${ri}`">
            <g v-for="(v, ci) in row" :key="`g${ri}-${ci}`" class="cursor-pointer" :data-cell="`${ri}-${ci}`" :data-value="v" @mouseenter="show(ri, ci)" @click="toggleSelect(ri, ci)">
              <rect :x="colX(ci) - cellW / 2" :y="rowY(ri) - cellH / 2" :width="cellW" :height="cellH" fill="transparent" />
              <circle
                v-if="v > 0"
                :cx="colX(ci)"
                :cy="rowY(ri)"
                :r="radius(v)"
                :style="{ fill: dotColor, stroke: isStrong(ri, ci) ? chartTheme.text : 'none', opacity: dimCell(ri, ci) ? 0.3 : 1 }"
                :stroke-width="isStrong(ri, ci) ? 2 : 0"
                fill-opacity="0.85"
                data-dot
              />
              <circle v-else :cx="colX(ci)" :cy="rowY(ri)" r="1" :style="{ fill: chartTheme.grid }" aria-hidden="true" />
            </g>
          </template>
        </g>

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

    <div class="sr-only">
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
    </div>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { estimateTextWidth } from './utils/chartText'
import { labelEvery, punchCardGrid, punchPeak, punchRadius, punchStep, type PunchCardDatum, type PunchMove } from './utils/punchCard'
import { useLocale } from '../shared/config'
import { clipText } from '../shared/textClip'

/**
 * PunchCardChart —— 打卡圖（類別 × 類別的氣泡矩陣）
 *
 * 兩個類別軸交叉成格子，每格一個圓、面積和數值成正比：星期 × 小時的停機次數、產線 × 班別的不良數、
 * 機台 × 不良類別的件數。大小比熱力圖的顏色深淺好比較；右側與下方附每列、每欄的合計長條。
 *
 * - 欄是數字時自動由小到大排（0～23 時）；欄名太密時隔幾個寫一個，滑到的那一欄一定寫出來
 * - 滑過格子時整列、整欄打底，合計長條也跟著強調；tooltip 顯示數值、佔該列與佔全部的比例
 * - 點格子選取（v-model:selected）；鍵盤：Tab 進入後方向鍵移動、Home / End 到列首列尾、Enter 選取、Esc 關閉
 * - 附隱藏的完整資料表給螢幕閱讀器
 */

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
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))

// === 資料 ===
const grid = computed(() => punchCardGrid(props.data, { rows: props.rows, cols: props.cols }))
const peak = computed(() => punchPeak(grid.value))
const maxRowTotal = computed(() => Math.max(1e-9, ...grid.value.rowTotals))
const maxColTotal = computed(() => Math.max(1e-9, ...grid.value.colTotals))

// === 文字 ===
const defaultFormat = d3.format(',~f')
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : defaultFormat(Number(v.toPrecision(6))))
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
const pctFormat = d3.format('.1%')
const pct = (v: number) => pctFormat(v)
const colText = (c: string) => (props.colFormat ? props.colFormat(c) : c)

// === 版面 ===
const svgWidth = computed(() => Math.max(260, effectiveWidth.value))
const labelW = computed(() => {
  const longest = d3.max(grid.value.rows, (r) => estimateTextWidth(r, 11)) ?? 20
  return Math.min(svgWidth.value * 0.25, longest + 6)
})
const totalsW = computed(() => (props.showTotals ? Math.min(90, svgWidth.value * 0.16) : 0))
const totalsBarW = computed(() => Math.max(10, totalsW.value - 40))
const totalsBarH = 28
const M = computed(() => ({ l: labelW.value + 12, r: 8 + totalsW.value, t: 26, b: props.showTotals ? totalsBarH + 14 : 8 }))
const plotW = computed(() => Math.max(10, svgWidth.value - M.value.l - M.value.r))
const cellW = computed(() => plotW.value / Math.max(1, grid.value.cols.length))
const cellH = computed(() => props.rowHeight)
const plotH = computed(() => cellH.value * Math.max(1, grid.value.rows.length))
const svgHeight = computed(() => M.value.t + plotH.value + M.value.b)
const colX = (c: number) => M.value.l + (c + 0.5) * cellW.value
const rowY = (r: number) => M.value.t + (r + 0.5) * cellH.value
const maxR = computed(() => Math.max(2, Math.min(cellW.value, cellH.value) / 2 - 1))
const radius = (v: number) => punchRadius(v, grid.value.max, maxR.value)
const colEvery = computed(() => {
  const widest = d3.max(grid.value.cols, (c) => estimateTextWidth(colText(c), 10)) ?? 10
  return labelEvery(grid.value.cols.length, cellW.value, widest)
})
const rowLabelText = (r: string) => clipText(r, labelW.value, { min: 3 })
const dotColor = computed(() => props.color ?? chartPalette.primary)

// === 互動 ===
const active = ref<{ r: number; c: number } | null>(null)
const tooltipVisible = ref(false)
const liveText = ref('')
const cur = computed(() => (tooltipVisible.value ? active.value : null))
const selCell = computed(() => {
  const s = props.selected
  if (!s) return null
  const r = grid.value.rows.indexOf(String(s.row))
  const c = grid.value.cols.indexOf(String(s.col))
  return r < 0 || c < 0 ? null : { r, c, row: grid.value.rows[r], col: grid.value.cols[c] }
})
const isStrong = (r: number, c: number) => (cur.value?.r === r && cur.value?.c === c) || (selCell.value?.r === r && selCell.value?.c === c)
const dimCell = (r: number, c: number) => {
  if (cur.value) return cur.value.r !== r && cur.value.c !== c
  return !!selCell.value && !(selCell.value.r === r && selCell.value.c === c)
}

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
const tooltipStyle = computed(() => (cur.value ? tooltipPlacement(colX(cur.value.c), rowY(cur.value.r), svgWidth.value, svgHeight.value, 180, 64) : {}))

function cellText(e: PunchCardCellEvent): string {
  return t.value.cellText(e.row, colText(e.col), withUnit(fmt(e.value)), pct(e.rowShare))
}
function show(r: number, c: number): void {
  if (!grid.value.values[r] || grid.value.values[r][c] === undefined) return
  if (active.value?.r === r && active.value?.c === c && tooltipVisible.value) return
  active.value = { r, c }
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
// 🔧 資料改變時位置可能超出範圍
watch(grid, (g) => {
  if (active.value && (active.value.r >= g.rows.length || active.value.c >= g.cols.length)) {
    clearHover()
    active.value = null
  }
})

function setSelected(s: PunchCardSelection | null): void {
  emit('update:selected', s)
  if (!s) liveText.value = t.value.cleared
}
function toggleSelect(r: number, c: number): void {
  const e = cellEvent(r, c)
  emit('cell-click', e)
  const was = selCell.value?.r === r && selCell.value?.c === c
  emit('update:selected', was ? null : { row: e.row, col: e.col })
  liveText.value = `${e.row} · ${colText(e.col)}${t.value.separator}${was ? t.value.unselected : t.value.isSelected}`
}

function onKeydown(event: KeyboardEvent): void {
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
    const n = punchStep(g, cur.value.r, cur.value.c, moves[k])
    show(n.r, n.c)
    return
  }
  if ((k === 'Enter' || k === ' ') && cur.value) {
    event.preventDefault()
    toggleSelect(cur.value.r, cur.value.c)
    return
  }
  if (k === 'Escape') clearHover()
}

const ariaLabel = computed(() => {
  const p = peak.value
  const name = props.title || t.value.title
  return `${t.value.summary(name, grid.value.rows.length, grid.value.cols.length, withUnit(fmt(grid.value.total)), p ? `${p.row} · ${colText(p.col)}` : '', p ? withUnit(fmt(p.value)) : '')}${t.value.keyHint}`
})

defineExpose({
  /** 格子、每列 / 每欄合計 */
  grid: () => grid.value,
  /** 最大的一格 */
  peak: () => peak.value,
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
</style>
