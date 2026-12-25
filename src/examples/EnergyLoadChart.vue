<template>
  <div ref="containerRef" class="energy-load-chart flex flex-col gap-2" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <dl v-if="props.data.length" class="flex flex-wrap gap-x-4 gap-y-1 text-xs" data-summary>
        <div class="flex gap-1"><dt class="text-content-secondary">{{ t.energy }}</dt><dd class="font-semibold tabular-nums text-content-primary" data-kwh>{{ t.kwh(num(stats.kwh)) }}</dd></div>
        <div class="flex gap-1">
          <dt class="text-content-secondary">{{ t.maxDemand }}</dt>
          <dd class="font-semibold tabular-nums text-content-primary" data-max>{{ t.maxAt(t.kw(num(stats.maxKw)), timeText(props.data[stats.maxIndex].t)) }}</dd>
        </div>
        <div class="flex gap-1"><dt class="text-content-secondary">{{ t.loadFactor }}</dt><dd class="font-semibold tabular-nums text-content-primary" data-load-factor>{{ pct(stats.loadFactor) }}</dd></div>
        <div v-if="props.tou.length" class="flex gap-1"><dt class="text-content-secondary">{{ t.cost }}</dt><dd class="font-semibold tabular-nums text-content-primary" data-cost>{{ money(cost.cost) }}</dd></div>
        <div v-if="props.contractKw != null" class="flex gap-1">
          <dt class="text-content-secondary">{{ t.overContract }}</dt>
          <dd class="font-semibold tabular-nums" :style="{ color: over.count ? chartTheme.danger : chartTheme.success }" data-over>
            {{ over.count ? t.overSummary(num(over.count), t.kw(num(over.maxKw!)), t.kw(num(over.maxExcess))) : t.noOver }}
          </dd>
        </div>
      </dl>
      <div v-if="props.data.length && days.length > 1" class="ml-auto inline-flex overflow-hidden rounded-md border border-stroke-default" role="group" :aria-label="t.viewLabel">
        <button v-for="v in VIEWS" :key="v" type="button" :class="SEG" :aria-pressed="view === v" :data-view="v" @click="setView(v)">{{ t.views[v] }}</button>
      </div>
    </div>

    <!-- 時段用電與電費 -->
    <ul v-if="props.data.length && props.tou.length" class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-content-secondary" data-periods>
      <li v-for="(r, i) in cost.periods" :key="r.key" class="inline-flex items-center gap-1.5" :data-period="r.key">
        <span class="inline-block size-2.5 rounded-sm" :style="{ background: periodColor(i), opacity: 0.6 }" aria-hidden="true"></span>
        <span class="font-medium text-content-primary">{{ periodLabel(props.tou[i]) }}</span>
        <span class="tabular-nums">{{ t.periodLine(t.kwh(num(r.kwh)), money(r.cost), pct(cost.kwh ? r.kwh / cost.kwh : 0)) }}</span>
      </li>
    </ul>

    <p class="h-4 text-xs tabular-nums text-content-secondary" data-readout>{{ readout }}</p>

    <p v-if="!props.data.length" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <svg v-else :width="svgWidth" :height="props.height" class="block" role="img" :aria-label="ariaLabel" data-plot>
      <!-- 時段底色 -->
      <g aria-hidden="true">
        <rect v-for="(b, i) in bands" :key="`b${i}`" :x="b.x0" :y="M.t" :width="Math.max(0, b.x1 - b.x0)" :height="plotH" :style="{ fill: b.color }" fill-opacity="0.1" data-band />
      </g>
      <g aria-hidden="true">
        <line v-for="tk in yTicks" :key="tk" :x1="M.l" :x2="svgWidth - M.r" :y1="sy(tk)" :y2="sy(tk)" :style="{ stroke: chartTheme.grid }" />
        <text v-for="tk in yTicks" :key="`l${tk}`" :x="M.l - 6" :y="sy(tk)" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ num(tk) }}</text>
        <text :x="M.l - 6" :y="M.t - 6" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">kW</text>
        <template v-for="tk in xTicks" :key="`x${tk.x}`">
          <line :x1="tk.x" :x2="tk.x" :y1="M.t + plotH" :y2="M.t + plotH + 4" :style="{ stroke: chartTheme.axis }" />
          <text :x="tk.x" :y="M.t + plotH + 16" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ tk.label }}</text>
        </template>
        <line :x1="M.l" :x2="svgWidth - M.r" :y1="M.t + plotH" :y2="M.t + plotH" :style="{ stroke: chartTheme.axis }" />
      </g>

      <!-- 時間軸 -->
      <g v-if="effectiveView === 'timeline'" aria-hidden="true">
        <path :d="timelineArea" :style="{ fill: chartTheme.accent }" fill-opacity="0.15" />
        <path :d="timelineLine" fill="none" stroke-width="1.5" :style="{ stroke: chartTheme.accent }" data-line />
        <circle v-for="i in over.indices" :key="`o${i}`" :cx="tx(i) + stepW / 2" :cy="sy(props.data[i].kw)" r="3" :style="{ fill: chartPalette.critical }" data-over-mark />
        <g v-if="stats.maxIndex >= 0">
          <circle :cx="tx(stats.maxIndex) + stepW / 2" :cy="sy(stats.maxKw)" r="4.5" fill="none" stroke-width="2" :style="{ stroke: chartTheme.text }" data-max-mark />
        </g>
      </g>
      <!-- 每日疊圖 -->
      <g v-else aria-hidden="true">
        <path
          v-for="(d, i) in days"
          :key="d.key"
          :d="dayLine(d)"
          fill="none"
          :stroke-width="d.key === focusKey ? 2.5 : 1.25"
          :stroke-opacity="d.key === focusKey ? 1 : 0.35"
          :style="{ stroke: dayColor(i) }"
          :data-day-line="d.key"
        />
      </g>

      <!-- 契約容量 -->
      <g v-if="props.contractKw != null" aria-hidden="true" data-contract>
        <line :x1="M.l" :x2="svgWidth - M.r" :y1="sy(props.contractKw)" :y2="sy(props.contractKw)" stroke-width="1.5" stroke-dasharray="6 4" :style="{ stroke: chartPalette.critical }" />
        <text :x="svgWidth - M.r - 4" :y="sy(props.contractKw) - 5" text-anchor="end" font-size="10" font-weight="600" :style="{ fill: chartTheme.danger }">{{ t.contractLabel(t.kw(num(props.contractKw))) }}</text>
      </g>

      <!-- 游標 -->
      <line v-if="hoverX !== null" :x1="hoverX" :x2="hoverX" :y1="M.t" :y2="M.t + plotH" :style="{ stroke: chartTheme.textMuted }" stroke-dasharray="2 2" aria-hidden="true" />
      <rect :x="M.l" :y="M.t" :width="plotW" :height="plotH" fill="transparent" data-hit @pointermove="onMove" @pointerleave="onLeave" />
    </svg>

    <ul v-if="props.data.length && effectiveView === 'overlay'" class="flex flex-wrap gap-1.5 text-xs pointer-coarse:gap-y-2" :aria-label="t.daysLabel" data-days>
      <li v-for="(d, i) in days" :key="d.key">
        <button
          type="button"
          class="touch-target inline-flex items-center gap-1.5 rounded-md border border-stroke-light px-2 py-0.5 text-content-secondary hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus aria-pressed:border-stroke-default aria-pressed:font-semibold aria-pressed:text-content-primary"
          :aria-pressed="d.key === focusKey"
          :data-day="d.key"
          @click="focusKey = d.key"
        >
          <span class="inline-block h-0.5 w-3" :style="{ background: dayColor(i) }" aria-hidden="true"></span>{{ dayLabel(d.date) }}
        </button>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from '@/components/library/charts/chartTheme'
