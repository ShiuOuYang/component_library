<template>
  <div class="reliability-quadrant-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <dl v-if="plotted.length" class="ml-auto flex flex-wrap gap-x-4 gap-y-1 text-xs" data-summary>
        <div class="flex gap-1"><dt class="text-content-secondary">{{ t.targetMtbf }}</dt><dd class="font-semibold tabular-nums text-content-primary">{{ hours(targets.mtbf) }}</dd></div>
        <div class="flex gap-1"><dt class="text-content-secondary">{{ t.targetMttr }}</dt><dd class="font-semibold tabular-nums text-content-primary">{{ hours(targets.mttr) }}</dd></div>
        <!-- 0 台也寫：拖曳界線時這一列才不會忽長忽短，把圖推上推下 -->
        <div class="flex gap-1 sr-only-parent">
          <dt class="sr-only">{{ t.quadrants.critical }}</dt>
          <dd :class="counts.critical ? 'font-semibold text-danger' : 'text-content-secondary'" data-critical-count>{{ t.criticalCount(counts.critical) }}</dd>
        </div>
      </dl>
    </div>

    <div ref="containerRef" class="relative">
      <p v-if="!plotted.length" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? (stats.length ? t.noFailures : t.empty) }}</p>
      <svg v-else ref="svgRef" :width="svgWidth" :height="svgHeight" class="block select-none" :class="{ 'touch-pan-y touch-pinch-zoom': props.draggableTargets }" role="group" :aria-label="props.title || t.title">
        <g aria-hidden="true">
          <!-- 象限底色 -->
          <rect :x="M.l" :y="M.t" :width="tx - M.l" :height="ty - M.t" :style="{ fill: QCOLOR.critical }" fill-opacity="0.08" />
          <rect :x="tx" :y="ty" :width="svgWidth - M.r - tx" :height="M.t + plotH - ty" :style="{ fill: QCOLOR.good }" fill-opacity="0.08" />
          <line :x1="tx" :x2="tx" :y1="M.t" :y2="M.t + plotH" stroke-dasharray="5 3" :style="{ stroke: chartTheme.axis }" />
          <line :x1="M.l" :x2="svgWidth - M.r" :y1="ty" :y2="ty" stroke-dasharray="5 3" :style="{ stroke: chartTheme.axis }" />
          <text :x="M.l + 6" :y="M.t + 14" font-size="11" font-weight="600" :style="{ fill: chartTheme.danger }">{{ t.quadrants.critical }}</text>
          <text :x="svgWidth - M.r - 6" :y="M.t + 14" text-anchor="end" font-size="11" font-weight="600" :style="{ fill: chartTheme.textMuted }">{{ t.quadrants.maintainability }}</text>
          <text :x="M.l + 6" :y="ty + 14" font-size="11" font-weight="600" :style="{ fill: chartTheme.textMuted }">{{ t.quadrants.reliability }}</text>
          <text :x="svgWidth - M.r - 6" :y="ty + 14" text-anchor="end" font-size="11" font-weight="600" :style="{ fill: chartTheme.success }">{{ t.quadrants.good }}</text>
          <!-- 軸 -->
          <template v-for="tk in xTicks" :key="`x${tk}`">
            <line :x1="sx(tk)" :x2="sx(tk)" :y1="M.t + plotH" :y2="M.t + plotH + 4" :style="{ stroke: chartTheme.axis }" />
            <text :x="sx(tk)" :y="M.t + plotH + 16" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ xTickText(tk) }}</text>
          </template>
          <template v-for="tk in yTicks" :key="`y${tk}`">
            <line :x1="M.l - 4" :x2="M.l" :y1="sy(tk)" :y2="sy(tk)" :style="{ stroke: chartTheme.axis }" />
            <text :x="M.l - 6" :y="sy(tk)" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ yTickText(tk) }}</text>
          </template>
          <text :x="xTitle.x" :y="svgHeight - 4" text-anchor="middle" font-size="11" :style="{ fill: chartTheme.text }">{{ xTitle.text }}<title v-if="xTitle.full">{{ xTitle.full }}</title></text>
          <text :x="12" :y="M.t + plotH / 2" :transform="`rotate(-90, 12, ${M.t + plotH / 2})`" text-anchor="middle" font-size="11" :style="{ fill: chartTheme.text }">{{ t.yAxis(props.unit) }}</text>
        </g>
        <!-- 可拖曳的象限界線（點畫在後面，點擊點仍優先） -->
        <g v-if="props.draggableTargets && targets.mtbf !== null && targets.mttr !== null" data-target-handles>
          <line
            class="rq-handle cursor-ew-resize"
            :x1="tx"
            :x2="tx"
            :y1="M.t"
            :y2="M.t + plotH"
            stroke="transparent"
            stroke-width="12"
            tabindex="0"
            role="slider"
            :aria-label="t.dragMtbf"
            :aria-valuemin="(frozen?.x ?? xScale).domain()[0]"
            :aria-valuemax="(frozen?.x ?? xScale).domain()[1]"
            :aria-valuenow="targets.mtbf"
            :aria-valuetext="hours(targets.mtbf)"
            data-target-handle="mtbf"
            @pointerdown="targetDrag.mtbf.onPointerdown"
            @keydown="onHandleKey('mtbf', $event)"
          />
          <line
            class="rq-handle block cursor-ns-resize touch-none"
            @touchmove.prevent
            :x1="M.l"
            :x2="svgWidth - M.r"
            :y1="ty"
            :y2="ty"
            stroke="transparent"
            stroke-width="12"
            tabindex="0"
            role="slider"
            :aria-label="t.dragMttr"
            :aria-valuemin="(frozen?.y ?? yScale).domain()[0]"
            :aria-valuemax="(frozen?.y ?? yScale).domain()[1]"
            :aria-valuenow="targets.mttr"
            :aria-valuetext="hours(targets.mttr)"
            data-target-handle="mttr"
            @pointerdown="targetDrag.mttr.onPointerdown"
            @keydown="onHandleKey('mttr', $event)"
          />
        </g>
        <!-- 選取設備的軌跡 -->
        <g v-if="trailPoints.length > 1" aria-hidden="true" data-trail>
          <defs>
            <marker :id="`${uid}-arrow`" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" :style="{ fill: chartTheme.text }" />
            </marker>
          </defs>
          <path :d="trailPath" fill="none" stroke-width="1.5" stroke-dasharray="4 3" :style="{ stroke: chartTheme.text }" :marker-end="`url(#${uid}-arrow)`" />
          <g v-for="(p, i) in trailPoints" :key="i">
            <circle :cx="p.x" :cy="p.y" r="3" :style="{ fill: chartTheme.surface, stroke: chartTheme.text }" />
            <text v-if="trailLabels[i]" :x="trailLabels[i]!.x" :y="trailLabels[i]!.y" :text-anchor="trailLabels[i]!.anchor" font-size="10" :style="{ fill: chartTheme.textMuted }" data-trail-label>{{ p.label }}</text>
          </g>
        </g>
        <!-- 設備 -->
        <g
          v-for="s in plotted"
          :key="s.equipment"
          class="rq-point outline-none"
          role="button"
          tabindex="0"
          :aria-pressed="selectedEq === s.equipment"
          :aria-label="pointAria(s)"
          :data-eq="s.equipment"
          :data-quadrant="quadrantOf(s)"
          :data-dimmed="dimByQuad(s) || undefined"
          :opacity="dimByQuad(s) ? 0.3 : undefined"
          @click="select(s.equipment)"
          @keydown.esc="onEsc"
          @keydown.enter.prevent="select(s.equipment)"
          @keydown.space.prevent="select(s.equipment)"
          @mouseenter="tip = s.equipment"
          @mouseleave="tip = null"
          @focus="tip = s.equipment"
          @blur="tip = null"
        >
          <circle class="rq-ring" :cx="sx(s.mtbf!)" :cy="sy(s.mttr!)" :r="radius(s) + 4" fill="transparent" />
          <circle
            :cx="sx(s.mtbf!)"
            :cy="sy(s.mttr!)"
            :r="radius(s)"
            :style="{ fill: QCOLOR[quadrantOf(s)!], stroke: chartTheme.surface }"
            stroke-width="1.5"
            :fill-opacity="selectedEq && selectedEq !== s.equipment ? 0.4 : 0.9"
          />
          <text
            v-if="labelSpots.get(s.equipment)"
            :x="labelSpots.get(s.equipment)!.x"
            :y="labelSpots.get(s.equipment)!.y"
            :text-anchor="labelSpots.get(s.equipment)!.anchor"
            font-size="11"
            :font-weight="selectedEq === s.equipment ? 700 : 400"
            :style="{ fill: chartTheme.text }"
            aria-hidden="true"
            data-point-label
          >{{ s.equipment }}</text>
        </g>
      </svg>
      <div v-if="tipStat" v-tip class="pointer-events-none absolute z-10 min-w-44 rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg" :style="tipStyle" data-tooltip role="tooltip" data-export-ignore>
        <p class="font-semibold text-content-primary">{{ tipStat.equipment }}</p>
        <p class="text-content-secondary">{{ t.quadrants[quadrantOf(tipStat)!] }}</p>
        <dl class="mt-0.5 grid grid-cols-[auto_auto] gap-x-3 tabular-nums">
          <dt class="text-content-secondary">{{ t.failures }}</dt><dd class="text-right text-content-primary">{{ tipStat.failures }}</dd>
          <dt class="text-content-secondary">MTBF</dt><dd class="text-right text-content-primary">{{ hours(tipStat.mtbf) }}</dd>
          <dt class="text-content-secondary">MTTR</dt><dd class="text-right text-content-primary">{{ hours(tipStat.mttr) }}</dd>
          <dt class="text-content-secondary">{{ t.availability }}</dt><dd class="text-right text-content-primary">{{ pctOrDash(tipStat.availability) }}</dd>
        </dl>
      </div>
    </div>

    <ul v-if="plotted.length" class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-content-secondary pointer-coarse:gap-y-2" data-legend>
      <li v-for="q in QUADRANTS" :key="q">
        <!-- 點一下只看這個象限 -->
        <button
          type="button"
          class="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 touch-target"
          :class="quadLocal === q ? 'border-stroke-focus bg-surface-secondary text-content-primary' : 'border-transparent hover:bg-surface-secondary'"
          :aria-pressed="quadLocal === q"
          :data-quadrant-filter="q"
          @click="setQuadrant(quadLocal === q ? null : q)"
        >
          <span class="inline-block size-2.5 rounded-full" :style="{ background: QCOLOR[q] }" aria-hidden="true"></span>{{ t.quadrantHint[q] }}
          <span class="tabular-nums text-content-tertiary">{{ counts[q] }}</span>
        </button>
      </li>
      <li class="text-content-tertiary">{{ t.sizeHint }}</li>
    </ul>
    <div v-if="quadLocal && plotted.length" class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-content-secondary pointer-coarse:gap-y-2" data-quadrant-list>
      <span class="font-semibold text-content-primary" data-quadrant-title>{{ t.quadrantList(t.quadrants[quadLocal], members.length) }}</span>
      <button
        v-for="s in members"
        :key="s.equipment"
        type="button"
        class="rq-link tabular-nums touch-target"
        :class="selectedEq === s.equipment ? 'font-semibold' : ''"
        :aria-pressed="selectedEq === s.equipment"
        :data-list-eq="s.equipment"
        @click="select(s.equipment)"
      >
        {{ t.memberItem(s.equipment, hours(s.downtime)) }}
      </button>
      <button type="button" class="rq-link touch-target" data-export-ignore data-clear-quadrant @click="setQuadrant(null)">{{ t.clearFilter }}</button>
    </div>
    <p v-if="noFailure.length && plotted.length" class="text-xs text-content-secondary" data-no-failure>{{ t.noFailureList(noFailure.map((s) => s.equipment).join(t.listSep)) }}</p>
    <p v-if="selectedEq && props.periods.length && trailPoints.length < 2" class="text-xs text-content-tertiary" data-no-trail>{{ t.noTrail }}</p>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, useId, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { usePointerDrag } from './composables/usePointerDrag'
