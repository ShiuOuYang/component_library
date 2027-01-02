<template>
  <div class="cumulative-flow-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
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
        ref="svgRef"
        :width="svgWidth"
        :height="svgHeight"
        class="cfd-svg block touch-pan-y touch-pinch-zoom select-none outline-none"
        role="slider"
        tabindex="0"
        :aria-label="props.title || t.title"
        aria-valuemin="0"
        :aria-valuemax="points.length - 1"
        :aria-valuenow="cursor"
        :aria-valuetext="pointAria(points[cursor])"
        :aria-description="t.keyHint"
        @keydown="onKey"
        @focus="focused = isKeyboardFocus($event)"
        @blur="focused = false"
      >
        <g aria-hidden="true">
          <template v-for="tk in yTicks" :key="tk">
            <line :x1="M.l" :x2="svgWidth - M.r" :y1="sy(tk)" :y2="sy(tk)" :style="{ stroke: chartTheme.grid }" />
            <text :x="M.l - 6" :y="sy(tk)" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ yTickText(tk) }}</text>
          </template>
          <text v-for="tk in xTicks" :key="+tk" :x="sx(+tk)" :y="svgHeight - M.b + 14" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ dateTick(tk) }}</text>
        </g>
        <!-- 帶狀：完成在最下面。✅ 資料多時自成一層：滑過只動游標，帶子不用跟著重畫 -->
        <g :class="{ 'will-change-transform': points.length * props.stages.length > MANY_DOTS }" aria-hidden="true">
          <path
            v-for="(s, k) in bands"
            :key="s.stage"
            :d="s.d"
            :style="{ fill: colorOf(k), stroke: chartTheme.surface }"
            stroke-width="0.75"
            :fill-opacity="highlight === null || highlight === k ? 0.85 : 0.25"
            :data-band="s.stage"
          />
        </g>
        <!-- 選取的區間（拖曳中為虛線框） -->
        <rect
          v-if="rangeView"
          class="cfd-range"
          :class="{ 'is-dragging': rangeView.dragging }"
          :x="rangeView.x"
          :y="M.t"
          :width="rangeView.w"
          :height="plotH"
          data-range-band
          aria-hidden="true"
        />
        <!-- 選定的那一天 -->
        <line v-if="selectedT !== null" :x1="sx(selectedT)" :x2="sx(selectedT)" :y1="M.t" :y2="M.t + plotH" stroke-width="2" :style="{ stroke: chartPalette.primary }" data-selected-day aria-hidden="true" />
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
        <rect class="cfd-focus" :x="M.l" :y="M.t" :width="plotW" :height="plotH" fill="transparent" rx="2" @mousemove="onMove" @pointerdown="onPointerdown" @mouseleave="hovering = false" @click="onClick" />
      </svg>
      <!-- 提示 -->
      <div v-if="cur && (hovering || focused)" v-tip.left class="pointer-events-none absolute z-10 min-w-40 rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg" :style="tipStyle" data-tooltip role="tooltip" data-export-ignore>
        <p class="font-semibold text-content-primary">{{ cur.date }}</p>
        <p v-for="k in order" :key="k" class="flex items-center gap-1.5 tabular-nums text-content-secondary">
          <span class="inline-block size-2 rounded-sm" :style="{ background: colorOf(k) }"></span>{{ props.stages[k] }}<span class="ml-auto pl-3 text-content-primary">{{ fmt(cur.counts[k]) }}</span>
          <span v-if="curPrev" class="w-10 text-right text-content-tertiary" data-stage-delta>{{ signed(cur.counts[k] - curPrev.counts[k]) }}</span>
        </p>
        <p class="mt-0.5 flex border-t border-stroke-light pt-0.5 tabular-nums text-content-primary">{{ t.wip }}<span class="ml-auto pl-3">{{ fmt(cur.wip) }}</span></p>
        <p class="flex tabular-nums text-content-primary">
          {{ t.observedLeadTime }}<span class="ml-auto pl-3">{{ cur.leadTime === null ? t.notReached : t.days(fmt(cur.leadTime)) }}</span>
        </p>
      </div>
    </div>

    <!-- 區間摘要：拖曳（或 Shift + ←→）選取一段期間 -->
    <div v-if="rangeSummary" class="flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-md border border-stroke-light bg-surface-secondary text-content-primary px-3 py-1.5 text-xs pointer-coarse:gap-y-2" data-range-summary>
      <span class="font-semibold text-content-primary" data-range-dates>{{ t.rangeTitle(rangeSummary.from, rangeSummary.to, fmt(rangeSummary.days)) }}</span>
      <span class="text-content-secondary">{{ t.arrived }} <strong class="tabular-nums text-content-primary" data-range-arrived>{{ qty(rangeSummary.arrived) }}</strong></span>
      <span class="text-content-secondary">{{ t.completed }} <strong class="tabular-nums text-content-primary" data-range-completed>{{ qty(rangeSummary.completed) }}</strong></span>
      <span class="text-content-secondary">{{ t.wipChange }} <strong class="tabular-nums" :style="{ color: rangeSummary.wipChange > 0 ? chartTheme.danger : chartTheme.text }" data-range-wip>{{ signed(rangeSummary.wipChange) }}</strong></span>
      <span class="text-content-secondary">{{ t.avgWip }} <strong class="tabular-nums text-content-primary">{{ qty(rangeSummary.avgWip) }}</strong></span>
      <span class="text-content-secondary">{{ t.throughput }} <strong class="tabular-nums text-content-primary" data-range-throughput>{{ rangeSummary.throughput === null ? '—' : t.perDay(fmt(rangeSummary.throughput), unitText) }}</strong></span>
      <span class="text-content-secondary">{{ t.bottleneck }} <strong :style="{ color: rangeSummary.bottleneck ? chartTheme.danger : chartTheme.text }" data-range-bottleneck>{{ rangeSummary.bottleneck ? t.bottleneckDetail(rangeSummary.bottleneck.stage, fmt(rangeSummary.bottleneck.from), fmt(rangeSummary.bottleneck.to)) : t.noBottleneck }}</strong></span>
      <button type="button" class="cfd-link ml-auto touch-target" data-export-ignore data-clear-range @click="setRange(null)">{{ t.clear }}</button>
    </div>

    <ul v-if="points.length" class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary pointer-coarse:gap-y-2" data-legend>
      <li v-for="k in order" :key="stageKeys[k]" class="inline-flex items-center gap-1" :data-stage="props.stages[k]" @mouseenter="hoverStage = k" @mouseleave="hoverStage = null">
        <button type="button" class="cfd-legend inline-flex items-center gap-1 rounded px-1 touch-target" :class="pinned === stageKeys[k] ? 'bg-accent-subtle text-accent-on-subtle' : ''" :aria-pressed="pinned === stageKeys[k]" :data-pin-stage="props.stages[k]" @click="pinned = pinned === stageKeys[k] ? null : stageKeys[k]">
          <span class="inline-block size-2.5 rounded-sm" :style="{ background: colorOf(k) }" aria-hidden="true"></span>{{ props.stages[k] }}
        </button>
        <span v-if="summary.bottleneck?.stage === props.stages[k]" class="rounded bg-danger-subtle px-1 text-danger-on-subtle" data-bottleneck-tag>{{ t.legendBottleneck }}</span>
      </li>
    </ul>
    <p v-if="points.length && summary.observedLeadTime !== null" class="text-xs text-content-tertiary" data-note>
      {{ t.note(t.days(fmt(summary.observedLeadTime)), summary.arrivalRate === null ? '—' : t.perDay(fmt(summary.arrivalRate), unitText)) }}
    </p>
    <p class="sr-only" aria-live="polite">{{ live }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { useSpanDrag } from './composables/useSpanDrag'
import { useTooltipFit } from './composables/useTooltipFit'
import { isKeyboardFocus } from './utils/keyboardFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { useItemCursor } from './composables/useItemCursor'
import { useKeepFocus } from './composables/useKeepFocus'
import { usePresent } from './composables/usePresent'
import { cfdPoints, summarizeCfdRange, summarizeFlow, type CfdPoint, type CfdRangeSummary, type CfdSnapshot } from './utils/cumulativeFlow'
import { axisRoom } from './utils/axisLabels'
import { countTicks, numberText, ticksFormat } from './utils/numberText'
import { uniqueKeys } from './utils/trackItems'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { maxOf } from './utils/extent'
import { MANY_DOTS, lineRows } from './utils/thin'

/**
 * CumulativeFlowChart —— 累積流量圖（CFD）
 *
 * 每天各階段的件數疊成帶狀，完成在最下面。兩條邊界的垂直距離是在製（WIP），水平距離是交期；
 * 某條帶狀越來越寬，代表那一站的進來比出去快——就是瓶頸。上方摘要是平均 WIP、產出率、利特爾法則估算的交期與瓶頸階段。
 *
 * 互動：拖曳（或 Shift + ←→）選取一段期間，下方列出那段期間的新進、完成、WIP 變化、產出率與瓶頸（v-model:range）；
 * 點一下（或 Enter）選定某一天（v-model:selected）；點圖例釘選一個階段；提示框附上各階段與前一天的差異。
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
  /** 選取的期間 [起, 迄]（日期字串，與 data 的 date 相同；v-model:range） */
  range?: [string, string] | null
  /** 選定的日期（v-model:selected） */
  selected?: string | null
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
  range: null,
  selected: null,
})

