<template>
  <div class="survival-chart flex flex-col gap-2" :style="props.autoResize ? { width: '100%', height: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <!-- 圖例：點一組強調 -->
      <button
        v-for="gv in groupViews"
        :key="gv.group.key"
        type="button"
        class="inline-flex items-center gap-1 rounded px-1 tabular-nums hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        :class="gv.selected ? 'font-semibold text-content-primary' : ''"
        :style="{ opacity: gv.dim ? 0.5 : 1 }"
        :aria-pressed="gv.selected"
        :data-legend="gv.group.key"
        @click="toggleSelect(gv.index)"
      >
        <span class="inline-block h-0.5 w-3.5" :style="{ background: gv.color }" />
        {{ legendText(gv.group) }}
      </button>
      <span v-if="logRankText" class="tabular-nums" data-log-rank>{{ logRankText }}</span>
      <span v-if="probe !== null" class="inline-flex items-center gap-1 tabular-nums" data-probe-text>
        {{ probeText }}
        <button
          type="button"
          class="rounded px-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          data-clear-probe
          @click="setProbe(null)"
        >{{ t.clear }}</button>
      </span>
    </div>

    <div ref="containerRef" class="relative min-h-0 flex-1" :style="props.autoResize ? undefined : { height: `${props.height}px` }">
      <p v-if="!groups.length" class="flex h-full items-center justify-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <svg
        v-else
        :width="svgWidth"
        :height="svgHeight"
        class="sv-svg block"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="clearHover"
        @mouseleave="clearHover"
      >
        <!-- 軸與格線 -->
        <g aria-hidden="true">
          <g v-for="tk in yTicks" :key="tk.v">
            <line :x1="M.l" :x2="M.l + plotW" :y1="tk.y" :y2="tk.y" :style="{ stroke: chartTheme.grid }" stroke-width="1" shape-rendering="crispEdges" />
            <text :x="M.l - 6" :y="tk.y" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }" data-y-tick>{{ tk.label }}</text>
          </g>
          <g v-for="tk in xTicks" :key="tk.v">
            <text :x="tk.x" :y="M.t + plotH + 15" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }" data-x-tick>{{ tk.label }}</text>
          </g>
          <line :x1="M.l" :x2="M.l + plotW" :y1="M.t + plotH" :y2="M.t + plotH" :style="{ stroke: chartTheme.axis }" shape-rendering="crispEdges" />
          <text :x="M.l + plotW" :y="M.t + plotH + 29" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ props.timeLabel || t.time }}</text>
        </g>

        <!-- 信賴帶 -->
        <template v-if="props.showConfidence">
          <path
            v-for="gv in groupViews"
            :key="`ci-${gv.group.key}`"
            :d="gv.band"
            :style="{ fill: gv.color }"
            :fill-opacity="gv.dim ? 0.04 : 0.12"
            pointer-events="none"
            :data-band="gv.group.key"
          />
        </template>

        <!-- 中位壽命：50% 虛線 -->
        <g v-if="props.showMedian" aria-hidden="true">
          <template v-for="gv in groupViews" :key="`md-${gv.group.key}`">
            <path
              v-if="gv.medianX !== null"
              :d="`M${M.l},${yOf(0.5)}H${gv.medianX}V${M.t + plotH}`"
              fill="none"
              :style="{ stroke: gv.color }"
              stroke-width="1"
              stroke-dasharray="3 3"
              :stroke-opacity="gv.dim ? 0.25 : 0.8"
              :data-median="gv.group.key"
            />
          </template>
        </g>

        <!-- 存活曲線（階梯） -->
        <g fill="none" pointer-events="none">
          <path
            v-for="gv in groupViews"
            :key="`line-${gv.group.key}`"
            :d="gv.line"
            :style="{ stroke: gv.color }"
            :stroke-width="gv.selected ? 2.75 : 2"
            :stroke-opacity="gv.dim ? 0.3 : 1"
            :data-curve="gv.group.key"
          />
        </g>

        <!-- 設限：曲線上的短直線 -->
        <g v-if="props.showCensored" pointer-events="none" aria-hidden="true">
          <template v-for="gv in groupViews" :key="`cs-${gv.group.key}`">
            <line
              v-for="(c, ci) in gv.censors"
              :key="ci"
              :x1="c.x"
              :x2="c.x"
              :y1="c.y - 4"
              :y2="c.y + 4"
              :style="{ stroke: gv.color }"
              stroke-width="1.5"
              :stroke-opacity="gv.dim ? 0.3 : 1"
              data-censor
            />
          </template>
        </g>

        <!-- 固定的時間線 -->
        <g v-if="probeX !== null" pointer-events="none" data-probe-line>
          <line :x1="probeX" :x2="probeX" :y1="M.t" :y2="M.t + plotH" :style="{ stroke: chartTheme.text }" stroke-width="1.5" />
          <template v-for="gv in groupViews" :key="`pd-${gv.group.key}`">
            <circle v-if="gv.probeY !== null" :cx="probeX" :cy="gv.probeY" r="3.5" :style="{ fill: gv.color, stroke: chartTheme.surface }" stroke-width="1.5" />
          </template>
        </g>
        <!-- 滑鼠十字線 -->
        <line v-if="hoverX !== null" :x1="hoverX" :x2="hoverX" :y1="M.t" :y2="M.t + plotH" :style="{ stroke: chartTheme.textMuted }" stroke-width="1" stroke-dasharray="2 2" pointer-events="none" data-crosshair />

        <rect :x="M.l" :y="M.t" :width="plotW" :height="plotH" fill="transparent" class="cursor-crosshair" data-hit @mousemove="onMove" @click="onClick" />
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
          <div class="font-semibold text-content-primary">{{ t.atTime(timeText(tooltipData.time)) }}</div>
          <div v-for="r in tooltipData.rows" :key="r.key" class="tabular-nums" :style="{ color: r.color }">
            <span v-if="r.key" class="mr-1">{{ labelText(r.key) }}</span>{{ pct(r.survival) }}
            <span class="text-content-tertiary">[{{ pct(r.lower) }}, {{ pct(r.upper) }}]{{ t.separator }}{{ t.atRisk(r.atRisk) }}</span>
          </div>
        </div>
      </slot>
    </div>

    <div class="sr-only">
      <table>
        <caption>{{ t.tableCaption(props.title || t.title) }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.groupHeader }}</th>
            <th scope="col">{{ t.nHeader }}</th>
            <th scope="col">{{ t.eventsHeader }}</th>
            <th scope="col">{{ t.censoredHeader }}</th>
            <th scope="col">{{ t.medianHeader }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="g in groups" :key="g.key">
            <th scope="row">{{ g.key ? labelText(g.key) : t.all }}</th>
            <td>{{ g.n }}</td>
            <td>{{ g.events }}</td>
            <td>{{ g.n - g.events }}</td>
            <td>{{ g.median === null ? t.notReached : timeText(g.median) }}</td>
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
import { logRank, survivalAt, survivalGroups, type SurvivalGroup, type SurvivalStep } from './utils/survival'
import { useLocale } from '../shared/config'

/**
 * SurvivalChart —— 存活曲線（Kaplan–Meier）
 *
 * 每筆一個個體（設備、零件、批次）：觀察時間與結果（故障或還沒壞就結束觀察 = 設限）。
 * 曲線是「撐過 t 的比例」，能正確處理還沒壞的個體 —— 直接平均故障時間會低估壽命。比較不同供應商、機型、製程條件的壽命。
 *
 * - 階梯曲線加信賴帶（Greenwood 變異數、log-log 轉換）；設限畫成曲線上的短直線；50% 虛線標出中位壽命
 * - 兩組以上時標題列寫出 log-rank 檢定的 p 值
 * - 滑過顯示十字線與各組在該時間的存活比例、信賴區間、仍在觀察的數量；點一下固定時間線（v-model:probe-time）
 * - 點圖例強調一組（v-model:selected）；鍵盤 ← → 逐個事件時間、↑ ↓ 換組、Enter 固定時間線、Esc 依序關閉
 * - 附隱藏的完整資料表給螢幕閱讀器
 */

/** 提示框的資料 */
export interface SurvivalTooltip {
  time: number
  rows: Array<{ key: string; color: string; survival: number; lower: number; upper: number; atRisk: number }>
}

export interface SurvivalChartProps {
  /** 每筆一個個體，例如 { unit: 'P-001', hours: 1840, failed: true, supplier: 'A' } */
  data: Record<string, unknown>[]
  timeField?: string
  /** 事件欄位：true / 1 / 'failure' 等視為故障，其餘視為設限 */
  eventField?: string
  /** 分組欄位；空字串時全部一組 */
  groupField?: string
  /** 組的順序 */
  groups?: string[]
  /** 信賴水準 */
  confidence?: number
  showConfidence?: boolean
  /** 畫出設限的位置 */
  showCensored?: boolean
  /** 50% 虛線標出中位壽命 */
  showMedian?: boolean
  /** 強調的組（v-model:selected） */
  selected?: string | null
  /** 固定的時間線（v-model:probe-time） */
  probeTime?: number | null
  /** 時間軸範圍；不給時 0 到最長的觀察時間 */
  timeDomain?: [number, number] | null
  colors?: string[] | null
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  /** 時間軸名稱 */
  timeLabel?: string
  /** 時間單位（例如「小時」） */
  timeUnit?: string
  timeFormat?: ((value: number) => string) | null
  labelFormat?: ((label: string) => string) | null
  enableTooltip?: boolean
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.survival)

const props = withDefaults(defineProps<SurvivalChartProps>(), {
  timeField: 'time',
  eventField: 'event',
  groupField: '',
  groups: () => [],
  confidence: 0.95,
  showConfidence: true,
  showCensored: true,
  showMedian: true,
  selected: null,
  probeTime: null,
  timeDomain: null,
  colors: null,
  width: 640,
  height: 320,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  timeLabel: '',
  timeUnit: '',
  timeFormat: null,
  labelFormat: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'time-hover', time: number | null): void
  (e: 'group-click', group: SurvivalGroup): void
  (e: 'update:selected', key: string | null): void
  (e: 'update:probeTime', time: number | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))

// === 資料 ===
const groups = computed(() =>
  survivalGroups(props.data, {
    timeField: props.timeField,
    eventField: props.eventField,
    groupField: props.groupField || undefined,
    groups: props.groups,
    confidence: props.confidence,
  })
)
const test = computed(() => logRank(groups.value))
/** 每組的最後觀察時間（曲線畫到這裡） */
const lastTime = (g: SurvivalGroup) => g.records.reduce((m, r) => Math.max(m, r.time), 0)
/** 所有事件與設限的時間（鍵盤逐點移動用） */
const stepTimes = computed(() => [...new Set(groups.value.flatMap((g) => g.records.map((r) => r.time)))].sort((a, b) => a - b))

// === 文字 ===
const defaultTime = d3.format(',~f')
const timeText = (v: number) => {
  const s = props.timeFormat ? props.timeFormat(v) : defaultTime(Number(v.toPrecision(4)))
  return props.timeUnit ? `${s} ${props.timeUnit}` : s
}
const labelText = (k: string) => (props.labelFormat ? props.labelFormat(k) : k)
const pct = (v: number) => `${(v * 100).toFixed(v > 0 && v < 0.1 ? 1 : 0)}%`
function legendText(g: SurvivalGroup): string {
  const name = g.key ? labelText(g.key) : t.value.all
  return t.value.legend(name, g.n, g.median === null ? t.value.notReached : timeText(g.median))
}
const logRankText = computed(() => {
  const r = test.value
  if (!r) return ''
  const p = r.p < 0.001 ? '< 0.001' : `= ${r.p.toFixed(3)}`
  return t.value.logRank(p, r.p < 1 - props.confidence)
})

// === 版面 ===
const svgWidth = computed(() => Math.max(240, effectiveWidth.value))
const svgHeight = computed(() => Math.max(160, effectiveHeight.value))
const M = computed(() => ({ l: 40, r: 14, t: 10, b: 34 }))
const plotW = computed(() => Math.max(10, svgWidth.value - M.value.l - M.value.r))
const plotH = computed(() => Math.max(10, svgHeight.value - M.value.t - M.value.b))
const xDomain = computed<[number, number]>(() => {
  if (props.timeDomain) return props.timeDomain
  const max = Math.max(0, ...groups.value.map(lastTime))
  return [0, max > 0 ? max : 1]
})
const xScale = computed(() => d3.scaleLinear().domain(xDomain.value).range([M.value.l, M.value.l + plotW.value]))
const yOf = (s: number) => M.value.t + (1 - s) * plotH.value
const yTicks = computed(() => [0, 0.25, 0.5, 0.75, 1].map((v) => ({ v, y: Math.round(yOf(v)) + 0.5, label: `${v * 100}%` })))
const xTicks = computed(() => {
  const n = Math.max(2, Math.min(8, Math.floor(plotW.value / 80)))
  return xScale.value.ticks(n).map((v) => ({ v, x: xScale.value(v), label: props.timeFormat ? props.timeFormat(v) : defaultTime(v) }))
})

const palette = computed(() => (props.colors?.length ? props.colors : chartPalette.categorical))
const colorOf = (i: number) => palette.value[i] ?? chartPalette.other

/** 撐過 t 的比例與信賴區間、仍在觀察的數量 */
function stateAt(g: SurvivalGroup, time: number): { survival: number; lower: number; upper: number; atRisk: number } {
  let st: SurvivalStep = g.steps[0]
  for (const s of g.steps) {
    if (s.time <= time) st = s
    else break
  }
  const atRisk = g.records.filter((r) => r.time >= time).length
  return { survival: st.survival, lower: st.lower, upper: st.upper, atRisk }
}

// === 互動狀態 ===
const hoverTime = ref<number | null>(null)
const tooltipVisible = ref(false)
const liveText = ref('')
const internalProbe = ref<number | null>(props.probeTime)
watch(
  () => props.probeTime,
  (v) => {
    internalProbe.value = v
  }
)
const probe = computed(() => (internalProbe.value !== null && Number.isFinite(internalProbe.value) && groups.value.length ? internalProbe.value : null))
const selIndex = computed(() => {
  if (props.selected === null) return null
  const i = groups.value.findIndex((g) => g.key === String(props.selected))
  return i < 0 ? null : i
})

const groupViews = computed(() => {
  const x = xScale.value
  const [d0, d1] = xDomain.value
  const clampX = (v: number) => x(Math.max(d0, Math.min(d1, v)))
  return groups.value.map((group, index) => {
    const end = lastTime(group)
    // 階梯：每一步畫到下一步的時間，最後一段畫到最後觀察時間
    const pts = group.steps.map((s, i) => ({ s, next: i + 1 < group.steps.length ? group.steps[i + 1].time : end }))
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${clampX(p.s.time)},${yOf(p.s.survival)}H${clampX(p.next)}`).join('')
    const upper = pts.map((p, i) => `${i ? 'L' : 'M'}${clampX(p.s.time)},${yOf(p.s.upper)}H${clampX(p.next)}`).join('')
    const lower = [...pts].reverse().map((p) => `L${clampX(p.next)},${yOf(p.s.lower)}H${clampX(p.s.time)}`).join('')
    const censors = group.records
      .filter((r) => !r.event && r.time >= d0 && r.time <= d1)
      .map((r) => ({ x: x(r.time), y: yOf(survivalAt(group.steps, r.time) ?? 1) }))
    const selected = selIndex.value === index
    return {
      group,
      index,
      color: colorOf(index),
      line,
      band: `${upper}${lower}Z`,
      censors,
      medianX: group.median !== null && group.median <= d1 ? x(group.median) : null,
      probeY: probe.value !== null ? yOf(stateAt(group, probe.value).survival) : null,
      selected,
      dim: selIndex.value !== null && !selected,
    }
  })
})

const probeX = computed(() => (probe.value === null ? null : xScale.value(Math.max(xDomain.value[0], Math.min(xDomain.value[1], probe.value)))))
const hoverX = computed(() => (tooltipVisible.value && hoverTime.value !== null ? xScale.value(hoverTime.value) : null))

function rowsAt(time: number): SurvivalTooltip['rows'] {
  return groups.value.map((g, i) => ({ key: g.key, color: colorOf(i), ...stateAt(g, time) }))
}
const tooltipData = computed<SurvivalTooltip | null>(() => (tooltipVisible.value && hoverTime.value !== null ? { time: hoverTime.value, rows: rowsAt(hoverTime.value) } : null))
const tooltipStyle = computed(() => {
  const d = tooltipData.value
  if (!d) return {}
  const top = Math.max(...d.rows.map((r) => r.survival))
  return tooltipPlacement(xScale.value(d.time), yOf(top), svgWidth.value, svgHeight.value, 200, 30 + d.rows.length * 18)
})
const probeText = computed(() => {
  const p = probe.value
  if (p === null) return ''
  const parts = rowsAt(p).map((r) => (r.key ? `${labelText(r.key)} ${pct(r.survival)}` : pct(r.survival)))
  return t.value.probe(timeText(p), parts.join(t.value.listSeparator))
})

function timeAt(event: MouseEvent): number {
  const svg = (event.currentTarget as SVGElement | null)?.ownerSVGElement
  const rect = svg?.getBoundingClientRect()
  const x = event.clientX - (rect?.left ?? 0)
  const [d0, d1] = xDomain.value
  return Math.max(d0, Math.min(d1, xScale.value.invert(x)))
}
function show(time: number): void {
  if (tooltipVisible.value && hoverTime.value === time) return
  hoverTime.value = time
  tooltipVisible.value = true
  liveText.value = `${t.value.atTime(timeText(time))}${t.value.separator}${rowsAt(time)
    .map((r) => (r.key ? `${labelText(r.key)} ${pct(r.survival)}` : pct(r.survival)))
    .join(t.value.listSeparator)}`
  emit('time-hover', time)
}
function clearHover(): void {
  if (!tooltipVisible.value) return
  tooltipVisible.value = false
  emit('time-hover', null)
}
function onMove(event: MouseEvent): void {
  show(timeAt(event))
}
function onClick(event: MouseEvent): void {
  setProbe(timeAt(event))
}

function setProbe(v: number | null): void {
  internalProbe.value = v
  emit('update:probeTime', v)
  liveText.value = v === null ? t.value.cleared : probeText.value
}
function setSelected(k: string | null): void {
  emit('update:selected', k)
}
function toggleSelect(i: number): void {
  const g = groups.value[i]
  if (!g) return
  emit('group-click', g)
  const was = selIndex.value === i
  setSelected(was ? null : g.key)
  liveText.value = was ? t.value.cleared : legendText(g)
}

function onKeydown(event: KeyboardEvent): void {
  const times = stepTimes.value
  if (!times.length) return
  const k = event.key
  if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Home' || k === 'End') {
    event.preventDefault()
    const cur = tooltipVisible.value && hoverTime.value !== null ? hoverTime.value : null
    let next: number
    if (k === 'Home') next = times[0]
    else if (k === 'End') next = times[times.length - 1]
    else if (cur === null) next = probe.value ?? (k === 'ArrowLeft' ? times[times.length - 1] : times[0])
    else if (k === 'ArrowRight') next = times.find((v) => v > cur + 1e-9) ?? times[times.length - 1]
    else next = [...times].reverse().find((v) => v < cur - 1e-9) ?? times[0]
    show(next)
    return
  }
  if (k === 'ArrowUp' || k === 'ArrowDown') {
    event.preventDefault()
    const n = groups.value.length
    if (n < 2) return
    const cur = selIndex.value
    const next = cur === null ? (k === 'ArrowDown' ? 0 : n - 1) : (cur + (k === 'ArrowDown' ? 1 : -1) + n) % n
    setSelected(groups.value[next].key)
    liveText.value = legendText(groups.value[next])
    return
  }
  if ((k === 'Enter' || k === ' ') && tooltipVisible.value && hoverTime.value !== null) {
    event.preventDefault()
    setProbe(hoverTime.value)
    return
  }
  if (k === 'Escape') {
    if (tooltipVisible.value) clearHover()
    else if (probe.value !== null) setProbe(null)
    else if (selIndex.value !== null) {
      setSelected(null)
      liveText.value = t.value.cleared
    }
  }
}

const ariaLabel = computed(() => {
  const name = props.title || t.value.title
  const parts = groups.value.map((g) => `${g.key ? labelText(g.key) : t.value.all} ${g.median === null ? t.value.notReached : timeText(g.median)}`)
  return `${t.value.summary(name, groups.value.length, parts.join(t.value.listSeparator))}${logRankText.value ? `${t.value.separator}${logRankText.value}` : ''}${t.value.keyHint}`
})

defineExpose({
  /** 各組的 Kaplan–Meier 結果 */
  groups: () => groups.value,
  /** log-rank 檢定（少於兩組時為 null） */
  logRank: () => test.value,
})
</script>

<style scoped>
.sv-svg {
  overflow: visible;
  outline: none;
}

.sv-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}
</style>
