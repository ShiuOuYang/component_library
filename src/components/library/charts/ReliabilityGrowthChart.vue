<template>
  <div ref="containerRef" class="reliability-growth-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <dl v-if="times.length" class="flex flex-wrap gap-x-4 gap-y-1 text-xs" data-summary>
        <div class="flex gap-1"><dt class="text-content-secondary">{{ t.failures }}</dt><dd class="font-semibold tabular-nums text-content-primary">{{ num(times.length) }}</dd></div>
        <div class="flex gap-1"><dt class="text-content-secondary">{{ t.testTime }}</dt><dd class="font-semibold tabular-nums text-content-primary">{{ hours(endT) }}</dd></div>
        <div class="flex gap-1">
          <dt class="text-content-secondary">{{ t.beta }}</dt>
          <dd class="font-semibold tabular-nums" :style="{ color: current ? trendColor(current.beta) : undefined }" data-beta>{{ current ? t.betaValue(fix(current.beta), trendText(current.beta)) : '—' }}</dd>
        </div>
        <div class="flex gap-1"><dt class="text-content-secondary">{{ t.instMtbf }}</dt><dd class="font-semibold tabular-nums text-content-primary" data-inst-mtbf>{{ current ? hours(instantMtbf(current)) : '—' }}</dd></div>
        <div class="flex gap-1"><dt class="text-content-secondary">{{ t.cumMtbf }}</dt><dd class="font-semibold tabular-nums text-content-primary" data-cum-mtbf>{{ hours(endT / times.length) }}</dd></div>
      </dl>
    </div>
    <p v-if="times.length && props.mtbfTarget" class="text-xs" :style="{ color: targetInfo.color }" data-target>{{ targetInfo.text }}</p>

    <p v-if="!times.length" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <div v-else class="relative">
    <svg
      :width="svgWidth"
      :height="svgHeight"
      class="rg-svg block select-none touch-pan-y touch-pinch-zoom"
      role="img"
      tabindex="0"
      :aria-label="ariaLabel"
      data-plot
      @keydown="onKeydown"
      @blur="clearHover"
      @mouseleave="clearHover"
    >
      <g aria-hidden="true">
        <line v-for="tk in xTicks" :key="`gx${tk}`" :x1="sx(tk)" :x2="sx(tk)" :y1="M.t" :y2="M.t + plotH" :style="{ stroke: chartTheme.grid }" />
        <line v-for="tk in yTicks" :key="`gy${tk}`" :x1="M.l" :x2="svgWidth - M.r" :y1="sy(tk)" :y2="sy(tk)" :style="{ stroke: chartTheme.grid }" />
        <text v-for="tk in xLabels" :key="`x${tk}`" :x="sx(tk)" :y="M.t + plotH + 16" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ xTickText(tk) }}</text>
        <text v-for="tk in yTicks" :key="`y${tk}`" :x="M.l - 6" :y="sy(tk)" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ yTickText(tk) }}</text>
        <text :x="svgWidth - M.r" :y="svgHeight - 4" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ t.xAxis(unitText) }}</text>
        <text x="4" :y="M.t - 8" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ t.yAxis }}</text>
        <rect :x="M.l" :y="M.t" :width="plotW" :height="plotH" fill="none" :style="{ stroke: chartTheme.axis }" />
      </g>

      <!-- 改善點 -->
      <g v-for="(c, i) in cuts" :key="`c${c}`" aria-hidden="true" data-change-mark>
        <line :x1="sx(c)" :x2="sx(c)" :y1="M.t" :y2="M.t + plotH" stroke-dasharray="5 3" stroke-width="1.5" :style="{ stroke: chartTheme.text }" />
        <text :x="sx(c) + 4" :y="M.t + 12" font-size="10" font-weight="600" paint-order="stroke" stroke-width="3" stroke-linejoin="round" :style="{ fill: chartTheme.text, stroke: chartTheme.surface }">{{ t.changeLabel(i + 1) }}</text>
      </g>

      <!-- 擬合線 -->
      <g aria-hidden="true">
        <template v-for="(s, i) in segments" :key="`f${i}`">
          <path v-if="s.fit" :d="fitPath(s, s.start || lo, s.end)" fill="none" :stroke-width="emphSeg === i ? 3 : 2" :stroke-opacity="segDim(i) ? 0.2 : 1" :style="{ stroke: segColor(i) }" data-fit />
        </template>
        <path v-if="projection" :d="projection" fill="none" stroke-width="1.5" stroke-dasharray="4 4" :style="{ stroke: segColor(segments.length - 1) }" data-projection />
        <g v-if="targetT !== null && targetT > endT && targetT <= hi">
          <line :x1="sx(targetT)" :x2="sx(targetT)" :y1="M.t" :y2="M.t + plotH" stroke-dasharray="2 3" :style="{ stroke: chartPalette.good }" />
          <text :x="sx(targetT) - 4" :y="M.t + plotH - 6" text-anchor="end" font-size="10" font-weight="600" paint-order="stroke" stroke-width="3" stroke-linejoin="round" :style="{ fill: chartTheme.success, stroke: chartTheme.surface }" data-target-mark>{{ t.targetLabel(hours(props.mtbfTarget!)) }}</text>
        </g>
      </g>

      <rect
        :x="M.l"
        :y="M.t"
        :width="plotW"
        :height="plotH"
        fill="transparent"
        class="cursor-crosshair"
        aria-hidden="true"
        data-hover-area
        :data-hit="props.readonly ? undefined : ''"
        @mousemove="onMove"
        @pointermove="onTouchMove"
        @click="onPlotClick"
      />

      <!-- 故障點 -->
      <g aria-hidden="true" pointer-events="none">
        <circle
          v-for="(tm, k) in times"
          :key="`p${k}`"
          :cx="sx(tm)"
          :cy="sy(k + 1)"
          :r="selIndex === k ? 6 : hoverIndex === k ? 5.5 : 3.5"
          :style="{ fill: segColor(segIndexOf(tm)), stroke: selIndex === k ? chartTheme.text : chartTheme.surface }"
          :stroke-width="selIndex === k ? 2 : 1"
          :fill-opacity="segDim(segIndexOf(tm)) ? 0.25 : 1"
          :data-point="k"
        />
      </g>
    </svg>
      <div
        v-if="tip"
        v-tip
        class="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
        role="tooltip"
        :style="tip.style"
        data-tooltip
        data-export-ignore
      >
        <div class="font-semibold text-content-primary">{{ tip.title }}</div>
        <div v-for="(line, i) in tip.lines" :key="i" class="tabular-nums text-content-secondary">{{ line }}</div>
      </div>
    </div>
    <p v-if="selectedInfo" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-primary pointer-coarse:gap-y-2" data-selected-text>
      {{ selectedInfo }}
      <button type="button" class="rg-link touch-target" data-export-ignore data-clear-selection @click="setSelected(null)">{{ t.clear }}</button>
    </p>

    <!-- 區段 -->
    <div v-if="times.length" v-scroll-region.pin="t.segmentTable" class="chart-scroller relative grid grid-cols-1 overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus">
      <table class="w-full whitespace-nowrap text-xs tabular-nums" data-segments>
        <thead>
          <tr class="text-left text-content-secondary">
            <th scope="col" class="py-1 pr-3 font-medium">{{ t.colSegment }}</th>
            <th scope="col" class="py-1 pr-3 text-right font-medium">{{ t.failures }}</th>
            <th scope="col" class="py-1 pr-3 text-right font-medium">β</th>
            <th scope="col" class="py-1 pr-3 text-right font-medium">λ</th>
            <th scope="col" class="py-1 pr-3 text-right font-medium">{{ t.colMtbf }}</th>
            <th scope="col" class="py-1 pr-3 font-medium">{{ t.colTrend }}</th>
            <th v-if="!props.readonly && cuts.length" scope="col" class="py-1 font-medium"><span class="sr-only">{{ t.colAction }}</span></th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(s, i) in segments"
            :key="`s${i}`"
            class="border-t border-stroke-light text-content-primary"
            :class="emphSeg === i ? 'bg-surface-secondary' : ''"
            :data-segment="i"
            @mouseenter="hoverSeg = i"
            @mouseleave="hoverSeg = null"
          >
            <th scope="row" class="py-1 pr-3 text-left font-normal" :class="{ 'bg-surface-secondary': emphSeg === i }">
              <button
                type="button"
                class="rounded text-left hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
                :class="focusSeg === i ? 'underline underline-offset-2' : ''"
                :aria-pressed="focusSeg === i"
                :data-segment-focus="i"
                @click="toggleFocus(i)"
              >
                <span class="mr-1.5 inline-block size-2.5 rounded-full align-middle" :style="{ background: segColor(i) }" aria-hidden="true"></span>{{ t.segmentRange(hours(s.start), hours(s.end)) }}
              </button>
            </th>
            <td class="py-1 pr-3 text-right">{{ num(s.times.length) }}</td>
            <td class="py-1 pr-3 text-right">{{ s.fit ? fix(s.fit.beta) : '—' }}</td>
            <td class="py-1 pr-3 text-right">{{ s.fit ? lambdaText(s.fit.lambda) : '—' }}</td>
            <td class="py-1 pr-3 text-right">{{ s.fit ? hours(instantMtbf(s.fit)) : '—' }}</td>
            <td class="py-1 pr-3" :style="{ color: s.fit ? trendColor(s.fit.beta) : undefined }">{{ s.fit ? trendText(s.fit.beta) : t.tooFew }}</td>
            <td v-if="!props.readonly && cuts.length" class="py-1 text-right">
              <ChptButton v-if="i > 0" size="xs" color="secondary" is-outline icon="close" :aria-label="t.removeChange(i)" data-export-ignore data-remove-change @click="removeCut(s.start)">{{ t.remove }}</ChptButton>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <!-- 放在表格下方：點表格裡的區段時，那一列不會往下掉 -->
    <p v-if="focusSeg !== null" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-primary pointer-coarse:gap-y-2" data-focus-text>
      {{ t.segmentFocus(focusSeg + 1) }}
      <button type="button" class="rg-link touch-target" data-export-ignore data-clear-focus @click="toggleFocus(focusSeg)">{{ t.clear }}</button>
    </p>

    <div v-if="!props.readonly && times.length" class="flex flex-wrap items-end gap-2" data-export-ignore data-add-change>
      <div class="w-40"><ChptInputNumber v-model="draftCut" size="sm" :label="t.changeAt(unitText)" :min="0" full-width /></div>
      <ChptButton size="sm" color="primary" is-outline icon="add" :disabled="!canAdd(draftCut)" data-add-change-btn @click="addCut(draftCut!)">{{ t.addChange }}</ChptButton>
      <span class="pb-2 text-xs text-content-tertiary">{{ t.hint }}</span>
    </div>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import * as d3 from 'd3'
