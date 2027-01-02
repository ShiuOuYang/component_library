<template>
  <div
    ref="containerRef"
    class="enterprise-heatmap"
    :class="{ 'is-auto-resize': autoResize }"
    :style="autoResize ? { width: '100%', height: '100%' } : { width: width + 'px', height: height + 'px' }"
    @keydown="onKeydown"
    @focusin="onFocusIn"
    @focusout="onFocusOut"
  >
    <!-- 焦點事件掛在外層：svg 自己掛的話，Chrome 會讓整張 svg 也能取得焦點，點一下就多一圈外框 -->
    <svg
      ref="svgRef"
      :width="effectiveWidth"
      :height="effectiveHeight"
      :class="{ 'is-selectable': selectable && cells.length, 'touch-pan-y touch-pinch-zoom': !enableBrush }"
      role="group"
      :aria-label="svgAriaLabel"
      @mousemove="onMove"
      @mouseleave="clearHover"
      @pointermove="onTouchMove"
      @click="onClick"
    >
      <defs>
        <clipPath :id="`clip-${chartId}`">
          <rect :width="chartWidth" :height="chartHeight" />
        </clipPath>
        <!-- 色階圖例用一個漸層，不用上百個 rect；直的由下往上變大 -->
        <linearGradient v-if="legend" :id="`legend-gradient-${chartId}`" x1="0" :y1="legend.vertical ? 1 : 0" :x2="legend.vertical ? 0 : 1" y2="0">
          <stop v-for="stop in gradientStops" :key="stop.offset" :offset="`${stop.offset}%`" :stop-color="stop.color" />
        </linearGradient>
      </defs>

      <g ref="plotRef" :transform="`translate(${plotMargin.left}, ${plotMargin.top})`">
        <g :clip-path="`url(#clip-${chartId})`">
          <g ref="cellLayerRef" class="cell-layer"></g>
          <g ref="valueLayerRef" class="value-layer" aria-hidden="true"></g>
          <!-- 強調整列、整欄：把其他地方蓋淡，不必一格一格改透明度 -->
          <g v-if="veils.length" class="hm-veil" data-export-ignore aria-hidden="true">
            <rect v-for="(r, i) in veils" :key="i" :x="r.x" :y="r.y" :width="r.width" :height="r.height" />
          </g>
          <!-- 框選層在最上面才接得到拖曳 -->
          <g v-if="enableBrush && cells.length" ref="brushLayerRef" class="brush-layer"></g>
        </g>

        <!-- 外框畫在所有格子上面：畫在格子自己的邊框上，格子之間沒有間距時會被旁邊的蓋掉一半。底下墊一圈底色，深色、淺色的格子上都看得到 -->
        <g class="hm-rings" aria-hidden="true">
          <g ref="haloLayerRef" class="hm-halo"></g>
          <g ref="ringLayerRef" class="hm-ring" data-selected-rings></g>
          <g v-if="rings.active" data-active-ring data-export-ignore>
            <rect class="hm-halo" v-bind="rings.active" />
            <rect class="hm-ring" v-bind="rings.active" />
          </g>
          <g v-if="rings.focus" data-focus-ring data-export-ignore>
            <rect class="hm-halo" v-bind="rings.focus" />
            <rect class="hm-ring is-focus" v-bind="rings.focus" />
          </g>
        </g>

        <g ref="xAxisRef" :transform="`translate(0, ${chartHeight})`" class="x-axis"></g>
        <g ref="yAxisRef" class="y-axis"></g>
        <g v-if="cells.length" aria-hidden="true">
          <text v-if="xTitle" class="axis-label" :x="chartWidth / 2" :y="chartHeight + frame.titleY" data-axis-title="x">
            {{ xTitle.text }}<title v-if="xTitle.full">{{ xTitle.full }}</title>
          </text>
          <text v-if="yTitle" class="axis-label" transform="rotate(-90)" :x="-chartHeight / 2" :y="-yTitle.offset" data-axis-title="y">
            {{ yTitle.text }}<title v-if="yTitle.full">{{ yTitle.full }}</title>
          </text>
        </g>

        <!-- 色階圖例 -->
        <g v-if="legend" class="color-legend" aria-hidden="true">
          <text v-if="legend.title" class="hm-legend-title" :x="legend.title.x" :y="legend.title.y" data-legend-title>
            {{ legend.title.text }}<title v-if="legend.title.full">{{ legend.title.full }}</title>
          </text>
          <rect data-legend-bar :x="legend.x" :y="legend.y" :width="legend.width" :height="legend.height" rx="2" :style="{ fill: `url(#legend-gradient-${chartId})` }" />
          <g v-for="tick in legend.ticks" :key="tick.at" :transform="`translate(${tick.x}, ${tick.y})`" data-legend-tick>
            <line :x2="legend.vertical ? 4 : 0" :y2="legend.vertical ? 0 : 4" />
            <text :x="legend.vertical ? 7 : 0" :y="legend.vertical ? 0 : 7" :dy="legend.vertical ? '.32em' : '.71em'" :text-anchor="legend.vertical ? 'start' : 'middle'">{{ tick.text }}</text>
          </g>
          <!-- 指到的格子在色階上的哪裡 -->
          <path v-if="legendMarker" class="hm-marker" :d="legendMarker" data-legend-marker data-export-ignore />
        </g>

        <g class="title-layer" aria-hidden="true">
          <text v-if="heading.title" class="chart-title" :x="heading.title.x" :y="heading.title.y" :text-anchor="heading.title.anchor">
            {{ heading.title.text }}<title v-if="heading.title.full">{{ heading.title.full }}</title>
          </text>
        </g>
      </g>
    </svg>

    <p v-if="!cells.length && emptyLabel" class="hm-empty text-sm text-content-tertiary" data-empty>{{ emptyLabel }}</p>

    <!-- 選取統計與重設縮放 -->
    <div v-if="hasSelection || view.zoomed" class="absolute right-2 z-20 flex max-w-[calc(100%-1rem)] items-center gap-2" :style="{ top: `${heading.boxTop}px` }" data-corner data-export-ignore>
      <div
        v-if="hasSelection"
        data-heatmap-selection
        class="flex min-w-0 items-center gap-2 rounded-md border border-stroke-light bg-surface-primary/90 text-content-primary px-2 py-1 text-xs shadow-sm backdrop-blur"
      >
        <span class="shrink-0 font-medium text-content-primary" data-selection-count>{{ i18n.heatmap.selectedCount(selectedLocal.length) }}</span>
        <span class="truncate tabular-nums text-content-secondary" :title="cornerBox.stats === statsText ? undefined : statsText" data-selection-stats>{{ cornerBox.stats }}</span>
        <button type="button" class="hm-link touch-target" data-export-ignore data-clear-selection @click="onClearClick">{{ i18n.heatmap.clearSelection }}</button>
      </div>
      <!-- 與 StatusScatterMap、分面圖同一個文字與樣式 -->
      <button
        v-if="view.zoomed"
        type="button"
        data-export-ignore data-reset-zoom
        class="shrink-0 rounded-md border border-stroke-light bg-surface-primary/80 px-2.5 py-1 text-xs text-content-secondary shadow-sm backdrop-blur hover:bg-surface-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target-sm"
        @click="onResetClick"
      >
        {{ i18n.chart.resetZoom }}
      </button>
    </div>
    <span class="sr-only" aria-live="polite" data-selection-announce>{{ liveText }}</span>

    <!-- 提示框：可用插槽換成自己的；沒有插槽、也沒有自己監聽 tooltip-show 時顯示內建的 -->
    <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible" :position="tooltipPosition">
      <div
        v-if="tooltipBox && usesBuiltIn()"
        v-tip
        class="pointer-events-none absolute z-30 min-w-32 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
        role="tooltip"
        :style="tooltipBox.style"
        data-tooltip
        data-export-ignore
      >
        <div class="max-w-60 whitespace-normal break-words font-medium text-content-primary" data-tooltip-x>{{ tooltipBox.title }}</div>
        <div v-for="row in tooltipBox.rows" :key="row.label" class="flex items-baseline gap-1.5 tabular-nums" data-tooltip-row>
          <span v-if="row.color" class="inline-block size-2 shrink-0 rounded-sm" :style="{ background: row.color }" aria-hidden="true"></span>
          <span class="max-w-40 whitespace-normal break-words text-content-secondary">{{ row.label }}</span>
          <span class="ml-auto max-w-56 whitespace-normal break-words pl-3 text-right text-content-primary">{{ row.text }}</span>
        </div>
        <div v-if="tooltipBox.note" class="text-content-tertiary" data-tooltip-note>{{ tooltipBox.note }}</div>
      </div>
    </slot>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, useId, watch, watchEffect } from 'vue'
