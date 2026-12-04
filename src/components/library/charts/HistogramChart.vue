<template>
  <div ref="containerRef" class="histogram-chart flex flex-col gap-2" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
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
      <svg :width="svgWidth" :height="props.height" class="block" role="img" :aria-label="ariaLabel" data-plot>
        <g aria-hidden="true">
          <line v-for="tk in yTicks" :key="`gy${tk}`" :x1="M.l" :x2="svgWidth - M.r" :y1="sy(tk)" :y2="sy(tk)" :style="{ stroke: chartTheme.grid }" />
          <text v-for="tk in yTicks" :key="`y${tk}`" :x="M.l - 6" :y="sy(tk)" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ yFmt(tk) }}</text>
          <text :x="M.l - 6" :y="M.t - 8" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ t.yAxis[normalize] }}</text>
          <template v-for="tk in xTicks" :key="`x${tk}`">
            <line :x1="sx(tk)" :x2="sx(tk)" :y1="M.t + plotH" :y2="M.t + plotH + 4" :style="{ stroke: chartTheme.axis }" />
            <text :x="sx(tk)" :y="M.t + plotH + 16" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ num(tk) }}</text>
          </template>
          <text v-if="props.xLabel || props.unit" :x="svgWidth - M.r" :y="props.height - 4" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">
            {{ props.xLabel ? (props.unit ? t.axisWithUnit(props.xLabel, props.unit) : props.xLabel) : props.unit }}
          </text>
        </g>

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
              :fill-opacity="layout === 'overlay' && props.series.length > 1 ? 0.45 : 0.85"
              :data-bin="bi"
              :data-series="seg.si"
            >
              <title>{{ barTitle(b, seg.si) }}</title>
            </rect>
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
              <template v-if="s && inX(s.mean)">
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
      </svg>

      <ul v-if="props.series.length > 1" class="flex flex-wrap gap-x-3 gap-y-1 text-xs text-content-secondary" data-legend>
        <li v-for="(s, si) in props.series" :key="s.name" class="inline-flex items-center gap-1">
          <span class="inline-block size-2.5 rounded-sm" :style="{ background: colorOf(si) }" aria-hidden="true"></span>{{ s.name }}
        </li>
      </ul>

      <!-- 統計表：精確數字，也給螢幕閱讀器 -->
      <div v-if="props.showStats" class="relative overflow-x-auto">
        <table class="w-full text-xs tabular-nums" data-stats>
          <thead>
            <tr class="text-left text-content-secondary">
              <th scope="col" class="py-1 pr-3 font-medium">{{ t.colSeries }}</th>
              <th v-for="c in STAT_COLS" :key="c" scope="col" class="whitespace-nowrap py-1 pr-3 text-right font-medium">{{ t.cols[c] }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(s, si) in stats" :key="si" class="border-t border-stroke-light text-content-primary" :data-stat-row="si">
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
import { useAutoResize } from './composables/useAutoResize'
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
import { useLocale } from '../shared/config'
import { SEGMENT_BUTTON as SEG } from '../shared/toggleClasses'

/**
 * HistogramChart —— 直方圖
 *
 * 看一組數值的分布：集中在哪、散多開、有沒有雙峰或長尾。多組資料共用同一組 bins，可以疊在一起或堆疊比較。
 * y 軸可切換筆數 / 百分比 / 密度；可加核密度曲線、平均線與參考線（例如規格上下限）。下方統計表列出精確數字。
 */
export type HistogramLayout = 'overlay' | 'stack'

export interface HistogramRefLine {
  value: number
  label?: string
  color?: string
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
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const MODES: HistogramNormalize[] = ['count', 'percent', 'density']
const LAYOUTS: HistogramLayout[] = ['overlay', 'stack']
const STAT_COLS = ['n', 'mean', 'sd', 'median', 'min', 'max'] as const
type StatCol = (typeof STAT_COLS)[number]

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))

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

const result = computed(() => histogramBins(props.series, { method: props.binMethod, width: props.binWidth, count: props.binCount, range: props.range }))
const stats = computed(() => histogramStats(props.series))
const hasData = computed(() => result.value.bins.length > 0)
const outsideTotal = computed(() => result.value.outside.reduce((a, b) => a + b, 0))
const stacked = computed(() => layout.value === 'stack' && props.series.length > 1)

