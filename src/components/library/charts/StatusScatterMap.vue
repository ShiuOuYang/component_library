<template>
  <div
    ref="containerRef"
    class="status-scatter-map"
    :style="autoResize ? { width: '100%', height: '100%' } : { width: `${width}px`, height: `${height}px` }"
  >
    <!-- 其他都是絕對定位，不會把外層撐高：容器沒有固定高度時，由它撐出 height -->
    <div v-if="autoResize" class="max-h-full" :style="{ height: `${height}px` }" aria-hidden="true"></div>

    <!-- 標題與圖例（HTML：圖例要能用鍵盤切換） -->
    <div ref="headRef" class="absolute inset-x-0 top-0 z-10 flex flex-col items-center gap-1 px-2 pt-1">
      <p v-if="title" class="text-sm font-semibold text-content-primary">{{ title }}</p>
      <div v-if="showLegend" class="flex flex-wrap justify-center gap-x-4 gap-y-1 pointer-coarse:gap-y-2" role="group" :aria-label="i18n.chart.statusLegend">
        <button
          v-for="item in legendItems"
          :key="item.value"
          type="button"
          class="inline-flex items-center gap-1.5 rounded px-1 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
          :aria-pressed="!item.hidden"
          :title="item.hidden ? i18n.chart.show(item.label) : i18n.chart.hide(item.label)"
          @click="toggleStatus(item.value)"
        >
          <span class="h-3 shrink-0 rounded-sm" :class="effectiveWidth < 480 ? 'w-4' : 'w-10'" :style="{ background: item.color, opacity: item.hidden ? 0.35 : 1 }" aria-hidden="true"></span>
          <span :class="item.hidden ? 'text-content-tertiary line-through' : 'text-content-secondary'">
            {{ item.label }}<template v-if="showCounts"> ({{ item.count.toLocaleString() }})</template>
          </span>
        </button>
      </div>
    </div>

    <!-- 底層：格線與座標軸 -->
    <svg
      class="ssm-layer ssm-focus"
      :width="effectiveWidth"
      :height="effectiveHeight"
      role="img"
      tabindex="0"
      :aria-label="ariaSummary"
      :aria-describedby="`${clipId}-hint`"
      @keydown="onKeydown"
      @blur="endAim"
    >
      <g :transform="`translate(${plot.left}, ${plot.top})`">
        <g ref="gridRef" class="ssm-grid"></g>
        <g ref="xAxisRef" class="ssm-x-axis" :transform="`translate(0, ${plot.height})`"></g>
        <g ref="yAxisRef" class="ssm-y-axis"></g>
        <text
          v-if="xAxisLabel"
          class="ssm-axis-label"
          :x="plot.width / 2"
          :y="plot.height + 40"
          text-anchor="middle"
        >{{ xAxisLabel }}</text>
        <text
          v-if="yAxisLabel"
          class="ssm-axis-label"
          :transform="`translate(${-margin.left + 14}, ${plot.height / 2}) rotate(-90)`"
          text-anchor="middle"
        >{{ yAxisLabel }}</text>
      </g>
    </svg>

    <!-- 中層：資料點畫在 Canvas 上（探針點動輒數萬個，SVG 節點撐不住） -->
    <canvas
      ref="canvasRef"
      class="ssm-canvas"
      :style="{ left: `${plot.left}px`, top: `${plot.top}px` }"
      aria-hidden="true"
    ></canvas>

    <!-- 上層：高亮、hover 標記與縮放／滑鼠事件 -->
    <svg class="ssm-layer" :width="effectiveWidth" :height="effectiveHeight" aria-hidden="true">
      <defs>
        <clipPath :id="clipId">
          <rect :width="Math.max(0, plot.width)" :height="Math.max(0, plot.height)" />
        </clipPath>
      </defs>
      <g :transform="`translate(${plot.left}, ${plot.top})`">
        <g :clip-path="`url(#${clipId})`">
          <g ref="selectRef" class="ssm-select"></g>
          <g ref="highlightRef" class="ssm-highlight"></g>
          <g ref="hoverRef" class="ssm-hover"></g>
          <!-- 鍵盤的十字線：底下多一層淡色，壓在密密麻麻的點上也看得到 -->
          <g v-if="aimAt" :transform="`translate(${aimAt[0]},${aimAt[1]})`" fill="none" stroke-linecap="round" data-aim data-export-ignore>
            <path :d="AIM" stroke-width="5" :style="{ stroke: chartTheme.surface }" />
            <path :d="AIM" stroke-width="2" :style="{ stroke: chartTheme.text }" />
          </g>
        </g>
        <rect
          ref="surfaceRef"
          class="ssm-surface"
          :class="{ 'is-zoomed': isZoomed, 'is-selecting': !!dragRect }"
          :width="Math.max(0, plot.width)"
          :height="Math.max(0, plot.height)"
        />
      </g>
    </svg>

    <button
      data-export-ignore
      v-if="isZoomed && showResetButton"
      type="button"
      class="absolute z-20 rounded-md border border-stroke-light bg-surface-primary/80 px-2.5 py-1 text-xs text-content-secondary shadow-sm backdrop-blur hover:bg-surface-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target-sm"
      :style="resetInPlot ? { right: `${margin.right + 4}px`, top: `${plot.top + 4}px` } : { right: '8px', top: '8px' }"
      @click="resetZoom"
    >
      {{ i18n.chart.resetZoom }}
    </button>

    <!-- 框選統計：各狀態筆數與比例 -->
    <div
      v-if="sel"
      data-selection-summary
      class="absolute z-20 flex max-w-[calc(100%-1rem)] flex-wrap items-center gap-x-3 gap-y-0.5 rounded-md border border-stroke-light bg-surface-primary/90 px-2 py-1 text-xs text-content-secondary shadow-sm backdrop-blur pointer-coarse:gap-y-2"
      :style="{ left: `${plot.left + 4}px`, top: `${plot.top + (resetInPlot ? 36 : 4)}px` }"
      role="group"
      :aria-label="i18n.statusScatter.summary"
    >
      <span class="font-medium text-content-primary" data-selection-total>{{ i18n.statusScatter.selected(selectionInfo.total) }}</span>
      <span
        v-for="c in selectionInfo.counts"
        :key="c.status"
        class="inline-flex items-center gap-1"
        data-selection-status
        :data-status="c.status"
      >
        <span class="h-2 w-2 rounded-full" :style="{ background: c.color }" aria-hidden="true"></span>
        {{ c.label }} {{ c.count.toLocaleString() }}<template v-if="selectionInfo.total"> ({{ pct(c.count / selectionInfo.total) }})</template>
      </span>
      <button type="button" class="ssm-link touch-target" data-export-ignore data-clear-selection @click="clearSelection">{{ i18n.statusScatter.clearSelection }}</button>
    </div>
    <p :id="`${clipId}-hint`" class="sr-only">{{ keyHint }}</p>
    <p class="sr-only" aria-live="polite">{{ announce }}</p>

    <!-- Tooltip：插槽可完全自訂；沒給插槽時用預設樣式 -->
    <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
      <div
        v-if="tooltipVisible && tooltipData && enableTooltip"
        v-tip
        class="pointer-events-none absolute z-30 min-w-32 rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs text-content-primary shadow-lg"
        role="tooltip"
        :style="tooltipStyle"
        data-tooltip
        data-export-ignore
      >
        <div class="mb-0.5 flex items-center gap-1.5 font-semibold">
          <span class="h-2.5 w-2.5 rounded-full" :style="{ background: tooltipData.color }" aria-hidden="true"></span>
          {{ tooltipData.statusLabel }}
        </div>
        <div v-for="line in tooltipLines" :key="line" class="whitespace-pre text-content-secondary">{{ line }}</div>
      </div>
    </slot>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef, toRaw, useId, watch, watchEffect } from 'vue'
