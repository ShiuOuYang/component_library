<template>
  <div ref="containerRef" class="control-chart" :style="containerStyle">
    <p v-if="title" class="cc-title text-sm font-semibold text-content-primary">{{ title }}</p>
    <!-- 工具列：異常點跳轉、縮放範圍、選取的點；高度先留好，點選時圖不會往下掉 -->
    <div
      v-if="selectable || zoomable"
      ref="toolbarRef"
      class="cc-toolbar flex flex-wrap content-start items-center gap-x-3 gap-y-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2"
      :style="{ minHeight: `${toolbarMinH}px` }"
      data-cc-toolbar
    >
      <span v-if="violationIndices.length" class="inline-flex items-center gap-1" data-violation-nav>
        <button type="button" class="cc-nav touch-target" :aria-label="i18n.controlChart.prevViolation" data-export-ignore data-prev-violation @click="jumpViolation(-1)">‹</button>
        <span>{{ i18n.controlChart.violationCount(violationIndices.length) }}</span>
        <button type="button" class="cc-nav touch-target" :aria-label="i18n.controlChart.nextViolation" data-export-ignore data-next-violation @click="jumpViolation(1)">›</button>
      </span>
      <span v-else-if="samples.length" class="text-content-tertiary">{{ i18n.controlChart.noViolation }}</span>
      <span v-if="zoomRange" class="inline-flex items-center gap-1" data-zoom-text>
        {{ i18n.controlChart.showing(zoomRange[0] + 1, zoomRange[1] + 1, samples.length) }}
        <button type="button" class="cc-link touch-target" data-export-ignore data-reset-zoom @click="setRange(null)">{{ i18n.controlChart.resetZoom }}</button>
      </span>
      <!-- 窄的畫面固定放在第二列；選取後取代操作說明 -->
      <span v-if="selectedPoint" class="inline-flex items-center gap-1" :class="{ 'basis-full': compact }" data-selected-text>
        {{ selectedText }}
        <button type="button" class="cc-link touch-target" data-export-ignore data-clear-selection @click="setSelected(null)">{{ i18n.controlChart.clear }}</button>
      </span>
      <span v-else-if="zoomable && !zoomRange && samples.length > 2" class="text-content-tertiary" :class="{ 'basis-full': compact && selectable }" data-export-ignore>{{ i18n.controlChart.zoomHint }}</span>
    </div>

    <svg
      ref="svgRef"
      class="cc-svg select-none touch-pan-y touch-pinch-zoom"
      :width="effectiveWidth"
      :height="svgHeight"
      role="img"
      tabindex="0"
      :aria-label="ariaSummary"
      @mousemove="onMove"
      @mouseleave="clearHover"
      @pointermove="onTouchMove"
      @pointerdown="onPointerdown"
      @click="onClick"
      @keydown="onKeydown"
      @blur="clearHover"
    >
      <g v-for="(panel, pi) in panels" :key="panel.key" :transform="`translate(${M.left}, ${panel.top})`">
        <!-- 格線與 Y 軸刻度 -->
        <g class="cc-grid" aria-hidden="true">
          <g v-for="t in panel.ticks" :key="t.value">
            <line :x1="0" :x2="plotWidth" :y1="t.y" :y2="t.y" />
            <text class="cc-tick" :x="-8" :y="t.y" text-anchor="end" dominant-baseline="central">{{ t.label }}</text>
          </g>
        </g>
        <text class="cc-panel-label" x="4" y="-6">{{ panel.label }}</text>

        <!-- ±1σ、±2σ 區帶 -->
        <g v-if="panel.zones.length" class="cc-zones" aria-hidden="true">
          <path v-for="z in panel.zones" :key="z.key" :d="z.d" />
        </g>

        <!-- 規格界限（主圖） -->
        <g v-for="sp in panel.specs" :key="sp.key" class="cc-spec" aria-hidden="true">
          <line :x1="0" :x2="plotWidth" :y1="sp.y" :y2="sp.y" />
        </g>

        <!-- 管制界限 -->
        <path class="cc-limit is-ucl" :d="panel.uclPath" aria-hidden="true" />
        <path class="cc-limit is-lcl" :d="panel.lclPath" aria-hidden="true" />
        <path class="cc-cl" :d="panel.clPath" aria-hidden="true" />

        <!-- 資料：樣本很多時自己一層，滑過時不用重畫 -->
        <g :class="{ 'will-change-transform': many }">
          <path class="cc-line" :d="panel.linePath" :style="{ stroke: lineColor }" aria-hidden="true" />
          <path v-if="panel.dots" :d="panel.dots" fill="none" :stroke-width="panel.dotR * 2" stroke-linecap="round" :style="{ stroke: lineColor }" aria-hidden="true" data-dots />
          <circle
            v-for="p in panel.points"
            :key="p.index"
            class="cc-point"
            :cx="p.x" :cy="p.y" r="3.5"
            :style="{ fill: lineColor }"
          />
          <!-- 異常點：紅色菱形 + 規則編號（不只靠顏色） -->
          <g v-if="panel.flags" class="cc-violation is-many" aria-hidden="true" data-flags>
            <path :d="panel.flags" />
          </g>
          <g v-for="p in panel.flagged" :key="`v${p.index}`" class="cc-violation" aria-hidden="true">
            <path :d="diamond(p.x, p.y, 6)" />
            <text v-if="p.labelSpot" :x="p.labelSpot.x" :y="p.labelSpot.y" :text-anchor="p.labelSpot.anchor">{{ p.violation }}</text>
          </g>
        </g>

        <!-- 滑鼠所在的點 -->
        <g v-if="hoverMarks[pi]" class="cc-hover" aria-hidden="true">
          <line :x1="hoverMarks[pi]!.x" :x2="hoverMarks[pi]!.x" :y1="0" :y2="panel.height" />
          <circle v-if="hoverMarks[pi]!.y !== null" :cx="hoverMarks[pi]!.x" :cy="hoverMarks[pi]!.y!" r="5" :style="{ fill: lineColor }" />
        </g>

        <!-- 選取的點 -->
        <g v-if="selectedMarks[pi]" class="cc-selected" aria-hidden="true" data-selected-mark>
          <line :x1="selectedMarks[pi]!.x" :x2="selectedMarks[pi]!.x" :y1="0" :y2="panel.height" />
          <circle v-if="selectedMarks[pi]!.y !== null" :cx="selectedMarks[pi]!.x" :cy="selectedMarks[pi]!.y!" r="7.5" />
        </g>

        <!-- 右側的界限數值 -->
        <text
          v-for="lab in panel.labels"
          :key="lab.key"
          class="cc-limit-label"
          :class="lab.kind"
          :x="plotWidth + 6"
          :y="lab.y"
          dominant-baseline="central"
        >{{ lab.text }}</text>
      </g>

      <!-- 拖曳中的縮放範圍 -->
      <rect
        v-if="dragSpan"
        class="cc-brush"
        :x="M.left + dragSpan[0]"
        :y="M.top"
        :width="dragSpan[1] - dragSpan[0]"
        :height="plotHeight"
        data-brush
      />

      <!-- X 軸（樣本） -->
      <g :transform="`translate(0, ${xAxisTop})`" class="cc-x-axis" aria-hidden="true">
        <text v-for="t in xTicks" :key="t.i" :x="t.x" y="14" text-anchor="middle" data-x-tick><title v-if="t.full">{{ t.full }}</title>{{ t.label }}</text>
      </g>
    </svg>

    <p v-if="!samples.length" class="absolute inset-0 flex items-center justify-center text-sm text-content-tertiary">{{ emptyText ?? i18n.chart.noData }}</p>

    <!-- 讀螢幕：方向鍵移動時唸出目前的點 -->
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>

    <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
      <div
        v-if="tooltipVisible && tooltipData && enableTooltip"
        v-tip
        class="pointer-events-none absolute z-30 min-w-40 max-w-72 rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
        role="tooltip"
        data-tooltip
        :style="tooltipStyle"
        data-export-ignore
      >
        <div class="flex items-baseline gap-1.5">
          <span class="text-sm font-semibold text-content-primary">{{ tooltipData.valueText }}</span>
          <span class="text-content-secondary">{{ tooltipData.label }}</span>
        </div>
        <div v-for="line in tooltipLines" :key="line" class="text-content-secondary">{{ line }}</div>
        <div v-for="r in tooltipData.violations" :key="r" class="mt-0.5 flex items-start gap-1 text-content-primary">
          <span class="cc-tip-icon" aria-hidden="true">!</span>
          <span>{{ i18n.controlChart.rule(r, ruleText(r)) }}</span>
        </div>
      </div>
    </slot>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, toRaw, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useFollowItem, useItemMoves } from './composables/useFollowItem'
