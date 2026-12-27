<template>
  <div ref="containerRef" class="dot-plot-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <!-- 圖例：點擊隱藏 / 顯示系列，滑過強調該系列。排在統計文字前面，文字改變換行時圖例不會移位 -->
      <ul v-if="allSeries.length > 1" class="flex flex-wrap gap-x-1 gap-y-1 text-xs pointer-coarse:gap-y-2" :aria-label="t.legend" data-legend>
        <li v-for="s in legend" :key="s.key">
          <button
            type="button"
            class="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
            :class="s.hidden ? 'text-content-tertiary line-through' : 'text-content-secondary'"
            :aria-pressed="!s.hidden"
            :data-series="s.key"
            @click="toggleSeries(s.key)"
            @mouseenter="legendHover = s.hidden ? null : s.key"
            @mouseleave="legendHover = null"
            @focus="legendHover = s.hidden ? null : s.key"
            @blur="legendHover = null"
          >
            <span class="inline-block h-2.5 w-2.5 rounded-full" :style="{ background: s.hidden ? 'transparent' : s.color, border: `1.5px solid ${s.color}` }" aria-hidden="true" />{{ s.label }}
          </button>
        </li>
      </ul>
      <span v-if="widest" data-widest>{{ t.widest(catText(widest.key), withUnit(fmt(widest.range))) }}</span>
      <span v-if="beyond" class="tabular-nums" :style="{ color: beyond.total ? chartTheme.danger : undefined }" data-beyond>{{ beyondText }}</span>
    </div>

    <!-- 比較兩個系列 -->
    <div v-if="(props.comparable && allSeries.length > 1) || pair" class="flex flex-wrap items-center gap-2 text-xs text-content-secondary" :data-export-ignore="pair ? undefined : ''" data-compare>
      <template v-if="props.comparable && allSeries.length > 1">
        <select :value="compareDraft[0]" v-controlled :class="selectCls" :aria-label="t.compareFrom" data-compare-from @change="pickCompare(0, ($event.target as HTMLSelectElement).value)">
          <option value="">{{ t.compareNone }}</option>
          <option v-for="s in visibleSeries" :key="s.key" :value="s.key">{{ s.label }}</option>
        </select>
        <span aria-hidden="true">→</span>
        <select :value="compareDraft[1]" v-controlled :class="selectCls" :aria-label="t.compareTo" data-compare-to @change="pickCompare(1, ($event.target as HTMLSelectElement).value)">
          <option value="">{{ t.compareNone }}</option>
          <option v-for="s in visibleSeries" :key="s.key" :value="s.key">{{ s.label }}</option>
        </select>
      </template>
      <span v-if="diffSummaryText" class="tabular-nums text-content-primary" data-diff-summary>{{ diffSummaryText }}</span>
      <button v-if="pair && props.comparable" type="button" class="dp-link touch-target" data-export-ignore data-clear-compare @click="setCompare(null)">{{ t.clearCompare }}</button>
    </div>


    <p v-if="empty" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <div v-else class="relative">
      <svg
        :width="svgWidth"
        :height="svgHeight"
        class="dp-svg block"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="clearHover"
        @mouseleave="clearHover"
      >
        <!-- 數值軸（上方）與格線 -->
        <g aria-hidden="true">
          <g v-for="tk in xTicks" :key="tk.v">
            <line :x1="tk.x" :x2="tk.x" :y1="M.t" :y2="M.t + plotH" :style="{ stroke: chartTheme.grid }" stroke-width="1" shape-rendering="crispEdges" />
            <text :x="tk.x" :y="M.t - 6" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }" data-x-tick>{{ tk.label }}</text>
          </g>
        </g>

        <!-- 參考線（目標、規格） -->
        <g v-if="refX !== null" aria-hidden="true" data-reference>
          <line :x1="refX" :x2="refX" :y1="M.t" :y2="M.t + plotH" :style="{ stroke: chartTheme.danger }" stroke-width="1.5" stroke-dasharray="4 3" />
          <text :x="refX" :y="M.t + plotH + 12" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.danger }">{{ refText }}</text>
        </g>

        <g
          v-for="(row, ri) in rowViews"
          :key="row.row.key"
          :data-row="row.row.key"
          :data-selected="row.selected ? '' : undefined"
          :style="{ opacity: row.dim ? 0.4 : 1 }"
          class="cursor-pointer"
          @click="toggleSelect(ri)"
        >
          <rect
            :x="0"
            :y="row.y - rowH / 2"
            :width="svgWidth"
            :height="rowH"
            :style="{ fill: (cur && cur.r === ri) || row.selected ? chartTheme.surfaceMuted : 'transparent' }"
            data-row-hit
            @mouseenter="onRowEnter(ri)"
          />
          <!-- 🔧 字與連線都不攔滑鼠：沿著兩點之間的連線走時，提示框原本會中途收起來 -->
          <text
            :x="M.l - 8"
            :y="row.y"
            pointer-events="none"
            dy="0.35em"
            text-anchor="end"
            font-size="11"
            :font-weight="(cur && cur.r === ri) || row.selected ? 600 : 400"
            :style="{ fill: chartTheme.text }"
            data-row-label
          >{{ row.label }}</text>
          <line
            v-if="props.showRange && row.x0 !== null && row.x1 !== null && row.x1 - row.x0 > 0.5"
            :x1="row.x0"
            :x2="row.x1"
            :y1="row.y"
            :y2="row.y"
            stroke-width="3"
            stroke-linecap="round"
            :style="{ stroke: chartPalette.other }"
            stroke-opacity="0.6"
            pointer-events="none"
            data-range
          />
          <!-- 比較的差值：起點到終點的箭頭，數字寫在右側 -->
          <g v-if="row.diff" pointer-events="none" data-diff-arrow :data-diff="row.diff.value">
            <line v-if="row.diff.path" :x1="row.diff.x0" :x2="row.diff.x1" :y1="row.y" :y2="row.y" stroke-width="2" :style="{ stroke: row.diff.color }" />
            <path v-if="row.diff.path" :d="row.diff.path" :style="{ fill: row.diff.color }" data-diff-head />
          </g>
          <circle
            v-for="(dot, di) in row.dots"
            :key="dot.v.series"
            :cx="dot.x"
            :cy="row.y"
            :r="dot.strong ? 7 : 5.5"
            :style="{ fill: dot.color, stroke: dot.strong ? chartTheme.text : dot.beyond ? chartTheme.danger : chartTheme.surface, opacity: dot.dim ? 0.2 : 1 }"
            :stroke-width="dot.strong || dot.beyond ? 2 : 1.5"
            :data-dot="dot.v.series"
            :data-value="dot.v.value"
            :data-beyond-dot="dot.beyond ? '' : undefined"
            @mouseenter="show(ri, di)"
          />
          <text
            v-if="row.diffText"
            :x="svgWidth - 4"
            :y="row.y"
            pointer-events="none"
            dy="0.35em"
            text-anchor="end"
            font-size="11"
            font-weight="600"
            :style="{ fill: row.diffColor }"
            data-diff-text
          >{{ row.diffText }}</text>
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
          <div class="mb-0.5 font-medium text-content-primary">{{ catText(tooltipData.category) }}</div>
          <div
            v-for="v in tooltipRows"
            :key="v.series"
            class="flex items-center gap-1.5 tabular-nums"
            :class="v.series === tooltipData.series ? 'font-semibold text-content-primary' : 'text-content-secondary'"
          >
            <span class="inline-block h-2 w-2 rounded-full" :style="{ background: v.color }" aria-hidden="true" />
            <span>{{ v.label }}</span>
            <span class="ml-auto pl-3">{{ withUnit(fmt(v.value)) }}</span>
          </div>
          <div v-if="tooltipDiff" class="mt-0.5 tabular-nums" :style="{ color: tooltipDiff.color }" data-tooltip-diff>{{ tooltipDiff.text }}</div>
          <div v-if="tooltipRows.length > 1" class="mt-0.5 border-t border-stroke-light pt-0.5 tabular-nums text-content-primary">{{ t.range(withUnit(fmt(tooltipData.range))) }}</div>
        </div>
      </slot>
    </div>
    <p v-if="selRow" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-selected-text>
      {{ t.selected(catText(selRow.key)) }}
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
            <th scope="col">{{ props.categoryLabel || t.category }}</th>
            <th v-for="s in visibleSeries" :key="s.key" scope="col">{{ s.label }}</th>
            <th scope="col">{{ t.rangeHeader }}</th>
            <th v-if="pair" scope="col">{{ t.diffHeader(seriesLabel(pair[0]), seriesLabel(pair[1])) }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.key">
            <th scope="row">{{ catText(r.key) }}</th>
            <td v-for="s in visibleSeries" :key="s.key">{{ cellText(r, s.key) }}</td>
            <td>{{ r.values.length > 1 ? withUnit(fmt(r.range)) : '—' }}</td>
            <td v-if="pair">{{ diffCell(r) }}</td>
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
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameRows } from './composables/useFrameHeight'
import { useItemCursor } from './composables/useItemCursor'
import { useKeepFocus } from './composables/useKeepFocus'
import { useHoverKey } from './composables/usePresent'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { nameClipper } from '../shared/textClip'
import { estimateTextWidth } from './utils/chartText'
import {
  dotBeyond,
  dotDiff,
  dotDiffSummary,
  dotDomain,
  dotPlotRows,
  dotStep,
  inferDotSeries,
  isDotBeyond,
  widestRow,
  type DotLimitSide,
  type DotMove,
  type DotPlotCompare,
  type DotPlotRow,
  type DotPlotSort,
  type DotSeries,
} from './utils/dotPlot'
import { countTicks, numberText, ticksFormat } from './utils/numberText'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { vControlled } from '../shared/controlled'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * DotPlotChart —— 點圖（Cleveland dot plot）
 *
 * 一列一個類別，每個系列一個點畫在同一條數值軸上，點之間連線表示差距：各線三班的不良率、
 * 各機台早中晚的 Cycle Time、各廠今年與去年的能耗。比並排長條省空間，系列多也不擠，差距一眼看得出來。
 *
 * - 可依差距、最大值、最小值或某個系列排序；可畫參考線（目標、規格上限）
 * - 圖例點擊隱藏 / 顯示系列（v-model:hidden-series），滑過圖例強調該系列
 * - 滑過一列：整列打底，tooltip 列出所有系列（由大到小）與差距；點一列選取（v-model:selected）
 * - 鍵盤：Tab 進入後 ↑ ↓ 換列、← → 在點之間移動、Home / End、Enter 選取、Esc 關閉
 * - 比較兩個系列（v-model:compare、comparable）：每列畫箭頭並寫出差值，可用 diff-desc / diff-asc 排序
 * - limit-side：把超過（或低於）參考線的點加紅框，並統計各系列有幾點
 * - 附隱藏的完整資料表給螢幕閱讀器
 */

