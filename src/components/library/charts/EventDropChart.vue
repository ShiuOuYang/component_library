<template>
  <div class="event-drop-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <!-- 類型圖例：點一下隱藏或顯示 -->
      <template v-if="types.length > 1 || (types.length === 1 && types[0] !== '')">
        <button
          v-for="tp in typeViews"
          :key="tp.key"
          type="button"
          class="inline-flex items-center gap-1 rounded px-1 hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
          :style="{ opacity: tp.hidden ? 0.45 : 1 }"
          :aria-pressed="!tp.hidden"
          :data-legend="tp.key"
          @click="toggleType(tp.key)"
        >
          <span class="inline-block h-2.5 w-2.5 rounded-full" :style="{ background: tp.hidden ? 'transparent' : tp.color, border: `1.5px solid ${tp.color}` }" />
          {{ tp.name }} <span class="text-content-tertiary">{{ tp.count }}</span>
        </button>
      </template>
      <span v-if="props.sortable && baseSources.length > 1" class="ml-auto inline-flex items-center gap-1.5">
        {{ t.sort }}
        <span class="inline-flex overflow-hidden rounded-md border border-stroke-light" role="group" :aria-label="t.sort" data-sort-switch>
          <button
            v-for="o in sortOptions"
            :key="o.value"
            type="button"
            class="border-l border-stroke-light px-2 py-0.5 text-content-secondary first:border-l-0 hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle pointer-coarse:py-1.5"
            :aria-pressed="sortState === o.value"
            :data-sort="o.value"
            @click="setSort(o.value)"
          >{{ o.label }}</button>
        </span>
      </span>
    </div>
    <p v-if="bursts.length" class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-burst-text>
      <span><span class="mr-1.5 inline-block h-2.5 w-4 rounded-sm border" :style="{ borderColor: chartPalette.warning, background: `color-mix(in srgb, ${chartPalette.warning} 25%, transparent)` }" aria-hidden="true" />{{ burstText }}</span>
      <span class="inline-flex items-center">
        <button type="button" class="edc-link touch-target pointer-coarse:min-w-control-xs" :aria-label="t.burstPrev" data-export-ignore data-prev-burst @click="jumpBurst(-1)">‹</button>
        <button type="button" class="edc-link touch-target pointer-coarse:min-w-control-xs" :aria-label="t.burstNext" data-export-ignore data-next-burst @click="jumpBurst(1)">›</button>
      </span>
    </p>

    <div ref="containerRef" class="relative">
      <p v-if="!items.length" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <svg
        v-else
        :width="svgWidth"
        :height="svgHeight"
        class="edc-svg block touch-pan-y touch-pinch-zoom select-none"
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
          <text :x="M.l" :y="9" font-size="10" :style="{ fill: chartTheme.textMuted }" aria-hidden="true">{{ t.overview }}<tspan data-export-ignore>{{ t.overviewHint }}</tspan></text>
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
          <rect :x="M.l" :y="OV_TOP" :width="plotW" :height="OV_H" fill="transparent" class="cursor-crosshair" data-overview-hit @pointerdown="overviewDrag.onPointerdown" />
        </g>

        <!-- 列底色、標籤與筆數 -->
        <g aria-hidden="true">
          <g v-for="(s, i) in rowSources" :key="s">
            <rect v-if="i % 2 === 0" :x="M.l" :y="rowY(i)" :width="plotW" :height="rowH" :style="{ fill: chartTheme.surfaceMuted }" />
            <text :x="M.l - 8" :y="rowY(i) + rowH / 2" dy="0.35em" text-anchor="end" font-size="11" :style="{ fill: chartTheme.text }" :font-weight="hoverItem && hoverItem.source === s ? 600 : 400">
              <title v-if="shortSource(sourceName(s)) !== sourceName(s)">{{ sourceName(s) }}</title>{{ shortSource(sourceName(s)) }}<tspan dx="4" font-size="9" font-weight="400" :style="{ fill: chartTheme.textMuted }" :data-row-count="s">{{ rowCounts.get(s) ?? 0 }}</tspan>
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
          <!-- 選取事件前後的時間窗 -->
          <rect
            v-if="relatedView"
            :x="relatedView.x"
            :y="M.t"
            :width="relatedView.w"
            :height="plotH"
            :style="{ fill: chartPalette.primary }"
            fill-opacity="0.1"
            data-related-window
          />
          <!-- 連續密集的事件 -->
          <rect
            v-for="b in burstViews"
            :key="b.key"
            :x="b.x"
            :y="b.y"
            :width="b.w"
            :height="rowH - 6"
            :rx="(rowH - 6) / 2"
            :style="{ fill: chartPalette.warning, stroke: chartPalette.warning }"
            fill-opacity="0.18"
            :data-burst="b.key"
          />
          <!-- 很多時同一類型合成一條路徑、自己一層（滑過時不用重畫），選取的另外畫 -->
          <g v-if="many" class="will-change-transform">
            <path
              v-for="l in layers"
              :key="l.key"
              :d="l.d"
              fill="none"
              stroke-width="7"
              stroke-linecap="round"
              :style="{ stroke: l.color }"
              :stroke-opacity="l.dim ? (relatedSet.size ? 0.25 : 0.45) : 0.85"
              data-dots
            />
          </g>
          <circle
            v-for="d in many ? selectedDot : dots"
            :key="d.it.index"
            :cx="d.x"
            :cy="d.y"
            :r="d.it.index === selIndex ? 6 : 4"
            :style="{ fill: colorOf(d.it.type), stroke: d.it.index === selIndex ? chartTheme.text : chartTheme.surface }"
            :stroke-width="d.it.index === selIndex ? 2 : 1"
            :fill-opacity="selIndex !== null && d.it.index !== selIndex && !relatedSet.has(d.it.index) ? (relatedSet.size ? 0.25 : 0.45) : 0.85"
            :data-related="relatedSet.has(d.it.index) ? '' : undefined"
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
          @pointerdown="mainDrag.onPointerdown"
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
          v-tip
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
    <!-- 這段範圍的統計：拖出範圍、隱藏類型後會變長變短，寫在下面，圖不會跟著上下移動 -->
    <p v-if="items.length" class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2">
      <span v-if="rangeView" class="inline-flex items-center gap-1 text-content-primary" data-range-text>
        {{ rangeText(rangeView[0], rangeView[1]) }}
        <button type="button" class="edc-link touch-target" data-export-ignore data-reset-range @click="setRange(null)">{{ t.showAll }}</button>
      </span>
      <span v-if="burstIndex >= 0" class="text-content-primary" data-burst-at>{{ t.burstAt(burstIndex + 1, bursts.length) }}</span>
      <span data-count-text>{{ t.inRange(visible.length) }}</span>
      <span v-if="topSource" data-top-source>{{ t.busiestSource(topSource.name, topSource.count) }}</span>
      <span v-if="peak" data-peak>{{ t.busiestBucket(rangeText(peak.t0, peak.t1), peak.count) }}</span>
      <span v-if="rateText" class="text-content-primary" data-rate-text>{{ rateText }}</span>
    </p>

    <!-- 選到的事件：寫在下面，點了之後圖不會往下跳 -->
    <p v-if="selectedItem" class="flex items-center gap-1 text-xs tabular-nums text-content-primary" data-selected-text>
      {{ t.selected(itemTitle(selectedItem)) }}
      <button type="button" class="edc-link touch-target" data-export-ignore data-clear-selection @click="setSelected(null)">{{ t.clear }}</button>
    </p>
    <p v-if="relatedText" class="text-xs tabular-nums text-content-primary" data-related-text>
      {{ relatedText }}
      <button type="button" class="edc-link touch-target" data-export-ignore data-zoom-related @click="zoomRelated">{{ t.relatedZoom }}</button>
    </p>

    <ChartHiddenTable>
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
    </ChartHiddenTable>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import * as d3 from 'd3'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { useFollowItem } from './composables/useFollowItem'
