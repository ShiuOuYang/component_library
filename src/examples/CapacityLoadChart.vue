<template>
  <div class="capacity-load-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <div v-if="centers.length > 1" class="inline-flex flex-wrap overflow-hidden rounded-md border border-stroke-default" role="group" :aria-label="t.workCenter">
        <button v-for="c in centers" :key="c" type="button" :class="SEG" :aria-pressed="wc === c" :data-wc="c" @click="setWc(c)">{{ c }}</button>
      </div>
      <dl v-if="loads.length" class="ml-auto flex flex-wrap gap-x-4 gap-y-1 text-xs" data-summary>
        <div class="flex gap-1"><dt class="text-content-secondary">{{ t.load }}</dt><dd class="font-semibold tabular-nums text-content-primary">{{ hrs(summary.load) }}</dd></div>
        <div class="flex gap-1"><dt class="text-content-secondary">{{ t.capacity }}</dt><dd class="font-semibold tabular-nums text-content-primary">{{ hrs(summary.capacity) }}</dd></div>
        <div class="flex gap-1">
          <dt class="text-content-secondary">{{ t.peak }}</dt>
          <dd class="font-semibold tabular-nums" :style="{ color: summary.peak !== null && summary.peak > 1 ? chartTheme.danger : chartTheme.text }" data-peak>{{ summary.peak === null ? '—' : pct(summary.peak) }}</dd>
        </div>
        <div v-if="summary.overloadedPeriods" class="flex gap-1 sr-only-parent">
          <dt class="sr-only">{{ t.overload }}</dt>
          <dd class="font-semibold" :style="{ color: chartTheme.danger }" data-overloaded>{{ t.overloadedPeriods(summary.overloadedPeriods) }}</dd>
        </div>
      </dl>
    </div>

    <div ref="containerRef" class="relative">
      <p v-if="!loads.length || !wc" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <svg v-else :width="svgWidth" :height="props.height" class="block" role="group" :aria-label="`${props.title || t.title} · ${wc}`" @keydown="onKey">
        <defs>
          <pattern :id="`${uid}-hatch`" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="6" stroke-width="2.5" :style="{ stroke: chartPalette.critical }" stroke-opacity="0.75" />
          </pattern>
        </defs>
        <g aria-hidden="true">
          <template v-for="tk in yTicks" :key="tk">
            <line :x1="M.l" :x2="svgWidth - M.r" :y1="sy(tk)" :y2="sy(tk)" :style="{ stroke: chartTheme.grid }" />
            <text :x="M.l - 6" :y="sy(tk)" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ num(tk) }}</text>
          </template>
          <text :x="12" :y="M.t + plotH / 2" :transform="`rotate(-90, 12, ${M.t + plotH / 2})`" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ props.unit }}</text>
        </g>
        <g
          v-for="(l, i) in loads"
          :key="l.period"
          class="cl-bar outline-none"
          role="img"
          :tabindex="i === (focusIndex ?? 0) ? 0 : -1"
          :aria-label="periodAria(l)"
          :data-period="l.period"
          :data-overload="l.overload > 0 || undefined"
          @focus="onFocus(i)"
          @blur="focused = false"
          @mouseenter="hover = i"
          @mouseleave="hover = null"
        >
          <rect class="cl-focus" :x="bx(i) - 3" :y="M.t" :width="bw + 6" :height="plotH" fill="transparent" rx="3" />
          <rect
            v-for="seg in stacked(l)"
            :key="seg.order"
            :x="bx(i)"
            :y="seg.y"
            :width="bw"
            :height="Math.max(0, seg.h)"
            :style="{ fill: colorOf(seg.order), stroke: chartTheme.surface }"
            stroke-width="1"
            :data-seg="seg.order"
          />
          <rect v-if="l.overload > 0" :x="bx(i)" :y="sy(l.load)" :width="bw" :height="sy(l.capacity) - sy(l.load)" :fill="`url(#${uid}-hatch)`" :style="{ stroke: chartPalette.critical }" stroke-width="1.5" data-overload-mark />
          <text :x="bx(i) + bw / 2" :y="labelY(l)" text-anchor="middle" font-size="10" font-weight="600" class="tabular-nums" :style="{ fill: l.overload > 0 ? chartTheme.danger : chartTheme.text }" aria-hidden="true">
            {{ l.utilization === null ? '—' : pct(l.utilization) }}
          </text>
          <text :x="bx(i) + bw / 2" :y="props.height - M.b + 14" text-anchor="middle" font-size="11" :style="{ fill: chartTheme.text }" aria-hidden="true">{{ clipText(l.period, band - 2, { size: 11 }) }}</text>
        </g>
        <!-- 產能線（逐期的階梯） -->
        <path :d="capacityPath" fill="none" stroke-width="2" stroke-dasharray="6 3" :style="{ stroke: chartTheme.text }" aria-hidden="true" data-capacity />
      </svg>
      <!-- 提示 -->
      <div
        v-if="tipIndex !== null && loads[tipIndex]"
        class="pointer-events-none absolute z-10 min-w-36 rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-md"
        :style="tipStyle"
        data-tooltip
      >
        <p class="font-semibold text-content-primary">{{ loads[tipIndex].period }}</p>
        <p v-for="seg in loads[tipIndex].segments" :key="seg.order" class="flex items-center gap-1.5 tabular-nums text-content-secondary">
          <span class="inline-block size-2 rounded-sm" :style="{ background: colorOf(seg.order) }"></span>{{ seg.order }}<span class="ml-auto text-content-primary">{{ hrs(seg.hours) }}</span>
        </p>
        <p class="mt-0.5 border-t border-stroke-light pt-0.5 tabular-nums text-content-primary">{{ hrs(loads[tipIndex].load) }} / {{ hrs(loads[tipIndex].capacity) }}</p>
      </div>
    </div>

    <!-- 圖例 -->
    <ul v-if="loads.length" class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary" data-legend>
      <li v-for="o in orders" :key="o" class="inline-flex items-center gap-1"><span class="inline-block size-2.5 rounded-sm" :style="{ background: colorOf(o) }" aria-hidden="true"></span>{{ o }}</li>
      <li class="inline-flex items-center gap-1">
        <svg width="18" height="8" aria-hidden="true"><line x1="0" x2="18" y1="4" y2="4" stroke-width="2" stroke-dasharray="5 2" :style="{ stroke: chartTheme.text }" /></svg>{{ t.legendCapacity }}
      </li>
      <li class="inline-flex items-center gap-1">
        <svg width="12" height="12" aria-hidden="true"><rect width="12" height="12" :fill="`url(#${uid}-hatch)`" :style="{ stroke: chartPalette.critical }" /></svg>{{ t.legendOverload }}
      </li>
    </ul>

    <!-- 平準化建議 -->
    <div v-if="props.showSuggestions && loads.length" class="flex flex-col gap-1.5 rounded-lg border border-stroke-light bg-surface-primary p-3" role="group" :aria-labelledby="`${uid}-sg`" data-suggestions>
      <div class="flex items-center gap-2">
        <h4 :id="`${uid}-sg`" class="text-sm font-semibold text-content-primary">{{ t.suggestions }}</h4>
        <ChptButton v-if="!props.readonly && plan.moves.length > 1" class="ml-auto" size="xs" color="primary" is-outline icon="done_all" data-apply-all @click="applyMoves(plan.moves)">{{ t.applyAll }}</ChptButton>
      </div>
      <p v-if="!summary.overloadedPeriods" class="text-xs text-content-tertiary">{{ t.noSuggestions }}</p>
      <ul v-if="plan.moves.length" class="flex flex-col gap-1">
        <li v-for="m in plan.moves" :key="m.itemId" class="flex flex-wrap items-center gap-2 text-xs" :data-move="m.itemId">
          <span class="inline-block size-2.5 rounded-sm" :style="{ background: colorOf(m.order) }" aria-hidden="true"></span>
          <span class="tabular-nums text-content-primary">{{ t.move(m.order, hrs(m.hours), m.from, m.to) }}</span>
          <ChptButton v-if="!props.readonly" size="xs" color="secondary" is-outline data-apply @click="applyMoves([m])">{{ t.apply }}</ChptButton>
        </li>
      </ul>
      <p v-if="unresolved" class="text-xs" :style="{ color: chartTheme.danger }" data-unresolved>{{ t.unresolved(unresolved) }}</p>
    </div>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue'
