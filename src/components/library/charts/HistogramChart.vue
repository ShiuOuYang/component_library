<template>
  <div ref="containerRef" class="histogram-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="hasData" class="text-xs text-content-secondary" data-bin-info>{{ t.binInfo(num(result.bins.length), num(result.width), unitText) }}</span>
      <div v-if="hasData && props.controls" class="ml-auto flex flex-wrap gap-2">
        <div class="inline-flex overflow-hidden rounded-md border border-stroke-default" role="group" :aria-label="t.yLabel">
          <button v-for="m in MODES" :key="m" type="button" :class="SEG" :aria-pressed="normalize === m" :data-normalize="m" @click="setNormalize(m)">{{ t.modes[m] }}</button>
        </div>
        <div v-if="props.series.length > 1" class="inline-flex overflow-hidden rounded-md border border-stroke-default" role="group" :aria-label="t.layoutLabel">
          <button v-for="l in LAYOUTS" :key="l" type="button" :class="SEG" :aria-pressed="layout === l" :data-layout="l" @click="setLayout(l)">{{ t.layouts[l] }}</button>
        </div>
      </div>
    </div>

    <p v-if="!hasData" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <template v-else>
      <div ref="plotRef" class="relative">
      <svg
        :width="svgWidth"
        :height="svgHeight"
        class="hc-svg block"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="clearHover"
        @mouseleave="clearHover"
      >
        <g aria-hidden="true">
          <line v-for="tk in yTicks" :key="`gy${tk}`" :x1="M.l" :x2="svgWidth - M.r" :y1="sy(tk)" :y2="sy(tk)" :style="{ stroke: chartTheme.grid }" />
          <text v-for="tk in yTicks" :key="`y${tk}`" :x="M.l - 6" :y="sy(tk)" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ yTickText(tk) }}</text>
          <text :x="M.l - 6" :y="M.t - 8" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ t.yAxis[normalize] }}</text>
          <template v-for="tk in xTicks" :key="`x${tk}`">
            <line :x1="sx(tk)" :x2="sx(tk)" :y1="M.t + plotH" :y2="M.t + plotH + 4" :style="{ stroke: chartTheme.axis }" />
            <text :x="tickX(sx(tk), xTickText(tk), 10, svgWidth)" :y="M.t + plotH + 16" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ xTickText(tk) }}</text>
          </template>
          <text v-if="props.xLabel || props.unit" :x="svgWidth - M.r" :y="svgHeight - 4" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">
            {{ props.xLabel ? (props.unit ? t.axisWithUnit(props.xLabel, props.unit) : props.xLabel) : props.unit }}
          </text>
        </g>

        <!-- 滑過 / 鍵盤選到的那一格：整欄底色 -->
        <rect
          v-if="hoverBox"
          :x="hoverBox.x"
          :y="M.t"
          :width="hoverBox.w"
          :height="plotH"
          :style="{ fill: chartTheme.surfaceMuted }"
          aria-hidden="true"
          data-hover-band
        />

        <!-- 長條 -->
        <g aria-hidden="true">
          <template v-for="(b, bi) in result.bins" :key="bi">
            <rect
              v-for="seg in segments(b)"
              :key="seg.si"
              :x="seg.x"
              :y="seg.y"
              :width="Math.max(0, seg.w)"
              :height="Math.max(0, seg.h)"
              :style="{ fill: colorOf(seg.si), stroke: chartTheme.surface }"
              stroke-width="0.5"
              :fill-opacity="layout === 'overlay' && visibleCount > 1 ? 0.45 : 0.85"
              :opacity="hoverIndex >= 0 && hoverIndex !== bi ? 0.45 : 1"
              :data-bin="bi"
              :data-series="seg.si"
            />
          </template>
        </g>

        <!-- 密度曲線 -->
        <g v-if="props.showDensity" aria-hidden="true">
          <path v-for="(d, si) in densities" :key="`d${si}`" :d="d" fill="none" stroke-width="2" :style="{ stroke: colorOf(si) }" data-density />
        </g>

        <!-- 平均線與參考線 -->
        <g aria-hidden="true">
          <template v-if="props.showMean">
            <g v-for="(s, si) in stats" :key="`m${si}`">
              <template v-if="s && inX(s.mean) && !isHidden(si)">
                <line :x1="sx(s.mean)" :x2="sx(s.mean)" :y1="M.t" :y2="M.t + plotH" stroke-width="1.5" stroke-dasharray="4 3" :style="{ stroke: colorOf(si) }" data-mean />
                <text :x="sx(s.mean) + 4" :y="M.t + 10 + si * 12" font-size="10" font-weight="600" :style="{ fill: chartTheme.text }">{{ t.mean(num(s.mean)) }}</text>
              </template>
            </g>
          </template>
          <g v-for="(r, ri) in props.refLines" :key="`r${ri}`">
            <template v-if="inX(r.value)">
              <line :x1="sx(r.value)" :x2="sx(r.value)" :y1="M.t" :y2="M.t + plotH" stroke-width="1.5" :style="{ stroke: r.color ?? chartPalette.critical }" data-ref />
              <text :x="sx(r.value)" :y="M.t - 4" text-anchor="middle" font-size="10" font-weight="600" :style="{ fill: r.color ?? chartTheme.danger }">{{ r.label ?? num(r.value) }}</text>
            </template>
          </g>
          <line :x1="M.l" :x2="svgWidth - M.r" :y1="M.t + plotH" :y2="M.t + plotH" :style="{ stroke: chartTheme.axis }" />
        </g>

        <!-- 滑鼠目標：整欄（矮的長條也指得到） -->
        <g aria-hidden="true" data-hits>
          <rect
            v-for="(b, bi) in result.bins"
            :key="`h${bi}`"
            :x="sx(b.x0)"
            :y="M.t"
            :width="Math.max(0, sx(b.x1) - sx(b.x0))"
            :height="plotH"
            fill="transparent"
            class="cursor-pointer"
            :data-hit="bi"
            @mouseenter="onBinPointer(bi, $event)"
            @mousemove="onBinPointer(bi, $event)"
            @click="onBinClick(bi)"
          />
        </g>
      </svg>

      <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
        <div
          v-if="tooltipVisible && tooltipData && props.enableTooltip"
          v-tip
          class="pointer-events-none absolute z-10 min-w-32 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
          role="tooltip"
          :style="tooltipStyle"
          data-tooltip
          data-export-ignore
        >
          <div class="font-medium text-content-primary">{{ i18n.chart.range(num(tooltipData.x0), num(tooltipData.x1)) }}{{ unitSuffix }}</div>
          <div v-for="item in tooltipData.series" :key="item.name" class="flex items-center gap-1.5 text-content-secondary" data-tooltip-row>
            <span class="inline-block size-2 rounded-sm" :style="{ background: item.color }" aria-hidden="true"></span>
            <span>{{ item.name }}</span>
            <span class="ml-auto pl-2 tabular-nums text-content-primary">{{ i18n.chart.records(item.count) }}</span>
            <span class="tabular-nums">{{ pctText(item.share) }}</span>
          </div>
        </div>
      </slot>
      </div>
      <p class="sr-only" aria-live="polite">{{ liveText }}</p>

      <div v-if="props.series.length > 1" class="flex flex-wrap gap-x-1 gap-y-1 text-xs text-content-secondary pointer-coarse:gap-y-2" role="group" :aria-label="i18n.chart.legendToggle" data-legend>
        <button
          v-for="(s, si) in props.series"
          :key="s.name"
          type="button"
          class="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-surface-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-stroke-focus touch-target"
          :class="isHidden(si) ? 'line-through opacity-60' : ''"
          :aria-pressed="!isHidden(si)"
          :title="isHidden(si) ? i18n.chart.show(s.name) : i18n.chart.hide(s.name)"
          :data-legend-item="si"
          @click="toggleSeries(si)"
        >
          <span class="inline-block size-2.5 rounded-sm" :style="{ background: isHidden(si) ? 'transparent' : colorOf(si), boxShadow: `inset 0 0 0 1.5px ${colorOf(si)}` }" aria-hidden="true"></span>{{ s.name }}
        </button>
      </div>

      <!-- 統計表：精確數字，也給螢幕閱讀器 -->
      <div v-if="props.showStats" v-scroll-region.pin="t.statsTable" class="chart-scroller relative grid grid-cols-1 overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus">
        <table class="w-full whitespace-nowrap text-xs tabular-nums" data-stats>
          <thead>
            <tr class="text-left text-content-secondary">
              <th scope="col" class="py-1 pr-3 font-medium">{{ t.colSeries }}</th>
              <th v-for="c in STAT_COLS" :key="c" scope="col" class="whitespace-nowrap py-1 pr-3 text-right font-medium">{{ t.cols[c] }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(s, si) in stats" :key="si" class="border-t border-stroke-light text-content-primary" :class="isHidden(si) ? 'opacity-50' : ''" :data-stat-row="si">
              <th scope="row" class="py-1 pr-3 text-left font-normal">
                <span class="mr-1.5 inline-block size-2.5 rounded-sm align-middle" :style="{ background: colorOf(si) }" aria-hidden="true"></span>{{ props.series[si].name }}
              </th>
              <td v-for="c in STAT_COLS" :key="c" class="py-1 pr-3 text-right">{{ s ? statText(s, c, si) : '—' }}</td>
            </tr>
          </tbody>
        </table>
        <p v-if="outsideTotal" class="mt-1 text-xs text-content-tertiary" data-outside>{{ t.outside(num(outsideTotal)) }}</p>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { useKeepFocus } from './composables/useKeepFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import {
  binHeight,
  densityCurve,
  histogramBins,
  histogramStats,
  type BinMethod,
  type HistogramBucket,
  type HistogramNormalize,
  type HistogramSeries,
  type HistogramStats,
} from './utils/histogram'
import { axisRoom, tickX } from './utils/axisLabels'
import { numberText, ticksFormat, wholeTicks } from './utils/numberText'
import { useLocale } from '../shared/config'
import { vScrollRegion } from '../shared/scrollRegion'
import { SEGMENT_BUTTON as SEG } from '../shared/toggleClasses'
import { isShortcut } from '../shared/typing'
import { maxOf } from './utils/extent'

