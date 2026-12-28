<template>
  <div
    ref="containerRef"
    class="enterprise-pareto"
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
      class="touch-pan-y touch-pinch-zoom"
      :class="{ 'is-selectable': selectable && columns.length }"
      role="group"
      :aria-label="chartLabel"
      @mousemove="onMove"
      @mouseleave="clearHover"
      @pointermove="onTouchMove"
      @click="onClick"
    >
      <defs>
        <!-- 使用端指定左軸範圍時，長條可能比繪圖區高 -->
        <clipPath :id="`clip-${chartId}`">
          <rect :width="chartWidth" :height="chartHeight" />
        </clipPath>
      </defs>

      <g ref="plotRef" :transform="`translate(${plotMargin.left}, ${plotMargin.top})`">
        <rect class="pareto-hit" :width="chartWidth" :height="chartHeight" aria-hidden="true" />
        <!-- 指到的那一欄：很矮的長條也看得出指到哪裡 -->
        <rect v-if="active" class="pareto-band" data-active-column data-export-ignore aria-hidden="true" :x="active.left" y="0" :width="active.step" :height="chartHeight" />

        <g :clip-path="`url(#clip-${chartId})`">
          <g ref="barsLayerRef" class="bars-layer"></g>
        </g>
        <!-- 折線、文字不裁切：最後一點在 100%，裁掉會只剩一半 -->
        <g class="overlay" aria-hidden="true">
          <g ref="lineLayerRef" class="line-layer"></g>
          <g ref="referenceLineRef" class="reference-line"></g>
          <g v-if="active && showCumulativeLine && hasRightAxis" class="pareto-cursor" data-export-ignore>
            <line data-guide :x1="active.center" :x2="chartWidth" :y1="active.lineY" :y2="active.lineY" :style="{ stroke: lineColor }" />
            <circle data-active-point :cx="active.center" :cy="active.lineY" :r="pointRadius + 2" :style="{ fill: pointFillColor }" />
          </g>
          <g ref="valuesLayerRef" class="values-layer"></g>
        </g>

        <g ref="xAxisRef" :transform="`translate(0, ${chartHeight})`" class="x-axis" aria-hidden="true"></g>
        <g ref="yAxisLeftRef" class="y-axis-left" aria-hidden="true"></g>
        <g ref="yAxisRightRef" :transform="`translate(${chartWidth}, 0)`" class="y-axis-right" aria-hidden="true"></g>

        <g v-if="columns.length" class="axis-titles" aria-hidden="true">
          <text v-if="xTitle" class="axis-label" data-axis-title="x" :x="chartWidth / 2" :y="chartHeight + frame.titleY">
            {{ xTitle.text }}<title v-if="xTitle.full">{{ xTitle.full }}</title>
          </text>
          <text v-if="leftTitle" class="axis-label" data-axis-title="left" transform="rotate(-90)" :x="-chartHeight / 2" :y="-leftTitle.offset" :style="{ fill: barColor }">
            {{ leftTitle.text }}<title v-if="leftTitle.full">{{ leftTitle.full }}</title>
          </text>
          <text v-if="rightTitle" class="axis-label" data-axis-title="right" transform="rotate(-90)" :x="-chartHeight / 2" :y="chartWidth + rightTitle.offset" :style="{ fill: lineColor }">
            {{ rightTitle.text }}<title v-if="rightTitle.full">{{ rightTitle.full }}</title>
          </text>
        </g>

        <g class="title-layer" aria-hidden="true">
          <text v-if="heading.title" class="chart-title" :x="heading.title.x" :y="heading.title.y" :text-anchor="heading.title.anchor">
            {{ heading.title.text }}<title v-if="heading.title.full">{{ heading.title.full }}</title>
          </text>
        </g>
      </g>
    </svg>

    <p v-if="!columns.length && emptyLabel" class="ep-empty text-sm text-content-tertiary" data-empty>{{ emptyLabel }}</p>

    <!-- 提示框：可用插槽換成自己的；沒有插槽、也沒有自己監聽 tooltip-show 時顯示內建的 -->
    <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible" :position="tooltipPosition">
      <div
        v-if="tooltipBox && usesBuiltIn()"
        v-tip
        class="pointer-events-none absolute z-30 min-w-36 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
        role="tooltip"
        :style="tooltipBox.style"
        data-tooltip
        data-export-ignore
      >
        <div class="max-w-60 whitespace-normal break-words font-medium text-content-primary" data-tooltip-x>{{ tooltipBox.title }}</div>
        <div v-for="row in tooltipBox.rows" :key="row.label" class="flex items-center gap-1.5 tabular-nums" data-tooltip-row>
          <span class="inline-block size-2 shrink-0 rounded-full" :style="{ background: row.color }" aria-hidden="true"></span>
          <span class="max-w-48 whitespace-normal break-words text-content-secondary">{{ row.label }}</span>
          <span class="ml-auto pl-3 text-content-primary">{{ row.text }}</span>
        </div>
        <div v-if="tooltipBox.members.length" class="mt-1 border-t border-stroke-light pt-1" data-tooltip-members>
          <div v-for="(m, i) in tooltipBox.members" :key="i" class="flex tabular-nums">
            <span class="max-w-48 whitespace-normal break-words text-content-secondary">{{ m.label }}</span>
            <span class="ml-auto pl-3 text-content-primary">{{ m.text }}</span>
          </div>
          <div v-if="tooltipBox.more" class="text-content-tertiary" data-tooltip-more>{{ i18n.pareto.more(tooltipBox.more) }}</div>
        </div>
      </div>
    </slot>

    <!-- 選取的項目合計。沒有標題時放左上角：右上角是累積線接近 100% 的地方，會蓋到百分比 -->
    <div v-if="selectionText" class="ep-selection" :style="{ top: `${heading.boxTop}px`, [title ? 'right' : 'left']: '8px' }" data-selection-summary>
      <span class="truncate tabular-nums">{{ selectionText }}</span>
      <button type="button" class="ep-link touch-target" data-clear-selection data-export-ignore @click="onClearClick">{{ i18n.pareto.clearSelection }}</button>
    </div>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef, useId, watch, watchEffect } from 'vue'