import { useTooltipFit } from './composables/useTooltipFit'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { useKeepFocus } from './composables/useKeepFocus'
import { centeredLabel, placeLabels, textBox, type Box, type TextSpot } from './utils/labelPlacement'
import {
  niceTarget,
  quadrantMembers,
  quadrantTargets,
  reliabilityQuadrant,
  reliabilityStats,
  reliabilityTrail,
  type FailureEvent,
  type ReliabilityPeriod,
  type ReliabilityQuadrant,
  type ReliabilityStat,
} from './utils/reliability'
import { numberText, ticksFormat } from './utils/numberText'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { maxOf } from './utils/extent'

/**
 * ReliabilityQuadrantChart —— 設備可靠度象限圖
 *
 * 由故障紀錄算出每台設備的 MTBF（x 軸，對數）與 MTTR（y 軸），以目標值或中位數分成四個象限：
 * 左上常壞又難修（優先處理）、左下常壞但好修（可靠度問題）、右上少壞但難修（維修性問題）、右下少壞好修。
 * 點的大小是停機時間。選取一台設備時，若給了 periods，會畫出它各期間的移動軌跡。
 */
export interface ReliabilityQuadrantChartProps {
  events: FailureEvent[]
  /** 觀察期間 */
  start: string | number
  end: string | number
  /** 設備清單（沒有故障的也會列為「期間內未故障」） */
  equipments?: string[]
  /** 象限界線（小時）；沒給時用中位數 */
  targetMtbf?: number
  targetMttr?: number
  /** 分期（例如每月），選取設備時畫出軌跡 */
  periods?: ReliabilityPeriod[]
  /** 選取的設備（v-model:selected） */
  selected?: string | null
  /** 時間單位（顯示用） */
  unit?: string
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  emptyText?: string
  /** 只看某個象限（v-model:quadrant），其他點淡化並列出該象限的設備 */
  quadrant?: ReliabilityQuadrant | null
  /** 可拖曳（或用方向鍵調整）象限界線，送出 update:targetMtbf / update:targetMttr */
  draggableTargets?: boolean
}