/**
 * HistogramChart —— 直方圖
 *
 * 看一組數值的分布：集中在哪、散多開、有沒有雙峰或長尾。多組資料共用同一組 bins，可以疊在一起或堆疊比較。
 * y 軸可切換筆數 / 百分比 / 密度；可加核密度曲線、平均線與參考線（例如規格上下限）。下方統計表列出精確數字。
 *
 * 互動：
 * - 滑過任一欄（整欄都是目標）：該欄底色加深、其他欄淡化，tooltip 一次列出各組的筆數與百分比
 * - 鍵盤：Tab 進入圖表後 ← → 逐組、Home / End、Enter 等同點擊、Esc 關閉；目前的組會念給螢幕閱讀器
 * - 多組資料時圖例是切換按鈕：點一下隱藏 / 顯示該組（v-model:hidden-series），至少留一組
 */
export type HistogramLayout = 'overlay' | 'stack'

export interface HistogramRefLine {
  value: number
  label?: string
  color?: string
}

/** 一格裡某組資料的筆數（tooltip 與事件用） */
export interface HistogramBinSeries {
  name: string
  color: string
  count: number
  /** 佔該組有效筆數的比例（0 ~ 1）；該組沒有資料時為 null */
  share: number | null
}

/** bin-click / bin-hover / tooltip slot 的內容 */
export interface HistogramBinEvent {
  index: number
  x0: number
  x1: number
  /** 只含顯示中的組 */
  series: HistogramBinSeries[]
}

