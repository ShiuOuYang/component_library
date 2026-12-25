<template>
  <div class="marginal-scatter-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%', height: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="rText" data-r>{{ rText }}</span>
      <span v-if="outText" :style="{ color: outPoints.length ? chartTheme.danger : undefined }" data-out-text>{{ outText }}</span>
      <span v-if="outPoints.length" class="-ml-2 inline-flex">
        <button type="button" class="ms-link touch-target pointer-coarse:min-w-control-xs" :aria-label="t.prevOut" :title="t.prevOut" data-export-ignore data-prev-out @click="jumpOut(-1)">‹</button>
        <button type="button" class="ms-link touch-target pointer-coarse:min-w-control-xs" :aria-label="t.nextOut" :title="t.nextOut" data-export-ignore data-next-out @click="jumpOut(1)">›</button>
      </span>
    </div>
    <div v-if="groupKeys.length > 1" class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-content-secondary pointer-coarse:gap-y-2">
      <button
        v-for="(g, gi) in groupKeys"
        :key="g"
        type="button"
        class="inline-flex items-center gap-1 rounded px-1 hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        :class="activeGroup === g ? 'font-semibold text-content-primary' : ''"
        :style="{ opacity: activeGroup !== null && activeGroup !== g ? 0.5 : 1 }"
        :aria-pressed="activeGroup === g"
        :data-legend="g"
        @click="toggleGroup(g)"
      >
        <span class="inline-block h-2.5 w-2.5 rounded-full" :style="{ background: colorOf(gi) }" />{{ g }}
      </button>
    </div>

    <!-- 各組自己的相關與斜率：合在一起看可能完全相反 -->
    <ul v-if="groupStats.length" class="flex flex-wrap gap-1.5 text-xs" data-group-stats>
      <li v-for="g in groupStats" :key="g.group" class="inline-flex items-center gap-1.5 rounded-xl border border-stroke-light px-2 py-0.5 tabular-nums text-content-secondary" :data-group-stat="g.group">
        <span class="inline-block h-2 w-2 shrink-0 rounded-full" :style="{ background: g.color }" aria-hidden="true" />
        <span>{{ g.text }}</span>
      </li>
    </ul>

    <div ref="containerRef" class="relative min-h-0 flex-1" :style="props.autoResize ? undefined : { height: `${props.height}px` }">
      <p v-if="!points.length" class="flex h-full items-center justify-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <svg
        v-else
        :width="svgWidth"
        :height="svgHeight"
        class="ms-svg block touch-pan-y touch-pinch-zoom select-none"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="onBlur"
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
          <text x="0" :y="L.top - 6" text-anchor="start" font-size="10" :style="{ fill: chartTheme.textMuted }" data-y-label>{{ yAxisText }}</text>
        </g>

        <!-- 上方：X 的邊際直方圖 -->
        <g data-margin="x">
          <g v-for="(b, k) in xBinViews" :key="`bx${k}`" class="cursor-pointer" :data-bin="`x-${k}`" @mouseenter="enterBin('x', k)" @mouseleave="hoverBin = null" @click="brushBin('x', k)">
            <rect :x="b.x" :y="L.top" :width="b.w" :height="L.y0 - 4 - L.top" fill="transparent" />
            <rect :x="b.x + 0.5" :y="b.y" :width="Math.max(0, b.w - 1)" :height="b.h" :style="{ fill: brushPts ? chartPalette.deemphasis : chartPalette.primary }" :fill-opacity="brushPts ? 0.5 : isHoverBin('x', k) ? 0.9 : 0.55" />
            <rect v-if="brushPts && b.sh > 0" :x="b.x + 0.5" :y="b.sy" :width="Math.max(0, b.w - 1)" :height="b.sh" :style="{ fill: chartPalette.primary }" data-bin-selected />
          </g>
        </g>
        <!-- 右側：Y 的邊際直方圖 -->
        <g data-margin="y">
          <g v-for="(b, k) in yBinViews" :key="`by${k}`" class="cursor-pointer" :data-bin="`y-${k}`" @mouseenter="enterBin('y', k)" @mouseleave="hoverBin = null" @click="brushBin('y', k)">
            <rect :x="L.x1 + 4" :y="b.y" :width="L.right - L.x1 - 4" :height="b.h" fill="transparent" />
            <rect :x="L.x1 + 4" :y="b.y + 0.5" :width="b.w" :height="Math.max(0, b.h - 1)" :style="{ fill: brushPts ? chartPalette.deemphasis : chartPalette.primary }" :fill-opacity="brushPts ? 0.5 : isHoverBin('y', k) ? 0.9 : 0.55" />
            <rect v-if="brushPts && b.sw > 0" :x="L.x1 + 4" :y="b.y + 0.5" :width="b.sw" :height="Math.max(0, b.h - 1)" :style="{ fill: chartPalette.primary }" data-bin-selected />
          </g>
        </g>

        <!-- 規格界限：延伸到邊際直方圖 -->
        <g v-if="limitLines.length" pointer-events="none" aria-hidden="true" data-limits>
          <line v-for="l in limitLines" :key="l.key" :x1="l.x1" :x2="l.x2" :y1="l.y1" :y2="l.y2" :style="{ stroke: chartPalette.critical }" stroke-width="1.25" stroke-dasharray="4 3" :data-limit="l.key" />
        </g>

        <!-- 各組的迴歸線 -->
        <g v-if="groupLines.length" pointer-events="none" data-group-regressions>
          <line v-for="g in groupLines" :key="g.key" :x1="g.x1" :x2="g.x2" :y1="g.y1" :y2="g.y2" :style="{ stroke: g.color }" stroke-width="2" :opacity="g.dim ? 0.2 : 1" :data-group-regression="g.key" />
        </g>

        <!-- 迴歸線 -->
        <line v-if="regLine" :x1="regLine.x1" :x2="regLine.x2" :y1="regLine.y1" :y2="regLine.y2" :style="{ stroke: chartTheme.text }" stroke-width="1.25" stroke-dasharray="5 3" pointer-events="none" data-regression />

        <rect :x="L.x0" :y="L.y0" :width="L.x1 - L.x0" :height="L.y1 - L.y0" fill="transparent" class="cursor-crosshair" data-hit @pointerdown="onPointerdown" @mousemove="onMove" />

        <!-- 點：很多時合成路徑、自己一層（滑過時不用重畫），超出規格的在底下多一圈紅的；滑過、選取的另外畫 -->
        <g pointer-events="none">
          <g v-if="many" class="will-change-transform">
            <path v-if="outRings" :d="outRings" fill="none" stroke-width="10" stroke-linecap="round" :style="{ stroke: chartPalette.critical }" data-out-rings />
            <path v-for="l in layers" :key="l.key" :d="l.d" fill="none" :stroke-width="dotR * 2" stroke-linecap="round" :style="{ stroke: l.color }" :stroke-opacity="l.dim ? 0.15 : 0.85" data-dots />
          </g>
          <circle
            v-for="pv in pointViews"
            :key="pv.p.index"
            :cx="pv.x"
            :cy="pv.y"
            :r="pv.selected ? 6 : pv.hover ? 5.5 : 3.5"
            :style="{ fill: pv.color, stroke: pv.selected ? chartTheme.text : pv.out ? chartPalette.critical : chartTheme.surface }"
            :stroke-width="pv.selected || pv.out ? 2 : 0.75"
            :data-out="pv.out ? '' : undefined"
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
          v-tip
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
            <div v-if="outAxes(tooltipData.point)" class="font-medium" :style="{ color: chartTheme.danger }" data-tooltip-out>{{ outAxes(tooltipData.point) }}</div>
          </template>
          <template v-else>
            <div class="font-semibold text-content-primary">{{ binLabel(tooltipData.axis, tooltipData.bin) }}</div>
            <div v-if="brushPts" class="tabular-nums text-content-secondary">{{ t.binSelected(tooltipData.bin.selected) }}</div>
          </template>
        </div>
      </slot>
    </div>
    <p v-if="brushText" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-brush-text>
      {{ brushText }}
      <button type="button" class="ms-link touch-target" data-export-ignore data-clear-brush @click="setBrush(null)">{{ t.clear }}</button>
    </p>
    <p v-if="compareText" class="text-xs tabular-nums text-content-primary" data-compare-text>{{ compareText }}</p>
    <p v-if="selectedPoint" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-selected-text>
      {{ t.selected(selectedPoint.label, withUnitX(fmtX(selectedPoint.x)), withUnitY(fmtY(selectedPoint.y))) }}
      <button type="button" class="ms-link touch-target" data-export-ignore data-clear-selection @click="setSelected(null)">{{ t.clear }}</button>
    </p>

    <ChartHiddenTable>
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
import { useFollowItem } from './composables/useFollowItem'
import { useKeepFocus } from './composables/useKeepFocus'
import { usePointerDrag } from './composables/usePointerDrag'
import { usePresent } from './composables/usePresent'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { boxAround, boxStep, isArrow, mouseMoved, stretchBox, type KeyBox, type KeyRun } from './utils/keyBox'
import { estimateTextWidth } from './utils/chartText'
import { correlationPValue, pearson } from './utils/correlation'
import {
  compareBrush,
  inBrush,
  marginalBins,
  marginalFit,
  marginalGroupStats,
  marginalOut,
  marginalPoints,
  type BrushRange,
  type MarginalBin,
  type MarginalLimits,
  type MarginalPoint,
} from './utils/marginalScatter'
import { nearestPointIndex } from './utils/largeData'
import { numberText, ticksFormat } from './utils/numberText'
import { MANY_DOTS, dotLayers, dotPath, dotRadius } from './utils/thin'
import { rowMark } from './utils/trackItems'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { maxOf } from './utils/extent'

