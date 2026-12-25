<template>
  <div ref="containerRef" class="capability-histogram" :style="containerStyle">
    <p v-if="title" class="ch-title text-sm font-semibold text-content-primary">{{ title }}</p>

    <div class="ch-body" :class="showStats && statsAt === 'bottom' ? 'flex-col' : 'flex-row'">
      <svg
        ref="svgRef"
        class="ch-svg select-none"
        :class="{ 'touch-pan-y touch-pinch-zoom': draggableSpecs }"
        :width="chartWidth"
        :height="chartHeight"
        role="img"
        tabindex="0"
        :aria-label="ariaSummary"
        @keydown="onKeydown"
        @blur="clearHover"
      >
        <g :transform="`translate(${M.left}, ${topPad})`">
          <!-- 格線與刻度 -->
          <g class="ch-grid" aria-hidden="true">
            <g v-for="t in yTicks" :key="`y${t.value}`">
              <line :x1="0" :x2="plotWidth" :y1="t.y" :y2="t.y" />
              <text class="ch-tick" :x="-8" :y="t.y" text-anchor="end" dominant-baseline="central">{{ t.label }}</text>
            </g>
            <text v-for="t in xTicks" :key="`x${t.value}`" class="ch-tick" :x="t.x" :y="plotHeight + 16" text-anchor="middle">{{ t.label }}</text>
            <line class="ch-baseline" :x1="0" :x2="plotWidth" :y1="plotHeight" :y2="plotHeight" />
          </g>

          <!-- 長條：規格外的組用紅色 -->
          <g
            v-for="(b, i) in barViews"
            :key="i"
            class="ch-bin"
            :class="{ 'is-hovered': hoverIndex === i, 'is-out': b.out, 'is-selected': b.selected, 'is-dimmed': rangeLocal && !b.selected }"
            :data-bin="i"
            :data-selected="b.selected || undefined"
            @mouseenter="onBinEnter(i, $event)"
            @mousemove="onBinMove(i, $event)"
            @mouseleave="clearHover"
            @click="onBinClick(i, $event)"
          >
            <!-- 整欄都是滑鼠目標（矮的長條也指得到） -->
            <rect class="ch-hit" :x="b.x" :y="0" :width="b.slotW" :height="plotHeight" />
            <path class="ch-bar" :d="b.path" :style="{ fill: b.color }" />
          </g>

          <!-- 常態曲線 -->
          <path v-if="showCurve && curvePath" class="ch-curve" :d="curvePath" aria-hidden="true" />
          <path v-if="showWithinCurve && withinCurvePath" class="ch-curve is-within" :d="withinCurvePath" aria-hidden="true" />

          <!-- 規格、目標、平均 -->
          <g v-for="m in markerViews" :key="m.key" class="ch-marker" :class="m.kind" aria-hidden="true">
            <line :x1="m.x" :x2="m.x" :y1="-4" :y2="plotHeight" />
            <text v-if="m.label" :x="m.label.x" :y="m.label.y" text-anchor="middle">{{ m.text }}</text>
          </g>

          <!-- 可拖曳的規格線（也可用方向鍵調整） -->
          <template v-if="draggableSpecs">
            <line
              v-for="h in specHandles"
              :key="`h-${h.key}`"
              class="ch-handle"
              :x1="h.x"
              :x2="h.x"
              :y1="-4"
              :y2="plotHeight"
              tabindex="0"
              role="slider"
              :aria-label="i18n.capability.dragSpec(h.label)"
              :aria-valuemin="h.min"
              :aria-valuemax="h.max"
              :aria-valuenow="h.value"
              :aria-valuetext="fmt(h.value)"
              :data-spec-handle="h.key"
              @pointerdown.stop="specDrag[h.key].onPointerdown"
              @keydown="onSpecKey(h.key, $event)"
            />
          </template>
        </g>
      </svg>

      <!-- 統計：指標一定有數字與文字，不只靠顏色 -->
      <div v-if="showStats" ref="sideRef" class="ch-side" :class="`is-${statsAt}`" :style="statsAt === 'right' ? { width: `${statsWidth}px` } : undefined">
        <dl class="ch-stats" :class="[`is-${statsAt}`, { 'is-flow': statsFlow }]">
          <div v-for="row in statRows" :key="row.key" class="ch-stat" :class="{ 'is-key': row.key === 'cpk' }">
            <dt>{{ row.label }}</dt>
            <dd>
              {{ row.value }}
              <span v-if="row.key === 'cpk' && cpkStatus" class="ch-status" :class="`is-${cpkStatus.level}`">
                <span class="ch-status-icon" aria-hidden="true">{{ cpkStatus.icon }}</span>{{ cpkStatus.label }}
              </span>
            </dd>
          </div>
        </dl>
        <!-- 選取範圍：點長條（Shift 延伸）或 Shift + 方向鍵。在圖下方時沒有選取也占著位置，選取時圖才不會變矮 -->
        <div v-if="rangeLocal && rangeStats" class="ch-range" :class="{ 'is-tall': statsFlow }" data-range-summary>
          <span class="font-semibold text-content-primary">{{ i18n.capability.rangeTitle }}</span>
          <span data-range-span>{{ i18n.capability.rangeSpan(fmt(rangeLocal[0]), fmt(rangeLocal[1])) }}</span>
          <span data-range-count>{{ i18n.capability.rangeCount(rangeStats.n, (rangeStats.share * 100).toFixed(1)) }}</span>
          <span v-if="rangeStats.n" data-range-mean>{{ i18n.capability.rangeMean(fmt(rangeStats.mean)) }}</span>
          <span v-if="rangeStats.outOfSpec" class="ch-range-out" data-range-out>{{ i18n.capability.rangeOut(rangeStats.outOfSpec) }}</span>
          <button type="button" class="ch-link touch-target" data-export-ignore data-clear-range @click="clearRange">{{ i18n.capability.clearRange }}</button>
        </div>
        <p v-else-if="statsAt === 'bottom' && rangeSelectable && values.length" class="ch-range is-hint" :class="{ 'is-tall': statsFlow }" data-export-ignore data-range-hint>{{ i18n.capability.rangeHint }}</p>
      </div>
    </div>

    <p v-if="!values.length" class="absolute inset-0 flex items-center justify-center text-sm text-content-tertiary">{{ emptyText ?? i18n.chart.noData }}</p>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>

    <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
      <div
        v-if="tooltipVisible && tooltipData && enableTooltip"
        v-tip
        class="pointer-events-none absolute z-30 min-w-32 rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
        role="tooltip"
        :style="tooltipStyle"
        data-tooltip
        data-export-ignore
      >
        <div class="flex items-baseline gap-1.5">
          <span class="text-sm font-semibold text-content-primary">{{ i18n.chart.records(tooltipData.count) }}</span>
          <span class="text-content-secondary">{{ (tooltipData.share * 100).toFixed(1) }}%</span>
        </div>
        <div class="text-content-secondary">{{ fmt(tooltipData.x0) }} ～ {{ fmt(tooltipData.x1) }}</div>
        <div v-for="line in tooltipLines" :key="line" class="text-content-tertiary">{{ line }}</div>
      </div>
    </slot>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch, watchEffect } from 'vue'