export interface DotPlotDotEvent {
  category: string
  series: string
  label: string
  value: number
  /** 該列的差距（max − min） */
  range: number
  datum: Record<string, unknown>
}

export interface DotPlotChartProps {
  /** 一列一個類別，例如 { line: 'SMT-1', 早班: 1.2, 中班: 1.5, 晚班: 2.1 } */
  data: Record<string, unknown>[]
  categoryField?: string
  /** 系列（欄位、名稱、顏色）；不給時取類別欄位以外的數值欄位 */
  series?: DotSeries[]
  /** 隱藏的系列（可 v-model:hidden-series） */
  hiddenSeries?: string[]
  sort?: DotPlotSort
  /** 參考線（目標、規格） */
  reference?: number | null
  referenceLabel?: string
  /** 參考線是上限或下限；設定後超出的點加紅框並統計 */
  limitSide?: DotLimitSide | null
  /** 比較的兩個系列 [起點, 終點]（可 v-model:compare） */
  compare?: DotPlotCompare | null
  /** 顯示選擇比較系列的選單 */
  comparable?: boolean
  /** 數值越高越好；決定差值的顏色，null 表示不分好壞 */
  higherIsBetter?: boolean | null
  /** 數值軸範圍；不給時依資料 */
  domain?: [number, number] | null
  /** 點之間畫線表示差距 */
  showRange?: boolean
  /** 每列高度（px） */
  rowHeight?: number
  /** 選取的類別（可 v-model:selected） */
  selected?: string | null
  width?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  categoryLabel?: string
  unit?: string
  valueFormat?: ((value: number) => string) | null
  categoryFormat?: ((category: string) => string) | null
  enableTooltip?: boolean
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.dotPlot)