import { useAutoResize } from '@/components/library/charts/composables/useAutoResize'
import {
  DEFAULT_TOU,
  demandStats,
  overContract,
  splitByDay,
  toDate,
  touCost,
  touPeriodAt,
  type EnergyDay,
  type EnergyInterval,
  type TouPeriod,
} from '@/examples/utils/energyLoad'
import { useExampleLocale as useLocale } from '@/examples/locale'
import { SEGMENT_BUTTON as SEG } from '@/components/library/shared/toggleClasses'
import { useKeepFocus } from '@/components/library/shared/useKeepFocus'

/**
 * EnergyLoadChart —— 用電負載（需量）圖
 *
 * 15 分鐘需量曲線，底色是時間電價時段（尖峰 / 半尖峰 / 離峰），虛線是契約容量，超約的區間打紅點、最高需量打圈。
 * 上方彙總用電量、最高需量、負載率、電費與各時段用電；多天資料可以切換成「每日疊圖」比較每天的負載形狀。
 */
export type EnergyView = 'timeline' | 'overlay'

export interface EnergyLoadChartProps {
  /** 每個區間的需量（依時間排序） */
  data: EnergyInterval[]
  /** 契約容量（kW）；不給就不畫 */
  contractKw?: number | null
  /** 時間電價時段；給空陣列就不算電費、不畫底色 */
  tou?: TouPeriod[]
  /** 區間長度（分鐘） */
  intervalMinutes?: number
  /** 檢視（v-model:view） */
  view?: EnergyView
  /** 電費格式（預設千分位整數） */
  costFormat?: (v: number) => string
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.energyLoad)