import ChptButton from '../ui/ChptButton.vue'
import ChptInputNumber from '../ui/ChptInputNumber.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { useFollowItem } from './composables/useFollowItem'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { useKeepFocus } from './composables/useKeepFocus'
import { placeLabels } from './utils/labelPlacement'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { crowExpected, growthSegments, instantMtbf, timeToMtbf, type GrowthSegment } from './utils/reliabilityGrowth'
import { numberText, ticksFormat } from './utils/numberText'
import { useLocale } from '../shared/config'
import { vScrollRegion } from '../shared/scrollRegion'
import { isShortcut } from '../shared/typing'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * ReliabilityGrowthChart —— 可靠度成長圖（Crow-AMSAA）
 *
 * log-log 座標：橫軸累積運轉時間、縱軸累積故障數，每個故障一個點，擬合線 N(t) = λt^β 的斜率就是 β（< 1 表示可靠度在成長）。
 * 標上改善點（設計變更、對策導入）後，前後分段各自估計 β。給了目標 MTBF 時，用最後一段推估還要多久才能達到。
 */
export interface ReliabilityGrowthPoint {
  /** 依時間排序後的序號（從 0 起算） */
  index: number
  /** 第幾次故障（從 1 起算） */
  count: number
  time: number
  /** 到這次故障為止的累計 MTBF（time ÷ count） */
  cumMtbf: number
  /** 所屬區段 */
  segment: number
  /** 所屬區段擬合模型在這個時間的瞬時 MTBF；該段故障太少時為 null */
  instMtbf: number | null
}
export interface ReliabilityGrowthChartProps {
  /** 各次故障發生時的累積運轉時間 */
  failures: number[]
  /** 觀測結束時間（定時截尾）；沒給時用最後一次故障（定數截尾） */
  endTime?: number | null
  /** 改善點（v-model:changePoints） */
  changePoints?: number[]
  /** 目標 MTBF */
  mtbfTarget?: number | null
  /** 時間單位（顯示用） */
  unit?: string
  /** 不能新增或移除改善點 */
  readonly?: boolean
  /** 選取的故障（依時間排序後的序號，從 0 起算，v-model:selected） */
  selected?: number | null
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.reliabilityGrowth)

