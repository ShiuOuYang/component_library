<template>
  <div class="fan-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%', height: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary pointer-coarse:gap-y-2">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <!-- 圖例 -->
      <span v-for="(b, bi) in bandLayers" :key="b.id" class="inline-flex items-center gap-1" data-legend-band>
        <span class="inline-block h-2.5 w-3.5 rounded-sm" :style="{ background: chartPalette.primary, opacity: bandOpacity(bi) * 1.6 }" />{{ t.band(b.p[0], b.p[1]) }}
      </span>
      <span v-if="hasMedian" class="inline-flex items-center gap-1"><span class="inline-block h-0.5 w-3.5" :style="{ background: chartPalette.primary }" />{{ t.median }}</span>
      <span v-if="hasActual" class="inline-flex items-center gap-1"><span class="inline-block h-1.5 w-1.5 rounded-full" :style="{ background: chartTheme.text }" />{{ t.actual }}</span>
      <span v-if="outsideText" class="tabular-nums" data-outside-count>{{ outsideText }}</span>
      <span v-if="outside.length" class="-ml-2 inline-flex">
        <button type="button" class="fan-link touch-target pointer-coarse:min-w-control-xs" :aria-label="t.prevOutside" :title="t.prevOutside" data-export-ignore data-prev-outside @click="jumpOutside(-1)">‹</button>
        <button type="button" class="fan-link touch-target pointer-coarse:min-w-control-xs" :aria-label="t.nextOutside" :title="t.nextOutside" data-export-ignore data-next-outside @click="jumpOutside(1)">›</button>
      </span>
    </div>

    <!-- 帶子準不準：實際落在帶內的比例與理論值 -->
    <ul v-if="coverage.length" class="flex flex-wrap gap-1.5 text-xs" data-coverage>
      <li v-for="c in coverage" :key="c.id" class="inline-flex items-center gap-1.5 rounded-xl border border-stroke-light px-2 py-0.5 tabular-nums text-content-secondary" :data-coverage-band="c.id">
        <span>{{ c.text }}<span v-if="c.verdict" :style="{ color: chartTheme.danger }">{{ t.separator }}{{ c.verdict }}</span></span>
      </li>
    </ul>

    <div ref="containerRef" class="relative min-h-0 flex-1" :style="props.autoResize ? undefined : { height: `${props.height}px` }">
      <p v-if="!periods.length" class="flex h-full items-center justify-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <svg
        v-else
        :width="svgWidth"
        :height="svgHeight"
        class="fan-svg block touch-pan-y touch-pinch-zoom"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="clearHover"
        @mouseleave="clearHover"
      >
        <!-- 數值軸與格線 -->
        <g aria-hidden="true">
          <g v-for="tk in yTicks" :key="tk.v">
            <line :x1="M.l" :x2="M.l + plotW" :y1="tk.y" :y2="tk.y" :style="{ stroke: chartTheme.grid }" stroke-width="1" shape-rendering="crispEdges" />
            <text :x="M.l - 6" :y="tk.y" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }" data-y-tick>{{ tk.label }}</text>
          </g>
          <text v-if="props.unit" :x="M.l - 6" :y="M.t - 10" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ props.unit }}</text>
          <text
            v-for="xt in xTicks"
            :key="xt.i"
            :x="xt.x"
            :y="M.t + plotH + 15"
            text-anchor="middle"
            font-size="10"
            :style="{ fill: chartTheme.textMuted }"
            data-x-tick
          ><title v-if="xt.full">{{ xt.full }}</title>{{ xt.label }}</text>
        </g>

        <!-- 預測區打底 -->
        <g v-if="forecastX !== null" aria-hidden="true" data-forecast>
          <rect :x="forecastX" :y="M.t" :width="Math.max(0, M.l + plotW - forecastX)" :height="plotH" :style="{ fill: chartTheme.surfaceMuted }" />
          <line :x1="forecastX" :x2="forecastX" :y1="M.t" :y2="M.t + plotH" :style="{ stroke: chartTheme.axis }" stroke-dasharray="4 3" />
          <text :x="forecastX + 4" :y="M.t + 11" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ t.forecast }}</text>
        </g>

        <!-- 選取的期 -->
        <rect
          v-if="selIndex !== null"
          :x="xOf(selIndex) - step / 2"
          :y="M.t"
          :width="step"
          :height="plotH"
          :style="{ fill: chartTheme.accent }"
          fill-opacity="0.12"
          pointer-events="none"
          data-selected-band
        />

        <!-- 選取的一段 -->
        <rect
          v-if="spanView"
          :x="spanView.x"
          :y="M.t"
          :width="spanView.w"
          :height="plotH"
          :style="{ fill: chartTheme.accent, stroke: chartTheme.accent }"
          fill-opacity="0.08"
          stroke-width="1"
          pointer-events="none"
          aria-hidden="true"
          data-range-band
        />

        <!-- 分位數帶：由外到內，越內層越深。✅ 資料多時自成一層：滑過只動十字線，帶子不用跟著重畫 -->
        <g :class="{ 'will-change-transform': many }" pointer-events="none">
          <path
            v-for="(b, bi) in bandLayers"
            :key="b.id"
            :d="b.d"
            :style="{ fill: chartPalette.primary }"
            :fill-opacity="bandOpacity(bi)"
            :data-band="b.id"
          />
        </g>

        <!-- 參考線 -->
        <g v-if="refY !== null" aria-hidden="true" data-reference>
          <line :x1="M.l" :x2="M.l + plotW" :y1="refY" :y2="refY" :style="{ stroke: chartTheme.danger }" stroke-width="1.5" stroke-dasharray="4 3" />
          <text :x="M.l + plotW" :y="refY - 4" text-anchor="end" font-size="10" class="fan-halo" :style="{ fill: chartTheme.danger }">{{ refText }}</text>
        </g>

        <!-- 中位數 -->
        <path v-if="medianPath" :d="medianPath" fill="none" :style="{ stroke: chartPalette.primary }" stroke-width="2" pointer-events="none" data-median />

        <!-- 實際值：跑出最外層帶的點用紅色。點很多時，在帶子裡的合成一條路徑，跑出去的照樣一點一個 -->
        <g v-if="hasActual" pointer-events="none" :class="{ 'will-change-transform': many }" data-actual>
          <path :d="actualPath" fill="none" :style="{ stroke: chartTheme.text }" stroke-width="1.5" />
          <path v-if="insideDots" :d="insideDots" fill="none" :stroke-width="dotR * 2" stroke-linecap="round" :style="{ stroke: chartTheme.text }" data-dots />
          <circle
            v-for="a in shownDots"
            :key="a.key"
            :cx="a.x"
            :cy="a.y"
            :r="a.status === 'inside' ? 2.75 : 4"
            :style="{ fill: a.status === 'inside' ? chartTheme.text : chartPalette.critical, stroke: chartTheme.surface }"
            stroke-width="1.5"
            :data-actual-dot="a.key"
            :data-status="a.status"
          />
        </g>

        <!-- 十字線 -->
        <line v-if="cur !== null" :x1="xOf(cur)" :x2="xOf(cur)" :y1="M.t" :y2="M.t + plotH" :style="{ stroke: chartTheme.textMuted }" stroke-width="1" pointer-events="none" data-crosshair />

        <!-- 滑鼠範圍 -->
        <rect :x="M.l" :y="M.t" :width="plotW" :height="plotH" fill="transparent" class="cursor-pointer" data-hit @pointerdown="onPointerdown" @mousemove="onMove" @pointermove="onTouchMove" @click="onClick" />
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
          <div class="font-semibold text-content-primary">{{ labelText(tooltipData.key) }}<span v-if="isForecast(tooltipData.index)" class="ml-1 font-normal text-content-tertiary">{{ t.forecast }}</span></div>
          <div v-if="tooltipData.median !== null" class="tabular-nums text-content-primary">{{ t.median }} {{ withUnit(fmt(tooltipData.median)) }}</div>
          <div v-for="b in tooltipData.bands" :key="`${b.p[0]}-${b.p[1]}`" class="tabular-nums text-content-secondary">
            {{ t.band(b.p[0], b.p[1]) }} {{ fmt(b.lo) }} – {{ withUnit(fmt(b.hi)) }}
          </div>
          <div v-if="tooltipData.n !== null" class="tabular-nums text-content-tertiary">{{ t.n(tooltipData.n) }}</div>
          <div v-if="tooltipData.actual !== null" class="mt-0.5 border-t border-stroke-light pt-0.5 tabular-nums" :style="{ color: statusColor(statusOf(tooltipData)) }">
            {{ t.actual }} {{ withUnit(fmt(tooltipData.actual)) }}{{ t.separator }}{{ statusText(statusOf(tooltipData)) }}
          </div>
        </div>
      </slot>
    </div>
    <p v-if="props.rangeSelectable && periods.length > 1" class="text-xs text-content-secondary" data-range>
      <template v-if="spanText">
        <span class="tabular-nums text-content-primary" data-range-text>{{ spanText }}</span>
        <button type="button" class="fan-link touch-target" data-export-ignore data-clear-range @click="setRange(null)">{{ t.clearRange }}</button>
      </template>
      <span v-else data-export-ignore data-range-hint>{{ t.rangeHint }}</span>
    </p>
    <p v-if="selPeriod" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-selected-text>
      {{ t.selected(labelText(selPeriod.key)) }}
      <button
        type="button"
        class="rounded px-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        data-export-ignore data-clear-selection
        @click="setSelected(null)"
      >{{ t.clear }}</button>
    </p>

    <ChartHiddenTable>
      <table>
        <caption>{{ t.tableCaption(props.title || t.title) }}{{ tableNote }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.periodHeader }}</th>
            <th scope="col">{{ t.medianHeader }}</th>
            <th v-for="b in bandLayers" :key="b.id" scope="col">{{ t.band(b.p[0], b.p[1]) }}</th>
            <th v-if="hasActual" scope="col">{{ t.actualHeader }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in tableRows" :key="p.key">
            <th scope="row">{{ labelText(p.key) }}</th>
            <td>{{ p.median === null ? '—' : fmt(p.median) }}</td>
            <td v-for="b in bandLayers" :key="b.id">{{ bandText(p, b.id) }}</td>
            <td v-if="hasActual">{{ p.actual === null ? '—' : `${fmt(p.actual)} ${statusText(statusOf(p))}` }}</td>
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
import { useTableRows } from './composables/useTableRows'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useSpanDrag } from './composables/useSpanDrag'
import { useKeepFocus } from './composables/useKeepFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { pointTicks } from './utils/axisLabels'
import { estimateTextWidth } from './utils/chartText'
import { DEFAULT_FAN_BANDS, fanCoverage, fanDomain, fanOutside, fanPeriods, fanSpanSummary, nextFanOutside, widestFan, type FanPeriod } from './utils/fanChart'
import { numberText, ticksFormat } from './utils/numberText'
import { MANY_DOTS, dotPath, dotRadius, lineRows } from './utils/thin'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * FanChart —— 分位數帶狀圖
 *
 * 每期一組分布：中位數一條線，外面一層層的分位數帶（P25–P75、P5–P95）。
 * 看得出製程分布隨時間變寬、變窄或偏移；疊上實際值，跑出預期範圍的期一眼看到。也適合畫預測的不確定範圍。
 *
 * - 可給每期原始樣本（samplesField）由元件算分位數，或直接給算好的分位數欄位（bandFields、medianField）
 * - forecastStart 之後的期打底標成「預測」；可畫參考線（目標、規格）
 * - 標題列寫出實際值跑出最外層帶的期數；滑過任一處看該期的中位數、各層範圍、樣本數與實際值
 * - 有期別跑出範圍時，標題列的 ‹ › 或 n / p 逐一跳過去
 * - show-coverage：列出實際值落在每一層的比例與理論值，看範圍是不是太窄或太寬
 * - range-selectable：拖曳（或 Shift + ← →）選一段期間，與其他期比較中位數與分布寬度（v-model:range）
 * - 點一期選取（v-model:selected）；鍵盤：Tab 進入後 ← → 換期、Home / End、Enter 選取、Esc 關閉
 * - 附隱藏的完整資料表給螢幕閱讀器
 */