import * as d3 from 'd3'
import { chartPalette } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useLiveTooltip } from './composables/useLiveTooltip'
import { usePointerDrag } from './composables/usePointerDrag'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useKeepFocus } from './composables/useKeepFocus'
import { fitTickCount, axisRoom, tickX } from './utils/axisLabels'
import type { ChartMargin } from './types/chart.types'
import { placeLabels, type TextSpot } from './utils/labelPlacement'
import { capabilityRangeStats, computeCapability, normalPdf, snapToStep, type CapabilityResult } from './utils/spc'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { numberText, ticksFormat } from './utils/numberText'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { maxOf, minOf } from './utils/extent'

/**
 * CapabilityHistogram —— 直方圖 + 製程能力（Cp、Cpk、Pp、Ppk）
 *
 * - 量測值的分布，標出規格上下限（LSL／USL）、目標與平均；疊上常態曲線
 * - Cp、Cpk 用組內標準差（移動全距或子組全距），Pp、Ppk 用整體標準差
 * - Cpk 依門檻顯示「達標／尚可／不足」（圖示 + 文字）
 * - 完全落在規格外的組畫成紅色；規格外的 PPM（實際與常態預估）
 */

type Row = Record<string, unknown>

/** 一個組（長條）的事件 payload */
export interface HistogramBin {
  index: number
  /** 組的下界（含） */
  x0: number
  /** 組的上界（不含；最後一組含） */
  x1: number
  count: number
  /** 佔全部的比例（0～1） */
  share: number
  /** 整組都在規格外 */
  outOfSpec: boolean
  /** 這一組的數值 */
  values: number[]
}

export interface HistogramTooltip extends HistogramBin {
  position: { containerX: number; containerY: number }
}

interface CapabilityHistogramProps {
  // === 基礎配置 ===
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  /** 四周留白；左邊沒給時照最長的筆數留 */
  margin?: Partial<ChartMargin>

  // === 數據配置 ===
  /** 量測值：數字陣列，或物件陣列（valueField） */
  data: Array<number | Row>

  // === 欄位映射 ===
  valueField?: string

  // === 規格配置 ===
  lsl?: number | null
  usl?: number | null
  target?: number | null

  // === 計算配置 ===
  /** 組內標準差的子組大小：1 用移動全距、2～10 用全距、更大用標準差（資料要依生產順序排列） */
  subgroupSize?: number
  /** 組數；未指定時依 Freedman–Diaconis 自動決定（5～60 組） */
  binCount?: number | null
  /** Cpk 的門檻：[尚可, 達標]，預設 [1.0, 1.33] */
  cpkThresholds?: [number, number]

  // === 視覺配置 ===
  title?: string
  valueFormat?: ((value: number) => string) | null
  /** 疊上整體常態曲線 */
  showCurve?: boolean
  /** 疊上組內常態曲線（虛線） */
  showWithinCurve?: boolean
  showStats?: boolean
  statsPosition?: 'right' | 'bottom'
  statsWidth?: number
  emptyText?: string

  // === 互動配置 ===
  enableTooltip?: boolean
  /** 選取的數值範圍（v-model:range）；點長條選一組、Shift 點擊延伸 */
  range?: [number, number] | null
  /** 點長條可選取範圍 */
  rangeSelectable?: boolean
  /** 規格線可拖曳（或用方向鍵調整），送出 update:lsl / update:usl，指標即時重算 */
  draggableSpecs?: boolean