import * as d3 from 'd3'
import { chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useKeepFocus } from './composables/useKeepFocus'
import { usePointerDrag } from './composables/usePointerDrag'
import { useTooltipFit } from './composables/useTooltipFit'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { isTouch, useTouchHover } from './composables/useTouchHover'
import { letPageScroll, type TouchGesture } from './utils/brushGesture'
import { cornerTaken } from './utils/cornerRoom'
import { boxAround, boxStep, isArrow, mouseMoved, stretchBox, type KeyBox, type KeyRun } from './utils/keyBox'
import { resolveCanvasColor, wheelModifierPressed } from './utils/largeData'
import {
  equalAspectRect,
  extentWithPadding,
  groupByStatus,
  makeDotStamp,
  nearestInDrawOrder,
  stampDots,
  ticksWithEnds,
  zoomBounds,
  type DotStamp,
  type PlotRect,
} from './utils/statusScatter'
import { spanDecimals } from './utils/numberText'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { maxOf, minOf } from './utils/extent'

/**
 * StatusScatterMap —— 依狀態著色的座標散佈圖（探針點／量測點分佈）
 *
 * - 每筆資料是一個 (x, y) 位置與一個狀態（PASS / NEARFAIL / FAIL…），狀態決定顏色
 * - X、Y 預設等比例：座標是實體位置時，圖形不會被拉扁
 * - 資料點畫在 Canvas：數萬點也順；hover / 點擊用座標命中測試
 * - 圖例點一下隱藏 / 顯示該狀態；滾輪以游標為中心縮放、拖曳平移、雙擊重設
 * - highlightKey：外部（例如表格選取）指定一筆資料，在圖上標出位置
 */

/** 一種狀態的顯示設定 */
export interface StatusDef {
  /** 資料中的狀態值 */
  value: string
  /** 圖例與提示框顯示的文字（預設同 value） */
  label?: string
  /** 點的顏色 */
  color: string
}

/** 滑鼠提示的資料 */
export interface StatusScatterTooltip {
  datum: Record<string, unknown>
  key: string
  status: string
  statusLabel: string
  color: string
  x: number
  y: number
  /** 相對圖表容器的位置 */
  position: { containerX: number; containerY: number; pageX: number; pageY: number }
}

/** 框選範圍（資料座標，兩端已排序） */
export interface StatusScatterSelection {
  x: [number, number]
  y: [number, number]
}

/** 框選結果：範圍、框內可見點的鍵與各狀態筆數 */
export interface StatusScatterSelectionInfo {
  box: StatusScatterSelection | null
  keys: string[]
  counts: { status: string; label: string; color: string; count: number }[]
  total: number
}

type Row = Record<string, unknown>

interface StatusScatterMapProps {
  // === 基礎配置 ===
  width?: number
  height?: number
  /** 跟著容器大小調整（容器需有高度） */
  autoResize?: boolean
  /** ResizeObserver 防抖延遲（毫秒） */
  debounceDelay?: number
  margin?: { top: number; right: number; bottom: number; left: number }

  // === 數據配置 ===
  data: Row[]

  // === 欄位映射（支援任意資料結構）===
  xField?: string
  yField?: string
  statusField?: string
  /** 資料鍵的欄位（highlightKey、事件的 key）；沒有此欄位時用索引 */
  keyField?: string
  /** 自訂資料鍵；優先於 keyField */
  keyFn?: ((datum: Row, index: number) => string) | null

  // === 狀態配置 ===
  /** 狀態清單；順序就是繪製順序，後面的畫在上層 */
  statuses?: StatusDef[]
  /** 不在 statuses 裡的狀態用的顏色 */
  otherColor?: string
  /** 隱藏的狀態（可用 v-model:hidden-statuses 雙向綁定） */
  hiddenStatuses?: string[]

  // === 軸配置 ===
  /** X 範圍；未指定時依資料（含 padding） */
  xDomain?: [number, number] | null
  yDomain?: [number, number] | null
  /** 自動範圍兩端外推的比例 */
  domainPadding?: number
  /** X、Y 每單位像素相同（實體座標建議開啟） */
  equalAspect?: boolean
  xAxisLabel?: string
  yAxisLabel?: string
  /** 一般刻度格式 */
  tickFormat?: ((value: number) => string) | null
  /** 範圍端點刻度格式（預設一位小數，如 15,643.0） */
  endTickFormat?: ((value: number) => string) | null
  /** 在軸的兩端標出範圍端點值 */
  showEndTicks?: boolean

  // === 視覺配置 ===
  title?: string
  pointRadius?: number
  pointOpacity?: number
  showGrid?: boolean
  showLegend?: boolean
  /** 圖例顯示各狀態筆數 */
  showCounts?: boolean

  // === 互動配置 ===
  enableTooltip?: boolean
  /** 滾輪縮放、拖曳平移、雙擊重設 */
  enableZoom?: boolean
  /** 要按住哪個鍵才用滾輪縮放（'ctrl' 也接受 Mac 的 ⌘） */
  wheelZoomModifier?: 'none' | 'ctrl' | 'alt'
  maxZoomScale?: number
  showResetButton?: boolean
  /** 要標出的資料鍵（對應 keyFn / keyField） */
  highlightKey?: string | number | null
  /** Shift + 拖曳框選一塊區域，統計框內各狀態筆數 */
  enableBoxSelect?: boolean
  /** 框選範圍（資料座標；可用 v-model:selection 雙向綁定） */
  selection?: StatusScatterSelection | null
  /** 框選時框外的點淡化到原本不透明度的幾成 */
  dimOpacity?: number

  // === 企業級擴展點 ===
  customRenderers?: {
    /** 自訂點的形狀：在 Canvas 上畫一個點 */
    point?: (ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, datum: Row) => void
    /** 自訂提示框內容（每行一個字串） */
    tooltip?: (datum: Row, info: { x: number; y: number; status: string; key: string }) => string[]
  }
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const props = withDefaults(defineProps<StatusScatterMapProps>(), {
  width: 640,
  height: 560,
  autoResize: false,
  debounceDelay: 150,
  margin: () => ({ top: 40, right: 32, bottom: 40, left: 72 }),
  xField: 'x',
  yField: 'y',
  statusField: 'status',
  keyField: 'id',
  keyFn: null,
  // 預設：良品綠、臨界黃、不良紅；FAIL 最後畫，不會被大量的 PASS 蓋住
  statuses: () => [
    { value: 'PASS', label: 'PASS', color: '#0f9d75' },
    { value: 'NEARFAIL', label: 'NEARFAIL', color: '#fbd45b' },
    { value: 'FAIL', label: 'FAIL', color: '#ef4565' },
  ],
  otherColor: '#9ca3af',
  hiddenStatuses: () => [],
  xDomain: null,
  yDomain: null,
  domainPadding: 0.05,
  equalAspect: true,
  xAxisLabel: '',
  yAxisLabel: '',
  tickFormat: null,
  endTickFormat: null,
  showEndTicks: true,
  title: '',
  pointRadius: 3.5,
  pointOpacity: 1,
  showGrid: true,
  showLegend: true,
  showCounts: false,
  enableTooltip: true,
  enableZoom: true,
  wheelZoomModifier: 'none',
  maxZoomScale: 50,
  showResetButton: true,
  highlightKey: null,
  enableBoxSelect: true,
  selection: null,
  dimOpacity: 0.2,
  customRenderers: () => ({}),
})

const emit = defineEmits<{
  'chart-ready': [payload: { width: number; height: number }]
  'chart-resize': [payload: { width: number; height: number }]
  'point-hover': [payload: Omit<StatusScatterTooltip, 'position' | 'color' | 'statusLabel'>]
  'point-click': [payload: Omit<StatusScatterTooltip, 'position' | 'color' | 'statusLabel'>]
  'tooltip-show': [payload: StatusScatterTooltip]
  'tooltip-hide': []
  'zoom-change': [payload: { xDomain: [number, number]; yDomain: [number, number]; scale: number }]
  'zoom-reset': []
  'legend-toggle': [payload: { status: string; hidden: boolean }]
  'update:hiddenStatuses': [value: string[]]
  'selection-change': [payload: StatusScatterSelectionInfo]
  'update:selection': [value: StatusScatterSelection | null]
}>()

// === Refs ===
const containerRef = ref<HTMLDivElement | null>(null)
const headRef = ref<HTMLDivElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const gridRef = ref<SVGGElement | null>(null)
const xAxisRef = ref<SVGGElement | null>(null)
const yAxisRef = ref<SVGGElement | null>(null)
const highlightRef = ref<SVGGElement | null>(null)
const selectRef = ref<SVGGElement | null>(null)
const hoverRef = ref<SVGGElement | null>(null)
const surfaceRef = ref<SVGRectElement | null>(null)

/** clip-path 的 id 每個實例唯一，同頁多張圖才不會互相覆蓋 */
const clipId = `ssm-clip-${useId()}`

// === 響應式尺寸 ===
const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (size) => emit('chart-resize', size))
useTouchHover(containerRef, {
  clear: () => {
    endAim()
    clearHover()
  },
  marks: '.ssm-surface',
})

