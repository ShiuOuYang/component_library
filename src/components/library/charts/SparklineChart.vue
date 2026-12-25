<template>
  <div ref="containerRef" class="sparkline-chart" :style="containerStyle">
    <svg
      ref="svgRef"
      :width="effectiveWidth"
      :height="effectiveHeight"
      role="img"
      :aria-label="ariaSummary"
      :tabindex="keyboard ? 0 : undefined"
      :aria-description="keyboard ? i18n.sparkline.keyHint : undefined"
      :class="{ 'is-clickable': clickable }"
      @mousemove="onMove"
      @mouseleave="clearHover"
      @click="onClick"
      @keydown="onKeydown"
      @blur="clearHover"
    >
      <!-- 參考線（例如目標值）：髮絲線 -->
      <line
        v-if="referenceY !== null"
        class="spark-reference"
        :x1="margin.left" :x2="effectiveWidth - margin.right" :y1="referenceY" :y2="referenceY"
      />

      <template v-if="type === 'bar'">
        <rect
          v-for="b in bars"
          :key="b.index"
          class="spark-bar"
          :x="b.x" :y="b.y" :width="b.w" :height="b.h"
          :style="{ fill: b.accent ? accentFill : lineColor }"
          :class="{ 'is-hovered': hoverIndex === b.index }"
        />
      </template>
      <template v-else>
        <path v-if="type === 'area' && areaPath" class="spark-area" :d="areaPath" :style="{ fill: lineColor }" />
        <path v-if="linePath" class="spark-line" :d="linePath" :style="{ stroke: lineColor }" />
        <!-- 最高、最低點 -->
        <circle
          v-for="p in minMaxPoints"
          :key="`mm-${p.index}`"
          class="spark-dot is-minmax"
          :cx="p.x" :cy="p.y" r="2.5"
          :style="{ fill: lineColor }"
        />
        <!-- 最新一點用強調色：這一期才是重點 -->
        <circle
          v-if="showLastPoint && lastPoint"
          class="spark-dot is-last"
          :cx="lastPoint.x" :cy="lastPoint.y" r="4"
          :style="{ fill: accentFill }"
        />
      </template>

      <!-- 與選取點比較：兩點之間的區間 -->
      <rect
        v-if="compareBand"
        class="spark-compare"
        data-compare-band
        :x="compareBand.x" :width="compareBand.w"
        :y="margin.top" :height="Math.max(0, effectiveHeight - margin.top - margin.bottom)"
        aria-hidden="true"
      />

      <!-- 選取點：外圈 -->
      <circle
        v-if="selectedPoint"
        class="spark-selected"
        data-selected-point
        :cx="selectedPoint.x" :cy="selectedPoint.y" r="5"
        aria-hidden="true"
      />

      <!-- 滑鼠：垂直髮絲線對到最近的一點 -->
      <g v-if="hoverPoint" class="spark-hover" aria-hidden="true">
        <line :x1="hoverPoint.x" :x2="hoverPoint.x" :y1="margin.top" :y2="effectiveHeight - margin.bottom" />
        <circle v-if="type !== 'bar'" :cx="hoverPoint.x" :cy="hoverPoint.y" r="4" :style="{ fill: accentFill }" />
      </g>
    </svg>

    <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
      <div
        v-if="tooltipVisible && tooltipData && enableTooltip"
        v-tip.outside
        class="spark-tooltip pointer-events-none absolute z-30 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2 py-1 text-xs shadow-lg"
        role="tooltip"
        :style="tooltipStyle"
        data-tooltip
        data-export-ignore
      >
        <span class="font-semibold text-content-primary">{{ tooltipData.valueText }}</span>
        <span v-if="tooltipData.label" class="ml-1.5 text-content-secondary">{{ tooltipData.label }}</span>
        <div v-if="tooltipData.compare" class="tabular-nums" data-tooltip-compare :style="{ color: deltaColor(tooltipData.compare.delta) }">
          {{ i18n.sparkline.vsSelected(tooltipData.compare.label || `#${tooltipData.compare.index + 1}`, deltaText(tooltipData.compare.delta, tooltipData.compare.deltaPct)) }}
        </div>
        <div v-else-if="tooltipData.delta !== null" class="tabular-nums" data-tooltip-delta :style="{ color: deltaColor(tooltipData.delta) }">
          {{ i18n.sparkline.vsPrev(deltaText(tooltipData.delta, tooltipData.deltaPct)) }}
        </div>
      </div>
    </slot>
    <p v-if="keyboard || clickable" class="sr-only" aria-live="polite">{{ announce }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, toRaw, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useFollowItem } from './composables/useFollowItem'