import * as d3 from 'd3'
import { useLocale } from '../shared/config'
import { chartTheme } from './chartTheme'
import type { ChartMargin, TooltipPosition } from './types/chart.types'
import { useAutoResize } from './composables/useAutoResize'
import { isFocused, keepFocus, useKeepFocus } from './composables/useKeepFocus'
import { useOwnTooltip } from './composables/useOwnTooltip'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { animate, animateAxis, createMotion } from './utils/animate'
import { brushBox, brushPoint, isPageScroll, letPageScroll, type BrushSource } from './utils/brushGesture'
import { TICK_OFFSET, axisSpace, bandFrame, bandTicks, fitTickCount, fitTicks, labelRoom, tiltTickText, widestTick } from './utils/axisLabels'
import { estimateTextWidth, fitLabel, readableTextColor } from './utils/chartText'
import { placeTitle } from './utils/chartTitle'
import { bucketHeatmap, heatmapColorScale, heatmapExtent, readCategory, type HeatmapAggregate } from './utils/heatmapData'
import { heatmapCellKey, summarizeHeatmapCells, type HeatmapCellRef, type HeatmapSelectionStats } from './utils/heatmapSelection'
import { sortCategoryLabels } from './utils/sortCategories'
import { slideNames, zoomFactor, zoomNames } from './utils/keyZoom'
import { isKeyboardFocus } from './utils/keyboardFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { spanDecimals } from './utils/numberText'
import { isImeKey, isShortcut } from '../shared/typing'

/**
 * EnterpriseHeatmap —— 熱力圖
 *
 * 格子、數值與座標軸由 D3 畫（資料改變時有過渡動畫）；標題、圖例、外框、提示框是樣板。
 * 滑過、點擊用座標換算是哪一格，不靠格子自己收事件：框選層蓋在上面、換成自訂畫法時都一樣可以用。
 */

// === 型別 ===

/** 熱力圖的一列資料；欄位名稱由 xField / yField / valueField 指定 */
export type HeatmapDatum = Record<string, unknown>

/** 色階圖例的擺放位置 */
export type ColorLegendPosition = 'right' | 'bottom'

/**
 * 滑過時強調的範圍，其他地方變淡。
 * cell 只框出那一格；row / column 強調整列或整欄；both 是十字
 */
export type HighlightMode = 'cell' | 'row' | 'column' | 'both'

/** 色階函式：吃數值、回傳顏色字串 */
export type HeatmapColorScale = (value: d3.NumberValue) => string

/**
 * 一格。
 * value 為 null 代表該 x/y 組合沒有資料（由 showMissingValues 決定是否畫出）
 */
export interface HeatmapCell {
  x: string
  y: string
  value: number | null
  /** 這一格的資料；沒有資料、或由好幾列合併出來時沒有 */
  rawData?: HeatmapDatum
  /** 落在這一格的每一列 */
  rows?: HeatmapDatum[]
}

/** linearGradient 的一個色階停點 */
export interface GradientStop {
  offset: number
  color: string
}

/** 每一格畫在哪裡（繪圖區座標），給自訂畫法用 */
export interface HeatmapCellLayout {
  /** 左上角 */
  x: (cell: HeatmapCell) => number
  y: (cell: HeatmapCell) => number
  /** 扣掉 cellPadding 後的大小 */
  width: number
  height: number
}

/** 企業級擴展點：接手單元格的繪製 */
export interface HeatmapCustomRenderers {
  /** 圖形的 class 用 heatmap-cell 時，鍵盤操作、朗讀的文字也會套上去 */
  cell?: (
    selection: d3.Selection<d3.BaseType, HeatmapCell, SVGGElement, unknown>,
    data: HeatmapCell[],
    colorScale: HeatmapColorScale,
    layout: HeatmapCellLayout
  ) => void
}

interface EnterpriseHeatmapProps {
  // === 基礎配置 ===
  width?: number
  height?: number
  /** 啟用自動響應容器大小 */
  autoResize?: boolean
  /** ResizeObserver 防抖延遲（毫秒） */
  debounceDelay?: number
  /** 四周留白；沒給的那幾邊依標題、刻度文字、圖例的大小決定。下方的圖例不算在 bottom 裡 */
  margin?: Partial<ChartMargin>

  // === 數據配置 ===
  /**
   * 熱力圖資料，每列一個單元格。
   * 例：[{ x: 'A', y: 'Product1', value: 23.5 }, …]
   */
  data: HeatmapDatum[]
  /** 同一格有好幾列時怎麼合併；預設用最後一列。count 是筆數，不看數值 */
  aggregate?: HeatmapAggregate

  // === 欄位映射（支援靈活的數據結構） ===
  xField?: string
  yField?: string
  valueField?: string

  // === X 軸配置 ===
  /** 自訂 X 軸順序；null 則由資料推算（文字裡的數字照大小排） */
  xDomain?: Array<string | number> | null
  xAxisLabel?: string
  xAxisFormat?: ((value: string) => string) | null
  /** 刻度文字的角度；沒給時放得下就放平，放不下轉 -45 度 */
  xAxisAngle?: number

  // === Y 軸配置 ===
  /** 自訂 Y 軸順序；null 則由資料推算（文字裡的數字照大小排） */
  yDomain?: Array<string | number> | null
  yAxisLabel?: string
  yAxisFormat?: ((value: string) => string) | null

  // === 色階配置 ===
  /** D3 內建色階名稱，例如 interpolateRdYlGn / interpolateViridis */
  colorScheme?: string
  /** 自訂色階顏色，至少兩個；有指定時優先於 colorScheme */
  colorRange?: string[] | null
  /** 數值範圍 [min, max]；null 則自動計算。超出範圍的用兩端的顏色 */
  valueDomain?: [number, number] | null
  /** 反轉色階（高值 → 冷色，低值 → 暖色） */
  reverseColorScale?: boolean

  // === 單元格配置 ===
  cellPadding?: number
  cellBorderRadius?: number
  cellBorderWidth?: number
  cellBorderColor?: string
  /** 在單元格內顯示數值；格子太小、字會小到看不清楚時不顯示 */
  showCellValues?: boolean
  /** 數值的寫法（格子、提示框、選取統計）；預設千分位、小數 1 位，筆數為整數 */
  cellValueFormat?: (value: number) => string

  // === 視覺配置 ===
  title?: string
  showColorLegend?: boolean
  /** 圖例放右邊還是下面；沒給時放右邊，圖很窄（不到 480px）又夠高就放下面 */
  colorLegendPosition?: ColorLegendPosition
  /** 圖例的標題，也是提示框裡數值的名稱；預設依語系，給空字串就不顯示標題 */
  colorLegendTitle?: string
  /** 圖例刻度的寫法 */
  colorLegendFormat?: ((value: number) => string) | null
  animationDuration?: number
  /** 沒有資料時的文字；預設依語系，給空字串就不顯示 */
  emptyText?: string

  // === 互動配置 ===
  /** 啟用框選縮放 */
  enableBrush?: boolean
  /**
   * 內建提示框。沒給時：用了 tooltip 插槽或監聽 tooltip-show 就不顯示，其他情況顯示。
   * 關閉時也不會發出 tooltip-show
   */
  enableTooltip?: boolean
  highlightMode?: HighlightMode
  /** 點格子（或 Enter）選取／取消，可複選；點座標軸上的名稱選整欄、整列。右上角顯示合計、平均、最小、最大 */
  selectable?: boolean
  /** v-model:selected：選取的格子（x、y 類別） */
  selected?: HeatmapCellRef[]

  // === 遺漏值處理 ===
  /** 無數據單元格的顏色 */
  missingValueColor?: string
  /** 是否畫出無數據的單元格 */
  showMissingValues?: boolean

  /** 企業級擴展點：允許完全自定義渲染邏輯 */
  customRenderers?: HeatmapCustomRenderers
}