const props = withDefaults(defineProps<DotPlotChartProps>(), {
  categoryField: 'category',
  series: () => [],
  hiddenSeries: () => [],
  sort: 'none',
  reference: null,
  referenceLabel: '',
  limitSide: null,
  compare: null,
  comparable: false,
  higherIsBetter: null,
  domain: null,
  showRange: true,
  rowHeight: 28,
  selected: null,
  width: 640,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  categoryLabel: '',
  unit: '',
  valueFormat: null,
  categoryFormat: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'row-click', row: DotPlotRow): void
  (e: 'dot-hover', dot: DotPlotDotEvent | null): void
  (e: 'update:selected', category: string | null): void
  (e: 'update:hiddenSeries', keys: string[]): void
  (e: 'update:compare', compare: DotPlotCompare | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()
/** 目前隱藏的系列；沒綁 v-model:hidden-series 時自己記著 */
const hiddenKeys = useOwnValue<string[]>(() => props.hiddenSeries, (v) => emit('update:hiddenSeries', v), 'hiddenSeries')
/** 目前選取的；沒綁 v-model:selected 時自己記著 */
const picked = useOwnValue<string | null>(() => props.selected, (v) => emit('update:selected', v), 'selected')

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, {
  clear: () => {
    clearHover()
    legendHover.value = null
  },
  marks: '[data-row-hit], [data-dot]',
})

// === 資料 ===
const allSeries = computed<DotSeries[]>(() => (props.series.length ? props.series : inferDotSeries(props.data, props.categoryField)))
const colorOf = (i: number) => allSeries.value[i]?.color ?? chartPalette.categorical[i % chartPalette.categorical.length]
const hidden = computed(() => new Set(hiddenKeys.value))
const visibleSeries = computed(() => allSeries.value.map((s, i) => ({ key: s.key, label: s.label ?? s.key, color: colorOf(i) })).filter((s) => !hidden.value.has(s.key)))
const legend = computed(() => allSeries.value.map((s, i) => ({ key: s.key, label: s.label ?? s.key, color: colorOf(i), hidden: hidden.value.has(s.key) })))
const seriesLabel = (key: string) => allSeries.value.find((s) => s.key === key)?.label ?? key

// === 比較兩個系列 ===
const selectCls =
  'h-7 rounded-md border border-stroke-light bg-surface-primary px-1.5 text-xs text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus'
/** 選單目前的值；只選了一邊時還不算比較 */
const compareDraft = ref<[string, string]>(props.compare ? [...props.compare] : ['', ''])
watch(
  () => (props.compare ? JSON.stringify(props.compare) : ''),
  () => {
    // 🔧 只清掉一邊時送出的是 null：另一邊已經選好的留著，換一個就好
    if (!props.compare && !(compareDraft.value[0] && compareDraft.value[1])) return
    compareDraft.value = props.compare ? [...props.compare] : ['', '']
  },
)
/** 兩個系列都看得到、而且不是同一個，才算比較 */
const pair = computed<DotPlotCompare | null>(() => {
  const [a, b] = compareDraft.value
  const shown = (k: string) => visibleSeries.value.some((s) => s.key === k)
  return a !== b && shown(a) && shown(b) ? [a, b] : null
})
function setCompare(v: DotPlotCompare | null): void {
  compareDraft.value = v ? [...v] : ['', '']
  emit('update:compare', v ? [...v] : null)
  liveText.value = v ? diffSummaryText.value : t.value.compareCleared
}
function pickCompare(side: 0 | 1, key: string): void {
  const next: [string, string] = [...compareDraft.value]
  const other = side === 0 ? 1 : 0
  // 選到另一邊已經選的：兩邊對調
  if (key && next[other] === key) next[other] = next[side]
  next[side] = key
  const had = pair.value
  compareDraft.value = next
  if (pair.value) setCompare(pair.value)
  else if (had) {
    emit('update:compare', null)
    liveText.value = t.value.compareCleared
  }
}

const rows = computed(() =>
  dotPlotRows(props.data, { categoryField: props.categoryField, series: allSeries.value, hidden: hiddenKeys.value, sort: props.sort, compare: pair.value }),
)
const widest = computed(() => widestRow(rows.value))
const empty = computed(() => !rows.value.length || rows.value.every((r) => !r.values.length))

// === 文字 ===
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 6, xDomain.value[1] - xDomain.value[0]))
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
const catText = (c: string) => (props.categoryFormat ? props.categoryFormat(c) : c)
const cellText = (r: DotPlotRow, key: string) => {
  const v = r.values.find((x) => x.series === key)
  return v ? withUnit(fmt(v.value)) : '—'
}

