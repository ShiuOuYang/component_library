<template>
  <div class="event-drop-chart flex flex-col gap-2" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-content-secondary">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="items.length" data-count-text>{{ t.inRange(visible.length) }}</span>
      <span v-if="topSource" data-top-source>{{ t.busiestSource(topSource.name, topSource.count) }}</span>
      <span v-if="peak" data-peak>{{ t.busiestBucket(rangeText(peak.t0, peak.t1), peak.count) }}</span>
      <span v-if="rangeView" class="inline-flex items-center gap-1 text-content-primary" data-range-text>
        {{ rangeText(rangeView[0], rangeView[1]) }}
        <button type="button" class="edc-link" data-reset-range @click="setRange(null)">{{ t.showAll }}</button>
      </span>
      <span v-if="selectedItem" class="inline-flex items-center gap-1 text-content-primary" data-selected-text>
        {{ t.selected(itemTitle(selectedItem)) }}
        <button type="button" class="edc-link" data-clear-selection @click="setSelected(null)">{{ t.clear }}</button>
      </span>
    </div>
    <div v-if="types.length > 1 || (types.length === 1 && types[0] !== '')" class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums text-content-secondary">
      <!-- 類型圖例：點一下隱藏或顯示 -->
      <button
        v-for="tp in typeViews"
        :key="tp.key"
        type="button"
        class="inline-flex items-center gap-1 rounded px-1 hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        :style="{ opacity: tp.hidden ? 0.45 : 1 }"
        :aria-pressed="!tp.hidden"
        :data-legend="tp.key"
        @click="toggleType(tp.key)"
      >
        <span class="inline-block h-2.5 w-2.5 rounded-full" :style="{ background: tp.hidden ? 'transparent' : tp.color, border: `1.5px solid ${tp.color}` }" />
        {{ tp.name }} <span class="text-content-tertiary">{{ tp.count }}</span>
      </button>
    </div>

    <div ref="containerRef" class="relative">
      <p v-if="!items.length" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <svg
        v-else
        :width="svgWidth"
        :height="svgHeight"
        class="edc-svg block select-none"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="clearHover"
        @mouseleave="clearHover"
      >
        <defs>
          <clipPath :id="clipId"><rect :x="M.l - 6" :y="M.t" :width="plotW + 12" :height="plotH" /></clipPath>
        </defs>

        <!-- 上方密度條（全部時間）：拖曳框選放大，點一根放大到那一段 -->
        <g data-overview>
          <text :x="M.l" :y="9" font-size="10" :style="{ fill: chartTheme.textMuted }" aria-hidden="true">{{ t.overview }}</text>
          <rect
            v-for="(b, i) in ovBars"
            :key="i"
            :x="b.x"
            :y="b.y"
            :width="b.w"
            :height="b.h"
            :style="{ fill: b.peak ? chartPalette.warning : chartPalette.deemphasis }"
            :data-bucket="i"
            pointer-events="none"
          />
          <rect
            v-if="windowView"
            :x="windowView.x"
            :y="OV_TOP"
            :width="windowView.w"
            :height="OV_H"
            fill="none"
            :style="{ stroke: chartPalette.primary }"
            stroke-width="1.5"
            pointer-events="none"
            data-window
          />
          <rect :x="M.l" :y="OV_TOP" :width="plotW" :height="OV_H" fill="transparent" class="cursor-crosshair" data-overview-hit @mousedown="startDrag($event, 'overview')" />
        </g>

        <!-- 列底色、標籤與筆數 -->
        <g aria-hidden="true">
          <g v-for="(s, i) in sources" :key="s">
            <rect v-if="i % 2 === 0" :x="M.l" :y="rowY(i)" :width="plotW" :height="ROW" :style="{ fill: chartTheme.surfaceMuted }" />
            <text :x="M.l - 8" :y="rowY(i) + ROW / 2" dy="0.35em" text-anchor="end" font-size="11" :style="{ fill: chartTheme.text }" :font-weight="hoverItem && hoverItem.source === s ? 600 : 400">
              {{ clipText(sourceName(s), M.l - 30, { unit: 5.5 }) }}<tspan dx="4" font-size="9" font-weight="400" :style="{ fill: chartTheme.textMuted }" :data-row-count="s">{{ rowCounts.get(s) ?? 0 }}</tspan>
            </text>
          </g>
          <g v-for="tk in xTicks" :key="`x${tk.v}`">
            <line :x1="tk.x" :x2="tk.x" :y1="M.t" :y2="M.t + plotH" :style="{ stroke: chartTheme.grid }" shape-rendering="crispEdges" />
            <text :x="tk.x" :y="M.t + plotH + 15" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }" data-x-tick>{{ tk.label }}</text>
          </g>
          <line :x1="M.l" :x2="M.l + plotW" :y1="M.t + plotH" :y2="M.t + plotH" :style="{ stroke: chartTheme.axis }" shape-rendering="crispEdges" />
        </g>

        <!-- 事件 -->
        <g :clip-path="`url(#${clipId})`" pointer-events="none">
          <circle
            v-for="d in dots"
            :key="d.it.index"
            :cx="d.x"
            :cy="d.y"
            :r="d.it.index === selIndex ? 6 : 4"
            :style="{ fill: colorOf(d.it.type), stroke: d.it.index === selIndex ? chartTheme.text : chartTheme.surface }"
            :stroke-width="d.it.index === selIndex ? 2 : 1"
            :fill-opacity="selIndex !== null && d.it.index !== selIndex ? 0.45 : 0.85"
            :data-event="d.it.index"
          />
          <circle v-if="hoverDot" :cx="hoverDot.x" :cy="hoverDot.y" r="7" fill="none" :style="{ stroke: chartTheme.text }" stroke-width="1.5" data-hover-ring />
        </g>

        <rect
          :x="M.l"
          :y="M.t"
          :width="plotW"
          :height="plotH"
          fill="transparent"
          class="cursor-crosshair"
          data-hit
          @mousemove="onMove"
          @mousedown="startDrag($event, 'main')"
        />

        <!-- 游標時間線 -->
        <g v-if="hoverItem && hoverDot" pointer-events="none" data-crosshair>
          <line :x1="hoverDot.x" :x2="hoverDot.x" :y1="M.t" :y2="M.t + plotH" :style="{ stroke: chartTheme.textMuted }" stroke-dasharray="3 3" />
        </g>
        <!-- 拖曳中的框 -->
        <rect
          v-if="dragView"
          :x="dragView.x"
          :y="dragView.y"
          :width="dragView.w"
          :height="dragView.h"
          :style="{ fill: chartPalette.primary, stroke: chartPalette.primary }"
          fill-opacity="0.12"
          pointer-events="none"
          data-drag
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
          <div class="flex items-center gap-1.5 font-semibold text-content-primary">
            <span class="inline-block h-2 w-2 rounded-full" :style="{ background: colorOf(tooltipData.item.type) }" />
            {{ tooltipData.item.label || typeName(tooltipData.item.type) }}
          </div>
          <div class="tabular-nums text-content-secondary">{{ fullTime(tooltipData.item.time) }}</div>
          <div class="text-content-secondary">{{ sourceName(tooltipData.item.source) }}<template v-if="tooltipData.item.label && tooltipData.item.type">{{ t.separator }}{{ typeName(tooltipData.item.type) }}</template></div>
          <div v-if="tooltipData.gapBefore !== null" class="tabular-nums text-content-tertiary">{{ t.gapBefore(duration(tooltipData.gapBefore)) }}</div>
        </div>
      </slot>
    </div>

    <div class="sr-only">
      <table>
        <caption>{{ t.tableCaption(props.title || t.title) }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.sourceHeader }}</th>
            <th scope="col">{{ t.countHeader }}</th>
            <th scope="col">{{ t.firstHeader }}</th>
            <th scope="col">{{ t.lastHeader }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in tableRows" :key="r.source">
            <th scope="row">{{ sourceName(r.source) }}</th>
            <td>{{ r.count }}</td>
            <td>{{ r.first === null ? '—' : fullTime(r.first) }}</td>
            <td>{{ r.last === null ? '—' : fullTime(r.last) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { estimateTextWidth } from './utils/chartText'
import { busiestBucket, eventBuckets, eventDomain, eventItems, eventsInRange, nearestEvent, orderedKeys, type EventItem } from './utils/eventDrop'
import { useLocale } from '../shared/config'
import { clipText } from '../shared/textClip'

/**
 * EventDropChart —— 事件時間軸
 *
 * 每一列是一個來源（機台、產線、站點），每個點是一筆事件（警報、停機、換線）。上方的密度條是全部時間的事件數，
 * 最密集的一段用警示色標出；在密度條或主圖上拖曳框選就放大到那段時間，點密度條的一根放大到那一段。
 * 適合找「警報是不是集中在某個時段、某幾台機台」，以及事件之間的先後關係。
 */
export interface EventDropTooltip {
  item: EventItem
  /** 與同一來源上一筆事件的間隔（毫秒）；第一筆為 null */
  gapBefore: number | null
}
export interface EventDropChartProps {
  /** 每列一筆事件，例如 { time: '2026-03-02T08:15', machine: 'M3', type: '過溫' } */
  data: Record<string, unknown>[]
  timeField?: string
  /** 分列的欄位 */
  sourceField?: string
  /** 上色的欄位（空字串時全部同色） */
  typeField?: string
  labelField?: string
  /** 列的順序；沒列到的依出現順序接在後面 */
  sources?: string[]
  /** 類型的順序（決定顏色） */
  types?: string[]
  /** 顯示的時間範圍（毫秒，v-model:range）；null 為全部 */
  range?: [number, number] | null
  /** 選取的事件（資料列索引，v-model:selected） */
  selected?: number | null
  /** 密度條的箱數 */
  bins?: number
  colors?: string[] | null
  width?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  /** 自訂時間顯示（提示、標題列） */
  timeFormat?: ((time: Date) => string) | null
  enableTooltip?: boolean
  emptyText?: string
}

const props = withDefaults(defineProps<EventDropChartProps>(), {
  timeField: 'time',
  sourceField: 'source',
  typeField: '',
  labelField: '',
  sources: () => [],
  types: () => [],
  range: null,
  selected: null,
  bins: 60,
  colors: null,
  width: 720,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  timeFormat: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'event-hover', item: EventItem | null): void
  (e: 'event-click', item: EventItem): void
  (e: 'update:selected', index: number | null): void
  (e: 'update:range', range: [number, number] | null): void
  (e: 'type-toggle', type: string, visible: boolean): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
const i18n = useLocale()
const t = computed(() => i18n.value.eventDrop)
const clipId = `edc-clip-${Math.random().toString(36).slice(2, 9)}`

// === 資料 ===
const items = computed(() => eventItems(props.data, { timeField: props.timeField, sourceField: props.sourceField, typeField: props.typeField, labelField: props.labelField }))
const sources = computed(() => orderedKeys(items.value, 'source', props.sources))
const types = computed(() => orderedKeys(items.value, 'type', props.types))
const palette = computed(() => (props.colors?.length ? props.colors : chartPalette.categorical))
const colorOf = (type: string) => {
  const i = types.value.indexOf(type)
  return i < 0 ? chartPalette.other : palette.value[i % palette.value.length] ?? chartPalette.other
}
const sourceName = (s: string) => s || t.value.sourceDefault
const typeName = (s: string) => s || t.value.typeDefault

// 隱藏的類型（圖例切換）
const hiddenTypes = ref<Set<string>>(new Set())
function toggleType(type: string): void {
  const next = new Set(hiddenTypes.value)
  const visibleNow = next.has(type)
  if (visibleNow) next.delete(type)
  else next.add(type)
  hiddenTypes.value = next
  emit('type-toggle', type, visibleNow)
  liveText.value = visibleNow ? t.value.typeShown(typeName(type)) : t.value.typeHidden(typeName(type))
}
const shownItems = computed(() => (hiddenTypes.value.size ? items.value.filter((it) => !hiddenTypes.value.has(it.type)) : items.value))
const typeViews = computed(() =>
  types.value.map((k) => ({ key: k, name: typeName(k), color: colorOf(k), hidden: hiddenTypes.value.has(k), count: items.value.filter((it) => it.type === k).length })),
)

// === 時間範圍 ===
const fullDomain = computed<[number, number]>(() => eventDomain(items.value) ?? [0, 1])
const rangeState = ref<[number, number] | null>(props.range)
watch(
  () => props.range,
  (v) => {
    rangeState.value = v
  },
)
const rangeView = computed<[number, number] | null>(() => {
  const r = rangeState.value
  if (!r || !Number.isFinite(r[0]) || !Number.isFinite(r[1]) || r[0] === r[1]) return null
  return r[0] < r[1] ? [r[0], r[1]] : [r[1], r[0]]
})
const domain = computed<[number, number]>(() => rangeView.value ?? fullDomain.value)
function setRange(r: [number, number] | null): void {
  const next = r && r[1] - r[0] >= fullDomain.value[1] - fullDomain.value[0] ? null : r
  rangeState.value = next
  emit('update:range', next)
  liveText.value = next ? t.value.zoomed(rangeText(next[0], next[1])) : t.value.showAllDone
}
const visible = computed(() => eventsInRange(shownItems.value, domain.value))
const rowCounts = computed(() => {
  const m = new Map<string, number>()
  for (const it of visible.value) m.set(it.source, (m.get(it.source) ?? 0) + 1)
  return m
})
const topSource = computed(() => {
  if (sources.value.length < 2) return null
  let best: { name: string; count: number } | null = null
  for (const s of sources.value) {
    const c = rowCounts.value.get(s) ?? 0
    if (c > 0 && (!best || c > best.count)) best = { name: sourceName(s), count: c }
  }
  return best
})

// === 文字 ===
const pad2 = (n: number) => String(n).padStart(2, '0')
function fullTime(ms: number, seconds = true): string {
  const d = new Date(ms)
  if (props.timeFormat) return props.timeFormat(d)
  const sec = seconds && d.getSeconds() ? `:${pad2(d.getSeconds())}` : ''
  return `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}${sec}`
}
function rangeText(a: number, b: number): string {
  const da = new Date(a)
  const db = new Date(b)
  const sameDay = da.toDateString() === db.toDateString()
  // 範圍只寫到分鐘（分箱、框選的邊界不會剛好在整分）
  const right = sameDay && !props.timeFormat ? `${pad2(db.getHours())}:${pad2(db.getMinutes())}` : fullTime(b, false)
  return t.value.range(fullTime(a, false), right)
}
function duration(ms: number): string {
  const m = Math.round(ms / 60000)
  if (m < 1) return t.value.seconds(Math.round(ms / 1000))
  if (m < 60) return t.value.minutes(m)
  if (m < 60 * 48) return t.value.hours(Number((m / 60).toFixed(1)))
  return t.value.days(Number((m / 1440).toFixed(1)))
}
const itemTitle = (it: EventItem) => t.value.itemTitle(it.label || typeName(it.type), sourceName(it.source), fullTime(it.time))

// === 版面 ===
const ROW = 26
const OV_TOP = 14
const OV_H = 30
const svgWidth = computed(() => Math.max(effectiveWidth.value, 300))
const M = computed(() => {
  const widest = Math.max(24, ...sources.value.map((s) => estimateTextWidth(sourceName(s), 11)))
  // 標籤寬 + 筆數（約 20px）+ 間距
  return { l: Math.min(Math.round(svgWidth.value * 0.3), Math.max(70, Math.ceil(widest) + 40)), r: 16, t: OV_TOP + OV_H + 12, b: 24 }
})
const plotW = computed(() => Math.max(40, svgWidth.value - M.value.l - M.value.r))
const plotH = computed(() => Math.max(1, sources.value.length) * ROW)
const svgHeight = computed(() => M.value.t + plotH.value + M.value.b)
const rowY = (i: number) => M.value.t + i * ROW
const rowOf = (source: string) => sources.value.indexOf(source)
const xs = computed(() => d3.scaleTime().domain(domain.value).range([M.value.l, M.value.l + plotW.value]))
const ovXs = computed(() => d3.scaleTime().domain(fullDomain.value).range([M.value.l, M.value.l + plotW.value]))

/** 刻度文字：都在整點的日期只寫日期，一天內只寫時間 */
const xTicks = computed(() => {
  const n = Math.max(2, Math.floor(plotW.value / 90))
  const ticks = xs.value.ticks(n)
  const [a, b] = domain.value
  const allMidnight = ticks.every((d) => d.getHours() === 0 && d.getMinutes() === 0)
  const oneDay = b - a <= 86400000
  return ticks.map((d) => {
    const date = `${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}`
    const clock = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
    return { v: d.getTime(), x: xs.value(d), label: allMidnight ? date : oneDay ? clock : `${date} ${clock}` }
  })
})

// 密度條（全部時間、顯示中的類型）
const buckets = computed(() => eventBuckets(shownItems.value, fullDomain.value, Math.max(4, Math.min(props.bins, Math.floor(plotW.value / 3)))))
const peakBucket = computed(() => busiestBucket(buckets.value))
const peak = computed(() => (peakBucket.value && peakBucket.value.count > 1 ? peakBucket.value : null))
const ovBars = computed(() => {
  const max = Math.max(1, ...buckets.value.map((b) => b.count))
  return buckets.value.map((b) => {
    const x0 = ovXs.value(b.t0)
    const x1 = ovXs.value(b.t1)
    const h = (b.count / max) * (OV_H - 2)
    return { x: x0 + 0.5, w: Math.max(0.5, x1 - x0 - 1), y: OV_TOP + OV_H - h, h, peak: b === peak.value }
  })
})
const windowView = computed(() => {
  if (!rangeView.value) return null
  const x0 = Math.max(M.value.l, ovXs.value(rangeView.value[0]))
  const x1 = Math.min(M.value.l + plotW.value, ovXs.value(rangeView.value[1]))
  return { x: x0, w: Math.max(2, x1 - x0) }
})

// 只畫範圍內（左右各多一點）的事件
const dots = computed(() => {
  const [a, b] = domain.value
  const slack = (b - a) * 0.02
  return eventsInRange(shownItems.value, [a - slack, b + slack]).map((it) => ({ it, x: xs.value(it.time), y: rowY(rowOf(it.source)) + ROW / 2 }))
})
const tableRows = computed(() =>
  sources.value.map((s) => {
    const list = visible.value.filter((it) => it.source === s)
    return { source: s, count: list.length, first: list.length ? list[0].time : null, last: list.length ? list[list.length - 1].time : null }
  }),
)

// === 選取 ===
const selState = ref<number | null>(props.selected)
watch(
  () => props.selected,
  (v) => {
    selState.value = v
  },
)
const selIndex = computed(() => (selState.value !== null && items.value.some((it) => it.index === selState.value) ? selState.value : null))
const selectedItem = computed(() => items.value.find((it) => it.index === selIndex.value) ?? null)
function setSelected(index: number | null): void {
  selState.value = index
  emit('update:selected', index)
  const it = items.value.find((x) => x.index === index)
  liveText.value = it ? t.value.selected(itemTitle(it)) : t.value.cleared
}
function clickItem(it: EventItem): void {
  emit('event-click', it)
  setSelected(selIndex.value === it.index ? null : it.index)
}

// === 游標 ===
// 🔧 shallowRef：存原始物件，才能用 indexOf 在清單裡找到它
const hoverItem = shallowRef<EventItem | null>(null)
const liveText = ref('')
const hoverDot = computed(() => (hoverItem.value ? { x: xs.value(hoverItem.value.time), y: rowY(rowOf(hoverItem.value.source)) + ROW / 2 } : null))
const tooltipVisible = computed(() => hoverItem.value !== null)
const rowItems = (source: string) => visible.value.filter((it) => it.source === source)
const tooltipData = computed<EventDropTooltip | null>(() => {
  const it = hoverItem.value
  if (!it) return null
  const same = shownItems.value.filter((x) => x.source === it.source)
  const k = same.indexOf(it)
  return { item: it, gapBefore: k > 0 ? it.time - same[k - 1].time : null }
})
const tooltipStyle = computed(() => {
  const d = hoverDot.value
  if (!d) return {}
  return tooltipPlacement(d.x, d.y, svgWidth.value, svgHeight.value, 200, 80)
})
function showItem(it: EventItem | null): void {
  if (hoverItem.value === it) return
  hoverItem.value = it
  if (it) liveText.value = itemTitle(it)
  emit('event-hover', it)
}
function clearHover(): void {
  if (hoverItem.value === null) return
  hoverItem.value = null
  emit('event-hover', null)
}
watch([visible, () => sources.value.join('|')], () => {
  if (hoverItem.value && !visible.value.includes(hoverItem.value)) clearHover()
})

function localPoint(event: MouseEvent): { x: number; y: number } {
  const svg = (event.currentTarget as SVGElement | null)?.ownerSVGElement
  const rect = svg?.getBoundingClientRect()
  return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) }
}
/** 游標所在列、8px 內最近的事件 */
function itemAt(x: number, y: number): EventItem | null {
  const row = Math.floor((y - M.value.t) / ROW)
  const s = sources.value[row]
  if (s === undefined) return null
  const px = (xs.value.invert(x) as Date).getTime()
  const perPx = (domain.value[1] - domain.value[0]) / plotW.value
  return nearestEvent(rowItems(s), px, perPx * 8)
}
function onMove(event: MouseEvent): void {
  if (drag.value) return
  const p = localPoint(event)
  showItem(itemAt(p.x, p.y))
}

// === 拖曳框選 ===
const drag = ref<{ area: 'main' | 'overview'; x0: number; x1: number; left: number } | null>(null)
const dragView = computed(() => {
  const d = drag.value
  if (!d || Math.abs(d.x1 - d.x0) < 4) return null
  const x = Math.max(M.value.l, Math.min(d.x0, d.x1))
  const w = Math.min(M.value.l + plotW.value, Math.max(d.x0, d.x1)) - x
  return d.area === 'main' ? { x, w, y: M.value.t, h: plotH.value } : { x, w, y: OV_TOP, h: OV_H }
})
function startDrag(event: MouseEvent, area: 'main' | 'overview'): void {
  if (event.button !== 0) return
  const p = localPoint(event)
  const svg = (event.currentTarget as SVGElement | null)?.ownerSVGElement
  const left = svg?.getBoundingClientRect().left ?? 0
  drag.value = { area, x0: p.x, x1: p.x, left }
  const startY = p.y
  const onWinMove = (e: MouseEvent) => {
    if (drag.value) drag.value = { ...drag.value, x1: e.clientX - drag.value.left }
  }
  const onWinUp = () => {
    window.removeEventListener('mousemove', onWinMove)
    window.removeEventListener('mouseup', onWinUp)
    stopDrag = null
    const d = drag.value
    drag.value = null
    if (!d) return
    const scale = d.area === 'main' ? xs.value : ovXs.value
    if (Math.abs(d.x1 - d.x0) >= 4) {
      const a = (scale.invert(Math.min(d.x0, d.x1)) as Date).getTime()
      const b = (scale.invert(Math.max(d.x0, d.x1)) as Date).getTime()
      setRange([Math.max(fullDomain.value[0], a), Math.min(fullDomain.value[1], b)])
      clearHover()
      return
    }
    // 點一下：主圖選事件；密度條放大到那一箱
    if (d.area === 'main') {
      const it = itemAt(d.x0, startY)
      if (it) clickItem(it)
      return
    }
    const tm = (scale.invert(d.x0) as Date).getTime()
    const b = buckets.value.find((bk) => tm >= bk.t0 && tm <= bk.t1)
    if (b && b.count > 0) setRange([b.t0, b.t1])
  }
  window.addEventListener('mousemove', onWinMove)
  window.addEventListener('mouseup', onWinUp)
  stopDrag = () => {
    window.removeEventListener('mousemove', onWinMove)
    window.removeEventListener('mouseup', onWinUp)
  }
}
let stopDrag: (() => void) | null = null
onUnmounted(() => {
  if (stopDrag) stopDrag()
  stopDrag = null
})

// === 鍵盤 ===
function zoomBy(factor: number): void {
  const [a, b] = domain.value
  const center = hoverItem.value?.time ?? (a + b) / 2
  const span = (b - a) * factor
  const full = fullDomain.value
  if (span >= full[1] - full[0]) {
    setRange(null)
    return
  }
  let lo = center - span / 2
  let hi = center + span / 2
  if (lo < full[0]) [lo, hi] = [full[0], full[0] + span]
  if (hi > full[1]) [lo, hi] = [full[1] - span, full[1]]
  setRange([lo, hi])
}
function onKeydown(event: KeyboardEvent): void {
  if (!visible.value.length && !['-', '0', 'Escape'].includes(event.key)) return
  const k = event.key
  const cur = hoverItem.value
  if (k === 'ArrowRight' || k === 'ArrowLeft' || k === 'Home' || k === 'End') {
    event.preventDefault()
    const source = cur?.source ?? sources.value.find((s) => (rowCounts.value.get(s) ?? 0) > 0)
    if (source === undefined) return
    const list = rowItems(source)
    if (!list.length) return
    let i: number
    const pos = cur ? list.indexOf(cur) : -1
    if (k === 'Home') i = 0
    else if (k === 'End') i = list.length - 1
    else if (pos < 0) i = k === 'ArrowRight' ? 0 : list.length - 1
    else i = Math.min(list.length - 1, Math.max(0, pos + (k === 'ArrowRight' ? 1 : -1)))
    showItem(list[i])
    return
  }
  if (k === 'ArrowDown' || k === 'ArrowUp') {
    event.preventDefault()
    const n = sources.value.length
    const start = cur ? rowOf(cur.source) : k === 'ArrowDown' ? -1 : n
    const ref0 = cur?.time ?? (domain.value[0] + domain.value[1]) / 2
    for (let step = 1; step <= n; step++) {
      const r = start + (k === 'ArrowDown' ? step : -step)
      if (r < 0 || r >= n) break
      const it = nearestEvent(rowItems(sources.value[r]), ref0)
      if (it) {
        showItem(it)
        return
      }
    }
    return
  }
  if ((k === 'Enter' || k === ' ') && cur) {
    event.preventDefault()
    clickItem(cur)
    return
  }
  if (k === '+' || k === '=') {
    event.preventDefault()
    zoomBy(0.5)
    return
  }
  if (k === '-') {
    event.preventDefault()
    zoomBy(2)
    return
  }
  if (k === '0') {
    if (rangeView.value) setRange(null)
    return
  }
  if (k === 'Escape') {
    if (hoverItem.value) clearHover()
    else if (selIndex.value !== null) setSelected(null)
    else if (rangeView.value) setRange(null)
  }
}

const ariaLabel = computed(() => {
  const name = props.title || t.value.title
  const peakPart = peak.value ? `${t.value.separator}${t.value.busiestBucket(rangeText(peak.value.t0, peak.value.t1), peak.value.count)}` : ''
  return `${t.value.summary(name, items.value.length, sources.value.length)}${peakPart}${t.value.keyHint}`
})

defineExpose({
  /** 依時間排序的全部事件 */
  items: () => items.value,
  /** 目前範圍內、顯示中類型的事件 */
  visible: () => visible.value,
  /** 密度條的分箱 */
  buckets: () => buckets.value,
})
</script>

<style scoped>
.edc-svg {
  overflow: visible;
  outline: none;
}

.edc-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

.edc-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

.edc-link:hover {
  text-decoration: underline;
}

.edc-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
}
</style>