/** cell-click、cell-hover 帶的內容 */
export interface HeatmapCellDetail {
  /** 這一格的資料列；沒有資料、或由好幾列合併時是這一格（HeatmapCell） */
  data: HeatmapDatum | HeatmapCell
  /** 哪一格、多少；欄位叫什麼名稱都一樣 */
  x: string
  y: string
  value: number | null
  /** 落在這一格的每一列 */
  rows: HeatmapDatum[]
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const props = withDefaults(defineProps<EnterpriseHeatmapProps>(), {
  width: 800,
  height: 600,
  autoResize: false,
  debounceDelay: 150,
  margin: undefined,

  aggregate: 'last',

  xField: 'x',
  yField: 'y',
  valueField: 'value',

  xDomain: null,
  xAxisLabel: '',
  xAxisFormat: null,
  xAxisAngle: undefined,

  yDomain: null,
  yAxisLabel: '',
  yAxisFormat: null,

  colorScheme: 'interpolateRdYlGn',
  colorRange: null,
  valueDomain: null,
  reverseColorScale: false,

  cellPadding: 2,
  cellBorderRadius: 2,
  cellBorderWidth: 1,
  // 單元格之間的縫隙用圖表底色（深色模式下不是一格格白框）
  cellBorderColor: chartTheme.surface,
  showCellValues: false,
  cellValueFormat: undefined,

  title: '',
  showColorLegend: true,
  colorLegendPosition: undefined,
  colorLegendTitle: undefined,
  colorLegendFormat: null,
  animationDuration: 500,
  emptyText: undefined,

  enableBrush: true,
  enableTooltip: undefined,
  highlightMode: 'cell',
  selectable: false,
  selected: () => [],

  missingValueColor: chartTheme.grid,
  showMissingValues: true,

  customRenderers: () => ({}),
})

const emit = defineEmits<{
  /** 點一格，或在格子上按 Enter、空白鍵 */
  'cell-click': [payload: { event: MouseEvent | KeyboardEvent } & HeatmapCellDetail]
  /** 選取的格子改變（selectable 時；點擊、Enter、Esc、清除選取） */
  'update:selected': [cells: HeatmapCellRef[]]
  /** 滑到一格 */
  'cell-hover': [payload: { event: MouseEvent; clientX: number; clientY: number } & HeatmapCellDetail]
  /** 滑到一格，或用鍵盤移到格子上 */
  'tooltip-show': [payload: { data: HeatmapDatum; position: TooltipPosition }]
  'tooltip-hide': []
  /** 第一次畫完（只發一次，與 DualAxisComboChart 一致） */
  'chart-ready': []
  /** 每次畫完（資料、尺寸、範圍改變後的重畫都會發） */
  'chart-rendered': []
  'chart-resize': [size: { width: number; height: number }]
  /** 框選縮放後看得到的範圍 */
  'selection-change': [payload: { xDomain: string[]; yDomain: string[] }]
  'zoom-reset': []
}>()
useKeepFocus()

// === Refs ===
const containerRef = ref<HTMLDivElement | null>(null)
const svgRef = ref<SVGSVGElement | null>(null)
const plotRef = ref<SVGGElement | null>(null)
const cellLayerRef = ref<SVGGElement | null>(null)
const valueLayerRef = ref<SVGGElement | null>(null)
const haloLayerRef = ref<SVGGElement | null>(null)
const ringLayerRef = ref<SVGGElement | null>(null)
const brushLayerRef = ref<SVGGElement | null>(null)
const xAxisRef = ref<SVGGElement | null>(null)
const yAxisRef = ref<SVGGElement | null>(null)

// useId：SSR 與用戶端一致（原本 Math.random() 會造成 hydration 不一致）
const chartId = `heatmap-${useId()}`

const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (size) => emit('chart-resize', size))

// === 資料 ===

const keyOf = (c: { x: string; y: string }): string => heatmapCellKey(c.x, c.y)

/** 依 x、y 分格，同一格的好幾列合併成一個數值 */
const buckets = computed(() => bucketHeatmap(props.data, { x: props.xField, y: props.yField, value: props.valueField }, props.aggregate))

/** 全部的類別；沒指定時照名稱排，文字裡的數字照大小 */
const domainOf = (given: Array<string | number> | null, field: string): string[] =>
  given ? [...new Set(given.map(String))] : sortCategoryLabels([...new Set(props.data.map((d) => readCategory(d, field)))])
const allX = computed(() => domainOf(props.xDomain, props.xField))
const allY = computed(() => domainOf(props.yDomain, props.yField))

/** 框選縮放留下的類別 */
const zoom = shallowRef<{ x: string[]; y: string[] } | null>(null)
/** 目前畫出來的類別。🔧 資料換掉、框到的類別一個都不剩時畫全部，不然會是一張空的圖 */
const view = computed(() => {
  const keep = (all: string[], picked: string[] | undefined) => {
    const set = new Set(picked)
    return all.filter((v) => set.has(v))
  }
  const x = keep(allX.value, zoom.value?.x)
  const y = keep(allY.value, zoom.value?.y)
  return x.length && y.length ? { x, y, zoomed: true } : { x: allX.value, y: allY.value, zoomed: false }
})

const cells = computed<HeatmapCell[]>(() => {
  const list: HeatmapCell[] = []
  for (const x of view.value.x) {
    for (const y of view.value.y) {
      const bucket = buckets.value.get(heatmapCellKey(x, y))
      const value = bucket?.value ?? null
      if (value === null && !props.showMissingValues) continue
      const rows = bucket?.rows ?? []
      // 好幾列合併、或算筆數時，沒有哪一列能代表這一格
      const own = props.aggregate === 'last' || (rows.length === 1 && props.aggregate !== 'count')
      list.push({ x, y, value, rows, rawData: own ? rows[rows.length - 1] : undefined })
    }
  }
  return list
})
const cellMap = computed(() => new Map(cells.value.map((c) => [keyOf(c), c])))

// === 文字 ===

const xText = (v: string): string => String((props.xAxisFormat ? props.xAxisFormat(v) : v) ?? '')
const yText = (v: string): string => String((props.yAxisFormat ? props.yAxisFormat(v) : v) ?? '')

const countFormat = d3.format(',')
/** 一位小數；數值的範圍不到 1 時（0.012～0.035）多留幾位 */
const decimalFormat = computed(() => {
  const [lo, hi] = valueRange.value ?? [0, 1]
  return d3.format(`,.${Math.max(1, spanDecimals(hi - lo) - 1)}f`)
})
const formatValue = (v: number): string => String((props.cellValueFormat ?? (props.aggregate === 'count' ? countFormat : decimalFormat.value))(v) ?? '')
const valueText = (c: HeatmapCell): string => (c.value === null ? i18n.value.heatmap.noValue : formatValue(c.value))
const legendTitle = computed(() => props.colorLegendTitle ?? i18n.value.heatmap.value)
const emptyLabel = computed(() => props.emptyText ?? i18n.value.chart.noData)

const svgAriaLabel = computed(() => {
  const name = props.title || i18n.value.heatmap.title
  if (!cells.value.length) return i18n.value.chart.empty(name)
  const text = i18n.value.heatmap.ariaLabel(name, view.value.x.length, view.value.y.length)
  return props.enableBrush ? text + i18n.value.chart.clauseSeparator + i18n.value.chart.zoomKeys : text
})

// === 色階 ===

/** 數值範圍；一個數值都沒有時為 null。縮放時不變，顏色才能前後比較 */
const valueRange = computed(() => props.valueDomain ?? heatmapExtent([...buckets.value.values()].map((b) => b.value)))
const scale = computed(() =>
  heatmapColorScale({ domain: valueRange.value ?? [0, 1], scheme: props.colorScheme, range: props.colorRange, reverse: props.reverseColorScale })
)
const gradientStops = computed<GradientStop[]>(() => scale.value.stops)
const fillOf = (c: HeatmapCell): string => (c.value === null ? props.missingValueColor : scale.value.color(c.value))

// === 留白與圖例 ===

const LEGEND_FONT = 11
const LEGEND_TITLE_FONT = 12
/** 右邊的圖例：離繪圖區多遠（要放得下指出數值的三角形）、色階多寬、刻度線與文字的間隔 */
const LEGEND_GAP = 16
const LEGEND_BAR = 14
const LEGEND_TICK = 7
/** 下面的圖例佔多高：三角形、色階 10、刻度文字 */
const LEGEND_BLOCK = 36
/** 圖比這個窄時，圖例放右邊會把格子擠得很小；比這個矮時，放下面也一樣 */
const LEGEND_MIN_WIDTH = 480
const LEGEND_MIN_HEIGHT = 240
/** 一列矮於這麼高時，隔幾列標一個名稱 */
const ROW_LABEL = 14
/** Y 軸標題佔的寬度 */
const Y_TITLE = 20