import { usePointerDrag } from './composables/usePointerDrag'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameRows } from './composables/useFrameHeight'
import { useKeepFocus } from './composables/useKeepFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { estimateTextWidth } from './utils/chartText'
import { busiestBucket, eventBuckets, eventBursts, eventDomain, eventItems, eventRate, eventsAround, eventsInRange, nearestEvent, orderedKeys, type EventItem } from './utils/eventDrop'
import { numberText } from './utils/numberText'
import { MANY_DOTS, dotLayers } from './utils/thin'
import { rowMark } from './utils/trackItems'
import { useLocale } from '../shared/config'
import { nameClipper } from '../shared/textClip'
import { isShortcut } from '../shared/typing'
import { maxOf } from './utils/extent'

/**
 * EventDropChart —— 事件時間軸
 *
 * 每一列是一個來源（機台、產線、站點），每個點是一筆事件（警報、停機、換線）。上方的密度條是全部時間的事件數，
 * 最密集的一段用警示色標出；在密度條或主圖上拖曳框選就放大到那段時間，點密度條的一根放大到那一段。
 * `burst` 圈出同一來源短時間內連續發生的事件（‹ › 或 n / p 逐段放大）；`related-minutes` 讓選取一筆後看到前後還發生了什麼；
 * `show-rate` 在放大時比較這段與其他時間的發生頻率；`sortable` 可以把事件最多的來源排到最上面。
 * 適合找「警報是不是集中在某個時段、某幾台機台」，以及事件之間的先後關係。
 */