import * as d3 from 'd3'
import { useLocale } from '../shared/config'
import { chartTheme } from './chartTheme'
import type { ChartDatum, ChartMargin, TooltipPosition } from './types/chart.types'
import { useAutoResize } from './composables/useAutoResize'
import { isFocused, keepFocus, useKeepFocus } from './composables/useKeepFocus'
import { usePresent } from './composables/usePresent'
import { useOwnTooltip } from './composables/useOwnTooltip'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { buildParetoData, summarizeParetoSelection } from './composables/useParetoData'
import type { ParetoDatum, ParetoSortOrder } from './composables/useParetoData'
import { animate, animateAxis, createMotion } from './utils/animate'
import { axisSpace, bandFrame, bandTicks, tiltTickText, widestTick } from './utils/axisLabels'
import { estimateTextWidth, fitLabel } from './utils/chartText'
import { placeTitle } from './utils/chartTitle'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { countTicks, numberText, ticksFormat } from './utils/numberText'
import { isImeKey, isShortcut } from '../shared/typing'

/**
 * EnterprisePareto —— 柏拉圖
 *
 * 長條、累積線、參考線與座標軸由 D3 畫（資料改變時有過渡動畫）；標題、游標、提示框是樣板。
 * 每一欄的位置與文字都先在 columns 算好，畫圖、提示、鍵盤用同一份。
 */

// === 型別 ===

interface EnterpriseParetoProps {
  // === 基礎配置 ===
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  /** 四周留白；沒給的那幾邊依標題、刻度文字的長度決定 */
  margin?: Partial<ChartMargin>

  // === 數據配置 ===
  /**
   * 柏拉圖資料，每列一個類別；同一個類別有好幾列時加總。
   * 例：[{ category: 'A類缺陷', value: 150 }, …]
   */
  data: ChartDatum[]

  // === 欄位映射 ===
  categoryField?: string
  valueField?: string

  // === 排序配置 ===
  /** 自動按數值排序；關閉時照傳入順序 */
  autoSort?: boolean
  sortOrder?: ParetoSortOrder

  // === X 軸配置 ===
  xAxisLabel?: string
  xAxisFormat?: ((value: string) => string) | null
  /** 刻度文字的角度；沒給時放得下就放平，放不下轉 -45 度 */
  xAxisAngle?: number

  // === Y 軸配置（左側：數值） ===
  yAxisLeftLabel?: string
  yAxisLeftFormat?: ((value: number) => string) | null
  /**
   * 左軸範圍 [min, max]；null 依資料推算並留 10% 空間。
   * 'total' 用全部的合計當最大值：左右兩軸對齊，累積線從第一根長條的頂端開始
   */
  valueDomain?: [number, number] | 'total' | null

  // === Y 軸配置（右側：百分比） ===
  yAxisRightLabel?: string
  yAxisRightFormat?: (value: number) => string

  // === 長條圖配置 ===
  barColor?: string
  barHoverColor?: string
  barPadding?: number
  barBorderRadius?: number
  /** barBorderRadius 的別名，有值時優先 */
  barCornerRadius?: number | null
  /** 在長條上方顯示數值 */
  showValuesOnBars?: boolean

  // === 折線圖配置 ===
  lineColor?: string
  lineWidth?: number
  /** 顯示累積曲線 */
  showCumulativeLine?: boolean
  showLinePoints?: boolean
  /** showLinePoints 的別名，有值時優先 */
  showCumulativePoints?: boolean | null
  pointRadius?: number
  pointFillColor?: string

  // === 參考線配置 ===
  showReferenceLine?: boolean
  referenceLinePercent?: number
  referenceLineColor?: string
  referenceLineWidth?: number
  referenceLineDash?: number[]

  // === 數據過濾配置 ===
  /** 把累積超過參考線百分比的尾巴併成一筆「其他」；只剩一項時不併 */
  enableThresholdFilter?: boolean
  /** 「其他」的名稱；預設依語系。資料裡本來就叫這個名稱的也併進去 */
  otherLabel?: string

  // === 視覺配置 ===
  title?: string
  /** 數值的寫法；預設千分位、最多兩位小數 */
  valueFormat?: (value: number) => string
  animationDuration?: number
  /** 沒有資料時的文字；預設依語系，給空字串就不顯示 */
  emptyText?: string

  // === 互動配置 ===
  /**
   * 內建提示框。沒給時：用了 tooltip 插槽或監聽 tooltip-show 就不顯示，其他情況顯示。
   * 關閉時也不會發出 tooltip-show
   */
  enableTooltip?: boolean
  /** v-model:selected：選取的項目（點長條或 Enter／空白鍵切換） */
  selected?: string[] | null
  /** 長條可選取 */
  selectable?: boolean
}