const props = withDefaults(defineProps<ReliabilityGrowthChartProps>(), {
  endTime: null,
  changePoints: () => [],
  mtbfTarget: null,
  unit: undefined,
  readonly: false,
  selected: null,
  width: 760,
  height: 360,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'update:changePoints', points: number[]): void
  (e: 'point-hover', detail: ReliabilityGrowthPoint | null): void
  (e: 'point-click', detail: ReliabilityGrowthPoint): void
  (e: 'update:selected', index: number | null): void
  (e: 'segment-click', index: number): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()
/** 目前的改善點；沒綁 v-model:change-points 時自己記著 */
const changes = useOwnValue<number[]>(() => props.changePoints, (v) => emit('update:changePoints', v), 'changePoints')

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
const { onPointermove: onTouchMove } = useTouchHover(containerRef, {
  clear: () => {
    clearHover()
    hoverSeg.value = null
  },
  follow: onMove,
  marks: '[data-hover-area]',
  data: () => props.failures,
})
/** 圖的高度：在 ChptChartFrame 裡配合外框，其他地方就是 height */
const svgHeight = useFrameHeight(props, { min: () => 180 })

const times = computed(() => props.failures.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b))
const endT = computed(() => Math.max(props.endTime ?? 0, times.value.length ? times.value[times.value.length - 1] : 0))
const segments = computed(() => growthSegments(times.value, changes.value, endT.value))
const cuts = computed(() => segments.value.slice(1).map((s) => s.start))
const current = computed(() => segments.value[segments.value.length - 1]?.fit ?? null)
const targetT = computed(() => (current.value && props.mtbfTarget ? timeToMtbf(current.value, props.mtbfTarget) : null))
const unitText = computed(() => props.unit ?? t.value.unit)