  // === 企業級擴展點 ===
  customRenderers?: {
    /** 自訂長條顏色（回傳 null 用預設） */
    barColor?: (bin: HistogramBin) => string | null | undefined
    /** 自訂提示框內容（每行一個字串，筆數與範圍之下） */
    tooltip?: (bin: HistogramBin) => string[]
  }
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const props = withDefaults(defineProps<CapabilityHistogramProps>(), {
  width: 760,
  height: 340,
  autoResize: false,
  debounceDelay: 150,
  margin: undefined,
  valueField: 'value',
  lsl: null,
  usl: null,
  target: null,
  subgroupSize: 1,
  binCount: null,
  cpkThresholds: () => [1.0, 1.33],
  title: '',
  valueFormat: null,
  showCurve: true,
  showWithinCurve: false,
  showStats: true,
  statsPosition: 'right',
  statsWidth: 210,
  emptyText: undefined,
  enableTooltip: true,
  range: null,
  rangeSelectable: true,
  draggableSpecs: false,
  customRenderers: () => ({}),
})

const emit = defineEmits<{
  'chart-ready': [payload: { width: number; height: number }]
  'chart-resize': [payload: { width: number; height: number }]
  'bin-hover': [payload: HistogramBin]
  'bin-click': [payload: HistogramBin]
  'tooltip-show': [payload: HistogramTooltip]
  'tooltip-hide': []
  'capability-change': [payload: CapabilityResult]
  'update:range': [range: [number, number] | null]
  'update:lsl': [value: number]
  'update:usl': [value: number]
}>()
useKeepFocus()

const containerRef = ref<HTMLDivElement | null>(null)
const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (size) => emit('chart-resize', size))
useTouchHover(containerRef, { clear: clearHover, marks: '.ch-bin' })

const containerStyle = computed(() =>
  props.autoResize ? { width: '100%', height: '100%' } : { width: `${props.width}px`, height: `${props.height}px` }
)

// === 資料與指標 ===

const values = computed<number[]>(() =>
  (props.data ?? [])
    .map((d) => (typeof d === 'number' ? d : Number(d[props.valueField])))
    .filter((v) => Number.isFinite(v))
)

const spec = (v: number | null | undefined) => (v !== null && v !== undefined && Number.isFinite(v) ? v : null)

// 規格線：拖曳時先改本地值、指標即時重算，放開才送出
const lslLocal = ref<number | null>(spec(props.lsl))
const uslLocal = ref<number | null>(spec(props.usl))
watch(
  () => props.lsl,
  (v) => (lslLocal.value = spec(v))
)
watch(
  () => props.usl,
  (v) => (uslLocal.value = spec(v))
)

const capability = computed<CapabilityResult>(() =>
  computeCapability({ values: values.value, lsl: lslLocal.value, usl: uslLocal.value, subgroupSize: props.subgroupSize })
)

watch(capability, (c) => emit('capability-change', c))

const fmt = (v: number) => {
  const [lo, hi] = xScale.value.domain()
  return props.valueFormat ? props.valueFormat(v) : numberText(v, 3, hi - lo, 4)
}
const fmtIndex = (v: number | null) => (v === null ? '—' : v.toFixed(2))
const fmtPpm = (v: number) => (v >= 100 ? Math.round(v).toLocaleString() : v.toFixed(1))

/** Cpk 的判定：圖示 + 文字（狀態色不單獨表達意思） */
const cpkStatus = computed(() => {
  const k = capability.value.cpk
  if (k === null) return null
  const [ok, good] = props.cpkThresholds
  if (k >= good) return { level: 'good', label: i18n.value.capability.good, icon: '✓' }
  if (k >= ok) return { level: 'warning', label: i18n.value.capability.warning, icon: '!' }
  return { level: 'critical', label: i18n.value.capability.critical, icon: '✕' }
})

const statRows = computed(() => {
  const c = capability.value
  const n = c.n
  const l = i18n.value.capability
  return [
    { key: 'n', label: l.n, value: n.toLocaleString() },
    { key: 'mean', label: i18n.value.chart.mean, value: n ? fmt(c.mean) : '—' },
    { key: 'sOverall', label: l.sigmaOverall, value: Number.isFinite(c.sigmaOverall) ? fmt(c.sigmaOverall) : '—' },
    { key: 'sWithin', label: l.sigmaWithin, value: Number.isFinite(c.sigmaWithin) ? fmt(c.sigmaWithin) : '—' },
    { key: 'cp', label: 'Cp', value: fmtIndex(c.cp) },
    { key: 'cpk', label: 'Cpk', value: fmtIndex(c.cpk) },
    { key: 'pp', label: 'Pp', value: fmtIndex(c.pp) },
    { key: 'ppk', label: 'Ppk', value: fmtIndex(c.ppk) },
    { key: 'ppmObs', label: l.ppmObserved, value: fmtPpm(c.ppmObserved.total) },
    { key: 'ppmExp', label: l.ppmExpected, value: fmtPpm(c.ppmExpected.total) },
  ]
})

// === 版面 ===

const TITLE_H = 24
/** 統計放右邊時與圖的間隔（.ch-body 的 gap） */
const GAP = 16
/** 圖至少這麼寬，統計才放右邊 */
const MIN_BESIDE = 220
/** 統計放下方時圖至少這麼高 */
const MIN_ABOVE = 120