import { useLiveTooltip } from './composables/useLiveTooltip'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { numberText } from './utils/numberText'
import { lineRows } from './utils/thin'
import { rowMark } from './utils/trackItems'
import { maxOf, minOf } from './utils/extent'

/**
 * SparklineChart —— 迷你趨勢線（放在 KPI 數字旁邊）
 *
 * - 線、面積或長條三種；沒有軸，只看走勢
 * - 走勢用淡化色，最新一點用強調色（這一期才是重點）
 * - 可標出最高／最低點、目標參考線
 * - 滑鼠移動時，垂直線對到最近的一點並顯示數值
 * - 資料可以是數字陣列，或物件陣列（valueField / labelField）；null 會斷開線段
 * - 提示框附上與前一點的差異；點一下選取某一點（v-model:selected），再滑過其他點就和它比較
 * - keyboard 開啟時可用 ←→ 逐點、Home / End、Enter 選取、Esc 清除
 */

/** 一個點的事件 payload */
export interface SparklinePoint {
  index: number
  value: number | null
  /** labelField 的值（例如日期） */
  label: string
  datum: unknown
}

export interface SparklineTooltip extends SparklinePoint {
  valueText: string
  /** 與前一個有值的點相差多少（沒有前一點時為 null） */
  delta: number | null
  /** 相對前一點的變化比例（前一點為 0 時為 null） */
  deltaPct: number | null
  /** 有選取點、且滑過的是另一點時：與選取點的比較 */
  compare: { index: number; label: string; delta: number; deltaPct: number | null } | null
}

interface SparklineChartProps {
  // === 基礎配置 ===
  width?: number
  height?: number
  /** 跟著容器大小調整（容器需有寬高） */
  autoResize?: boolean
  debounceDelay?: number
  /** 預留給端點圓點的空間 */
  margin?: { top: number; right: number; bottom: number; left: number }

  // === 數據配置 ===
  /** 數字陣列，或物件陣列（用 valueField / labelField 取值） */
  data: Array<number | null | Record<string, unknown>>

  // === 欄位映射（支援任意資料結構）===
  valueField?: string
  /** 提示框顯示的標籤（例如日期） */
  labelField?: string

  // === 圖表類型 ===
  type?: 'line' | 'area' | 'bar'

  // === 軸配置 ===
  /** 數值範圍；未指定時依資料（長條圖一定含 0） */
  yDomain?: [number, number] | null

  // === 視覺配置 ===
  /** 用在讀螢幕的摘要（畫面上不顯示） */
  title?: string
  /** 走勢的顏色；未指定時用淡化色 */
  color?: string | null
  /** 最新一點（或最後一根長條）的顏色；未指定時用類別色第 1 號 */
  accentColor?: string | null
  showLastPoint?: boolean
  /** 標出最高與最低點 */
  showMinMax?: boolean
  /** 參考線（例如目標值） */
  referenceValue?: number | null
  valueFormat?: ((value: number) => string) | null

