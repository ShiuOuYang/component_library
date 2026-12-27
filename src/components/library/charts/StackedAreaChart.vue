<template>
  <div class="stacked-area-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%', height: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-content-secondary pointer-coarse:gap-y-2">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <!-- 圖例：點一下顯示 / 隱藏系列 -->
      <button
        v-for="s in legend"
        :key="s.key"
        type="button"
        class="inline-flex items-center gap-1 rounded px-1 hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        :class="s.visible ? 'text-content-primary' : 'text-content-tertiary line-through'"
        :aria-pressed="s.visible"
        :aria-label="t.toggle(s.label)"
        :data-legend-toggle="s.key"
        @click="toggleHidden(s.key)"
      >
        <span class="inline-block h-2.5 w-2.5 rounded-sm" :style="{ background: s.visible ? s.color : chartTheme.grid }" />{{ s.label }}
      </button>
      <span v-if="props.modeSwitchable" class="ml-auto inline-flex overflow-hidden rounded-md border border-stroke-light" role="group" :aria-label="t.mode" data-mode-switch>
        <button
          v-for="m in modeOptions"
          :key="m.value"
          type="button"
          class="border-l border-stroke-light px-2 py-0.5 text-content-secondary first:border-l-0 hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle pointer-coarse:py-1.5"
          :aria-pressed="modeLocal === m.value"
          :data-mode="m.value"
          @click="setMode(m.value)"
        >{{ m.label }}</button>
      </span>
    </div>

    <div ref="containerRef" class="relative min-h-0 flex-1" :style="props.autoResize ? undefined : { height: `${props.height}px` }">
      <p v-if="!stack.xs.length || !stack.layers.length" class="flex h-full items-center justify-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <svg
        v-else
        :width="svgWidth"
        :height="svgHeight"
        class="sa-svg block touch-pan-y touch-pinch-zoom"
        :class="{ 'select-none': props.rangeSelectable }"
        @pointerdown="onPointerdown"
        @pointermove="onTouchMove"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="onBlur"
        @mouseleave="clearHover"
      >
        <!-- 軸與格線（流線圖不畫刻度：上下位置沒有意義） -->
        <g aria-hidden="true">
          <g v-for="tk in yTicks" :key="tk.v">
            <line :x1="M.l" :x2="M.l + plotW" :y1="tk.y" :y2="tk.y" :style="{ stroke: chartTheme.grid }" stroke-width="1" shape-rendering="crispEdges" />
            <text :x="M.l - 6" :y="tk.y" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }" data-y-tick>{{ tk.label }}</text>
          </g>
          <text v-if="props.unit && modeLocal === 'absolute'" :x="M.l - 6" :y="M.t - 14" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ props.unit }}</text>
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

        <rect :x="M.l" :y="M.t" :width="plotW" :height="plotH" fill="transparent" data-hit @mousemove="onMove" />

        <!-- 面積：由下往上。✅ 資料多時自成一層：滑過只動十字線，面積不用跟著重畫 -->
        <g :class="{ 'will-change-transform': many }">
          <path
            v-for="lv in layerViews"
            :key="lv.key"
            :d="lv.d"
            :style="{ fill: lv.color, stroke: chartTheme.surface }"
            :fill-opacity="lv.dim ? 0.18 : lv.selected ? 0.95 : 0.8"
            stroke-width="0.75"
            class="cursor-pointer"
            :data-layer="lv.key"
            :data-selected="lv.selected ? '' : undefined"
            @mousemove="onMove"
            @click="onLayerClick(lv.key)"
          />
        </g>

        <!-- 選取的一段：兩側蓋淡 -->
        <g v-if="spanView" pointer-events="none" aria-hidden="true" data-range-band>
          <rect v-for="(s, si) in spanView.shades" :key="si" :x="s.x" :y="M.t" :width="s.w" :height="plotH" :style="{ fill: chartTheme.surface }" fill-opacity="0.65" />
          <line v-for="(x, xi) in spanView.edges" :key="`e${xi}`" :x1="x" :x2="x" :y1="M.t" :y2="M.t + plotH" :style="{ stroke: chartTheme.accent }" stroke-width="1.5" />
        </g>

        <!-- 十字線 -->
        <g v-if="cur !== null" pointer-events="none" data-crosshair>
          <line :x1="xOf(cur)" :x2="xOf(cur)" :y1="M.t" :y2="M.t + plotH" :style="{ stroke: chartTheme.text }" stroke-width="1" />
          <circle
            v-for="lv in layerViews"
            :key="lv.key"
            :cx="xOf(cur)"
            :cy="yScale(lv.layer.points[cur].y1)"
            r="2.5"
            :style="{ fill: lv.color, stroke: chartTheme.surface }"
            stroke-width="1"
          />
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
          <div class="font-semibold text-content-primary">{{ labelText(tooltipData.x) }}</div>
          <div
            v-for="r in tooltipData.rows"
            :key="r.key"
            class="flex items-center gap-1.5 tabular-nums"
            :class="r.key === onLayer?.key ? 'font-semibold text-content-primary' : 'text-content-secondary'"
          >
            <span class="inline-block h-2 w-2 rounded-sm" :style="{ background: r.color }" />
            <span class="flex-1">{{ r.label }}</span>
            <span class="ml-3">{{ withUnit(fmt(r.value)) }}</span>
            <span class="w-10 text-right text-content-tertiary">{{ pct(r.share) }}</span>
          </div>
          <div class="mt-0.5 border-t border-stroke-light pt-0.5 tabular-nums text-content-primary">{{ t.total }} {{ withUnit(fmt(tooltipData.total)) }}</div>
        </div>
      </slot>
    </div>
    <!-- 選一段期間與其他期比較 -->
    <div v-if="props.rangeSelectable && n > 1" class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-content-secondary pointer-coarse:gap-y-2" data-range>
      <template v-if="spanSummary">
        <span class="tabular-nums text-content-primary" data-range-text>{{ spanText }}</span>
        <button type="button" class="sa-link touch-target" data-export-ignore data-clear-range @click="setRange(null)">{{ t.clearRange }}</button>
        <ul class="flex basis-full flex-wrap gap-1.5">
          <li v-for="it in spanItems" :key="it.key" class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-stroke-light px-2 py-0.5 tabular-nums text-content-secondary" :data-range-item="it.key">
            <span class="inline-block h-2 w-2 rounded-sm" :style="{ background: colorOf(it.key) }" aria-hidden="true" />{{ it.text }}
          </li>
        </ul>
        <span v-if="spanSummary.restMean !== null" class="basis-full">{{ t.rangeNote }}</span>
      </template>
      <span v-else data-export-ignore data-range-hint>{{ t.rangeHint }}</span>
    </div>
    <p v-if="selLayer" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-selected-text>
      {{ selectedText }}
      <button
        type="button"
        class="rounded px-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        data-export-ignore data-clear-selection
        @click="setSelected(null)"
      >{{ t.clear }}</button>
      <button
        v-if="props.rebaseable && modeLocal !== 'stream' && stack.keys.length > 1 && stack.keys[0] !== selLayer.key"
        type="button"
        class="sa-link touch-target"
        data-export-ignore
        data-to-base
        @click="setBase(selLayer.key)"
      >{{ t.toBase }}</button>
    </p>
    <p v-if="props.rebaseable && baseShown" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-base-text>
      {{ t.baseText(baseShown) }}
      <button type="button" class="sa-link touch-target" data-export-ignore data-reset-base @click="setBase(null)">{{ t.resetBase }}</button>
    </p>

    <ChartHiddenTable>
      <table>
        <caption>{{ t.tableCaption(props.title || t.title) }}{{ tableNote }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.periodHeader }}</th>
            <th v-for="l in stack.layers" :key="l.key" scope="col">{{ seriesLabel(l.key) }}</th>
            <th scope="col">{{ t.total }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(x, i) in tableRows" :key="i">
            <th scope="row">{{ labelText(x) }}</th>
            <td v-for="l in stack.layers" :key="l.key">{{ fmt(l.points[i].value) }}</td>
            <td>{{ fmt(stack.totals[i]) }}</td>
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
import { useKeepFocus } from './composables/useKeepFocus'
import { useTableRows } from './composables/useTableRows'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useSpanDrag } from './composables/useSpanDrag'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { pointTicks } from './utils/axisLabels'
import { estimateTextWidth } from './utils/chartText'
import { averageShare, stackKeys, peakShare, stackSeries, stackSpanSummary, type StackLayer, type StackMode } from './utils/stackedArea'
import { baseFirst } from './utils/stackedBar'
import { countTicks, numberText, ticksFormat } from './utils/numberText'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { maxOf } from './utils/extent'
import { MANY_DOTS, lineRows } from './utils/thin'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * StackedAreaChart —— 堆疊面積圖
 *
 * 每期一列、每個系列一欄（各不良類別的件數、各產品線的產量、各原因的停機時間），疊起來看總量與組成怎麼隨時間變化。
 *
 * - mode：absolute 直接疊加看總量、percent 換成佔比看組成、stream 以中線上下對稱（流線圖）看各系列起伏
 * - 點圖例顯示 / 隱藏系列（v-model:hidden），隱藏後其餘系列重新疊、佔比重新計算
 * - 點一塊面積強調該系列（v-model:selected），圖下方寫出它的平均佔比與佔比最高的期
 * - 滑過顯示十字線與該期各系列的數值、佔比與合計；鍵盤 ← → 換期、↑ ↓ 換系列、Enter 等同點這個系列、Esc 依序關閉
 * - mode-switchable：標題列切換三種模式（v-model:mode）；rebaseable：把選取的系列移到最底層（v-model:base-series）
 * - range-selectable：拖曳（或 Shift + ← →）選一段期間（v-model:range），比較段內與其他期各系列的每期平均
 * - 附隱藏的完整資料表給螢幕閱讀器
 */