import * as d3 from 'd3'
import ChptButton from '@/components/library/ui/ChptButton.vue'
import { chartPalette, chartTheme } from '@/components/library/charts/chartTheme'
import { useAutoResize } from '@/components/library/charts/composables/useAutoResize'
import { useItemCursor } from '@/components/library/charts/composables/useItemCursor'
import { periodLoads, suggestLoadMoves, summarizeLoad, type CapacityMap, type LoadItem, type LoadMove, type PeriodLoad } from '@/examples/utils/capacityLoad'
import { useExampleLocale as useLocale } from '@/examples/locale'
import { clipText } from '@/components/library/shared/textClip'
import { SEGMENT_BUTTON as SEG } from '@/components/library/shared/toggleClasses'
import { useKeepFocus } from '@/components/library/shared/useKeepFocus'
import { isShortcut } from '@/components/library/shared/typing'

/**
 * CapacityLoadChart —— 產能負荷圖
 *
 * 一個工作中心每一期（週）的負荷，依訂單堆疊；虛線是產能，超出產能的部分加紅色斜線，柱頂是利用率。
 * 下方是平準化建議：把超載期間裡可移動的工作移到最近、放得下的期間（先提早，往後不超過交期），可以逐項或全部套用。
 */
export interface CapacityLoadChartProps {
  /** 工作（v-model:items，套用建議時寫回） */
  items: LoadItem[]
  /** 期間（依時間順序），例如 ['W47', 'W48', …] */
  periods: string[]
  /** 產能（每個工作中心每期相同，或逐期） */
  capacity: CapacityMap
  /** 工作中心清單（不給時依工作出現的順序） */
  workCenters?: string[]
  /** 目前顯示的工作中心（v-model:workCenter） */
  workCenter?: string | null
  /** 時數單位（顯示用） */
  unit?: string
  /** 顯示平準化建議 */
  showSuggestions?: boolean
  /** 唯讀（不能套用建議） */
  readonly?: boolean
  /** 訂單的顏色（不給時依類別色） */
  orderColors?: Record<string, string>
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.capacityLoad)
const uid = useId()