const i18n = useLocale()
const t = computed(() => i18n.value.reliability)
const uid = useId()

const props = withDefaults(defineProps<ReliabilityQuadrantChartProps>(), {
  equipments: () => [],
  targetMtbf: undefined,
  targetMttr: undefined,
  periods: () => [],
  selected: undefined,
  unit: 'h',
  width: 760,
  height: 380,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  emptyText: undefined,
  quadrant: null,
  draggableTargets: true,
})

const emit = defineEmits<{
  (e: 'update:selected', equipment: string | null): void
  (e: 'update:quadrant', quadrant: ReliabilityQuadrant | null): void
  (e: 'update:targetMtbf', hours: number): void
  (e: 'update:targetMttr', hours: number): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, { clear: () => (tip.value = null), marks: '[data-eq]' })
/** 圖的高度：在 ChptChartFrame 裡配合外框，其他地方就是 height */
const svgHeight = useFrameHeight(props, { min: () => 200 })

const QUADRANTS: ReliabilityQuadrant[] = ['critical', 'reliability', 'maintainability', 'good']
const QCOLOR: Record<ReliabilityQuadrant, string> = {
  critical: chartPalette.critical,
  reliability: chartPalette.warning,
  maintainability: chartPalette.categorical[6],
  good: chartPalette.good,
}