/** 帶正負號；四捨五入後是 0 就不寫符號 */
const signed = (v: number) => {
  const abs = fmt(Math.abs(v))
  return abs === fmt(0) ? withUnit(abs) : `${v > 0 ? '+' : '−'}${withUnit(abs)}`
}
const diffColor = (d: number) => {
  if (props.higherIsBetter === null || d === 0) return chartTheme.text
  return d > 0 === props.higherIsBetter ? chartTheme.success : chartTheme.danger
}
const diffSummaryText = computed(() => {
  if (!pair.value) return ''
  const s = dotDiffSummary(rows.value, pair.value)
  return s.mean === null ? '' : t.value.diffSummary(seriesLabel(pair.value[0]), seriesLabel(pair.value[1]), s.up, s.down, signed(s.mean))
})
const diffCell = (r: DotPlotRow) => {
  const d = pair.value && dotDiff(r, pair.value)
  return d ? signed(d.diff) : '—'
}
const limitOn = computed(() => props.limitSide !== null && props.reference !== null && Number.isFinite(props.reference))
const beyond = computed(() => (limitOn.value ? dotBeyond(rows.value, props.reference as number, props.limitSide as DotLimitSide) : null))
const beyondText = computed(() => {
  const b = beyond.value
  if (!b) return ''
  const label = props.referenceLabel || t.value.limit
  const head = props.limitSide === 'upper' ? t.value.beyondUpper(label, b.total) : t.value.beyondLower(label, b.total)
  return b.total && b.bySeries.length && allSeries.value.length > 1 ? `${head}${t.value.separator}${b.bySeries.map((s) => t.value.beyondItem(s.label, s.count)).join(t.value.separator)}` : head
})