/** 一欄：長條、累積點與標籤的位置（繪圖區座標） */
interface ParetoColumn {
  datum: ParetoDatum
  category: string
  /** 顯示的名稱（套過 xAxisFormat） */
  name: string
  value: number
  /** 佔全部的比例，0～1 */
  share: number
  /** 整欄的左緣與寬度：整欄都可以指、可以點 */
  left: number
  step: number
  barX: number
  barWidth: number
  barY: number
  center: number
  lineY: number
  /** 長條上方的數值與累積百分比；放不下時為 null */
  valueText: string | null
  valueTextX: number
  valueTextY: number
  cumulativeText: string | null
  cumulativeTextX: number
  cumulativeTextY: number
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const props = withDefaults(defineProps<EnterpriseParetoProps>(), {
  width: 800,
  height: 600,
  autoResize: false,
  debounceDelay: 150,
  margin: undefined,

  categoryField: 'category',
  valueField: 'value',

  autoSort: true,
  sortOrder: 'desc',

  xAxisLabel: '',
  xAxisFormat: null,
  xAxisAngle: undefined,

  yAxisLeftLabel: undefined,
  yAxisLeftFormat: null,
  valueDomain: null,

  yAxisRightLabel: undefined,
  yAxisRightFormat: (value: number) => `${value}%`,

  barColor: '#3b82f6',
  barHoverColor: '#2563eb',
  barPadding: 0.2,
  barBorderRadius: 2,
  barCornerRadius: null,
  showValuesOnBars: false,

  lineColor: '#ef4444',
  lineWidth: 2,
  showCumulativeLine: true,
  showLinePoints: true,
  showCumulativePoints: null,
  pointRadius: 4,
  pointFillColor: '#ef4444',

  showReferenceLine: true,
  referenceLinePercent: 80,
  referenceLineColor: '#10b981',
  referenceLineWidth: 2,
  referenceLineDash: () => [5, 5],

  enableThresholdFilter: true,
  otherLabel: undefined,

  title: '',
  valueFormat: (value: number) => numberText(value, 2, 0, 2),
  animationDuration: 500,
  emptyText: undefined,

  enableTooltip: undefined,
  selected: null,
  selectable: true,
})

const emit = defineEmits<{
  /** 點一欄，或在長條上按 Enter、空白鍵 */
  'bar-click': [payload: { event: MouseEvent | KeyboardEvent; data: ParetoDatum }]
  'bar-hover': [payload: {
    event: MouseEvent
    data: ParetoDatum
    clientX: number
    clientY: number
  }]
  /** 滑到一欄，或用鍵盤移到長條上 */
  'tooltip-show': [payload: { data: ParetoDatum | null; position: TooltipPosition }]
  'tooltip-hide': []
  'chart-ready': []
  'chart-resize': [size: { width: number; height: number }]
  /** 選取的項目改變 */
  'update:selected': [categories: string[]]
}>()
useKeepFocus()

// === Refs ===
const containerRef = ref<HTMLDivElement | null>(null)
const svgRef = ref<SVGSVGElement | null>(null)
const plotRef = ref<SVGGElement | null>(null)
const barsLayerRef = ref<SVGGElement | null>(null)
const lineLayerRef = ref<SVGGElement | null>(null)
const valuesLayerRef = ref<SVGGElement | null>(null)
const referenceLineRef = ref<SVGGElement | null>(null)
const xAxisRef = ref<SVGGElement | null>(null)
const yAxisLeftRef = ref<SVGGElement | null>(null)
const yAxisRightRef = ref<SVGGElement | null>(null)

// useId：SSR 與用戶端一致（原本 Math.random() 會造成 hydration 不一致）
const chartId = `pareto-${useId()}`

const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (size) => emit('chart-resize', size))

// === 資料 ===

/**
 * 柏拉圖資料：排序、累積、必要時把尾巴併成「其他」。
 * 計算邏輯與 ParetoChart 共用（見 useParetoData）。
 */
const cumulativeData = computed<ParetoDatum[]>(() =>
  buildParetoData(props.data, {
    categoryField: props.categoryField,
    valueField: props.valueField,
    // autoSort 關掉就等於不排序
    sortOrder: props.autoSort ? props.sortOrder : 'none',
    enableThresholdFilter: props.enableThresholdFilter,
    thresholdPercent: props.referenceLinePercent,
    otherLabel: props.otherLabel ?? i18n.value.chart.others,
  })
)

/** 取類別（band scale 的 domain 一律是字串） */
const categoryOf = (d: ChartDatum): string => String(d[props.categoryField] ?? '')
/** 顯示的名稱 */
const nameOf = (category: string): string => String((props.xAxisFormat ? props.xAxisFormat(category) : category) ?? '')
/** 取數值；負數當 0（與累積的算法一致） */
const valueOf = (d: ChartDatum): number => Math.max(0, Number(d[props.valueField]) || 0)

const total = computed(() => d3.sum(cumulativeData.value, valueOf))
const pctFmt = d3.format('.1%')

// === 座標軸範圍與留白 ===

const leftDomain = computed<[number, number]>(() => {
  if (Array.isArray(props.valueDomain)) return props.valueDomain
  if (props.valueDomain === 'total') return [0, total.value || 1]
  // 上方多留 10%，數值標籤才放得下
  const max = d3.max(cumulativeData.value, valueOf) ?? 100
  return d3.scaleLinear().domain([0, max * 1.1]).nice().domain() as [number, number]
})

const leftTicks = (count: number): number[] => countTicks(d3.ticks(...leftDomain.value, count), () => cumulativeData.value.every((d) => Number.isInteger(valueOf(d))))
const leftFormat = (ticks: readonly number[]): ((v: number) => string) => {
  const format = ticksFormat(ticks, props.yAxisLeftFormat)
  return (v) => String(format(v) ?? '')
}
const rightFormat = (v: number): string => String(props.yAxisRightFormat(v) ?? '')

/** 沒有累積線也沒有參考線時，百分比軸沒有東西可以對照 */
const hasRightAxis = computed(() => props.showCumulativeLine || props.showReferenceLine)
const leftLabel = computed(() => props.yAxisLeftLabel ?? i18n.value.pareto.count)
const rightLabel = computed(() => (hasRightAxis.value ? (props.yAxisRightLabel ?? i18n.value.pareto.cumulativeAxis) : ''))
/** 兩邊刻度文字的寬度：用最多的刻度數來量，實際畫的只會更少 */
const leftTicksWidth = computed(() => {
  const ticks = leftTicks(10)
  return widestTick(ticks.map(leftFormat(ticks)))
})
const rightTicksWidth = computed(() => (hasRightAxis.value ? widestTick(d3.ticks(0, 100, 10).map(rightFormat)) : 0))

