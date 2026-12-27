<template>
  <div ref="containerRef" class="candlestick-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary pointer-coarse:gap-y-2">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="lastCandle" class="tabular-nums" data-last>{{ lastText }}</span>
      <span v-if="breachText" class="tabular-nums" :style="{ color: chartTheme.danger }" data-breach-count>{{ breachText }}</span>
      <span v-if="breachText" class="-ml-2 inline-flex">
        <button type="button" class="cs-link touch-target pointer-coarse:min-w-control-xs" :aria-label="t.prevBreach" :title="t.prevBreach" data-export-ignore data-prev-breach @click="jumpBreach(-1)">‹</button>
        <button type="button" class="cs-link touch-target pointer-coarse:min-w-control-xs" :aria-label="t.nextBreach" :title="t.nextBreach" data-export-ignore data-next-breach @click="jumpBreach(1)">›</button>
      </span>
      <span v-if="props.showAmplitude && candles.length" class="tabular-nums" data-amplitude-text>
        {{ amplitudeText }}<span v-if="overText" :style="{ color: chartTheme.danger }">{{ t.separator }}{{ overText }}</span>
      </span>
      <span class="inline-flex items-center gap-1" data-direction-legend>
        <span class="inline-block h-2.5 w-2" :style="{ background: upColor }" aria-hidden="true" />{{ t.up }}
        <span class="ml-1 inline-block h-2.5 w-2 border" :style="{ background: chartTheme.surface, borderColor: downColor }" aria-hidden="true" />{{ t.down }}
      </span>
      <span v-if="maWindow > 1" class="inline-flex items-center gap-1" data-ma-legend>
        <span class="inline-block h-0.5 w-4" :style="{ background: chartPalette.warning }" aria-hidden="true" />{{ t.movingAverage(maWindow) }}
      </span>
    </div>

    <p v-if="!candles.length" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <div v-else ref="plotRef" class="relative">
      <svg
        :width="svgWidth"
        :height="svgHeight"
        class="cs-svg block"
        :class="{ 'cs-draggable': props.rangeSelectable }"
        @pointerdown="onPointerdown"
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
          <text
            v-for="lb in xLabels"
            :key="lb.i"
            :x="lb.x"
            :y="M.t + plotH + ampH + 14"
            text-anchor="middle"
            font-size="10"
            :font-weight="lb.strong ? 600 : 400"
            :style="{ fill: lb.strong ? chartTheme.text : chartTheme.textMuted }"
            data-x-label
          ><title v-if="lb.full">{{ lb.full }}</title>{{ lb.label }}</text>
        </g>

        <!-- 管制界限、目標 -->
        <g aria-hidden="true">
          <g v-for="lim in limitLines" :key="lim.key" :data-limit="lim.key">
            <line :x1="M.l" :x2="M.l + plotW" :y1="lim.y" :y2="lim.y" :style="{ stroke: lim.color }" stroke-width="1.25" :stroke-dasharray="lim.dash" />
          </g>
        </g>

        <!-- 選取的一段打底 -->
        <rect
          v-if="spanView"
          :x="spanView.x"
          :y="M.t"
          :width="spanView.w"
          :height="plotH + ampH"
          :style="{ fill: chartTheme.accent, stroke: chartTheme.accent }"
          fill-opacity="0.08"
          stroke-width="1"
          aria-hidden="true"
          data-range-band
        />

        <!-- 選取 / 滑過的期別打底 -->
        <rect
          v-if="selView"
          :x="selView.x - step / 2"
          :y="M.t"
          :width="step"
          :height="plotH"
          :style="{ fill: chartTheme.surfaceMuted }"
          aria-hidden="true"
          data-selected-band
        />
        <line
          v-if="curView"
          :x1="curView.x"
          :x2="curView.x"
          :y1="M.t"
          :y2="M.t + plotH"
          :style="{ stroke: chartTheme.axis }"
          stroke-width="1"
          stroke-dasharray="2 3"
          aria-hidden="true"
          data-crosshair
        />

        <g
          v-for="(cv, ci) in candleViews"
          :key="cv.c.key"
          v-memo="[cv, cur === ci, step, bodyW, M, plotH, ampH]"
          :data-candle="cv.c.key"
          :data-direction="cv.c.direction"
          :data-breach="cv.c.breach ?? undefined"
          :data-selected="cv.selected ? '' : undefined"
          :style="{ opacity: cv.dim ? 0.35 : 1 }"
          class="cursor-pointer"
          @click="onCandleClick(ci)"
          @mouseenter="show(ci)"
        >
          <rect :x="cv.x - step / 2" :y="M.t" :width="step" :height="plotH + ampH" fill="transparent" data-candle-hit />
          <line :x1="cv.x" :x2="cv.x" :y1="cv.yHigh" :y2="cv.yLow" :style="{ stroke: cv.wick }" :stroke-width="cv.c.breach ? 1.75 : 1.25" pointer-events="none" data-wick />
          <rect
            :x="cv.x - bodyW / 2"
            :y="cv.yBody"
            :width="bodyW"
            :height="cv.hBody"
            :style="{ fill: cv.fill, stroke: cv.stroke }"
            :stroke-width="cur === ci ? 2 : 1.25"
            pointer-events="none"
            data-body
          />
          <path v-if="cv.markUp" :d="`M${cv.x - 3.5},${cv.yHigh - 5}L${cv.x + 3.5},${cv.yHigh - 5}L${cv.x},${cv.yHigh - 10}Z`" :style="{ fill: chartTheme.danger }" pointer-events="none" data-breach-mark />
          <path v-if="cv.markDown" :d="`M${cv.x - 3.5},${cv.yLow + 5}L${cv.x + 3.5},${cv.yLow + 5}L${cv.x},${cv.yLow + 10}Z`" :style="{ fill: chartTheme.danger }" pointer-events="none" data-breach-mark />
        </g>

        <path v-if="maPath" :d="maPath" fill="none" :style="{ stroke: chartPalette.warning }" stroke-width="1.75" stroke-linejoin="round" pointer-events="none" data-ma />

        <!-- 振幅小圖：每期的高 − 低 -->
        <g v-if="amplitude" pointer-events="none" aria-hidden="true" data-amplitude>
          <text :x="M.l - 6" :y="amplitude.y0 - (ampH - 14) / 2" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ clipText(t.amplitude, M.l - 8, { size: 10 }) }}</text>
          <rect
            v-for="b in amplitude.bars"
            :key="b.key"
            v-memo="[b, bodyW, amplitude.y0]"
            :x="b.x - bodyW / 2"
            :y="amplitude.y0 - b.h"
            :width="bodyW"
            :height="b.h"
            :style="{ fill: b.over ? chartTheme.danger : chartPalette.deemphasis }"
            :fill-opacity="b.dim ? 0.35 : 1"
            :data-amp="b.key"
            :data-over="b.over ? '' : undefined"
          />
          <line :x1="M.l" :x2="M.l + plotW" :y1="amplitude.y0" :y2="amplitude.y0" :style="{ stroke: chartTheme.axis }" shape-rendering="crispEdges" />
          <line :x1="M.l" :x2="M.l + plotW" :y1="amplitude.meanY" :y2="amplitude.meanY" :style="{ stroke: chartTheme.textMuted }" stroke-dasharray="2 3" data-amp-mean />
          <line v-if="amplitude.limitY !== null" :x1="M.l" :x2="M.l + plotW" :y1="amplitude.limitY" :y2="amplitude.limitY" :style="{ stroke: chartTheme.danger }" stroke-dasharray="5 3" data-amp-limit />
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
          <div class="mb-0.5 font-medium text-content-primary">
            {{ periodText(tooltipData.key) }}<span class="ml-1 text-content-secondary">{{ tooltipData.direction === 'up' ? '▲' : tooltipData.direction === 'down' ? '▼' : '' }}</span>
          </div>
          <div class="grid grid-cols-[auto_auto] gap-x-3 tabular-nums text-content-secondary">
            <span>{{ t.open }}</span><span class="text-right text-content-primary">{{ withUnit(fmt(tooltipData.open)) }}</span>
            <span>{{ t.high }}</span><span class="text-right text-content-primary">{{ withUnit(fmt(tooltipData.high)) }}</span>
            <span>{{ t.low }}</span><span class="text-right text-content-primary">{{ withUnit(fmt(tooltipData.low)) }}</span>
            <span>{{ t.close }}</span><span class="text-right font-semibold text-content-primary">{{ withUnit(fmt(tooltipData.close)) }}</span>
          </div>
          <div class="mt-0.5 border-t border-stroke-light pt-0.5 tabular-nums text-content-secondary">
            {{ t.range(withUnit(fmt(tooltipData.high - tooltipData.low))) }}<template v-if="tooltipData.change !== null">{{ t.separator }}{{ t.change(signed(tooltipData.change)) }}</template>
          </div>
          <div v-if="tooltipData.count !== null" class="tabular-nums text-content-tertiary">{{ t.count(tooltipData.count) }}</div>
          <div v-if="tooltipData.breach" class="font-medium" :style="{ color: chartTheme.danger }">{{ breachLabel(tooltipData.breach) }}</div>
        </div>
      </slot>
    </div>
    <!-- 選一段期間的彙總 -->
    <p v-if="props.rangeSelectable && candles.length > 1" class="text-xs text-content-secondary" data-range>
      <template v-if="spanText">
        <span class="tabular-nums text-content-primary" data-range-text>{{ spanText }}</span>
        <button type="button" class="cs-link touch-target" data-export-ignore data-clear-range @click="setRange(null)">{{ t.clearRange }}</button>
      </template>
      <span v-else data-export-ignore data-range-hint>{{ t.rangeHint }}</span>
    </p>
    <p v-if="selCandle" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-selected-text>
      {{ t.selected(periodText(selCandle.key)) }}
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
            <th scope="col">{{ t.period }}</th>
            <th scope="col">{{ t.open }}</th>
            <th scope="col">{{ t.high }}</th>
            <th scope="col">{{ t.low }}</th>
            <th scope="col">{{ t.close }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in tableRows" :key="c.key">
            <th scope="row">{{ periodText(c.key) }}</th>
            <td>{{ withUnit(fmt(c.open)) }}</td>
            <td>{{ withUnit(fmt(c.high)) }}</td>
            <td>{{ withUnit(fmt(c.low)) }}</td>
            <td>{{ withUnit(fmt(c.close)) }}</td>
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
import { useFrameHeight } from './composables/useFrameHeight'
import { useSpanDrag } from './composables/useSpanDrag'
import { useKeepFocus } from './composables/useKeepFocus'
import { clipText } from '../shared/textClip'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { pointTicks, strongTicks } from './utils/axisLabels'
import { estimateTextWidth } from './utils/chartText'
import {
  buildCandles,
  candleBreaches,
  candleDomain,
  candleMovingAverage,
  candleSpanSummary,
  candlesFromSeries,
  nextCandleBreach,
  type Candle,
  type CandleBreach,
} from './utils/candlestick'
import { numberText, ticksFormat } from './utils/numberText'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { maxOf } from './utils/extent'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * CandlestickChart —— 高低圖
 *
 * 每期（每天、每班、每批）一根：開（第一筆）、收（最後一筆）、最高、最低。
 * 一眼看出每期的變動幅度、期內是往上還是往下走、哪一期的高低點超出管制界限：烘箱每日溫度、每班的壓力、每批的黏度。
 *
 * - 可直接給開高低收，或給原始量測（mode="series"）由元件依期別彙總
 * - 收高於開為實心、收低於開為空心；超出管制上下限的期別以紅色細線與三角形標出，標題列寫出期數
 * - 可畫收值的移動平均與目標線
 * - 滑過一期：十字線與提示框（開高低收、振幅、較前期變化、筆數）；點一期選取（v-model:selected）
 * - 超出界限的期別可用標題列的箭頭或 n / p 逐一跳過去
 * - range-selectable：拖曳（或 Shift + ← →）選一段期間看彙總（v-model:range）
 * - show-amplitude：下方加振幅（高 − 低）小圖與平均線，超過 amplitude-limit 的期別標紅
 * - 鍵盤：Tab 進入後 ← → 換期、Home / End、Enter 選取、Esc 關閉；附隱藏的完整資料表
 */

export interface CandlestickChartProps {
  /** ohlc：每期一列（開高低收）；series：原始量測（期別 + 數值） */
  data: Record<string, unknown>[]
  mode?: 'ohlc' | 'series'
  periodField?: string
  openField?: string
  highField?: string
  lowField?: string
  closeField?: string
  /** series 模式的數值欄位 */
  valueField?: string
  /** 期別順序（series 模式）；不給時依出現順序 */
  periods?: string[]
  upperLimit?: number | null
  lowerLimit?: number | null
  target?: number | null
  /** 收值移動平均的期數；0 或 1 表示不畫 */
  movingAverage?: number
  /** 收高於開的顏色；不給時用主色 */
  upColor?: string
  /** 收低於開的外框色；不給時用主色 */
  downColor?: string
  /** 選取的期別（v-model:selected） */
  selected?: string | null
  /** 可拖曳選一段期間看彙總 */
  rangeSelectable?: boolean
  /** 選取的一段 [起, 迄] 期別（v-model:range） */
  range?: [string, string] | null
  /** 下方加每期振幅（高 − 低）的小圖 */
  showAmplitude?: boolean
  /** 振幅上限；超過的期別在小圖標紅並計數 */
  amplitudeLimit?: number | null
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  unit?: string
  valueFormat?: ((value: number) => string) | null
  periodFormat?: ((period: string) => string) | null
  enableTooltip?: boolean
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.candlestick)

const props = withDefaults(defineProps<CandlestickChartProps>(), {
  mode: 'ohlc',
  periodField: 'period',
  openField: 'open',
  highField: 'high',
  lowField: 'low',
  closeField: 'close',
  valueField: 'value',
  periods: () => [],
  upperLimit: null,
  lowerLimit: null,
  target: null,
  movingAverage: 0,
  upColor: '',
  downColor: '',
  selected: null,
  rangeSelectable: false,
  range: null,
  showAmplitude: false,
  amplitudeLimit: null,
  width: 720,
  height: 300,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  unit: '',
  valueFormat: null,
  periodFormat: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'candle-hover', candle: Candle | null): void
  (e: 'candle-click', candle: Candle): void
  (e: 'update:selected', period: string | null): void
  (e: 'update:range', range: [string, string] | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()
/** 目前選取的；沒綁 v-model:selected 時自己記著 */
const picked = useOwnValue<string | null>(() => props.selected, (v) => emit('update:selected', v), 'selected')
useKeepFocus()

const containerRef = ref<HTMLElement | null>(null)
const plotRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, { clear: clearHover, marks: '[data-candle]' })

// === 資料 ===
const limits = computed(() => ({ upper: props.upperLimit, lower: props.lowerLimit }))
const candles = computed<Candle[]>(() =>
  props.mode === 'series'
    ? candlesFromSeries(props.data, { periodField: props.periodField, valueField: props.valueField, periods: props.periods }, limits.value)
    : buildCandles(
        props.data,
        { periodField: props.periodField, openField: props.openField, highField: props.highField, lowField: props.lowField, closeField: props.closeField },
        limits.value
      )
)
const maWindow = computed(() => Math.max(0, Math.floor(props.movingAverage)))
const ma = computed(() => candleMovingAverage(candles.value, maWindow.value))
const breaches = computed(() => candleBreaches(candles.value))
const lastCandle = computed(() => (candles.value.length ? candles.value[candles.value.length - 1] : null))
const upColor = computed(() => props.upColor || chartPalette.primary)
const downColor = computed(() => props.downColor || chartPalette.primary)

// === 文字 ===
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 6, yDomain.value[1] - yDomain.value[0]))
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
const signed = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${withUnit(fmt(Math.abs(v)))}`
const periodText = (p: string) => (props.periodFormat ? props.periodFormat(p) : p)
const breachLabel = (b: CandleBreach) => (b === 'both' ? t.value.breachBoth : b === 'upper' ? t.value.breachUpper : b === 'lower' ? t.value.breachLower : '')
const lastText = computed(() => {
  const c = lastCandle.value
  if (!c) return ''
  return t.value.last(periodText(c.key), withUnit(fmt(c.close)), c.change === null ? '' : signed(c.change))
})
const breachText = computed(() => {
  const b = breaches.value
  const parts = [b.upper ? t.value.breachUpperCount(b.upper) : '', b.lower ? t.value.breachLowerCount(b.lower) : '']
  return parts.filter(Boolean).join(t.value.listSeparator)
})

// === 版面 ===
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
const svgHeight = useFrameHeight(props, { natural: () => Math.max(160, props.height), min: () => 160 })
const yDomain = computed(() => candleDomain(candles.value, [props.upperLimit, props.lowerLimit, props.target]))
/** 最多 7 個刻度：左邊照那時最長的文字留位置 */
const tickW = computed(() => {
  const ticks = d3.scaleLinear().domain(yDomain.value).nice().ticks(7)
  return maxOf(ticks.map(ticksFormat(ticks, props.valueFormat)).map((s) => estimateTextWidth(s, 10)), 20)
})
const M = computed(() => ({ l: tickW.value + 12, r: 10, t: 14, b: 22 }))
const plotW = computed(() => Math.max(20, svgWidth.value - M.value.l - M.value.r))
/** 振幅小圖的高度（含與主圖的間隔） */
const ampH = computed(() => (props.showAmplitude ? 56 : 0))
const plotH = computed(() => Math.max(40, svgHeight.value - M.value.t - M.value.b - ampH.value))
const step = computed(() => plotW.value / Math.max(1, candles.value.length))
const bodyW = computed(() => Math.max(1.5, Math.min(18, step.value * 0.62)))
const yScale = computed(() => d3.scaleLinear().domain(yDomain.value).range([M.value.t + plotH.value, M.value.t]).nice())
const yTicks = computed(() => {
  const n = Math.max(2, Math.min(7, Math.floor(plotH.value / 40)))
  const ticks = yScale.value.ticks(n)
  const text = ticksFormat(ticks, props.valueFormat)
  return ticks.map((v) => ({ v, y: Math.round(yScale.value(v)) + 0.5, label: text(v) }))
})
const xOf = (i: number) => M.value.l + (i + 0.5) * step.value
const periodNames = computed(() => candles.value.map((c) => periodText(c.key)))
const xTicks = computed(() => pointTicks(periodNames.value, { at: xOf, step: step.value, fontSize: 10, width: svgWidth.value }))
/** x 軸標籤：依寬度間隔顯示；滑過與選取的期別一定顯示 */
const xLabels = computed(() => strongTicks(xTicks.value, [cur.value, selCandle.value?.index], { name: (i) => periodNames.value[i], at: xOf, fontSize: 10, width: svgWidth.value }))
const limitLines = computed(() => {
  const y = yScale.value
  const out: Array<{ key: string; y: number; color: string; dash: string }> = []
  if (props.upperLimit !== null && Number.isFinite(props.upperLimit)) out.push({ key: 'upper', y: y(props.upperLimit), color: chartTheme.danger, dash: '5 3' })
  if (props.lowerLimit !== null && Number.isFinite(props.lowerLimit)) out.push({ key: 'lower', y: y(props.lowerLimit), color: chartTheme.danger, dash: '5 3' })
  if (props.target !== null && Number.isFinite(props.target)) out.push({ key: 'target', y: y(props.target), color: chartTheme.success, dash: '2 3' })
  return out
})

// === 互動狀態 ===
const active = ref<number | null>(null)
const tooltipVisible = ref(false)
const liveText = ref('')
const cur = computed(() => (tooltipVisible.value ? active.value : null))
const selCandle = computed(() => (picked.value === null ? null : (candles.value.find((c) => c.key === String(picked.value)) ?? null)))

const candleViews = computed(() => {
  const y = yScale.value
  return candles.value.map((c, ci) => {
    const top = y(Math.max(c.open, c.close))
    const bottom = y(Math.min(c.open, c.close))
    const selected = !!selCandle.value && selCandle.value.key === c.key
    const up = c.direction !== 'down'
    return {
      c,
      x: xOf(ci),
      yHigh: y(c.high),
      yLow: y(c.low),
      yBody: top,
      hBody: Math.max(1, bottom - top),
      fill: up ? upColor.value : chartTheme.surface,
      stroke: up ? upColor.value : downColor.value,
      wick: c.breach ? chartTheme.danger : up ? upColor.value : downColor.value,
      markUp: c.breach === 'upper' || c.breach === 'both',
      markDown: c.breach === 'lower' || c.breach === 'both',
      selected,
      dim: !!selCandle.value && !selected && cur.value !== ci,
    }
  })
})
const curView = computed(() => (cur.value !== null ? (candleViews.value[cur.value] ?? null) : null))
const selView = computed(() => (selCandle.value ? (candleViews.value[selCandle.value.index] ?? null) : null))
const maPath = computed(() => {
  const pts = ma.value.map((v, i) => (v === null ? null : [xOf(i), yScale.value(v)] as [number, number]))
  const segs: string[] = []
  let open = false
  for (const p of pts) {
    if (!p) {
      open = false
      continue
    }
    segs.push(`${open ? 'L' : 'M'}${p[0]},${p[1]}`)
    open = true
  }
  return segs.join('')
})

// === 振幅小圖 ===
const ranges = computed(() => candles.value.map((c) => c.high - c.low))
const meanRange = computed(() => (ranges.value.length ? ranges.value.reduce((a, v) => a + v, 0) / ranges.value.length : 0))
const ampLimit = computed(() => (props.amplitudeLimit !== null && Number.isFinite(props.amplitudeLimit) ? props.amplitudeLimit : null))
const amplitude = computed(() => {
  if (!props.showAmplitude || !candles.value.length) return null
  const max = maxOf(ranges.value, ampLimit.value ?? 0) || 1
  const h = (v: number) => (v / max) * (ampH.value - 14)
  const y0 = M.value.t + plotH.value + ampH.value
  return {
    y0,
    meanY: y0 - h(meanRange.value),
    limitY: ampLimit.value === null ? null : y0 - h(ampLimit.value),
    bars: candleViews.value.map((cv, i) => ({ key: cv.c.key, x: cv.x, h: h(ranges.value[i]), over: ampLimit.value !== null && ranges.value[i] > ampLimit.value, dim: cv.dim })),
  }
})
const amplitudeText = computed(() => t.value.amplitudeText(withUnit(fmt(meanRange.value))))
const overText = computed(() => {
  const lim = ampLimit.value
  const k = lim === null ? 0 : ranges.value.filter((v) => v > lim).length
  return lim !== null && k ? t.value.overAmplitude(k, withUnit(fmt(lim))) : ''
})

// === 選一段期間 ===
const rangeLocal = ref<[string, string] | null>(props.range)
// 🔧 比較內容：寫在 template 裡的陣列每次重繪都是新的，不能把使用者選的蓋掉
watch(
  () => JSON.stringify(props.range),
  () => (rangeLocal.value = props.range)
)
const { dragSpan, onPointerdown, consumeClick } = useSpanDrag({
  enabled: () => props.rangeSelectable && candles.value.length > 1,
  indexAt: (e) => {
    const x = e.clientX - (plotRef.value?.getBoundingClientRect().left ?? 0)
    return Math.max(0, Math.min(candles.value.length - 1, Math.floor((x - M.value.l) / step.value)))
  },
  onSelect: (s) => setSpan(s),
})
const span = computed<[number, number] | null>(() => {
  if (!props.rangeSelectable) return null
  if (dragSpan.value) return dragSpan.value
  if (!rangeLocal.value) return null
  const [a, b] = rangeLocal.value.map((v) => candles.value.findIndex((c) => c.key === String(v)))
  // 🔧 資料改變後找不到頭尾時不畫（不要猜一個範圍）
  return a < 0 || b < 0 ? null : [Math.min(a, b), Math.max(a, b)]
})
const spanSummary = computed(() => (span.value ? candleSpanSummary(candles.value, span.value[0], span.value[1]) : null))
const spanView = computed(() => (span.value ? { x: xOf(span.value[0]) - step.value / 2, w: (span.value[1] - span.value[0] + 1) * step.value } : null))
const spanText = computed(() => {
  const s = spanSummary.value
  if (!s || !span.value) return ''
  const [a, b] = span.value.map((i) => periodText(candles.value[i].key))
  return [
    t.value.rangeText(a, b, s.periods),
    t.value.rangeChange(signed(s.change)),
    t.value.rangeHighLow(withUnit(fmt(s.highest.high)), periodText(s.highest.key), withUnit(fmt(s.lowest.low)), periodText(s.lowest.key)),
    t.value.amplitudeText(withUnit(fmt(s.meanRange))),
    ...(s.breaches ? [t.value.rangeBreach(s.breaches)] : []),
  ].join(t.value.separator)
})
function setRange(v: [string, string] | null): void {
  rangeLocal.value = v
  emit('update:range', v)
  liveText.value = v ? spanText.value : t.value.rangeCleared
}
function setSpan(s: [number, number]): void {
  setRange([candles.value[s[0]].key, candles.value[s[1]].key])
}
/** Shift + ← → 的起點；沒按 Shift 移動後重新計算 */
let anchor: number | null = null
function onCandleClick(i: number): void {
  // 拖曳結束時的 click 不算選取
  if (!consumeClick()) toggleSelect(i)
}
/** 跳到上一個（−1）或下一個（1）超出界限的期別 */
function jumpBreach(dir: 1 | -1): void {
  const i = nextCandleBreach(candles.value, active.value, dir)
  if (i >= 0) show(i)
}

const tooltipData = computed(() => (cur.value !== null ? (candles.value[cur.value] ?? null) : null))
const vTip = useTooltipFit()
/** 給螢幕閱讀器的表格 */
const { list: tableRows, note: tableNote } = useTableRows(() => candles.value)
const tooltipStyle = computed(() => {
  const v = curView.value
  if (!v) return {}
  return tooltipPlacement(v.x + bodyW.value / 2, v.yHigh, svgWidth.value, svgHeight.value)
})

function show(i: number): void {
  const c = candles.value[i]
  if (!c) return
  if (active.value === i && tooltipVisible.value) return
  active.value = i
  tooltipVisible.value = true
  liveText.value = t.value.candleText(periodText(c.key), withUnit(fmt(c.open)), withUnit(fmt(c.high)), withUnit(fmt(c.low)), withUnit(fmt(c.close))) + (c.breach ? `${t.value.separator}${breachLabel(c.breach)}` : '')
  emit('candle-hover', c)
}
function clearHover(): void {
  if (!tooltipVisible.value) return
  tooltipVisible.value = false
  emit('candle-hover', null)
}
watch(candles, (l) => {
  if (active.value !== null && !l[active.value]) {
    clearHover()
    active.value = null
  }
})

function setSelected(p: string | null): void {
  picked.value = p
  if (p === null) liveText.value = t.value.cleared
}
function toggleSelect(i: number): void {
  const c = candles.value[i]
  if (!c) return
  emit('candle-click', c)
  const was = selCandle.value?.key === c.key
  picked.value = was ? null : c.key
  liveText.value = `${periodText(c.key)}${t.value.separator}${was ? t.value.unselected : t.value.isSelected}`
}

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const n = candles.value.length
  if (!n) return
  const k = event.key
  if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Home' || k === 'End') {
    event.preventDefault()
    const c = cur.value
    let next: number
    if (k === 'Home') next = 0
    else if (k === 'End') next = n - 1
    else if (c === null) next = selCandle.value ? selCandle.value.index : n - 1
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
    if (!breachText.value) return
    event.preventDefault()
    jumpBreach(k === 'n' ? 1 : -1)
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
    else return
    event.preventDefault()
  }
}

const ariaLabel = computed(() => {
  const name = props.title || t.value.title
  const b = breaches.value
  return `${t.value.summary(name, candles.value.length, b.upper, b.lower)}${t.value.keyHint}${breachText.value ? t.value.breachKeyHint : ''}${props.rangeSelectable ? t.value.rangeKeyHint : ''}`
})

defineExpose({
  /** 整理後的每一期（開高低收、變化、是否超出界限） */
  candles: () => candles.value,
  /** 數值軸範圍 */
  domain: () => yScale.value.domain() as [number, number],
  /** 指定一段期間 [起, 迄]；null 取消 */
  setRange,
  /** 選取的一段的彙總；沒有選時為 null */
  rangeSummary: () => spanSummary.value,
  /** 跳到上一個（−1）或下一個（1）超出界限的期別 */
  jumpBreach,
})
</script>

<style scoped>
.cs-svg {
  overflow: visible;
  outline: none;
}

.cs-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

/* 左右拖曳選一段；上下滑動仍可捲頁 */
.cs-draggable {
  touch-action: var(--chart-pan, pan-y) pinch-zoom;
  user-select: none;
}

.cs-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .cs-link:hover {
    text-decoration: underline;
  }
}

.cs-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