// === 版面 ===
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
/** 每列的高度：在 ChptChartFrame 裡配合外框加高或縮一點，其他地方就是 rowHeight */
const rowH = useFrameRows(props, {
  rowHeight: () => Math.max(18, props.rowHeight),
  rows: () => rows.value.length,
  extra: (): number => M.value.t + M.value.b,
})
const labelW = computed(() => {
  const longest = d3.max(rows.value, (r) => estimateTextWidth(catText(r.key), 11)) ?? 20
  return Math.min(svgWidth.value * 0.3, longest + 6)
})
/** 右側差值欄的寬度 */
const diffW = computed(() => {
  const p = pair.value
  if (!p) return 0
  return (d3.max(rows.value, (r) => estimateTextWidth(diffCell(r), 11)) ?? 0) + 10
})
const M = computed(() => ({ l: labelW.value + 14, r: 16 + diffW.value, t: 22, b: props.reference !== null ? 18 : 6 }))
const plotW = computed(() => Math.max(10, svgWidth.value - M.value.l - M.value.r))
const plotH = computed(() => rowH.value * Math.max(1, rows.value.length))
const svgHeight = computed(() => M.value.t + plotH.value + M.value.b)
const xDomain = computed<[number, number]>(() => props.domain ?? dotDomain(rows.value, props.reference))
const xScale = computed(() => d3.scaleLinear().domain(xDomain.value).range([M.value.l, M.value.l + plotW.value]))
const xTicks = computed(() => {
  const n = Math.max(2, Math.min(8, Math.floor(plotW.value / 70)))
  const ticks = countTicks(xScale.value.ticks(n), () => rows.value.every((r) => r.values.every((v) => Number.isInteger(v.value))))
  const text = ticksFormat(ticks, props.valueFormat)
  return ticks.map((v) => ({ v, x: Math.round(xScale.value(v)) + 0.5, label: text(v) }))
})
const refX = computed(() => (props.reference !== null && Number.isFinite(props.reference) ? xScale.value(props.reference) : null))
const refText = computed(() => (props.referenceLabel ? `${props.referenceLabel} ${fmt(props.reference ?? 0)}` : fmt(props.reference ?? 0)))
const rowY = (r: number) => M.value.t + (r + 0.5) * rowH.value