const stats = computed(() => reliabilityStats(props.events, props.start, props.end, props.equipments))
const plotted = computed(() => stats.value.filter((s) => s.mtbf !== null && s.mttr !== null))
const noFailure = computed(() => stats.value.filter((s) => s.mtbf === null))
// 界線：拖曳時先改本地值，放開才送出
const tMtbf = ref<number | undefined>(props.targetMtbf)
const tMttr = ref<number | undefined>(props.targetMttr)
watch(
  () => props.targetMtbf,
  (v) => (tMtbf.value = v),
)
watch(
  () => props.targetMttr,
  (v) => (tMttr.value = v),
)
const targets = computed(() => quadrantTargets(stats.value, { mtbf: tMtbf.value, mttr: tMttr.value }))
const quadrantOf = (s: ReliabilityStat) => reliabilityQuadrant(s, targets.value)
const counts = computed(() => {
  const c: Record<ReliabilityQuadrant, number> = { critical: 0, reliability: 0, maintainability: 0, good: 0 }
  for (const s of plotted.value) c[quadrantOf(s)!]++
  return c
})

// ---- 版面 ----
const M = { l: 52, r: 16, t: 12, b: 40 }
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
const plotW = computed(() => svgWidth.value - M.l - M.r)
const plotH = computed(() => svgHeight.value - M.t - M.b)
const xScale = computed(() => {
  const vals = [...plotted.value.map((s) => s.mtbf!), targets.value.mtbf ?? 1, ...trailStats.value.map((s) => s.mtbf ?? 1)].filter((v) => v > 0)
  const lo = Math.max(0.1, (d3.min(vals) ?? 1) / 1.6)
  const hi = Math.max(lo * 2, (d3.max(vals) ?? 10) * 1.6)
  return d3.scaleLog().domain([lo, hi]).range([M.l, M.l + plotW.value])
})
const yScale = computed(() => {
  const vals = [...plotted.value.map((s) => s.mttr!), targets.value.mttr ?? 0, ...trailStats.value.map((s) => s.mttr ?? 0)]
  return d3
    .scaleLinear()
    .domain([0, Math.max(1, (d3.max(vals) ?? 1) * 1.2)])
    .range([M.t + plotH.value, M.t])
    .nice()
})
// 拖曳中凍結比例尺，避免界線改變時軸跟著跳
const frozen = shallowRef<{ x: d3.ScaleLogarithmic<number, number>; y: d3.ScaleLinear<number, number> } | null>(null)
const sx = (v: number) => (frozen.value?.x ?? xScale.value)(v)
const sy = (v: number) => (frozen.value?.y ?? yScale.value)(v)
const tx = computed(() => sx(targets.value.mtbf ?? 1))
const ty = computed(() => sy(targets.value.mttr ?? 0))
/** 對數軸：只留 1、2、5 開頭的刻度，避免 1～9 每個都標 */
const xTicks = computed(() => xScale.value.ticks(4).filter((v) => ['1', '2', '5'].includes(v.toExponential()[0])))
const yTicks = computed(() => yScale.value.ticks(5))
const xTickText = computed(() => ticksFormat(xTicks.value))
const yTickText = computed(() => ticksFormat(yTicks.value))
const maxDown = computed(() => maxOf(plotted.value.map((s) => s.downtime), 1e-9))
const radius = (s: ReliabilityStat) => 5 + 9 * Math.sqrt(s.downtime / maxDown.value)
const xTitle = computed(() => centeredLabel(t.value.xAxis(props.unit), M.l + plotW.value / 2, svgWidth.value, 11))
/** 四個角落的象限名稱：設備名稱要讓開 */
const cornerBoxes = computed(() => {
  const [l, r] = [M.l + 6, svgWidth.value - M.r - 6]
  const [top, low] = [M.t + 14, ty.value + 14]
  const name = t.value.quadrants
  return [
    textBox(name.critical, { x: l, y: top, anchor: 'start' }, 11),
    textBox(name.maintainability, { x: r, y: top, anchor: 'end' }, 11),
    textBox(name.reliability, { x: l, y: low, anchor: 'start' }, 11),
    textBox(name.good, { x: r, y: low, anchor: 'end' }, 11),
  ]
})
/** 圓點四周可以寫字的位置：右、左、上、下 */
function around(x: number, y: number, r: number, fontSize: number): TextSpot[] {
  const mid = y + fontSize * 0.35
  return [
    { x: x + r + 4, y: mid, anchor: 'start' },
    { x: x - r - 4, y: mid, anchor: 'end' },
    { x, y: y - r - 4, anchor: 'middle' },
    { x, y: y + r + fontSize, anchor: 'middle' },
  ]
}
const dotBox = (s: ReliabilityStat): Box => {
  const [x, y, r] = [sx(s.mtbf!), sy(s.mttr!), radius(s)]
  return { left: x - r, right: x + r, top: y - r, bottom: y + r }
}
const labelRoom = computed(() => ({ left: M.l, right: svgWidth.value, top: M.t, bottom: M.t + plotH.value }))
/** 設備名稱：不壓到別的名稱，停機久的先挑位置；擠不下的不寫（滑過、點選看得到） */
const labelSpots = computed(() => {
  const list = [...plotted.value].sort((a, b) => b.downtime - a.downtime)
  const spots = placeLabels(
    list.map((s) => ({ text: s.equipment, spots: around(sx(s.mtbf!), sy(s.mttr!), radius(s), 11) })),
    { fontSize: 11, within: labelRoom.value, taken: cornerBoxes.value, marks: list.map((s) => dotBox(s)) },
  )
  return new Map(list.map((s, i) => [s.equipment, spots[i]]))
})