const props = withDefaults(defineProps<EnergyLoadChartProps>(), {
  contractKw: null,
  tou: () => DEFAULT_TOU,
  intervalMinutes: 15,
  view: 'timeline',
  costFormat: undefined,
  width: 860,
  height: 300,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'update:view', view: EnergyView): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()
useKeepFocus(undefined, { quiet: true })

const VIEWS: EnergyView[] = ['timeline', 'overlay']
const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))

const view = ref<EnergyView>(props.view)
watch(
  () => props.view,
  (v) => (view.value = v),
)
function setView(v: EnergyView) {
  view.value = v
  emit('update:view', v)
}

const stats = computed(() => demandStats(props.data, props.intervalMinutes))
const cost = computed(() => touCost(props.data, props.tou, props.intervalMinutes))
const over = computed(() => overContract(props.data, props.contractKw))
const days = computed(() => splitByDay(props.data))
// 單日時固定顯示時間軸
const effectiveView = computed<EnergyView>(() => (days.value.length > 1 ? view.value : 'timeline'))
const focusKey = ref<string | null>(null)
watch(
  days,
  (ds) => {
    // 預設強調最高需量那一天
    if (!ds.some((d) => d.key === focusKey.value)) focusKey.value = ds.find((d) => d.points.some((p) => p.index === stats.value.maxIndex))?.key ?? ds[ds.length - 1]?.key ?? null
  },
  { immediate: true },
)
const focusDay = computed(() => days.value.find((d) => d.key === focusKey.value) ?? null)