/** 標題與圖例實際多高（掛載後量） */
const headMeasured = ref(0)
/** 上方留白：有標題時多留一行；🔧 圖例換行放不進留白時再加高，不蓋到圖 */
const marginTop = computed(() => Math.max(props.margin.top + (props.title ? 22 : 0), headMeasured.value + 8))

// === 資料解析（與縮放無關，資料不變就不重算） ===

/**
 * 把資料攤成平坦陣列。
 * ✅ 先讀 length（push 仍會觸發重算），再用原始陣列掃描：不經 Vue Proxy，數萬筆也快
 */
const parsed = computed(() => {
  void props.data.length
  const rows = toRaw(props.data) ?? []
  const n = rows.length
  const xs = new Float64Array(n)
  const ys = new Float64Array(n)
  const status = new Array<string>(n)
  for (let i = 0; i < n; i++) {
    const d = rows[i] ?? {}
    const x = d[props.xField]
    const y = d[props.yField]
    xs[i] = x === null || x === undefined || x === '' ? NaN : Number(x)
    ys[i] = y === null || y === undefined || y === '' ? NaN : Number(y)
    status[i] = String(d[props.statusField] ?? '')
  }
  return { rows, xs, ys, status }
})

/** 依狀態分組；other（未知狀態）最先畫，statuses 依序畫在上面 */
const grouping = computed(() => groupByStatus(parsed.value.status, props.statuses.map((s) => s.value)))

// === 隱藏狀態（可受控） ===
const hidden = ref(new Set(props.hiddenStatuses))
watch(
  () => props.hiddenStatuses,
  (list) => {
    hidden.value = new Set(list)
  }
)

/** 未知狀態的圖例 key */
const OTHER = '__other__'

const legendItems = computed(() => {
  const items = props.statuses.map((s, i) => ({
    value: s.value,
    label: s.label ?? s.value,
    color: s.color,
    count: grouping.value.groups[i].length,
    hidden: hidden.value.has(s.value),
  }))
  if (grouping.value.other.length) {
    items.unshift({
      value: OTHER,
      label: i18n.value.chart.others,
      color: props.otherColor,
      count: grouping.value.other.length,
      hidden: hidden.value.has(OTHER),
    })
  }
  return items
})

/** 🔧 圖窄、重設縮放會蓋住標題或圖例時，改放在繪圖區的右上角 */
const resetInPlot = ref(false)

watchEffect(
  () => {
    // 這些會改變標題與圖例的大小
    void [effectiveWidth.value, props.title, props.showLegend, props.showCounts, legendItems.value]
    headMeasured.value = headRef.value?.offsetHeight ?? 0
    resetInPlot.value = isZoomed.value && props.showResetButton && cornerTaken(containerRef.value, [headRef.value], i18n.value.chart.resetZoom)
  },
  { flush: 'post' }
)

function toggleStatus(value: string): void {
  const next = new Set(hidden.value)
  const nowHidden = !next.has(value)
  if (nowHidden) next.add(value)
  else next.delete(value)
  hidden.value = next
  emit('legend-toggle', { status: value, hidden: nowHidden })
  emit('update:hiddenStatuses', [...next])
}

/** 讀螢幕報讀用的摘要：各狀態筆數 */
const ariaSummary = computed(() => {
  const l = i18n.value
  const parts = legendItems.value.map((it) => `${it.label} ${l.chart.records(it.count)}`)
  return l.chart.titled(props.title || l.statusScatter.title, parts.join(l.chart.listSeparator))
})

// === 比例尺 ===

const baseXDomain = computed<[number, number]>(
  () => props.xDomain ?? extentWithPadding(parsed.value.xs, props.domainPadding)
)
const baseYDomain = computed<[number, number]>(
  () => props.yDomain ?? extentWithPadding(parsed.value.ys, props.domainPadding)
)

/** 繪圖區（相對 SVG 左上角）；等比例時水平置中、貼齊上方（緊接圖例，多出的高度留在下面） */
const plot = computed<PlotRect>(() => {
  const availW = effectiveWidth.value - props.margin.left - props.margin.right
  const availH = effectiveHeight.value - marginTop.value - props.margin.bottom
  const [x0, x1] = baseXDomain.value
  const [y0, y1] = baseYDomain.value
  const rect = props.equalAspect
    ? equalAspectRect(availW, availH, Math.abs(x1 - x0), Math.abs(y1 - y0))
    : { left: 0, top: 0, width: Math.max(0, availW), height: Math.max(0, availH) }
  return { ...rect, left: rect.left + props.margin.left, top: marginTop.value }
})

/** 目前的縮放（d3.zoom 的 transform） */
const zoomTransform = shallowRef<d3.ZoomTransform>(d3.zoomIdentity)
/** 不在基準視窗（放大、縮小或平移過）就算縮放中，顯示「重設縮放」 */
const isZoomed = computed(() => {
  const t = zoomTransform.value
  return Math.abs(t.k - 1) > 1e-9 || Math.abs(t.x) > 1e-6 || Math.abs(t.y) > 1e-6
})

/**
 * 縮放邊界：設定的範圍與資料實際範圍的聯集。
 * 🔧 原本縮放上限就是 xDomain / yDomain，資料超出設定範圍時往外縮也看不到超出的部分
 */
const xZoomBounds = computed(() => zoomBounds(baseXDomain.value, parsed.value.xs))
const yZoomBounds = computed(() => zoomBounds(baseYDomain.value, parsed.value.ys))

const baseX = computed(() => d3.scaleLinear().domain(baseXDomain.value).range([0, plot.value.width]))
const baseY = computed(() => d3.scaleLinear().domain(baseYDomain.value).range([plot.value.height, 0]))
const xScale = computed(() => zoomTransform.value.rescaleX(baseX.value))
const yScale = computed(() => zoomTransform.value.rescaleY(baseY.value))

// === 資料鍵 ===

function keyOf(i: number): string {
  const d = parsed.value.rows[i]
  if (props.keyFn) return String(props.keyFn(d, i))
  const v = d?.[props.keyField]
  return v === null || v === undefined || v === '' ? String(i) : String(v)
}