const frame = computed(() =>
  bandFrame({
    width: effectiveWidth.value,
    height: effectiveHeight.value,
    texts: cumulativeData.value.map((d) => nameOf(categoryOf(d))),
    angle: props.xAxisAngle,
    title: !!props.xAxisLabel,
    left: axisSpace(leftTicksWidth.value, !!leftLabel.value),
    right: hasRightAxis.value ? axisSpace(rightTicksWidth.value, !!rightLabel.value) : 16,
    margin: props.margin,
  })
)
/** 選取合計那一塊大約多寬（文字、清除鈕、留白） */
const selectionBox = (text: string): number => estimateTextWidth(text + i18n.value.pareto.clearSelection, 12) + 36
const topMargin = computed(() => {
  // 沒有標題時，選取合計也要有地方放
  if (!props.title) return props.selectable ? 40 : 24
  if (!props.selectable) return 60
  // 圖窄、標題與選取合計要排成兩行時多留一點，不然會蓋到最後一點的 100%。
  // 用全部都選時的寬度判斷：選取前後留白一樣，圖才不會跳動
  const widest = selectionBox(i18n.value.pareto.selectionSummary(cumulativeData.value.length, props.valueFormat(total.value), pctFmt(1)))
  return placeTitle(props.title, effectiveWidth.value, { ...frame.value, top: 60 }, widest).wrapped ? 76 : 60
})
const plotMargin = computed<ChartMargin>(() => ({
  top: props.margin?.top ?? topMargin.value,
  right: frame.value.right,
  bottom: frame.value.bottom,
  left: frame.value.left,
}))
const chartWidth = computed(() => Math.max(0, effectiveWidth.value - plotMargin.value.left - plotMargin.value.right))
const chartHeight = computed(() => Math.max(0, effectiveHeight.value - plotMargin.value.top - plotMargin.value.bottom))
/** 圖矮的時候刻度少一點，數字才不會疊在一起 */
const yTickCount = computed(() => Math.max(2, Math.min(10, Math.floor(chartHeight.value / 24))))

// === 比例尺與每一欄的位置 ===

const xScale = computed(() =>
  d3
    .scaleBand<string>()
    .domain(cumulativeData.value.map(categoryOf))
    .range([0, chartWidth.value])
    .padding(props.barPadding)
)
const yScaleLeft = computed(() => d3.scaleLinear().domain(leftDomain.value).range([chartHeight.value, 0]))
const yScaleRight = computed(() => d3.scaleLinear().domain([0, 100]).range([chartHeight.value, 0]))

/** 處理 prop 別名：新名稱有給值時優先 */
const showPoints = computed(() => props.showCumulativePoints ?? props.showLinePoints)

/** 標籤比一欄寬時隔幾個標一個 */
const everyFor = (texts: string[], fontSize: number, step: number): number =>
  Math.max(1, Math.ceil((texts.reduce((m, t) => Math.max(m, estimateTextWidth(t, fontSize)), 0) + 4) / Math.max(1, step)))

const VALUE_FONT = 12
const CUMULATIVE_FONT = 10

const columns = computed<ParetoColumn[]>(() => {
  const rows = cumulativeData.value
  const xs = xScale.value
  const step = xs.step()
  const values = rows.map((d) => String(props.valueFormat(valueOf(d)) ?? ''))
  const percents = rows.map((d) => `${d.cumulativePercent.toFixed(1)}%`)
  const valueEvery = props.showValuesOnBars ? everyFor(values, VALUE_FONT, step) : 0
  const percentEvery = props.showCumulativeLine && showPoints.value ? everyFor(percents, CUMULATIVE_FONT, step) : 0

  return rows.map((datum, i) => {
    const category = categoryOf(datum)
    const value = valueOf(datum)
    const barX = xs(category) ?? 0
    const center = barX + xs.bandwidth() / 2
    // 指定了範圍時，比範圍大的長條畫到頂、比範圍小的不畫（負的高度是無效的屬性）
    const barY = Math.min(chartHeight.value, Math.max(0, yScaleLeft.value(value)))
    const lineY = yScaleRight.value(datum.cumulativePercent)
    // 數值從最大的開始標、百分比從 100% 往回標：放不下時留下的是比較重要的
    const valueText = valueEvery && i % valueEvery === 0 ? values[i] : null
    const cumulativeText = percentEvery && (rows.length - 1 - i) % percentEvery === 0 ? percents[i] : null
    // 累積點壓到長條上方的數值（基線在頂端上方 5、字高約 9）時，數值移到點的上面
    const r = props.pointRadius
    const covered = props.showCumulativeLine && showPoints.value && lineY + r > barY - 15 && lineY - r < barY - 2
    const valueTextY = covered ? lineY - r - 5 : barY - 5
    let cumulativeTextY = lineY - 8
    // 跟長條的數值疊在一起時：點在長條裡就放到點的下面，否則往上讓一行
    if (valueText !== null && Math.abs(valueTextY - cumulativeTextY) < 13) cumulativeTextY = lineY > barY + 6 ? lineY + 16 : valueTextY - 13
    // 長條很窄時，頭尾的文字比一欄寬：往內移，不要壓到座標軸的數字
    const inside = (text: string, fontSize: number) => Math.max(center, estimateTextWidth(text, fontSize) / 2 + 2)
    return {
      datum,
      category,
      name: nameOf(category),
      value,
      share: total.value ? value / total.value : 0,
      left: center - step / 2,
      step,
      barX,
      barWidth: xs.bandwidth(),
      barY,
      center,
      lineY,
      valueText,
      valueTextX: inside(values[i], VALUE_FONT),
      valueTextY,
      cumulativeText,
      cumulativeTextX: inside(percents[i], CUMULATIVE_FONT),
      cumulativeTextY,
    }
  })
})

// === 標題 ===

const AXIS_TITLE_FONT = 14

const xTitle = computed(() => (props.xAxisLabel ? fitLabel(props.xAxisLabel, effectiveWidth.value - 8, AXIS_TITLE_FONT) : null))

/** Y 軸標題：放在刻度文字旁邊；留白是使用端給的、放不下時，內建的標題不畫，自己給的靠邊放 */
function sideTitle(label: string, ticks: number, room: number, own: boolean): { text: string; full: string | null; space: number } | null {
  if (!label) return null
  const wanted = axisSpace(ticks, true)
  if (room < wanted - 6 && !own) return null
  return { ...fitLabel(label, chartHeight.value + 2 * Math.min(plotMargin.value.top, plotMargin.value.bottom) - 8, AXIS_TITLE_FONT), space: Math.min(room, wanted) }
}
const leftTitle = computed(() => {
  const t = sideTitle(leftLabel.value, leftTicksWidth.value, plotMargin.value.left, props.yAxisLeftLabel !== undefined)
  // 轉 -90 度：文字往左長，基線離左緣 14
  return t && { ...t, offset: t.space - 14 }
})
const rightTitle = computed(() => {
  const t = sideTitle(rightLabel.value, rightTicksWidth.value, plotMargin.value.right, props.yAxisRightLabel !== undefined)
  return t && { ...t, offset: t.space - 5 }
})