/**
 * MarginalScatterChart —— 邊際分布散佈圖
 *
 * 中間是兩個變數的散佈圖，上方與右側是各自的直方圖。在散佈圖上拖曳框選一塊範圍，兩側直方圖會標出框選的點落在哪裡，
 * 圖下方寫出框選點數、平均與相關係數；滑過直方圖的一箱會強調那一箱的點，點一下就把那一箱設成框選範圍。
 * 鍵盤：停在一點上按 Shift + 方向鍵，框往那個方向撐大，馬上往回按就縮回來。
 * 常用來看兩個製程參數的關係，以及「某一區的不良是不是集中在另一個參數的某個範圍」。
 *
 * - limits：兩軸的規格界限，超出的點加紅框並計數；標題列 ‹ › 或 n / p 逐一跳過去
 * - show-comparison：框選後列出框內外的平均差與規格外比例；show-group-stats：每組自己的迴歸線、相關係數與斜率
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
  /** 規格界限：{ x: [下限, 上限], y: [下限, 上限] }，沒有的一側給 null */
  limits?: MarginalLimits | null
  /** 框選後與框外比較（平均差、規格外比例） */
  showComparison?: boolean
  /** 每組自己的迴歸線、相關係數與斜率（需要 groupField） */
  showGroupStats?: boolean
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
  limits: null,
  showComparison: false,
  showGroupStats: false,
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
useTouchHover(containerRef, {
  clear: () => {
    clearHover()
    hoverBin.value = null
  },
  marks: '[data-hit], [data-bin]',
  data: () => props.data,
})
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
const minus = (s: string) => s.replace(/^-/, '−')
const fmtX = (v: number) => minus(props.xFormat ? props.xFormat(v) : numberText(v, 4, xDomain.value[1] - xDomain.value[0]))
const fmtY = (v: number) => minus(props.yFormat ? props.yFormat(v) : numberText(v, 4, yDomain.value[1] - yDomain.value[0]))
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
const activeGroup = usePresent(ref<string | null>(null), () => groupKeys.value)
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
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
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
const limitValues = (l: MarginalLimits['x']): number[] => {
  const list: readonly (number | null)[] = l ?? []
  return list.filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
}
const xDomain = computed(() => extent([...points.value.map((p) => p.x), ...limitValues(props.limits?.x)]))
const yDomain = computed(() => extent([...points.value.map((p) => p.y), ...limitValues(props.limits?.y)]))
const yTickValues = computed(() => d3.scaleLinear().domain(yDomain.value).ticks(Math.max(2, Math.min(8, Math.floor(svgHeight.value / 70)))))
const yTickText = computed(() => ticksFormat(yTickValues.value, props.yFormat))
/** 版面：主圖 [x0, x1] × [y0, y1]；上方直方圖從 top 到 y0，右側從 x1 到 right */
const L = computed(() => {
  const yw = d3.max(yTickValues.value, (v) => estimateTextWidth(yTickText.value(v), 10)) ?? 20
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
const xTicks = computed(() => {
  const ticks = xs.value.ticks(Math.max(2, Math.min(8, Math.floor((L.value.x1 - L.value.x0) / 70))))
  const text = ticksFormat(ticks, props.xFormat)
  return ticks.map((v) => ({ v, x: xs.value(v), label: minus(text(v)) }))
})
const yTicks = computed(() => yTickValues.value.map((v) => ({ v, y: Math.round(ys.value(v)) + 0.5, label: minus(yTickText.value(v)) })))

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
  liveText.value = b === null ? t.value.cleared : [brushText.value, compareText.value].filter(Boolean).join(t.value.separator)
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

// === 規格界限 ===
const hasLimits = computed(() => limitValues(props.limits?.x).length + limitValues(props.limits?.y).length > 0)
const isOut = (p: MarginalPoint) => {
  const o = marginalOut(p, props.limits)
  return o.x || o.y
}
/** 超出規格的點，依 x 排列 */
const outPoints = computed(() => (hasLimits.value ? points.value.filter(isOut).sort((a, b) => a.x - b.x || a.y - b.y) : []))
/** 提示框裡寫是哪一軸超出 */
function outAxes(p: MarginalPoint): string {
  const o = marginalOut(p, props.limits)
  return o.x || o.y ? `${[o.x ? xName.value : '', o.y ? yName.value : ''].filter(Boolean).join(' + ')} ${t.value.outside}` : ''
}
const outText = computed(() => {
  if (!hasLimits.value || !points.value.length) return ''
  const n = outPoints.value.length
  if (!n) return t.value.allIn
  const nx = outPoints.value.filter((p) => marginalOut(p, props.limits).x).length
  const ny = outPoints.value.filter((p) => marginalOut(p, props.limits).y).length
  const parts = [nx ? t.value.outAxis(xName.value, nx) : '', ny ? t.value.outAxis(yName.value, ny) : ''].filter(Boolean)
  return t.value.outText(n, pct(n / points.value.length), parts.join(t.value.separator))
})
const limitLines = computed(() => [
  ...limitValues(props.limits?.x).map((v) => ({ key: `x-${v}`, x1: xs.value(v), x2: xs.value(v), y1: L.value.top, y2: L.value.y1 })),
  ...limitValues(props.limits?.y).map((v) => ({ key: `y-${v}`, x1: L.value.x0, x2: L.value.right, y1: ys.value(v), y2: ys.value(v) })),
])
/** 跳到下一個（1）或上一個（−1）超出規格的點，到底後從另一端繼續 */
function jumpOut(dir: 1 | -1): void {
  const list = outPoints.value.filter((p) => activeGroup.value === null || p.group === activeGroup.value)
  if (!list.length) return
  const cur = hoverPoint.value ?? selectedPoint.value
  const rank = new Map(byX.value.map((p, i) => [p.index, i]))
  const rankOf = (p: MarginalPoint) => rank.get(p.index) ?? -1
  const pos = cur ? rankOf(cur) : -1
  const next = pos < 0 ? undefined : dir === 1 ? list.find((p) => rankOf(p) > pos) : [...list].reverse().find((p) => rankOf(p) < pos)
  show(next ?? (dir === 1 ? list[0] : list[list.length - 1]))
}

// === 框內外比較 ===
const signedOf = (v: number, f: (v: number) => string, unit: (s: string) => string) => {
  const s = f(Math.abs(v))
  // 🔧 四捨五入後是 0 就不加正負號
  return `${Number(s.replace(/[^\d.]/g, '')) === 0 ? '' : v > 0 ? '+' : v < 0 ? '−' : ''}${unit(s)}`
}
const comparison = computed(() => compareBrush(points.value, brushState.value, hasLimits.value ? props.limits : null))
const compareText = computed(() => {
  const c = props.showComparison ? comparison.value : null
  if (!c) return ''
  const head = t.value.compareText(signedOf(c.dx, fmtX, withUnitX), signedOf(c.dy, fmtY, withUnitY))
  return c.outInside === null || c.outRest === null ? head : `${head}${t.value.separator}${t.value.compareOut(pct(c.outInside), pct(c.outRest))}`
})

// === 各組的迴歸 ===
const statsByGroup = computed(() => (props.showGroupStats && groupKeys.value.length > 1 ? marginalGroupStats(points.value) : []))
const groupColor = (g: string) => colorOf(Math.max(0, groupKeys.value.indexOf(g)))
const groupStats = computed(() =>
  statsByGroup.value.map((g) => ({
    group: g.group,
    color: groupColor(g.group),
    text: t.value.groupStat(g.group, g.n, g.r === null ? '' : rFmt(g.r), g.fit ? numberText(g.fit.slope, 3) : ''),
  }))
)
const groupLines = computed(() =>
  statsByGroup.value.flatMap((g) => {
    if (!g.fit) return []
    const y = (x: number) => ys.value(Math.max(yDomain.value[0], Math.min(yDomain.value[1], g.fit!.intercept + g.fit!.slope * x)))
    return [{ key: g.group, color: groupColor(g.group), x1: xs.value(g.x[0]), x2: xs.value(g.x[1]), y1: y(g.x[0]), y2: y(g.x[1]), dim: activeGroup.value !== null && activeGroup.value !== g.group }]
  })
)

// === 邊際直方圖 ===
const edgesOf = (d: [number, number]) => {
  const n = Math.max(2, Math.min(60, Math.round(props.bins)))
  return Array.from({ length: n + 1 }, (_, k) => d[0] + ((d[1] - d[0]) * k) / n)
}
const xBins = computed(() => marginalBins(points.value, 'x', edgesOf(xDomain.value), brushSet.value))
const yBins = computed(() => marginalBins(points.value, 'y', edgesOf(yDomain.value), brushSet.value))
const maxCount = computed(() => maxOf(yBins.value.map((b) => b.count), maxOf(xBins.value.map((b) => b.count), 1)))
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
// 🔧 記的是第幾筆：資料更新後順序或筆數變了，會變成別的點；跟著同一筆，不在了就取消
const sameRow = { items: () => props.data, id: (d: Record<string, unknown>) => (props.labelField ? d?.[props.labelField] : null), mark: rowMark }
useFollowItem({ ...sameRow, brief: true, state: hoverIndex, moved: (i) => i === null && emit('point-hover', null) })
useFollowItem({ ...sameRow, state: selState, model: { name: 'selected', given: () => props.selected }, moved: (i) => emit('update:selected', i) })
const selectedPoint = computed(() => (selState.value === null ? null : (points.value.find((p) => p.index === selState.value) ?? null)))
const hoverPoint = computed(() => (hoverIndex.value === null ? null : (points.value.find((p) => p.index === hoverIndex.value) ?? null)))
/** 每一點在圖上的位置 */
const at = computed(() => ({ px: Float64Array.from(points.value, (p) => xs.value(p.x)), py: Float64Array.from(points.value, (p) => ys.value(p.y)) }))
/** 圖例挑了別組、不在滑過的那一箱、不在框選裡 */
const dimmed = (p: MarginalPoint) =>
  (activeGroup.value !== null && p.group !== activeGroup.value) || (hoverBinSet.value !== null && !hoverBinSet.value.has(p.index)) || (brushPts.value !== null && !brushSet.value.has(p.index))
/** 點太多：合成路徑來畫，只有滑過、選取的一點一個元素 */
const many = computed(() => points.value.length > MANY_DOTS)
const dotR = computed(() => dotRadius(points.value.length, 3.5))
const layers = computed(() => (many.value ? dotLayers(at.value.px, at.value.py, (i) => ({ color: pointColor(points.value[i]), dim: dimmed(points.value[i]) }), { r: dotR.value }) : []))
const outRings = computed(() => (many.value && hasLimits.value ? dotPath(at.value.px, at.value.py, { rows: d3.range(points.value.length).filter((i) => isOut(points.value[i])) }) : ''))
const pointViews = computed(() =>
  (many.value ? [...new Set([selectedPoint.value, hoverPoint.value])].filter((p) => p !== null) : points.value).map((p) => ({
    p,
    x: xs.value(p.x),
    y: ys.value(p.y),
    color: pointColor(p),
    inBrush: brushSet.value.has(p.index),
    out: hasLimits.value && isOut(p),
    selected: selectedPoint.value?.index === p.index,
    hover: hoverPoint.value?.index === p.index,
    dim: dimmed(p),
  }))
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
/** 正在用鍵盤框選：提示收起，才不會擋住正在框的地方 */
const keyBoxing = ref(false)
const tooltipVisible = computed(() => tooltipData.value !== null && !drag.value && !keyBoxing.value)
const vTip = useTooltipFit()
useKeepFocus()
const tooltipStyle = computed(() => {
  const d = tooltipData.value
  if (!d) return {}
  if (d.kind === 'point') return tooltipPlacement(xs.value(d.point.x), ys.value(d.point.y), svgWidth.value, svgHeight.value)
  if (d.axis === 'x') return tooltipPlacement((xs.value(d.bin.x0) + xs.value(d.bin.x1)) / 2, L.value.y0, svgWidth.value, svgHeight.value)
  return tooltipPlacement(L.value.x1, (ys.value(d.bin.x0) + ys.value(d.bin.x1)) / 2, svgWidth.value, svgHeight.value)
})
function pointText(p: MarginalPoint): string {
  const text = t.value.pointText(p.label, withUnitX(fmtX(p.x)), withUnitY(fmtY(p.y)))
  return outAxes(p) ? `${text}${t.value.separator}${outAxes(p)}` : text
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
function enterBin(axis: 'x' | 'y', k: number): void {
  // 🔧 從散佈點移過來時，點的提示框原本會一直留著
  clearHover()
  hoverBin.value = { axis, k }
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
function local(event: MouseEvent, svg: SVGSVGElement | null): { x: number; y: number } {
  const rect = svg?.getBoundingClientRect()
  return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) }
}
/** 圖例挑了一組時，其他組的不找 */
function nearest(x: number, y: number): MarginalPoint | null {
  return points.value[nearestPointIndex(at.value.px, at.value.py, x, y, 24, (i) => activeGroup.value === null || points.value[i].group === activeGroup.value)] ?? null
}
function onMove(event: MouseEvent): void {
  if (drag.value || (keyBoxing.value && !mouseMoved(event))) return
  endKeyBox()
  // 觸控螢幕不一定會送出邊條的 mouseleave
  hoverBin.value = null
  const { x, y } = local(event, (event.currentTarget as SVGElement | null)?.ownerSVGElement ?? null)
  const p = nearest(x, y)
  if (p) show(p)
  else if (hoverIndex.value !== null) {
    hoverIndex.value = null
    emit('point-hover', null)
  }
}
const { onPointerdown } = usePointerDrag<{ left: number; top: number }>({
  start: (event) => {
    endKeyBox()
    const rect = (event.currentTarget as SVGElement | null)?.ownerSVGElement?.getBoundingClientRect()
    const origin = { left: rect?.left ?? 0, top: rect?.top ?? 0 }
    const x = event.clientX - origin.left
    const y = event.clientY - origin.top
    drag.value = { x0: x, y0: y, x1: x, y1: y }
    return origin
  },
  move: (event, origin) => {
    if (drag.value) drag.value = { ...drag.value, x1: event.clientX - origin.left, y1: event.clientY - origin.top }
  },
  end: finishDrag,
  press: finishDrag,
  cancel: () => (drag.value = null),
})
function finishDrag(): void {
  const d = drag.value
  drag.value = null
  if (!d) return
  if (Math.abs(d.x1 - d.x0) < 4 && Math.abs(d.y1 - d.y0) < 4) {
    // 沒拖動：當作點擊
    const p = nearest(d.x0, d.y0)
    if (p) activate(p)
    else if (brushState.value) setBrush(null)
    return
  }
  brushPixels([d.x0, d.x1], [d.y0, d.y1])
}
/** 把圖上的一塊（像素）設成框選範圍；超出圖的部分去掉 */
function brushPixels(x: [number, number], y: [number, number]): void {
  const inv = ([a, b]: [number, number], s: d3.ScaleLinear<number, number>, lo: number, hi: number): [number, number] => {
    const va = s.invert(Math.max(lo, Math.min(hi, a)))
    const vb = s.invert(Math.max(lo, Math.min(hi, b)))
    return [Math.min(va, vb), Math.max(va, vb)]
  }
  setBrush({ x: inv(x, xs.value, L.value.x0, L.value.x1), y: inv(y, ys.value, L.value.y0, L.value.y1) })
}

// === 鍵盤 ===
const byX = computed(() => [...points.value].filter((p) => activeGroup.value === null || p.group === activeGroup.value).sort((a, b) => a.x - b.x || a.y - b.y))
const byY = computed(() => [...byX.value].sort((a, b) => a.y - b.y || a.x - b.x))
/** Shift + 方向鍵：從目前的點往那個方向框大；沒有停在點上時接著調整現有的框 */
let keyRun: KeyRun | null = null
function endKeyBox(): void {
  keyBoxing.value = false
  keyRun = null
}
function extendBox(key: string): boolean {
  const { x0, x1, y0, y1 } = L.value
  const size = { x: x1 - x0, y: y1 - y0 }
  const p = keyBoxing.value ? null : (hoverPoint.value ?? selectedPoint.value)
  const b = brushView.value
  let box: KeyBox
  // 剛開始的框：剛好圍住這一點
  if (p) box = boxAround(xs.value(p.x) - x0, ys.value(p.y) - y0, 6, size)
  else if (b) box = { x: [b.x - x0, b.x - x0 + b.w], y: [b.y - y0, b.y - y0 + b.h] }
  else return false
  const next = stretchBox(box, keyRun, key, size, boxStep(size.x, size.y))
  keyRun = next.run
  keyBoxing.value = true
  const { x, y } = next.box
  brushPixels([x[0] + x0, x[1] + x0], [y[0] + y0, y[1] + y0])
  return true
}
function onBlur(): void {
  endKeyBox()
  clearHover()
}
function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event) || event.key === 'Shift') return
  const k = event.key
  if (event.shiftKey && isArrow(k) && extendBox(k)) {
    event.preventDefault()
    return
  }
  if (keyBoxing.value) {
    endKeyBox()
    // 框好了：Enter 確定、Esc 取消，都還停在原來的點
    if (k === 'Enter' || k === ' ' || k === 'Escape') {
      event.preventDefault()
      if (k === 'Escape' && brushState.value) setBrush(null)
      return
    }
  }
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
  if (k === 'n' || k === 'p') {
    if (!outPoints.value.length) return
    event.preventDefault()
    jumpOut(k === 'n' ? 1 : -1)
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
    else return
    event.preventDefault()
  }
}

const ariaLabel = computed(() => {
  const name = props.title || t.value.title
  return `${t.value.summary(name, points.value.length, r.value === null ? '' : rFmt(r.value))}${outText.value ? `${t.value.separator}${outText.value}` : ''}${t.value.keyHint}${t.value.separator}${i18n.value.chart.boxKeys}${outPoints.value.length ? t.value.outKeyHint : ''}`
})

defineExpose({
  /** 整理後的點 */
  points: () => points.value,
  /** 相關係數與迴歸線 */
  stats: () => ({ n: points.value.length, r: r.value, fit: fit.value }),
  /** 框選範圍內的點 */
  brushed: () => brushPts.value ?? [],
  /** 超出規格的點 */
  outOfLimits: () => outPoints.value,
  /** 跳到下一個（1）或上一個（−1）超出規格的點 */
  jumpOut,
  /** 框內與框外的比較；沒有框選或任一邊沒有點時為 null */
  comparison: () => comparison.value,
  /** 每組自己的相關與迴歸 */
  groupStats: () => marginalGroupStats(points.value),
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
  white-space: nowrap;
}

@media (hover: hover) and (pointer: fine) {
  .ms-link:hover {
    text-decoration: underline;
  }
}

.ms-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
}
</style>