  // === 互動配置 ===
  enableTooltip?: boolean
  /** 可用 Tab 聚焦並用方向鍵逐點查看（KPI 卡片裡一排迷你圖時預設關閉，避免一堆停駐點） */
  keyboard?: boolean
  /** 選取的點（索引；可用 v-model:selected） */
  selected?: number | null
  /** 點擊（或 Enter）選取點；預設關閉，KPI 卡片裡的迷你圖不會突然變成可點 */
  selectable?: boolean
  /** 數值越大越好（決定差異的紅綠）；null 時不上色 */
  higherIsBetter?: boolean | null
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const props = withDefaults(defineProps<SparklineChartProps>(), {
  width: 120,
  height: 32,
  autoResize: false,
  debounceDelay: 150,
  margin: () => ({ top: 6, right: 6, bottom: 6, left: 2 }),
  valueField: 'value',
  labelField: 'label',
  type: 'line',
  yDomain: null,
  title: '',
  color: null,
  accentColor: null,
  showLastPoint: true,
  showMinMax: false,
  referenceValue: null,
  valueFormat: null,
  enableTooltip: true,
  keyboard: false,
  selected: null,
  selectable: false,
  higherIsBetter: null,
})

const emit = defineEmits<{
  'chart-ready': [payload: { width: number; height: number }]
  'chart-resize': [payload: { width: number; height: number }]
  'point-hover': [payload: SparklinePoint]
  'tooltip-show': [payload: SparklineTooltip]
  'tooltip-hide': []
  'point-click': [payload: SparklinePoint]
  'update:selected': [index: number | null]
}>()

const containerRef = ref<HTMLDivElement | null>(null)
const svgRef = ref<SVGSVGElement | null>(null)
const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (size) => emit('chart-resize', size))
useTouchHover(containerRef, { clear: clearHover, data: () => props.data })

const containerStyle = computed(() =>
  props.autoResize ? { width: '100%', height: '100%' } : { width: `${props.width}px`, height: `${props.height}px` }
)

const lineColor = computed(() => props.color || chartPalette.deemphasis)
const accentFill = computed(() => props.accentColor || chartPalette.primary)

// === 資料 ===

const points = computed<SparklinePoint[]>(() =>
  (props.data ?? []).map((d, index) => {
    const isObject = d !== null && typeof d === 'object'
    const raw = isObject ? (d as Record<string, unknown>)[props.valueField] : d
    const n = raw === null || raw === undefined || raw === '' ? NaN : Number(raw)
    const label = isObject ? String((d as Record<string, unknown>)[props.labelField] ?? '') : ''
    return { index, value: Number.isFinite(n) ? n : null, label, datum: isObject ? toRaw(d) : d }
  })
)

const values = computed(() => points.value.map((p) => p.value).filter((v): v is number => v !== null))

const domain = computed<[number, number]>(() => {
  if (props.yDomain) return props.yDomain
  const vs = values.value
  if (!vs.length) return [0, 1]
  let lo = minOf(vs)
  let hi = maxOf(vs)
  if (props.referenceValue !== null && Number.isFinite(props.referenceValue)) {
    lo = Math.min(lo, props.referenceValue)
    hi = Math.max(hi, props.referenceValue)
  }
  // 長條要從 0 長出來，否則長短會騙人
  if (props.type === 'bar') {
    lo = Math.min(0, lo)
    hi = Math.max(0, hi)
  }
  // 🔧 全部同一個值：上下各留一點，線才會在中間而不是貼邊
  if (lo === hi) return lo === 0 ? [-1, 1] : [lo - Math.abs(lo) * 0.1, hi + Math.abs(hi) * 0.1]
  return [lo, hi]
})

const xScale = computed(() => {
  const n = points.value.length
  const m = props.margin
  if (props.type === 'bar') {
    return d3.scaleBand<number>().domain(d3.range(n)).range([m.left, effectiveWidth.value - m.right]).paddingInner(0.25)
  }
  return d3.scalePoint<number>().domain(d3.range(n)).range([m.left, effectiveWidth.value - m.right])
})

const yScale = computed(() =>
  d3.scaleLinear().domain(domain.value).range([effectiveHeight.value - props.margin.bottom, props.margin.top])
)

function xOf(i: number): number {
  const xs = xScale.value
  const x = xs(i) ?? 0
  return props.type === 'bar' ? x + (xs as d3.ScaleBand<number>).bandwidth() / 2 : x
}

/** ✅ 幾萬個點擠在一百多個像素裡：只畫看得出來的 */
const drawn = computed(() =>
  lineRows(
    points.value.map((p) => xOf(p.index)),
    points.value.map((p) => (p.value === null ? NaN : yScale.value(p.value))),
  ).map((i) => points.value[i]),
)