function statusInfo(i: number): { value: string; label: string; color: string } {
  const value = parsed.value.status[i]
  const def = props.statuses.find((s) => s.value === value)
  return def
    ? { value, label: def.label ?? def.value, color: def.color }
    : { value, label: value || i18n.value.chart.others, color: props.otherColor }
}

// === 框選（Shift + 拖曳） ===

/** 整理外部傳入的範圍：兩端排序；有非數值就當作沒有選取 */
function normBox(b: StatusScatterSelection | null | undefined): StatusScatterSelection | null {
  if (!b) return null
  const [x0, x1] = b.x
  const [y0, y1] = b.y
  if (![x0, x1, y0, y1].every(Number.isFinite)) return null
  return { x: [Math.min(x0, x1), Math.max(x0, x1)], y: [Math.min(y0, y1), Math.max(y0, y1)] }
}

const sel = shallowRef<StatusScatterSelection | null>(normBox(props.selection))
const sameBox = (a: StatusScatterSelection | null, b: StatusScatterSelection | null) =>
  a === b || (!!a && !!b && a.x[0] === b.x[0] && a.x[1] === b.x[1] && a.y[0] === b.y[0] && a.y[1] === b.y[1])
// 外部改了範圍（例如按鈕設定）：同步並送出 selection-change，讓呼叫端拿到新的統計；v-model 回填同一個範圍時不重複送
watch(
  () => props.selection,
  (b) => {
    const next = normBox(b)
    if (sameBox(next, sel.value)) return
    sel.value = next
    emit('selection-change', selectionInfo.value)
  }
)

/** 拖曳中的框（繪圖區像素） */
const dragRect = shallowRef<{ x0: number; y0: number; x1: number; y1: number } | null>(null)

const knownStatuses = computed(() => new Set(props.statuses.map((st) => st.value)))
/** 資料點所屬的圖例 key（未知狀態歸為「其他」） */
function groupKey(i: number): string {
  const v = parsed.value.status[i]
  return knownStatuses.value.has(v) ? v : OTHER
}

/** 框內、且狀態沒被隱藏的點 */
const selectedIndices = computed<number[]>(() => {
  const b = sel.value
  if (!b) return []
  const { xs, ys } = parsed.value
  const hid = hidden.value
  const out: number[] = []
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i]
    const y = ys[i]
    if (!(x >= b.x[0] && x <= b.x[1] && y >= b.y[0] && y <= b.y[1])) continue
    if (hid.size && hid.has(groupKey(i))) continue
    out.push(i)
  }
  return out
})

/** 框內遮罩（繪製時判斷點在不在框內）；沒有選取時為 null */
const selectionMask = computed<Uint8Array | null>(() => {
  if (!sel.value) return null
  const mask = new Uint8Array(parsed.value.xs.length)
  for (const i of selectedIndices.value) mask[i] = 1
  return mask
})

const selectionInfo = computed<StatusScatterSelectionInfo>(() => {
  const idx = selectedIndices.value
  const counts = legendItems.value
    .filter((it) => !it.hidden)
    .map((it) => ({ status: it.value, label: it.label, color: it.color, count: 0 }))
  const pos = new Map(counts.map((c, j) => [c.status, j]))
  for (const i of idx) {
    const j = pos.get(groupKey(i))
    if (j !== undefined) counts[j].count++
  }
  return { box: sel.value, keys: idx.map(keyOf), counts, total: idx.length }
})

const pct = d3.format('.0%')
/** 讀螢幕報讀的狀態訊息 */
const announce = ref('')

/** 設定框選範圍（null 清除） */
function setSelection(box: StatusScatterSelection | null): void {
  sel.value = normBox(box)
  emit('update:selection', sel.value)
  const info = selectionInfo.value
  emit('selection-change', info)
  const l = i18n.value.statusScatter
  announce.value = sel.value ? l.selected(info.total) : l.cleared
}

function clearSelection(): void {
  if (!sel.value) return
  setSelection(null)
}

// === 渲染 ===

/** 這一輪的像素座標（命中測試用）；被隱藏的狀態為 NaN */
let px = new Float32Array(0)
let py = new Float32Array(0)
/** 依繪製順序排列、目前可見的索引群組 */
let drawOrder: number[][] = []

const defaultTickFormat = d3.format(',')
/** 兩端的刻度：一位小數；座標的範圍不到 1 時多留幾位 */
const defaultEndFormat = ([a, b]: number[]) => d3.format(`,.${Math.max(1, spanDecimals(Math.abs(b - a)) - 1)}f`)

/** 座標軸與格線 */
function renderAxes(): void {
  const xs = xScale.value
  const ys = yScale.value
  const { width: w, height: h } = plot.value
  if (w <= 0 || h <= 0) return
  const fmt = props.tickFormat ?? defaultTickFormat

  const xTicks = props.showEndTicks
    ? ticksWithEnds(xs.ticks(Math.max(2, Math.floor(w / 90))), xs.domain() as [number, number], xs, 56)
    : xs.ticks(Math.max(2, Math.floor(w / 90))).map((value) => ({ value, isEnd: false }))
  const yTicks = props.showEndTicks
    ? ticksWithEnds(ys.ticks(Math.max(2, Math.floor(h / 50))), ys.domain() as [number, number], ys, 22)
    : ys.ticks(Math.max(2, Math.floor(h / 50))).map((value) => ({ value, isEnd: false }))
  type EndTick = { value: number; isEnd: boolean }
  const labeler = (ticks: EndTick[], domain: number[]) => {
    const endFmt = props.endTickFormat ?? defaultEndFormat(domain)
    return (v: d3.NumberValue) => (ticks.find((t) => t.value === +v)?.isEnd ? endFmt(+v) : fmt(+v))
  }

  if (xAxisRef.value) {
    const axis = d3.axisBottom(xs).tickValues(xTicks.map((t) => t.value)).tickFormat(labeler(xTicks, xs.domain()))
    d3.select(xAxisRef.value).call(axis)
  }
  if (yAxisRef.value) {
    const axis = d3.axisLeft(ys).tickValues(yTicks.map((t) => t.value)).tickFormat(labeler(yTicks, ys.domain()))
    d3.select(yAxisRef.value).call(axis)
  }

  if (gridRef.value) {
    const g = d3.select(gridRef.value)
    const vLines = props.showGrid ? xTicks : []
    const hLines = props.showGrid ? yTicks : []
    g.selectAll('line.ssm-grid-v')
      .data(vLines)
      .join('line')
      .attr('class', 'ssm-grid-v')
      .attr('x1', (t) => xs(t.value))
      .attr('x2', (t) => xs(t.value))
      .attr('y1', 0)
      .attr('y2', h)
      .style('stroke', chartTheme.grid)
    g.selectAll('line.ssm-grid-h')
      .data(hLines)
      .join('line')
      .attr('class', 'ssm-grid-h')
      .attr('x1', 0)
      .attr('x2', w)
      .attr('y1', (t) => ys(t.value))
      .attr('y2', (t) => ys(t.value))
      .style('stroke', chartTheme.grid)
  }
}

/** 圓點遮罩依半徑快取（半徑或裝置像素比改變才重建） */
let dotStamp: DotStamp | null = null
let dotStampRadius = -1
/** 重複使用的像素緩衝區（尺寸改變才重新配置） */
let pixelBuffer: ImageData | null = null