type ActualStatus = 'above' | 'below' | 'inside'

export interface FanChartProps {
  /** 每期一列，例如 { week: 'W01', samples: [...] } 或 { week: 'W01', p5: 9.8, p25: 9.9, p50: 10, p75: 10.1, p95: 10.2 } */
  data: Record<string, unknown>[]
  xField?: string
  /** 每期原始樣本的欄位（數字陣列） */
  samplesField?: string
  /** 分位數層（百分位）；樣本模式下由這裡算，欄位模式下是 bandFields 的對應標籤 */
  bands?: Array<[number, number]>
  /** 已算好的分位數欄位：每層 [下限欄位, 上限欄位]，順序同 bands */
  bandFields?: Array<[string, string]>
  medianField?: string
  /** 實際值欄位 */
  actualField?: string
  /** 從這一期起標成預測 */
  forecastStart?: string | null
  reference?: number | null
  referenceLabel?: string
  /** 數值軸範圍；不給時依資料 */
  domain?: [number, number] | null
  /** 選取的期（v-model:selected） */
  selected?: string | null
  /** 列出實際值落在每一層的比例與理論值（需要 actualField） */
  showCoverage?: boolean
  /** 可拖曳選一段期間與其他期比較 */
  rangeSelectable?: boolean
  /** 選取的一段 [起, 迄] 期別（v-model:range） */
  range?: [string, string] | null
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  unit?: string
  valueFormat?: ((value: number) => string) | null
  labelFormat?: ((label: string) => string) | null
  enableTooltip?: boolean
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.fanChart)