// === 互動狀態 ===
const activeRow = useItemCursor(() => rows.value.map((r) => r.key), clearHover)
/** 點依數值由小到大排：記的是哪個系列，不是第幾點 */
const activeDot = useItemCursor(() => (activeRow.value === null ? [] : rows.value[activeRow.value].values.map((v) => v.series)), clearHover)
const tooltipVisible = ref(false)
const legendHover = useHoverKey(() => allSeries.value.map((s) => s.key))
const liveText = ref('')
const cur = computed(() => (tooltipVisible.value && activeRow.value !== null && activeDot.value !== null ? { r: activeRow.value, d: activeDot.value } : null))
const selRow = computed(() => (picked.value === null ? null : (rows.value.find((r) => r.key === String(picked.value)) ?? null)))

/** 起點到終點的箭頭；兩點太近時不畫（只留右側數字） */
function diffArrow(x0: number, x1: number, y: number, value: number) {
  const dir = x1 >= x0 ? 1 : -1
  const tip = x1 - dir * 7
  const base = tip - dir * 6
  const long = Math.abs(x1 - x0) >= 22
  return { value, color: diffColor(value), x0, x1: base, path: long ? `M${tip},${y}L${base},${y - 4}L${base},${y + 4}Z` : '' }
}

const rowViews = computed(() => {
  const x = xScale.value
  const focusSeries = cur.value ? rows.value[cur.value.r]?.values[cur.value.d]?.series : null
  const short = nameClipper(rows.value.map((r) => catText(r.key)), labelW.value, { size: 11 })
  return rows.value.map((row, ri) => {
    const isCur = !!cur.value && cur.value.r === ri
    const selected = !!selRow.value && selRow.value.key === row.key
    const d = pair.value ? dotDiff(row, pair.value) : null
    return {
      row,
      diff: d ? diffArrow(x(d.from), x(d.to), rowY(ri), d.diff) : null,
      diffText: pair.value ? diffCell(row) : '',
      diffColor: d ? diffColor(d.diff) : chartTheme.textMuted,
      y: rowY(ri),
      label: short(catText(row.key)),
      x0: row.min === null ? null : x(row.min),
      x1: row.max === null ? null : x(row.max),
      selected,
      dim: !!selRow.value && !selected && !isCur,
      dots: row.values.map((v, di) => ({
        v,
        x: x(v.value),
        color: colorOf(v.seriesIndex),
        strong: isCur && cur.value!.d === di,
        beyond: limitOn.value && isDotBeyond(v.value, props.reference as number, props.limitSide as DotLimitSide),
        dim: legendHover.value
          ? v.series !== legendHover.value
          : (!!focusSeries && !isCur && v.series !== focusSeries) || (!!pair.value && !isCur && !pair.value.includes(v.series)),
      })),
    }
  })
})