/** 統計實際放哪裡：放右邊會把圖擠到看不清楚（手機、窄面板）時改放下方；很矮的圖例外 */
const statsAt = computed<'right' | 'bottom'>(() => {
  if (props.statsPosition === 'bottom') return 'bottom'
  const beside = effectiveWidth.value - props.statsWidth - GAP
  return beside >= MIN_BESIDE || (beside >= 160 && effectiveHeight.value < 240) ? 'right' : 'bottom'
})
/** 下方排不到三欄時改成一個接一個，不然十個數字要占十列 */
const statsCols = computed(() => Math.floor((effectiveWidth.value + 16) / 176))
const statsFlow = computed(() => statsAt.value === 'bottom' && statsCols.value < 3)

/** 統計區實際多高（放下方時含與圖的間隔）：掛載後、內容改變時量，在畫面出來之前就更新好 */
const sideRef = ref<HTMLElement | null>(null)
const sideMeasured = ref(0)

const chartWidth = computed(() => {
  const w = effectiveWidth.value
  return Math.max(0, props.showStats && statsAt.value === 'right' ? w - props.statsWidth - GAP : w)
})
const chartHeight = computed(() => {
  const h = effectiveHeight.value - (props.title ? TITLE_H : 0)
  if (!props.showStats || statsAt.value === 'right') return Math.max(0, h)
  // 🔧 容器沒有固定高度時量到的就是圖加統計：統計的高度要剛剛好，差一點圖就會越量越高（或越矮）
  return Math.max(MIN_ABOVE, h - sideMeasured.value)
})
const M = computed(() => ({
  top: props.margin?.top ?? 30,
  right: props.margin?.right ?? 16,
  bottom: props.margin?.bottom ?? 28,
  left: props.margin?.left ?? axisRoom([yDomain.value[1].toLocaleString()], 11, { min: 44, max: chartWidth.value * 0.35 }),
}))
const plotWidth = computed(() => Math.max(0, chartWidth.value - M.value.left - M.value.right))
/** 上方要留幾排給規格、目標、平均的文字 */
const topPad = computed(() => Math.max(M.value.top, 8 - minOf(markerViews.value.map((m) => (m.label ? m.label.y - 9 : 0)), 0)))
const plotHeight = computed(() => Math.max(0, chartHeight.value - topPad.value - M.value.bottom))

// === 分組 ===

/** 自動組數：Freedman–Diaconis（四分位距為 0 時用 Sturges），夾在 5～60 */
function autoBinCount(vs: number[]): number {
  const n = vs.length
  if (n < 2) return 5
  const sorted = [...vs].sort((a, b) => a - b)
  const iqr = (d3.quantileSorted(sorted, 0.75) ?? 0) - (d3.quantileSorted(sorted, 0.25) ?? 0)
  const range = sorted[n - 1] - sorted[0]
  const fd = iqr > 0 && range > 0 ? Math.ceil(range / (2 * iqr * Math.cbrt(1 / n))) : Math.ceil(Math.log2(n) + 1)
  return Math.min(60, Math.max(5, fd))
}

const bins = computed<HistogramBin[]>(() => {
  const vs = values.value
  if (!vs.length) return []
  const lo = minOf(vs)
  const hi = maxOf(vs)
  const count = props.binCount && props.binCount > 0 ? Math.floor(props.binCount) : autoBinCount(vs)
  // 🔧 所有值都一樣時給一點寬度，否則只有一個寬度 0 的組
  const [a, b] = lo === hi ? [lo - 0.5, hi + 0.5] : [lo, hi]
  const width = (b - a) / count
  const thresholds = d3.range(1, count).map((i) => a + i * width)
  const groups = d3.bin().domain([a, b]).thresholds(thresholds)(vs)
  const l = lslLocal.value
  const u = uslLocal.value
  return groups.map((g, index) => {
    const x0 = g.x0 ?? a
    const x1 = g.x1 ?? b
    return {
      index,
      x0,
      x1,
      count: g.length,
      share: g.length / vs.length,
      outOfSpec: (l !== null && x1 <= l) || (u !== null && x0 >= u),
      values: [...g],
    }
  })
})

/** X 範圍：資料、規格、目標與平均 ±3σ 都要放得下 */
const xDomain = computed<[number, number]>(() => {
  const c = capability.value
  const pts = [...values.value]
  for (const v of [lslLocal.value, uslLocal.value, spec(props.target)]) if (v !== null) pts.push(v)
  if (Number.isFinite(c.mean) && Number.isFinite(c.sigmaOverall)) pts.push(c.mean - 3 * c.sigmaOverall, c.mean + 3 * c.sigmaOverall)
  if (!pts.length) return [0, 1]
  let lo = minOf(pts)
  let hi = maxOf(pts)
  if (lo === hi) {
    lo -= 1
    hi += 1
  }
  const pad = (hi - lo) * 0.03
  return [lo - pad, hi + pad]
})

// 拖曳規格線時凍結 x 範圍，避免軸跟著跳
const frozenDomain = ref<[number, number] | null>(null)
const xScale = computed(() => d3.scaleLinear().domain(frozenDomain.value ?? xDomain.value).range([0, plotWidth.value]))