import { useLiveTooltip } from './composables/useLiveTooltip'
import { useSpanDrag } from './composables/useSpanDrag'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useKeepFocus } from './composables/useKeepFocus'
import {
  buildSamples,
  checkRules,
  computeLimits,
  type ControlAnalysis,
  type ControlChartType,
  type FixedLimits,
  type LimitSeries,
  type SpcSample,
  type Violation,
} from './utils/spc'
import { placeLabels, textBox, type TextSpot } from './utils/labelPlacement'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { axisRoom, pointTicks } from './utils/axisLabels'
import type { ChartMargin } from './types/chart.types'
import { decimalsIn, numberText, ticksFormat } from './utils/numberText'
import { MANY_DOTS, dotPath, dotRadius, lineRows } from './utils/thin'
import { slideTo, zoomFactor, zoomItems } from './utils/keyZoom'
import { rowMark } from './utils/trackItems'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { maxOf, minOf } from './utils/extent'

/**
 * ControlChart —— SPC 管制圖
 *
 * - I-MR、X̄-R、X̄-S、p、u 五種；計量值圖下方有副圖（移動全距／全距／標準差）
 * - 自動計算中心線與 ±3σ 管制界限；子組大小或樣本數不同時，界限逐點計算
 * - Nelson 判異規則（可選），異常點畫成紅色菱形並標上規則編號
 * - baselineCount：用前 N 點建立界限（第一階段），之後的點拿來監控
 * - limits：直接指定已核定的界限
 * - selectable：點一點選取（v-model:selected）；工具列可在異常點之間跳轉
 * - zoomable：在圖上左右拖曳放大一段（v-model:range），界限仍以全部資料計算
 */

type Row = Record<string, unknown>

/** 點的事件 payload */
export interface ControlChartPoint {
  index: number
  label: string
  /** 主圖的值（量測值、子組平均、不良率…） */
  value: number | null
  /** 副圖的值（移動全距、全距、標準差） */
  secondary: number | null
  /** 子組大小或樣本數 */
  n: number
  /** 這一點的原始資料（子組時是多筆） */
  rows: Row[]
  /** 觸發的判異規則編號 */
  violations: number[]
  ucl: number
  cl: number
  lcl: number
}

export interface ControlChartTooltip extends ControlChartPoint {
  valueText: string
  position: { containerX: number; containerY: number }
}

/** analysis-change 的 payload */
export interface ControlChartAnalysis {
  type: ControlChartType
  /** 主圖的界限（樣本數不同時取最後一點） */
  limits: { cl: number; ucl: number; lcl: number }
  secondaryLimits: { cl: number; ucl: number; lcl: number } | null
  /** 估計的製程標準差（計量值圖） */
  sigma: number | null
  /** 主圖的異常點 */
  violations: Violation[]
  /** 副圖的異常點（只檢查規則 1） */
  secondaryViolations: Violation[]
}

/** 規格界限 */
export interface ControlChartSpec {
  lsl?: number | null
  usl?: number | null
  target?: number | null
}

interface ControlChartProps {
  // === 基礎配置 ===
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  /** 右邊要留給界限數值 */
  /** 四周留白；左、右沒給時照刻度與界限數值的長度留 */
  margin?: Partial<ChartMargin>

  // === 數據配置 ===
  /** 量測資料（I-MR、X̄ 圖）或每批的不良數（p、u 圖）；I-MR 也可以直接給數字陣列 */
  data: Array<Row | number>

  // === 欄位映射（支援任意資料結構）===
  valueField?: string
  labelField?: string
  /** X̄ 圖：子組欄位（同值的列為一組）；沒有此欄位時依 subgroupSize 依序切 */
  subgroupField?: string
  subgroupSize?: number
  /** p、u 圖：不良數（缺點數）與樣本數（檢驗單位數）欄位 */
  defectsField?: string
  sizeField?: string

  // === 管制圖配置 ===
  type?: ControlChartType
  /** 指定主圖的界限（已核定的界限）；優先於計算值 */
  limits?: FixedLimits | null
  /** 指定副圖的界限 */
  secondaryLimits?: FixedLimits | null
  /** 只用前 N 點計算界限（第一階段建立界限、之後監控） */
  baselineCount?: number | null
  /** 要檢查的 Nelson 判異規則（1～8） */
  rules?: number[]
  /** 規格界限（畫在主圖上，與管制界限不同） */
  specLimits?: ControlChartSpec | null