/** 標題，以及選取合計離頂端多遠：圖窄放不下時排成兩行 */
const heading = computed(() => placeTitle(props.title, effectiveWidth.value, plotMargin.value, selectionWidth.value))

const emptyLabel = computed(() => props.emptyText ?? i18n.value.pareto.empty)

const chartLabel = computed(() => {
  const list = columns.value
  if (!list.length) return props.title ? i18n.value.chart.empty(props.title) : emptyLabel.value || undefined
  const top3 = d3.sum(list.filter((c) => !c.datum.isOther).slice(0, 3), (c) => c.share)
  const text = i18n.value.pareto.summary(list.length, list[0].name, pctFmt(top3))
  return (props.title ? i18n.value.chart.titled(props.title, text) : text) + (focusable.value ? i18n.value.pareto.keyHint : '')
})

// === 選取 ===

const heldSelected = ref<string[]>(props.selected ? [...props.selected] : [])
/** 選取的類別；不在圖上的（這批資料裡沒有、併進「其他」了）不算，但記著 */
const selectedLocal = usePresent(heldSelected, () => columns.value.map((c) => c.category))
const liveText = ref('')
watch(
  () => props.selected,
  (v) => (heldSelected.value = v ? [...v] : [])
)
const selectedSet = computed(() => new Set(selectedLocal.value))

function setSelected(next: string[], msg: string): void {
  selectedLocal.value = next
  emit('update:selected', [...next])
  liveText.value = msg
}
function toggleCategory(category: string): void {
  if (!props.selectable) return
  const has = selectedSet.value.has(category)
  setSelected(
    has ? selectedLocal.value.filter((c) => c !== category) : [...selectedLocal.value, category],
    has ? i18n.value.pareto.deselectedItem(nameOf(category)) : i18n.value.pareto.selectedItem(nameOf(category))
  )
}
function clearSelection(): void {
  if (!heldSelected.value.length) return
  setSelected([], i18n.value.pareto.selectionCleared)
}

const selectionSummary = computed(() =>
  selectedLocal.value.length ? summarizeParetoSelection(columns.value.map((c) => ({ category: c.category, value: c.value })), selectedLocal.value) : null
)
/** 選到的項目都不在圖上（例如併進「其他」了）時不顯示 */
const selectionText = computed(() => {
  const s = selectionSummary.value
  return s?.count ? i18n.value.pareto.selectionSummary(s.count, props.valueFormat(s.total), pctFmt(s.share)) : ''
})
const selectionWidth = computed(() => (selectionText.value ? selectionBox(selectionText.value) : 0))

// === 滑過、鍵盤與提示框 ===

/** 目前指到的類別；資料換掉、類別不見時就沒有指到 */
const activeCategory = ref<string | null>(null)
const active = computed(() => columns.value.find((c) => c.category === activeCategory.value) ?? null)
/** 整張圖只有一個 Tab 停駐點：上次停的長條，其餘用方向鍵 */
const rovingCategory = ref<string | null>(null)
const roving = computed(() => (columns.value.some((c) => c.category === rovingCategory.value) ? rovingCategory.value : (columns.value[0]?.category ?? null)))

/** 不能選取、也沒有提示框時，長條沒有東西可以操作 */
const focusable = computed(() => props.selectable || props.enableTooltip !== false)

const ownTooltip = useOwnTooltip()
/** 用內建的提示框；enableTooltip 明確給 true 時，有監聽 tooltip-show 也照樣顯示 */
const usesBuiltIn = (): boolean => !ownTooltip.hasSlot() && (props.enableTooltip ?? !ownTooltip.listens())

const tooltipPosition = shallowRef<TooltipPosition | null>(null)
const tooltipVisible = computed(() => props.enableTooltip !== false && active.value !== null)
/** 離開後保留最後一筆：自己的提示框要淡出時還有內容 */
const tooltipData = shallowRef<ParetoDatum | null>(null)
watch(active, (now) => {
  if (now) tooltipData.value = now.datum
  // 換了一批資料，指著的類別不見了
  else clearHover()
})

function show(column: ParetoColumn, position: TooltipPosition, event?: MouseEvent): void {
  tooltipPosition.value = position
  if (activeCategory.value === column.category) return
  activeCategory.value = column.category
  if (event) emit('bar-hover', { event, data: column.datum, clientX: event.clientX, clientY: event.clientY })
  if (props.enableTooltip !== false) emit('tooltip-show', { data: column.datum, position })
}
function clearHover(): void {
  if (activeCategory.value === null) return
  activeCategory.value = null
  if (props.enableTooltip !== false) emit('tooltip-hide')
}
const columnOf = (category: string | null | undefined): ParetoColumn | null => columns.value.find((c) => c.category === category) ?? null

/** 指到哪一欄：長條、X 標籤照它自己的，其他位置看 X 座標 —— 很矮的長條不用對準 */
function columnAt(event: MouseEvent): ParetoColumn | null {
  const el = event.target instanceof Element ? event.target : null
  const bar = el?.closest('[data-category]')
  if (bar) return columnOf(bar.getAttribute('data-category'))
  const tick = el?.closest<SVGGElement>('.x-axis .tick')
  if (tick) return columnOf(d3.select<SVGGElement, string>(tick).datum())
  return columnUnder(event)
}
/** 只看位置：手指按著滑動時，event.target 一直是一開始按下的元素 */
function columnUnder(event: MouseEvent): ParetoColumn | null {
  const [x, y] = d3.pointer(event, plotRef.value)
  if (x < 0 || x > chartWidth.value || y < 0 || y > chartHeight.value) return null
  return columns.value[Math.min(columns.value.length - 1, Math.max(0, Math.floor((x - (columns.value[0]?.left ?? 0)) / xScale.value.step())))] ?? null
}