/** 曲線（期望筆數）與長條同一個尺度：n × 組寬 × 機率密度 */
function curve(sigma: number): string {
  const c = capability.value
  const bw = bins.value.length ? bins.value[0].x1 - bins.value[0].x0 : 0
  if (!c.n || !(sigma > 0) || !(bw > 0) || plotWidth.value <= 0) return ''
  const [d0, d1] = xDomain.value
  const pts = d3.range(0, 121).map((i) => d0 + ((d1 - d0) * i) / 120)
  const line = d3
    .line<number>()
    .x((x) => xScale.value(x))
    .y((x) => yScale.value(c.n * bw * normalPdf(x, c.mean, sigma)))
  return line(pts) ?? ''
}

/** 縱軸的範圍（取整到刻度） */
const yDomain = computed(() => {
  const c = capability.value
  const bw = bins.value.length ? bins.value[0].x1 - bins.value[0].x0 : 0
  let max = d3.max(bins.value, (b) => b.count) ?? 1
  // 曲線的峰值也要放得下
  for (const s of [c.sigmaOverall, props.showWithinCurve ? c.sigmaWithin : NaN]) {
    if (s > 0 && bw > 0) max = Math.max(max, c.n * bw * normalPdf(c.mean, c.mean, s))
  }
  return d3.scaleLinear().domain([0, Math.max(1, max) * 1.05]).nice().domain()
})
const yScale = computed(() => d3.scaleLinear().domain(yDomain.value).range([plotHeight.value, 0]))

const curvePath = computed(() => curve(capability.value.sigmaOverall))
const withinCurvePath = computed(() => curve(capability.value.sigmaWithin))

const yTicks = computed(() =>
  yScale.value
    .ticks(Math.max(2, Math.floor(plotHeight.value / 40)))
    .filter((v) => Number.isInteger(v))
    .map((v) => ({ value: v, y: yScale.value(v), label: v.toLocaleString() }))
)

const xTicks = computed(() => {
  const at = (n: number) => {
    const ticks = xScale.value.ticks(n)
    const text = ticksFormat(ticks, props.valueFormat)
    return ticks.map((v) => ({ value: v, x: tickX(xScale.value(v), text(v), 11, plotWidth.value + M.value.right, -M.value.left), label: text(v) }))
  }
  return at(fitTickCount(Math.max(2, Math.floor(plotWidth.value / 80)), (n) => at(n).map((t) => ({ at: t.x, text: t.label }))))
})

/** 長條：上緣 2px 圓角、基線方角；相鄰長條之間留縫 */
const barViews = computed(() => {
  const xs = xScale.value
  const ys = yScale.value
  return bins.value.map((b) => {
    const x0 = xs(b.x0)
    const slotW = Math.max(0, xs(b.x1) - x0)
    const gap = slotW >= 6 ? 2 : slotW >= 3 ? 1 : 0
    const w = Math.max(0, slotW - gap)
    const x = x0 + gap / 2
    const top = ys(b.count)
    const h = plotHeight.value - top
    const r = Math.min(2, w / 2, h)
    const path =
      h > 0 && w > 0
        ? `M${x},${plotHeight.value} V${top + r} A${r},${r} 0 0 1 ${x + r},${top} H${x + w - r} A${r},${r} 0 0 1 ${x + w},${top + r} V${plotHeight.value} Z`
        : ''
    const custom = props.customRenderers.barColor?.(b)
    return { x: x0, slotW, path, out: b.outOfSpec, selected: inRange(b), color: custom || (b.outOfSpec ? chartPalette.critical : chartPalette.primary) }
  })
})

/** 規格線、目標、平均；文字太近時往上錯開，靠邊時往內移 */
const markerViews = computed(() => {
  const c = capability.value
  const items = [
    { key: 'lsl', kind: 'is-spec', value: lslLocal.value, text: 'LSL' },
    { key: 'usl', kind: 'is-spec', value: uslLocal.value, text: 'USL' },
    { key: 'target', kind: 'is-target', value: spec(props.target), text: i18n.value.chart.target },
    { key: 'mean', kind: 'is-mean', value: c.n ? c.mean : null, text: i18n.value.chart.mean },
  ]
    .filter((m): m is { key: string; kind: string; value: number; text: string } => m.value !== null && Number.isFinite(m.value))
    .map((m) => ({ ...m, text: `${m.text} ${fmt(m.value)}`, x: xScale.value(m.value) }))
  const rows = (x: number) => items.map((_m, i): TextSpot => ({ x, y: -10 - i * 12, anchor: 'middle' }))
  const labels = placeLabels(
    items.map((m) => ({ text: m.text, spots: rows(m.x) })),
    { fontSize: 11, within: { left: -M.value.left, right: plotWidth.value + M.value.right }, gap: 4 }
  )
  return items.map((m, i) => ({ ...m, label: labels[i] }))
})

watchEffect(
  () => {
    // 這些會改變統計區的高度
    void [effectiveWidth.value, statsAt.value, statRows.value, cpkStatus.value, rangeStats.value, i18n.value]
    sideMeasured.value = statsAt.value === 'bottom' ? (sideRef.value?.offsetHeight ?? 0) : 0
  },
  { flush: 'post' }
)