// ---- 文字 ----
const num = (v: number) => d3.format(',')(v)
const fix = (v: number) => d3.format('.2f')(v)
const POWERS = '⁰¹²³⁴⁵⁶⁷⁸⁹'
/** 模型參數 λ 常常很小：不到 0.0001 的寫成 9.33×10⁻⁵ */
function lambdaText(v: number): string {
  if (!(v > 0 && v < 1e-4)) return numberText(v, 3)
  const [head, exp] = v.toExponential(2).split('e-')
  return `${Number(head)}×10⁻${exp.replace(/\d/g, (d) => POWERS[Number(d)])}`
}
/** 整數就好；個位數以下的（0.35 小時）留兩位有效數字 */
const hours = (v: number) => t.value.hours(numberText(v, 2), unitText.value)
const trendText = (b: number) => (b < 0.95 ? t.value.improving : b > 1.05 ? t.value.worsening : t.value.flat)
const trendColor = (b: number) => (b < 0.95 ? chartTheme.success : b > 1.05 ? chartTheme.danger : chartTheme.textMuted)
const segColor = (i: number) => chartPalette.categorical[i % chartPalette.categorical.length]
const segIndexOf = (tm: number) => Math.max(0, segments.value.findIndex((s) => tm > s.start && tm <= s.end))
const targetInfo = computed(() => {
  const target = props.mtbfTarget!
  const cur = current.value
  if (!cur) return { text: t.value.targetUnknown, color: chartTheme.textMuted }
  if (instantMtbf(cur) >= target) return { text: t.value.targetMet(hours(target)), color: chartTheme.success }
  if (targetT.value === null) return { text: t.value.targetNever(hours(target)), color: chartTheme.danger }
  return { text: t.value.targetAt(hours(target), hours(targetT.value), hours(targetT.value - endT.value)), color: chartTheme.text }
})
const ariaLabel = computed(
  () =>
    t.value.chartLabel(props.title || t.value.title, num(times.value.length), hours(endT.value), current.value ? fix(current.value.beta) : '—', num(cuts.value.length)) +
    (props.readonly ? t.value.keyHintReadonly : t.value.keyHint),
)