const onMove = (event: MouseEvent): void => hoverColumn(columnAt(event), event)
const { onPointermove: onTouchMove } = useTouchHover(containerRef, { clear: clearHover, follow: (event) => hoverColumn(columnUnder(event), event), data: () => props.data })
function hoverColumn(column: ParetoColumn | null, event: MouseEvent): void {
  if (!column) return clearHover()
  const box = containerRef.value?.getBoundingClientRect()
  show(column, { pageX: event.clientX, pageY: event.clientY, containerX: box ? event.clientX - box.left : null, containerY: box ? event.clientY - box.top : null }, event)
}
function clickColumn(column: ParetoColumn, event: MouseEvent | KeyboardEvent): void {
  emit('bar-click', { event, data: column.datum })
  toggleCategory(column.category)
}
function onClick(event: MouseEvent): void {
  const column = columnAt(event)
  if (!column) return
  rovingCategory.value = column.category
  clickColumn(column, event)
}

function onFocusIn(event: FocusEvent): void {
  const column = columnOf((event.target as Element).getAttribute('data-category'))
  if (!column) return
  rovingCategory.value = column.category
  // 用滑鼠點的：提示框已經在游標旁邊了，不要跳走
  if (column.category === activeCategory.value) return
  const box = containerRef.value?.getBoundingClientRect()
  const x = plotMargin.value.left + column.center
  const y = plotMargin.value.top + column.barY
  show(column, { pageX: (box?.left ?? 0) + x, pageY: (box?.top ?? 0) + y, containerX: x, containerY: y })
}
function onFocusOut(event: FocusEvent): void {
  // 清除選取鈕失去焦點時，滑鼠指著的那一欄照樣顯示
  if (isBar(event.target) && !isBar(event.relatedTarget)) clearHover()
}
const isBar = (el: EventTarget | null): boolean => el instanceof Element && !!columnOf(el.getAttribute('data-category'))

const bars = () => d3.select(barsLayerRef.value).selectAll<SVGRectElement, ParetoColumn>('.pareto-bar')
function focusColumn(column: ParetoColumn | undefined): void {
  if (!column) return
  rovingCategory.value = column.category
  bars()
    .filter((c) => c.category === column.category)
    .node()
    ?.focus()
}

/** 鍵盤：← → 逐欄，Home、End 到頭尾，Enter、空白鍵選取；Esc 先收提示框，再清除選取 */
function onKeydown(event: KeyboardEvent): void {
  if (isImeKey(event)) return
  if (event.defaultPrevented || isShortcut(event)) return
  if (event.key === 'Escape') {
    if (tooltipVisible.value) clearHover()
    else if (selectedLocal.value.length) clearSelection()
    else return // 沒有東西可清：交給外層（關閉對話框、結束放大檢視）
    event.preventDefault()
    return
  }
  const list = columns.value
  const i = list.findIndex((c) => c.category === (event.target as Element).getAttribute('data-category'))
  if (i < 0) return
  const next: Record<string, number> = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: list.length - 1 }
  if (event.key === 'Enter' || event.key === ' ') clickColumn(list[i], event)
  else if (event.key in next) focusColumn(list[Math.min(list.length - 1, Math.max(0, next[event.key]))])
  else return
  event.preventDefault()
}
/** 清除鈕按完就不見了；用鍵盤按的話，焦點回到長條上，不要掉到頁面開頭 */
function onClearClick(event: MouseEvent): void {
  clearSelection()
  if (event.detail === 0) void nextTick(() => focusColumn(columnOf(roving.value) ?? undefined))
}

/** 「其他」列出前幾項 */
const MEMBERS = 5
const vTip = useTooltipFit()
const tooltipBox = computed(() => {
  const c = active.value
  const at = tooltipPosition.value
  if (!c || !at || at.containerX === null || at.containerY === null) return null
  const p = i18n.value.pareto
  const rows = [{ label: leftLabel.value || p.count, text: `${props.valueFormat(c.value)} ${p.share(pctFmt(c.share))}`, color: props.barColor }]
  if (props.showCumulativeLine) rows.push({ label: props.yAxisRightLabel || p.cumulative, text: `${c.datum.cumulativePercent.toFixed(1)}%`, color: props.lineColor })
  const all = c.datum.originalItems ?? []
  const members = all.slice(0, MEMBERS).map((d) => ({ label: nameOf(categoryOf(d)), text: String(props.valueFormat(valueOf(d))) }))
  const more = all.length - members.length
  return {
    title: c.name,
    rows,
    members,
    more,
    style: tooltipPlacement(at.containerX, at.containerY, effectiveWidth.value, effectiveHeight.value),
  }
})

// === 渲染 ===

const motion = createMotion()

/** 長條：位置用動畫，選取、滑過的樣子由 paintBars 設定 */
function renderBars(ms: number): void {
  const H = chartHeight.value
  const radius = props.barCornerRadius ?? props.barBorderRadius
  const joined = bars()
    .data(columns.value, (c) => c.category)
    .join(
      (enter) => enter.append('rect').attr('class', 'pareto-bar').attr('x', (c) => c.barX).attr('width', (c) => c.barWidth).attr('y', H).attr('height', 0),
      (update) => update,
      (exit) => {
        // 有焦點的直接拿掉：等它淡出的話，焦點接不到旁邊的
        exit.filter(isFocused).remove()
        // 換 class：正在離開的長條不能再被選到、聚焦
        const leaving = exit.attr('class', 'pareto-bar-leaving').attr('data-category', null).attr('tabindex', null).attr('role', null).attr('aria-label', null)
        animate(leaving, ms).attr('y', H).attr('height', 0).remove()
      }
    )
    .attr('data-category', (c) => c.category)
    .attr('rx', radius)
    .attr('ry', radius)
  animate(joined, ms)
    .attr('x', (c) => c.barX)
    .attr('width', (c) => c.barWidth)
    .attr('y', (c) => c.barY)
    .attr('height', (c) => H - c.barY)
}