  // === 視覺配置 ===
  title?: string
  valueFormat?: ((value: number) => string) | null
  /** 畫出 ±1σ、±2σ 區帶 */
  showZones?: boolean
  /** 計量值圖顯示副圖 */
  showSecondary?: boolean
  /** 副圖佔的高度比例 */
  secondaryRatio?: number
  /** 畫出每一點；null 時點數少於 80 才畫 */
  showPoints?: boolean | null
  emptyText?: string

  // === 互動配置 ===
  enableTooltip?: boolean
  /** 點一點選取；顯示工具列（異常點跳轉、選取的點） */
  selectable?: boolean
  /** 選取的點（v-model:selected，樣本的索引，0 起算） */
  selected?: number | null
  /** 在圖上左右拖曳放大一段；顯示工具列 */
  zoomable?: boolean
  /** 顯示的範圍（v-model:range，[起, 迄] 樣本索引，含兩端）；null 時全部 */
  range?: [number, number] | null

  // === 企業級擴展點 ===
  customRenderers?: {
    /** 自訂提示框內容（每行一個字串，數值與標籤之下、異常規則之上） */
    tooltip?: (point: ControlChartPoint) => string[]
  }
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const props = withDefaults(defineProps<ControlChartProps>(), {
  width: 800,
  height: 440,
  autoResize: false,
  debounceDelay: 150,
  margin: undefined,
  valueField: 'value',
  labelField: 'label',
  subgroupField: 'subgroup',
  subgroupSize: 5,
  defectsField: 'defects',
  sizeField: 'size',
  type: 'imr',
  limits: null,
  secondaryLimits: null,
  baselineCount: null,
  rules: () => [1, 2, 3, 5, 6],
  specLimits: null,
  title: '',
  valueFormat: null,
  showZones: false,
  showSecondary: true,
  secondaryRatio: 0.32,
  showPoints: null,
  emptyText: undefined,
  enableTooltip: true,
  selectable: false,
  selected: null,
  zoomable: false,
  range: null,
  customRenderers: () => ({}),
})

const emit = defineEmits<{
  'chart-ready': [payload: { width: number; height: number }]
  'chart-resize': [payload: { width: number; height: number }]
  'point-hover': [payload: ControlChartPoint]
  'point-click': [payload: ControlChartPoint]
  'tooltip-show': [payload: ControlChartTooltip]
  'tooltip-hide': []
  'analysis-change': [payload: ControlChartAnalysis]
  'update:selected': [index: number | null]
  'update:range': [range: [number, number] | null]
}>()
useKeepFocus()

const containerRef = ref<HTMLDivElement | null>(null)
const svgRef = ref<SVGSVGElement | null>(null)
const toolbarRef = ref<HTMLDivElement | null>(null)
const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (size) => emit('chart-resize', size))
const { onPointermove: onTouchMove } = useTouchHover(containerRef, {
  clear: clearHover,
  // 可以拖曳縮放時，左右滑就是選範圍
  follow: (e) => {
    if (!props.zoomable) onMove(e)
  },
  data: () => props.data,
})

const containerStyle = computed(() =>
  props.autoResize ? { width: '100%', height: '100%' } : { width: `${props.width}px`, height: `${props.height}px` }
)

// === 計算 ===

const rows = computed<Row[]>(() => {
  const used = [props.valueField, props.labelField, props.subgroupField, props.defectsField, props.sizeField]
  return (props.data ?? []).map((d) => {
    if (typeof d === 'number') return { [props.valueField]: d }
    // 🔧 用到的欄位先讀過一次，直接改某一筆才會重算（原本要換一個新的陣列）；之後都用原始物件，放在 ref 裡也不會慢
    for (const key of used) void d[key]
    return toRaw(d) as Row
  })
})

const samples = computed<SpcSample[]>(() =>
  buildSamples(props.type, rows.value, {
    valueField: props.valueField,
    labelField: props.labelField,
    subgroupField: props.subgroupField,
    subgroupSize: props.subgroupSize,
    defectsField: props.defectsField,
    sizeField: props.sizeField,
  })
)

const analysis = computed<ControlAnalysis>(() =>
  computeLimits(props.type, samples.value, props.baselineCount, { main: props.limits, secondary: props.secondaryLimits })
)

const violations = computed(() =>
  checkRules(
    samples.value.map((s) => s.value),
    analysis.value.main,
    props.rules.filter((r) => r >= 1 && r <= 8)
  )
)

const secondaryViolations = computed(() =>
  analysis.value.secondary ? checkRules(samples.value.map((s) => s.secondary), analysis.value.secondary, [1]) : []
)

const violationMap = computed(() => new Map(violations.value.map((v) => [v.index, v.rules])))
const secondaryViolationMap = computed(() => new Map(secondaryViolations.value.map((v) => [v.index, v.rules])))

const hasSecondary = computed(() => props.showSecondary && analysis.value.secondary !== null)

const last = <T,>(arr: T[]) => arr[arr.length - 1]

const analysisPayload = computed<ControlChartAnalysis>(() => {
  const a = analysis.value
  const pick = (l: LimitSeries) => ({ cl: last(l.cl), ucl: last(l.ucl), lcl: last(l.lcl) })
  return {
    type: a.type,
    limits: pick(a.main),
    secondaryLimits: a.secondary ? pick(a.secondary) : null,
    sigma: a.sigmaHat,
    violations: violations.value,
    secondaryViolations: secondaryViolations.value,
  }
})

watch(analysisPayload, (p) => emit('analysis-change', p))

// === 格式 ===

/** 主圖 / 副圖的名稱（語系 controlChart.types） */
const typeLabels = computed<[string, string]>(() => i18n.value.controlChart.types[props.type] ?? ['', ''])

const percent = d3.format('.2%')
/** 主圖的範圍：很窄時（例如 0.0012～0.0014）多留幾位小數，界限與點才分得出來 */
const valueSpan = computed(() => {
  const { ucl, lcl } = analysis.value.main
  const [lo, hi] = d3.extent([...samples.value.map((s) => s.value), ...ucl, ...lcl].filter((v): v is number => v !== null && Number.isFinite(v)))
  return lo === undefined ? 0 : hi - lo
})
/** 界限是算出來的：比量測值多寫兩位小數，最多四位 */
const limitDecimals = computed(() => Math.min(4, decimalsIn(samples.value.flatMap((s) => (s.value === null ? [] : [s.value]))) + 2))
function fmt(v: number): string {
  if (props.valueFormat) return props.valueFormat(v)
  return props.type === 'p' ? percent(v) : numberText(v, 3, valueSpan.value, limitDecimals.value)
}
/** 刻度：不良率圖用百分比 */
function tickLabels(ticks: number[]): (v: number) => string {
  if (props.type !== 'p' || props.valueFormat) return ticksFormat(ticks, props.valueFormat)
  const text = ticksFormat(ticks.map((v) => v * 100))
  return (v) => `${text(v * 100)}%`
}

