<template>
  <div class="time-series-chart flex flex-col gap-2" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div v-if="props.title || zoomed" class="flex flex-wrap items-center gap-2">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <button
        v-if="zoomed"
        type="button"
        class="ml-auto rounded border border-stroke-default px-2 py-0.5 text-xs text-content-primary hover:bg-surface-tertiary focus-visible:outline focus-visible:outline-2 focus-visible:outline-stroke-focus"
        data-zoom-reset
        @click="resetZoom()"
      >{{ t.resetZoom }}</button>
    </div>

    <div ref="containerRef" class="relative" :style="{ height: `${props.height}px` }">
      <p v-if="!hasData" class="flex h-full items-center justify-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <template v-else>
        <svg
          :width="svgW"
          :height="props.height"
          class="ts-svg block"
          role="img"
          tabindex="0"
          :aria-label="ariaLabel"
          data-plot
          @keydown="onKeydown"
          @blur="clearHover"
        >
          <defs>
            <clipPath :id="clipId"><rect x="0" y="-4" :width="plotW" :height="plotH + 8" /></clipPath>
          </defs>
          <g :transform="`translate(${M.l},${M.t})`">
            <!-- 格線與刻度 -->
            <g aria-hidden="true">
              <line v-for="tk in yTicks" :key="`gy${tk}`" x1="0" :x2="plotW" :y1="sy(tk)" :y2="sy(tk)" :style="{ stroke: chartTheme.grid }" />
              <text v-for="tk in yTicks" :key="`ty${tk}`" x="-8" :y="sy(tk)" dy="0.32em" text-anchor="end" class="text-[11px] tabular-nums" :style="{ fill: chartTheme.textMuted }">{{ yTickText(tk) }}</text>
              <line x1="0" :x2="plotW" :y1="plotH" :y2="plotH" :style="{ stroke: chartTheme.axis }" />
              <text v-for="tk in xTicks" :key="`tx${tk}`" :x="sx(tk)" :y="plotH + 16" text-anchor="middle" class="text-[11px] tabular-nums" :style="{ fill: chartTheme.textMuted }">{{ xTickText(tk) }}</text>
              <text v-if="yAxisTitle" :transform="`translate(${-M.l + 12},${plotH / 2}) rotate(-90)`" text-anchor="middle" class="text-xs" :style="{ fill: chartTheme.text }">{{ yAxisTitle }}</text>
            </g>

            <g :clip-path="`url(#${clipId})`">
              <!-- 事件標記（x） -->
              <g v-for="(m, mi) in xMarkersShown" :key="`m${mi}`" aria-hidden="true" data-x-marker>
                <line :x1="sx(m.x)" :x2="sx(m.x)" :y1="0" :y2="plotH" stroke-dasharray="2 3" :style="{ stroke: m.color ?? chartTheme.textMuted }" />
                <text :x="sx(m.x) + 4" y="10" class="text-[10px]" :style="{ fill: m.color ?? chartTheme.textMuted }">{{ m.label }}</text>
              </g>
              <!-- 面積 -->
              <g v-if="props.mode !== 'line'" aria-hidden="true">
                <path
                  v-for="(b, si) in bands"
                  v-show="!isHidden(si)"
                  :key="`a${b.name}`"
                  :d="areaPath(b)"
                  :style="{ fill: colorOf(si) }"
                  :fill-opacity="seriesDim(si) ? 0.06 : props.mode === 'area' ? 0.14 : 0.55"
                  :data-area="b.name"
                />
              </g>
              <!-- 線 -->
              <g aria-hidden="true">
                <path
                  v-for="(b, si) in bands"
                  v-show="!isHidden(si)"
                  :key="`l${b.name}`"
                  :d="linePath(b)"
                  fill="none"
                  :style="{ stroke: colorOf(si) }"
                  :stroke-width="activeSeries === si ? 3 : 2"
                  :stroke-opacity="seriesDim(si) ? 0.2 : 1"
                  stroke-linejoin="round"
                  stroke-linecap="round"
                  :data-line="b.name"
                />
              </g>
              <!-- 資料點（點少時） -->
              <g v-if="pointsShown" aria-hidden="true">
                <template v-for="(b, si) in bands" :key="`p${b.name}`">
                  <template v-if="!isHidden(si)">
                    <circle
                      v-for="k in visibleIdx"
                      v-show="b.y1[k] !== null"
                      :key="k"
                      :cx="sx(xs[k])"
                      :cy="sy(b.y1[k] ?? 0)"
                      r="2.5"
                      :style="{ fill: colorOf(si), stroke: chartTheme.surface }"
                      stroke-width="1"
                      :opacity="seriesDim(si) ? 0.2 : 1"
                    />
                  </template>
                </template>
              </g>
            </g>

            <!-- 參考線（y） -->
            <g v-for="(r, ri) in props.referenceLines" :key="`r${ri}`" aria-hidden="true" data-reference>
              <line x1="0" :x2="plotW" :y1="sy(r.value)" :y2="sy(r.value)" stroke-dasharray="5 4" stroke-width="1.5" :style="{ stroke: r.color ?? chartTheme.danger }" />
              <text :x="plotW - 4" :y="sy(r.value) - 4" text-anchor="end" class="text-[10px]" :style="{ fill: r.color ?? chartTheme.danger }">{{ r.label || fmtY(r.value) }}</text>
            </g>

            <!-- 十字線 -->
            <g v-if="hoverK >= 0" aria-hidden="true" pointer-events="none" data-crosshair>
              <line :x1="sx(xs[hoverK])" :x2="sx(xs[hoverK])" y1="0" :y2="plotH" :style="{ stroke: chartTheme.textMuted }" />
              <template v-for="(b, si) in bands" :key="`h${b.name}`">
                <circle
                  v-if="!isHidden(si) && b.y1[hoverK] !== null"
                  :cx="sx(xs[hoverK])"
                  :cy="sy(b.y1[hoverK] ?? 0)"
                  :r="activeSeries === si ? 5.5 : 4"
                  :style="{ fill: colorOf(si), stroke: chartTheme.surface }"
                  stroke-width="1.5"
                  :data-hover-dot="b.name"
                />
              </template>
            </g>

            <!-- 框選縮放 -->
            <rect
              v-if="brush"
              :x="Math.min(brush.a, brush.b)"
              y="0"
              :width="Math.abs(brush.b - brush.a)"
              :height="plotH"
              :style="{ fill: chartTheme.accent, fillOpacity: 0.12, stroke: chartTheme.accent }"
              stroke-dasharray="4 3"
              aria-hidden="true"
              data-brush
            />
            <!-- 滑鼠層 -->
            <rect
              x="0"
              y="0"
              :width="plotW"
              :height="plotH"
              fill="transparent"
              :style="{ cursor: props.zoomable ? 'crosshair' : 'default', touchAction: props.zoomable ? 'pan-y' : 'auto' }"
              aria-hidden="true"
              data-overlay
              @pointerdown="onDown"
              @pointermove="onMove"
              @pointerup="onUp"
              @pointercancel="brush = null"
              @pointerleave="onLeave"
            />
          </g>
        </svg>

        <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="!!tooltipData">
          <div
            v-if="tooltipData && props.enableTooltip"
            class="pointer-events-none absolute z-10 min-w-36 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
            role="tooltip"
            :style="tooltipStyle"
            data-tooltip
            data-export-ignore
          >
            <div class="font-medium text-content-primary">{{ xText(tooltipData.x) }}</div>
            <div
              v-for="v in tooltipRows"
              :key="v.series"
              class="flex items-center gap-1.5 tabular-nums"
              :class="activeSeries >= 0 && v.index !== activeSeries ? 'opacity-50' : ''"
              data-tooltip-row
            >
              <span class="inline-block size-2 rounded-full" :style="{ background: v.color }" aria-hidden="true"></span>
              <span class="text-content-secondary">{{ v.series }}</span>
              <span class="ml-auto pl-3 text-content-primary">{{ v.value === null ? '—' : fmtY(v.value) }}</span>
              <span v-if="props.mode === 'percent' && v.value !== null" class="text-content-tertiary">{{ pct(v.share) }}</span>
            </div>
            <div v-if="stacked" class="mt-0.5 flex border-t border-stroke-light pt-0.5 tabular-nums" data-tooltip-total>
              <span class="text-content-secondary">{{ t.total }}</span>
              <span class="ml-auto pl-3 font-medium text-content-primary">{{ fmtY(tooltipData.total) }}</span>
            </div>
          </div>
        </slot>
      </template>
    </div>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>

    <!-- 圖例：點了顯示 / 隱藏，滑過突顯 -->
    <div v-if="hasData && props.series.length > 1" class="flex flex-wrap justify-center gap-1 text-xs text-content-secondary" role="group" :aria-label="i18n.chart.legendToggle" data-legend>
      <button
        v-for="(s, si) in props.series"
        :key="s.name"
        type="button"
        class="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-surface-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-stroke-focus"
        :class="isHidden(si) ? 'line-through opacity-60' : ''"
        :aria-pressed="!isHidden(si)"
        :title="isHidden(si) ? i18n.chart.show(s.name) : i18n.chart.hide(s.name)"
        :data-legend-item="si"
        @click="toggleSeries(si)"
        @mouseenter="legendFocus = si"
        @mouseleave="legendFocus = -1"
        @focus="legendFocus = si"
        @blur="legendFocus = -1"
      >
        <span class="inline-block h-0.5 w-3 rounded" :style="{ background: colorOf(si) }" aria-hidden="true"></span>{{ s.name }}
      </button>
    </div>

    <div class="sr-only">
      <table>
        <caption>{{ props.title || t.title }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.x }}</th>
            <th v-for="(s, si) in props.series" v-show="!isHidden(si)" :key="s.name" scope="col">{{ s.name }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="k in tableIdx" :key="xs[k]">
            <th scope="row">{{ xText(xs[k]) }}</th>
            <td v-for="(b, si) in bands" v-show="!isHidden(si)" :key="b.name">{{ b.raw[k] === null ? '—' : fmtY(b.raw[k] ?? 0) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { tooltipPlacement } from './utils/tooltipPlacement'
import {
  isTimeX,
  nearestIndex,
  normalizeSeries,
  stackBands,
  toXNumber,
  xTotals,
  xUnion,
  yExtent,
  zoomSlice,
  type TimeSeriesBand,
  type TimeSeriesInput,
  type TimeSeriesMode,
  type TimeSeriesX,
} from './utils/timeSeries'
import { useLocale } from '../shared/config'

/**
 * TimeSeriesChart —— 時間序列圖（折線 / 面積 / 堆疊）
 *
 * 多條線隨時間變化：各線產量、各站稼動率、溫溼度。x 可以是時間（Date 或 ISO 字串）或數字。
 *
 * - mode：line 折線、area 半透明面積、stack 堆疊（看總量與組成）、percent 百分比堆疊（只看組成）
 * - 滑過任何位置：垂直十字線對齊最近的時間點，tooltip 列出所有線的值（依值排序）與堆疊合計
 * - 拖曳框選一段時間放大（zoomable），「重設縮放」還原；zoom-change 事件
 * - 圖例：點了顯示 / 隱藏（v-model:hidden-series，至少留一條），滑過或聚焦只亮那一條
 * - 參考線（目標、上限）與事件標記（換線、保養）
 * - 鍵盤：Tab 進圖後 ← → 逐點、Home / End、↑ ↓ 切換突顯的線、Enter 選取、Esc 取消；目前的值會念出
 * - 附隱藏的資料表給螢幕閱讀器
 */

export interface TimeSeriesReference {
  value: number
  label?: string
  color?: string
}

export interface TimeSeriesMarker {
  x: TimeSeriesX
  label?: string
  color?: string
}

/** 滑過或鍵盤所在的時間點 */
export interface TimeSeriesHover {
  x: number
  index: number
  /** 顯示中各線在這個點的原值 */
  values: { series: string; color: string; value: number | null }[]
  /** 顯示中各線正值的合計 */
  total: number
}

export interface TimeSeriesPointEvent {
  series: string
  x: number
  y: number | null
  index: number
}

export interface TimeSeriesChartProps {
  series: TimeSeriesInput[]
  mode?: TimeSeriesMode
  /** 線的形狀：linear 直線、monotone 平滑（不會超過資料）、step 階梯 */
  curve?: 'linear' | 'monotone' | 'step'
  /** 資料點：auto 每條線 40 點以內才畫 */
  showPoints?: 'auto' | 'always' | 'never'
  /** 隱藏的線（v-model:hidden-series） */
  hiddenSeries?: string[]
  /** 拖曳框選放大 */
  zoomable?: boolean
  referenceLines?: TimeSeriesReference[]
  xMarkers?: TimeSeriesMarker[]
  /** y 範圍；不給時依資料（percent 模式固定 0～100%） */
  yDomain?: [number, number] | null
  yLabel?: string
  unit?: string
  valueFormat?: ((value: number) => string) | null
  /** x 的格式；不給時時間用 d3 的多尺度格式、數字用千分位 */
  xFormat?: ((x: number) => string) | null
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  enableTooltip?: boolean
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.timeSeries)

const props = withDefaults(defineProps<TimeSeriesChartProps>(), {
  mode: 'line',
  curve: 'linear',
  showPoints: 'auto',
  hiddenSeries: () => [],
  zoomable: true,
  referenceLines: () => [],
  xMarkers: () => [],
  yDomain: null,
  yLabel: '',
  unit: '',
  valueFormat: null,
  xFormat: null,
  width: 640,
  height: 320,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'point-click', point: TimeSeriesPointEvent): void
  (e: 'hover-change', hover: TimeSeriesHover | null): void
  (e: 'update:hiddenSeries', names: string[]): void
  (e: 'zoom-change', domain: [number, number] | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
const clipId = `ts-clip-${useId()}`

// === 資料 ===
const timeX = computed(() => isTimeX(props.series))
const norm = computed(() => normalizeSeries(props.series))
const xs = computed(() => xUnion(norm.value))
const hidden = ref<string[]>([...props.hiddenSeries])
watch(
  () => props.hiddenSeries,
  (v) => (hidden.value = [...v]),
)
const hiddenSet = computed(() => new Set(hidden.value))
const isHidden = (si: number) => hiddenSet.value.has(props.series[si]?.name)
const visibleCount = computed(() => props.series.filter((_, si) => !isHidden(si)).length)
function toggleSeries(si: number): void {
  const name = props.series[si].name
  if (isHidden(si)) hidden.value = hidden.value.filter((n) => n !== name)
  // 🔧 至少留一條
  else if (visibleCount.value > 1) hidden.value = [...hidden.value, name]
  else return
  emit('update:hiddenSeries', [...hidden.value])
}
const bands = computed(() => stackBands(norm.value, xs.value, props.mode, hiddenSet.value))
const totals = computed(() => xTotals(bands.value, xs.value))
const stacked = computed(() => props.mode === 'stack' || props.mode === 'percent')
const hasData = computed(() => xs.value.length > 0 && norm.value.some((s) => s.points.some((p) => p.y !== null)))

// === 縮放 ===
const zoomDomain = ref<[number, number] | null>(null)
const zoomed = computed(() => zoomDomain.value !== null)
const slice = computed(() => zoomSlice(xs.value, zoomDomain.value) ?? [0, Math.max(0, xs.value.length - 1)])
const visibleIdx = computed(() => {
  const [a, b] = slice.value
  return Array.from({ length: Math.max(0, b - a + 1) }, (_, k) => a + k)
})
function resetZoom(): void {
  if (!zoomDomain.value) return
  zoomDomain.value = null
  emit('zoom-change', null)
}
// 🔧 資料換了，舊的縮放範圍可能沒有資料
watch(xs, () => {
  if (zoomDomain.value && !zoomSlice(xs.value, zoomDomain.value)) zoomDomain.value = null
})

// === 版面 ===
const svgW = computed(() => Math.max(200, effectiveWidth.value))
const yAxisTitle = computed(() => t.value.axisTitle(props.yLabel, props.unit))
const M = computed(() => ({ t: 12, r: 16, b: 26, l: (yAxisTitle.value ? 24 : 0) + 44 }))
const plotW = computed(() => Math.max(40, svgW.value - M.value.l - M.value.r))
const plotH = computed(() => Math.max(40, props.height - M.value.t - M.value.b))
const xDomain = computed<[number, number]>(() => {
  if (zoomDomain.value) return zoomDomain.value[0] <= zoomDomain.value[1] ? zoomDomain.value : [zoomDomain.value[1], zoomDomain.value[0]]
  const a = xs.value[0] ?? 0
  const b = xs.value[xs.value.length - 1] ?? 1
  return a === b ? [a - 1, b + 1] : [a, b]
})
// 時間用 UTC 刻度（刻度落在整點、整天），數字用線性；兩者的 domain 都吃毫秒數字
const sxScale = computed(() => ((timeX.value ? d3.scaleUtc() : d3.scaleLinear()) as unknown as d3.ScaleLinear<number, number>).domain(xDomain.value).range([0, plotW.value]))
const sx = (x: number) => sxScale.value(x)
const refValues = computed(() => props.referenceLines.map((r) => r.value))
const syScale = computed(() => {
  const s = d3
    .scaleLinear()
    .domain(props.yDomain ?? yExtent(bands.value, props.mode, props.mode === 'percent' ? [] : refValues.value))
    .range([plotH.value, 0])
  return props.yDomain || props.mode === 'percent' ? s : s.nice()
})
const sy = (y: number) => syScale.value(y)
const xTicks = computed(() => (sxScale.value as d3.ScaleLinear<number, number>).ticks(Math.max(2, Math.floor(plotW.value / 90))).map(Number))
const yTicks = computed(() => syScale.value.ticks(Math.max(2, Math.floor(plotH.value / 45))))
const xMarkersShown = computed(() => props.xMarkers.map((m) => ({ ...m, x: toXNumber(m.x) })).filter((m) => Number.isFinite(m.x) && m.x >= xDomain.value[0] && m.x <= xDomain.value[1]))

const curveFn = computed(() => (props.curve === 'monotone' ? d3.curveMonotoneX : props.curve === 'step' ? d3.curveStepAfter : d3.curveLinear))
function linePath(b: TimeSeriesBand): string {
  const idx = visibleIdx.value
  return (
    d3
      .line<number>()
      .defined((k) => b.y1[k] !== null)
      .x((k) => sx(xs.value[k]))
      .y((k) => sy(b.y1[k] ?? 0))
      .curve(curveFn.value)(idx) ?? ''
  )
}
function areaPath(b: TimeSeriesBand): string {
  const idx = visibleIdx.value
  return (
    d3
      .area<number>()
      .defined((k) => b.y1[k] !== null)
      .x((k) => sx(xs.value[k]))
      .y0((k) => sy(b.y0[k] ?? 0))
      .y1((k) => sy(b.y1[k] ?? 0))
      .curve(curveFn.value)(idx) ?? ''
  )
}
const pointsShown = computed(() => props.showPoints === 'always' || (props.showPoints === 'auto' && visibleIdx.value.length <= 40))
const colorOf = (si: number) => props.series[si]?.color ?? chartPalette.categorical[si % chartPalette.categorical.length]

// === 文字 ===
const defaultFormat = d3.format(',~f')
const fmtY = (v: number) => {
  const s = props.valueFormat ? props.valueFormat(v) : defaultFormat(Number(v.toPrecision(6)))
  return props.unit ? `${s} ${props.unit}` : s
}
const pct = (v: number) => d3.format('.1~%')(v)
const yTickText = (v: number) => (props.mode === 'percent' ? d3.format('.0%')(v) : props.valueFormat ? props.valueFormat(v) : syScale.value.tickFormat(yTicks.value.length)(v))
const timeFormat = d3.utcFormat('%Y-%m-%d %H:%M')
function xText(x: number): string {
  if (props.xFormat) return props.xFormat(x)
  if (!timeX.value) return defaultFormat(x)
  const d = new Date(x)
  // 整天的時間點不顯示時分
  return d.getUTCHours() === 0 && d.getUTCMinutes() === 0 ? d3.utcFormat('%Y-%m-%d')(d) : timeFormat(d)
}
const xTickText = (x: number) => (props.xFormat ? props.xFormat(x) : timeX.value ? (sxScale.value as unknown as d3.ScaleTime<number, number>).tickFormat()(new Date(x)) : sxScale.value.tickFormat(xTicks.value.length)(x))
const ariaLabel = computed(() => {
  const names = props.series.filter((_, si) => !isHidden(si)).map((s) => s.name)
  const a = xs.value[0]
  const b = xs.value[xs.value.length - 1]
  return `${t.value.summary(props.title || t.value.title, names.join(t.value.separator), a === undefined ? '' : xText(a), b === undefined ? '' : xText(b))}${t.value.keyHint}`
})
/** 資料表最多列 200 筆（縮放時列出範圍內的） */
const tableIdx = computed(() => visibleIdx.value.slice(0, 200))

// === 互動 ===
const hoverK = ref(-1)
const activeSeriesKb = ref(-1)
const legendFocus = ref(-1)
const tipPos = ref({ x: 0, y: 0 })
const liveText = ref('')
const activeSeries = computed(() => (legendFocus.value >= 0 ? legendFocus.value : activeSeriesKb.value))
const seriesDim = (si: number) => activeSeries.value >= 0 && activeSeries.value !== si

function hoverAt(k: number): TimeSeriesHover | null {
  const x = xs.value[k]
  if (x === undefined) return null
  return {
    x,
    index: k,
    values: bands.value.flatMap((b, si) => (isHidden(si) ? [] : [{ series: b.name, color: colorOf(si), value: b.raw[k] }])),
    total: totals.value[k],
  }
}
const tooltipData = computed(() => (hoverK.value >= 0 ? hoverAt(hoverK.value) : null))
/** tooltip 的列：堆疊時依堆疊順序由上到下，否則依值由大到小 */
const tooltipRows = computed(() => {
  const d = tooltipData.value
  if (!d) return []
  const rows = d.values.map((v) => ({ ...v, index: props.series.findIndex((s) => s.name === v.series), share: d.total ? Math.max(0, v.value ?? 0) / d.total : 0 }))
  return stacked.value ? rows.reverse() : rows.sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity))
})
const tooltipStyle = computed(() => tooltipPlacement(tipPos.value.x, tipPos.value.y, svgW.value, props.height, 200, 40 + tooltipRows.value.length * 18))

function setHover(k: number, pos?: { x: number; y: number }): void {
  const changed = k !== hoverK.value
  hoverK.value = k
  if (pos) tipPos.value = pos
  if (!changed) return
  const h = k >= 0 ? hoverAt(k) : null
  emit('hover-change', h)
  if (h) {
    const parts = (activeSeriesKb.value >= 0 ? h.values.filter((v) => v.series === props.series[activeSeriesKb.value]?.name) : h.values).map((v) =>
      t.value.valueText(v.series, v.value === null ? '—' : fmtY(v.value)),
    )
    liveText.value = `${xText(h.x)}${t.value.colon}${parts.join(t.value.separator)}`
  }
}
function clearHover(): void {
  activeSeriesKb.value = -1
  brush.value = null
  setHover(-1)
}

// --- 滑鼠：十字線、框選縮放、點擊 ---
const brush = ref<{ a: number; b: number } | null>(null)
let brushPointer: number | null = null
const localX = (e: PointerEvent) => {
  const r = (e.currentTarget as Element).getBoundingClientRect()
  return { x: e.clientX - r.left, y: e.clientY - r.top }
}
function kAtPixel(px: number): number {
  const x = sxScale.value.invert(px) as unknown as number | Date
  const k = nearestIndex(xs.value, x instanceof Date ? x.getTime() : x)
  // 只對應到縮放範圍內的點
  const [a, b] = slice.value
  return Math.min(b, Math.max(a, k))
}
function onDown(e: PointerEvent): void {
  if (!props.zoomable || (e.pointerType === 'mouse' && e.button !== 0)) return
  ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
  brushPointer = e.pointerId
  const p = localX(e)
  brush.value = { a: p.x, b: p.x }
}
function onMove(e: PointerEvent): void {
  const p = localX(e)
  if (brush.value && brushPointer === e.pointerId) {
    brush.value = { ...brush.value, b: Math.min(plotW.value, Math.max(0, p.x)) }
    if (Math.abs(brush.value.b - brush.value.a) > 4) {
      setHover(-1)
      return
    }
  }
  setHover(kAtPixel(p.x), { x: sx(xs.value[kAtPixel(p.x)]) + M.value.l, y: p.y + M.value.t })
}
function onUp(e: PointerEvent): void {
  const p = localX(e)
  const b = brush.value
  brush.value = null
  brushPointer = null
  if (b && Math.abs(b.b - b.a) > 6) {
    const toNum = (v: number | Date) => (v instanceof Date ? v.getTime() : v)
    const x0 = toNum(sxScale.value.invert(Math.min(b.a, b.b)) as unknown as number | Date)
    const x1 = toNum(sxScale.value.invert(Math.max(b.a, b.b)) as unknown as number | Date)
    // 🔧 框裡至少要有兩個點，不然放大後只剩一點
    const s = zoomSlice(xs.value, [x0, x1])
    const inside = xs.value.filter((x) => x >= x0 && x <= x1).length
    if (s && inside >= 2) {
      zoomDomain.value = [x0, x1]
      emit('zoom-change', [x0, x1])
    }
    return
  }
  // 沒拖動：點最靠近游標的那條線
  const k = kAtPixel(p.x)
  const si = nearestSeriesAt(k, p.y)
  if (si >= 0) emitPoint(si, k)
}
function onLeave(): void {
  if (!brush.value) setHover(-1)
}
/** 某個時間點上，y 離游標最近的線 */
function nearestSeriesAt(k: number, pyPx: number): number {
  let best = -1
  let bestD = Infinity
  bands.value.forEach((b, si) => {
    if (isHidden(si) || b.y1[k] === null) return
    const d = Math.abs(sy(b.y1[k] ?? 0) - pyPx)
    if (d < bestD) [best, bestD] = [si, d]
  })
  return best
}
function emitPoint(si: number, k: number): void {
  const b = bands.value[si]
  if (!b || xs.value[k] === undefined) return
  emit('point-click', { series: b.name, x: xs.value[k], y: b.raw[k], index: k })
}

// --- 鍵盤 ---
function showK(k: number): void {
  const si = activeSeriesKb.value
  const b = si >= 0 ? bands.value[si] : null
  const y = b && b.y1[k] !== null ? sy(b.y1[k] ?? 0) : plotH.value / 3
  setHover(k, { x: sx(xs.value[k]) + M.value.l, y: y + M.value.t })
}
function onKeydown(e: KeyboardEvent): void {
  const [a, b] = slice.value
  if (!xs.value.length) return
  let k = hoverK.value
  if (e.key === 'ArrowRight') k = k < 0 ? a : Math.min(b, k + 1)
  else if (e.key === 'ArrowLeft') k = k < 0 ? b : Math.max(a, k - 1)
  else if (e.key === 'Home') k = a
  else if (e.key === 'End') k = b
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    // -1（全部）→ 第一條 → … → 最後一條 → -1，跳過隱藏的線
    const order = [-1, ...props.series.map((_, si) => si).filter((si) => !isHidden(si))]
    const pos = Math.max(0, order.indexOf(activeSeriesKb.value))
    activeSeriesKb.value = order[(pos + (e.key === 'ArrowDown' ? 1 : order.length - 1)) % order.length]
    if (k < 0) k = a
    e.preventDefault()
    hoverK.value = -1
    showK(k)
    return
  } else if ((e.key === 'Enter' || e.key === ' ') && k >= 0) {
    e.preventDefault()
    const si = activeSeriesKb.value >= 0 ? activeSeriesKb.value : bands.value.findIndex((bd, i) => !isHidden(i) && bd.raw[k] !== null)
    if (si >= 0) emitPoint(si, k)
    return
  } else if (e.key === 'Escape') {
    if (zoomed.value && hoverK.value < 0) resetZoom()
    clearHover()
    return
  } else return
  e.preventDefault()
  showK(k)
}
// 🔧 資料、縮放改變時十字線的索引可能超出範圍
watch([xs, slice], () => {
  const [a, b] = slice.value
  if (hoverK.value >= 0 && (hoverK.value < a || hoverK.value > b || hoverK.value >= xs.value.length)) setHover(-1)
})
watch(hidden, () => {
  if (activeSeriesKb.value >= 0 && isHidden(activeSeriesKb.value)) activeSeriesKb.value = -1
})

defineExpose({
  /** 取消縮放 */
  resetZoom,
  /** 目前的縮放範圍（null = 全部） */
  zoomDomain: () => zoomDomain.value,
  /** 隱藏的線 */
  hiddenSeries: () => [...hidden.value],
  /** 對齊後的 x 與各線的上下緣 */
  bands: () => ({ xs: xs.value, bands: bands.value }),
})
</script>

<style scoped>
.ts-svg {
  outline: none;
}

.ts-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}
</style>