/** 滑過、選取的狀態：不是響應式的，滑鼠移動時只重新上色，不會重畫整張圖 */
let look = { active: null as string | null, roving: null as string | null, selected: new Set<string>() }

/** 選到的加外框，其他淡化；名稱、按下狀態給讀屏 */
function paintBars(): void {
  const set = look.selected
  const any = columns.value.some((c) => set.has(c.category))
  const { barText } = i18n.value.pareto
  bars()
    .attr('data-selected', (c) => (set.has(c.category) ? '' : null))
    .attr('data-active', (c) => (c.category === look.active ? '' : null))
    .attr('tabindex', (c) => (focusable.value ? (c.category === look.roving ? 0 : -1) : null))
    .attr('role', props.selectable ? 'button' : 'img')
    .attr('aria-pressed', (c) => (props.selectable ? String(set.has(c.category)) : null))
    .attr('aria-label', (c) => barText(c.name, props.valueFormat(c.value), pctFmt(c.share), `${c.datum.cumulativePercent.toFixed(1)}%`))
    .style('fill', (c) => (c.category === look.active ? props.barHoverColor : props.barColor))
    .style('opacity', (c) => (any && !set.has(c.category) ? 0.35 : 1))
    .style('stroke', (c) => (set.has(c.category) ? chartTheme.text : null))
    .style('stroke-width', (c) => (set.has(c.category) ? 2 : null))
}

/** 標籤共用：進場淡入、移動、離場淡出 */
function renderLabels(layer: SVGGElement | null, name: string, rows: { key: string; x: number; y: number; text: string }[], ms: number, delay = 0): d3.Selection<SVGTextElement, { key: string }, SVGGElement | null, unknown> {
  const joined = d3
    .select(layer)
    .selectAll<SVGTextElement, (typeof rows)[number]>(`text.${name}`)
    .data(rows, (r) => r.key)
    .join(
      (enter) => enter.append('text').attr('class', name).attr('text-anchor', 'middle').attr('x', (r) => r.x).attr('y', (r) => r.y).style('opacity', 0),
      (update) => update,
      (exit) => {
        animate(exit.classed(name, false), ms).style('opacity', 0).remove()
      }
    )
    .text((r) => r.text)
  animate(joined, ms, undefined, delay)
    .attr('x', (r) => r.x)
    .attr('y', (r) => r.y)
    .style('opacity', 1)
  return joined as unknown as d3.Selection<SVGTextElement, { key: string }, SVGGElement | null, unknown>
}

/** 累積百分比：折線、圓點與百分比 */
function renderLine(ms: number, entering: boolean): void {
  const layer = d3.select(lineLayerRef.value)
  const rows = props.showCumulativeLine ? columns.value : []
  const line = d3
    .line<ParetoColumn>()
    .x((c) => c.center)
    .y((c) => c.lineY)
    .curve(d3.curveMonotoneX)

  const path = layer
    .selectAll<SVGPathElement, ParetoColumn[]>('path.cumulative-line')
    .data(rows.length ? [rows] : [])
    .join((enter) => {
      const added = enter.append('path').attr('class', 'cumulative-line').attr('d', line)
      if (ms > 0) {
        // 沿著線畫出來。pathLength 把總長當成 1，線之後變長也不會有一段不見；畫完就拿掉
        const clean = function (this: SVGPathElement) {
          d3.select(this).attr('pathLength', null).attr('stroke-dasharray', null).attr('stroke-dashoffset', null)
        }
        added.attr('pathLength', 1).attr('stroke-dasharray', '1 1').attr('stroke-dashoffset', 1)
        added.transition('draw').duration(ms).attr('stroke-dashoffset', 0).on('end interrupt', clean)
      }
      return added
    })
    .style('fill', 'none')
    .style('stroke', props.lineColor)
    .style('stroke-width', props.lineWidth)
  animate(path, ms).attr('d', line)

  // 進場時等線畫到一半，點與百分比才出來
  const delay = entering ? ms / 2 : 0
  const points = layer
    .selectAll<SVGCircleElement, ParetoColumn>('circle.line-point')
    .data(showPoints.value ? rows : [], (c) => c.category)
    .join((enter) => enter.append('circle').attr('class', 'line-point').attr('cx', (c) => c.center).attr('cy', (c) => c.lineY).attr('r', 0))
    .style('fill', props.pointFillColor)
  animate(points, ms - delay, undefined, delay)
    .attr('cx', (c) => c.center)
    .attr('cy', (c) => c.lineY)
    .attr('r', props.pointRadius)

  const labels = rows.filter((c) => c.cumulativeText !== null).map((c) => ({ key: c.category, x: c.cumulativeTextX, y: c.cumulativeTextY, text: c.cumulativeText! }))
  renderLabels(lineLayerRef.value, 'cumulative-label', labels, ms - delay, delay).style('fill', props.lineColor)
}

/** 參考線（80/20 的 80%） */
function renderReferenceLine(ms: number): void {
  const layer = d3.select(referenceLineRef.value)
  const y = yScaleRight.value(props.referenceLinePercent)
  const W = chartWidth.value
  const lines = layer
    .selectAll<SVGLineElement, number>('line.reference-line-path')
    .data(props.showReferenceLine && columns.value.length ? [0] : [])
    .join((enter) => enter.append('line').attr('class', 'reference-line-path').attr('x1', 0).attr('x2', W).attr('y1', y).attr('y2', y))
    .style('stroke', props.referenceLineColor)
    .style('stroke-width', props.referenceLineWidth)
    .style('stroke-dasharray', props.referenceLineDash.join(','))
    .style('opacity', 0.8)
  animate(lines, ms).attr('x2', W).attr('y1', y).attr('y2', y)

  const texts = layer
    .selectAll<SVGTextElement, number>('text.reference-line-label')
    .data(props.showReferenceLine && columns.value.length ? [0] : [])
    .join((enter) => enter.append('text').attr('class', 'reference-line-label').attr('text-anchor', 'end').attr('x', W - 5).attr('y', y - 6))
    .text(`${props.referenceLinePercent}%`)
  animate(texts, ms).attr('x', W - 5).attr('y', y - 6)
}