const legendSide = computed<ColorLegendPosition | null>(() => {
  if (!props.showColorLegend || !valueRange.value || !cells.value.length) return null
  if (props.colorLegendPosition) return props.colorLegendPosition
  // 自己給了右邊的留白，就是要放在右邊
  const below = effectiveWidth.value < LEGEND_MIN_WIDTH && effectiveHeight.value >= LEGEND_MIN_HEIGHT && props.margin?.right === undefined
  return below ? 'bottom' : 'right'
})
const legendFormat = (count: number): ((v: number) => string) => {
  const format = props.colorLegendFormat ?? d3.scaleLinear(valueRange.value ?? [0, 1], [0, 1]).tickFormat(count)
  return (v) => String(format(v) ?? '')
}
/** 右邊的圖例要多寬：刻度文字用最多的刻度數來量，實際畫的只會更少 */
const legendWidth = computed(() => {
  const ticks = d3.ticks(...(valueRange.value ?? [0, 1]), 5).map(legendFormat(5))
  const widest = ticks.reduce((m, t) => Math.max(m, estimateTextWidth(t, LEGEND_FONT)), 0)
  return Math.ceil(LEGEND_GAP + Math.max(LEGEND_BAR + LEGEND_TICK + widest, Math.min(84, estimateTextWidth(legendTitle.value, LEGEND_TITLE_FONT))) + 6)
})

/** Y 刻度文字最多多寬，太長的截短：留寬度給格子。看全部的類別，縮放前後繪圖區才不會左右移動 */
const yLabels = computed(() => {
  const widest = widestTick(allY.value.map(yText))
  const given = props.margin?.left
  const free = given === undefined ? Math.max(40, Math.min(180, effectiveWidth.value * 0.3)) : given - TICK_OFFSET - (props.yAxisLabel ? Y_TITLE : 0) - 2
  const { room, slack } = labelRoom(free, widest, given !== undefined)
  return { room, slack, width: Math.min(room, widest) }
})

const frame = computed(() =>
  bandFrame({
    width: effectiveWidth.value,
    height: effectiveHeight.value,
    texts: view.value.x.map(xText),
    angle: props.xAxisAngle,
    title: !!props.xAxisLabel,
    left: axisSpace(yLabels.value.width, !!props.yAxisLabel),
    right: legendSide.value === 'right' ? legendWidth.value : 16,
    margin: props.margin,
  })
)
const plotMargin = computed<ChartMargin>(() => ({
  // 沒有標題時，選取統計、重設縮放也要有地方放
  top: props.margin?.top ?? (props.title ? 60 : props.enableBrush || props.selectable ? 40 : 16),
  right: frame.value.right,
  // 🔧 圖例放下面時從繪圖區讓出高度：原本是把 svg 加高 40px，會超出容器、蓋到下面的東西
  bottom: frame.value.bottom + (legendSide.value === 'bottom' ? LEGEND_BLOCK : 0),
  left: frame.value.left,
}))
const chartWidth = computed(() => Math.max(0, effectiveWidth.value - plotMargin.value.left - plotMargin.value.right))
const chartHeight = computed(() => Math.max(0, effectiveHeight.value - plotMargin.value.top - plotMargin.value.bottom))

// === 每一格的位置 ===

const xScale = computed(() => d3.scaleBand<string>().domain(view.value.x).range([0, chartWidth.value]).padding(0))
const yScale = computed(() => d3.scaleBand<string>().domain(view.value.y).range([0, chartHeight.value]).padding(0))
/** 🔧 格子小於這麼寬時，間距、邊框、圓角跟著縮小：原本格子只剩 3px 時，整格都被底色的邊框蓋掉，圖是空的 */
const FULL_SIZE = 12
const cellStyle = computed(() => {
  const k = Math.min(1, Math.min(xScale.value.bandwidth(), yScale.value.bandwidth()) / FULL_SIZE)
  return { padding: props.cellPadding * k, border: props.cellBorderWidth * k, radius: props.cellBorderRadius * k }
})
const layout = computed<HeatmapCellLayout>(() => {
  const pad = cellStyle.value.padding
  const [xs, ys] = [xScale.value, yScale.value]
  return {
    x: (c) => (xs(c.x) ?? 0) + pad / 2,
    y: (c) => (ys(c.y) ?? 0) + pad / 2,
    width: Math.max(0, xs.bandwidth() - pad),
    height: Math.max(0, ys.bandwidth() - pad),
  }
})

/** 圖例：色階、刻度與標題放哪裡 */
const legend = computed(() => {
  const side = legendSide.value
  const domain = valueRange.value
  if (!side || !domain) return null
  const name = legendTitle.value
  const [W, H] = [chartWidth.value, chartHeight.value]
  if (side === 'right') {
    const head = name ? 20 : 0
    const height = Math.max(24, Math.min(200, H - head))
    const x = W + LEGEND_GAP
    const y = (H - head - height) / 2 + head
    // 🔧 大的在上面，跟一般直的數值軸同一個方向（原本是倒過來的）
    const at = d3.scaleLinear(domain, [y + height, y])
    const count = Math.max(2, Math.min(5, Math.floor(height / 28)))
    const format = legendFormat(count)
    const title = fitLabel(name, plotMargin.value.right - LEGEND_GAP - 2, LEGEND_TITLE_FONT)
    return {
      vertical: true,
      x,
      y,
      width: LEGEND_BAR,
      height,
      at,
      title: title.text ? { ...title, x, y: y - 9 } : null,
      ticks: at.ticks(count).map((v) => ({ at: v, x: x + LEGEND_BAR, y: at(v), text: format(v) })),
    }
  }
  const title = fitLabel(name, W * 0.4, LEGEND_TITLE_FONT)
  const head = title.text ? estimateTextWidth(title.text, LEGEND_TITLE_FONT) + 10 : 0
  const width = Math.max(40, Math.min(260, W - head - 12))
  const x = (W - head - width) / 2 + head
  const y = H + frame.value.bottom + 6
  const at = d3.scaleLinear(domain, [x, x + width])
  const count = fitTickCount(5, (n) => at.ticks(n).map((v) => ({ at: at(v), text: legendFormat(n)(v) })))
  const format = legendFormat(count)
  return {
    vertical: false,
    x,
    y,
    width,
    height: 10,
    at,
    title: title.text ? { ...title, x: x - head, y: y + 9 } : null,
    ticks: at.ticks(count).map((v) => ({ at: v, x: at(v), y: y + 10, text: format(v) })),
  }
})

// === 標題 ===

const AXIS_TITLE_FONT = 14

const xTitle = computed(() => (props.xAxisLabel ? fitLabel(props.xAxisLabel, effectiveWidth.value - 8, AXIS_TITLE_FONT) : null))
const yTitle = computed(() => {
  if (!props.yAxisLabel) return null
  const { left, top, bottom } = plotMargin.value
  // 轉 -90 度：文字往左長，基線離左緣 14
  const offset = Math.min(left, axisSpace(yLabels.value.width, true)) - 14
  return { ...fitLabel(props.yAxisLabel, chartHeight.value + 2 * Math.min(top, bottom) - 8, AXIS_TITLE_FONT), offset }
})

/** 標題，以及右上角的選取統計、重設縮放離頂端多遠：圖窄放不下時排成兩行 */
const heading = computed(() => placeTitle(props.title, effectiveWidth.value, plotMargin.value, cornerBox.value.width))

// === 選取 ===

const normalizeCells = (list: HeatmapCellRef[] | undefined): HeatmapCellRef[] => (list ?? []).map((c) => ({ x: String(c.x), y: String(c.y) }))
const selectedLocal = ref<HeatmapCellRef[]>(normalizeCells(props.selected))
watch(
  () => props.selected,
  (v) => (selectedLocal.value = normalizeCells(v)),
  { deep: true }
)
const selectedKeys = computed(() => new Set(props.selectable ? selectedLocal.value.map(keyOf) : []))
const hasSelection = computed(() => selectedKeys.value.size > 0)
const liveText = ref('')