function ruleText(rule: number): string {
  return i18n.value.controlChart.rules[rule] ?? ''
}

// === 版面 ===

const TITLE_H = 24
const PANEL_GAP = 30

/** 工具列：至少一列高；窄的畫面選取的文字一定要換行，先留兩列。文字更長時量實際高度 */
const compact = computed(() => effectiveWidth.value < 480)
const toolbarMinH = computed(() => (props.selectable && compact.value ? 44 : 24))
const toolbarMeasured = ref(0)
const toolbarH = computed(() => (props.selectable || props.zoomable ? Math.max(toolbarMinH.value, toolbarMeasured.value) : 0))
/** svg 上方的高度（標題＋工具列） */
const topH = computed(() => (props.title ? TITLE_H : 0) + toolbarH.value)

const svgHeight = computed(() => Math.max(0, effectiveHeight.value - topH.value))

/** 縮放範圍（[起, 迄] 樣本索引）；沒縮放時為 null */
const rangeState = ref<[number, number] | null>(props.range)
watch(
  () => props.range,
  (v) => {
    rangeState.value = v
  }
)
/** 共 n 筆時放大的是哪一段 */
function zoomIn(n: number): [number, number] | null {
  const r = rangeState.value
  if (!props.zoomable || !r || n < 2) return null
  const a = Math.max(0, Math.min(n - 1, Math.floor(Math.min(r[0], r[1]))))
  const b = Math.max(0, Math.min(n - 1, Math.floor(Math.max(r[0], r[1]))))
  return b > a && (a > 0 || b < n - 1) ? [a, b] : null
}
const zoomRange = computed(() => zoomIn(samples.value.length))
/** 畫面上的索引範圍 */
const visible = computed<[number, number]>(() => zoomRange.value ?? [0, Math.max(0, samples.value.length - 1)])
const MY = computed(() => ({ top: props.margin?.top ?? 20, bottom: props.margin?.bottom ?? 28 }))
const plotHeight = computed(() => Math.max(0, svgHeight.value - MY.value.top - MY.value.bottom))
/** 副圖、主圖各多高 */
const secH = computed(() => (hasSecondary.value ? Math.max(40, (plotHeight.value - PANEL_GAP) * Math.min(0.6, Math.max(0.15, props.secondaryRatio))) : 0))
const mainH = computed(() => (hasSecondary.value ? plotHeight.value - PANEL_GAP - secH.value : plotHeight.value))
const specs = computed(() => {
  const spec = props.specLimits
  return [
    { kind: 'usl', value: spec?.usl, text: 'USL' },
    { kind: 'target', value: spec?.target, text: i18n.value.chart.target },
    { kind: 'lsl', value: spec?.lsl, text: 'LSL' },
  ].filter((s): s is SpecLine => typeof s.value === 'number' && Number.isFinite(s.value))
})
/** 兩張圖的縱軸：先算出來，左右留白要照刻度與界限數值的長度留 */
const axes = computed(() => {
  if (!samples.value.length) return null
  const a = analysis.value
  return {
    main: buildAxis(mainH.value, samples.value.map((s) => s.value), a.main, specs.value),
    secondary: hasSecondary.value && a.secondary ? buildAxis(secH.value, samples.value.map((s) => s.secondary), a.secondary, []) : null,
  }
})
const M = computed(() => {
  const list = [axes.value?.main, axes.value?.secondary].filter((a) => a != null)
  const max = effectiveWidth.value * 0.4
  return {
    ...MY.value,
    left: props.margin?.left ?? axisRoom(list.flatMap((a) => a.ticks.map((t) => t.label)), 11, { min: 56, beside: 12, max }),
    right: props.margin?.right ?? axisRoom(list.flatMap((a) => a.labels.map((l) => l.text)), 11, { min: 84, beside: 8, max }),
  }
})
const plotWidth = computed(() => Math.max(0, effectiveWidth.value - M.value.left - M.value.right))

/** 畫面上有幾個樣本、每個佔多寬 */
const shownCount = computed(() => visible.value[1] - visible.value[0] + 1)
const step = computed(() => plotWidth.value / shownCount.value)
/** 第 i 個樣本的位置；不在畫面上的是 0 */
const xAt = (i: number) => (i < visible.value[0] || i > visible.value[1] ? 0 : (i - visible.value[0] + 0.5) * step.value)

const pointsVisible = computed(() => props.showPoints ?? shownCount.value <= 80)
/** 樣本很多：點與異常點合成路徑來畫 */
const many = computed(() => shownCount.value > MANY_DOTS)

const lineColor = computed(() => chartPalette.primary)

/** 菱形路徑；接在一個位置後面的寫法給 dotPath 用 */
/** 菱形，中心在目前的位置 */
const diamondMark = (r: number) => `m0,${-r}l${r},${r}l${-r},${r}l${-r},${-r}z`
function diamond(x: number, y: number, r: number): string {
  return `M${x},${y - r} L${x + r},${y} L${x},${y + r} L${x - r},${y} Z`
}

/** 畫面上每個樣本的橫向位置 */
const shownX = computed(() => {
  const w = step.value
  return new Float64Array(shownCount.value).map((_, k) => (k + 0.5) * w)
})
/** 畫面上每個樣本的高度；沒有值的是 NaN */
function heightsOf(values: (number | null)[], ys: d3.ScaleLinear<number, number>): Float64Array {
  const [s0] = visible.value
  return new Float64Array(shownCount.value).map((_, k) => {
    const v = values[s0 + k]
    return v !== null && Number.isFinite(v) ? ys(v) : NaN
  })
}