const linePath = computed(() => {
  if (values.value.length < 1) return ''
  const line = d3
    .line<SparklinePoint>()
    .defined((p) => p.value !== null)
    .x((p) => xOf(p.index))
    .y((p) => yScale.value(p.value as number))
  return line(drawn.value) ?? ''
})

const areaPath = computed(() => {
  if (values.value.length < 2) return ''
  const base = yScale.value(Math.max(domain.value[0], Math.min(0, domain.value[1])))
  const area = d3
    .area<SparklinePoint>()
    .defined((p) => p.value !== null)
    .x((p) => xOf(p.index))
    .y0(base)
    .y1((p) => yScale.value(p.value as number))
  return area(drawn.value) ?? ''
})

const lastIndex = computed(() => {
  for (let i = points.value.length - 1; i >= 0; i--) if (points.value[i].value !== null) return i
  return -1
})

const lastPoint = computed(() => {
  const i = lastIndex.value
  return i < 0 ? null : { x: xOf(i), y: yScale.value(points.value[i].value as number) }
})

const minMaxPoints = computed(() => {
  if (!props.showMinMax || values.value.length < 2) return []
  const vs = points.value.filter((p) => p.value !== null)
  const min = vs.reduce((a, b) => ((b.value as number) < (a.value as number) ? b : a))
  const max = vs.reduce((a, b) => ((b.value as number) > (a.value as number) ? b : a))
  return [min, max]
    .filter((p, i, arr) => arr.indexOf(p) === i && p.index !== lastIndex.value)
    .map((p) => ({ index: p.index, x: xOf(p.index), y: yScale.value(p.value as number) }))
})

const bars = computed(() => {
  if (props.type !== 'bar') return []
  const xs = xScale.value as d3.ScaleBand<number>
  const ys = yScale.value
  const zero = ys(Math.max(domain.value[0], Math.min(0, domain.value[1])))
  return drawn.value
    .filter((p) => p.value !== null)
    .map((p) => {
      const y = ys(p.value as number)
      return {
        index: p.index,
        x: xs(p.index) ?? 0,
        w: Math.max(1, xs.bandwidth()),
        y: Math.min(y, zero),
        h: Math.max(1, Math.abs(zero - y)),
        accent: p.index === lastIndex.value && props.showLastPoint,
      }
    })
})

const referenceY = computed(() =>
  props.referenceValue !== null && Number.isFinite(props.referenceValue) ? yScale.value(props.referenceValue) : null
)

const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 6, 0, 6))

const ariaSummary = computed(() => {
  const l = i18n.value
  const name = props.title || l.sparkline.title
  const vs = values.value
  if (!vs.length) return l.chart.empty(name)
  const first = vs[0]
  const last = vs[vs.length - 1]
  return l.chart.titled(name, l.sparkline.summary(vs.length, fmt(first), fmt(last), fmt(maxOf(vs)), fmt(minOf(vs))))
})

// === 差異 ===

/** 前一個有值的點 */
function prevValued(i: number): SparklinePoint | null {
  for (let j = i - 1; j >= 0; j--) if (points.value[j].value !== null) return points.value[j]
  return null
}

const pctFormat = d3.format('+.1%')
function deltaText(delta: number, pct: number | null): string {
  const sign = delta > 0 ? '+' : delta < 0 ? '\u2212' : '\u00b1'
  const base = `${sign}${fmt(Math.abs(delta))}`
  if (pct === null) return base
  return `${base} (${pctFormat(pct).replace('-', '\u2212')})`
}
function deltaColor(delta: number): string | undefined {
  if (props.higherIsBetter === null || delta === 0) return undefined
  return (delta > 0) === props.higherIsBetter ? chartTheme.success : chartTheme.danger
}
const ratio = (delta: number, base: number) => (base === 0 ? null : delta / Math.abs(base))

// === 選取 ===