export interface EventDropTooltip {
  item: EventItem
  /** 與同一來源上一筆事件的間隔（毫秒）；第一筆為 null */
  gapBefore: number | null
}
export interface EventBurstRule {
  /** 幾筆以上 */
  count: number
  /** 幾分鐘內 */
  minutes: number
}
export type EventDropSort = 'default' | 'count'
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
  /** 同一來源在幾分鐘內發生幾筆以上算連續密集，例如 { count: 3, minutes: 30 }；null 不標 */
  burst?: EventBurstRule | null
  /** 選取一筆後，標出前後幾分鐘內的其他事件；0 不標 */
  relatedMinutes?: number
  /** 放大到一段時間時，比較這段與其他時間的發生頻率 */
  showRate?: boolean
  /** 顯示列順序的切換 */
  sortable?: boolean
  /** 列的順序：預設或依範圍內的筆數（v-model:sort） */
  sort?: EventDropSort
  colors?: string[] | null
  width?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  /** 自訂時間顯示（提示、圖下方的統計） */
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
  burst: null,
  relatedMinutes: 0,
  showRate: false,
  sortable: false,
  sort: 'default',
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
  (e: 'update:sort', sort: EventDropSort): void
  (e: 'type-toggle', type: string, visible: boolean): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, { clear: clearHover, marks: '[data-hit]', data: () => props.data })
const i18n = useLocale()
const t = computed(() => i18n.value.eventDrop)
const clipId = `edc-clip-${useId()}`