/** 逐點的界限畫成折線：樣本數不同時是階梯，一樣高的接成一段（全部相同時就是一條直線） */
function stepPath(values: number[], ys: d3.ScaleLinear<number, number>): string {
  const px = shownX.value
  const py = heightsOf(values, ys)
  const half = step.value / 2
  let d = ''
  /** 目前這一段的高度與右端 */
  let y = NaN
  let end = 0
  const close = () => (Number.isNaN(y) ? '' : ` H${end}`)
  for (const k of lineRows(px, py)) {
    if (py[k] !== y) {
      d += close()
      if (!Number.isNaN(py[k])) d += `${Number.isNaN(y) ? 'M' : 'L'}${k ? px[k] - half : 0},${py[k]}`
      y = py[k]
    }
    end = k === shownCount.value - 1 ? plotWidth.value : px[k] + half
  }
  return d + close()
}

interface PanelView {
  key: string
  label: string
  top: number
  height: number
  ticks: { value: number; y: number; label: string }[]
  uclPath: string
  lclPath: string
  clPath: string
  linePath: string
  zones: { key: string; d: string }[]
  specs: { key: string; y: number }[]
  /** 正常的點；很多時是一條路徑（dots） */
  points: { index: number; x: number; y: number }[]
  dots: string
  dotR: number
  /** 異常點；很多時是一條路徑（flags）。labelSpot：規則編號寫哪裡；太擠時不寫（提示框裡有） */
  flagged: { index: number; x: number; y: number; violation: string; labelSpot: TextSpot | null }[]
  flags: string
  labels: { key: string; y: number; text: string; kind: string }[]
  values: (number | null)[]
  yScale: d3.ScaleLinear<number, number>
}

interface SpecLine {
  kind: string
  value: number
  text: string
}
/** 縱軸：範圍、刻度、右邊的界限數值（跟寬度無關） */
interface PanelAxis {
  yScale: d3.ScaleLinear<number, number>
  ticks: PanelView['ticks']
  labels: PanelView['labels']
}

function buildAxis(height: number, values: (number | null)[], limits: LimitSeries, specLines: SpecLine[]): PanelAxis {
  // Y 範圍：資料、界限與規格線都要放得下，上下留一點
  const [s0, s1] = visible.value
  const inView = (i: number) => i >= s0 && i <= s1
  const all: number[] = []
  values.forEach((v, i) => {
    if (inView(i) && v !== null && Number.isFinite(v)) all.push(v)
  })
  for (const arr of [limits.ucl, limits.lcl, limits.cl]) arr.forEach((v, i) => inView(i) && Number.isFinite(v) && all.push(v))
  for (const s of specLines) all.push(s.value)
  let lo = all.length ? minOf(all) : 0
  let hi = all.length ? maxOf(all) : 1
  if (lo === hi) {
    lo -= 1
    hi += 1
  }
  const pad = (hi - lo) * 0.08
  const ys = d3.scaleLinear().domain([lo - pad, hi + pad]).range([height, 0])
  const ticks = ys.ticks(Math.max(2, Math.floor(height / 40)))
  const tickText = tickLabels(ticks)

  // 右側數值：太近時往外推開，不疊在一起
  const raw = [
    { key: 'ucl', value: last(limits.ucl), text: `UCL ${fmt(last(limits.ucl))}`, kind: 'is-ucl' },
    { key: 'cl', value: last(limits.cl), text: `CL ${fmt(last(limits.cl))}`, kind: 'is-cl' },
    { key: 'lcl', value: last(limits.lcl), text: `LCL ${fmt(last(limits.lcl))}`, kind: 'is-lcl' },
    ...specLines.map((s) => ({ key: s.kind, value: s.value, text: `${s.text} ${fmt(s.value)}`, kind: 'is-spec' })),
  ]
    .filter((l) => Number.isFinite(l.value))
    .map((l) => ({ ...l, y: ys(l.value) }))
    .sort((a, b) => a.y - b.y)
  for (let i = 1; i < raw.length; i++) {
    if (raw[i].y - raw[i - 1].y < 12) raw[i].y = raw[i - 1].y + 12
  }
  return {
    yScale: ys,
    ticks: ticks.map((v) => ({ value: v, y: ys(v), label: tickText(v) })),
    labels: raw.map(({ key, y, text, kind }) => ({ key, y, text, kind })),
  }
}

function buildPanel(
  key: string,
  label: string,
  top: number,
  height: number,
  values: (number | null)[],
  limits: LimitSeries,
  vmap: Map<number, number[]>,
  specLines: SpecLine[],
  axis: PanelAxis
): PanelView {
  const [s0] = visible.value
  const { yScale: ys, ticks, labels } = axis
  const px = shownX.value
  const py = heightsOf(values, ys)
  const line = d3
    .line<number>()
    .defined((k) => !Number.isNaN(py[k]))
    .x((k) => px[k])
    .y((k) => py[k])

  const zones = (props.showZones ? [-2, -1, 1, 2] : []).map((m) => ({ key: `z${m}`, d: stepPath(limits.cl.map((c, i) => c + m * limits.sigma[i]), ys) }))

  const rows = d3.range(px.length).filter((k) => !Number.isNaN(py[k]))
  const plain = pointsVisible.value ? rows.filter((k) => !vmap.has(s0 + k)) : []
  const bad = rows.filter((k) => vmap.has(s0 + k))
  const [manyPlain, manyBad] = [plain.length > MANY_DOTS, bad.length > MANY_DOTS]
  const [dotR, flagR] = [dotRadius(plain.length, 3.5), Math.round(dotRadius(bad.length, 6) * 10) / 10]
  // 規則編號：上、下、右、左找位置，不壓到面板標題與別的編號；超出界限的（規則 1）先挑
  const flagged = (manyBad ? [] : bad)
    .map((k) => ({ index: s0 + k, x: px[k], y: py[k], violation: vmap.get(s0 + k)!.join(',') }))
    .sort((a, b) => Number(b.violation.startsWith('1')) - Number(a.violation.startsWith('1')) || a.index - b.index)
  const spots = placeLabels(
    flagged.map((p) => ({
      text: p.violation,
      spots: [
        { x: p.x, y: p.y - 11, anchor: 'middle' },
        { x: p.x, y: p.y + 18, anchor: 'middle' },
        { x: p.x + 9, y: p.y + 3.5, anchor: 'start' },
        { x: p.x - 9, y: p.y + 3.5, anchor: 'end' },
      ],
    })),
    {
      fontSize: 10,
      within: { left: -M.value.left, right: plotWidth.value + 4, top: -top, bottom: height + 4 },
      taken: [textBox(label, { x: 4, y: -6, anchor: 'start' }, 11)],
      marks: flagged.map((p) => ({ left: p.x - 5, right: p.x + 5, top: p.y - 5, bottom: p.y + 5 })),
    }
  )
  return {
    key,
    label,
    top,
    height,
    ticks,
    uclPath: stepPath(limits.ucl, ys),
    lclPath: stepPath(limits.lcl, ys),
    clPath: stepPath(limits.cl, ys),
    linePath: line(lineRows(px, py)) ?? '',
    zones,
    specs: specLines.map((s) => ({ key: s.kind, y: ys(s.value) })),
    points: manyPlain ? [] : plain.map((k) => ({ index: s0 + k, x: px[k], y: py[k] })),
    dots: manyPlain ? dotPath(px, py, { rows: plain, r: dotR }) : '',
    dotR,
    flagged: flagged.map((p, i) => ({ ...p, labelSpot: spots[i] })),
    flags: manyBad ? dotPath(px, py, { rows: bad, r: flagR, mark: diamondMark(flagR) }) : '',
    labels,
    values,
    yScale: ys,
  }
}