function renderAxes(ms: number): void {
  const [xAxis, left, right] = [xAxisRef, yAxisLeftRef, yAxisRightRef].map((r) => d3.select(r.value as SVGGElement))
  if (!columns.value.length) {
    for (const g of [xAxis, left, right]) g.interrupt().selectAll('*').remove()
    return
  }
  const { shown, label } = bandTicks({ scale: xScale.value, text: nameOf, ...frame.value, left: plotMargin.value.left, right: plotMargin.value.right })
  tiltTickText(animateAxis(xAxis, ms).call(d3.axisBottom(xScale.value).tickValues(shown).tickFormat(label)).selectAll('text'), frame.value.rotate)

  const n = yTickCount.value
  const ticks = leftTicks(n)
  const format = leftFormat(ticks)
  animateAxis(left, ms).call(d3.axisLeft(yScaleLeft.value).tickValues(ticks).tickFormat((v) => format(Number(v))))
  if (hasRightAxis.value) animateAxis(right, ms).call(d3.axisRight(yScaleRight.value).ticks(n).tickFormat((v) => rightFormat(Number(v))))
  else right.interrupt().selectAll('*').remove()
}

/** 整張圖重畫；沒有改變的部分不會動 */
function render(): void {
  if (!svgRef.value) return
  const entering = bars().empty()
  const ms = motion(effectiveWidth.value, effectiveHeight.value, props.animationDuration)
  // 依數值重新排列時長條的元素會搬動
  keepFocus(containerRef.value, () => renderBars(ms))
  paintBars()
  renderLine(ms, entering)
  renderReferenceLine(ms)
  const values = columns.value.filter((c) => c.valueText !== null).map((c) => ({ key: c.category, x: c.valueTextX, y: c.valueTextY, text: c.valueText! }))
  renderLabels(valuesLayerRef.value, 'bar-value', values, ms)
  renderAxes(ms)
}

/** 強制重新渲染；用到的 props 改變時會自動重畫，不需要自己呼叫 */
const forceRerender = render

// 暴露方法供父組件調用
defineExpose({
  forceRerender,
  render,
  /** 用程式選取項目 */
  select: (categories: string[]) => setSelected([...categories], ''),
  /** 清除選取 */
  clearSelection,
  /** 選取項目的合計與占比 */
  selection: () => selectionSummary.value,
})

watch(
  [activeCategory, roving, selectedSet],
  ([active, roving, selected]) => {
    look = { active, roving, selected }
    paintBars()
  },
  { flush: 'post', immediate: true }
)
// 用到的 props 都在 render 裡讀到，改了任何一個都會重畫（原本列了一份清單，漏了軸標題、格式、留白等）
watchEffect(render, { flush: 'post' })
onMounted(() => emit('chart-ready'))
</script>

<style scoped>
.enterprise-pareto {
  position: relative;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
}

.enterprise-pareto svg {
  display: block;
}

/* 沒有資料時的文字，放在正中間 */
.ep-empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.ep-selection {
  position: absolute;
  z-index: 5;
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: calc(100% - 16px);
  border: 1px solid rgb(var(--t-stroke-light));
  border-radius: 0.375rem;
  background: rgb(var(--t-surface-primary));
  padding: 4px 8px;
  font-size: 12px;
  color: rgb(var(--t-content-primary));
}

.ep-link {
  flex-shrink: 0;
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .ep-link:hover {
    text-decoration: underline;
  }
}

.ep-link:focus-visible,
.enterprise-pareto :deep(.pareto-bar:focus-visible) {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}

.pareto-hit {
  fill: none;
  pointer-events: all;
}

.is-selectable .pareto-hit,
.is-selectable :deep(.pareto-bar),
.is-selectable :deep(.x-axis .tick) {
  cursor: pointer;
}

/* 顏色、透明度用 CSS 過渡；位置由 D3 動，兩邊不搶同一個屬性 */
.enterprise-pareto :deep(.pareto-bar) {
  transition:
    fill 0.15s,
    opacity 0.15s;
}

.pareto-band {
  fill: rgb(var(--t-content-primary) / 0.06);
  pointer-events: none;
}

.overlay {
  pointer-events: none;
}

/* 從累積點拉到右軸，看得出對到多少 */
.pareto-cursor line {
  stroke-width: 1.5;
  stroke-dasharray: 4 3;
}

.pareto-cursor circle {
  stroke: rgb(var(--t-surface-primary));
  stroke-width: 2;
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

:deep(.line-point) {
  stroke: rgb(var(--t-surface-primary));
  stroke-width: 2;
}

:deep(.bar-value),
:deep(.reference-line-label) {
  font-size: 12px;
  font-weight: 600;
  /* 門檻文字用主題的文字色：線的顏色當文字對比不夠 */
  fill: rgb(var(--t-content-primary));
}

:deep(.cumulative-label) {
  font-size: 10px;
  font-weight: 600;
}

/* 外圈用底色描邊：壓在長條、累計線上也看得清楚 */
:deep(.bar-value),
:deep(.reference-line-label),
:deep(.cumulative-label) {
  paint-order: stroke fill;
  stroke: rgb(var(--t-surface-primary));
  stroke-width: 3px;
  stroke-linejoin: round;
}

:deep(.x-axis) text,
:deep(.y-axis-left) text,
:deep(.y-axis-right) text {
  font-size: 12px;
  fill: rgb(var(--t-content-secondary));
}

:deep(.x-axis) path,
:deep(.x-axis) line,
:deep(.y-axis-left) path,
:deep(.y-axis-left) line,
:deep(.y-axis-right) path,
:deep(.y-axis-right) line {
  stroke: rgb(var(--t-stroke-medium));
}

@media (prefers-reduced-motion: reduce) {
  .enterprise-pareto :deep(.pareto-bar) {
    transition: none;
  }
}
</style>