function dotEvent(r: number, d: number): DotPlotDotEvent | null {
  const row = rows.value[r]
  const v = row?.values[d]
  if (!row || !v) return null
  return { category: row.key, series: v.series, label: v.label, value: v.value, range: row.range, datum: row.datum }
}
const tooltipData = computed(() => (cur.value ? dotEvent(cur.value.r, cur.value.d) : null))
const tooltipRows = computed(() => {
  if (!cur.value) return []
  return [...(rows.value[cur.value.r]?.values ?? [])].reverse().map((v) => ({ ...v, color: colorOf(v.seriesIndex) }))
})
const tooltipDiff = computed(() => {
  const row = cur.value && rows.value[cur.value.r]
  const d = row && pair.value ? dotDiff(row, pair.value) : null
  return d && pair.value ? { text: t.value.diffText(seriesLabel(pair.value[0]), seriesLabel(pair.value[1]), signed(d.diff)), color: diffColor(d.diff) } : null
})
const vTip = useTooltipFit()
useKeepFocus()
const tooltipStyle = computed(() => {
  if (!cur.value) return {}
  const rv = rowViews.value[cur.value.r]
  const dot = rv?.dots[cur.value.d]
  if (!rv || !dot) return {}
  return tooltipPlacement(dot.x, rv.y, svgWidth.value, svgHeight.value)
})

function show(r: number, d: number): void {
  const e = dotEvent(r, d)
  if (!e) return
  if (cur.value?.r === r && cur.value.d === d) return
  activeRow.value = r
  activeDot.value = d
  tooltipVisible.value = true
  liveText.value = t.value.dotText(catText(e.category), e.label, withUnit(fmt(e.value)))
  emit('dot-hover', e)
}
/** 滑到列的空白處：顯示最大的那個點 */
function onRowEnter(r: number): void {
  const n = rows.value[r]?.values.length ?? 0
  if (!n || cur.value?.r === r) return
  show(r, n - 1)
}
function clearHover(): void {
  if (!tooltipVisible.value) return
  tooltipVisible.value = false
  emit('dot-hover', null)
}

function setSelected(c: string | null): void {
  picked.value = c
  if (c === null) liveText.value = t.value.cleared
}
function toggleSelect(r: number): void {
  const row = rows.value[r]
  if (!row) return
  emit('row-click', row)
  const was = selRow.value?.key === row.key
  picked.value = was ? null : row.key
  liveText.value = `${catText(row.key)}${t.value.separator}${was ? t.value.unselected : t.value.isSelected}`
}
function toggleSeries(key: string): void {
  const next = new Set(hidden.value)
  const label = allSeries.value.find((s) => s.key === key)?.label ?? key
  if (next.has(key)) next.delete(key)
  else {
    if (allSeries.value.length - next.size <= 1) return
    next.add(key)
  }
  legendHover.value = null
  hiddenKeys.value = allSeries.value.map((s) => s.key).filter((k) => next.has(k))
  liveText.value = next.has(key) ? t.value.hiddenText(label) : t.value.shownText(label)
}

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const l = rows.value
  if (!l.length) return
  const moves: Record<string, DotMove> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Home: 'first', End: 'last' }
  const k = event.key
  if (k in moves) {
    event.preventDefault()
    if (!cur.value) {
      const r = Math.max(0, l.findIndex((x) => x.values.length))
      show(r, Math.max(0, l[r].values.length - 1))
      return
    }
    const n = dotStep(l, cur.value.r, cur.value.d, moves[k])
    show(n.r, n.d)
    return
  }
  if ((k === 'Enter' || k === ' ') && cur.value) {
    event.preventDefault()
    toggleSelect(cur.value.r)
    return
  }
  if (k === 'Escape' && tooltipVisible.value) {
    event.preventDefault()
    clearHover()
  }
}

const ariaLabel = computed(() => {
  const name = props.title || t.value.title
  const w = widest.value
  return `${t.value.summary(name, rows.value.length, visibleSeries.value.length, w ? catText(w.key) : '', w ? withUnit(fmt(w.range)) : '')}${t.value.keyHint}`
})

defineExpose({
  /** 整理後的列（含最小、最大、差距） */
  rows: () => rows.value,
  /** 數值軸範圍 */
  domain: () => xDomain.value,
  /** 比較兩個系列 [起點, 終點]；null 取消 */
  setCompare,
})
</script>

<style scoped>
.dp-svg {
  overflow: visible;
  outline: none;
}

.dp-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

.dp-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .dp-link:hover {
    text-decoration: underline;
  }
}

.dp-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