const props = withDefaults(defineProps<FanChartProps>(), {
  xField: 'period',
  samplesField: '',
  bands: () => DEFAULT_FAN_BANDS.map(([a, b]) => [a, b] as [number, number]),
  bandFields: () => [],
  medianField: '',
  actualField: '',
  forecastStart: null,
  reference: null,
  referenceLabel: '',
  domain: null,
  selected: null,
  showCoverage: false,
  rangeSelectable: false,
  range: null,
  width: 640,
  height: 320,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  unit: '',
  valueFormat: null,
  labelFormat: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'period-hover', period: FanPeriod | null): void
  (e: 'period-click', period: FanPeriod): void
  (e: 'update:selected', key: string | null): void
  (e: 'update:range', range: [string, string] | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()
/** 目前選取的；沒綁 v-model:selected 時自己記著 */
const picked = useOwnValue<string | null>(() => props.selected, (v) => emit('update:selected', v), 'selected')
useKeepFocus()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
const { onPointermove: onTouchMove } = useTouchHover(containerRef, {
  clear: clearHover,
  // 可以拖曳選範圍時，左右滑就是選範圍
  follow: (e) => {
    if (!props.rangeSelectable) onMove(e)
  },
  marks: '[data-hit]',
  data: () => props.data,
})

// === 資料 ===
const periods = computed(() =>
  fanPeriods(props.data, {
    xField: props.xField,
    samplesField: props.samplesField || undefined,
    bands: props.bands,
    bandFields: props.bandFields,
    medianField: props.medianField || undefined,
    actualField: props.actualField || undefined,
  })
)
const hasMedian = computed(() => periods.value.some((p) => p.median !== null))
const hasActual = computed(() => periods.value.some((p) => p.actual !== null))
const outside = computed(() => fanOutside(periods.value))
const hasReference = computed(() => props.reference !== null && Number.isFinite(props.reference))

// === 文字 ===
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 4, yDomain.value[1] - yDomain.value[0]))
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
const labelText = (k: string) => (props.labelFormat ? props.labelFormat(k) : k)
const bandId = (p: [number, number]) => `${p[0]}-${p[1]}`

