<template>
  <div class="stacked-area-chart flex flex-col gap-2" :style="props.autoResize ? { width: '100%', height: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-content-secondary">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <!-- 圖例：點一下顯示 / 隱藏系列 -->
      <button
        v-for="s in legend"
        :key="s.key"
        type="button"
        class="inline-flex items-center gap-1 rounded px-1 hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        :class="s.visible ? 'text-content-primary' : 'text-content-tertiary line-through'"
        :aria-pressed="s.visible"
        :aria-label="t.toggle(s.label)"
        :data-legend-toggle="s.key"
        @click="toggleHidden(s.key)"
      >
        <span class="inline-block h-2.5 w-2.5 rounded-sm" :style="{ background: s.visible ? s.color : chartTheme.grid }" />{{ s.label }}
      </button>
      <span v-if="selLayer" class="inline-flex items-center gap-1 tabular-nums" data-selected-text>
        {{ selectedText }}
        <button
          type="button"
          class="rounded px-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          data-clear-selection
          @click="setSelected(null)"
        >{{ t.clear }}</button>
      </span>
    </div>

    <div ref="containerRef" class="relative min-h-0 flex-1" :style="props.autoResize ? undefined : { height: `${props.height}px` }">
      <p v-if="!stack.xs.length || !stack.layers.length" class="flex h-full items-center justify-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <svg
        v-else
        :width="svgWidth"
        :height="svgHeight"
        class="sa-svg block"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="clearHover"
        @mouseleave="clearHover"
      >
        <!-- 軸與格線（流線圖不畫刻度：上下位置沒有意義） -->
        <g aria-hidden="true">
          <g v-for="tk in yTicks" :key="tk.v">
            <line :x1="M.l" :x2="M.l + plotW" :y1="tk.y" :y2="tk.y" :style="{ stroke: chartTheme.grid }" stroke-width="1" shape-rendering="crispEdges" />
            <text :x="M.l - 6" :y="tk.y" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }" data-y-tick>{{ tk.label }}</text>
          </g>
          <text v-if="props.unit && props.mode === 'absolute'" :x="M.l - 6" :y="M.t - 14" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ props.unit }}</text>
          <text
            v-for="xt in xTicks"
            :key="xt.i"
            :x="xt.x"
            :y="M.t + plotH + 15"
            text-anchor="middle"
            font-size="10"
            :style="{ fill: chartTheme.textMuted }"
            data-x-tick
          >{{ xt.label }}</text>
        </g>

        <rect :x="M.l" :y="M.t" :width="plotW" :height="plotH" fill="transparent" data-hit @mousemove="onMove" />

        <!-- 面積：由下往上 -->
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
          @click="toggleSelect(lv.key)"
        />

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
            :class="r.key === selLayer?.key ? 'font-semibold text-content-primary' : 'text-content-secondary'"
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

    <div class="sr-only">
      <table>
        <caption>{{ t.tableCaption(props.title || t.title) }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.periodHeader }}</th>
            <th v-for="l in stack.layers" :key="l.key" scope="col">{{ seriesLabel(l.key) }}</th>
            <th scope="col">{{ t.total }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(x, i) in stack.xs" :key="i">
            <th scope="row">{{ labelText(x) }}</th>
            <td v-for="l in stack.layers" :key="l.key">{{ fmt(l.points[i].value) }}</td>
            <td>{{ fmt(stack.totals[i]) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { estimateTextWidth } from './utils/chartText'
import { averageShare, stackKeys, peakShare, stackSeries, type StackLayer, type StackMode } from './utils/stackedArea'
import { useLocale } from '../shared/config'

/**
 * StackedAreaChart —— 堆疊面積圖
 *
 * 每期一列、每個系列一欄（各不良類別的件數、各產品線的產量、各原因的停機時間），疊起來看總量與組成怎麼隨時間變化。
 *
 * - mode：absolute 直接疊加看總量、percent 換成佔比看組成、stream 以中線上下對稱（流線圖）看各系列起伏
 * - 點圖例顯示 / 隱藏系列（v-model:hidden），隱藏後其餘系列重新疊、佔比重新計算
 * - 點一塊面積強調該系列（v-model:selected），標題列寫出它的平均佔比與佔比最高的期
 * - 滑過顯示十字線與該期各系列的數值、佔比與合計；鍵盤 ← → 換期、↑ ↓ 換系列、Esc 依序關閉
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
  mode?: StackMode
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
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))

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
const stack = computed(() => stackSeries(props.data, { xField: props.xField, keys: visibleKeys.value, mode: props.mode }))

// === 文字與顏色 ===
const defaultFormat = d3.format(',~f')
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : defaultFormat(Number(v.toPrecision(4))))
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
const labelText = (x: string) => (props.labelFormat ? props.labelFormat(x) : x)
const seriesLabel = (k: string) => props.seriesLabels[k] ?? k
const pct = (v: number) => `${Math.round(v * 100)}%`
const palette = computed(() => (props.colors?.length ? props.colors : chartPalette.categorical))
/** 顏色依原始系列順序（隱藏某系列時其他系列不換色） */
const colorOf = (k: string) => palette.value[allKeys.value.indexOf(k)] ?? chartPalette.other

const legend = computed(() => allKeys.value.map((key) => ({ key, label: seriesLabel(key), color: colorOf(key), visible: visibleKeys.value.includes(key) })))

// === 版面 ===
const svgWidth = computed(() => Math.max(240, effectiveWidth.value))
const svgHeight = computed(() => Math.max(140, effectiveHeight.value))
const yTickValues = computed(() => {
  if (props.mode === 'stream') return []
  const s = d3.scaleLinear().domain(stack.value.domain).nice()
  return s.ticks(5)
})
const tickLabel = (v: number) => (props.mode === 'percent' ? `${Math.round(v * 100)}%` : fmt(v))
const M = computed(() => {
  const w = d3.max(yTickValues.value, (v) => estimateTextWidth(tickLabel(v), 10)) ?? 0
  return { l: Math.ceil(w) + 12, r: 12, t: props.unit && props.mode === 'absolute' ? 24 : 10, b: 22 }
})
const plotW = computed(() => Math.max(10, svgWidth.value - M.value.l - M.value.r))
const plotH = computed(() => Math.max(10, svgHeight.value - M.value.t - M.value.b))
const yScale = computed(() => {
  const s = d3.scaleLinear().domain(stack.value.domain).range([M.value.t + plotH.value, M.value.t])
  return props.mode === 'stream' ? s : s.nice()
})
const yTicks = computed(() => yTickValues.value.map((v) => ({ v, y: Math.round(yScale.value(v)) + 0.5, label: tickLabel(v) })))
const n = computed(() => stack.value.xs.length)
const step = computed(() => (n.value > 1 ? plotW.value / (n.value - 1) : 0))
const xOf = (i: number) => (n.value > 1 ? M.value.l + i * step.value : M.value.l + plotW.value / 2)
const xTicks = computed(() => {
  const xs = stack.value.xs
  const widest = d3.max(xs, (x) => estimateTextWidth(labelText(x), 10)) ?? 20
  const every = n.value > 1 ? Math.max(1, Math.ceil((widest + 10) / step.value)) : 1
  return xs.map((x, i) => ({ i, x: xOf(i), label: labelText(x) })).filter((x) => x.i % every === 0)
})

const curveFactory = computed(() => (props.curve === 'linear' ? d3.curveLinear : props.curve === 'step' ? d3.curveStepAfter : d3.curveMonotoneX))

// === 互動狀態 ===
const active = ref<number | null>(null)
const tooltipVisible = ref(false)
const liveText = ref('')
const cur = computed(() => (tooltipVisible.value && active.value !== null && active.value < n.value ? active.value : null))
const selLayer = computed<StackLayer | null>(() => (props.selected === null ? null : (stack.value.layers.find((l) => l.key === String(props.selected)) ?? null)))

const layerViews = computed(() => {
  const area = d3
    .area<{ y0: number; y1: number }>()
    .x((_, i) => xOf(i))
    .y0((p) => yScale.value(p.y0))
    .y1((p) => yScale.value(p.y1))
    .curve(curveFactory.value)
  return stack.value.layers.map((layer) => {
    // 只有一期時畫成一段窄條
    const pts = n.value === 1 ? [layer.points[0], layer.points[0]] : layer.points
    const d = n.value === 1 ? `M${xOf(0) - 6},${yScale.value(pts[0].y0)}H${xOf(0) + 6}V${yScale.value(pts[0].y1)}H${xOf(0) - 6}Z` : (area(pts) ?? '')
    const selected = selLayer.value?.key === layer.key
    return { key: layer.key, layer, d, color: colorOf(layer.key), selected, dim: !!selLayer.value && !selected }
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
const tooltipStyle = computed(() => {
  const d = tooltipData.value
  if (!d) return {}
  const top = Math.max(...stack.value.layers.map((l) => l.points[d.index].y1))
  return tooltipPlacement(xOf(d.index), yScale.value(top), svgWidth.value, svgHeight.value, 200, 40 + d.rows.length * 18)
})

function show(i: number): void {
  if (i < 0 || i >= n.value) return
  if (cur.value === i) return
  active.value = i
  tooltipVisible.value = true
  const d = tooltipAt(i)
  liveText.value = t.value.periodText(labelText(d.x), withUnit(fmt(d.total)), d.rows.map((r) => `${r.label} ${pct(r.share)}`).join(t.value.listSeparator))
  emit('period-hover', d)
}
function clearHover(): void {
  if (!tooltipVisible.value) return
  tooltipVisible.value = false
  emit('period-hover', null)
}
function onMove(event: MouseEvent): void {
  const svg = (event.currentTarget as SVGElement | null)?.ownerSVGElement
  const rect = svg?.getBoundingClientRect()
  const x = event.clientX - (rect?.left ?? 0)
  const i = n.value > 1 ? Math.round((x - M.value.l) / step.value) : 0
  show(Math.max(0, Math.min(n.value - 1, i)))
}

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
  if (next.has(key) && props.selected === key) setSelected(null)
}
function setSelected(k: string | null): void {
  emit('update:selected', k)
  if (k === null) liveText.value = t.value.cleared
}
function toggleSelect(key: string): void {
  emit('series-click', key)
  const was = selLayer.value?.key === key
  emit('update:selected', was ? null : key)
  liveText.value = `${seriesLabel(key)}${t.value.separator}${was ? t.value.unselected : t.value.isSelected}`
}

function onKeydown(event: KeyboardEvent): void {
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
    show(next)
    return
  }
  if (k === 'ArrowUp' || k === 'ArrowDown') {
    event.preventDefault()
    const keys = stack.value.layers.map((l) => l.key)
    if (!keys.length) return
    const ci = selLayer.value ? keys.indexOf(selLayer.value.key) : -1
    // ↑ 往上一層（畫面上方）
    const ni = ci < 0 ? (k === 'ArrowUp' ? keys.length - 1 : 0) : (ci + (k === 'ArrowUp' ? 1 : -1) + keys.length) % keys.length
    emit('update:selected', keys[ni])
    liveText.value = `${seriesLabel(keys[ni])}${t.value.separator}${t.value.isSelected}`
    return
  }
  if (k === 'Escape') {
    if (tooltipVisible.value) clearHover()
    else if (selLayer.value) setSelected(null)
  }
}

const ariaLabel = computed(() => {
  const name = props.title || t.value.title
  const modeText = props.mode === 'percent' ? t.value.modePercent : props.mode === 'stream' ? t.value.modeStream : t.value.modeAbsolute
  return `${t.value.summary(name, n.value, stack.value.layers.length, modeText)}${t.value.keyHint}`
})

defineExpose({
  /** 目前的堆疊結果（只含顯示中的系列） */
  stack: () => stack.value,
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
</style>