const sel = ref<number | null>(props.selected)
watch(
  () => props.selected,
  (v) => {
    sel.value = v
  }
)
// 資料定時更新時跟著同一點：不然比較的基準會悄悄換成別的點
useFollowItem({
  items: () => points.value,
  id: (p) => p.label,
  mark: (p) => rowMark(p.datum),
  stay: true,
  state: sel,
  model: { name: 'selected', given: () => props.selected },
  moved: (i) => emit('update:selected', i),
})
const clickable = computed(() => props.selectable)
const selectedPoint = computed(() => {
  const i = sel.value
  const p = i === null ? null : points.value[i]
  if (!p || p.value === null) return null
  return { x: xOf(p.index), y: yScale.value(p.value) }
})
const announce = ref('')

function setSelected(i: number | null): void {
  if (sel.value === i) return
  sel.value = i
  emit('update:selected', i)
  const l = i18n.value.sparkline
  const p = i === null ? null : points.value[i]
  announce.value = p && p.value !== null ? l.selectedPoint(p.label || `#${p.index + 1}`, fmt(p.value)) : l.cleared
}

// === 滑鼠 ===

const hoverIndex = ref(-1)
const tooltipData = ref<SparklineTooltip | null>(null)
const tooltipVisible = ref(false)

const hoverPoint = computed(() => {
  const p = points.value[hoverIndex.value]
  if (!p || p.value === null) return null
  return { x: xOf(p.index), y: yScale.value(p.value) }
})

/** 選取點與滑過點之間的區間 */
const compareBand = computed(() => {
  const a = selectedPoint.value
  const b = hoverPoint.value
  if (!a || !b || sel.value === hoverIndex.value) return null
  return { x: Math.min(a.x, b.x), w: Math.abs(a.x - b.x) }
})

const vTip = useTooltipFit()
const tooltipStyle = computed(() => {
  const h = hoverPoint.value
  if (!h) return {}
  // 迷你圖很矮：提示框放在上方（v-tip.outside）
  const flip = h.x > effectiveWidth.value / 2
  return {
    bottom: `${effectiveHeight.value + 4}px`,
    left: flip ? undefined : `${Math.max(0, h.x - 12)}px`,
    right: flip ? `${Math.max(0, effectiveWidth.value - h.x - 12)}px` : undefined,
    '--tip-x': `${h.x}px`,
  }
})

/** 游標最近的一點（略過沒有值的點） */
function nearestIndex(x: number): number {
  const list = valuedIndices.value
  const k = d3.bisector(xOf).left(list, x)
  if (k === 0) return list[0] ?? -1
  return k < list.length && xOf(list[k]) - x < x - xOf(list[k - 1]) ? list[k] : list[k - 1]
}

/** 組出提示框資料（含與前一點、與選取點的差異） */
function tooltipFor(i: number): SparklineTooltip {
  const p = points.value[i]
  const v = p.value as number
  const prev = prevValued(i)
  const delta = prev ? v - (prev.value as number) : null
  const s = sel.value === null ? null : points.value[sel.value]
  const compare =
    s && s.value !== null && s.index !== i
      ? { index: s.index, label: s.label, delta: v - s.value, deltaPct: ratio(v - s.value, s.value) }
      : null
  return {
    ...p,
    valueText: fmt(v),
    delta,
    deltaPct: prev && delta !== null ? ratio(delta, prev.value as number) : null,
    compare,
  }
}

function showAt(i: number): void {
  if (i < 0 || i === hoverIndex.value) return
  hoverIndex.value = i
  const p = points.value[i]
  tooltipData.value = tooltipFor(i)
  tooltipVisible.value = true
  emit('point-hover', p)
  emit('tooltip-show', tooltipData.value)
}

function onMove(event: MouseEvent): void {
  if (!props.enableTooltip || !svgRef.value) return
  const [x] = d3.pointer(event, svgRef.value)
  showAt(nearestIndex(x))
}

function onClick(event: MouseEvent): void {
  if (!svgRef.value) return
  const [x] = d3.pointer(event, svgRef.value)
  const i = nearestIndex(x)
  if (i < 0) return
  emit('point-click', points.value[i])
  if (props.selectable) setSelected(sel.value === i ? null : i)
}

// 資料更新、選取改變（比較的對象換了）時重算
useLiveTooltip(tooltipData, tooltipVisible, () => (points.value[hoverIndex.value]?.value != null ? tooltipFor(hoverIndex.value) : null), clearHover)