const panels = computed<PanelView[]>(() => {
  if (!axes.value || plotWidth.value <= 0 || plotHeight.value <= 0) return []
  const a = analysis.value
  const [mainLabel, secLabel] = typeLabels.value
  const { main, secondary } = axes.value
  const out = [
    buildPanel('main', mainLabel, M.value.top, mainH.value, samples.value.map((s) => s.value), a.main, violationMap.value, specs.value, main),
  ]
  if (secondary && a.secondary) {
    out.push(
      buildPanel('secondary', secLabel, M.value.top + mainH.value + PANEL_GAP, secH.value, samples.value.map((s) => s.secondary), a.secondary, secondaryViolationMap.value, [], secondary)
    )
  }
  return out
})

/**
 * 滑鼠所在的點（每個面板一個）。
 * ✅ 與面板分開算：滑鼠移動只重算這幾個座標，不重畫整條線與所有點
 */
const hoverMarks = computed(() =>
  panels.value.map((p) => {
    const i = hoverIndex.value
    if (i < visible.value[0] || i > visible.value[1]) return null
    const v = p.values[i]
    return { x: xAt(i), y: v !== null && v !== undefined && Number.isFinite(v) ? p.yScale(v) : null }
  })
)

const xAxisTop = computed(() => M.value.top + plotHeight.value + 4)

/** X 軸標籤：放不下時隔幾個標一個 */
const xTicks = computed(() => {
  if (!samples.value.length || plotWidth.value <= 0) return []
  const [from, to] = visible.value
  const left = M.value.left
  return pointTicks(samples.value.map((s) => s.label), { at: (i) => left + xAt(i), step: step.value, fontSize: 11, width: effectiveWidth.value, from, to, least: 56 })
})

const ariaSummary = computed(() => {
  const p = analysisPayload.value
  const l = i18n.value
  const name = props.title || l.controlChart.title(typeLabels.value[0])
  if (!samples.value.length) return l.chart.empty(name)
  const outCount = violations.value.length + secondaryViolations.value.length
  const text = l.controlChart.summary(samples.value.length, fmt(p.limits.cl), fmt(p.limits.ucl), fmt(p.limits.lcl), outCount)
  return l.chart.titled(name, props.zoomable && samples.value.length > 2 ? text + l.chart.clauseSeparator + l.chart.zoomKeys : text)
})

// === 互動 ===

const hoverIndex = ref(-1)
const tooltipData = ref<ControlChartTooltip | null>(null)
const tooltipVisible = ref(false)
const liveText = ref('')

function pointOf(i: number): ControlChartPoint {
  const s = samples.value[i]
  const m = analysis.value.main
  return {
    index: i,
    label: s.label,
    value: s.value,
    secondary: s.secondary,
    n: s.n,
    rows: s.rows,
    violations: [...new Set([...(violationMap.value.get(i) ?? []), ...(secondaryViolationMap.value.get(i) ?? [])])].sort(),
    ucl: m.ucl[i],
    cl: m.cl[i],
    lcl: m.lcl[i],
  }
}

const tooltipLines = computed(() => {
  const t = tooltipData.value
  if (!t) return []
  if (props.customRenderers.tooltip) return props.customRenderers.tooltip(t)
  const lines: string[] = []
  const secLabel = typeLabels.value[1]
  const l = i18n.value
  if (t.secondary !== null && secLabel) lines.push(l.chart.titled(secLabel, fmt(t.secondary)))
  if (props.type !== 'imr') lines.push(props.type === 'p' || props.type === 'u' ? l.controlChart.sampleSize(t.n) : l.controlChart.subgroupSize(t.n))
  lines.push(`UCL ${fmt(t.ucl)} · CL ${fmt(t.cl)} · LCL ${fmt(t.lcl)}`)
  return lines
})

const vTip = useTooltipFit()
const tooltipStyle = computed(() => {
  const t = tooltipData.value
  if (!t) return {}
  return tooltipPlacement(t.position.containerX, t.position.containerY, effectiveWidth.value, effectiveHeight.value)
})

/** 提示框是鍵盤打開的：位置跟著那一點，不是游標 */
const anchored = ref(false)
function tipOf(i: number): Omit<ControlChartTooltip, 'position'> {
  const p = pointOf(i)
  return { ...p, valueText: p.value === null ? '—' : fmt(p.value) }
}
useLiveTooltip(
  tooltipData,
  tooltipVisible,
  () => (hoverIndex.value < samples.value.length ? { ...tipOf(hoverIndex.value), ...(anchored.value && { position: spotOf(hoverIndex.value) }) } : null),
  clearHover
)

function show(i: number, position: ControlChartTooltip['position']): void {
  if (i < 0 || i >= samples.value.length) return
  const changed = i !== hoverIndex.value
  hoverIndex.value = i
  const p = pointOf(i)
  tooltipData.value = { ...tipOf(i), position }
  tooltipVisible.value = true
  if (changed) {
    emit('point-hover', p)
    emit('tooltip-show', tooltipData.value)
    liveText.value = i18n.value.chart.titled(p.label, tooltipData.value.valueText) + (p.violations.length ? i18n.value.controlChart.violations(p.violations) : '')
  }
}

/** 游標最近的樣本點 */
function nearestIndex(mx: number): number {
  const n = samples.value.length
  if (!n) return -1
  const [s0, s1] = visible.value
  const i = s0 + Math.round(mx / step.value - 0.5)
  return Math.min(Math.min(n - 1, s1), Math.max(s0, i))
}