/** 提示框的資料 */
export interface StackedAreaTooltip {
  index: number
  x: string
  total: number
  rows: Array<{ key: string; label: string; color: string; value: number; share: number }>
}

export interface StackedAreaChartProps {
  /** 每期一列，例如 { week: 'W01', scratch: 12, dent: 5, stain: 3 } */
  data: Record<string, unknown>[]
  xField?: string
  /** 系列欄位（由下往上疊）；空陣列時用所有數值欄位 */
  series?: string[]
  /** 系列的顯示名稱 */
  seriesLabels?: Record<string, string>
  /** 顯示方式（v-model:mode） */
  mode?: StackMode
  /** 標題列顯示模式切換 */
  modeSwitchable?: boolean
  /** 排在最底層的系列（v-model:base-series） */
  baseSeries?: string | null
  /** 選取一個系列後，可把它移到最底層 */
  rebaseable?: boolean
  /** 可拖曳選一段期間 */
  rangeSelectable?: boolean
  /** 選取的一段 [起, 迄]（v-model:range），值是 xField 的內容 */
  range?: [string, string] | null
  curve?: 'monotone' | 'linear' | 'step'
  /** 隱藏的系列（v-model:hidden） */
  hidden?: string[]
  /** 強調的系列（v-model:selected） */
  selected?: string | null
  colors?: string[] | null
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
const t = computed(() => i18n.value.stackedArea)

const props = withDefaults(defineProps<StackedAreaChartProps>(), {
  xField: 'period',
  series: () => [],
  seriesLabels: () => ({}),
  mode: 'absolute',
  modeSwitchable: false,
  baseSeries: null,
  rebaseable: false,
  rangeSelectable: false,
  range: null,
  curve: 'monotone',
  hidden: () => [],
  selected: null,
  colors: null,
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
  (e: 'period-hover', payload: StackedAreaTooltip | null): void
  (e: 'series-click', key: string): void
  (e: 'update:selected', key: string | null): void
  (e: 'update:hidden', keys: string[]): void
  (e: 'update:mode', mode: StackMode): void
  (e: 'update:baseSeries', key: string | null): void
  (e: 'update:range', range: [string, string] | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()
/** 目前選取的；沒綁 v-model:selected 時自己記著 */
const picked = useOwnValue<string | null>(() => props.selected, (v) => emit('update:selected', v), 'selected')

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
const { onPointermove: onTouchMove } = useTouchHover(containerRef, {
  clear: clearHover,
  // 可以拖曳選範圍時，左右滑就是選範圍
  follow: (e) => {
    if (!props.rangeSelectable) onMove(e)
  },
  marks: '[data-hit], [data-layer]',
  data: () => props.data,
})

// === 顯示方式與最底層的系列 ===
const modeLocal = ref<StackMode>(props.mode)
watch(
  () => props.mode,
  (v) => (modeLocal.value = v)
)
const modeOptions = computed<{ value: StackMode; label: string }[]>(() => [
  { value: 'absolute', label: t.value.modeAbsolute },
  { value: 'percent', label: t.value.modePercent },
  { value: 'stream', label: t.value.modeStream },
])
function setMode(m: StackMode): void {
  if (m === modeLocal.value) return
  modeLocal.value = m
  emit('update:mode', m)
}
const baseLocal = ref<string | null>(props.baseSeries)
watch(
  () => props.baseSeries,
  (v) => (baseLocal.value = v)
)
function setBase(key: string | null): void {
  baseLocal.value = key
  emit('update:baseSeries', key)
  if (baseShown.value) liveText.value = t.value.baseText(baseShown.value)
}

// === 資料 ===
const allKeys = computed(() => (props.series.length ? props.series : stackKeys(props.data, props.xField)))
const hiddenSet = ref(new Set(props.hidden))
watch(
  () => props.hidden,
  (v) => {
    hiddenSet.value = new Set(v ?? [])
  }
)
const visibleKeys = computed(() => {
  const keys = allKeys.value.filter((k) => !hiddenSet.value.has(k))
  // 🔧 至少留一個系列
  return keys.length ? keys : allKeys.value.slice(0, 1)
})
const stack = computed(() => stackSeries(props.data, { xField: props.xField, keys: baseFirst(visibleKeys.value, (k) => k, baseLocal.value), mode: modeLocal.value }))

// === 文字與顏色 ===
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 4))
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
const labelText = (x: string) => (props.labelFormat ? props.labelFormat(x) : x)
const seriesLabel = (k: string) => props.seriesLabels[k] ?? k
/** 目前指定的最底層系列名稱；沒指定或被隱藏時為空字串 */
const baseShown = computed(() => (baseLocal.value && stack.value.keys.includes(baseLocal.value) ? seriesLabel(baseLocal.value) : ''))
const pct = (v: number) => `${Math.round(v * 100)}%`
const palette = computed(() => (props.colors?.length ? props.colors : chartPalette.categorical))
/** 顏色依原始系列順序（隱藏某系列時其他系列不換色） */
const colorOf = (k: string) => palette.value[allKeys.value.indexOf(k)] ?? chartPalette.other

const legend = computed(() => allKeys.value.map((key) => ({ key, label: seriesLabel(key), color: colorOf(key), visible: visibleKeys.value.includes(key) })))

// === 版面 ===
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
const svgHeight = computed(() => Math.max(140, effectiveHeight.value))
const yTickValues = computed(() => {
  if (modeLocal.value === 'stream') return []
  const s = d3.scaleLinear().domain(stack.value.domain).nice()
  return countTicks(s.ticks(5), () => modeLocal.value === 'absolute' && stack.value.layers.every((l) => l.points.every((p) => Number.isInteger(p.value))))
})
const tickText = computed(() => ticksFormat(yTickValues.value, props.valueFormat))
const tickLabel = (v: number) => (modeLocal.value === 'percent' ? `${Math.round(v * 100)}%` : tickText.value(v))
const M = computed(() => {
  const w = d3.max(yTickValues.value, (v) => estimateTextWidth(tickLabel(v), 10)) ?? 0
  return { l: Math.ceil(w) + 12, r: 12, t: props.unit && modeLocal.value === 'absolute' ? 24 : 10, b: 22 }
})
const plotW = computed(() => Math.max(10, svgWidth.value - M.value.l - M.value.r))
const plotH = computed(() => Math.max(10, svgHeight.value - M.value.t - M.value.b))
const yScale = computed(() => {
  const s = d3.scaleLinear().domain(stack.value.domain).range([M.value.t + plotH.value, M.value.t])
  return modeLocal.value === 'stream' ? s : s.nice()
})
const yTicks = computed(() => yTickValues.value.map((v) => ({ v, y: Math.round(yScale.value(v)) + 0.5, label: tickLabel(v) })))
const n = computed(() => stack.value.xs.length)
const step = computed(() => (n.value > 1 ? plotW.value / (n.value - 1) : 0))
const xOf = (i: number) => (n.value > 1 ? M.value.l + i * step.value : M.value.l + plotW.value / 2)
const xTicks = computed(() => pointTicks(stack.value.xs.map(labelText), { at: xOf, step: step.value, fontSize: 10, width: svgWidth.value }))

const curveFactory = computed(() => (props.curve === 'linear' ? d3.curveLinear : props.curve === 'step' ? d3.curveStepAfter : d3.curveMonotoneX))

// === 互動狀態 ===
const active = ref<number | null>(null)
const liveText = ref('')
const cur = computed(() => (active.value !== null && active.value < n.value ? active.value : null))
const tooltipVisible = computed(() => cur.value !== null)
const selLayer = computed<StackLayer | null>(() => (picked.value === null ? null : (stack.value.layers.find((l) => l.key === String(picked.value)) ?? null)))

/** 用 ↑ ↓ 停在哪一個系列：外面固定不選取（:selected 給 null）時也看得出來，按 Enter 才知道會點到誰 */
const keyAt = ref<string | null>(null)
const onLayer = computed(() => selLayer.value ?? stack.value.layers.find((l) => l.key === keyAt.value) ?? null)

const many = computed(() => n.value * stack.value.layers.length > MANY_DOTS)
const layerViews = computed(() => {
  const px = stack.value.xs.map((_, i) => xOf(i))
  return stack.value.layers.map((layer) => {
    const y0 = layer.points.map((p) => yScale.value(p.y0))
    const y1 = layer.points.map((p) => yScale.value(p.y1))
    const area = d3
      .area<number>()
      .x((i) => px[i])
      .y0((i) => y0[i])
      .y1((i) => y1[i])
      .curve(curveFactory.value)
    // 只有一期時畫成一段窄條；期數比像素多很多時，只畫看得出差別的
    const d = n.value === 1 ? `M${px[0] - 6},${y0[0]}H${px[0] + 6}V${y1[0]}H${px[0] - 6}Z` : (area(lineRows(px, y0, y1)) ?? '')
    const selected = onLayer.value?.key === layer.key
    return { key: layer.key, layer, d, color: colorOf(layer.key), selected, dim: !!onLayer.value && !selected }
  })
})

const selectedText = computed(() => {
  const l = selLayer.value
  if (!l) return ''
  const peak = peakShare(l)
  return t.value.selected(seriesLabel(l.key), pct(averageShare(l, stack.value.totals)), peak >= 0 ? labelText(stack.value.xs[peak]) : '—')
})

function tooltipAt(i: number): StackedAreaTooltip {
  const rows = [...stack.value.layers]
    .reverse()
    .map((l) => ({ key: l.key, label: seriesLabel(l.key), color: colorOf(l.key), value: l.points[i].value, share: l.points[i].share }))
  return { index: i, x: stack.value.xs[i], total: stack.value.totals[i], rows }
}
const tooltipData = computed(() => (cur.value === null ? null : tooltipAt(cur.value)))
const vTip = useTooltipFit()
/** 給螢幕閱讀器的表格 */
const { list: tableRows, note: tableNote } = useTableRows(() => stack.value.xs)
useKeepFocus()
const tooltipStyle = computed(() => {
  const d = tooltipData.value
  if (!d) return {}
  const top = maxOf(stack.value.layers.map((l) => l.points[d.index].y1))
  return tooltipPlacement(xOf(d.index), yScale.value(top), svgWidth.value, svgHeight.value)
})

function show(i: number): void {
  if (i < 0 || i >= n.value) return
  if (cur.value === i) return
  active.value = i
  const d = tooltipAt(i)
  liveText.value = t.value.periodText(labelText(d.x), withUnit(fmt(d.total)), d.rows.map((r) => `${r.label} ${pct(r.share)}`).join(t.value.listSeparator))
  emit('period-hover', d)
}
function clearHover(): void {
  if (active.value === null) return
  active.value = null
  emit('period-hover', null)
}
// 期數變少（或一時清空），停著的那一期不在了
watch(() => active.value !== null && cur.value === null, (gone) => gone && clearHover())
function indexAt(event: MouseEvent): number {
  const rect = containerRef.value?.getBoundingClientRect()
  const x = event.clientX - (rect?.left ?? 0)
  const i = n.value > 1 ? Math.round((x - M.value.l) / step.value) : 0
  return Math.max(0, Math.min(n.value - 1, i))
}
function onMove(event: MouseEvent): void {
  show(indexAt(event))
}

// === 選一段期間 ===
const rangeLocal = ref<[string, string] | null>(props.range)
// 🔧 比較內容：寫在 template 裡的陣列每次重繪都是新的，不能把使用者選的蓋掉
watch(
  () => JSON.stringify(props.range),
  () => (rangeLocal.value = props.range)
)
const { dragSpan, onPointerdown, consumeClick } = useSpanDrag({
  enabled: () => props.rangeSelectable && n.value > 1,
  indexAt,
  onSelect: (s) => setSpan(s),
})
const span = computed<[number, number] | null>(() => {
  if (!props.rangeSelectable) return null
  if (dragSpan.value) return dragSpan.value
  if (!rangeLocal.value) return null
  const [a, b] = rangeLocal.value.map((v) => stack.value.xs.indexOf(String(v)))
  // 🔧 資料改變後找不到頭尾時不畫（不要猜一個範圍）
  return a < 0 || b < 0 ? null : [Math.min(a, b), Math.max(a, b)]
})
const spanSummary = computed(() => (span.value ? stackSpanSummary(stack.value, span.value[0], span.value[1]) : null))
const spanView = computed(() => {
  if (!span.value) return null
  const [x0, x1] = span.value.map(xOf)
  const end = M.value.l + plotW.value
  return {
    edges: [x0, x1],
    shades: [
      { x: M.value.l, w: Math.max(0, x0 - M.value.l) },
      { x: x1, w: Math.max(0, end - x1) },
    ],
  }
})
/** 平均值的小數取到整段平均的三位有效數字，各系列用同一個精度才好互相比較 */
const fmtMean = (v: number) => {
  const m = spanSummary.value?.mean ?? 0
  if (!(m > 0)) return fmt(v)
  // 🔧 整數部分不能捨掉：平均 12,345 不寫成 12,300
  const unit = Math.min(1, 10 ** (Math.floor(Math.log10(m)) - 2))
  return fmt(Number((Math.round(v / unit) * unit).toPrecision(12)))
}
/** 帶正負號；四捨五入後是 0 就不寫符號 */
const signed = (v: number) => (fmtMean(Math.abs(v)) === fmt(0) ? fmt(0) : `${v > 0 ? '+' : '−'}${fmtMean(Math.abs(v))}`)
const spanText = computed(() => {
  const s = spanSummary.value
  if (!s || !span.value) return ''
  const [a, b] = span.value.map((i) => labelText(stack.value.xs[i]))
  const head = t.value.rangeText(a, b, s.periods, withUnit(fmt(s.total)), withUnit(fmtMean(s.mean)))
  return s.restMean === null ? head : `${head}${t.value.separator}${t.value.rangeRest(withUnit(fmtMean(s.restMean)))}`
})
const spanItems = computed(() =>
  (spanSummary.value?.items ?? []).map((it) => ({
    key: it.key,
    text: it.diff === null ? `${seriesLabel(it.key)} ${withUnit(fmtMean(it.mean))}` : t.value.rangeItem(seriesLabel(it.key), withUnit(fmtMean(it.mean)), signed(it.diff)),
  }))
)
function setRange(v: [string, string] | null): void {
  rangeLocal.value = v
  emit('update:range', v)
  liveText.value = v ? [spanText.value, ...spanItems.value.slice(0, 1).map((i) => i.text)].join(t.value.separator) : t.value.rangeCleared
}
function setSpan(s: [number, number]): void {
  setRange([stack.value.xs[s[0]], stack.value.xs[s[1]]])
}
/** Shift + ← → 的起點；沒按 Shift 移動後重新計算 */
let anchor: number | null = null

function toggleHidden(key: string): void {
  const next = new Set(hiddenSet.value)
  if (next.has(key)) next.delete(key)
  else {
    // 🔧 不能把最後一個顯示中的系列也藏起來
    if (visibleKeys.value.length <= 1 && visibleKeys.value.includes(key)) return
    next.add(key)
  }
  hiddenSet.value = next
  const list = allKeys.value.filter((k) => next.has(k))
  emit('update:hidden', list)
  liveText.value = t.value.toggled(seriesLabel(key), !next.has(key))
  if (next.has(key) && picked.value === key) setSelected(null)
}
function setSelected(k: string | null): void {
  keyAt.value = null
  picked.value = k
  if (k === null) liveText.value = t.value.cleared
}
function onLayerClick(key: string): void {
  // 拖曳結束時的 click 不算選取
  if (!consumeClick()) toggleSelect(key)
}
function toggleSelect(key: string): void {
  emit('series-click', key)
  const was = selLayer.value?.key === key
  picked.value = was ? null : key
  liveText.value = `${seriesLabel(key)}${t.value.separator}${was ? t.value.unselected : t.value.isSelected}`
}

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  if (!n.value) return
  const k = event.key
  if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Home' || k === 'End') {
    event.preventDefault()
    const c = cur.value
    let next: number
    if (k === 'Home') next = 0
    else if (k === 'End') next = n.value - 1
    else if (c === null) next = k === 'ArrowLeft' ? n.value - 1 : 0
    else next = Math.min(n.value - 1, Math.max(0, c + (k === 'ArrowLeft' ? -1 : 1)))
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
  if (k === 'ArrowUp' || k === 'ArrowDown') {
    event.preventDefault()
    const keys = stack.value.layers.map((l) => l.key)
    if (!keys.length) return
    const ci = onLayer.value ? keys.indexOf(onLayer.value.key) : -1
    // ↑ 往上一層（畫面上方）
    const ni = ci < 0 ? (k === 'ArrowUp' ? keys.length - 1 : 0) : (ci + (k === 'ArrowUp' ? 1 : -1) + keys.length) % keys.length
    keyAt.value = keys[ni]
    picked.value = keys[ni]
    liveText.value = `${seriesLabel(keys[ni])}${t.value.separator}${t.value.isSelected}`
    return
  }
  if ((k === 'Enter' || k === ' ') && onLayer.value) {
    // 等同點一下這個系列；選取由 ↑ ↓ 決定，按了不會取消
    event.preventDefault()
    emit('series-click', onLayer.value.key)
    return
  }
  if (k === 'Escape') {
    if (tooltipVisible.value) clearHover()
    else if (span.value) setRange(null)
    else if (selLayer.value) setSelected(null)
    else if (keyAt.value !== null) keyAt.value = null
    else return
    event.preventDefault()
  }
}
function onBlur(): void {
  clearHover()
  keyAt.value = null
}

const ariaLabel = computed(() => {
  const name = props.title || t.value.title
  const modeText = modeLocal.value === 'percent' ? t.value.modePercent : modeLocal.value === 'stream' ? t.value.modeStream : t.value.modeAbsolute
  return `${t.value.summary(name, n.value, stack.value.layers.length, modeText)}${t.value.keyHint}${props.rangeSelectable ? t.value.rangeKeyHint : ''}`
})

defineExpose({
  /** 目前的堆疊結果（只含顯示中的系列） */
  stack: () => stack.value,
  /** 切換顯示方式 */
  setMode,
  /** 指定最底層的系列；null 還原 */
  setBase,
  /** 指定一段期間 [起, 迄]；null 取消 */
  setRange,
  /** 選取的一段與其他期的比較；沒有選時為 null */
  rangeSummary: () => spanSummary.value,
})
</script>

<style scoped>
.sa-svg {
  overflow: visible;
  outline: none;
}

.sa-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

/* 左右拖曳選一段；上下滑動仍可捲頁 */
.sa-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .sa-link:hover {
    text-decoration: underline;
  }
}

.sa-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