/** 在 Canvas 上畫所有可見的點，並算出命中測試用的像素座標 */
function renderPoints(): void {
  const { xs, ys, rows } = parsed.value
  const n = xs.length
  const sx = xScale.value
  const sy = yScale.value
  const { width: w, height: h } = plot.value

  // 繪製順序：未知狀態最先，statuses 依序在上
  const visibleGroups: { indices: number[]; color: string }[] = []
  if (!hidden.value.has(OTHER)) visibleGroups.push({ indices: grouping.value.other, color: props.otherColor })
  props.statuses.forEach((s, i) => {
    if (!hidden.value.has(s.value)) visibleGroups.push({ indices: grouping.value.groups[i], color: s.color })
  })
  drawOrder = visibleGroups.map((g) => g.indices)
  // 框選中：框外的點先畫且淡化，框內的點畫在上面
  const mask = selectionMask.value
  const layers: { indices: number[]; color: string; alpha: number }[] = mask
    ? [
        ...visibleGroups.map((g) => ({ indices: g.indices.filter((i) => !mask[i]), color: g.color, alpha: props.pointOpacity * props.dimOpacity })),
        ...visibleGroups.map((g) => ({ indices: g.indices.filter((i) => mask[i]), color: g.color, alpha: props.pointOpacity })),
      ]
    : visibleGroups.map((g) => ({ indices: g.indices, color: g.color, alpha: props.pointOpacity }))

  px = new Float32Array(n).fill(NaN)
  py = new Float32Array(n).fill(NaN)
  for (const group of drawOrder) {
    for (const i of group) {
      px[i] = sx(xs[i])
      py[i] = sy(ys[i])
    }
  }

  const canvas = canvasRef.value
  if (!canvas) return
  const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1
  const pw = Math.round(Math.max(0, w) * dpr)
  const ph = Math.round(Math.max(0, h) * dpr)
  // ✅ 只有尺寸變了才重設寬高（重設會重新配置整塊畫布）；否則清空即可
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw
    canvas.height = ph
    canvas.style.width = `${Math.max(0, w)}px`
    canvas.style.height = `${Math.max(0, h)}px`
  }
  // 繪圖區還沒有尺寸（容器剛掛載、尚未排版，或被收合）：沒東西可畫。
  // ⚠️ 原本照樣往下走，createImageData(0, h) 丟出 IndexSizeError —— 圖表放進還沒排版的容器（例如外框、分頁）就會出錯
  if (pw === 0 || ph === 0) return
  const ctx = canvas.getContext?.('2d')
  if (!ctx) return
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, pw, ph)
  const r = props.pointRadius
  const custom = props.customRenderers.point
  // ✅ 畫面外的點不畫（放大後大部分的點都在畫面外）
  const inView = (i: number) => px[i] >= -r && px[i] <= w + r && py[i] >= -r && py[i] <= h + r

  // ✅ 預設：直接寫像素（見 stampDots 的說明），一次 putImageData
  if (!custom && typeof ctx.createImageData === 'function' && typeof ctx.putImageData === 'function') {
    if (!pixelBuffer || pixelBuffer.width !== pw || pixelBuffer.height !== ph) pixelBuffer = ctx.createImageData(pw, ph)
    pixelBuffer.data.fill(0)
    if (!dotStamp || dotStampRadius !== r * dpr) {
      dotStamp = makeDotStamp(r * dpr)
      dotStampRadius = r * dpr
    }
    for (const layer of layers) {
      const rgb = d3.color(resolveCanvasColor(layer.color, containerRef.value))?.rgb() ?? { r: 0, g: 0, b: 0 }
      stampDots(pixelBuffer.data, pw, ph, layer.indices, px, py, dpr, dotStamp, rgb, layer.alpha)
    }
    ctx.putImageData(pixelBuffer, 0, 0)
    return
  }

  for (const group of layers) {
    ctx.globalAlpha = group.alpha
    const color = resolveCanvasColor(group.color, containerRef.value)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    if (custom) {
      for (const i of group.indices) {
        if (inView(i)) custom(ctx, px[i], py[i], r, color, rows[i])
      }
      continue
    }
    // 不支援 ImageData 的環境：方塊路徑（比 arc 快得多）
    ctx.fillStyle = color
    ctx.beginPath()
    for (const i of group.indices) {
      if (inView(i)) ctx.rect(px[i] - r, py[i] - r, r * 2, r * 2)
    }
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

/**
 * 目前的高亮鍵（一般變數）。
 * ✅ 主渲染讀它不會建立依賴：呼叫端常把 point-hover 的 key 回填成 highlightKey，
 *    若因此整張圖重繪，重繪又會清掉 hover，提示框就會閃個不停
 */
let highlightTarget: string | null = null

/** highlightKey 對到的點畫上光圈（被隱藏的狀態不畫） */
function renderHighlight(): void {
  if (!highlightRef.value) return
  const target = highlightTarget
  const marks: { x: number; y: number; color: string }[] = []
  if (target !== null) {
    for (let i = 0; i < px.length; i++) {
      if (!Number.isFinite(px[i]) || !Number.isFinite(py[i])) continue
      if (keyOf(i) === target) marks.push({ x: px[i], y: py[i], color: statusInfo(i).color })
    }
  }
  const g = d3.select(highlightRef.value)
  const r = props.pointRadius
  g.selectAll('circle.ssm-highlight-ring')
    .data(marks)
    .join('circle')
    .attr('class', 'ssm-highlight-ring')
    .attr('cx', (m) => m.x)
    .attr('cy', (m) => m.y)
    .attr('r', r + 6)
    .attr('fill', 'none')
    .style('stroke', chartTheme.text)
    .attr('stroke-width', 2)
  g.selectAll('circle.ssm-highlight-dot')
    .data(marks)
    .join('circle')
    .attr('class', 'ssm-highlight-dot')
    .attr('cx', (m) => m.x)
    .attr('cy', (m) => m.y)
    .attr('r', r + 1.5)
    .attr('fill', (m) => m.color)
    .style('stroke', chartTheme.surface)
    .attr('stroke-width', 1.5)
}

watch(
  () => props.highlightKey,
  (key) => {
    highlightTarget = key === null || key === undefined || key === '' ? null : String(key)
    renderHighlight()
  },
  { immediate: true }
)

/** 畫框選範圍與拖曳中的框 */
function renderSelection(): void {
  if (!selectRef.value) return
  const boxes: { x: number; y: number; w: number; h: number; kind: string }[] = []
  const b = sel.value
  if (b) {
    const sx = xScale.value
    const sy = yScale.value
    const x0 = sx(b.x[0])
    const x1 = sx(b.x[1])
    const y0 = sy(b.y[1])
    const y1 = sy(b.y[0])
    boxes.push({ x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0), kind: 'box' })
  }
  const d = dragRect.value
  if (d) {
    boxes.push({ x: Math.min(d.x0, d.x1), y: Math.min(d.y0, d.y1), w: Math.abs(d.x1 - d.x0), h: Math.abs(d.y1 - d.y0), kind: 'drag' })
  }
  d3.select(selectRef.value)
    .selectAll('rect')
    .data(boxes)
    .join('rect')
    .attr('class', (m) => `ssm-select-${m.kind}`)
    .attr('x', (m) => m.x)
    .attr('y', (m) => m.y)
    .attr('width', (m) => m.w)
    .attr('height', (m) => m.h)
}

watchEffect(() => renderSelection())

// === 滑鼠提示與點擊 ===

const tooltipData = ref<StatusScatterTooltip | null>(null)
const tooltipVisible = ref(false)
let hoverIndex = -1
let hoverKey = ''
/** 游標（或鍵盤的十字線）最後的位置：資料更新後看它底下現在是哪一點。reach：多近算指到 */
let pointer: { x: number; y: number; reach?: number; position: StatusScatterTooltip['position'] } | null = null