/** 圖層（由外到內）：依各期出現過的分位數層 */
const layerDefs = computed(() => {
  const m = new Map<string, [number, number]>()
  for (const p of periods.value) for (const b of p.bands) m.set(bandId(b.p), b.p)
  return [...m.entries()].sort((a, b) => b[1][1] - b[1][0] - (a[1][1] - a[1][0]))
})
const outerLabel = computed(() => {
  const d = layerDefs.value[0]
  return d ? t.value.band(d[1][0], d[1][1]) : ''
})

function statusOf(p: FanPeriod): ActualStatus {
  const o = p.bands[0]
  if (p.actual === null || !o) return 'inside'
  return p.actual > o.hi ? 'above' : p.actual < o.lo ? 'below' : 'inside'
}
const statusText = (s: ActualStatus) => (s === 'above' ? t.value.above : s === 'below' ? t.value.below : t.value.inside)
const statusColor = (s: ActualStatus) => (s === 'inside' ? chartTheme.textMuted : chartTheme.danger)
const outsideText = computed(() => {
  if (!hasActual.value || !layerDefs.value.length) return ''
  const list = outside.value
  if (!list.length) return t.value.allInside(outerLabel.value)
  const above = list.filter((o) => o.side === 'above').length
  return t.value.outside(outerLabel.value, list.length, above, list.length - above)
})
function bandText(p: FanPeriod, id: string): string {
  const b = p.bands.find((x) => bandId(x.p) === id)
  return b ? `${fmt(b.lo)} – ${fmt(b.hi)}` : '—'
}
const refText = computed(() => (props.referenceLabel ? `${props.referenceLabel} ${fmt(props.reference ?? 0)}` : fmt(props.reference ?? 0)))