// ---- 文字 ----
/** 一位小數；不到 0.1 小時的留兩位有效數字，不會寫成 0.0 */
const hours = (v: number | null) => (v === null ? '—' : t.value.hours(v > 0 && v < 0.1 ? numberText(v, 2) : d3.format(',.1f')(v), props.unit))
const pctOrDash = (v: number | null) => (v === null ? '—' : d3.format('.1%')(v))
const pointAria = (s: ReliabilityStat) =>
  t.value.pointLabel(s.equipment, t.value.quadrants[quadrantOf(s)!], s.failures, hours(s.mtbf), hours(s.mttr), pctOrDash(s.availability))

// ---- 選取與軌跡 ----
const innerSelected = ref<string | null>(null)
// 🔧 選取的設備不在這批資料裡時不算，不然其他設備一直是淡的
const selectedEq = computed(() => {
  const eq = props.selected !== undefined ? props.selected : innerSelected.value
  return stats.value.some((s) => s.equipment === eq) ? eq : null
})
const announcement = ref('')
function select(eq: string) {
  const next = selectedEq.value === eq ? null : eq
  innerSelected.value = next
  emit('update:selected', next)
  announcement.value = next ? t.value.selected(next) : t.value.cleared
}
const trailStats = computed(() => (selectedEq.value && props.periods.length ? reliabilityTrail(props.events, selectedEq.value, props.periods) : []))
const trailPoints = computed(() =>
  trailStats.value.filter((s) => s.mtbf !== null && s.mttr !== null).map((s) => ({ x: sx(s.mtbf!), y: sy(s.mttr!), label: s.label })),
)
/** 軌跡的期間名稱：讓開設備名稱，從最近的開始挑位置 */
const trailLabels = computed(() => {
  const names = [...labelSpots.value].flatMap(([eq, spot]) => (spot ? [textBox(eq, spot, 11)] : []))
  return placeLabels(
    trailPoints.value.map((p) => ({ text: p.label, spots: [{ x: p.x + 6, y: p.y - 6, anchor: 'start' as const }, ...around(p.x, p.y, 3, 10)] })).reverse(),
    { fontSize: 10, within: labelRoom.value, taken: [...cornerBoxes.value, ...names] },
  ).reverse()
})
const trailPath = computed(() => trailPoints.value.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join(' '))