const heightOf = (count: number, si: number) => binHeight(count, result.value.totals[si], result.value.width, normalize.value)

// ---- 文字 ----
const num = (v: number) => d3.format(',.4~g')(v)
const yFmt = (v: number) => (normalize.value === 'percent' ? `${d3.format('~g')(v)}%` : normalize.value === 'density' ? d3.format('.2~g')(v) : d3.format('~s')(v))
const unitText = computed(() => props.unit)
const colorOf = (si: number) => props.series[si]?.color ?? chartPalette.categorical[si % chartPalette.categorical.length]
const barTitle = (b: HistogramBucket, si: number) => {
  const c = b.counts[si]
  const total = result.value.totals[si]
  return t.value.barTitle(props.series[si].name, num(b.x0), num(b.x1), num(c), total ? d3.format('.1%')(c / total) : '—')
}
const statText = (s: HistogramStats, c: StatCol, si: number) => (c === 'n' ? num(result.value.totals[si]) : num(s[c]))
const ariaLabel = computed(() => {
  const parts = stats.value.map((s, si) => (s ? t.value.seriesSummary(props.series[si].name, num(s.n), num(s.mean), num(s.sd)) : props.series[si].name))
  return t.value.chartLabel(props.title || t.value.title, parts.join(t.value.listSep))
})

// ---- 版面 ----
const M = { l: 48, r: 16, t: 24, b: 30 }
const svgWidth = computed(() => Math.max(effectiveWidth.value, 300))
const plotH = computed(() => props.height - M.t - M.b)
const xDomain = computed<[number, number]>(() => {
  const bins = result.value.bins
  return bins.length ? [bins[0].x0, bins[bins.length - 1].x1] : [0, 1]
})
const xScale = computed(() => d3.scaleLinear().domain(xDomain.value).range([M.l, svgWidth.value - M.r]))
const sx = (v: number) => xScale.value(v)
const inX = (v: number) => v >= xDomain.value[0] && v <= xDomain.value[1]
const xTicks = computed(() => xScale.value.ticks(Math.max(3, Math.floor((svgWidth.value - M.l) / 70))))

/** 套用 range 後的資料（密度曲線與 y 軸上限都用它） */
const inRangeValues = (s: HistogramSeries) => (props.range ? s.values.filter((v) => v >= props.range![0] && v <= props.range![1]) : s.values)
const densities = computed(() =>
  props.showDensity
    ? props.series.map((s) => {
        const pts = densityCurve(inRangeValues(s), result.value.width, normalize.value)
        return pts.length ? (d3.line<{ x: number; y: number }>().x((p) => sx(p.x)).y((p) => sy(p.y))(pts) ?? '') : ''
      })
    : [],
)
const yMax = computed(() => {
  let m = 0
  for (const b of result.value.bins) {
    const hs = b.counts.map((c, si) => heightOf(c, si))
    m = Math.max(m, stacked.value ? hs.reduce((a, h) => a + h, 0) : Math.max(...hs))
  }
  if (props.showDensity) {
    for (const s of props.series) {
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
    .range([M.t + plotH.value, M.t]),
)
const sy = (v: number) => yScale.value(v)
const yTicks = computed(() => yScale.value.ticks(5))

/** 一格裡每組資料的長方形：疊加時各自從 0 開始；堆疊時往上累加 */
function segments(b: HistogramBucket) {
  const x = sx(b.x0)
  const w = sx(b.x1) - sx(b.x0)
  let base = 0
  return b.counts.flatMap((c, si) => {
    if (!c) return []
    const h = heightOf(c, si)
    const y0 = stacked.value ? base : 0
    base += h
    return [{ si, x: x + 0.5, w: w - 1, y: sy(y0 + h), h: sy(y0) - sy(y0 + h) }]
  })
}

defineExpose({
  /** 分組結果 */
  bins: () => result.value,
  /** 每組資料的統計 */
  stats: () => stats.value,
})
</script>