const ariaSummary = computed(() => {
  const c = capability.value
  const l = i18n.value
  const name = props.title || l.capability.title
  if (!c.n) return l.chart.empty(name)
  return l.chart.titled(name, l.capability.summary(c.n, fmt(c.mean), fmtIndex(c.cpk), cpkStatus.value?.label ?? '', fmtIndex(c.ppk))) + (props.rangeSelectable ? l.capability.rangeKeyHint : '')
})

// === 互動 ===

const hoverIndex = ref(-1)
/** 用鍵盤移到的：提示框對齊長條，不是游標 */
let atBar = false
const tooltipData = ref<HistogramTooltip | null>(null)
const tooltipVisible = ref(false)
const liveText = ref('')

const tooltipLines = computed(() => {
  const t = tooltipData.value
  if (!t) return []
  if (props.customRenderers.tooltip) return props.customRenderers.tooltip(t)
  return t.outOfSpec ? [i18n.value.chart.outOfSpec] : []
})

const vTip = useTooltipFit()
const tooltipStyle = computed(() => {
  const t = tooltipData.value
  if (!t) return {}
  return tooltipPlacement(t.position.containerX, t.position.containerY, effectiveWidth.value, effectiveHeight.value)
})

function show(i: number, x: number, y: number): void {
  const b = bins.value[i]
  if (!b) return
  const changed = i !== hoverIndex.value
  hoverIndex.value = i
  tooltipData.value = { ...b, position: { containerX: x, containerY: y } }
  tooltipVisible.value = true
  if (changed) {
    emit('bin-hover', b)
    emit('tooltip-show', tooltipData.value)
    liveText.value = i18n.value.capability.bin(fmt(b.x0), fmt(b.x1), b.count, b.outOfSpec)
  }
}

/** 長條頂端：鍵盤移到時提示框的位置 */
function spotOf(i: number): { containerX: number; containerY: number } {
  const v = barViews.value[i]
  return { containerX: M.value.left + v.x + v.slotW / 2, containerY: (props.title ? TITLE_H : 0) + topPad.value + yScale.value(bins.value[i].count) }
}
// 🔧 資料更新時滑鼠沒動，提示框還是舊的筆數
useLiveTooltip(
  tooltipData,
  tooltipVisible,
  () => {
    const i = hoverIndex.value
    return bins.value[i] ? { ...bins.value[i], ...(atBar ? { position: spotOf(i) } : {}) } : null
  },
  clearHover
)

function pointer(event: MouseEvent): { x: number; y: number } {
  const rect = containerRef.value?.getBoundingClientRect()
  return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) }
}

function onBinEnter(i: number, event: MouseEvent): void {
  const p = pointer(event)
  atBar = false
  show(i, p.x, p.y)
}

function onBinMove(i: number, event: MouseEvent): void {
  const p = pointer(event)
  atBar = false
  show(i, p.x, p.y)
}

function onBinClick(i: number, event?: MouseEvent): void {
  const b = bins.value[i]
  if (!b) return
  emit('bin-click', b)
  pickBin(i, !!event?.shiftKey)
}

// === 選取範圍 ===

const rangeLocal = ref<[number, number] | null>(props.range ? [props.range[0], props.range[1]] : null)
watch(
  () => props.range,
  (v) => (rangeLocal.value = v ? [v[0], v[1]] : null)
)
/** 組的中點落在範圍內就算選到 */
function inRange(b: HistogramBin): boolean {
  const r = rangeLocal.value
  if (!r) return false
  const mid = (b.x0 + b.x1) / 2
  return mid >= Math.min(r[0], r[1]) && mid <= Math.max(r[0], r[1])
}
const rangeStats = computed(() => (rangeLocal.value ? capabilityRangeStats(values.value, rangeLocal.value[0], rangeLocal.value[1], lslLocal.value, uslLocal.value) : null))
let anchor = -1
/** announce：念出範圍與筆數（選單一組時已念過該組，不重複） */
function setRange(r: [number, number] | null, announce = true): void {
  rangeLocal.value = r
  emit('update:range', r ? [r[0], r[1]] : null)
  if (announce && r && rangeStats.value) liveText.value = `${i18n.value.capability.rangeSpan(fmt(r[0]), fmt(r[1]))}, ${i18n.value.capability.rangeCount(rangeStats.value.n, (rangeStats.value.share * 100).toFixed(1))}`
}
/** 點一組：選這一組（再點一次取消）；extend 時從錨點延伸到這一組 */
function pickBin(i: number, extend: boolean): void {
  if (!props.rangeSelectable) return
  const b = bins.value[i]
  if (!b) return
  const a = bins.value[anchor]
  if (extend && a) {
    setRange([Math.min(a.x0, b.x0), Math.max(a.x1, b.x1)])
    return
  }
  const only = barViews.value.filter((v) => v.selected).length === 1
  if (only && inRange(b)) {
    clearRange()
    return
  }
  anchor = i
  setRange([b.x0, b.x1], false)
}
function clearRange(): void {
  anchor = -1
  rangeLocal.value = null
  emit('update:range', null)
  liveText.value = i18n.value.capability.rangeCleared
}

// === 拖曳規格線 ===