// === 資料 ===
const items = computed(() => eventItems(props.data, { timeField: props.timeField, sourceField: props.sourceField, typeField: props.typeField, labelField: props.labelField }))
const baseSources = computed(() => orderedKeys(items.value, 'source', props.sources))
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
  burstKey.value = null
  emit('update:range', next)
  liveText.value = next ? t.value.zoomed(rangeText(next[0], next[1])) : t.value.showAllDone
}
const visible = computed(() => eventsInRange(shownItems.value, domain.value))
/** ✅ 先依來源分好：滑過時不用每次把全部的事件掃過 */
const shownBySource = computed(() => d3.group(shownItems.value, (it) => it.source))
const visibleBySource = computed(() => d3.group(visible.value, (it) => it.source))
const rowItems = (source: string) => visibleBySource.value.get(source) ?? []
const rowCounts = computed(() => new Map([...visibleBySource.value].map(([source, list]) => [source, list.length])))
// 列的順序；筆數一樣時維持原本的先後
const sortState = ref<EventDropSort>(props.sort)
watch(
  () => props.sort,
  (v) => {
    sortState.value = v
  },
)
const rowSources = computed(() =>
  sortState.value === 'count' ? [...baseSources.value].sort((a, b) => (rowCounts.value.get(b) ?? 0) - (rowCounts.value.get(a) ?? 0)) : baseSources.value,
)
const sortOptions = computed(() => [
  { value: 'default' as const, label: t.value.sortDefault },
  { value: 'count' as const, label: t.value.sortCount },
])
function setSort(v: EventDropSort): void {
  if (v === sortState.value) return
  sortState.value = v
  emit('update:sort', v)
  liveText.value = t.value.sortedBy(v === 'count' ? t.value.sortCount : t.value.sortDefault)
}
const topSource = computed(() => {
  if (rowSources.value.length < 2) return null
  let best: { name: string; count: number } | null = null
  for (const s of rowSources.value) {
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

// === 發生頻率 ===
const rate = computed(() => (props.showRate && rangeView.value ? eventRate(shownItems.value, rangeView.value) : null))
const rateText = computed(() => {
  const r = rate.value
  if (!r) return ''
  // 很少發生時用「每天」，免得都是 0.1
  const daily = Math.max(r.inside, r.outside) < 0.5
  const f = (v: number) => {
    const n = numberText(daily ? v * 24 : v, 2)
    return daily ? t.value.perDay(n) : t.value.perHour(n)
  }
  const times = r.inside > 0 && r.outside > 0 ? t.value.rateTimes(numberText(r.inside / r.outside, 2)) : ''
  return `${t.value.rate(f(r.inside), f(r.outside))}${times}`
})

// === 連續密集 ===
const bursts = computed(() => (props.burst ? eventBursts(shownItems.value, props.burst.minutes * 60000, props.burst.count) : []))
const burstText = computed(() => {
  if (!bursts.value.length || !props.burst) return ''
  const top = bursts.value.reduce((a, b) => (b.items.length > a.items.length ? b : a))
  const rule = `${duration(props.burst.minutes * 60000)} ≥ ${Math.max(2, Math.floor(props.burst.count))}`
  return `${t.value.burstText(bursts.value.length, rule)}${t.value.separator}${t.value.burstTop(sourceName(top.source), top.items.length, duration(top.t1 - top.t0))}`
})
const burstKey = ref<string | null>(null)
const keyOfBurst = (b: { source: string; t0: number }) => `${b.source}|${b.t0}`
const burstIndex = computed(() => bursts.value.findIndex((b) => keyOfBurst(b) === burstKey.value))
const burstViews = computed(() =>
  bursts.value
    .filter((b) => b.t1 >= domain.value[0] && b.t0 <= domain.value[1])
    .map((b) => {
      const x = xs.value(b.t0) - 7
      return { key: keyOfBurst(b), x, w: xs.value(b.t1) + 7 - x, y: rowY(rowOf(b.source)) + 3 }
    }),
)
/** 放大到下一段（1）或上一段（−1）連續密集的事件；到底後從另一端繼續 */
function jumpBurst(dir: 1 | -1): void {
  const l = bursts.value
  if (!l.length) return
  const from = burstIndex.value
  const b = l[from < 0 ? (dir === 1 ? 0 : l.length - 1) : (from + dir + l.length) % l.length]
  const pad = Math.max((b.t1 - b.t0) * 0.75, 5 * 60000)
  clearHover()
  setRange([b.t0 - pad, b.t1 + pad])
  burstKey.value = keyOfBurst(b)
  liveText.value = `${t.value.burstAt(l.indexOf(b) + 1, l.length)}${t.value.separator}${t.value.burstLive(sourceName(b.source), b.items.length, rangeText(b.t0, b.t1))}`
}

// === 版面 ===
const ROW = 26
const OV_TOP = 14
const OV_H = 30
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
const M = computed(() => {
  const widest = maxOf(rowSources.value.map((s) => estimateTextWidth(sourceName(s), 11)), 24)
  // 標籤寬 + 筆數（約 20px）+ 間距
  return { l: Math.min(Math.round(svgWidth.value * 0.3), Math.max(70, Math.ceil(widest) + 40)), r: 16, t: OV_TOP + OV_H + 12, b: 24 }
})
const shortSource = computed(() => nameClipper(rowSources.value.map(sourceName), M.value.l - 30, { size: 11 }))
const plotW = computed(() => Math.max(40, svgWidth.value - M.value.l - M.value.r))
/** 每列的高度：在 ChptChartFrame 裡配合外框加高或縮一點 */
const rowH = useFrameRows(props, { rowHeight: () => ROW, rows: () => rowSources.value.length, extra: () => M.value.t + M.value.b })
const plotH = computed(() => Math.max(1, rowSources.value.length) * rowH.value)
const svgHeight = computed(() => M.value.t + plotH.value + M.value.b)
const rowY = (i: number) => M.value.t + i * rowH.value
const rowOf = (source: string) => rowSources.value.indexOf(source)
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
  const max = maxOf(buckets.value.map((b) => b.count), 1)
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
  return eventsInRange(shownItems.value, [a - slack, b + slack]).map((it) => ({ it, x: xs.value(it.time), y: rowY(rowOf(it.source)) + rowH.value / 2 }))
})
const tableRows = computed(() =>
  rowSources.value.map((s) => {
    const list = rowItems(s)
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
/** 認得出同一個事件的東西 */
const sameEvent = {
  items: () => props.data,
  id: (d: Record<string, unknown>) => `${String(d?.[props.timeField] ?? '')} ${String(d?.[props.sourceField] ?? '')}`,
  mark: rowMark,
}
// 🔧 記的是第幾筆：資料更新後最前面少了幾筆，選到的會變成別的事件；跟著同一個，不在了就取消
useFollowItem({ ...sameEvent, state: selState, model: { name: 'selected', given: () => props.selected }, moved: (i) => emit('update:selected', i) })
const selIndex = computed(() => (selState.value !== null && items.value.some((it) => it.index === selState.value) ? selState.value : null))
const selectedItem = computed(() => items.value.find((it) => it.index === selIndex.value) ?? null)
function setSelected(index: number | null): void {
  selState.value = index
  emit('update:selected', index)
  const it = items.value.find((x) => x.index === index)
  liveText.value = it ? t.value.selected(itemTitle(it)) : t.value.cleared
}
// 選取事件前後還發生了什麼
const relatedMs = computed(() => (props.relatedMinutes > 0 ? props.relatedMinutes * 60000 : 0))
const related = computed(() => (relatedMs.value && selectedItem.value ? eventsAround(shownItems.value, selectedItem.value, relatedMs.value) : null))
const relatedSet = computed(() => new Set(related.value ? [...related.value.before, ...related.value.after].map((it) => it.index) : []))
/** ✅ 幾萬筆警報：一個類型一條路徑；選取時跟它前後相關的照舊，其他的變淡 */
const many = computed(() => dots.value.length > MANY_DOTS)
const layers = computed(() => {
  if (!many.value) return []
  const list = dots.value
  return dotLayers(
    list.map((d) => d.x),
    list.map((d) => d.y),
    (i) => ({ color: colorOf(list[i].it.type), dim: selIndex.value !== null && !relatedSet.value.has(list[i].it.index) }),
    { r: 4 },
  )
})
const selectedDot = computed(() => dots.value.filter((d) => d.it.index === selIndex.value))
const relatedText = computed(() => {
  const r = related.value
  const it = selectedItem.value
  if (!r || !it) return ''
  const prev = r.previousOther
  const prevText = prev ? `${t.value.separator}${t.value.relatedPrev(`${sourceName(prev.source)} ${prev.label || typeName(prev.type)}`, duration(it.time - prev.time))}` : ''
  return `${t.value.related(duration(relatedMs.value), r.before.length, r.after.length)}${prevText}`
})
const relatedView = computed(() => {
  const it = selectedItem.value
  if (!related.value || !it) return null
  const x = xs.value(it.time - relatedMs.value)
  return { x, w: xs.value(it.time + relatedMs.value) - x }
})
function zoomRelated(): void {
  const it = selectedItem.value
  if (it) setRange([it.time - relatedMs.value * 1.5, it.time + relatedMs.value * 1.5])
}
function clickItem(it: EventItem): void {
  emit('event-click', it)
  setSelected(selIndex.value === it.index ? null : it.index)
}

// === 游標 ===
/** 滑過的事件：記原始資料的第幾筆，資料更新後跟著同一個事件 */
const hoverIndex = ref<number | null>(null)
useFollowItem({ ...sameEvent, state: hoverIndex, moved: (i) => i === null && emit('event-hover', null) })
const hoverItem = computed(() => (hoverIndex.value === null ? null : (visible.value.find((it) => it.index === hoverIndex.value) ?? null)))
const liveText = ref('')
const hoverDot = computed(() => (hoverItem.value ? { x: xs.value(hoverItem.value.time), y: rowY(rowOf(hoverItem.value.source)) + rowH.value / 2 } : null))
const tooltipVisible = computed(() => hoverItem.value !== null)
const tooltipData = computed<EventDropTooltip | null>(() => {
  const it = hoverItem.value
  if (!it) return null
  const same = shownBySource.value.get(it.source)!
  const k = same.indexOf(it)
  return { item: it, gapBefore: k > 0 ? it.time - same[k - 1].time : null }
})
const vTip = useTooltipFit()
useKeepFocus()
const tooltipStyle = computed(() => {
  const d = hoverDot.value
  if (!d) return {}
  return tooltipPlacement(d.x, d.y, svgWidth.value, svgHeight.value)
})
function showItem(it: EventItem | null): void {
  if (hoverItem.value === it) return
  hoverIndex.value = it?.index ?? null
  if (it) liveText.value = itemTitle(it)
  emit('event-hover', it)
}
function clearHover(): void {
  if (hoverIndex.value === null) return
  hoverIndex.value = null
  emit('event-hover', null)
}
// 那個事件被隱藏，或移出看得到的時間範圍
watch(() => hoverIndex.value !== null && !hoverItem.value, (gone) => gone && clearHover(), { flush: 'post' })

function localPoint(event: MouseEvent): { x: number; y: number } {
  const svg = (event.currentTarget as SVGElement | null)?.ownerSVGElement
  const rect = svg?.getBoundingClientRect()
  return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) }
}
/** 游標所在列、8px 內最近的事件 */
function itemAt(x: number, y: number): EventItem | null {
  const row = Math.floor((y - M.value.t) / rowH.value)
  const s = rowSources.value[row]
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
const drag = ref<{ area: 'main' | 'overview'; x0: number; x1: number } | null>(null)
const dragView = computed(() => {
  const d = drag.value
  if (!d || Math.abs(d.x1 - d.x0) < 4) return null
  const x = Math.max(M.value.l, Math.min(d.x0, d.x1))
  const w = Math.min(M.value.l + plotW.value, Math.max(d.x0, d.x1)) - x
  return d.area === 'main' ? { x, w, y: M.value.t, h: plotH.value } : { x, w, y: OV_TOP, h: OV_H }
})
/** 放開：拖了一段就放大到那段；沒拖動就是點一下 */
function finishDrag(y: number): void {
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
    const it = itemAt(d.x0, y)
    if (it) clickItem(it)
    return
  }
  const tm = (scale.invert(d.x0) as Date).getTime()
  const b = buckets.value.find((bk) => tm >= bk.t0 && tm <= bk.t1)
  if (b && b.count > 0) setRange([b.t0, b.t1])
}
const dragOn = (area: 'main' | 'overview') =>
  usePointerDrag<{ left: number; y: number }>({
    start: (event) => {
      const p = localPoint(event)
      drag.value = { area, x0: p.x, x1: p.x }
      return { left: event.clientX - p.x, y: p.y }
    },
    move: (event, { left }) => {
      if (drag.value) drag.value = { ...drag.value, x1: event.clientX - left }
    },
    end: (_event, { y }) => finishDrag(y),
    press: (_event, { y }) => finishDrag(y),
    cancel: () => (drag.value = null),
  })
const mainDrag = dragOn('main')
const overviewDrag = dragOn('overview')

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
  if (isShortcut(event)) return
  if (!visible.value.length && !['-', '0', 'n', 'p', 'Escape'].includes(event.key)) return
  const k = event.key
  const cur = hoverItem.value
  if (k === 'ArrowRight' || k === 'ArrowLeft' || k === 'Home' || k === 'End') {
    event.preventDefault()
    const source = cur?.source ?? rowSources.value.find((s) => (rowCounts.value.get(s) ?? 0) > 0)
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
    const n = rowSources.value.length
    const start = cur ? rowOf(cur.source) : k === 'ArrowDown' ? -1 : n
    const ref0 = cur?.time ?? (domain.value[0] + domain.value[1]) / 2
    for (let step = 1; step <= n; step++) {
      const r = start + (k === 'ArrowDown' ? step : -step)
      if (r < 0 || r >= n) break
      const it = nearestEvent(rowItems(rowSources.value[r]), ref0)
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
  if ((k === 'n' || k === 'p') && bursts.value.length) {
    event.preventDefault()
    jumpBurst(k === 'n' ? 1 : -1)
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
    else return
    event.preventDefault()
  }
}

const ariaLabel = computed(() => {
  const name = props.title || t.value.title
  const peakPart = peak.value ? `${t.value.separator}${t.value.busiestBucket(rangeText(peak.value.t0, peak.value.t1), peak.value.count)}` : ''
  return `${t.value.summary(name, items.value.length, rowSources.value.length)}${peakPart}${t.value.keyHint}`
})

defineExpose({
  /** 依時間排序的全部事件 */
  items: () => items.value,
  /** 目前範圍內、顯示中類型的事件 */
  visible: () => visible.value,
  /** 密度條的分箱 */
  buckets: () => buckets.value,
  /** 連續密集的各段 */
  bursts: () => bursts.value,
  /** 放大到下一段（1）或上一段（−1）連續密集的事件 */
  jumpBurst,
  /** 選取事件前後 relatedMinutes 內的其他事件 */
  related: () => related.value,
  /** 目前範圍與其他時間每小時的筆數（需要 showRate） */
  rate: () => rate.value,
  /** 切換列的順序 */
  setSort,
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

@media (hover: hover) and (pointer: fine) {
  .edc-link:hover {
    text-decoration: underline;
  }
}

.edc-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
}
</style>