const tooltipLines = computed(() => {
  const t = tooltipData.value
  if (!t) return []
  if (props.customRenderers.tooltip) {
    return props.customRenderers.tooltip(t.datum, { x: t.x, y: t.y, status: t.status, key: t.key })
  }
  const lines = [`X：${defaultTickFormat(t.x)}`, `Y：${defaultTickFormat(t.y)}`]
  const keyValue = props.keyFn ? t.key : t.datum[props.keyField]
  if (keyValue !== undefined && keyValue !== null && keyValue !== '') lines.unshift(String(keyValue))
  return lines
})

const vTip = useTooltipFit()
useKeepFocus()
/** 提示框放在游標右下；靠近右緣或下緣時翻到另一側 */
const tooltipStyle = computed(() => {
  const t = tooltipData.value
  if (!t) return {}
  return tooltipPlacement(t.position.containerX, t.position.containerY, effectiveWidth.value, effectiveHeight.value)
})

/** 這個位置（繪圖區座標）的資料點索引；沒有是 -1 */
const pointAt = (x: number, y: number, reach = Math.max(6, props.pointRadius + 3)) => nearestInDrawOrder(px, py, drawOrder, x, y, reach)

function pointPayload(i: number) {
  const { rows, xs, ys } = parsed.value
  return { datum: rows[i], key: keyOf(i), status: parsed.value.status[i], x: xs[i], y: ys[i] }
}

function onSurfaceMove(event: MouseEvent): void {
  if (!surfaceRef.value || (aim.value && !mouseMoved(event))) return
  endAim()
  const [x, y] = d3.pointer(event, surfaceRef.value)
  const rect = containerRef.value?.getBoundingClientRect()
  const position = {
    pageX: event.clientX,
    pageY: event.clientY,
    containerX: event.clientX - (rect?.left ?? 0),
    containerY: event.clientY - (rect?.top ?? 0),
  }
  pointer = { x, y, position }
  showAtPointer()
}

/** 顯示游標底下的點；沒有點就收起。redrawn：剛重畫過，點的位置可能不同 */
function showAtPointer(redrawn = false): void {
  const i = pointer ? pointAt(pointer.x, pointer.y, pointer.reach) : -1
  if (!pointer || i < 0) {
    clearHover()
    return
  }
  const info = statusInfo(i)
  tooltipData.value = { ...pointPayload(i), statusLabel: info.label, color: info.color, position: pointer.position }
  tooltipVisible.value = true
  // 重畫後同一點可能換了順序：看資料鍵
  const same = hoverIndex >= 0 && (redrawn ? keyOf(i) === hoverKey : i === hoverIndex)
  if (!same || redrawn) drawHover(i, info.color)
  hoverIndex = i
  hoverKey = keyOf(i)
  if (same) return
  emit('point-hover', pointPayload(i))
  emit('tooltip-show', tooltipData.value)
}

function clearHover(): void {
  pointer = null
  if (hoverIndex < 0) return
  hoverIndex = -1
  tooltipVisible.value = false
  drawHover(-1, '')
  emit('tooltip-hide')
}

/** 滑鼠離開；正在用鍵盤的十字線時不收它的提示 */
function onSurfaceLeave(): void {
  if (!aim.value) clearHover()
}

function drawHover(i: number, color: string): void {
  if (!hoverRef.value) return
  d3.select(hoverRef.value)
    .selectAll('circle')
    .data(i >= 0 ? [i] : [])
    .join('circle')
    .attr('cx', px[i])
    .attr('cy', py[i])
    .attr('r', props.pointRadius + 2.5)
    .attr('fill', color)
    .style('stroke', chartTheme.surface)
    .attr('stroke-width', 2)
}

function onSurfaceClick(event: MouseEvent): void {
  if (consumeClick() || !surfaceRef.value) return
  const [x, y] = d3.pointer(event, surfaceRef.value)
  const i = pointAt(x, y)
  if (i >= 0) emit('point-click', pointPayload(i))
}

/** 每重畫一次換一個；zoom、width、height 是畫的時候的縮放與大小 */
const drawn = shallowRef<{ zoom: d3.ZoomTransform; width: number; height: number } | null>(null)
// 主渲染：資料、尺寸、縮放、隱藏狀態任一改變就重畫
watchEffect(() => {
  renderAxes()
  renderPoints()
  renderHighlight()
  drawn.value = { zoom: zoomTransform.value, width: plot.value.width, height: plot.value.height }
})
// 縮放、平移、改變大小後點都移開了，提示收起。
// 🔧 資料更新則看游標底下現在是哪一點（原本一律收起，定時更新的看板上看到一半就不見）
watch(drawn, (now, before) => {
  // 用鍵盤時：畫面動了，看十字線底下現在是哪一點
  if (aim.value) return showAtAim(true)
  if (hoverIndex < 0) return
  if (now && before && now.zoom === before.zoom && now.width === before.width && now.height === before.height) showAtPointer(true)
  else clearHover()
})

// === 縮放（d3.zoom：滾輪縮放、拖曳平移） ===

let zoomBehavior: d3.ZoomBehavior<SVGRectElement, unknown> | null = null


function setupZoom(): void {
  const el = surfaceRef.value
  if (!el) return
  const { width: w, height: h } = plot.value
  // 縮放邊界換成基準比例尺下的像素範圍（Y 軸像素方向與數值相反）
  const xb = xZoomBounds.value.map((v) => baseX.value(v))
  const yb = yZoomBounds.value.map((v) => baseY.value(v))
  const tx0 = minOf(xb, 0)
  const tx1 = maxOf(xb, w)
  const ty0 = minOf(yb, 0)
  const ty1 = maxOf(yb, h)
  // 最小倍率：整個邊界剛好放得進繪圖區（資料都在設定範圍內時為 1，行為不變）
  const kMin = Math.min(1, w > 0 ? w / (tx1 - tx0) : 1, h > 0 ? h / (ty1 - ty0) : 1)
  // d3.zoom 把目前的 transform 存在元素的 __zoom 上，重新綁定時不會清掉 —— 手動歸零
  d3.select(el).property('__zoom', d3.zoomIdentity)
  zoomBehavior = d3
    .zoom<SVGRectElement, unknown>()
    .scaleExtent([kMin, Math.max(1, props.maxZoomScale)])
    .extent([[0, 0], [w, h]])
    .translateExtent([[tx0, ty0], [tx1, ty1]])
    // ✅ 已在全覽還往外滾時 d3.zoom 不會攔截，頁面照常捲動
    .filter((event: Event) => {
      if (!props.enableZoom) return false
      if (event.type === 'wheel') return wheelModifierPressed(event as WheelEvent, props.wheelZoomModifier)
      if (event.type === 'dblclick') return false // 雙擊改為重設縮放
      // Shift + 拖曳交給框選
      if (props.enableBoxSelect && (event as MouseEvent).shiftKey && event.type === 'mousedown') return false
      return !(event as MouseEvent).button
    })
    .on('zoom', (event: d3.D3ZoomEvent<SVGRectElement, unknown>) => {
      zoomTransform.value = event.transform
      const xDomain = xScale.value.domain() as [number, number]
      const yDomain = yScale.value.domain() as [number, number]
      if (!restoring) viewed = isZoomed.value ? { x: xDomain, y: yDomain } : null
      emit('zoom-change', { xDomain, yDomain, scale: event.transform.k })
    })
  // 全覽時手指上下滑是捲動頁面、左右滑是框選；放大之後才是平移
  const take = (gesture: TouchGesture): boolean => gesture === 'pinch' || isZoomed.value || (gesture === 'x' && !props.enableBoxSelect)
  d3.select(el).call(zoomBehavior).on('dblclick.zoom', null).call(letPageScroll, 'zoom', take)
}