// ---- 象限篩選 ----
const quadLocal = ref<ReliabilityQuadrant | null>(props.quadrant)
watch(
  () => props.quadrant,
  (v) => (quadLocal.value = v),
)
function setQuadrant(q: ReliabilityQuadrant | null): void {
  quadLocal.value = q
  emit('update:quadrant', q)
  announcement.value = q ? t.value.filtered(t.value.quadrantHint[q]) : t.value.filterCleared
}
const members = computed(() => (quadLocal.value ? quadrantMembers(plotted.value, targets.value, quadLocal.value) : []))
const dimByQuad = (s: ReliabilityStat) => quadLocal.value !== null && quadrantOf(s) !== quadLocal.value
/** Esc 分層：先收提示，再取消選取，最後取消象限篩選 */
function onEsc(event: KeyboardEvent): void {
  if (tip.value !== null) tip.value = null
  else if (selectedEq.value) select(selectedEq.value)
  else if (quadLocal.value) setQuadrant(null)
  else return
  event.preventDefault()
}

// ---- 拖曳界線 ----
const svgRef = ref<SVGSVGElement | null>(null)
const dragTarget = (kind: 'mtbf' | 'mttr') => {
  const value = kind === 'mtbf' ? tMtbf : tMttr
  return usePointerDrag<{ before: number | undefined }>({
    threshold: 0,
    start: () => {
      if (!props.draggableTargets) return null
      frozen.value = { x: xScale.value, y: yScale.value }
      return { before: value.value }
    },
    move: (e) => {
      const scale = frozen.value
      if (!scale || !svgRef.value) return
      const r = svgRef.value.getBoundingClientRect()
      value.value = niceTarget(
        kind === 'mtbf'
          ? scale.x.invert(Math.max(M.l, Math.min(M.l + plotW.value, e.clientX - r.left)))
          : scale.y.invert(Math.max(M.t, Math.min(M.t + plotH.value, e.clientY - r.top)))
      )
    },
    end: () => {
      frozen.value = null
      commitTarget(kind)
    },
    press: () => (frozen.value = null),
    cancel: ({ before }) => {
      frozen.value = null
      value.value = before
    },
  })
}
const targetDrag = { mtbf: dragTarget('mtbf'), mttr: dragTarget('mttr') }
function commitTarget(kind: 'mtbf' | 'mttr'): void {
  const v = kind === 'mtbf' ? targets.value.mtbf : targets.value.mttr
  if (v === null) return
  if (kind === 'mtbf') emit('update:targetMtbf', v)
  else emit('update:targetMttr', v)
  announcement.value = t.value.targetSet(kind === 'mtbf' ? t.value.targetMtbf : t.value.targetMttr, hours(v))
}
/** 方向鍵：每次乘或除 1.1（取兩位有效數字） */
function onHandleKey(kind: 'mtbf' | 'mttr', e: KeyboardEvent): void {
  if (isShortcut(e)) return
  const cur = kind === 'mtbf' ? targets.value.mtbf : targets.value.mttr
  if (cur === null) return
  const up = e.key === 'ArrowRight' || e.key === 'ArrowUp'
  const down = e.key === 'ArrowLeft' || e.key === 'ArrowDown'
  if (!up && !down) return
  e.preventDefault()
  const base = Math.max(cur, 0.1)
  const next = niceTarget(up ? base * 1.1 : base / 1.1)
  if (kind === 'mtbf') tMtbf.value = next
  else tMttr.value = next
  commitTarget(kind)
}