// === 版面 ===
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
const svgHeight = computed(() => Math.max(140, effectiveHeight.value))
const yDomain = computed<[number, number]>(() => props.domain ?? fanDomain(periods.value, [hasReference.value ? props.reference : null]))
const yScaleRaw = computed(() => d3.scaleLinear().domain(yDomain.value).nice())
const M = computed(() => {
  // 最多 6 個刻度：左邊照那時最長的文字留位置
  const ticks = yScaleRaw.value.ticks(6)
  const w = d3.max(ticks.map(ticksFormat(ticks, props.valueFormat)), (s) => estimateTextWidth(s, 10)) ?? 20
  return { l: Math.ceil(w) + 12, r: 12, t: props.unit ? 24 : 10, b: 22 }
})
const plotW = computed(() => Math.max(10, svgWidth.value - M.value.l - M.value.r))
const plotH = computed(() => Math.max(10, svgHeight.value - M.value.t - M.value.b))
const yScale = computed(() => yScaleRaw.value.copy().range([M.value.t + plotH.value, M.value.t]))
const yTicks = computed(() => {
  const n = Math.max(2, Math.min(6, Math.floor(plotH.value / 40)))
  const ticks = yScale.value.ticks(n)
  const text = ticksFormat(ticks, props.valueFormat)
  return ticks.map((v) => ({ v, y: Math.round(yScale.value(v)) + 0.5, label: text(v) }))
})
const step = computed(() => plotW.value / Math.max(1, periods.value.length))
const xOf = (i: number) => M.value.l + (i + 0.5) * step.value
const xTicks = computed(() => pointTicks(periods.value.map((p) => labelText(p.key)), { at: xOf, step: step.value, fontSize: 10, width: svgWidth.value }))
const refY = computed(() => (hasReference.value ? yScale.value(props.reference as number) : null))
const forecastIndex = computed(() => {
  if (props.forecastStart === null) return null
  const i = periods.value.findIndex((p) => p.key === String(props.forecastStart))
  return i < 0 ? null : i
})
const forecastX = computed(() => (forecastIndex.value === null ? null : xOf(forecastIndex.value) - step.value / 2))
const isForecast = (i: number) => forecastIndex.value !== null && i >= forecastIndex.value