const emit = defineEmits<{
  /** 點選或按 Enter 選定某一天 */
  (e: 'select', point: CfdPoint): void
  /** 選取一段期間後：那段期間的摘要 */
  (e: 'range-select', summary: CfdRangeSummary): void
  (e: 'update:range', range: [string, string] | null): void
  (e: 'update:selected', date: string | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
/** 圖的高度：在 ChptChartFrame 裡配合外框，其他地方就是 height */
const svgHeight = useFrameHeight(props, { min: () => 160 })

const DAY = 86_400_000
const points = computed(() => cfdPoints(props.data, props.stages, props.startStage))
const summary = computed(() => summarizeFlow(points.value, props.stages, props.startStage))
const unitText = computed(() => props.unit ?? t.value.unit)
/** 圖例與提示依流程順序（完成在最後） */
const order = computed(() => props.stages.map((_, k) => k))
const colorOf = (k: number) => props.stageColors[k] ?? chartPalette.categorical[k % chartPalette.categorical.length]

// ---- 版面 ----
const MY = { t: 16, b: 24 }
/** 左邊照最長的刻度留 */
const M = computed(() => ({ ...MY, r: 16, l: axisRoom(yTicks.value.map(yTickText.value), 10, { min: 44, max: svgWidth.value * 0.35 }) }))
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
const plotW = computed(() => svgWidth.value - M.value.l - M.value.r)
const plotH = computed(() => svgHeight.value - MY.t - MY.b)
const xScale = computed(() => {
  const ts = points.value.map((p) => p.t)
  const lo = ts[0] ?? 0
  const hi = ts[ts.length - 1] ?? 0
  return d3.scaleUtc().domain([new Date(lo), new Date(hi === lo ? lo + DAY : hi)]).range([M.value.l, M.value.l + plotW.value])
})
const sx = (t: number) => xScale.value(new Date(t))
const yScale = computed(() =>
  d3
    .scaleLinear()
    .domain([0, maxOf(points.value.map((p) => p.cum[0] ?? 0), 1)])
    .range([MY.t + plotH.value, MY.t])
    .nice(),
)
const sy = (v: number) => yScale.value(v)
const yTicks = computed(() => countTicks(yScale.value.ticks(5), () => points.value.every((p) => p.cum.every(Number.isInteger))))
const yTickText = computed(() => ticksFormat(yTicks.value))
// 刻度只寫日期：期間很短時 d3 會給半天一格，同一天就標了兩次
const xTicks = computed(() => xScale.value.ticks(Math.max(4, Math.floor(plotW.value / 70))).filter((d) => +d % DAY === 0))
const dateTick = (d: Date) => d3.utcFormat('%m/%d')(d)

const bands = computed(() => {
  const px = points.value.map((p) => sx(p.t))
  /** 每個階段的上緣；下緣是下一個階段的上緣，最後一個階段的下緣是 0 */
  const edges = [...props.stages.map((_, k) => points.value.map((p) => sy(p.cum[k]))), points.value.map(() => sy(0))]
  return props.stages.map((stage, k) => {
    const area = d3
      .area<number>()
      .x((i) => px[i])
      .y0((i) => edges[k + 1][i])
      .y1((i) => edges[k][i])
    // 天數比像素多很多時，只畫看得出差別的
    return { stage, d: area(lineRows(px, edges[k], edges[k + 1])) ?? '' }
  })
})

// ---- 文字 ----
/** 一位小數；小於 1 的（每天 0.35 噸）留兩位有效數字 */
const fmt = (v: number) => numberText(v, 2, 0, 1)
const qty = (v: number) => t.value.items(fmt(v), unitText.value)
const pointAria = (p: CfdPoint | undefined) => {
  if (!p) return ''
  const parts = props.stages.map((s, k) => t.value.stagePart(s, fmt(p.counts[k]))).join(t.value.listSep)
  return t.value.pointLabel(p.date, parts, fmt(p.wip), p.leadTime === null ? t.value.notReached : t.value.days(fmt(p.leadTime)))
}

// ---- 游標、提示與鍵盤 ----
const cursorAt = ref(0)
/** 停在第幾天；資料變短後停在最後一天 */
const cursor = computed({
  get: () => Math.max(0, Math.min(cursorAt.value, points.value.length - 1)),
  set: (i) => {
    cursorAt.value = i
  },
})
const hovering = ref(false)
const focused = ref(false)
const stageKeys = computed(() => uniqueKeys(props.stages))
const hoverStage = useItemCursor(() => stageKeys.value)
/** 點圖例釘選的階段；記名稱，階段增減或換了順序還是同一個 */
const pinned = usePresent(ref<string | null>(null), () => stageKeys.value)
const highlight = computed(() => hoverStage.value ?? (pinned.value === null ? null : stageKeys.value.indexOf(pinned.value)))
const live = ref('')
const cur = computed(() => (hovering.value || focused.value ? points.value[cursor.value] : undefined))
/** WIP 標籤原則上放在游標右邊（水平的交期線也往右），太靠右邊界時改放左邊 */
const labelLeft = computed(() => (cur.value ? sx(cur.value.t) > M.value.l + plotW.value - 70 : false))
const vTip = useTooltipFit()
useKeepFocus()
/** 提示框原則上放在游標左邊（v-tip.left）：交期線與 WIP 標籤都往右 */
const tipStyle = computed(() => {
  const p = cur.value
  if (!p) return {}
  const [top, bottom] = [sy(p.arrivals), sy(p.departures)]
  return tooltipPlacement(sx(p.t), (top + bottom) / 2, svgWidth.value, svgHeight.value, { h: bottom - top })
})
function nearest(x: number) {
  const t = xScale.value.invert(x).getTime()
  const i = d3.bisector((p: CfdPoint) => p.t).center(points.value, t)
  return Math.max(0, Math.min(points.value.length - 1, i))
}
const svgRef = ref<SVGSVGElement | null>(null)
const dayAt = (e: MouseEvent) => nearest(e.clientX - (svgRef.value?.getBoundingClientRect().left ?? 0))
function onMove(e: MouseEvent) {
  cursor.value = dayAt(e)
  hovering.value = true
}
useTouchHover(containerRef, {
  clear: () => {
    hovering.value = false
    focused.value = false
    hoverStage.value = null
  },
  marks: '.cfd-focus',
  data: () => props.data,
})
const curPrev = computed(() => {
  const c = cur.value
  if (!c) return null
  const i = points.value.indexOf(c)
  return i > 0 ? points.value[i - 1] : null
})
const signed = (v: number) => (v > 0 ? `+${fmt(v)}` : v < 0 ? `\u2212${fmt(-v)}` : '\u00b10')

// ---- 選定某一天 ----
const idxOf = (d: string | null) => (d === null ? -1 : points.value.findIndex((p) => p.date === d))
const selDay = ref<string | null>(props.selected)
watch(
  () => props.selected,
  (v) => (selDay.value = v),
)
const selectedT = computed(() => {
  const i = idxOf(selDay.value)
  return i < 0 ? null : points.value[i].t
})
function select(i: number) {
  const p = points.value[i]
  if (!p) return
  emit('select', p)
  const next = selDay.value === p.date ? null : p.date
  selDay.value = next
  emit('update:selected', next)
  live.value = next === null ? t.value.cleared : t.value.selectedDay(p.date)
}

// ---- 區間 ----
const rangeSel = ref<[string, string] | null>(props.range)
watch(
  () => props.range,
  (v) => (rangeSel.value = v),
)
const rangeIdx = computed<[number, number] | null>(() => {
  const r = rangeSel.value
  if (!r) return null
  const a = idxOf(r[0])
  const b = idxOf(r[1])
  return a < 0 || b < 0 ? null : [Math.min(a, b), Math.max(a, b)]
})
const rangeSummary = computed(() => (rangeIdx.value ? summarizeCfdRange(points.value, props.stages, rangeIdx.value[0], rangeIdx.value[1], props.startStage) : null))
function setRange(a: number | null, b = a): void {
  if (a === null || b === null) {
    if (!rangeSel.value) return
    rangeSel.value = null
    emit('update:range', null)
    live.value = t.value.cleared
    return
  }
  const lo = points.value[Math.min(a, b)]
  const hi = points.value[Math.max(a, b)]
  if (!lo || !hi) return
  rangeSel.value = [lo.date, hi.date]
  emit('update:range', rangeSel.value)
  const s = rangeSummary.value
  if (s) {
    emit('range-select', s)
    live.value = t.value.rangeTitle(s.from, s.to, fmt(s.days))
  }
}

// ---- 拖曳選取 ----
const { dragSpan, onPointerdown, consumeClick } = useSpanDrag({ enabled: () => true, indexAt: dayAt, onSelect: ([a, b]) => setRange(a, b) })
function onClick(e: MouseEvent) {
  if (consumeClick()) return
  onMove(e)
  select(cursor.value)
}
const rangeView = computed(() => {
  const dragging = !!dragSpan.value
  const r = dragSpan.value ?? rangeIdx.value
  if (!r || !points.value[r[0]] || !points.value[r[1]]) return null
  const x0 = sx(points.value[r[0]].t)
  const x1 = sx(points.value[r[1]].t)
  return { x: x0, w: Math.max(2, x1 - x0), dragging }
})
/** Shift + ←→ 延伸區間的起點 */
let anchor: number | null = null
function onKey(e: KeyboardEvent) {
  if (isShortcut(e)) return
  const n = points.value.length
  let j = cursor.value
  if (e.shiftKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
    e.preventDefault()
    if (anchor === null) anchor = cursor.value
    cursor.value = Math.max(0, Math.min(n - 1, j + (e.key === 'ArrowRight' ? 1 : -1)))
    focused.value = true
    setRange(anchor, cursor.value)
    return
  }
  if (e.key !== 'Shift') anchor = null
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
    // 依序：收起提示 → 清除區間 → 清除選定的日期
    // 🔧 滑鼠停在圖上或手指點開的提示原本收不掉
    if (hovering.value || focused.value) hovering.value = focused.value = false
    else if (rangeSel.value) setRange(null)
    else if (selDay.value !== null) {
      selDay.value = null
      emit('update:selected', null)
      live.value = t.value.cleared
    } else return
    e.preventDefault()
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
  /** 選取期間的摘要（沒有選取時為 null） */
  range: () => rangeSummary.value,
  /** 依日期選取期間；from 為 null 時清除 */
  selectRange: (from: string | null, to?: string) => (from === null ? setRange(null) : setRange(idxOf(from), idxOf(to ?? from))),
})
</script>

<style scoped>
.cfd-range {
  fill: rgb(var(--t-accent) / 0.1);
  stroke: rgb(var(--t-accent));
  stroke-width: 1;
  pointer-events: none;
}

.cfd-range.is-dragging {
  stroke-dasharray: 4 3;
}

.cfd-legend:focus-visible,
.cfd-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}

.cfd-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .cfd-link:hover {
    text-decoration: underline;
  }
}

.cfd-svg:focus-visible .cfd-focus {
  stroke: rgb(var(--t-stroke-focus));
  stroke-width: 2;
}
</style>