// ---- 版面 ----
const M = { l: 48, r: 16, t: 22, b: 40 }
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
const plotW = computed(() => svgWidth.value - M.l - M.r)
const plotH = computed(() => svgHeight.value - M.t - M.b)
const lo = computed(() => (times.value.length ? times.value[0] / 1.5 : 1))
const hi = computed(() => {
  // 目標時間不超過結束時間的 10 倍時一併畫進來
  const tt = targetT.value
  const far = tt !== null && tt > endT.value && tt <= endT.value * 10 ? tt : endT.value
  return far * 1.15
})
const xScale = computed(() => d3.scaleLog().domain([lo.value, hi.value]).range([M.l, svgWidth.value - M.r]))
const yMax = computed(() => {
  const s = segments.value[segments.value.length - 1]
  const atHi = s?.fit ? s.offset + crowExpected(s.fit, hi.value) : 0
  return Math.max(times.value.length, atHi) * 1.3
})
const yScale = computed(() => d3.scaleLog().domain([0.8, Math.max(2, yMax.value)]).range([M.t + plotH.value, M.t]))
const sx = (v: number) => xScale.value(v)
const sy = (v: number) => yScale.value(v)
/** 只留 1、2、5 × 10^k 的刻度 */
const niceLogTicks = (scale: d3.ScaleLogarithmic<number, number>) =>
  scale.ticks().filter((v) => {
    const m = v / 10 ** Math.floor(Math.log10(v) + 1e-9)
    return [1, 2, 5].some((k) => Math.abs(m - k) < 1e-6)
  })
const xTicks = computed(() => niceLogTicks(xScale.value))
const xTickText = computed(() => ticksFormat(xTicks.value, null, true))
/** 寫數字的刻度：太密時先寫 10 的次方，其他放得下才寫 */
const xLabels = computed(() => {
  const isPower = (v: number) => Math.abs(Math.log10(v) - Math.round(Math.log10(v))) < 1e-6
  const order = [...xTicks.value].sort((a, b) => Number(isPower(b)) - Number(isPower(a)))
  const spots = placeLabels(order.map((v) => ({ text: xTickText.value(v), spots: [{ x: sx(v), y: 0, anchor: 'middle' }] })), { fontSize: 10, gap: 6 })
  return order.filter((_v, i) => spots[i])
})
const yTicks = computed(() => niceLogTicks(yScale.value).filter((v) => v >= 1))
const yTickText = computed(() => ticksFormat(yTicks.value, null, true))