/** 使用者放大、平移後看的範圍（資料座標）；全覽時為 null */
let viewed: { x: [number, number]; y: [number, number] } | null = null
let restoring = false
/** 座標範圍或大小變了之後，回到使用者看的那一塊。兩軸只能一起縮放，以整塊都看得到為準 */
function restoreView(): void {
  const el = surfaceRef.value
  // 資料一時是空的：等它回來再說
  if (!viewed || !el || !zoomBehavior || !parsed.value.xs.length) return
  const apart = (a: readonly number[], b: readonly number[]) => maxOf(a) < minOf(b) || maxOf(b) < minOf(a)
  // 換成完全不同的資料：那一塊什麼都沒有，回到全覽
  if (apart(viewed.x, xZoomBounds.value) || apart(viewed.y, yZoomBounds.value)) {
    resetZoom()
    return
  }
  const { width: w, height: h } = plot.value
  const [x0, x1] = viewed.x.map((v) => baseX.value(v))
  const [y0, y1] = viewed.y.map((v) => baseY.value(v))
  const [kMin, kMax] = zoomBehavior.scaleExtent()
  const k = Math.max(kMin, Math.min(kMax, w / Math.abs(x1 - x0), h / Math.abs(y1 - y0)))
  const at = d3.zoomIdentity.translate(w / 2 - (k * (x0 + x1)) / 2, h / 2 - (k * (y0 + y1)) / 2).scale(k)
  // 之後再變時還是以使用者自己選的那一塊為準，不能越算越偏
  restoring = true
  d3.select(el).call(zoomBehavior.transform, zoomBehavior.constrain()(at, [[0, 0], [w, h]], zoomBehavior.translateExtent()))
  restoring = false
}

/** 回到全覽 */
function resetZoom(): void {
  if (surfaceRef.value && zoomBehavior) {
    d3.select(surfaceRef.value).call(zoomBehavior.transform, d3.zoomIdentity)
  }
  zoomTransform.value = d3.zoomIdentity
  emit('zoom-reset')
}

// === 框選拖曳 ===

/** 指標位置（繪圖區像素，夾在繪圖區內） */
function plotPointer(event: MouseEvent): [number, number] {
  const el = surfaceEl ?? surfaceRef.value
  const [mx, my] = el ? d3.pointer(event, el) : [0, 0]
  const { width: w, height: h } = plot.value
  return [Math.max(0, Math.min(w, mx)), Math.max(0, Math.min(h, my))]
}

/** 滑鼠按住 Shift 拖曳；手指沒有 Shift，全覽時左右滑就是框選（放大之後是平移） */
const { onPointerdown, consumeClick, stop: stopBox } = usePointerDrag<[number, number]>({
  threshold: 0,
  start: (event) => (props.enableBoxSelect && (isTouch(event) ? !isZoomed.value : event.shiftKey) ? plotPointer(event) : null),
  move: (event, [x0, y0]) => {
    clearHover()
    const [x1, y1] = plotPointer(event)
    dragRect.value = { x0, y0, x1, y1 }
  },
  end: () => {
    const r = dragRect.value
    dragRect.value = null
    // 太小的框當作一般點擊
    if (!r || Math.abs(r.x1 - r.x0) < 3 || Math.abs(r.y1 - r.y0) < 3) return false
    const sx = xScale.value
    const sy = yScale.value
    setSelection({ x: [sx.invert(r.x0), sx.invert(r.x1)], y: [sy.invert(r.y0), sy.invert(r.y1)] })
  },
  cancel: () => (dragRect.value = null),
})
// 框到一半放上第二根手指：改成縮放
watch(zoomTransform, stopBox)

// === 鍵盤：一個可以移動的十字線 ===

/** 十字線（中間空出來，看得到底下的點） */
const AIM = 'M-14 0H-5M5 0H14M0 -14V-5M0 5V14'
/** 十字線指著哪裡（資料座標）；沒有用鍵盤時是 null */
const aim = shallowRef<{ x: number; y: number } | null>(null)
/** 十字線在繪圖區的位置（像素） */
const aimAt = computed<[number, number] | null>(() => aim.value && [xScale.value(aim.value.x), yScale.value(aim.value.y)])
/** 每按一次走多少（像素）；放大之後同樣一步走的數值就更細 */
const keyStep = () => Math.max(12, Math.min(plot.value.width, plot.value.height) / 20)
/** 正在用鍵盤框選：提示收起，才不會擋住正在框的地方 */
let boxing = false
let keyRun: KeyRun | null = null
function endAim(): void {
  boxing = false
  keyRun = null
  if (!aim.value) return
  aim.value = null
  clearHover()
}
/** 十字線現在的位置；還沒開始、或已經移到畫面外（滾輪縮放過）就從正中間開始 */
function aimFrom(): [number, number] {
  const { width: w, height: h } = plot.value
  const at = aimAt.value
  return at && at[0] >= 0 && at[0] <= w && at[1] >= 0 && at[1] <= h ? at : [w / 2, h / 2]
}
function aimTo(x: number, y: number): void {
  aim.value = { x: xScale.value.invert(x), y: yScale.value.invert(y) }
}
/** 走一步。放大之後先移動畫面，讓十字線留在中間；畫面到底了才往邊上走 */
function moveAim(key: string): void {
  const { width: w, height: h } = plot.value
  const step = keyStep()
  const [x, y] = aimFrom()
  const dx = key === 'ArrowRight' ? step : key === 'ArrowLeft' ? -step : 0
  const dy = key === 'ArrowDown' ? step : key === 'ArrowUp' ? -step : 0
  const [sx, sy] = panBy(pastMiddle(x, dx, w), pastMiddle(y, dy, h))
  aimTo(Math.max(0, Math.min(w, x + dx - sx)), Math.max(0, Math.min(h, y + dy - sy)))
  // 畫面有移動的，重畫之後才知道底下是哪一點（見 watch(drawn)）
  if (!sx && !sy) showAtAim()
}
/** 從 at 走 by 之後，超過正中間的部分（最多就是這一步） */
function pastMiddle(at: number, by: number, size: number): number {
  const over = Math.sign(by) * (at + by - size / 2)
  return Math.sign(by) * Math.max(0, Math.min(Math.abs(by), over))
}
/** 移動畫面；回傳實際移了多少（到底了就是 0） */
function panBy(dx: number, dy: number): [number, number] {
  const el = surfaceEl ?? surfaceRef.value
  if (!props.enableZoom || !el || !zoomBehavior || (!dx && !dy)) return [0, 0]
  const t = zoomTransform.value
  const { width: w, height: h } = plot.value
  const next = zoomBehavior.constrain()(t.translate(-dx / t.k, -dy / t.k), [[0, 0], [w, h]], zoomBehavior.translateExtent())
  const moved: [number, number] = [t.x - next.x, t.y - next.y]
  if (Math.abs(moved[0]) < 0.01 && Math.abs(moved[1]) < 0.01) return [0, 0]
  zoomBehavior.transform(d3.select(el), next)
  return moved
}
/** 顯示並念出十字線旁邊的點；走一步是一格，格子之間的點也都找得到 */
function showAtAim(redrawn = false): void {
  const at = aimAt.value
  if (!at || boxing) return
  const box = containerRef.value?.getBoundingClientRect()
  const [containerX, containerY] = [plot.value.left + at[0], plot.value.top + at[1]]
  const position = { containerX, containerY, pageX: containerX + (box?.left ?? 0), pageY: containerY + (box?.top ?? 0) }
  pointer = { x: at[0], y: at[1], reach: keyStep() * 0.75, position }
  showAtPointer(redrawn)
  const near = tooltipVisible.value ? tooltipData.value : null
  const text = near
    ? [near.statusLabel, ...tooltipLines.value]
    : [`X：${defaultEndFormat(xScale.value.domain())(aim.value!.x)}`, `Y：${defaultEndFormat(yScale.value.domain())(aim.value!.y)}`, i18n.value.statusScatter.nothing]
  announce.value = text.join(i18n.value.chart.clauseSeparator)
}