/** 選取格子的統計；縮放後看不到的也算 */
const selectionStats = computed<HeatmapSelectionStats>(() => summarizeHeatmapCells(selectedLocal.value.map((c) => buckets.value.get(keyOf(c))?.value ?? null)))
const statsText = computed(() => {
  const s = selectionStats.value
  return s.valued ? i18n.value.heatmap.stats(formatValue(s.sum), formatValue(s.mean), formatValue(s.min), formatValue(s.max)) : i18n.value.heatmap.noValueSelected
})

function setSelected(list: HeatmapCellRef[]): void {
  selectedLocal.value = list
  emit('update:selected', list.map((c) => ({ ...c })))
  void nextTick(() => {
    liveText.value = list.length ? `${i18n.value.heatmap.selectedCount(list.length)} ${statsText.value}` : i18n.value.heatmap.cleared
  })
}
/** 選取或取消；有好幾格時（整欄、整列）全部都選了才是取消 */
function toggleCells(list: readonly HeatmapCell[]): void {
  if (!props.selectable || !list.length) return
  const keys = new Set(list.map(keyOf))
  const rest = selectedLocal.value.filter((c) => !keys.has(keyOf(c)))
  const all = list.every((c) => selectedKeys.value.has(keyOf(c)))
  setSelected(all ? rest : [...rest, ...list.map((c) => ({ x: c.x, y: c.y }))])
}
function clearSelection(): void {
  if (selectedLocal.value.length) setSelected([])
}

/** 右上角的選取統計、重設縮放大約多寬：標題要讓開；統計放不下時只留合計與平均 */
const cornerBox = computed(() => {
  const w = (s: string) => estimateTextWidth(s, 12)
  const t = i18n.value.heatmap
  const reset = view.value.zoomed ? w(i18n.value.chart.resetZoom) + 22 : 0
  if (!hasSelection.value) return { width: reset, stats: '' }
  const room = effectiveWidth.value - 16 - (reset ? reset + 8 : 0)
  const fixed = w(t.selectedCount(selectedLocal.value.length)) + w(t.clearSelection) + 42
  const s = selectionStats.value
  const stats = !s.valued || fixed + w(statsText.value) <= room ? statsText.value : t.statsShort(formatValue(s.sum), formatValue(s.mean))
  return { width: Math.min(room, fixed + w(stats)) + (reset ? reset + 8 : 0), stats }
})

// === 滑過、鍵盤與提示框 ===

/** 座標軸上的一個名稱：整欄或整列 */
interface HeatmapLine {
  axis: 'x' | 'y'
  name: string
}

/** 目前指到的格子；資料換掉、格子不見時就沒有指到 */
const activeKey = ref<string | null>(null)
const active = computed(() => (activeKey.value === null ? null : (cellMap.value.get(activeKey.value) ?? null)))
/** 指到座標軸上的名稱 */
const activeLine = shallowRef<HeatmapLine | null>(null)
/** 整張圖只有一個 Tab 停駐點：上次停的格子，其餘用方向鍵 */
const rovingKey = ref<string | null>(null)
const roving = computed(() => (rovingKey.value !== null && cellMap.value.has(rovingKey.value) ? rovingKey.value : cells.value.length ? keyOf(cells.value[0]) : null))
/** 用鍵盤停著的格子（滑鼠點的不畫焦點框） */
const focusedKey = ref<string | null>(null)

const lineCells = (line: HeatmapLine): HeatmapCell[] => cells.value.filter((c) => c[line.axis] === line.name)

const ownTooltip = useOwnTooltip()
/** 用內建的提示框；enableTooltip 明確給 true 時，有監聽 tooltip-show 也照樣顯示 */
const usesBuiltIn = (): boolean => !ownTooltip.hasSlot() && (props.enableTooltip ?? !ownTooltip.listens())

const tooltipPosition = shallowRef<TooltipPosition | null>(null)
const tooltipVisible = computed(() => props.enableTooltip !== false && active.value !== null)
/** 離開後保留最後一筆：自己的提示框要淡出時還有內容 */
const tooltipData = shallowRef<HeatmapDatum | null>(null)
/** 沒有資料、合併出來的格子，用同樣的欄位組一列 */
const datumOf = (c: HeatmapCell): HeatmapDatum => c.rawData ?? { [props.xField]: c.x, [props.yField]: c.y, [props.valueField]: c.value }
const detailOf = (c: HeatmapCell): HeatmapCellDetail => ({ data: c.rawData ?? c, x: c.x, y: c.y, value: c.value, rows: c.rows ?? [] })
watch(active, (now) => {
  if (now) tooltipData.value = datumOf(now)
  // 換了一批資料，指著的格子不見了
  else if (activeKey.value !== null) clearHover()
})

function show(cell: HeatmapCell, position: TooltipPosition, event?: MouseEvent): void {
  tooltipPosition.value = position
  activeLine.value = null
  const key = keyOf(cell)
  if (activeKey.value === key) return
  activeKey.value = key
  if (event) emit('cell-hover', { event, ...detailOf(cell), clientX: event.clientX, clientY: event.clientY })
  if (props.enableTooltip !== false) emit('tooltip-show', { data: datumOf(cell), position })
}
function clearHover(): void {
  activeLine.value = null
  if (activeKey.value === null) return
  activeKey.value = null
  if (props.enableTooltip !== false) emit('tooltip-hide')
}

/** 元素上綁的格子（自訂畫法用 heatmap-cell 這個 class 時也找得到） */
function cellOf(target: EventTarget | null): HeatmapCell | null {
  const el = target instanceof Element ? target.closest('.heatmap-cell') : null
  const bound = el ? (d3.select(el).datum() as HeatmapCell | undefined) : undefined
  return bound ? (cellMap.value.get(keyOf(bound)) ?? null) : null
}
/** 繪圖區座標 → 那一格；格子之間的縫隙也算，滑過去提示框才不會一閃一閃 */
function cellAtPoint([px, py]: [number, number]): HeatmapCell | null {
  const at = (s: d3.ScaleBand<string>, p: number) => (p >= 0 && p < s.range()[1] ? s.domain()[Math.min(s.domain().length - 1, Math.floor(p / s.step()))] : undefined)
  const x = at(xScale.value, px)
  const y = at(yScale.value, py)
  return x === undefined || y === undefined ? null : (cellMap.value.get(heatmapCellKey(x, y)) ?? null)
}
function lineOf(target: EventTarget | null): HeatmapLine | null {
  const tick = target instanceof Element ? target.closest('.tick') : null
  if (!tick) return null
  return { axis: tick.closest('.x-axis') ? 'x' : 'y', name: d3.select<Element, string>(tick).datum() }
}

function positionOf(event: MouseEvent): TooltipPosition {
  const box = containerRef.value?.getBoundingClientRect()
  return { pageX: event.clientX, pageY: event.clientY, containerX: box ? event.clientX - box.left : null, containerY: box ? event.clientY - box.top : null }
}
function onMove(event: MouseEvent): void {
  // 按著拖曳時不讀數
  if (event.buttons) return clearHover()
  const line = lineOf(event.target)
  if (line) {
    if (activeKey.value !== null) clearHover()
    tooltipPosition.value = positionOf(event)
    if (activeLine.value?.axis !== line.axis || activeLine.value.name !== line.name) activeLine.value = line
    return
  }
  const cell = cellOf(event.target) ?? cellAtPoint(d3.pointer(event, plotRef.value))
  if (cell) show(cell, positionOf(event), event)
  else clearHover()
}
const { onPointermove: onTouchMove } = useTouchHover(containerRef, {
  clear: clearHover,
  // 可以框選時，左右滑就是框選
  follow: (event) => {
    if (props.enableBrush) return
    const cell = cellAtPoint(d3.pointer(event, plotRef.value))
    if (cell) show(cell, positionOf(event), event)
    else clearHover()
  },
  data: () => props.data,
})

function clickCell(cell: HeatmapCell, event: MouseEvent | KeyboardEvent): void {
  rovingKey.value = keyOf(cell)
  emit('cell-click', { event, ...detailOf(cell) })
  toggleCells([cell])
}
function onClick(event: MouseEvent): void {
  const line = lineOf(event.target)
  if (line) return toggleCells(lineCells(line))
  // 框選層上點一下由 brush 的 end 處理：手抖拖了 1、2px 也算點一下
  if (event.target instanceof Element && event.target.closest('.brush-layer')) return
  const cell = cellOf(event.target) ?? cellAtPoint(d3.pointer(event, plotRef.value))
  if (cell) clickCell(cell, event)
}