const bandOpacity = (i: number) => Math.min(0.5, 0.16 + i * 0.14)
const px = computed(() => periods.value.map((p) => xOf(p.index)))
/** 畫在哪個高度；沒有值的是 NaN，線在那裡斷開 */
const pyOf = (v: number | null | undefined) => (v === null || v === undefined ? NaN : yScale.value(v))
/** 每一期連成線。期數比像素多很多時，只畫看得出差別的 */
function linePath(py: number[], curve: d3.CurveFactory): string {
  const line = d3
    .line<number>()
    .defined((i) => !Number.isNaN(py[i]))
    .x((i) => px.value[i])
    .y((i) => py[i])
    .curve(curve)
  return line(lineRows(px.value, py)) ?? ''
}
const bandLayers = computed(() =>
  layerDefs.value.map(([id, p]) => {
    const own = periods.value.map((d) => d.bands.find((b) => bandId(b.p) === id))
    const y0 = own.map((b) => pyOf(b?.lo))
    const y1 = own.map((b) => pyOf(b?.hi))
    const area = d3
      .area<number>()
      .defined((i) => !Number.isNaN(y0[i]))
      .x((i) => px.value[i])
      .y0((i) => y0[i])
      .y1((i) => y1[i])
      .curve(d3.curveMonotoneX)
    return { id, p, d: area(lineRows(px.value, y0, y1)) ?? '' }
  })
)
const medianPath = computed(() => (hasMedian.value ? linePath(periods.value.map((d) => pyOf(d.median)), d3.curveMonotoneX) : ''))
const actualPath = computed(() => (hasActual.value ? linePath(periods.value.map((d) => pyOf(d.actual)), d3.curveLinear) : ''))
const actualDots = computed(() =>
  periods.value.filter((p) => p.actual !== null).map((p) => ({ key: p.key, x: xOf(p.index), y: yScale.value(p.actual as number), status: statusOf(p) }))
)
/** 期數多：見 template 裡分層、合成路徑的說明 */
const many = computed(() => periods.value.length > MANY_DOTS)
const dotR = computed(() => dotRadius(periods.value.length, 2.75))
const insideDots = computed(() => {
  if (!many.value) return ''
  const inside = actualDots.value.filter((a) => a.status === 'inside')
  return dotPath(inside.map((a) => a.x), inside.map((a) => a.y), { r: dotR.value })
})
const shownDots = computed(() => (many.value ? actualDots.value.filter((a) => a.status !== 'inside') : actualDots.value))

// === 互動狀態 ===
const active = ref<number | null>(null)
const tooltipVisible = ref(false)
const liveText = ref('')
const cur = computed(() => (tooltipVisible.value ? active.value : null))
const selIndex = computed(() => {
  if (picked.value === null) return null
  const i = periods.value.findIndex((p) => p.key === String(picked.value))
  return i < 0 ? null : i
})
const selPeriod = computed(() => (selIndex.value === null ? null : periods.value[selIndex.value]))

// === 帶子準不準 ===
const pct = (v: number) => `${Math.round(v * 100)}%`
const coverage = computed(() =>
  (props.showCoverage ? fanCoverage(periods.value) : []).map((c) => ({
    id: bandId(c.p),
    text: t.value.coverageText(t.value.band(c.p[0], c.p[1]), c.inside, c.n, pct(c.share), pct(c.expected)),
    verdict: c.verdict === 'narrow' ? t.value.coverageNarrow : c.verdict === 'wide' ? t.value.coverageWide : '',
  }))
)

