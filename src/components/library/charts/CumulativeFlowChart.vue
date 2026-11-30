<template>
  <div class="cumulative-flow-chart flex flex-col gap-2" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <dl v-if="points.length" class="ml-auto flex flex-wrap gap-x-4 gap-y-1 text-xs" data-summary>
        <div class="flex gap-1"><dt class="text-content-secondary">{{ t.avgWip }}</dt><dd class="font-semibold tabular-nums text-content-primary" data-avg-wip>{{ qty(summary.avgWip) }}</dd></div>
        <div class="flex gap-1">
          <dt class="text-content-secondary">{{ t.throughput }}</dt>
          <dd class="font-semibold tabular-nums text-content-primary" data-throughput>{{ summary.throughput === null ? '—' : t.perDay(fmt(summary.throughput), unitText) }}</dd>
        </div>
        <div class="flex gap-1">
          <dt class="text-content-secondary">{{ t.leadTime }}</dt>
          <dd class="font-semibold tabular-nums text-content-primary" data-lead-time>{{ summary.leadTime === null ? '—' : t.days(fmt(summary.leadTime)) }}</dd>
        </div>
        <div class="flex gap-1">
          <dt class="text-content-secondary">{{ t.bottleneck }}</dt>
          <dd class="font-semibold" :style="{ color: summary.bottleneck ? chartTheme.danger : chartTheme.text }" data-bottleneck>
            {{ summary.bottleneck ? t.bottleneckDetail(summary.bottleneck.stage, fmt(summary.bottleneck.from), fmt(summary.bottleneck.to)) : t.noBottleneck }}
          </dd>
        </div>
      </dl>
    </div>

    <div ref="containerRef" class="relative">
      <p v-if="!points.length" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <svg
        v-else
        :width="svgWidth"
        :height="props.height"
        class="cfd-svg block touch-none outline-none"
        role="slider"
        tabindex="0"
        :aria-label="props.title || t.title"
        aria-valuemin="0"
        :aria-valuemax="points.length - 1"
        :aria-valuenow="cursor"
        :aria-valuetext="pointAria(points[cursor])"
        @keydown="onKey"
        @focus="focused = true"
        @blur="focused = false"
      >
        <g aria-hidden="true">
          <template v-for="tk in yTicks" :key="tk">
            <line :x1="M.l" :x2="svgWidth - M.r" :y1="sy(tk)" :y2="sy(tk)" :style="{ stroke: chartTheme.grid }" />
            <text :x="M.l - 6" :y="sy(tk)" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ fmtInt(tk) }}</text>
          </template>
          <text v-for="tk in xTicks" :key="+tk" :x="sx(+tk)" :y="props.height - M.b + 14" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ dateTick(tk) }}</text>
        </g>
        <!-- 帶狀：完成在最下面 -->
        <path
          v-for="(s, k) in bands"
          :key="s.stage"
          :d="s.d"
          :style="{ fill: colorOf(k), stroke: chartTheme.surface }"
          stroke-width="0.75"
          :fill-opacity="highlight === null || highlight === k ? 0.85 : 0.25"
          :data-band="s.stage"
          aria-hidden="true"
        />
        <!-- 游標：WIP（垂直）與交期（水平） -->
        <g v-if="cur" aria-hidden="true" data-cursor>
          <line :x1="sx(cur.t)" :x2="sx(cur.t)" :y1="M.t" :y2="M.t + plotH" stroke-width="1" :style="{ stroke: chartTheme.textMuted }" stroke-dasharray="2 2" />
          <line :x1="sx(cur.t)" :x2="sx(cur.t)" :y1="sy(cur.arrivals)" :y2="sy(cur.departures)" stroke-width="2.5" :style="{ stroke: chartTheme.text }" data-wip-mark />
          <text :x="sx(cur.t) + (labelLeft ? -6 : 6)" :y="(sy(cur.arrivals) + sy(cur.departures)) / 2" dy="0.35em" :text-anchor="labelLeft ? 'end' : 'start'" font-size="11" font-weight="600" paint-order="stroke" stroke-width="3" stroke-linejoin="round" :style="{ fill: chartTheme.text, stroke: chartTheme.surface }">
            {{ t.wipLabel(fmt(cur.wip)) }}
          </text>
          <template v-if="cur.leadTime !== null && cur.leadTime > 0">
            <line :x1="sx(cur.t)" :x2="sx(cur.t + cur.leadTime * DAY)" :y1="sy(cur.arrivals)" :y2="sy(cur.arrivals)" stroke-width="2" stroke-dasharray="5 3" :style="{ stroke: chartTheme.text }" data-lead-mark />
            <circle :cx="sx(cur.t + cur.leadTime * DAY)" :cy="sy(cur.arrivals)" r="3" :style="{ fill: chartTheme.text }" />
            <text :x="(sx(cur.t) + sx(cur.t + cur.leadTime * DAY)) / 2" :y="sy(cur.arrivals) - 6" text-anchor="middle" font-size="11" font-weight="600" paint-order="stroke" stroke-width="3" stroke-linejoin="round" :style="{ fill: chartTheme.text, stroke: chartTheme.surface }">
              {{ t.leadLabel(fmt(cur.leadTime)) }}
            </text>
          </template>
        </g>
        <rect class="cfd-focus" :x="M.l" :y="M.t" :width="plotW" :height="plotH" fill="transparent" rx="2" @pointermove="onMove" @pointerleave="hovering = false" @click="select(cursor)" />
      </svg>
      <!-- 提示 -->
      <div v-if="cur && (hovering || focused)" class="pointer-events-none absolute z-10 min-w-40 rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-md" :style="tipStyle" data-tooltip>
        <p class="font-semibold text-content-primary">{{ cur.date }}</p>
        <p v-for="k in order" :key="k" class="flex items-center gap-1.5 tabular-nums text-content-secondary">
          <span class="inline-block size-2 rounded-sm" :style="{ background: colorOf(k) }"></span>{{ props.stages[k] }}<span class="ml-auto pl-3 text-content-primary">{{ fmt(cur.counts[k]) }}</span>
        </p>
        <p class="mt-0.5 flex border-t border-stroke-light pt-0.5 tabular-nums text-content-primary">{{ t.wip }}<span class="ml-auto pl-3">{{ fmt(cur.wip) }}</span></p>
        <p class="flex tabular-nums text-content-primary">
          {{ t.observedLeadTime }}<span class="ml-auto pl-3">{{ cur.leadTime === null ? t.notReached : t.days(fmt(cur.leadTime)) }}</span>
        </p>
      </div>
    </div>

    <ul v-if="points.length" class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary" data-legend>
      <li v-for="k in order" :key="k" class="inline-flex items-center gap-1" :data-stage="props.stages[k]" @mouseenter="highlight = k" @mouseleave="highlight = null">
        <span class="inline-block size-2.5 rounded-sm" :style="{ background: colorOf(k) }" aria-hidden="true"></span>{{ props.stages[k] }}
        <span v-if="summary.bottleneck?.stage === props.stages[k]" class="rounded bg-danger-subtle px-1 text-danger-on-subtle" data-bottleneck-tag>{{ t.legendBottleneck }}</span>
      </li>
    </ul>
    <p v-if="points.length && summary.observedLeadTime !== null" class="text-xs text-content-tertiary" data-note>
      {{ t.note(t.days(fmt(summary.observedLeadTime)), summary.arrivalRate === null ? '—' : t.perDay(fmt(summary.arrivalRate), unitText)) }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { cfdPoints, summarizeFlow, type CfdPoint, type CfdSnapshot } from './utils/cumulativeFlow'
import { useLocale } from '../shared/config'

/**
 * CumulativeFlowChart —— 累積流量圖（CFD）
 *
 * 每天各階段的件數疊成帶狀，完成在最下面。兩條邊界的垂直距離是在製（WIP），水平距離是交期；
 * 某條帶狀越來越寬，代表那一站的進來比出去快——就是瓶頸。上方摘要是平均 WIP、產出率、利特爾法則估算的交期與瓶頸階段。
 */
export interface CumulativeFlowChartProps {
  /** 每天的快照：{ date, counts: { 階段: 件數 } }；完成階段是累計數 */
  data: CfdSnapshot[]
  /** 階段，依流程順序（最後一個是完成） */
  stages: string[]
  /** 起算階段（承諾點）：WIP 與交期從這裡開始算；不給時三個階段以上跳過第一個（待辦） */
  startStage?: string | null
  /** 件數單位 */
  unit?: string
  /** 各階段顏色（依 stages 順序） */
  stageColors?: string[]
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.cfd)

const props = withDefaults(defineProps<CumulativeFlowChartProps>(), {
  startStage: null,
  unit: undefined,
  stageColors: () => [],
  width: 760,
  height: 320,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  emptyText: undefined,
})

const emit = defineEmits<{
  /** 點選或按 Enter 選定某一天 */
  (e: 'select', point: CfdPoint): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props as unknown as { width: number; height: number; autoResize: boolean; debounceDelay: number }, (s) => emit('chart-resize', s))

const DAY = 86_400_000
const points = computed(() => cfdPoints(props.data, props.stages, props.startStage))
const summary = computed(() => summarizeFlow(points.value, props.stages, props.startStage))
const unitText = computed(() => props.unit ?? t.value.unit)
/** 圖例與提示依流程順序（完成在最後） */
const order = computed(() => props.stages.map((_, k) => k))
const colorOf = (k: number) => props.stageColors[k] ?? chartPalette.categorical[k % chartPalette.categorical.length]

// ---- 版面 ----
const M = { l: 44, r: 16, t: 16, b: 24 }
const svgWidth = computed(() => Math.max(effectiveWidth.value, 300))
const plotW = computed(() => svgWidth.value - M.l - M.r)
const plotH = computed(() => props.height - M.t - M.b)
const xScale = computed(() => {
  const ts = points.value.map((p) => p.t)
  const lo = ts[0] ?? 0
  const hi = ts[ts.length - 1] ?? 0
  return d3.scaleUtc().domain([new Date(lo), new Date(hi === lo ? lo + DAY : hi)]).range([M.l, M.l + plotW.value])
})
const sx = (t: number) => xScale.value(new Date(t))
const yScale = computed(() =>
  d3
    .scaleLinear()
    .domain([0, Math.max(1, ...points.value.map((p) => p.cum[0] ?? 0))])
    .range([M.t + plotH.value, M.t])
    .nice(),
)
const sy = (v: number) => yScale.value(v)
const yTicks = computed(() => yScale.value.ticks(5))
const xTicks = computed(() => xScale.value.ticks(Math.max(4, Math.floor(plotW.value / 70))))
const dateTick = (d: Date) => d3.utcFormat('%m/%d')(d)

const bands = computed(() => {
  const last = props.stages.length - 1
  return props.stages.map((stage, k) => {
    const area = d3
      .area<CfdPoint>()
      .x((p) => sx(p.t))
      .y0((p) => sy(k === last ? 0 : p.cum[k + 1]))
      .y1((p) => sy(p.cum[k]))
    return { stage, d: area(points.value) ?? '' }
  })
})

// ---- 文字 ----
const fmt = (v: number) => d3.format(',.3~f')(Math.round(v * 10) / 10)
const fmtInt = (v: number) => d3.format(',.0f')(v)
const qty = (v: number) => t.value.items(fmt(v), unitText.value)
const pointAria = (p: CfdPoint | undefined) => {
  if (!p) return ''
  const parts = props.stages.map((s, k) => t.value.stagePart(s, fmt(p.counts[k]))).join(t.value.listSep)
  return t.value.pointLabel(p.date, parts, fmt(p.wip), p.leadTime === null ? t.value.notReached : t.value.days(fmt(p.leadTime)))
}

// ---- 游標、提示與鍵盤 ----
const cursor = ref(0)
const hovering = ref(false)
const focused = ref(false)
const highlight = ref<number | null>(null)
const cur = computed(() => (hovering.value || focused.value ? points.value[Math.min(cursor.value, points.value.length - 1)] : undefined))
/** WIP 標籤原則上放在游標右邊（水平的交期線也往右），太靠右邊界時改放左邊 */
const labelLeft = computed(() => (cur.value ? sx(cur.value.t) > M.l + plotW.value - 70 : false))
/**
 * 提示框原則上放在游標左邊（避開往右的交期線與 WIP 標籤）；左邊放不下時改放右邊。
 * WIP 標籤也在左邊時（靠右邊界），提示框改貼底部——累積線往右上升，那時標記都在上半部。
 */
const tipStyle = computed(() => {
  const x = cur.value ? sx(cur.value.t) : 0
  const onLeft = x - M.l >= 180
  const vertical = onLeft && labelLeft.value ? { bottom: `${M.b + 4}px` } : { top: `${M.t}px` }
  return { ...vertical, left: onLeft ? undefined : `${x + 12}px`, right: onLeft ? `${svgWidth.value - x + 12}px` : undefined }
})
function nearest(x: number) {
  const t = xScale.value.invert(x).getTime()
  const i = d3.bisector((p: CfdPoint) => p.t).center(points.value, t)
  return Math.max(0, Math.min(points.value.length - 1, i))
}
function onMove(e: PointerEvent) {
  const box = (e.currentTarget as SVGRectElement).ownerSVGElement?.getBoundingClientRect()
  cursor.value = nearest(e.clientX - (box?.left ?? 0))
  hovering.value = true
}
function select(i: number) {
  const p = points.value[i]
  if (p) emit('select', p)
}
function onKey(e: KeyboardEvent) {
  const n = points.value.length
  let j = cursor.value
  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') j = j + 1
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') j = j - 1
  else if (e.key === 'PageUp') j = j + 7
  else if (e.key === 'PageDown') j = j - 7
  else if (e.key === 'Home') j = 0
  else if (e.key === 'End') j = n - 1
  else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    select(cursor.value)
    return
  } else if (e.key === 'Escape') {
    focused.value = false
    return
  } else return
  e.preventDefault()
  cursor.value = Math.max(0, Math.min(n - 1, j))
  focused.value = true
}

defineExpose({
  /** 每個時間點的累計、WIP 與交期 */
  points: () => points.value,
  /** 平均 WIP、產出率、交期與瓶頸 */
  summary: () => summary.value,
})
</script>

<style scoped>
.cfd-svg:focus-visible .cfd-focus {
  stroke: rgb(var(--t-stroke-focus));
  stroke-width: 2;
}
</style>