const svgRef = ref<SVGSVGElement | null>(null)
const specHandles = computed(() => {
  const [lo, hi] = xScale.value.domain()
  return (['lsl', 'usl'] as const)
    .map((key) => ({ key, label: key === 'lsl' ? 'LSL' : 'USL', value: key === 'lsl' ? lslLocal.value : uslLocal.value }))
    .filter((h): h is { key: 'lsl' | 'usl'; label: string; value: number } => h.value !== null)
    .map((h) => ({ ...h, x: xScale.value(h.value), min: (h.key === 'usl' ? lslLocal.value : null) ?? lo, max: (h.key === 'lsl' ? uslLocal.value : null) ?? hi }))
})
/** 調整的最小單位：x 軸刻度間距的 1/10 */
const specStep = computed(() => {
  const ticks = xScale.value.ticks(8)
  const [lo, hi] = xScale.value.domain()
  return (ticks.length > 1 ? ticks[1] - ticks[0] : (hi - lo) / 10) / 10
})
/** 保持 LSL < USL */
function clampSpec(key: 'lsl' | 'usl', v: number): number {
  const s = specStep.value
  if (key === 'lsl' && uslLocal.value !== null) return Math.min(v, uslLocal.value - s)
  if (key === 'usl' && lslLocal.value !== null) return Math.max(v, lslLocal.value + s)
  return v
}
function setSpecLocal(key: 'lsl' | 'usl', v: number): void {
  const next = snapToStep(clampSpec(key, v), specStep.value)
  if (key === 'lsl') lslLocal.value = next
  else uslLocal.value = next
}
const dragSpec = (key: 'lsl' | 'usl') =>
  usePointerDrag<{ before: number | null }>({
    threshold: 0,
    start: () => {
      if (!props.draggableSpecs) return null
      frozenDomain.value = [...xScale.value.domain()] as [number, number]
      return { before: key === 'lsl' ? lslLocal.value : uslLocal.value }
    },
    move: (e) => {
      const r = svgRef.value?.getBoundingClientRect()
      const x = Math.max(0, Math.min(plotWidth.value, e.clientX - (r?.left ?? 0) - M.value.left))
      setSpecLocal(key, xScale.value.invert(x))
    },
    end: () => {
      frozenDomain.value = null
      commitSpec(key)
    },
    press: () => (frozenDomain.value = null),
    cancel: ({ before }) => {
      frozenDomain.value = null
      if (before !== null) setSpecLocal(key, before)
    },
  })
const specDrag = { lsl: dragSpec('lsl'), usl: dragSpec('usl') }
function commitSpec(key: 'lsl' | 'usl'): void {
  const v = key === 'lsl' ? lslLocal.value : uslLocal.value
  if (v === null) return
  if (key === 'lsl') emit('update:lsl', v)
  else emit('update:usl', v)
  liveText.value = i18n.value.capability.specSet(key === 'lsl' ? 'LSL' : 'USL', fmt(v), fmtIndex(capability.value.cpk))
}
function onSpecKey(key: 'lsl' | 'usl', e: KeyboardEvent): void {
  if (isShortcut(e)) return
  if (e.key !== 'Escape') e.stopPropagation() // Esc 交給圖表：先收提示、清範圍，都沒有就放行給外面的對話框
  const cur = key === 'lsl' ? lslLocal.value : uslLocal.value
  if (cur === null || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return
  e.preventDefault()
  const d = specStep.value * (e.shiftKey ? 10 : 1) * (e.key === 'ArrowRight' ? 1 : -1)
  setSpecLocal(key, cur + d)
  commitSpec(key)
}

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const n = bins.value.length
  if (!n) return
  let i = hoverIndex.value
  const extend = event.shiftKey && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')
  if (extend && anchor < 0) anchor = hoverIndex.value >= 0 ? hoverIndex.value : 0
  if (event.key === 'ArrowRight') i = i < 0 ? 0 : Math.min(n - 1, i + 1)
  else if (event.key === 'ArrowLeft') i = i < 0 ? n - 1 : Math.max(0, i - 1)
  else if (event.key === 'Home') i = 0
  else if (event.key === 'End') i = n - 1
  else if (event.key === 'Enter' && i >= 0) {
    onBinClick(i)
    return
  } else if (event.key === 'Escape') {
    // 分層：先收提示，再清除選取範圍
    if (hoverIndex.value >= 0) clearHover()
    else if (rangeLocal.value) clearRange()
    else return
    event.preventDefault()
    return
  } else return
  event.preventDefault()
  const at = spotOf(i)
  atBar = true
  show(i, at.containerX, at.containerY)
  if (extend) pickBin(i, true)
}

function clearHover(): void {
  if (hoverIndex.value < 0) return
  hoverIndex.value = -1
  tooltipVisible.value = false
  emit('tooltip-hide')
}

/** 目前的製程能力指標 */
function getCapability(): CapabilityResult {
  return capability.value
}

onMounted(() => {
  emit('capability-change', capability.value)
  emit('chart-ready', { width: effectiveWidth.value, height: effectiveHeight.value })
})

defineExpose({
  getCapability,
  containerRef,
  /** 目前選取的數值範圍 */
  range: () => rangeLocal.value,
  /** 用程式選取範圍；null 清除 */
  selectRange: (r: [number, number] | null) => (r ? setRange([Math.min(r[0], r[1]), Math.max(r[0], r[1])]) : clearRange()),
  /** 選取範圍內的筆數、平均與規格外筆數 */
  rangeStats: () => rangeStats.value,
})
</script>

<style scoped>
.capability-histogram {
  position: relative;
  display: flex;
  flex-direction: column;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
}