function onMove(event: MouseEvent): void {
  if (!svgRef.value || !samples.value.length) return
  const [sx, sy] = d3.pointer(event, svgRef.value)
  const mx = sx - M.value.left
  if (mx < 0 || mx > plotWidth.value || sy < M.value.top || sy > M.value.top + plotHeight.value) {
    clearHover()
    return
  }
  const rect = containerRef.value?.getBoundingClientRect()
  anchored.value = false
  show(nearestIndex(mx), { containerX: event.clientX - (rect?.left ?? 0), containerY: event.clientY - (rect?.top ?? 0) })
}

function onClick(): void {
  // 🔧 拖曳縮放結束時瀏覽器也會送 click：略過
  if (consumeClick()) return
  if (hoverIndex.value >= 0) activate(hoverIndex.value)
}

/** 點擊或 Enter：送出 point-click；可選取時切換選取 */
function activate(i: number): void {
  emit('point-click', pointOf(i))
  if (props.selectable) setSelected(selState.value === i ? null : i)
}

/** 方向鍵逐點移動（Home／End 跳到全部的頭尾），Enter 等同點擊；＋ − 縮放、0 看全部 */
function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const n = samples.value.length
  if (!n) return
  const [s0, s1] = visible.value
  let i = hoverIndex.value
  const k = props.zoomable && n > 2 ? zoomFactor(event.key) : null
  if (k !== null) {
    event.preventDefault()
    const next = zoomItems([s0, s1], i < 0 ? (s0 + s1) / 2 : i, k, n)
    if (String(next) !== String(zoomRange.value)) setRange(next)
    if (i >= 0) showAt(i)
    return
  }
  if (event.key === 'ArrowRight') i = i < 0 ? s0 : Math.min(n - 1, i + 1)
  else if (event.key === 'ArrowLeft') i = i < 0 ? s1 : Math.max(0, i - 1)
  else if (event.key === 'Home') i = 0
  else if (event.key === 'End') i = n - 1
  else if ((event.key === 'Enter' || event.key === ' ') && i >= 0) {
    event.preventDefault()
    activate(i)
    return
  } else if ((event.key === 'n' || event.key === 'p') && violationIndices.value.length) {
    event.preventDefault()
    jumpViolation(event.key === 'n' ? 1 : -1)
    return
  } else if (event.key === 'Escape') {
    // 先關提示框，再清選取，最後還原縮放
    if (hoverIndex.value >= 0) clearHover()
    else if (selectedPoint.value) setSelected(null)
    else if (zoomRange.value) setRange(null)
    else return
    event.preventDefault()
    return
  } else return
  event.preventDefault()
  // 走到放大的範圍外面：畫面跟著移過去
  if (i < s0 || i > s1) setRange(slideTo([s0, s1], i, i))
  showAt(i)
}

/** 第 i 點在容器裡的位置 */
function spotOf(i: number): ControlChartTooltip['position'] {
  const v = samples.value[i].value
  return {
    containerX: M.value.left + xAt(i),
    containerY: topH.value + M.value.top + (v !== null && panels.value[0] ? panels.value[0].yScale(v) : 0),
  }
}
/** 在第 i 點顯示提示框（鍵盤、異常點跳轉用） */
function showAt(i: number): void {
  anchored.value = true
  show(i, spotOf(i))
}

// === 選取 ===

const selState = ref<number | null>(props.selected)
watch(
  () => props.selected,
  (v) => {
    selState.value = v
  }
)
/** 資料定時更新時認得出是同一個樣本；沒有標籤的看內容，label 只是序號不能用 */
const sameSample = {
  id: (s: SpcSample) => s.rows[0]?.[props.labelField] ?? s.rows[0]?.[props.subgroupField],
  mark: (s: SpcSample) => s.rows.map(rowMark).join('\n'),
  stay: true,
}
useFollowItem({
  ...sameSample,
  items: () => samples.value,
  state: selState,
  model: { name: 'selected', given: () => props.selected },
  moved: (i) => emit('update:selected', i),
})
const selectedPoint = computed(() => {
  const i = selState.value
  if (!props.selectable || i === null || !Number.isInteger(i) || i < 0 || i >= samples.value.length) return null
  return pointOf(i)
})
const selectedMarks = computed(() =>
  panels.value.map((p) => {
    const sp = selectedPoint.value
    if (!sp || sp.index < visible.value[0] || sp.index > visible.value[1]) return null
    const v = p.values[sp.index]
    return { x: xAt(sp.index), y: v !== null && v !== undefined && Number.isFinite(v) ? p.yScale(v) : null }
  })
)
const selectedText = computed(() => {
  const sp = selectedPoint.value
  if (!sp) return ''
  return i18n.value.controlChart.selected(sp.label, sp.value === null ? '—' : fmt(sp.value), sp.violations)
})
function setSelected(i: number | null): void {
  selState.value = i
  emit('update:selected', i)
  liveText.value = i === null ? i18n.value.controlChart.cleared : selectedText.value
}

// === 異常點跳轉 ===

const violationIndices = computed(() => [...new Set([...violationMap.value.keys(), ...secondaryViolationMap.value.keys()])].sort((a, b) => a - b))
function jumpViolation(dir: 1 | -1): void {
  const list = violationIndices.value
  if (!list.length) return
  const base = selState.value ?? (hoverIndex.value >= 0 ? hoverIndex.value : dir > 0 ? -1 : samples.value.length)
  const next = dir > 0 ? (list.find((i) => i > base) ?? list[0]) : ([...list].reverse().find((i) => i < base) ?? list[list.length - 1])
  // 縮放中跳到範圍外：平移範圍讓它在中間
  const z = zoomRange.value
  if (z && (next < z[0] || next > z[1])) {
    const w = z[1] - z[0]
    const a = Math.max(0, Math.min(samples.value.length - 1 - w, next - Math.floor(w / 2)))
    setRange([a, a + w])
  }
  if (props.selectable) setSelected(next)
  nextTick(() => showAt(next))
}

// === 拖曳縮放 ===

/** 繪圖區內的水平位置；拖出圖外就停在邊上 */
function plotX(event: MouseEvent): number | null {
  if (!svgRef.value) return null
  const [sx, sy] = d3.pointer(event, svgRef.value)
  const mx = sx - M.value.left
  const inside = Math.max(0, Math.min(plotWidth.value, mx))
  if (event.type === 'pointerdown' && (mx !== inside || sy < M.value.top || sy > M.value.top + plotHeight.value)) return null
  return inside
}
const { dragSpan, onPointerdown, consumeClick } = useSpanDrag({
  enabled: () => props.zoomable && samples.value.length >= 3,
  indexAt: plotX,
  onSelect: ([x0, x1]) => {
    const [a, z] = [nearestIndex(x0), nearestIndex(x1)]
    if (z > a) setRange([a, z])
  },
  threshold: 8,
})
function setRange(r: [number, number] | null): void {
  rangeState.value = r
  emit('update:range', r ? [r[0], r[1]] : null)
  if (hoverIndex.value >= 0 && r && (hoverIndex.value < r[0] || hoverIndex.value > r[1])) clearHover()
  liveText.value = r ? i18n.value.controlChart.showing(r[0] + 1, r[1] + 1, samples.value.length) : i18n.value.controlChart.zoomReset
}