/** 有值的點的索引 */
const valuedIndices = computed(() => points.value.filter((p) => p.value !== null).map((p) => p.index))

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  if (!props.keyboard) return
  const list = valuedIndices.value
  if (!list.length) return
  const pos = list.indexOf(hoverIndex.value >= 0 ? hoverIndex.value : (sel.value ?? -1))
  let next = -1
  if (event.key === 'ArrowRight') next = pos < 0 ? list[list.length - 1] : list[Math.min(list.length - 1, pos + 1)]
  else if (event.key === 'ArrowLeft') next = pos < 0 ? list[list.length - 1] : list[Math.max(0, pos - 1)]
  else if (event.key === 'Home') next = list[0]
  else if (event.key === 'End') next = list[list.length - 1]
  else if (event.key === 'Enter' || event.key === ' ') {
    if (hoverIndex.value < 0) return
    event.preventDefault()
    emit('point-click', points.value[hoverIndex.value])
    if (props.selectable) setSelected(sel.value === hoverIndex.value ? null : hoverIndex.value)
    return
  } else if (event.key === 'Escape') {
    if (hoverIndex.value >= 0) clearHover()
    else if (sel.value !== null) setSelected(null)
    else return
    event.preventDefault()
    return
  } else return
  event.preventDefault()
  // 鍵盤移動不受 enableTooltip 影響：讀螢幕靠 aria-live 報出數值
  const was = hoverIndex.value
  showAt(next)
  if (next !== was || !announce.value) {
    const t = tooltipFor(next)
    const l = i18n.value.sparkline
    const parts = [t.label, t.valueText]
    if (t.compare) parts.push(l.vsSelected(t.compare.label || `#${t.compare.index + 1}`, deltaText(t.compare.delta, t.compare.deltaPct)))
    else if (t.delta !== null) parts.push(l.vsPrev(deltaText(t.delta, t.deltaPct)))
    announce.value = parts.filter(Boolean).join(i18n.value.chart.listSeparator)
  }
}

function clearHover(): void {
  if (hoverIndex.value < 0) return
  hoverIndex.value = -1
  tooltipVisible.value = false
  emit('tooltip-hide')
}

onMounted(() => {
  emit('chart-ready', { width: effectiveWidth.value, height: effectiveHeight.value })
})

defineExpose({
  containerRef,
  /** 選取某一點（null 清除） */
  select: (i: number | null) => setSelected(i === null || points.value[i]?.value == null ? null : i),
})
</script>

<style scoped>
.sparkline-chart {
  position: relative;
  display: inline-block;
  vertical-align: middle;
}

.sparkline-chart svg {
  display: block;
  overflow: visible;
}

.spark-line {
  fill: none;
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-linecap: round;
}

/* 面積是同色的淡淡一層，不是飽和色塊 */
.spark-area {
  opacity: 0.1;
}

/* 圓點外圈：背景色的 2px 環，壓在線上也看得清楚 */
.spark-dot {
  stroke: rgb(var(--t-surface-primary));
  stroke-width: 2;
}

.spark-bar.is-hovered {
  opacity: 0.8;
}

.spark-reference {
  stroke: rgb(var(--t-stroke-medium));
  stroke-width: 1;
  stroke-dasharray: 3 2;
  shape-rendering: crispEdges;
}

.spark-hover line {
  stroke: rgb(var(--t-stroke-medium));
  stroke-width: 1;
  shape-rendering: crispEdges;
}

.sparkline-chart svg.is-clickable {
  cursor: pointer;
}

.sparkline-chart svg:focus {
  outline: none;
}

.sparkline-chart svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 2px;
}

.spark-compare {
  fill: rgb(var(--t-accent) / 0.1);
  pointer-events: none;
}

.spark-selected {
  fill: none;
  stroke: rgb(var(--t-content-primary));
  stroke-width: 1.5;
  pointer-events: none;
}

.spark-hover circle {
  stroke: rgb(var(--t-surface-primary));
  stroke-width: 2;
}
</style>