const fitPath = (s: GrowthSegment, from: number, to: number) => {
  const fit = s.fit!
  const pts: [number, number][] = []
  const steps = 80
  for (let k = 0; k <= steps; k++) {
    const tm = from * (to / from) ** (k / steps)
    const y = s.offset + crowExpected(fit, tm)
    // 低於縱軸下限的部分不畫（不要沿著底邊拉成平線）
    if (y >= 0.8) pts.push([sx(tm), sy(y)])
  }
  return d3.line()(pts) ?? ''
}
const projection = computed(() => {
  const s = segments.value[segments.value.length - 1]
  if (!s?.fit || hi.value <= endT.value * 1.15 + 1e-9) return ''
  return fitPath(s, endT.value, hi.value / 1.15)
})

// ---- 改善點 ----
const draftCut = ref<number | null>(null)
const announcement = ref('')
const canAdd = (v: number | null) => v !== null && v > 0 && v < endT.value && !cuts.value.includes(v)
function addCut(v: number) {
  if (props.readonly || !canAdd(v)) return
  const next = [...cuts.value, v].sort((a, b) => a - b)
  changes.value = next
  announcement.value = t.value.added(hours(v))
  draftCut.value = null
}
function removeCut(v: number) {
  changes.value = cuts.value.filter((c) => c !== v)
  announcement.value = t.value.removed(hours(v))
}
function onPlotClick(e: MouseEvent) {
  const near = nearestIndex(e, 10)
  if (near !== null) {
    activate(near)
    return
  }
  if (props.readonly) return
  const rect = (e.currentTarget as SVGRectElement).getBoundingClientRect()
  const v = xScale.value.invert(M.l + (e.clientX - rect.left))
  // 取 2 位有效數字，方便閱讀
  addCut(Number(v.toPrecision(2)))
}

// ---- 互動：滑過、選取、強調區段 ----
const hoverIndex = ref<number | null>(null)
const selState = ref<number | null>(props.selected)
watch(
  () => props.selected,
  (v) => {
    selState.value = v
  },
)
// 🔧 記的是第幾次故障：補登一筆較早的故障後，會變成別的故障；跟著同一個時間，不在了就取消
const sameFailure = { items: () => times.value, id: (v: number) => v, mark: () => null }
useFollowItem({ ...sameFailure, state: hoverIndex, moved: (k) => k === null && emit('point-hover', null) })
useFollowItem({ ...sameFailure, state: selState, model: { name: 'selected', given: () => props.selected }, moved: (k) => emit('update:selected', k) })
const selIndex = computed(() => (selState.value !== null && selState.value >= 0 && selState.value < times.value.length ? selState.value : null))
const hoverSeg = ref<number | null>(null)
const focusSeg = ref<number | null>(null)
watch(segments, (ss) => {
  if (hoverSeg.value !== null && hoverSeg.value >= ss.length) hoverSeg.value = null
  // 重新載入時先清空的那一下不算
  if (focusSeg.value !== null && ss.length && focusSeg.value >= ss.length) focusSeg.value = null
})
/** 強調的區段：滑過表格那一列優先，其次是固定的 */
const emphSeg = computed(() => hoverSeg.value ?? focusSeg.value)
const segDim = (i: number) => emphSeg.value !== null && emphSeg.value !== i