// 放大的那一段：看著最新一筆時跟著往前走，其他時候留在同一批樣本
useItemMoves({
  ...sameSample,
  items: () => samples.value,
  current: () => rangeState.value ?? [],
  model: { name: 'range', given: () => props.range },
  moved: (move, before, after) => {
    const zoom = zoomIn(before.length)
    if (!zoom) return
    const [a, b] = zoom
    const last = after.length - 1
    let next: [number, number] | null
    if (b >= before.length - 1) next = [Math.max(0, last - (b - a)), last]
    else {
      const [from, to] = move([a, b])
      next = from === null && to === null ? null : [from ?? 0, to ?? last]
      if (next && next[1] <= next[0]) next = null
    }
    if (next?.[0] === a && next[1] === b) return
    // 滑鼠沒動：指著的是畫面上同一個位置
    if (hoverIndex.value >= 0 && !anchored.value) hoverIndex.value += (next?.[0] ?? 0) - a
    rangeState.value = next
    emit('update:range', next && [...next])
  },
})

// 工具列換行時量實際高度
watch(
  [selectedText, zoomRange, violationIndices, effectiveWidth],
  async () => {
    await nextTick()
    toolbarMeasured.value = toolbarRef.value?.offsetHeight ?? 0
  },
  { flush: 'post', immediate: true }
)


function clearHover(): void {
  if (hoverIndex.value < 0) return
  hoverIndex.value = -1
  tooltipVisible.value = false
  emit('tooltip-hide')
}

/** 目前的分析結果（界限與異常點） */
function getAnalysis(): ControlChartAnalysis {
  return analysisPayload.value
}

onMounted(() => {
  emit('analysis-change', analysisPayload.value)
  emit('chart-ready', { width: effectiveWidth.value, height: effectiveHeight.value })
})

defineExpose({ getAnalysis, containerRef })
</script>

<style scoped>
.control-chart {
  position: relative;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
}

.cc-title {
  height: 24px;
  line-height: 24px;
  padding: 0 8px;
}

.cc-svg {
  display: block;
  overflow: visible;
  outline: none;
}

.cc-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

.cc-grid line {
  stroke: rgb(var(--t-stroke-light));
  shape-rendering: crispEdges;
}

.cc-tick,
.cc-x-axis text {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  fill: rgb(var(--t-content-tertiary));
}

.cc-panel-label {
  font-size: 11px;
  font-weight: 600;
  fill: rgb(var(--t-content-secondary));
}

.cc-zones path {
  fill: none;
  stroke: rgb(var(--t-stroke-default));
  stroke-width: 1;
}

.cc-spec line {
  stroke: rgb(var(--t-warning-solid));
  stroke-width: 1.5;
}

/* 管制界限：門檻線用虛線，中心線用實線 */
.cc-limit {
  fill: none;
  stroke: rgb(var(--t-danger-solid));
  stroke-width: 1.5;
  stroke-dasharray: 6 4;
}

.cc-cl {
  fill: none;
  stroke: rgb(var(--t-content-secondary));
  stroke-width: 1.5;
}

.cc-line {
  fill: none;
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-linecap: round;
}

.cc-point {
  stroke: rgb(var(--t-surface-primary));
  stroke-width: 2;
}

.cc-violation path {
  fill: rgb(var(--t-danger-solid));
  stroke: rgb(var(--t-surface-primary));
  stroke-width: 2;
}

/* 很多個合在一起：先描邊再填色，擠在一起時才不會只剩底色的框 */
.cc-violation.is-many path {
  paint-order: stroke;
}

.cc-violation text {
  font-size: 10px;
  font-weight: 600;
  fill: rgb(var(--t-content-primary));
  /* 描一圈底色，壓到界限或折線時還看得清楚 */
  stroke: rgb(var(--t-surface-primary));
  stroke-width: 3;
  stroke-linejoin: round;
  paint-order: stroke;
}

.cc-toolbar {
  min-height: 24px;
  padding: 0 8px;
}

.cc-nav {
  min-width: 20px;
  border: 1px solid rgb(var(--t-stroke-default));
  border-radius: 4px;
  line-height: 16px;
  color: rgb(var(--t-content-primary));
}

/* 手指沒有滑鼠準：左右兩顆都真的寬 24px，不會按到旁邊那顆 */
@media (pointer: coarse) {
  .cc-nav {
    min-width: 24px;
  }
}

@media (hover: hover) and (pointer: fine) {
  .cc-nav:hover {
    background: rgb(var(--t-surface-secondary));
  }
}

.cc-link {
  border-radius: 4px;
  padding: 0 4px;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .cc-link:hover {
    text-decoration: underline;
  }
}

.cc-nav:focus-visible,
.cc-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}

.cc-selected line {
  stroke: rgb(var(--t-content-primary));
  stroke-width: 1;
  stroke-dasharray: 3 2;
  shape-rendering: crispEdges;
}

.cc-selected circle {
  fill: none;
  stroke: rgb(var(--t-content-primary));
  stroke-width: 2;
}

.cc-brush {
  fill: rgb(var(--t-accent));
  fill-opacity: 0.12;
  stroke: rgb(var(--t-accent));
  stroke-width: 1;
  pointer-events: none;
}

.cc-hover line {
  stroke: rgb(var(--t-stroke-medium));
  stroke-width: 1;
  shape-rendering: crispEdges;
}

.cc-hover circle {
  stroke: rgb(var(--t-surface-primary));
  stroke-width: 2;
}

.cc-limit-label {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  fill: rgb(var(--t-content-secondary));
}

.cc-limit-label.is-ucl,
.cc-limit-label.is-lcl {
  fill: rgb(var(--t-danger));
}

.cc-tip-icon {
  display: inline-flex;
  height: 14px;
  width: 14px;
  flex: none;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  background: rgb(var(--t-danger-solid));
  color: rgb(var(--t-content-on-solid));
  font-size: 10px;
  font-weight: 700;
}
</style>