// ---- 文字 ----
const num = (v: number) => d3.format(',.4~r')(Math.round(v * 10) / 10)
const pct = (v: number) => d3.format('.0%')(v)
const money = (v: number) => (props.costFormat ? props.costFormat(v) : d3.format(',.0f')(v))
const timeFmt = computed(() => new Intl.DateTimeFormat(i18n.value.code, { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }))
const timeText = (v: EnergyInterval['t']) => timeFmt.value.format(toDate(v))
const dayFmt = computed(() => new Intl.DateTimeFormat(i18n.value.code, { month: 'numeric', day: 'numeric', weekday: 'short' }))
const dayLabel = (d: Date) => dayFmt.value.format(d)
const periodLabel = (p: TouPeriod) => p.label ?? t.value.periods[p.key] ?? p.key
// tou 不是空陣列時 touPeriodAt 一定有結果
const periodIndex = (p: TouPeriod | null) => props.tou.indexOf(p!)
/** key 是 peak / mid / off 時用紅 / 黃 / 綠；其他依順序用類別色 */
const KEY_COLOR: Record<string, string> = { peak: chartPalette.critical, mid: chartPalette.warning, off: chartPalette.good }
const periodColor = (i: number) => KEY_COLOR[props.tou[i].key] ?? chartPalette.categorical[i % chartPalette.categorical.length]
const dayColor = (i: number) => chartPalette.categorical[i % chartPalette.categorical.length]
const ariaLabel = computed(() =>
  t.value.chartLabel(props.title || t.value.title, t.value.kwh(num(stats.value.kwh)), t.value.kw(num(stats.value.maxKw)), num(over.value.count)),
)

// ---- 版面 ----
const M = { l: 52, r: 16, t: 18, b: 26 }
const svgWidth = computed(() => Math.max(effectiveWidth.value, 320))
const plotW = computed(() => svgWidth.value - M.l - M.r)
const plotH = computed(() => props.height - M.t - M.b)
const stepMs = computed(() => props.intervalMinutes * 60000)
const times = computed(() => props.data.map((d) => toDate(d.t).getTime()))
const timeScale = computed(() => {
  const ts = times.value
  const lo = ts.length ? ts[0] : 0
  const hi = ts.length ? ts[ts.length - 1] + stepMs.value : 1
  return d3.scaleLinear().domain([lo, hi]).range([M.l, svgWidth.value - M.r])
})
const hourScale = computed(() => d3.scaleLinear().domain([0, 24]).range([M.l, svgWidth.value - M.r]))
const tx = (i: number) => timeScale.value(times.value[i])
const stepW = computed(() => (props.data.length ? timeScale.value(times.value[0] + stepMs.value) - timeScale.value(times.value[0]) : 0))
const yScale = computed(() => {
  const max = Math.max(stats.value.maxKw, props.contractKw ?? 0, 1)
  return d3
    .scaleLinear()
    .domain([0, max * 1.08])
    .nice()
    .range([M.t + plotH.value, M.t])
})
const sy = (v: number) => yScale.value(v)
const yTicks = computed(() => yScale.value.ticks(5))

const pad = (n: number) => String(n).padStart(2, '0')
const xTicks = computed(() => {
  if (effectiveView.value === 'overlay') {
    const step = plotW.value >= 560 ? 2 : plotW.value >= 360 ? 4 : 6
    return d3.range(0, 25, step).map((h) => ({ x: hourScale.value(h), label: `${pad(h)}:00` }))
  }
  const [lo, hi] = timeScale.value.domain()
  const spanH = (hi - lo) / 3600000
  if (spanH > 36) {
    // 多天：每天一個刻度（太擠時隔天）
    const ds = days.value
    const every = Math.max(1, Math.ceil((ds.length * 70) / plotW.value))
    return ds.filter((_, i) => i % every === 0).map((d) => {
      const midnight = new Date(d.date.getFullYear(), d.date.getMonth(), d.date.getDate()).getTime()
      return { x: timeScale.value(Math.max(lo, midnight)), label: dayLabel(d.date) }
    })
  }
  const hourStep = plotW.value / spanH >= 30 ? 2 : plotW.value / spanH >= 12 ? 4 : 6
  const out: { x: number; label: string }[] = []
  const start = new Date(lo)
  start.setMinutes(0, 0, 0)
  for (let ms = start.getTime(); ms <= hi; ms += 3600000) {
    const d = new Date(ms)
    if (ms >= lo && d.getHours() % hourStep === 0) out.push({ x: timeScale.value(ms), label: `${pad(d.getHours())}:00` })
  }
  return out
})