// === 選一段期間 ===
const rangeLocal = ref<[string, string] | null>(props.range)
// 🔧 比較內容：寫在 template 裡的陣列每次重繪都是新的，不能把使用者選的蓋掉
watch(
  () => JSON.stringify(props.range),
  () => {
    rangeLocal.value = props.range
  }
)
const { dragSpan, onPointerdown, consumeClick } = useSpanDrag({
  enabled: () => props.rangeSelectable && periods.value.length > 1,
  indexAt: (e) => indexOfX(e.clientX - (containerRef.value?.getBoundingClientRect().left ?? 0)),
  onSelect: (s) => setSpan(s),
})
const span = computed<[number, number] | null>(() => {
  if (!props.rangeSelectable) return null
  if (dragSpan.value) return dragSpan.value
  if (!rangeLocal.value) return null
  const [a, b] = rangeLocal.value.map((v) => periods.value.findIndex((p) => p.key === String(v)))
  // 🔧 資料改變後找不到頭尾時不畫（不要猜一個範圍）
  return a < 0 || b < 0 ? null : [Math.min(a, b), Math.max(a, b)]
})
const spanSummary = computed(() => (span.value ? fanSpanSummary(periods.value, span.value[0], span.value[1]) : null))
const spanView = computed(() => (span.value ? { x: xOf(span.value[0]) - step.value / 2, w: (span.value[1] - span.value[0] + 1) * step.value } : null))
const signed = (v: number) => {
  const s = fmt(Math.abs(v))
  // 🔧 四捨五入後是 0 就不加正負號
  return `${Number(s.replace(/[^\d.]/g, '')) === 0 ? '' : v > 0 ? '+' : v < 0 ? '−' : ''}${withUnit(s)}`
}
const spanText = computed(() => {
  const s = spanSummary.value
  if (!s || !span.value) return ''
  const [a, b] = span.value.map((i) => labelText(periods.value[i].key))
  // 寬度用百分比比較：±0.003 看不出是變寬一成還是一倍
  const change = s.width !== null && s.restWidth ? s.width / s.restWidth - 1 : null
  return [
    t.value.rangeText(a, b, s.periods),
    ...(s.median === null ? [] : [t.value.rangeMedian(withUnit(fmt(s.median)), s.restMedian === null ? '' : signed(s.median - s.restMedian))]),
    ...(s.width === null ? [] : [t.value.rangeWidth(outerLabel.value, withUnit(fmt(s.width)), change === null ? '' : `${change > 0 ? '+' : change < 0 ? '−' : ''}${pct(Math.abs(change))}`)]),
    ...(s.outside ? [t.value.rangeOutside(s.outside)] : []),
  ].join(t.value.separator)
})
function setRange(v: [string, string] | null): void {
  rangeLocal.value = v
  emit('update:range', v)
  liveText.value = v ? spanText.value : t.value.rangeCleared
}
function setSpan(s: [number, number]): void {
  setRange([periods.value[s[0]].key, periods.value[s[1]].key])
}
/** Shift + ← → 的起點；沒按 Shift 移動後重新計算 */
let anchor: number | null = null
/** 跳到上一個（−1）或下一個（1）跑出範圍的期 */
function jumpOutside(dir: 1 | -1): void {
  const i = nextFanOutside(periods.value, active.value, dir)
  if (i >= 0) show(i)
}

const tooltipData = computed(() => (cur.value !== null ? (periods.value[cur.value] ?? null) : null))
const vTip = useTooltipFit()
/** 給螢幕閱讀器的表格 */
const { list: tableRows, note: tableNote } = useTableRows(() => periods.value)
const tooltipStyle = computed(() => {
  const p = tooltipData.value
  if (!p) return {}
  const top = p.bands[0]?.hi ?? p.median ?? p.actual ?? yDomain.value[1]
  return tooltipPlacement(xOf(p.index), yScale.value(top), svgWidth.value, svgHeight.value)
})

function periodLive(p: FanPeriod): string {
  let s = p.median !== null ? t.value.periodText(labelText(p.key), withUnit(fmt(p.median))) : labelText(p.key)
  if (p.actual !== null) s += `${t.value.separator}${t.value.actual} ${withUnit(fmt(p.actual))}${t.value.separator}${statusText(statusOf(p))}`
  return s
}

function show(i: number): void {
  const p = periods.value[i]
  if (!p) return
  if (active.value === i && tooltipVisible.value) return
  active.value = i
  tooltipVisible.value = true
  liveText.value = periodLive(p)
  emit('period-hover', p)
}
function clearHover(): void {
  if (!tooltipVisible.value) return
  tooltipVisible.value = false
  emit('period-hover', null)
}
watch(periods, (l) => {
  if (active.value !== null && !l[active.value]) {
    clearHover()
    active.value = null
  }
})