const props = withDefaults(defineProps<CapacityLoadChartProps>(), {
  workCenters: undefined,
  workCenter: undefined,
  unit: 'h',
  showSuggestions: true,
  readonly: false,
  orderColors: () => ({}),
  width: 760,
  height: 300,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'update:items', items: LoadItem[]): void
  (e: 'update:workCenter', wc: string): void
  /** 套用移動 */
  (e: 'apply', moves: LoadMove[]): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()
useKeepFocus(undefined, { quiet: true })

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))

const centers = computed(() => props.workCenters ?? [...new Set(props.items.map((i) => i.workCenter))])
const innerWc = ref<string | null>(null)
const wc = computed(() => props.workCenter ?? innerWc.value ?? centers.value[0] ?? null)
function setWc(c: string) {
  innerWc.value = c
  emit('update:workCenter', c)
  hover.value = null
}

const loads = computed<PeriodLoad[]>(() => (wc.value ? periodLoads(props.items, props.periods, props.capacity, wc.value) : []))
const summary = computed(() => summarizeLoad(loads.value))
const plan = computed(() => (wc.value ? suggestLoadMoves(props.items, props.periods, props.capacity, wc.value) : { moves: [], items: props.items }))
const unresolved = computed(() => (wc.value ? summarizeLoad(periodLoads(plan.value.items, props.periods, props.capacity, wc.value)).overloadedPeriods : 0))

// ---- 顏色：所有工作中心共用同一套訂單顏色 ----
const orders = computed(() => [...new Set(loads.value.flatMap((l) => l.segments.map((s) => s.order)))])
const allOrders = computed(() => [...new Set(props.items.map((i) => i.order))])
const colorOf = (o: string) => props.orderColors[o] ?? chartPalette.categorical[allOrders.value.indexOf(o) % chartPalette.categorical.length]