// ---- 時段底色 ----
const bands = computed(() => {
  if (!props.tou.length) return []
  const out: { x0: number; x1: number; color: string }[] = []
  const push = (x0: number, x1: number, idx: number) => {
    const last = out[out.length - 1]
    const color = periodColor(idx)
    if (last && last.color === color && Math.abs(last.x1 - x0) < 0.5) last.x1 = x1
    else out.push({ x0, x1, color })
  }
  if (effectiveView.value === 'overlay') {
    const base = focusDay.value!.date
    for (let m = 0; m < 1440; m += props.intervalMinutes) {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 0, m)
      push(hourScale.value(m / 60), hourScale.value(Math.min(24, (m + props.intervalMinutes) / 60)), periodIndex(touPeriodAt(d, props.tou)))
    }
  } else {
    props.data.forEach((d, i) => push(tx(i), tx(i) + stepW.value, periodIndex(touPeriodAt(d.t, props.tou))))
  }
  return out
})

// ---- 線 ----
const stepPoints = computed(() => {
  const pts: [number, number][] = props.data.map((d, i) => [tx(i), sy(Number.isFinite(d.kw) ? d.kw : 0)])
  if (pts.length) pts.push([tx(pts.length - 1) + stepW.value, pts[pts.length - 1][1]])
  return pts
})
const timelineLine = computed(() => d3.line().curve(d3.curveStepAfter)(stepPoints.value) ?? '')
const timelineArea = computed(
  () =>
    d3
      .area()
      .curve(d3.curveStepAfter)
      .y0(M.t + plotH.value)(stepPoints.value) ?? '',
)
const dayLine = (d: EnergyDay) => {
  const step = props.intervalMinutes / 60
  const pts: [number, number][] = d.points.map((p) => [hourScale.value(p.hour), sy(Number.isFinite(p.kw) ? p.kw : 0)])
  const last = d.points[d.points.length - 1]
  pts.push([hourScale.value(Math.min(24, last.hour + step)), pts[pts.length - 1][1]])
  return d3.line().curve(d3.curveStepAfter)(pts) ?? ''
}

// ---- 游標讀值 ----
const hoverIndex = ref<number | null>(null)
const hoverX = computed(() => {
  const i = hoverIndex.value
  if (i === null) return null
  if (effectiveView.value === 'overlay') {
    const d = toDate(props.data[i].t)
    return hourScale.value(d.getHours() + d.getMinutes() / 60 + props.intervalMinutes / 120)
  }
  return tx(i) + stepW.value / 2
})
const readout = computed(() => {
  const i = hoverIndex.value
  if (i === null) return ''
  const d = props.data[i]
  const p = touPeriodAt(d.t, props.tou)
  return t.value.readout(timeText(d.t), t.value.kw(num(d.kw)), p ? periodLabel(p) : '')
})
function onMove(e: PointerEvent) {
  const rect = (e.currentTarget as SVGRectElement).getBoundingClientRect()
  const x = M.l + (e.clientX - rect.left)
  if (effectiveView.value === 'overlay') {
    const pts = focusDay.value!.points
    const h = hourScale.value.invert(x) - props.intervalMinutes / 120
    hoverIndex.value = pts.reduce((best, p) => (Math.abs(p.hour - h) < Math.abs(best.hour - h) ? p : best), pts[0]).index
    return
  }
  const ms = timeScale.value.invert(x)
  const i = d3.bisectRight(times.value, ms) - 1
  hoverIndex.value = Math.min(props.data.length - 1, Math.max(0, i))
}
function onLeave() {
  hoverIndex.value = null
}

defineExpose({
  /** 用電量、最高需量、負載率 */
  stats: () => stats.value,
  /** 各時段用電與電費 */
  cost: () => cost.value,
  /** 超約區間 */
  over: () => over.value,
})
</script>