function onFocusIn(event: FocusEvent): void {
  const cell = cellOf(event.target)
  if (!cell) return
  const key = keyOf(cell)
  rovingKey.value = key
  focusedKey.value = isKeyboardFocus(event) ? key : null
  // 用滑鼠點的：提示框已經在游標旁邊了，不要跳走
  if (key !== activeKey.value) show(cell, spotOf(cell))
}
/** 用鍵盤停在一格時提示框放哪裡：格子中間 */
function spotOf(cell: HeatmapCell): TooltipPosition {
  const box = containerRef.value?.getBoundingClientRect()
  const { x, y, width, height } = layout.value
  const cx = plotMargin.value.left + x(cell) + width / 2
  const cy = plotMargin.value.top + y(cell) + height / 2
  return { pageX: (box?.left ?? 0) + cx, pageY: (box?.top ?? 0) + cy, containerX: cx, containerY: cy }
}
function onFocusOut(event: FocusEvent): void {
  focusedKey.value = null
  // 右上角的按鈕失去焦點時，滑鼠指著的格子照樣顯示
  if (cellOf(event.target) && !cellOf(event.relatedTarget)) clearHover()
}
/** 用鍵盤停著的格子不見了（縮放、換資料）：之後又畫出來時不要還有焦點框 */
watch(cellMap, (map) => {
  if (focusedKey.value !== null && !map.has(focusedKey.value)) focusedKey.value = null
})

/** 畫出來的格子，鍵盤與選取狀態用 */
let elements = new Map<string, SVGElement>()
function focusCell(cell: HeatmapCell | null | undefined): void {
  if (!cell) return
  rovingKey.value = keyOf(cell)
  elements.get(keyOf(cell))?.focus()
}

/** 從一格往某個方向找下一格：沒畫出來的（showMissingValues=false）跳過；找不到就不動。放大時畫面外的也算 */
function neighbor(from: HeatmapCell, dx: number, dy: number, start = { x: allX.value.indexOf(from.x) + dx, y: allY.value.indexOf(from.y) + dy }): HeatmapCellRef | null {
  const [xs, ys] = [allX.value, allY.value]
  for (let { x, y } = start; x >= 0 && y >= 0 && x < xs.length && y < ys.length; x += dx, y += dy) {
    if (props.showMissingValues || (buckets.value.get(heatmapCellKey(xs[x], ys[y]))?.value ?? null) !== null) return { x: xs[x], y: ys[y] }
  }
  return null
}

/** 移到一格；在畫面外就平移到剛好看得到它 */
function goTo(to: HeatmapCellRef | null): void {
  if (!to) return
  const { x, y } = view.value
  if (x.includes(to.x) && y.includes(to.y)) return focusCell(cellMap.value.get(keyOf(to)))
  // 按著方向鍵一格一格走：直接到位，不用動畫
  instant = true
  setZoom(slideNames(allX.value, x, to.x), slideNames(allY.value, y, to.y))
  void nextTick(() => focusCell(cellMap.value.get(keyOf(to))))
}

/** 以停著的格子為中心縮放，欄、列一起；看全部時跟按「重設縮放」一樣 */
function zoomBy(k: number, cell: HeatmapCell): void {
  const before = view.value
  const x = zoomNames(allX.value, before.x, cell.x, k, 2)
  const y = zoomNames(allY.value, before.y, cell.y, k, 2)
  if (x || y) {
    if ((x ?? allX.value).length === before.x.length && (y ?? allY.value).length === before.y.length) return
    setZoom(x ?? allX.value, y ?? allY.value)
  } else if (before.zoomed) resetZoom()
  else return
  void nextTick(() => {
    const now = cellMap.value.get(keyOf(cell))
    // 提示框跟著格子走
    if (now && activeKey.value === keyOf(now)) show(now, spotOf(now))
    const { x: xs, y: ys, zoomed } = view.value
    liveText.value = zoomed
      ? i18n.value.heatmap.zoomedTo(xText(xs[0]), xText(xs[xs.length - 1]), yText(ys[0]), yText(ys[ys.length - 1]))
      : i18n.value.chart.zoomedOut
  })
}

/** 鍵盤：方向鍵移動，Home、End 到列頭列尾，Enter、空白鍵選取，C、R 選整欄、整列，＋ − 縮放；Esc 先收提示框，再清除選取，再重設縮放 */
function onKeydown(event: KeyboardEvent): void {
  if (isImeKey(event)) return
  if (event.defaultPrevented || isShortcut(event)) return
  if (event.key === 'Escape') {
    if (tooltipVisible.value || activeLine.value) clearHover()
    else if (hasSelection.value) clearSelection()
    else if (view.value.zoomed) resetZoom()
    else return // 沒有東西可清：交給外層（關閉對話框、結束放大檢視）
    event.preventDefault()
    return
  }
  const cell = cellOf(event.target)
  if (!cell) return
  const k = props.enableBrush ? zoomFactor(event.key) : null
  if (k !== null) {
    event.preventDefault()
    zoomBy(k, cell)
    return
  }
  const row = allY.value.indexOf(cell.y)
  const steps: Record<string, () => HeatmapCellRef | null> = {
    ArrowRight: () => neighbor(cell, 1, 0),
    ArrowLeft: () => neighbor(cell, -1, 0),
    ArrowDown: () => neighbor(cell, 0, 1),
    ArrowUp: () => neighbor(cell, 0, -1),
    Home: () => neighbor(cell, 1, 0, { x: 0, y: row }),
    End: () => neighbor(cell, -1, 0, { x: allX.value.length - 1, y: row }),
  }
  const letter = event.key.toLowerCase()
  if (event.key in steps) goTo(steps[event.key]())
  else if (event.key === 'Enter' || event.key === ' ') clickCell(cell, event)
  else if (props.selectable && letter === 'c') toggleCells(lineCells({ axis: 'x', name: cell.x }))
  else if (props.selectable && letter === 'r') toggleCells(lineCells({ axis: 'y', name: cell.y }))
  else return
  event.preventDefault()
}

/** 按完就不見的按鈕：用鍵盤按的話，焦點回到格子上，不要掉到頁面開頭 */
function backToCell(event: MouseEvent): void {
  if (event.detail === 0) void nextTick(() => focusCell(roving.value === null ? null : cellMap.value.get(roving.value)))
}
function onClearClick(event: MouseEvent): void {
  clearSelection()
  backToCell(event)
}
function onResetClick(event: MouseEvent): void {
  resetZoom()
  backToCell(event)
}

/** 強調整列、整欄時蓋淡的地方：指到座標軸上的名稱時也是 */
const veils = computed(() => {
  const line = activeLine.value
  const cell = active.value
  const mode = props.highlightMode
  const col = line ? (line.axis === 'x' ? line.name : null) : cell && (mode === 'column' || mode === 'both') ? cell.x : null
  const row = line ? (line.axis === 'y' ? line.name : null) : cell && (mode === 'row' || mode === 'both') ? cell.y : null
  if (col === null && row === null) return []
  const [W, H] = [chartWidth.value, chartHeight.value]
  // 留下來的那一段兩側；沒有強調這個方向時整段都要蓋
  const sides = (s: d3.ScaleBand<string>, name: string | null, size: number): [number, number][] => {
    const start = name === null ? undefined : s(name)
    return start === undefined ? [[0, size]] : [[0, start], [start + s.bandwidth(), size]]
  }
  return sides(xScale.value, col, W)
    .flatMap(([x0, x1]) => sides(yScale.value, row, H).map(([y0, y1]) => ({ x: x0, y: y0, width: x1 - x0, height: y1 - y0 })))
    .filter((r) => r.width > 0.5 && r.height > 0.5)
})

/** 指到、用鍵盤停著的格子外面的框 */
const rings = computed(() => {
  const { x, y, width, height } = layout.value
  const box = (c: HeatmapCell | null | undefined) => (c ? { x: x(c), y: y(c), width, height, rx: cellStyle.value.radius } : null)
  return { active: box(active.value), focus: box(focusedKey.value === null ? null : cellMap.value.get(focusedKey.value)) }
})

/** 指到的格子在色階上的哪裡：一個小三角形，超出範圍的停在兩端 */
const legendMarker = computed(() => {
  const l = legend.value
  const value = active.value?.value
  if (!l || value === null || value === undefined) return null
  const at = l.at.copy().clamp(true)(value)
  return l.vertical ? `M${l.x - 2},${at}l-7,-4v8z` : `M${at},${l.y - 1}l-4,-7h8z`
})

