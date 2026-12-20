<template>
  <div class="marginal-scatter-chart flex flex-col gap-2" :style="props.autoResize ? { width: '100%', height: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-content-secondary">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="rText" data-r>{{ rText }}</span>
      <span v-if="brushText" class="inline-flex items-center gap-1 text-content-primary" data-brush-text>
        {{ brushText }}
        <button type="button" class="ms-link" data-clear-brush @click="setBrush(null)">{{ t.clear }}</button>
      </span>
      <span v-if="selectedPoint" class="inline-flex items-center gap-1 text-content-primary" data-selected-text>
        {{ t.selected(selectedPoint.label, withUnitX(fmtX(selectedPoint.x)), withUnitY(fmtY(selectedPoint.y))) }}
        <button type="button" class="ms-link" data-clear-selection @click="setSelected(null)">{{ t.clear }}</button>
      </span>
    </div>
    <div v-if="groupKeys.length > 1" class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-content-secondary">
      <button
        v-for="(g, gi) in groupKeys"
        :key="g"
        type="button"
        class="inline-flex items-center gap-1 rounded px-1 hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        :class="activeGroup === g ? 'font-semibold text-content-primary' : ''"
        :style="{ opacity: activeGroup !== null && activeGroup !== g ? 0.5 : 1 }"
        :aria-pressed="activeGroup === g"
        :data-legend="g"
        @click="toggleGroup(g)"
      >
        <span class="inline-block h-2.5 w-2.5 rounded-full" :style="{ background: colorOf(gi) }" />{{ g }}
      </button>
    </div>

    <div ref="containerRef" class="relative min-h-0 flex-1" :style="props.autoResize ? undefined : { height: `${props.height}px` }">
      <p v-if="!points.length" class="flex h-full items-center justify-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <svg
        v-else
        :width="svgWidth"
        :height="svgHeight"
        class="ms-svg block select-none"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="clearHover"
        @mouseleave="onLeave"
      >
        <!-- 主圖格線與刻度 -->
        <g aria-hidden="true">
          <g v-for="tk in yTicks" :key="`y${tk.v}`">
            <line :x1="L.x0" :x2="L.x1" :y1="tk.y" :y2="tk.y" :style="{ stroke: chartTheme.grid }" shape-rendering="crispEdges" />
            <text :x="L.x0 - 6" :y="tk.y" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ tk.label }}</text>
          </g>
          <g v-for="tk in xTicks" :key="`x${tk.v}`">
            <line :x1="tk.x" :x2="tk.x" :y1="L.y0" :y2="L.y1" :style="{ stroke: chartTheme.grid }" shape-rendering="crispEdges" />
            <text :x="tk.x" :y="L.y1 + 15" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ tk.label }}</text>
          </g>
          <rect :x="L.x0" :y="L.y0" :width="L.x1 - L.x0" :height="L.y1 - L.y0" fill="none" :style="{ stroke: chartTheme.axis }" />
          <text :x="L.x1" :y="L.y1 + 30" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }" data-x-label>{{ xAxisText }}</text>
          <text :x="L.x0 - 6" :y="L.top - 6" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }" data-y-label>{{ yAxisText }}</text>
        </g>

        <!-- 上方：X 的邊際直方圖 -->
        <g data-margin="x">
          <g v-for="(b, k) in xBinViews" :key="`bx${k}`" class="cursor-pointer" :data-bin="`x-${k}`" @mouseenter="hoverBin = { axis: 'x', k }" @mouseleave="hoverBin = null" @click="brushBin('x', k)">
            <rect :x="b.x" :y="L.top" :width="b.w" :height="L.y0 - 4 - L.top" fill="transparent" />
            <rect :x="b.x + 0.5" :y="b.y" :width="Math.max(0, b.w - 1)" :height="b.h" :style="{ fill: brushPts ? chartPalette.deemphasis : chartPalette.primary }" :fill-opacity="brushPts ? 0.5 : isHoverBin('x', k) ? 0.9 : 0.55" />
            <rect v-if="brushPts && b.sh > 0" :x="b.x + 0.5" :y="b.sy" :width="Math.max(0, b.w - 1)" :height="b.sh" :style="{ fill: chartPalette.primary }" data-bin-selected />
          </g>
        </g>
        <!-- 右側：Y 的邊際直方圖 -->
        <g data-margin="y">
          <g v-for="(b, k) in yBinViews" :key="`by${k}`" class="cursor-pointer" :data-bin="`y-${k}`" @mouseenter="hoverBin = { axis: 'y', k }" @mouseleave="hoverBin = null" @click="brushBin('y', k)">
            <rect :x="L.x1 + 4" :y="b.y" :width="L.right - L.x1 - 4" :height="b.h" fill="transparent" />
            <rect :x="L.x1 + 4" :y="b.y + 0.5" :width="b.w" :height="Math.max(0, b.h - 1)" :style="{ fill: brushPts ? chartPalette.deemphasis : chartPalette.primary }" :fill-opacity="brushPts ? 0.5 : isHoverBin('y', k) ? 0.9 : 0.55" />
            <rect v-if="brushPts && b.sw > 0" :x="L.x1 + 4" :y="b.y + 0.5" :width="b.sw" :height="Math.max(0, b.h - 1)" :style="{ fill: chartPalette.primary }" data-bin-selected />
          </g>
        </g>

        <!-- 迴歸線 -->
        <line v-if="regLine" :x1="regLine.x1" :x2="regLine.x2" :y1="regLine.y1" :y2="regLine.y2" :style="{ stroke: chartTheme.text }" stroke-width="1.25" stroke-dasharray="5 3" pointer-events="none" data-regression />

        <rect :x="L.x0" :y="L.y0" :width="L.x1 - L.x0" :height="L.y1 - L.y0" fill="transparent" class="cursor-crosshair" data-hit @mousedown="onDown" @mousemove="onMove" />

        <!-- 點 -->
        <g pointer-events="none">
          <circle
            v-for="pv in pointViews"
            :key="pv.p.index"
            :cx="pv.x"
            :cy="pv.y"
            :r="pv.selected ? 6 : pv.hover ? 5.5 : 3.5"
            :style="{ fill: pv.color, stroke: pv.selected ? chartTheme.text : chartTheme.surface }"
            :stroke-width="pv.selected ? 2 : 0.75"
            :fill-opacity="pv.dim ? 0.15 : 0.85"
            :data-point="pv.p.index"
            :data-in-brush="pv.inBrush ? '' : undefined"
          />
        </g>

        <!-- 框選範圍 -->
        <rect
          v-if="brushView"
          :x="brushView.x"
          :y="brushView.y"
          :width="brushView.w"
          :height="brushView.h"
          :style="{ fill: chartPalette.primary, stroke: chartPalette.primary }"
          fill-opacity="0.08"
          stroke-dasharray="4 3"
          pointer-events="none"
          data-brush
        />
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
          <template v-if="tooltipData.kind === 'point'">
            <div class="font-semibold text-content-primary">{{ tooltipData.point.label }}<span v-if="tooltipData.point.group" class="ml-1 font-normal text-content-tertiary">{{ tooltipData.point.group }}</span></div>
            <div class="tabular-nums text-content-secondary">{{ xName }} {{ withUnitX(fmtX(tooltipData.point.x)) }}</div>
            <div class="tabular-nums text-content-secondary">{{ yName }} {{ withUnitY(fmtY(tooltipData.point.y)) }}</div>
          </template>
          <template v-else>
            <div class="font-semibold text-content-primary">{{ binLabel(tooltipData.axis, tooltipData.bin) }}</div>
            <div v-if="brushPts" class="tabular-nums text-content-secondary">{{ t.binSelected(tooltipData.bin.selected) }}</div>
          </template>
        </div>
      </slot>
    </div>

    <div class="sr-only">
      <table>
        <caption>{{ t.tableCaption(props.title || t.title) }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.variable }}</th>
            <th scope="col">{{ t.mean }}</th>
            <th scope="col">{{ t.sd }}</th>
            <th scope="col">{{ t.min }}</th>
            <th scope="col">{{ t.max }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in summaryRows" :key="row.name">
            <th scope="row">{{ row.name }}</th>
            <td>{{ row.mean }}</td>
            <td>{{ row.sd }}</td>
            <td>{{ row.min }}</td>
            <td>{{ row.max }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { estimateTextWidth } from './utils/chartText'
import { correlationPValue, pearson } from './utils/correlation'
import { inBrush, marginalBins, marginalFit, marginalPoints, type BrushRange, type MarginalBin, type MarginalPoint } from './utils/marginalScatter'
import { useLocale } from '../shared/config'

/**
 * MarginalScatterChart —— 邊際分布散佈圖
 *
 * 中間是兩個變數的散佈圖，上方與右側是各自的直方圖。在散佈圖上拖曳框選一塊範圍，兩側直方圖會標出框選的點落在哪裡，
 * 標題列寫出框選點數、平均與相關係數；滑過直方圖的一箱會強調那一箱的點，點一下就把那一箱設成框選範圍。
 * 常用來看兩個製程參數的關係，以及「某一區的不良是不是集中在另一個參數的某個範圍」。
 */
export type MarginalTooltip = { kind: 'point'; point: MarginalPoint } | { kind: 'bin'; axis: 'x' | 'y'; bin: MarginalBin }
export interface MarginalScatterChartProps {
  /** 每列一個樣品，例如 { lot: 'L01', temp: 182, thickness: 1.24 } */
  data: Record<string, unknown>[]
  xField?: string
  yField?: string
  labelField?: string
  /** 分組上色；兩組以上時顯示圖例 */
  groupField?: string
  /** 直方圖的箱數 */
  bins?: number
  xLabel?: string
  yLabel?: string
  xUnit?: string
  yUnit?: string
  /** 最小平方迴歸線 */
  showRegression?: boolean
  /** 框選範圍（v-model:brush） */
  brush?: BrushRange | null
  /** 選取的點（資料列索引，v-model:selected） */
  selected?: number | null
  colors?: string[] | null
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  xFormat?: ((value: number) => string) | null
  yFormat?: ((value: number) => string) | null
  enableTooltip?: boolean
  emptyText?: string
}

const props = withDefaults(defineProps<MarginalScatterChartProps>(), {
  xField: 'x',
  yField: 'y',
  labelField: '',
  groupField: '',
  bins: 16,
  xLabel: '',
  yLabel: '',
  xUnit: '',
  yUnit: '',
  showRegression: true,
  brush: null,
  selected: null,
  colors: null,
  width: 640,
  height: 480,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  xFormat: null,
  yFormat: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'point-hover', point: MarginalPoint | null): void
  (e: 'point-click', point: MarginalPoint): void
  (e: 'group-click', group: string): void
  (e: 'update:selected', index: number | null): void
  (e: 'update:brush', range: BrushRange | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
const i18n = useLocale()
const t = computed(() => i18n.value.marginalScatter)

// === 資料 ===
const points = computed(() => marginalPoints(props.data, { xField: props.xField, yField: props.yField, labelField: props.labelField, groupField: props.groupField }))
const groupKeys = computed(() => {
  const list: string[] = []
  for (const p of points.value) if (p.group && !list.includes(p.group)) list.push(p.group)
  return list
})
const palette = computed(() => (props.colors?.length ? props.colors : chartPalette.categorical))
const colorOf = (i: number) => palette.value[i % palette.value.length] ?? chartPalette.other
const pointColor = (p: MarginalPoint) => colorOf(Math.max(0, groupKeys.value.indexOf(p.group)))

// === 文字 ===
const defaultFormat = d3.format(',~f')
const minus = (s: string) => s.replace(/^-/, '−')
const fmtX = (v: number) => minus(props.xFormat ? props.xFormat(v) : defaultFormat(Number(v.toPrecision(4))))
const fmtY = (v: number) => minus(props.yFormat ? props.yFormat(v) : defaultFormat(Number(v.toPrecision(4))))
const withUnitX = (s: string) => (props.xUnit ? `${s} ${props.xUnit}` : s)
const withUnitY = (s: string) => (props.yUnit ? `${s} ${props.yUnit}` : s)
const xName = computed(() => props.xLabel || 'X')
const yName = computed(() => props.yLabel || 'Y')
const xAxisText = computed(() => (props.xUnit ? t.value.axisUnit(xName.value, props.xUnit) : xName.value))
const yAxisText = computed(() => (props.yUnit ? t.value.axisUnit(yName.value, props.yUnit) : yName.value))
const rFmt = (r: number) => minus(r.toFixed(2))
const pText = (p: number) => (p < 0.001 ? '< 0.001' : `= ${p.toFixed(3)}`)
const pct = (v: number) => `${Math.round(v * 100)}%`

// === 群組強調 ===
const activeGroup = ref<string | null>(null)
watch(groupKeys, (gs) => {
  if (activeGroup.value !== null && !gs.includes(activeGroup.value)) activeGroup.value = null
})
function toggleGroup(g: string): void {
  emit('group-click', g)
  activeGroup.value = activeGroup.value === g ? null : g
}

// === 統計 ===
const r = computed(() => pearson(points.value.map((p) => p.x), points.value.map((p) => p.y)))
const fit = computed(() => marginalFit(points.value))
const rText = computed(() => {
  const v = r.value
  if (v === null) return ''
  const p = correlationPValue(v, points.value.length)
  return t.value.r(rFmt(v), p === null ? '—' : pText(p), points.value.length)
})
const summaryRows = computed(() => {
  const row = (name: string, vs: number[], f: (v: number) => string) => ({
    name,
    mean: f(d3.mean(vs) ?? 0),
    sd: vs.length > 1 ? f(d3.deviation(vs) ?? 0) : '—',
    min: f(d3.min(vs) ?? 0),
    max: f(d3.max(vs) ?? 0),
  })
  return [row(xName.value, points.value.map((p) => p.x), fmtX), row(yName.value, points.value.map((p) => p.y), fmtY)]
})

// === 版面 ===
const svgWidth = computed(() => Math.max(260, effectiveWidth.value))
const svgHeight = computed(() => Math.max(220, effectiveHeight.value))
const extent = (vs: number[]): [number, number] => {
  let lo = d3.min(vs) ?? 0
  let hi = d3.max(vs) ?? 1
  if (lo === hi) {
    lo -= Math.abs(lo) * 0.1 || 1
    hi += Math.abs(hi) * 0.1 || 1
  }
  return d3.scaleLinear().domain([lo, hi]).nice().domain() as [number, number]
}
const xDomain = computed(() => extent(points.value.map((p) => p.x)))
const yDomain = computed(() => extent(points.value.map((p) => p.y)))
const yTickValues = computed(() => d3.scaleLinear().domain(yDomain.value).ticks(Math.max(2, Math.min(8, Math.floor(svgHeight.value / 70)))))
/** 版面：主圖 [x0, x1] × [y0, y1]；上方直方圖從 top 到 y0，右側從 x1 到 right */
const L = computed(() => {
  const yw = d3.max(yTickValues.value, (v) => estimateTextWidth(fmtY(v), 10)) ?? 20
  const x0 = Math.ceil(Math.max(yw, estimateTextWidth(yAxisText.value, 10) - 6)) + 12
  const right = svgWidth.value - 6
  const margin = Math.max(36, Math.min(80, Math.min(svgWidth.value, svgHeight.value) * 0.16))
  const x1 = right - margin
  const top = 18
  const y0 = top + margin
  const y1 = svgHeight.value - 36
  return { x0, x1: Math.max(x0 + 20, x1), y0, y1: Math.max(y0 + 20, y1), top, right }
})
const xs = computed(() => d3.scaleLinear().domain(xDomain.value).range([L.value.x0, L.value.x1]))
const ys = computed(() => d3.scaleLinear().domain(yDomain.value).range([L.value.y1, L.value.y0]))
const xTicks = computed(() => xs.value.ticks(Math.max(2, Math.min(8, Math.floor((L.value.x1 - L.value.x0) / 70)))).map((v) => ({ v, x: xs.value(v), label: fmtX(v) })))
const yTicks = computed(() => yTickValues.value.map((v) => ({ v, y: Math.round(ys.value(v)) + 0.5, label: fmtY(v) })))

// === 框選 ===
const brushState = ref<BrushRange | null>(props.brush)
watch(
  () => props.brush,
  (v) => {
    brushState.value = v
  }
)
const brushPts = computed(() => (brushState.value ? points.value.filter((p) => inBrush(p, brushState.value)) : null))
const brushSet = computed(() => new Set((brushPts.value ?? []).map((p) => p.index)))
const brushText = computed(() => {
  const ps = brushPts.value
  if (!ps) return ''
  if (!ps.length) return t.value.brushEmpty
  const rr = pearson(ps.map((p) => p.x), ps.map((p) => p.y))
  return t.value.brush(ps.length, pct(ps.length / points.value.length), withUnitX(fmtX(d3.mean(ps, (p) => p.x) ?? 0)), withUnitY(fmtY(d3.mean(ps, (p) => p.y) ?? 0)), rr === null ? '' : rFmt(rr))
})
const brushView = computed(() => {
  const b = drag.value ? { x: [drag.value.x0, drag.value.x1], y: [drag.value.y0, drag.value.y1] } : brushState.value ? { x: brushState.value.x.map((v) => xs.value(v)), y: brushState.value.y.map((v) => ys.value(v)) } : null
  if (!b) return null
  const clampX = (v: number) => Math.max(L.value.x0, Math.min(L.value.x1, v))
  const clampY = (v: number) => Math.max(L.value.y0, Math.min(L.value.y1, v))
  const xa = clampX(Math.min(b.x[0], b.x[1]))
  const xb = clampX(Math.max(b.x[0], b.x[1]))
  const ya = clampY(Math.min(b.y[0], b.y[1]))
  const yb = clampY(Math.max(b.y[0], b.y[1]))
  return { x: xa, y: ya, w: xb - xa, h: yb - ya }
})
function setBrush(b: BrushRange | null): void {
  brushState.value = b
  emit('update:brush', b)
  liveText.value = b === null ? t.value.cleared : brushText.value
}
/** 點一箱：把那一箱設成框選範圍（另一軸取全部） */
function brushBin(axis: 'x' | 'y', k: number): void {
  const list = axis === 'x' ? xBins.value : yBins.value
  const b = list[k]
  if (!b) return
  // 🔧 分箱是左閉右開（最後一箱含右端），框選含邊界：右端往內縮一點，框到的點數才會和這一箱相同
  const hi = k === list.length - 1 ? b.x1 : b.x1 - (b.x1 - b.x0) * 1e-9
  setBrush(axis === 'x' ? { x: [b.x0, hi], y: [...yDomain.value] } : { x: [...xDomain.value], y: [b.x0, hi] })
}

// === 邊際直方圖 ===
const edgesOf = (d: [number, number]) => {
  const n = Math.max(2, Math.min(60, Math.round(props.bins)))
  return Array.from({ length: n + 1 }, (_, k) => d[0] + ((d[1] - d[0]) * k) / n)
}
const xBins = computed(() => marginalBins(points.value, 'x', edgesOf(xDomain.value), brushSet.value))
const yBins = computed(() => marginalBins(points.value, 'y', edgesOf(yDomain.value), brushSet.value))
const maxCount = computed(() => Math.max(1, ...xBins.value.map((b) => b.count), ...yBins.value.map((b) => b.count)))
const xBinViews = computed(() => {
  const H = L.value.y0 - 4 - L.value.top
  const base = L.value.y0 - 4
  return xBins.value.map((b) => {
    const h = (b.count / maxCount.value) * H
    const sh = (b.selected / maxCount.value) * H
    return { x: xs.value(b.x0), w: xs.value(b.x1) - xs.value(b.x0), y: base - h, h, sy: base - sh, sh }
  })
})
const yBinViews = computed(() => {
  const W = L.value.right - L.value.x1 - 4
  return yBins.value.map((b) => ({ y: ys.value(b.x1), h: ys.value(b.x0) - ys.value(b.x1), w: (b.count / maxCount.value) * W, sw: (b.selected / maxCount.value) * W }))
})
const hoverBin = ref<{ axis: 'x' | 'y'; k: number } | null>(null)
const isHoverBin = (axis: 'x' | 'y', k: number) => hoverBin.value?.axis === axis && hoverBin.value.k === k
const hoverBinSet = computed(() => {
  const hb = hoverBin.value
  if (!hb) return null
  const b = (hb.axis === 'x' ? xBins.value : yBins.value)[hb.k]
  return b ? new Set(b.indices) : null
})
const binLabel = (axis: 'x' | 'y', b: MarginalBin) =>
  t.value.bin(axis === 'x' ? xName.value : yName.value, axis === 'x' ? fmtX(b.x0) : fmtY(b.x0), axis === 'x' ? withUnitX(fmtX(b.x1)) : withUnitY(fmtY(b.x1)), b.count)
watch(hoverBin, (hb) => {
  if (!hb) return
  const b = (hb.axis === 'x' ? xBins.value : yBins.value)[hb.k]
  if (b) liveText.value = binLabel(hb.axis, b)
})

// === 點與選取 ===
const hoverIndex = ref<number | null>(null)
const liveText = ref('')
const selState = ref<number | null>(props.selected)
watch(
  () => props.selected,
  (v) => {
    selState.value = v
  }
)
const selectedPoint = computed(() => (selState.value === null ? null : (points.value.find((p) => p.index === selState.value) ?? null)))
const hoverPoint = computed(() => (hoverIndex.value === null ? null : (points.value.find((p) => p.index === hoverIndex.value) ?? null)))
const pointViews = computed(() =>
  points.value.map((p) => {
    const inB = brushSet.value.has(p.index)
    const groupDim = activeGroup.value !== null && p.group !== activeGroup.value
    const binDim = hoverBinSet.value !== null && !hoverBinSet.value.has(p.index)
    const brushDim = brushPts.value !== null && !inB
    return {
      p,
      x: xs.value(p.x),
      y: ys.value(p.y),
      color: pointColor(p),
      inBrush: inB,
      selected: selectedPoint.value?.index === p.index,
      hover: hoverPoint.value?.index === p.index,
      dim: groupDim || binDim || brushDim,
    }
  })
)
const regLine = computed(() => {
  const f = fit.value
  if (!f || !props.showRegression) return null
  const [a, b] = xDomain.value
  const clip = (x: number) => {
    const y = f.intercept + f.slope * x
    return { x: xs.value(x), y: ys.value(Math.max(yDomain.value[0], Math.min(yDomain.value[1], y))) }
  }
  const p1 = clip(a)
  const p2 = clip(b)
  return { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y }
})

const tooltipData = computed<MarginalTooltip | null>(() => {
  if (hoverPoint.value) return { kind: 'point', point: hoverPoint.value }
  const hb = hoverBin.value
  if (hb) {
    const b = (hb.axis === 'x' ? xBins.value : yBins.value)[hb.k]
    if (b) return { kind: 'bin', axis: hb.axis, bin: b }
  }
  return null
})
const tooltipVisible = computed(() => tooltipData.value !== null && !drag.value)
const tooltipStyle = computed(() => {
  const d = tooltipData.value
  if (!d) return {}
  if (d.kind === 'point') return tooltipPlacement(xs.value(d.point.x), ys.value(d.point.y), svgWidth.value, svgHeight.value, 180, 64)
  if (d.axis === 'x') return tooltipPlacement((xs.value(d.bin.x0) + xs.value(d.bin.x1)) / 2, L.value.y0, svgWidth.value, svgHeight.value, 180, 46)
  return tooltipPlacement(L.value.x1, (ys.value(d.bin.x0) + ys.value(d.bin.x1)) / 2, svgWidth.value, svgHeight.value, 180, 46)
})
function pointText(p: MarginalPoint): string {
  return t.value.pointText(p.label, withUnitX(fmtX(p.x)), withUnitY(fmtY(p.y)))
}
function show(p: MarginalPoint): void {
  if (hoverIndex.value === p.index) return
  hoverIndex.value = p.index
  liveText.value = pointText(p)
  emit('point-hover', p)
}
function clearHover(): void {
  hoverBin.value = null
  if (hoverIndex.value === null) return
  hoverIndex.value = null
  emit('point-hover', null)
}
function onLeave(): void {
  if (!drag.value) clearHover()
}
function setSelected(i: number | null): void {
  selState.value = i
  emit('update:selected', i)
  liveText.value = i === null ? t.value.cleared : selectedPoint.value ? pointText(selectedPoint.value) : ''
}
function activate(p: MarginalPoint): void {
  emit('point-click', p)
  setSelected(selState.value === p.index ? null : p.index)
}

// === 滑鼠：靠近點顯示提示；拖曳框選；點一下選點 ===
const drag = ref<{ x0: number; y0: number; x1: number; y1: number } | null>(null)
let origin: { left: number; top: number } | null = null
function local(event: MouseEvent, svg: SVGSVGElement | null): { x: number; y: number } {
  const rect = svg?.getBoundingClientRect()
  return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) }
}
function nearest(px: number, py: number): MarginalPoint | null {
  let best: MarginalPoint | null = null
  let bd = 24 * 24
  for (const p of points.value) {
    if (activeGroup.value !== null && p.group !== activeGroup.value) continue
    const d = (xs.value(p.x) - px) ** 2 + (ys.value(p.y) - py) ** 2
    if (d < bd) {
      bd = d
      best = p
    }
  }
  return best
}
function onMove(event: MouseEvent): void {
  if (drag.value) return
  const { x, y } = local(event, (event.currentTarget as SVGElement | null)?.ownerSVGElement ?? null)
  const p = nearest(x, y)
  if (p) show(p)
  else if (hoverIndex.value !== null) {
    hoverIndex.value = null
    emit('point-hover', null)
  }
}
function onDown(event: MouseEvent): void {
  if (event.button !== 0) return
  event.preventDefault()
  const svg = (event.currentTarget as SVGElement | null)?.ownerSVGElement ?? null
  svg?.focus({ preventScroll: true })
  const rect = svg?.getBoundingClientRect()
  origin = { left: rect?.left ?? 0, top: rect?.top ?? 0 }
  const x = event.clientX - origin.left
  const y = event.clientY - origin.top
  drag.value = { x0: x, y0: y, x1: x, y1: y }
  window.addEventListener('mousemove', onDragMove)
  window.addEventListener('mouseup', onDragEnd)
}
function onDragMove(event: MouseEvent): void {
  if (!drag.value || !origin) return
  drag.value = { ...drag.value, x1: event.clientX - origin.left, y1: event.clientY - origin.top }
}
function onDragEnd(): void {
  window.removeEventListener('mousemove', onDragMove)
  window.removeEventListener('mouseup', onDragEnd)
  const d = drag.value
  drag.value = null
  origin = null
  if (!d) return
  if (Math.abs(d.x1 - d.x0) < 4 && Math.abs(d.y1 - d.y0) < 4) {
    // 沒拖動：當作點擊
    const p = nearest(d.x0, d.y0)
    if (p) activate(p)
    else if (brushState.value) setBrush(null)
    return
  }
  const inv = (a: number, b: number, s: d3.ScaleLinear<number, number>, lo: number, hi: number): [number, number] => {
    const va = s.invert(Math.max(lo, Math.min(hi, a)))
    const vb = s.invert(Math.max(lo, Math.min(hi, b)))
    return [Math.min(va, vb), Math.max(va, vb)]
  }
  setBrush({ x: inv(d.x0, d.x1, xs.value, L.value.x0, L.value.x1), y: inv(d.y0, d.y1, ys.value, L.value.y0, L.value.y1) })
}
onUnmounted(() => {
  window.removeEventListener('mousemove', onDragMove)
  window.removeEventListener('mouseup', onDragEnd)
})

// === 鍵盤 ===
const byX = computed(() => [...points.value].filter((p) => activeGroup.value === null || p.group === activeGroup.value).sort((a, b) => a.x - b.x || a.y - b.y))
const byY = computed(() => [...byX.value].sort((a, b) => a.y - b.y || a.x - b.x))
function onKeydown(event: KeyboardEvent): void {
  const k = event.key
  const isX = k === 'ArrowRight' || k === 'ArrowLeft' || k === 'Home' || k === 'End'
  const isY = k === 'ArrowUp' || k === 'ArrowDown'
  if (isX || isY) {
    const list = isX ? byX.value : byY.value
    if (!list.length) return
    event.preventDefault()
    const cur = hoverPoint.value ?? selectedPoint.value
    const pos = cur ? list.findIndex((p) => p.index === cur.index) : -1
    const fwd = k === 'ArrowRight' || k === 'ArrowUp'
    let i: number
    if (k === 'Home') i = 0
    else if (k === 'End') i = list.length - 1
    else if (pos < 0) i = fwd ? 0 : list.length - 1
    else i = Math.max(0, Math.min(list.length - 1, pos + (fwd ? 1 : -1)))
    show(list[i])
    return
  }
  if ((k === 'Enter' || k === ' ') && hoverPoint.value) {
    event.preventDefault()
    activate(hoverPoint.value)
    return
  }
  if (k === 'Escape') {
    if (hoverIndex.value !== null || hoverBin.value) clearHover()
    else if (brushState.value) setBrush(null)
    else if (selState.value !== null) setSelected(null)
    else if (activeGroup.value !== null) activeGroup.value = null
  }
}

const ariaLabel = computed(() => {
  const name = props.title || t.value.title
  return `${t.value.summary(name, points.value.length, r.value === null ? '' : rFmt(r.value))}${t.value.keyHint}`
})

defineExpose({
  /** 整理後的點 */
  points: () => points.value,
  /** 相關係數與迴歸線 */
  stats: () => ({ n: points.value.length, r: r.value, fit: fit.value }),
  /** 框選範圍內的點 */
  brushed: () => brushPts.value ?? [],
})
</script>

<style scoped>
.ms-svg {
  overflow: visible;
  outline: none;
}

.ms-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

.ms-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

.ms-link:hover {
  text-decoration: underline;
}

.ms-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
}
</style>