.ch-title {
  height: 24px;
  line-height: 24px;
  padding: 0 8px;
}

.ch-body {
  display: flex;
  min-height: 0;
  flex: 1 1 0%;
  gap: 16px;
}

/* 統計放下方：間隔算在統計區裡，量到的高度就是圖以外的全部 */
.ch-body.flex-col {
  gap: 0;
}

.ch-svg {
  display: block;
  /* 可以縮：放在 grid / flex 裡時，格子才不會被圖目前的寬度撐住 */
  flex: 0 1 auto;
  min-width: 0;
  overflow: visible;
  outline: none;
}

.ch-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

.ch-grid line {
  stroke: rgb(var(--t-stroke-light));
  shape-rendering: crispEdges;
}

.ch-grid .ch-baseline {
  stroke: rgb(var(--t-stroke-medium));
}

.ch-tick {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  fill: rgb(var(--t-content-tertiary));
}

.ch-hit {
  fill: transparent;
}

.ch-bin {
  cursor: pointer;
}

.ch-bin.is-hovered .ch-hit {
  fill: rgb(var(--t-surface-secondary));
}

.ch-bin.is-selected .ch-hit {
  fill: rgb(var(--t-accent) / 0.12);
}

.ch-bin.is-dimmed .ch-bar {
  opacity: 0.35;
}

.ch-handle {
  stroke: transparent;
  stroke-width: 12;
  cursor: ew-resize;
  outline: none;
}

/* 手指沒有滑鼠準：可以抓的範圍加寬 */
@media (pointer: coarse) {
  .ch-handle {
    stroke-width: 28;
  }
}

.ch-handle:focus-visible {
  stroke: rgb(var(--t-stroke-focus) / 0.35);
}
@media (hover: hover) and (pointer: fine) {
  .ch-handle:hover {
    stroke: rgb(var(--t-stroke-focus) / 0.35);
  }
}

.ch-range {
  display: flex;
  flex-wrap: wrap;
  align-content: flex-start;
  gap: 0 8px;
  margin: 6px 0 0;
  padding: 4px 6px;
  border: 1px solid rgb(var(--t-stroke-light));
  border-radius: 6px;
  background: rgb(var(--t-surface-secondary));
  line-height: 18px;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--t-content-secondary));
}

/* 窄的時候說明與摘要都可能折成兩行：先留兩行 */
.ch-range.is-tall {
  min-height: 46px;
}

.ch-range.is-hint {
  border-color: transparent;
  background: none;
  color: rgb(var(--t-content-tertiary));
}

.ch-range .ch-range-out {
  color: rgb(var(--t-danger));
}

.ch-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  font-weight: 400;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .ch-link:hover {
    text-decoration: underline;
  }
}

.ch-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}

.ch-curve {
  fill: none;
  stroke: rgb(var(--t-content-primary));
  stroke-width: 2;
  stroke-linejoin: round;
  pointer-events: none;
}

.ch-curve.is-within {
  stroke: rgb(var(--t-content-secondary));
  stroke-dasharray: 5 4;
}

/* 線與字只是標示：滑過時底下那根長條的提示框不要閃一下 */
.ch-marker {
  pointer-events: none;
}

.ch-marker line {
  stroke-width: 1.5;
}

.ch-marker text {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  fill: rgb(var(--t-content-secondary));
}

.ch-marker.is-spec line {
  stroke: rgb(var(--t-danger-solid));
  stroke-width: 2;
}

.ch-marker.is-spec text {
  fill: rgb(var(--t-danger));
  font-weight: 600;
}

.ch-marker.is-target line {
  stroke: rgb(var(--t-content-secondary));
  stroke-dasharray: 4 3;
}

.ch-marker.is-mean line {
  stroke: rgb(var(--t-content-primary));
  stroke-width: 1;
}

.ch-side {
  font-size: 12px;
}

.ch-side.is-right {
  flex: none;
}

.ch-side.is-bottom {
  padding-top: 16px;
}

.ch-stats {
  margin: 0;
  display: grid;
  align-content: start;
  gap: 2px;
}

.ch-stats.is-bottom {
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  column-gap: 16px;
}

/* 窄的時候：數字一個接一個，自己換行 */
.ch-stats.is-flow {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 14px;
}

.ch-stats.is-flow .ch-stat {
  align-items: baseline;
  gap: 4px;
  padding: 0;
  border: 0;
}

.ch-stat {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 0;
  border-bottom: 1px solid rgb(var(--t-stroke-light));
}

.ch-stat dt {
  color: rgb(var(--t-content-secondary));
}

.ch-stat dd {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--t-content-primary));
}

.ch-stat.is-key dd {
  font-size: 14px;
  font-weight: 600;
}

.ch-status {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 12px;
  font-weight: 600;
  color: rgb(var(--t-content-primary));
}

.ch-status-icon {
  display: inline-flex;
  height: 14px;
  width: 14px;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  font-size: 9px;
  color: rgb(var(--t-content-on-solid));
}

.ch-status.is-good .ch-status-icon {
  background: rgb(var(--t-success-solid));
}

.ch-status.is-warning .ch-status-icon {
  background: rgb(var(--t-warning-solid));
}

.ch-status.is-critical .ch-status-icon {
  background: rgb(var(--t-danger-solid));
}
</style>