/** Shift + 方向鍵：從十字線往那個方向框大；沒有十字線時接著調整現有的框 */
function extendBox(key: string): void {
  const size = { x: plot.value.width, y: plot.value.height }
  const sx = xScale.value
  const sy = yScale.value
  if (!aim.value && !sel.value) aimTo(size.x / 2, size.y / 2)
  let from: KeyBox
  if (sel.value && (boxing || !aim.value)) {
    const { x, y } = sel.value
    const sorted = ([a, b]: [number, number]): [number, number] => (a < b ? [a, b] : [b, a])
    from = { x: sorted([sx(x[0]), sx(x[1])]), y: sorted([sy(y[0]), sy(y[1])]) }
  } else from = boxAround(...aimFrom(), props.pointRadius + 3, size)
  const next = stretchBox(from, keyRun, key, size, boxStep(size.x, size.y))
  boxing = true
  keyRun = next.run
  clearHover()
  const { x, y } = next.box
  setSelection({ x: [sx.invert(x[0]), sx.invert(x[1])], y: [sy.invert(y[0]), sy.invert(y[1])] })
}

/** 方向鍵移動十字線、Enter 等同點那一點、Shift + 方向鍵框選、+ − 縮放、0 重設、Esc 依序收起 */
function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event) || event.key === 'Shift') return
  const { key } = event
  if (!parsed.value.xs.length) return
  if (event.shiftKey && isArrow(key) && props.enableBoxSelect) {
    event.preventDefault()
    extendBox(key)
    return
  }
  if (boxing) {
    boxing = false
    keyRun = null
    // 框好了：Enter 確定、Esc 取消，十字線都還在原來的地方
    if (key === 'Enter' || key === ' ' || key === 'Escape') {
      event.preventDefault()
      if (key === 'Escape') clearSelection()
      showAtAim()
      return
    }
  }
  if (key === 'Escape') {
    if (aim.value) endAim()
    else if (sel.value) clearSelection()
    else if (isZoomed.value) resetZoom()
    else return
  } else if (isArrow(key)) moveAim(key)
  else if ((key === 'Enter' || key === ' ') && aim.value && hoverIndex >= 0) emit('point-click', pointPayload(hoverIndex))
  else if (!zoomByKey(key)) return
  event.preventDefault()
}
/** 以十字線（沒有就是正中間）為中心縮放；不是縮放的鍵回傳 false */
function zoomByKey(key: string): boolean {
  const el = surfaceEl ?? surfaceRef.value
  if (!props.enableZoom || !el || !zoomBehavior) return false
  if (key === '+' || key === '=') zoomBehavior.scaleBy(d3.select(el), 1.5, aimFrom())
  else if (key === '-' || key === '_') zoomBehavior.scaleBy(d3.select(el), 1 / 1.5, aimFrom())
  else if (key === '0') resetZoom()
  else return false
  return true
}
const keyHint = computed(() => {
  const l = i18n.value
  return [l.statusScatter.keyHint, props.enableBoxSelect && l.chart.boxKeys, props.enableZoom && l.chart.zoomKeys].filter(Boolean).join(l.chart.clauseSeparator)
})

// 繪圖區大小或範圍改變：舊的 transform 是像素位移，已經對不上 —— 重設邊界，再換算成同一塊範圍。
// 🔧 比較內容：原本資料一更新（範圍沒變也一樣）就回到全覽，放大看到一半會被拉走
watch(
  () => [plot.value.width, plot.value.height, ...baseXDomain.value, ...baseYDomain.value, ...xZoomBounds.value, ...yZoomBounds.value].join(),
  () => {
    if (!surfaceRef.value) return
    if (zoomBehavior) d3.select(surfaceRef.value).on('.zoom', null)
    zoomTransform.value = d3.zoomIdentity
    setupZoom()
    restoreView()
  }
)

// === 生命週期 ===

/** 註冊監聽的元素（卸載時 template ref 已是 null，要記住元素本身才移除得掉） */
let surfaceEl: SVGRectElement | null = null

onMounted(() => {
  surfaceEl = surfaceRef.value
  surfaceEl?.addEventListener('mousemove', onSurfaceMove)
  surfaceEl?.addEventListener('mouseleave', onSurfaceLeave)
  surfaceEl?.addEventListener('click', onSurfaceClick)
  surfaceEl?.addEventListener('dblclick', resetZoom)
  // Shift + 按下時由框選處理（d3.zoom 的 filter 會讓開）
  surfaceEl?.addEventListener('pointerdown', onPointerdown)
  setupZoom()

  emit('chart-ready', { width: effectiveWidth.value, height: effectiveHeight.value })
})

onUnmounted(() => {
  // 1. d3.zoom（實例事件）
  if (surfaceEl) d3.select(surfaceEl).on('.zoom', null)
  zoomBehavior = null
  // 2. DOM 事件
  surfaceEl?.removeEventListener('mousemove', onSurfaceMove)
  surfaceEl?.removeEventListener('mouseleave', onSurfaceLeave)
  surfaceEl?.removeEventListener('click', onSurfaceClick)
  surfaceEl?.removeEventListener('dblclick', resetZoom)
  surfaceEl?.removeEventListener('pointerdown', onPointerdown)
  surfaceEl = null
})

defineExpose({
  resetZoom,
  containerRef,
  /** 目前的框選結果 */
  getSelection: () => selectionInfo.value,
  setSelection,
  clearSelection,
})
</script>

<style scoped>
.status-scatter-map {
  position: relative;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
}

/* 三層疊在一起：底層 SVG（格線、軸）→ Canvas（資料點）→ 上層 SVG（標記、事件） */
.ssm-layer {
  position: absolute;
  left: 0;
  top: 0;
  display: block;
  overflow: visible;
}

.ssm-canvas {
  position: absolute;
  display: block;
  pointer-events: none;
}

.ssm-surface {
  fill: transparent;
  pointer-events: all;
}

.ssm-surface.is-zoomed {
  cursor: grab;
}

.ssm-surface.is-zoomed:active {
  cursor: grabbing;
}

.ssm-surface.is-selecting {
  cursor: crosshair;
}

.ssm-focus:focus {
  outline: none;
}

.ssm-focus:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: -2px;
}

:deep(.ssm-select) {
  pointer-events: none;
}

:deep(.ssm-select-box),
:deep(.ssm-select-drag) {
  fill: rgb(var(--t-accent) / 0.08);
  stroke: rgb(var(--t-accent));
  stroke-width: 1.5;
}

:deep(.ssm-select-drag) {
  stroke-dasharray: 4 3;
}

.ssm-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .ssm-link:hover {
    text-decoration: underline;
  }
}

.ssm-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}

:deep(.ssm-x-axis) text,
:deep(.ssm-y-axis) text {
  font-size: 12px;
  fill: rgb(var(--t-content-secondary));
}

:deep(.ssm-x-axis) path,
:deep(.ssm-y-axis) path,
:deep(.ssm-x-axis) line,
:deep(.ssm-y-axis) line {
  stroke: rgb(var(--t-stroke-medium));
}

.ssm-axis-label {
  font-size: 12px;
  fill: rgb(var(--t-content-secondary));
}

:deep(.ssm-grid) line {
  stroke-width: 1;
  shape-rendering: crispEdges;
}

:deep(.ssm-highlight),
:deep(.ssm-hover) {
  pointer-events: none;
}
</style>