const vTip = useTooltipFit()
const tooltipBox = computed(() => {
  const at = tooltipPosition.value
  const line = activeLine.value
  const cell = active.value
  if (!at || at.containerX === null || at.containerY === null || (!line && !cell)) return null
  const t = i18n.value.heatmap
  let title: string
  let rows: { label: string; text: string; color?: string }[]
  let note = ''
  if (line) {
    const list = lineCells(line).filter((c): c is HeatmapCell & { value: number } => c.value !== null)
    const stats = summarizeHeatmapCells(list.map((c) => c.value))
    const { sum, mean, max, min } = i18n.value.chart.facetStats
    // 最大、最小在哪一格
    const where = (v: number) => {
      const c = list.find((d) => d.value === v)
      return c ? t.at(formatValue(v), line.axis === 'x' ? yText(c.y) : xText(c.x)) : formatValue(v)
    }
    title = line.axis === 'x' ? xText(line.name) : yText(line.name)
    rows = list.length
      ? [
          { label: sum, text: formatValue(stats.sum) },
          { label: mean, text: formatValue(stats.mean) },
          { label: max, text: where(stats.max) },
          { label: min, text: where(stats.min) },
        ]
      : [{ label: legendTitle.value || t.value, text: t.noValue }]
  } else {
    title = t.cellTitle(xText(cell!.x), yText(cell!.y))
    rows = [{ label: legendTitle.value || t.value, text: valueText(cell!), color: fillOf(cell!) }]
    // 不是只有一筆時說清楚數值怎麼來的；全部都沒有數值時寫「無資料」就夠了
    const n = cell!.rows?.length ?? 0
    if (n > 1 && props.aggregate !== 'count' && (cell!.value !== null || props.aggregate === 'last')) note = t.merged[props.aggregate](n)
  }
  return {
    title,
    rows,
    note,
    style: tooltipPlacement(at.containerX, at.containerY, effectiveWidth.value, effectiveHeight.value),
  }
})

// === 框選縮放 ===

/** 拖不到這個距離（px）的當作點一下 */
const MIN_DRAG = 6
let dragFrom: [number, number] = [0, 0]

const brush = d3
  .brush<unknown>()
  .on('start', (event: d3.D3BrushEvent<unknown>) => {
    if (event.sourceEvent) dragFrom = brushPoint(event.sourceEvent as BrushSource, plotRef.value)
  })
  // 開始拖了才收提示框；一按下就收，點一下會閃一次
  .on('brush', clearHover)
  .on('end', onBrushEnd)

function onBrushEnd(event: d3.D3BrushEvent<unknown>): void {
  const source = event.sourceEvent as BrushSource | undefined
  // 程式收掉選取框時也會發，沒有來源事件
  if (!source || !brushLayerRef.value) return
  if (event.selection) d3.select(brushLayerRef.value).call(brush.move, null)
  if (isPageScroll(source)) return

  const to = brushPoint(source, plotRef.value)
  const [[x0, y0], [x1, y1]] = brushBox(event.selection as [[number, number], [number, number]] | null, dragFrom, to)
  const wide = x1 - x0 >= MIN_DRAG
  const tall = y1 - y0 >= MIN_DRAG
  if (!wide && !tall) {
    const cell = cellAtPoint(to)
    if (cell) clickCell(cell, source as MouseEvent)
    return
  }
  // 與框選範圍有重疊的都算；只往一個方向拖時，另一個方向不變
  const within = (s: d3.ScaleBand<string>, from: number, end: number) => s.domain().filter((v) => s(v)! + s.bandwidth() > from && s(v)! < end)
  const x = wide ? within(xScale.value, x0, x1) : view.value.x
  const y = tall ? within(yScale.value, y0, y1) : view.value.y
  // 框到全部等於沒有縮放
  if (!x.length || !y.length || (x.length === view.value.x.length && y.length === view.value.y.length)) return
  setZoom(x, y)
}

function setZoom(x: string[], y: string[]): void {
  zoom.value = { x, y }
  emit('selection-change', { xDomain: [...x], yDomain: [...y] })
}

function resetZoom(): void {
  if (!zoom.value) return
  zoom.value = null
  emit('zoom-reset')
}

function renderBrush(): void {
  if (!brushLayerRef.value) return
  brush.extent([[0, 0], [chartWidth.value, chartHeight.value]])
  // 🔧 D3 預設攔住所有觸控，手指從圖上往下滑頁面不會動；上下滑交給瀏覽器捲動，左右拖才是框選
  d3.select(brushLayerRef.value).call(brush).call(letPageScroll)
}

// === 渲染 ===

const motion = createMotion()
/** 格子比這個多時不做動畫：同時動上千個元素會卡 */
const MAX_ANIMATED = 1500

type RectSelection = d3.Selection<SVGRectElement, HeatmapCell, SVGGElement | null, unknown>
const place = (rects: RectSelection): RectSelection => {
  const { x, y, width, height } = layout.value
  return rects.attr('x', x).attr('y', y).attr('width', width).attr('height', height)
}

/** 現在的格子是不是自訂畫法畫的 */
let drawnByCustom = false

function renderCells(ms: number): void {
  const layer = d3.select(cellLayerRef.value as SVGGElement)
  const custom = props.customRenderers.cell
  // 換了畫法：前一種畫的圖形不留下來
  if (!!custom !== drawnByCustom) layer.selectAll('*').remove()
  drawnByCustom = !!custom
  if (custom) {
    custom(layer.selectAll<d3.BaseType, HeatmapCell>('.heatmap-cell').data(cells.value, keyOf), cells.value, scale.value.color, layout.value)
  } else {
    const { padding, border, radius } = cellStyle.value
    const joined = layer
      .selectAll<SVGRectElement, HeatmapCell>('rect.heatmap-cell')
      .data(cells.value, keyOf)
      .join(
        (enter) => place(enter.append('rect').attr('class', 'heatmap-cell') as unknown as RectSelection).style('fill', fillOf).style('opacity', ms > 0 ? 0 : 1) as never,
        (update) => update,
        (exit) => {
          // 有焦點的直接拿掉：等它淡出的話，焦點接不到旁邊的
          exit.filter(isFocused).remove()
          // 換 class：正在離開的格子不能再被選到、聚焦
          const leaving = exit.attr('class', 'heatmap-cell-leaving').attr('tabindex', null).attr('role', null).attr('aria-label', null)
          animate(leaving, ms).style('opacity', 0).remove()
        }
      )
      .attr('rx', radius)
      .attr('ry', radius)
      // 格子貼著格子時對齊像素，不然中間會有一條條細白線
      .attr('shape-rendering', padding || radius ? null : 'crispEdges')
      .style('stroke', props.cellBorderColor)
      .style('stroke-width', border)
    place(animate(joined, ms) as unknown as RectSelection)
      .style('fill', fillOf)
      .style('opacity', 1)
  }

  const { cellLabel } = i18n.value.heatmap
  elements = new Map()
  layer
    .selectAll<SVGElement, HeatmapCell | undefined>('.heatmap-cell')
    .filter((c) => !!c)
    .each(function (c) {
      elements.set(keyOf(c!), this)
    })
    .attr('role', 'button')
    .attr('aria-label', (c) => cellLabel(xText(c!.x), yText(c!.y), valueText(c!)))
  for (const key of elements.keys()) paintCell(key)
}

/** 鍵盤停駐點與選取：不是響應式的，移動、選取時只改有變的那幾格，不會重畫整張圖 */
let look = { roving: null as string | null, selected: new Set<string>() }

function paintCell(key: string): void {
  const el = elements.get(key)
  if (!el) return
  const picked = look.selected.has(key)
  el.setAttribute('tabindex', key === look.roving ? '0' : '-1')
  el.toggleAttribute('data-selected', picked)
  if (props.selectable) el.setAttribute('aria-pressed', String(picked))
  else el.removeAttribute('aria-pressed')
}

/** 選取的格子外面的框：畫在所有格子上面，跟著格子一起移動 */
function renderSelection(ms: number): void {
  const picked = cells.value.filter((c) => look.selected.has(keyOf(c)))
  for (const layer of [haloLayerRef.value, ringLayerRef.value]) {
    if (!layer) continue
    const rects = d3
      .select(layer)
      .selectAll<SVGRectElement, HeatmapCell>('rect')
      .data(picked, keyOf)
      .join((enter) => place(enter.append('rect') as unknown as RectSelection) as never)
      .attr('rx', cellStyle.value.radius)
    place(animate(rects, ms) as unknown as RectSelection)
  }
}