const vTip = useTooltipFit()
useKeepFocus()
// ---- 提示 ----
const tip = ref<string | null>(null)
const tipStat = computed(() => plotted.value.find((s) => s.equipment === tip.value) ?? null)
const tipStyle = computed(() => {
  const s = tipStat.value!
  return tooltipPlacement(sx(s.mtbf!), sy(s.mttr!), svgWidth.value, svgHeight.value)
})

defineExpose({
  /** 各設備的統計 */
  stats: () => stats.value,
  /** 象限界線 */
  targets: () => targets.value,
  /** 某台設備的象限 */
  quadrant: (equipment: string) => {
    const s = stats.value.find((x) => x.equipment === equipment)
    return s ? quadrantOf(s) : null
  },
  /** 只看某個象限；null 顯示全部 */
  filterQuadrant: (q: ReliabilityQuadrant | null) => setQuadrant(q),
  /** 某個象限的設備（依停機時間由多到少） */
  members: (q: ReliabilityQuadrant) => quadrantMembers(plotted.value, targets.value, q),
})
</script>

<style scoped>
.rq-point {
  cursor: pointer;
}
.rq-point:focus-visible .rq-ring {
  stroke: rgb(var(--t-stroke-focus));
  stroke-width: 2;
}
.rq-handle {
  outline: none;
}
/* 手指沒有滑鼠準：可以抓的範圍加寬 */
@media (pointer: coarse) {
  .rq-handle {
    stroke-width: 28px;
  }
}
.rq-handle:focus-visible {
  stroke: rgb(var(--t-stroke-focus));
  stroke-opacity: 0.35;
}
@media (hover: hover) and (pointer: fine) {
  .rq-handle:hover {
    stroke: rgb(var(--t-stroke-focus));
    stroke-opacity: 0.35;
  }
}
.rq-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}
@media (hover: hover) and (pointer: fine) {
  .rq-link:hover {
    text-decoration: underline;
  }
}
.rq-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