export interface HistogramChartProps {
  series: HistogramSeries[]
  /** 組寬規則 */
  binMethod?: BinMethod
  /** 直接指定組寬 */
  binWidth?: number
  /** 大約的組數 */
  binCount?: number
  /** 只看這個範圍 */
  range?: [number, number]
  /** y 軸（v-model:normalize） */
  normalize?: HistogramNormalize
  /** 多組資料的排法（v-model:layout） */
  layout?: HistogramLayout
  showDensity?: boolean
  showMean?: boolean
  /** 顯示統計表 */
  showStats?: boolean
  /** 顯示 y 軸與排法的切換按鈕 */
  controls?: boolean
  refLines?: HistogramRefLine[]
  /** 隱藏的組（依名稱；v-model:hidden-series） */
  hiddenSeries?: string[]
  /** 滑過或鍵盤選到時顯示 tooltip（關掉時仍可用 tooltip slot） */
  enableTooltip?: boolean
  xLabel?: string
  unit?: string
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.histogram)

const props = withDefaults(defineProps<HistogramChartProps>(), {
  binMethod: 'fd',
  binWidth: undefined,
  binCount: undefined,
  range: undefined,
  normalize: 'count',
  layout: 'overlay',
  showDensity: false,
  showMean: false,
  showStats: true,
  controls: true,
  refLines: () => [],
  hiddenSeries: () => [],
  enableTooltip: true,
  xLabel: '',
  unit: '',
  width: 760,
  height: 300,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'update:normalize', v: HistogramNormalize): void
  (e: 'update:layout', v: HistogramLayout): void
  (e: 'update:hiddenSeries', names: string[]): void
  (e: 'bin-click', bin: HistogramBinEvent): void
  (e: 'bin-hover', bin: HistogramBinEvent | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const MODES: HistogramNormalize[] = ['count', 'percent', 'density']
const LAYOUTS: HistogramLayout[] = ['overlay', 'stack']
const STAT_COLS = ['n', 'mean', 'sd', 'median', 'min', 'max'] as const
type StatCol = (typeof STAT_COLS)[number]

const containerRef = ref<HTMLElement | null>(null)
const plotRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, { clear: clearHover, marks: '[data-hit]' })
/** 圖的高度：在 ChptChartFrame 裡配合外框，其他地方就是 height */
const svgHeight = useFrameHeight(props, { min: () => 140 })

const normalize = ref<HistogramNormalize>(props.normalize)
const layout = ref<HistogramLayout>(props.layout)
watch(
  () => props.normalize,
  (v) => (normalize.value = v),
)
watch(
  () => props.layout,
  (v) => (layout.value = v),
)
function setNormalize(v: HistogramNormalize) {
  normalize.value = v
  emit('update:normalize', v)
}
function setLayout(v: HistogramLayout) {
  layout.value = v
  emit('update:layout', v)
}

// ---- 顯示 / 隱藏的組 ----
const hidden = ref<string[]>([...props.hiddenSeries])
watch(
  () => props.hiddenSeries,
  (v) => (hidden.value = [...v]),
)
const isHidden = (si: number) => hidden.value.includes(props.series[si]?.name)
// 🔧 外部改 hiddenSeries 時，開著的 tooltip 也要跟著去掉隱藏的組
watch(hidden, () => refreshTooltip())
const visibleCount = computed(() => props.series.filter((_, si) => !isHidden(si)).length)
function toggleSeries(si: number) {
  const name = props.series[si].name
  if (isHidden(si)) hidden.value = hidden.value.filter((n) => n !== name)
  // 🔧 至少留一組，不然圖會整個空掉
  else if (visibleCount.value > 1) hidden.value = [...hidden.value, name]
  else return
  emit('update:hiddenSeries', [...hidden.value])
}

const result = computed(() => histogramBins(props.series, { method: props.binMethod, width: props.binWidth, count: props.binCount, range: props.range }))
const stats = computed(() => histogramStats(props.series))
const hasData = computed(() => result.value.bins.length > 0)
const outsideTotal = computed(() => result.value.outside.reduce((a, b) => a + b, 0))
const stacked = computed(() => layout.value === 'stack' && visibleCount.value > 1)

const heightOf = (count: number, si: number) => binHeight(count, result.value.totals[si], result.value.width, normalize.value)

// ---- 文字 ----
const num = (v: number) => numberText(v, 4, xDomain.value[1] - xDomain.value[0])
const unitText = computed(() => props.unit)
const colorOf = (si: number) => props.series[si]?.color ?? chartPalette.categorical[si % chartPalette.categorical.length]
const unitSuffix = computed(() => (props.unit ? ` ${props.unit}` : ''))
const pctText = (share: number | null) => (share === null ? '—' : d3.format('.1%')(share))
const barTitle = (b: HistogramBucket, si: number) => {
  const c = b.counts[si]
  const total = result.value.totals[si]
  return t.value.barTitle(props.series[si].name, num(b.x0), num(b.x1), num(c), total ? d3.format('.1%')(c / total) : '—')
}
const statText = (s: HistogramStats, c: StatCol, si: number) => (c === 'n' ? num(result.value.totals[si]) : num(s[c]))
const ariaLabel = computed(() => {
  const parts = stats.value.map((s, si) => (s ? t.value.seriesSummary(props.series[si].name, num(s.n), num(s.mean), num(s.sd)) : props.series[si].name))
  return `${t.value.chartLabel(props.title || t.value.title, parts.join(t.value.listSep))}${t.value.keyHint}`
})

// ---- 版面 ----
const MY = { t: 24, b: 30 }
/** 左邊照最長的刻度留 */
const M = computed(() => ({ ...MY, r: 16, l: axisRoom([...yTicks.value.map(yTickText.value), t.value.yAxis[normalize.value]], 10, { min: 48, max: svgWidth.value * 0.35 }) }))
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
const plotH = computed(() => svgHeight.value - MY.t - MY.b)
const xDomain = computed<[number, number]>(() => {
  const bins = result.value.bins
  return bins.length ? [bins[0].x0, bins[bins.length - 1].x1] : [0, 1]
})
const xScale = computed(() => d3.scaleLinear().domain(xDomain.value).range([M.value.l, svgWidth.value - M.value.r]))
const sx = (v: number) => xScale.value(v)
const inX = (v: number) => v >= xDomain.value[0] && v <= xDomain.value[1]
const xTicks = computed(() => xScale.value.ticks(Math.max(3, Math.floor((svgWidth.value - M.value.l) / 70))))
const xTickText = computed(() => ticksFormat(xTicks.value))

/** 套用 range 後的資料（密度曲線與 y 軸上限都用它） */
const inRangeValues = (s: HistogramSeries) => (props.range ? s.values.filter((v) => v >= props.range![0] && v <= props.range![1]) : s.values)
const densities = computed(() =>
  props.showDensity
    ? props.series.map((s, si) => {
        if (isHidden(si)) return ''

        const pts = densityCurve(inRangeValues(s), result.value.width, normalize.value)
        return pts.length ? (d3.line<{ x: number; y: number }>().x((p) => sx(p.x)).y((p) => sy(p.y))(pts) ?? '') : ''
      })
    : [],
)
const yMax = computed(() => {
  let m = 0
  for (const b of result.value.bins) {
    const hs = b.counts.map((c, si) => (isHidden(si) ? 0 : heightOf(c, si)))
    m = Math.max(m, stacked.value ? hs.reduce((a, h) => a + h, 0) : maxOf(hs))
  }
  if (props.showDensity) {
    for (const [si, s] of props.series.entries()) {
      if (isHidden(si)) continue
      for (const p of densityCurve(inRangeValues(s), result.value.width, normalize.value)) m = Math.max(m, p.y)
    }
  }
  return m || 1
})
const yScale = computed(() =>
  d3
    .scaleLinear()
    .domain([0, yMax.value * 1.05])
    .nice()
    .range([MY.t + plotH.value, MY.t]),
)
const sy = (v: number) => yScale.value(v)
/** 縱軸是件數時只標整數：最高的一格只有一兩件時，d3 會切到 0.5 */
const yTicks = computed(() => (normalize.value === 'count' ? wholeTicks(yScale.value.ticks(5)) : yScale.value.ticks(5)))
const yTickText = computed(() => {
  const text = ticksFormat(yTicks.value, null, normalize.value === 'count')
  return (v: number) => (normalize.value === 'percent' ? `${text(v)}%` : text(v))
})

/** 一格裡每組資料的長方形：疊加時各自從 0 開始；堆疊時往上累加 */
function segments(b: HistogramBucket) {
  const x = sx(b.x0)
  const w = sx(b.x1) - sx(b.x0)
  let base = 0
  return b.counts.flatMap((c, si) => {
    if (!c || isHidden(si)) return []
    const h = heightOf(c, si)
    const y0 = stacked.value ? base : 0
    base += h
    return [{ si, x: x + 0.5, w: w - 1, y: sy(y0 + h), h: sy(y0) - sy(y0 + h) }]
  })
}

/** 一格的堆疊（或最高）頂端，鍵盤時 tooltip 對準這裡 */
function binTop(b: HistogramBucket): number {
  const hs = b.counts.map((c, si) => (isHidden(si) ? 0 : heightOf(c, si)))
  return sy(stacked.value ? hs.reduce((a, h) => a + h, 0) : maxOf(hs, 0))
}

// ---- 互動：滑過、鍵盤、點擊 ----
const hoverIndex = ref(-1)
const tooltipData = ref<HistogramBinEvent | null>(null)
const tooltipVisible = ref(false)
const tipPos = ref({ x: 0, y: 0 })
const liveText = ref('')

const hoverBox = computed(() => {
  const b = result.value.bins[hoverIndex.value]
  return b ? { x: sx(b.x0), w: Math.max(0, sx(b.x1) - sx(b.x0)) } : null
})
const vTip = useTooltipFit()
useKeepFocus()
const tooltipStyle = computed(() => tooltipPlacement(tipPos.value.x, tipPos.value.y, svgWidth.value, svgHeight.value))

function binEvent(i: number): HistogramBinEvent | null {
  const b = result.value.bins[i]
  if (!b) return null
  const series = props.series.flatMap((s, si) => {
    if (isHidden(si)) return []
    const total = result.value.totals[si]
    return [{ name: s.name, color: colorOf(si), count: b.counts[si], share: total ? b.counts[si] / total : null }]
  })
  return { index: i, x0: b.x0, x1: b.x1, series }
}

function show(i: number, x: number, y: number): void {
  const ev = binEvent(i)
  if (!ev) return
  const changed = i !== hoverIndex.value
  hoverIndex.value = i
  tipPos.value = { x, y }
  tooltipData.value = ev
  tooltipVisible.value = true
  if (changed) {
    emit('bin-hover', ev)
    const b = result.value.bins[i]
    liveText.value = props.series
      .flatMap((_, si) => (isHidden(si) ? [] : [barTitle(b, si)]))
      .join(t.value.listSep)
  }
}

/** 隱藏 / 顯示某組或資料改變時，開著的 tooltip 跟著更新 */
function refreshTooltip(): void {
  if (hoverIndex.value < 0) return
  const ev = binEvent(hoverIndex.value)
  if (ev) tooltipData.value = ev
  else clearHover()
}
watch(result, () => refreshTooltip())

function onBinPointer(i: number, event: MouseEvent): void {
  const rect = plotRef.value?.getBoundingClientRect()
  show(i, event.clientX - (rect?.left ?? 0), event.clientY - (rect?.top ?? 0))
}

function onBinClick(i: number): void {
  const ev = binEvent(i)
  if (ev) emit('bin-click', ev)
}

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const n = result.value.bins.length
  if (!n) return
  let i = hoverIndex.value
  if (event.key === 'ArrowRight') i = i < 0 ? 0 : Math.min(n - 1, i + 1)
  else if (event.key === 'ArrowLeft') i = i < 0 ? n - 1 : Math.max(0, i - 1)
  else if (event.key === 'Home') i = 0
  else if (event.key === 'End') i = n - 1
  else if ((event.key === 'Enter' || event.key === ' ') && i >= 0) {
    event.preventDefault()
    onBinClick(i)
    return
  } else if (event.key === 'Escape') {
    if (hoverIndex.value < 0) return
    event.preventDefault()
    clearHover()
    return
  } else return
  event.preventDefault()
  const b = result.value.bins[i]
  show(i, (sx(b.x0) + sx(b.x1)) / 2, binTop(b))
}

function clearHover(): void {
  if (hoverIndex.value < 0) return
  hoverIndex.value = -1
  tooltipVisible.value = false
  tooltipData.value = null
  emit('bin-hover', null)
}

defineExpose({
  /** 分組結果 */
  bins: () => result.value,
  /** 每組資料的統計 */
  stats: () => stats.value,
  /** 隱藏的組名 */
  hiddenSeries: () => [...hidden.value],
})
</script>

<style scoped>
.hc-svg {
  outline: none;
}

.hc-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}
</style>