/** 格子裡的數字多大：最長的也放得下；小於 8px 看不清楚，就不畫（滑過、放大後看得到） */
const valueFont = computed(() => {
  if (!props.showCellValues || props.customRenderers.cell) return 0
  const { width, height } = layout.value
  const widest = cells.value.reduce((m, c) => (c.value === null ? m : Math.max(m, estimateTextWidth(formatValue(c.value), 1))), 0)
  const size = Math.min(16, height * 0.6, widest ? (width - 4) / widest : 16)
  return size >= 8 ? size : 0
})

function renderValues(ms: number): void {
  const { x, y, width, height } = layout.value
  const font = valueFont.value
  const placeText = <T extends d3.BaseType>(texts: d3.Selection<T, HeatmapCell, SVGGElement | null, unknown>) =>
    texts
      .attr('x', (c) => x(c) + width / 2)
      .attr('y', (c) => y(c) + height / 2)
      .style('font-size', `${font}px`)
  const joined = d3
    .select(valueLayerRef.value)
    .selectAll<SVGTextElement, HeatmapCell>('text.cell-value')
    .data(font ? cells.value.filter((c) => c.value !== null) : [], keyOf)
    .join(
      (enter) => placeText(enter.append('text').attr('class', 'cell-value').attr('dy', '.35em') as never).style('opacity', ms > 0 ? 0 : 1) as never,
      (update) => update,
      (exit) => {
        animate(exit.attr('class', 'cell-value-leaving'), ms).style('opacity', 0).remove()
      }
    )
    .text(valueText)
    .style('fill', (c) => readableTextColor(fillOf(c)))
  placeText(animate(joined, ms)).style('opacity', 1)
}

function renderAxes(ms: number): void {
  const [xAxis, yAxis] = [xAxisRef, yAxisRef].map((r) => d3.select(r.value as SVGGElement))
  if (!cells.value.length) {
    for (const g of [xAxis, yAxis]) g.interrupt().selectAll('*').remove()
    return
  }
  const [xs, ys] = [xScale.value, yScale.value]
  const { shown, label } = bandTicks({ scale: xs, text: xText, ...frame.value, left: plotMargin.value.left, right: plotMargin.value.right })
  tiltTickText(animateAxis(xAxis, ms).call(d3.axisBottom(xs).tickValues(shown).tickFormat(label)).selectAll('text'), frame.value.rotate)

  const every = Math.max(1, Math.ceil(ROW_LABEL / ys.step()))
  const { room, slack } = yLabels.value
  const rows = ys.domain().filter((_v, i) => i % every === 0)
  const rowTexts = fitTicks(rows.map(yText), room, slack)
  const rowLabel = (v: string) => rowTexts[rows.indexOf(v)]
  animateAxis(yAxis, ms).call(d3.axisLeft(ys).tickValues(rows).tickFormat((_v, i) => rowTexts[i]))

  // 截短的名稱：內建提示框會寫完整的；沒有用內建的時候用瀏覽器的提示
  if (!usesBuiltIn()) {
    nameTicks(xAxis, label, xText)
    nameTicks(yAxis, rowLabel, yText)
  }
}
function nameTicks(axis: d3.Selection<SVGGElement, unknown, null, undefined>, label: (v: string) => string, full: (v: string) => string): void {
  axis
    .selectAll<SVGTextElement, string>('.tick text')
    .filter((v) => label(v) !== full(v))
    .append('title')
    .text(full)
}

/** 每畫完一次換一個新的；用 watch 通知，外面的處理函式才不會變成重畫的依賴 */
const rendered = shallowRef({})

/** 下一次重畫不要動畫 */
let instant = false
/** 整張圖重畫；沒有改變的部分不會動 */
function render(): void {
  if (!svgRef.value) return
  const ms = cells.value.length > MAX_ANIMATED || instant ? 0 : motion(effectiveWidth.value, effectiveHeight.value, props.animationDuration)
  instant = false
  // 欄列的先後變了時格子的元素會搬動
  keepFocus(containerRef.value, () => renderCells(ms))
  renderValues(ms)
  renderSelection(ms)
  renderAxes(ms)
  renderBrush()
  // 標題、圖例由樣板畫，改了也算重畫一次（不讀 heading：它跟著選取統計變，選一格就會重畫整張圖）
  void [props.title, xTitle.value, yTitle.value, legend.value]
  rendered.value = {}
}

watch(
  [roving, selectedKeys],
  ([nextRoving, selected]) => {
    const changed = new Set([look.roving, nextRoving, ...look.selected, ...selected])
    look = { roving: nextRoving, selected }
    for (const key of changed) if (key !== null) paintCell(key)
    renderSelection(0)
  },
  { flush: 'post', immediate: true }
)
// 用到的 props 都在 render 裡讀到，改了任何一個都會重畫（原本列了一份清單，漏了標題、格式、留白、格子樣式等）
watchEffect(render, { flush: 'post' })
watch(rendered, () => emit('chart-rendered'), { flush: 'post' })
onMounted(() => emit('chart-ready'))
onUnmounted(() => brush.on('start brush end', null))

defineExpose({
  containerRef,
  svgRef,
  /** 選取格子（同 v-model:selected） */
  selectCells: (list: HeatmapCellRef[]) => setSelected(normalizeCells(list)),
  /** 清除選取 */
  clearSelection,
  /** 目前選取的格子 */
  selection: () => selectedLocal.value.map((c) => ({ ...c })),
  /** 選取格子的統計 */
  selectionStats: () => selectionStats.value,
  /** 重設縮放 */
  resetZoom,
})
</script>

<style scoped>
.enterprise-heatmap {
  position: relative;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
}

.enterprise-heatmap svg {
  display: block;
}

/* 沒有資料時的文字，放在正中間 */
.hm-empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.hm-link {
  flex-shrink: 0;
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .hm-link:hover {
    text-decoration: underline;
  }
}

.hm-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}

/* 動畫由 D3 控制，這裡不寫 transition，兩邊不搶同一個屬性 */
:deep(.heatmap-cell) {
  cursor: pointer;
}

/* 鍵盤焦點：外框畫在所有格子上面（hm-ring is-focus），瀏覽器自己的會被旁邊的格子蓋住 */
:deep(.heatmap-cell:focus) {
  outline: none;
}

.is-selectable :deep(.x-axis .tick),
.is-selectable :deep(.y-axis .tick) {
  cursor: pointer;
}

:deep(.cell-value),
:deep(.cell-value-leaving) {
  text-anchor: middle;
  font-weight: 500;
  pointer-events: none;
}

.hm-veil {
  fill: rgb(var(--t-surface-primary) / 0.6);
  pointer-events: none;
}

.hm-rings {
  fill: none;
  pointer-events: none;
}

.hm-halo {
  stroke: rgb(var(--t-surface-primary));
  stroke-width: 5px;
}

.hm-ring {
  stroke: rgb(var(--t-content-primary));
  stroke-width: 2.5px;
}

.hm-ring.is-focus {
  stroke: rgb(var(--t-stroke-focus));
}

.chart-title,
.axis-label {
  font-weight: 600;
  fill: rgb(var(--t-content-primary));
}

.chart-title {
  font-size: 18px;
  font-weight: 700;
}

.axis-label {
  font-size: 14px;
  text-anchor: middle;
}

:deep(.x-axis) text,
:deep(.y-axis) text {
  font-size: 12px;
  fill: rgb(var(--t-content-secondary));
}

:deep(.x-axis) path,
:deep(.x-axis) line,
:deep(.y-axis) path,
:deep(.y-axis) line,
.color-legend line {
  stroke: rgb(var(--t-stroke-medium));
}

.color-legend text {
  font-size: 11px;
  fill: rgb(var(--t-content-secondary));
}

.color-legend .hm-legend-title {
  font-size: 12px;
  font-weight: 600;
  fill: rgb(var(--t-content-primary));
}

.hm-marker {
  fill: rgb(var(--t-content-primary));
}

:deep(.brush-layer .selection) {
  fill: rgb(var(--t-accent-solid));
  fill-opacity: 0.15;
  stroke: rgb(var(--t-accent-solid));
  stroke-width: 2;
}

:deep(.brush-layer .overlay) {
  cursor: crosshair;
}
</style>