function indexAt(event: MouseEvent): number {
  const svg = (event.currentTarget as SVGElement | null)?.ownerSVGElement
  const rect = svg?.getBoundingClientRect()
  return indexOfX(event.clientX - (rect?.left ?? 0))
}
function indexOfX(x: number): number {
  return Math.max(0, Math.min(periods.value.length - 1, Math.floor((x - M.value.l) / step.value)))
}
function onMove(event: MouseEvent): void {
  if (periods.value.length) show(indexAt(event))
}
function onClick(event: MouseEvent): void {
  // 拖曳結束時的 click 不算選取
  if (consumeClick()) return
  if (periods.value.length) toggleSelect(indexAt(event))
}

function setSelected(k: string | null): void {
  picked.value = k
  if (k === null) liveText.value = t.value.cleared
}
function toggleSelect(i: number): void {
  const p = periods.value[i]
  if (!p) return
  emit('period-click', p)
  const was = selPeriod.value?.key === p.key
  picked.value = was ? null : p.key
  liveText.value = `${labelText(p.key)}${t.value.separator}${was ? t.value.unselected : t.value.isSelected}`
}

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const n = periods.value.length
  if (!n) return
  const k = event.key
  if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Home' || k === 'End') {
    event.preventDefault()
    const c = cur.value
    let next: number
    if (k === 'Home') next = 0
    else if (k === 'End') next = n - 1
    else if (c === null) next = selIndex.value ?? (k === 'ArrowLeft' ? n - 1 : 0)
    else next = Math.min(n - 1, Math.max(0, c + (k === 'ArrowLeft' ? -1 : 1)))
    if (event.shiftKey && props.rangeSelectable && c !== null) {
      anchor ??= c
      show(next)
      if (anchor !== next) setSpan([Math.min(anchor, next), Math.max(anchor, next)])
      else setRange(null)
      return
    }
    anchor = null
    show(next)
    return
  }
  if (k === 'n' || k === 'p') {
    if (!outside.value.length) return
    event.preventDefault()
    jumpOutside(k === 'n' ? 1 : -1)
    return
  }
  if ((k === 'Enter' || k === ' ') && cur.value !== null) {
    event.preventDefault()
    toggleSelect(cur.value)
    return
  }
  if (k === 'Escape') {
    if (tooltipVisible.value) clearHover()
    else if (span.value) setRange(null)
    else if (selPeriod.value) setSelected(null)
    else return
    event.preventDefault()
  }
}

const ariaLabel = computed(() => {
  const name = props.title || t.value.title
  const n = periods.value.length
  let base: string
  if (hasActual.value && layerDefs.value.length) base = t.value.summary(name, n, outerLabel.value, outside.value.length)
  else {
    const w = widestFan(periods.value)
    base = w ? t.value.summaryWidest(name, n, labelText(w.key)) : t.value.summaryPlain(name, n)
  }
  return `${base}${t.value.keyHint}${outside.value.length ? t.value.outsideKeyHint : ''}${props.rangeSelectable ? t.value.rangeKeyHint : ''}`
})

defineExpose({
  /** 整理後的每一期（中位數、各層分位數、樣本數、實際值） */
  periods: () => periods.value,
  /** 實際值跑出最外層帶的期 */
  outside: () => outside.value,
  /** 實際值落在每一層的比例與理論值 */
  coverage: () => fanCoverage(periods.value),
  /** 指定一段期間 [起, 迄]；null 取消 */
  setRange,
  /** 選取的一段與其他期的比較；沒有選時為 null */
  rangeSummary: () => spanSummary.value,
  /** 跳到下一個（1）或上一個（−1）跑出範圍的期 */
  jumpOutside,
})
</script>

<style scoped>
.fan-svg {
  overflow: visible;
  outline: none;
}

.fan-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

/* 左右拖曳選一段；上下滑動仍可捲頁 */
.fan-halo {
  paint-order: stroke;
  stroke: rgb(var(--t-surface-primary));
  stroke-width: 3px;
  stroke-linejoin: round;
}

.fan-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .fan-link:hover {
    text-decoration: underline;
  }
}

.fan-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