function pointOf(k: number): ReliabilityGrowthPoint {
  const tm = times.value[k]
  const segment = segIndexOf(tm)
  const fit = segments.value[segment]?.fit ?? null
  return { index: k, count: k + 1, time: tm, cumMtbf: tm / (k + 1), segment, instMtbf: fit ? instantMtbf(fit, tm) : null }
}
function pointText(d: ReliabilityGrowthPoint): string {
  return t.value.pointText(d.count, hours(d.time), hours(d.cumMtbf))
}
const vTip = useTooltipFit()
useKeepFocus()
const tip = computed(() => {
  const k = hoverIndex.value
  if (k === null || k >= times.value.length) return null
  const d = pointOf(k)
  const lines = [t.value.atTime(hours(d.time)), t.value.cumMtbfAt(hours(d.cumMtbf))]
  if (d.instMtbf !== null) lines.push(t.value.instMtbfAt(hours(d.instMtbf)))
  if (segments.value.length > 1) lines.push(t.value.inSegment(d.segment + 1))
  return { title: t.value.failureN(d.count), lines, style: tooltipPlacement(sx(d.time), sy(d.count), svgWidth.value, svgHeight.value) }
})
const selectedInfo = computed(() => {
  const k = selIndex.value
  if (k === null) return ''
  const d = pointOf(k)
  return t.value.selected(d.count, hours(d.time))
})
function show(k: number): void {
  if (hoverIndex.value === k) return
  hoverIndex.value = k
  const d = pointOf(k)
  announcement.value = pointText(d)
  emit('point-hover', d)
}
function clearHover(): void {
  if (hoverIndex.value === null) return
  hoverIndex.value = null
  emit('point-hover', null)
}
function setSelected(k: number | null): void {
  selState.value = k
  emit('update:selected', k)
  announcement.value = k === null ? t.value.cleared : selectedInfo.value
}
function activate(k: number): void {
  emit('point-click', pointOf(k))
  setSelected(selIndex.value === k ? null : k)
}
function toggleFocus(i: number): void {
  emit('segment-click', i)
  focusSeg.value = focusSeg.value === i ? null : i
  announcement.value = focusSeg.value === null ? t.value.cleared : t.value.segmentFocus(i + 1)
}
/** 游標最近的故障點（像素距離 maxPx 以內） */
function nearestIndex(e: MouseEvent, maxPx: number): number | null {
  const svg = (e.currentTarget as SVGElement | null)?.ownerSVGElement
  const rect = svg?.getBoundingClientRect()
  const mx = e.clientX - (rect?.left ?? 0)
  const my = e.clientY - (rect?.top ?? 0)
  let best: number | null = null
  let bd = maxPx * maxPx
  times.value.forEach((tm, k) => {
    const d = (sx(tm) - mx) ** 2 + (sy(k + 1) - my) ** 2
    if (d < bd) {
      bd = d
      best = k
    }
  })
  return best
}
function onMove(e: MouseEvent) {
  const k = nearestIndex(e, 24)
  if (k === null) clearHover()
  else show(k)
}
/** 鍵盤：← → 逐次故障、Enter 選取、C 在這次故障後設／取消改善點、Esc 依序關提示、清選取、清強調 */
function onKeydown(e: KeyboardEvent) {
  if (isShortcut(e)) return
  const n = times.value.length
  if (!n) return
  const k = e.key
  const cur = hoverIndex.value ?? selIndex.value
  if (k === 'ArrowRight' || k === 'ArrowLeft' || k === 'Home' || k === 'End') {
    e.preventDefault()
    let i: number
    if (k === 'Home') i = 0
    else if (k === 'End') i = n - 1
    else if (cur === null) i = k === 'ArrowRight' ? 0 : n - 1
    else i = Math.max(0, Math.min(n - 1, cur + (k === 'ArrowRight' ? 1 : -1)))
    show(i)
    return
  }
  if ((k === 'Enter' || k === ' ') && hoverIndex.value !== null) {
    e.preventDefault()
    activate(hoverIndex.value)
    return
  }
  if ((k === 'c' || k === 'C') && hoverIndex.value !== null && !props.readonly) {
    e.preventDefault()
    const tm = times.value[hoverIndex.value]
    if (cuts.value.includes(tm)) removeCut(tm)
    else addCut(tm)
    return
  }
  if (k === 'Escape') {
    if (hoverIndex.value !== null) clearHover()
    else if (selIndex.value !== null) setSelected(null)
    else if (focusSeg.value !== null) toggleFocus(focusSeg.value)
    else return
    e.preventDefault()
  }
}

defineExpose({
  /** 各區段與估計結果 */
  segments: () => segments.value,
  /** 最後一段的估計結果 */
  current: () => current.value,
  /** 第 k 個故障（從 0 起算）的資訊 */
  point: (k: number) => (k >= 0 && k < times.value.length ? pointOf(k) : null),
})
</script>

<style scoped>
.rg-svg {
  outline: none;
}

.rg-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

.rg-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .rg-link:hover {
    text-decoration: underline;
  }
}

.rg-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
}
</style>