// ---- 版面 ----
const M = { l: 44, r: 12, t: 22, b: 24 }
const svgWidth = computed(() => Math.max(effectiveWidth.value, 300))
const plotH = computed(() => props.height - M.t - M.b)
const band = computed(() => (svgWidth.value - M.l - M.r) / Math.max(1, loads.value.length))
const bw = computed(() => Math.max(6, Math.min(56, band.value * 0.62)))
const bx = (i: number) => M.l + band.value * i + (band.value - bw.value) / 2
const yMax = computed(() => Math.max(1, ...loads.value.map((l) => Math.max(l.load, l.capacity))) * 1.12)
const yScale = computed(() => d3.scaleLinear().domain([0, yMax.value]).range([M.t + plotH.value, M.t]).nice())
const sy = (v: number) => yScale.value(v)
const yTicks = computed(() => yScale.value.ticks(5))
function stacked(l: PeriodLoad) {
  let acc = 0
  return l.segments.map((s) => {
    const y0 = sy(acc)
    acc += s.hours
    const y1 = sy(acc)
    return { order: s.order, y: y1, h: y0 - y1 }
  })
}
/** 利用率標籤放在柱頂；太靠近產能虛線時移到虛線上方，避免疊在一起 */
const labelY = (l: PeriodLoad) => {
  const top = sy(l.load)
  const cap = sy(l.capacity)
  return Math.abs(top - cap) < 12 ? Math.min(top, cap) - 6 : top - 5
}
const capacityPath = computed(() =>
  loads.value
    .map((l, i) => {
      const x0 = M.l + band.value * i
      const y = sy(l.capacity)
      return `${i ? 'L' : 'M'}${x0},${y} H${x0 + band.value}`
    })
    .join(' '),
)

// ---- 文字 ----
const num = (v: number) => d3.format(',.0f')(v)
const hrs = (v: number) => t.value.hours(d3.format(',.4~g')(v), props.unit)
const pct = (v: number) => d3.format('.0%')(v)
const periodAria = (l: PeriodLoad) =>
  t.value.periodLabel(l.period, hrs(l.load), hrs(l.capacity), l.utilization === null ? '—' : pct(l.utilization), l.segments.map((s) => t.value.orderPart(s.order, hrs(s.hours))).join(t.value.listSep))

// ---- 提示與鍵盤 ----
// 記的是哪一期，不是第幾期：滾動更新少了最舊的一期時，看的還是同一期
const periodsShown = () => loads.value.map((l) => l.period)
const hover = useItemCursor(periodsShown)
const focusIndex = useItemCursor(periodsShown, () => (focused.value = false))
const focused = ref(false)
const tipIndex = computed(() => hover.value ?? (focused.value ? focusIndex.value : null))
const tipStyle = computed(() => {
  const i = tipIndex.value!
  const right = bx(i) + bw.value / 2 > svgWidth.value / 2
  return { top: `${M.t}px`, left: right ? undefined : `${bx(i) + bw.value + 6}px`, right: right ? `${svgWidth.value - bx(i) + 6}px` : undefined }
})
function onFocus(i: number) {
  focusIndex.value = i
  focused.value = true
}
function onKey(e: KeyboardEvent) {
  if (isShortcut(e)) return
  const n = loads.value.length
  // 停著的那一期不見了時焦點在整張圖上：useKeepFocus 會走到旁邊的
  let j = focusIndex.value
  if (j === null) return
  if (e.key === 'ArrowRight') j = Math.min(n - 1, j + 1)
  else if (e.key === 'ArrowLeft') j = Math.max(0, j - 1)
  else if (e.key === 'Home') j = 0
  else if (e.key === 'End') j = n - 1
  else if (e.key === 'Escape') {
    if (focused.value) e.preventDefault()
    focused.value = false
    return
  } else return
  e.preventDefault()
  focusIndex.value = j
  focused.value = true
  void nextTick(() => containerRef.value?.querySelectorAll<SVGGElement>('.cl-bar')[j]?.focus())
}

// ---- 套用 ----
const announcement = ref('')
function applyMoves(moves: LoadMove[]) {
  if (props.readonly || !moves.length) return
  const to = new Map(moves.map((m) => [m.itemId, m.to]))
  emit(
    'update:items',
    props.items.map((i) => (to.has(i.id) ? { ...i, period: to.get(i.id)! } : i)),
  )
  emit('apply', moves)
  announcement.value = t.value.applied(moves.length)
}

defineExpose({
  /** 目前工作中心每期的負荷 */
  loads: () => loads.value,
  /** 建議的移動 */
  suggestions: () => plan.value.moves,
  applyMoves,
})
</script>

<style scoped>
.cl-bar:focus-visible .cl-focus {
  stroke: rgb(var(--t-stroke-focus));
  stroke-width: 2;
}
</style>
