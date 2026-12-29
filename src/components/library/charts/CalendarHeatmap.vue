<template>
  <div ref="rootRef" class="calendar-heatmap flex flex-col gap-2 sr-only-parent">
    <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
    <div class="flex max-w-full">
      <!-- 星期標籤在捲動區外面：範圍很長、捲到最近的日子時仍看得到 -->
      <svg v-if="props.showWeekdays" :width="WEEKDAY_W" :height="layout.height" class="flex-shrink-0" aria-hidden="true">
        <text
          v-for="r in weekdayRows"
          :key="r"
          :x="0"
          :y="layout.top + r * pitch + cellSize / 2 + 4"
          font-size="10"
          :style="{ fill: chartTheme.textMuted }"
        >{{ weekdayLabel(r) }}</text>
      </svg>
      <div ref="scroller" v-scroll-region.hint class="chart-scroller relative grid min-w-0 grid-cols-1 overflow-x-auto">
        <svg
          ref="svg"
          :width="layout.width"
          :height="layout.height"
          class="block max-w-none rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-[rgb(var(--t-stroke-focus))]"
          tabindex="0"
          role="application"
          :aria-label="ariaLabel"
          @keydown="onKey"
          @blur="onBlur"
          @mouseleave="onLeave"
        >
          <!-- 月份 -->
          <g v-if="props.showMonths">
            <text
              v-for="m in calendar.months"
              :key="m.col"
              :x="layout.left + m.col * pitch"
              :y="10"
              font-size="11"
              class="cursor-pointer"
              :style="{ fill: chartTheme.textMuted }"
              :data-month="dateKey(m.date).slice(0, 7)"
              @click="selectMonth(m.date)"
            >{{ monthLabel(m.date) }}</text>
          </g>
          <!-- 每天一格 -->
          <rect
            v-for="(c, i) in calendar.cells"
            :key="c.key"
            :x="layout.left + c.col * pitch"
            :y="layout.top + c.row * pitch"
            :width="cellSize"
            :height="cellSize"
            :rx="Math.min(3, cellSize / 4)"
            :style="cellStyle(c)"
            :class="clickable ? 'cursor-pointer' : ''"
            :opacity="dimmed(c, i) ? 0.25 : 1"
            :data-date="c.key"
            :data-in-range="inRange(i) || undefined"
            @mouseenter="onEnter(i)"
            @mousedown="onDown(i, $event)"
            @click="onCellClick(i, $event)"
          />
          <!-- 已選（或拖曳中）區間的外框 -->
          <path v-if="rangePath" :d="rangePath" fill="none" :style="{ stroke: chartPalette.primary }" stroke-width="2" stroke-linejoin="round" pointer-events="none" data-range-outline />
          <!-- 目前的格子（滑鼠或鍵盤） -->
          <rect
            v-if="cursorCell"
            :x="layout.left + cursorCell.col * pitch - 1.5"
            :y="layout.top + cursorCell.row * pitch - 1.5"
            :width="cellSize + 3"
            :height="cellSize + 3"
            :rx="Math.min(4, cellSize / 3)"
            fill="none"
            :style="{ stroke: chartTheme.accent }"
            stroke-width="2"
            pointer-events="none"
          />
        </svg>
        <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="!!tooltipData">
          <div
            v-if="tooltipData && props.enableTooltip"
            v-tip
            class="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs text-content-primary shadow-lg"
            :style="tooltipStyle"
            data-export-ignore
            data-tooltip
            role="tooltip"
          >
            <div class="font-medium">{{ fullDate(tooltipData.cell.date) }}</div>
            <div class="text-content-secondary">{{ valueText(tooltipData.cell.value) }}</div>
            <div v-if="tooltipData.change !== null" class="tabular-nums text-content-secondary" data-tooltip-trend>
              {{ t.vsPrev(trendText(tooltipData.change)) }}
            </div>
          </div>
        </slot>
      </div>
    </div>

    <!-- 已選區間的摘要 -->
    <div v-if="selSummary" class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-range-summary>
      <span class="font-medium text-content-primary" data-range-dates>{{ rangeLabel(selSummary) }}</span>
      <span>{{ t.summaryDays(selSummary.days, selSummary.dataDays) }}</span>
      <span v-if="selSummary.dataDays" data-range-total>{{ t.summaryTotal(fmtValue(selSummary.total)) }}</span>
      <span v-if="selSummary.mean !== null" data-range-mean>{{ t.summaryMean(fmtValue(selSummary.mean)) }}</span>
      <span v-if="selSummary.max && selSummary.dataDays > 1" data-range-max>{{ t.summaryMax(shortDate(selSummary.max.date), fmtValue(selSummary.max.value)) }}</span>
      <button type="button" class="ch-link touch-target" data-export-ignore data-clear-range @click="setSelected(null)">{{ t.clear }}</button>
    </div>
    <!-- 圖例：少 → 多，每一格滑過顯示範圍 -->
    <div v-if="props.showLegend" class="flex flex-wrap items-center gap-1 text-xs text-content-secondary pointer-coarse:gap-2.5" role="group" :aria-label="i18n.calendarHeatmap.legend">
      <span class="mr-0.5">{{ i18n.calendarHeatmap.less }}</span>
      <button
        v-for="(color, i) in palette"
        :key="i"
        type="button"
        class="ch-swatch inline-flex rounded-sm touch-target"
        :style="{ opacity: levelFilter !== null && levelFilter !== i ? 0.35 : 1 }"
        :aria-pressed="levelFilter === i"
        :title="t.filterLevel(rangeText(i))"
        :data-level-filter="i"
        @click="toggleLevel(i)"
      >
        <span
          class="inline-block rounded-sm"
          :style="{ width: `${props.cellSize}px`, height: `${props.cellSize}px`, background: color }"
          role="img"
          :aria-label="rangeText(i)"
        ></span>
      </button>
      <span class="ml-0.5">{{ i18n.calendarHeatmap.more }}</span>
      <span class="ml-3 inline-block rounded-sm border" :style="{ width: `${props.cellSize}px`, height: `${props.cellSize}px`, borderColor: chartTheme.border }" aria-hidden="true"></span>
      <span>{{ i18n.calendarHeatmap.noData }}</span>
      <span v-if="levelFilter !== null" class="ml-3 tabular-nums" data-level-count>{{ t.levelDays(levelCount) }}</span>
    </div>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, onMounted, onUnmounted, ref, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { useChartScroll } from './composables/useChartScroll'
import { useFrameHeight } from './composables/useFrameHeight'
import { useItemCursor } from './composables/useItemCursor'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useKeepFocus } from './composables/useKeepFocus'
import { useLocale } from '../shared/config'
import { vScrollRegion } from '../shared/scrollRegion'
import { isShortcut } from '../shared/typing'
import { tooltipPlacement } from './utils/tooltipPlacement'
import {
  buildCalendar,
  calendarRange,
  dateKey,
  evenThresholds,
  levelOf,
  levelRange,
  summarizeRange,
  trailingMean,
  valuesByDay,
  type CalendarCell,
  type CalendarDatum,
  type CalendarRangeSummary,
} from './utils/calendarHeatmap'
import { numberText } from './utils/numberText'
import { extentOf } from './utils/extent'
import { localeDate } from '../shared/intl'

/**
 * CalendarHeatmap —— 日曆熱圖（每天一格，顏色深淺代表數值）
 *
 * 用途：看「哪幾天特別多 / 特別少」與週期性 —— 每日異常件數、停機分鐘、良率、出勤。
 * 一欄一週、一列一個星期幾，所以「每週一都特別多」這種規律一眼就看得出來，折線圖反而看不出來。
 *
 * - 分級：預設把最小～最大值等分成 5 級（同一個色系由淺到深）；可給 thresholds 指定門檻、colors 指定顏色
 * - 沒有資料的日子只畫外框（和「值是 0」的最淺色不同，深色模式也分得出來）；今天加粗外框
 * - 範圍比容器寬時可水平捲動，一開始捲到最右邊（最近的日子）
 * - 同一天有多筆時加總
 * - 鍵盤：Tab 進入後 ↑↓ 前後一天、←→ 前後一週、Home / End 第一天 / 最後一天、Enter 等同點擊；目前的格子以 aria-live 念出
 * - 區間選取：拖曳、Shift + 點擊或 Shift + 方向鍵選一段日子，點月份選整個月；圖下方顯示天數、合計、日均與最高（v-model:selected）
 * - 圖例的色塊可點：只亮出該級距的日子；tooltip 附「比前 7 天平均」的變化
 */

/** tooltip slot 的資料 */
export interface CalendarHeatmapTooltip {
  cell: CalendarCell
  /** 前 7 天（不含當天）有資料日子的平均 */
  prevMean: number | null
  /** 與前 7 天平均的變化比例（0.12 = +12%）；無法比較時為 null */
  change: number | null
}

interface CalendarHeatmapProps {
  data: CalendarDatum[]
  /** 起始日；不給時取資料最早的一天 */
  start?: string | Date | null
  /** 結束日；不給時取資料最晚的一天（都沒有時為今天往前 12 週） */
  end?: string | Date | null
  /** 一週從星期幾開始：1 週一、0 週日 */
  weekStart?: 0 | 1
  /** 格子大小（px） */
  cellSize?: number
  /** 格子間距（px） */
  cellGap?: number
  /** 分幾級（沒給 thresholds / colors 時） */
  levels?: number
  /** 分級門檻（遞增）：值 < 第一個為最淺，>= 最後一個為最深；共 thresholds.length + 1 級 */
  thresholds?: number[] | null
  /** 各級顏色（由少到多）；不給時用主色由淺到深 */
  colors?: string[] | null
  /** 自動分級的範圍；不給時取資料的最小～最大值 */
  domain?: [number, number] | null
  title?: string
  /** 單位（tooltip 與念出的數值後面） */
  unit?: string
  valueFormat?: ((value: number) => string) | null
  showLegend?: boolean
  showMonths?: boolean
  showWeekdays?: boolean
  /** 今天加外框 */
  markToday?: boolean
  /** 已選的日期區間 ['YYYY-MM-DD', 'YYYY-MM-DD']（v-model:selected） */
  selected?: [string, string] | null
  enableTooltip?: boolean
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const props = withDefaults(defineProps<CalendarHeatmapProps>(), {
  start: null,
  end: null,
  weekStart: 1,
  cellSize: 14,
  cellGap: 3,
  levels: 5,
  thresholds: null,
  colors: null,
  domain: null,
  title: '',
  unit: '',
  valueFormat: null,
  showLegend: true,
  showMonths: true,
  showWeekdays: true,
  markToday: true,
  selected: null,
  enableTooltip: true,
})

const emit = defineEmits<{
  /** 點擊（或按 Enter）某一天；date 為 'YYYY-MM-DD' */
  (e: 'cell-click', cell: { date: string; value: number | null }): void
  /** 滑過（或鍵盤移到）某一天；離開時為 null */
  (e: 'cell-hover', cell: { date: string; value: number | null } | null): void
  /** 選取的區間改變（清除時為 null） */
  (e: 'update:selected', range: [string, string] | null): void
  /** 選取區間後的摘要（清除時為 null） */
  (e: 'range-select', summary: CalendarRangeSummary | null): void
}>()
useKeepFocus()

const t = computed(() => i18n.value.calendarHeatmap)

/** 有綁 @cell-click 時格子顯示手形游標 */
const instance = getCurrentInstance()
const clickable = computed(() => !!instance?.vnode.props?.onCellClick)

const WEEKDAY_W = 24
/** 今天：每次換資料時再看一次，看板開著過了午夜才不會停在昨天 */
const todayKey = ref(dateKey(new Date()))
watch(
  () => props.data,
  () => (todayKey.value = dateKey(new Date())),
)
const values = computed(() => valuesByDay(props.data))
const range = computed(() => calendarRange(props.data, props.start, props.end))
const calendar = computed(() => buildCalendar(range.value.start, range.value.end, props.weekStart, values.value))

// ---- 格子大小：在 ChptChartFrame 裡配合外框，其他地方就是 cellSize ----
const rootRef = ref<HTMLElement | null>(null)
useTouchHover(rootRef, { clear: onLeave, marks: '[data-date]' })
const width = ref(0)
let resize: ResizeObserver | null = null
onMounted(() => {
  if (!rootRef.value || typeof ResizeObserver === 'undefined') return
  resize = new ResizeObserver(() => (width.value = rootRef.value?.clientWidth ?? 0))
  resize.observe(rootRef.value)
})
onUnmounted(() => resize?.disconnect())
const monthsH = computed(() => (props.showMonths ? 16 : 0))
const gridHeight = (size: number) => monthsH.value + 7 * (size + props.cellGap) - props.cellGap
/** 左右放得下的格子大小 */
const widest = computed(() => Math.floor((width.value - (props.showWeekdays ? WEEKDAY_W : 0) + props.cellGap) / Math.max(1, calendar.value.weeks)) - props.cellGap)
const plotHeight = useFrameHeight(props, {
  prop: 'cellSize',
  natural: () => gridHeight(props.cellSize),
  min: () => gridHeight(Math.min(props.cellSize, 10)),
  max: () => gridHeight(Math.min(props.cellSize * 3, widest.value)),
  drawn: (): number => gridHeight(cellSize.value),
})
const cellSize = computed((): number => Math.floor((plotHeight.value - monthsH.value + props.cellGap) / 7) - props.cellGap)
const pitch = computed(() => cellSize.value + props.cellGap)

const layout = computed(() => {
  const left = 0
  const top = monthsH.value
  return {
    left,
    top,
    width: left + Math.max(1, calendar.value.weeks) * pitch.value - props.cellGap,
    height: top + 7 * pitch.value - props.cellGap,
  }
})

// ---- 分級與顏色 ----
const thresholds = computed(() => {
  if (props.thresholds?.length) return [...props.thresholds].sort((a, b) => a - b)
  const levels = props.colors?.length || props.levels
  const vs = [...values.value.values()]
  const [min, max] = props.domain ?? (vs.length ? extentOf(vs) : [0, 1])
  return evenThresholds(min, max, Math.max(2, levels))
})
const palette = computed(() => {
  const n = thresholds.value.length + 1
  return Array.from({ length: n }, (_, i) => props.colors?.[i] ?? `rgb(var(--t-chart-1) / ${(0.25 + (0.75 * i) / Math.max(1, n - 1)).toFixed(2)})`)
})
function cellStyle(c: CalendarCell): Record<string, string | number> {
  const today = props.markToday && c.key === todayKey.value
  if (c.value === null) return { fill: 'transparent', stroke: today ? chartTheme.text : chartTheme.border, strokeWidth: today ? 1.5 : 1 }
  return { fill: palette.value[levelOf(c.value, thresholds.value)], stroke: today ? chartTheme.text : 'none', strokeWidth: 1.5 }
}

// ---- 文字 ----
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v))
const valueText = (v: number | null) => (v === null ? i18n.value.calendarHeatmap.noData : `${fmt(v)}${props.unit ? ` ${props.unit}` : ''}`)
const fullDate = (d: Date) => i18n.value.calendar.fullDate(d.getFullYear(), d.getMonth() + 1, d.getDate(), i18n.value.calendar.weekdaysLong[d.getDay()])
const monthLabel = (d: Date) => localeDate(d, i18n.value.code, { month: 'short' })
/** 星期標籤欄的寬度 */
const weekdayLabel = (row: number) => i18n.value.calendar.weekdaysShort[(row + props.weekStart) % 7]
/** 標一、三、五（隔一列標一個，避免擠） */
const weekdayRows = computed(() => (props.weekStart === 1 ? [0, 2, 4] : [1, 3, 5]))
function rangeText(i: number): string {
  const { from, to } = levelRange(i, thresholds.value)
  return i18n.value.calendarHeatmap.range(from === null ? null : fmt(from), to === null ? null : fmt(to))
}
const ariaLabel = computed(() => {
  const days = calendar.value.cells.filter((c) => c.value !== null).length
  return t.value.ariaLabel(props.title, fullDate(range.value.start), fullDate(range.value.end), days) + t.value.rangeKeyHint
})

// ---- 游標（滑鼠、鍵盤）與 tooltip ----
const svg = ref<SVGSVGElement | null>(null)
/** 停在第幾天；資料更新後（最近一年往前推）還是同一天 */
const cursor = useItemCursor(() => calendar.value.cells.map((c) => c.key))
const cursorCell = computed(() => (cursor.value === null ? null : calendar.value.cells[cursor.value] ?? null))
const announcement = computed(() => (cursorCell.value ? i18n.value.calendarHeatmap.cell(fullDate(cursorCell.value.date), valueText(cursorCell.value.value)) : lastAction.value))
const vTip = useTooltipFit()
const tooltipStyle = computed(() => {
  const c = cursorCell.value!
  const x = layout.value.left + c.col * pitch.value + cellSize.value
  const y = layout.value.top + c.row * pitch.value + cellSize.value
  return tooltipPlacement(x - 6, y - 6, layout.value.width, Math.max(layout.value.height, 120))
})

function clickCell(i: number): void {
  const c = calendar.value.cells[i]
  if (c) emit('cell-click', { date: c.key, value: c.value })
}

// ---- tooltip：與前 7 天平均比較 ----
const tooltipData = computed<CalendarHeatmapTooltip | null>(() => {
  const i = cursor.value
  const cell = i === null ? null : calendar.value.cells[i]
  if (i === null || !cell) return null
  const prevMean = trailingMean(calendar.value.cells, i, 7)
  const change = cell.value !== null && prevMean !== null && prevMean !== 0 ? (cell.value - prevMean) / Math.abs(prevMean) : null
  return { cell, prevMean, change }
})
const trendText = (r: number) => `${r >= 0 ? '+' : '\u2212'}${d3.format('.0%')(Math.abs(r))}`
watch(
  () => cursorCell.value?.key,
  () => {
    const c = cursorCell.value
    emit('cell-hover', c && { date: c.key, value: c.value })
  },
)

// ---- 區間選取：拖曳、Shift + 點擊 / 方向鍵、點月份 ----
const sel = ref<[string, string] | null>(props.selected)
watch(
  () => props.selected,
  (v) => (sel.value = v),
)
/** 拖曳中的區間：從哪一天拖到哪一天 */
const drag = ref<[string, string] | null>(null)
let dragMoved = false
/** Shift 延伸的起點 */
let anchor: string | null = null
/** 目前顯示的區間（索引、含） */
const rangeIdx = computed<[number, number] | null>(() => {
  const days = drag.value && drag.value[0] !== drag.value[1] ? drag.value : sel.value
  const cells = calendar.value.cells
  if (!days || !cells.length) return null
  const [a, b] = days[0] <= days[1] ? days : [days[1], days[0]]
  if (b < cells[0].key || a > cells[cells.length - 1].key) return null
  const lo = cells.findIndex((c) => c.key >= a)
  let hi = cells.length - 1
  while (hi > 0 && cells[hi].key > b) hi--
  return lo <= hi ? [lo, hi] : null
})
const inRange = (i: number) => !!rangeIdx.value && i >= rangeIdx.value[0] && i <= rangeIdx.value[1]
const selSummary = computed(() => {
  const r = rangeIdx.value
  if (!r || drag.value) return null
  const cells = calendar.value.cells
  return summarizeRange(cells, cells[r[0]].key, cells[r[1]].key)
})
function setSelected(range: [string, string] | null): void {
  if (range && range[0] > range[1]) range = [range[1], range[0]]
  sel.value = range
  emit('update:selected', range)
  const summary = range ? summarizeRange(calendar.value.cells, range[0], range[1]) : null
  emit('range-select', summary)
  lastAction.value = summary ? t.value.selectedRange(rangeLabel(summary), t.value.summaryDays(summary.days, summary.dataDays)) : t.value.cleared
}
function onDown(i: number, e: MouseEvent): void {
  if (e.button !== 0 || e.shiftKey) return
  const { key } = calendar.value.cells[i]
  drag.value = [key, key]
  dragMoved = false
  window.addEventListener('mouseup', onUp)
}
function onEnter(i: number): void {
  cursor.value = i
  const { key } = calendar.value.cells[i]
  if (drag.value && drag.value[1] !== key) {
    drag.value = [drag.value[0], key]
    dragMoved = true
  }
}
function onUp(): void {
  window.removeEventListener('mouseup', onUp)
  const d = drag.value
  drag.value = null
  if (d && dragMoved && d[0] !== d[1]) {
    anchor = d[0]
    setSelected(d)
  }
}
function onCellClick(i: number, e: MouseEvent): void {
  if (dragMoved) {
    dragMoved = false
    return
  }
  const { cells } = calendar.value
  if (e.shiftKey) {
    setSelected([anchor ?? cells[rangeIdx.value?.[0] ?? i].key, cells[i].key])
    return
  }
  anchor = cells[i].key
  clickCell(i)
}
function selectMonth(d: Date): void {
  const prefix = dateKey(d).slice(0, 7)
  const keys = calendar.value.cells.filter((c) => c.key.startsWith(prefix)).map((c) => c.key)
  if (keys.length) setSelected([keys[0], keys[keys.length - 1]])
}
function onLeave(): void {
  cursor.value = null
}
function onBlur(): void {
  cursor.value = null
}
onUnmounted(() => window.removeEventListener('mouseup', onUp))

/** 區間外框：逐格外緣（只畫和區間外相鄰的邊） */
const rangePath = computed(() => {
  const r = rangeIdx.value
  if (!r) return ''
  const cells = calendar.value.cells
  const set = new Set<string>()
  for (let i = r[0]; i <= r[1]; i++) set.add(`${cells[i].col},${cells[i].row}`)
  const p = pitch.value
  const half = props.cellGap / 2
  const out: string[] = []
  for (let i = r[0]; i <= r[1]; i++) {
    const { col, row } = cells[i]
    const x0 = layout.value.left + col * p - half
    const y0 = layout.value.top + row * p - half
    const x1 = x0 + p
    const y1 = y0 + p
    if (!set.has(`${col},${row - 1}`)) out.push(`M${x0},${y0}H${x1}`)
    if (!set.has(`${col},${row + 1}`)) out.push(`M${x0},${y1}H${x1}`)
    if (!set.has(`${col - 1},${row}`)) out.push(`M${x0},${y0}V${y1}`)
    if (!set.has(`${col + 1},${row}`)) out.push(`M${x1},${y0}V${y1}`)
  }
  return out.join('')
})

// ---- 圖例篩選：只亮出某一級距的日子 ----
const levelFilter = ref<number | null>(null)
function toggleLevel(i: number): void {
  levelFilter.value = levelFilter.value === i ? null : i
  lastAction.value = levelFilter.value === null ? t.value.filterCleared : t.value.levelDays(levelCount.value)
}
const levelCount = computed(() => (levelFilter.value === null ? 0 : calendar.value.cells.filter((c) => c.value !== null && levelOf(c.value, thresholds.value) === levelFilter.value).length))
watch(palette, (p) => {
  if (levelFilter.value !== null && levelFilter.value >= p.length) levelFilter.value = null
})
function dimmed(c: CalendarCell, i: number): boolean {
  if (levelFilter.value !== null && (c.value === null || levelOf(c.value, thresholds.value) !== levelFilter.value)) return true
  return !!rangeIdx.value && !drag.value && !inRange(i)
}

// ---- 摘要文字 ----
const lastAction = ref('')
const fmtValue = (v: number) => `${fmt(v)}${props.unit ? ` ${props.unit}` : ''}`
const shortDate = (key: string) => {
  const [, m, d] = key.split('-').map(Number)
  return i18n.value.calendarHeatmap.shortDate(m, d)
}
const rangeLabel = (s: CalendarRangeSummary) => (s.start === s.end ? shortDate(s.start) : t.value.dateRange(shortDate(s.start), shortDate(s.end)))

function onKey(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const cells = calendar.value.cells
  if (!cells.length) return
  const cur = cursor.value
  if (event.key === 'Escape') {
    if (cur !== null) cursor.value = null
    else if (sel.value) setSelected(null)
    else if (levelFilter.value !== null) toggleLevel(levelFilter.value)
    else return
    event.preventDefault()
    return
  }
  const move = (days: number) => {
    const base = cur === null ? 0 : cur
    return Math.min(cells.length - 1, Math.max(0, base + days))
  }
  let next: number | null = null
  switch (event.key) {
    case 'ArrowDown':
      next = cur === null ? 0 : move(1)
      break
    case 'ArrowUp':
      next = cur === null ? 0 : move(-1)
      break
    case 'ArrowRight':
      next = cur === null ? 0 : move(7)
      break
    case 'ArrowLeft':
      next = cur === null ? 0 : move(-7)
      break
    case 'Home':
      next = 0
      break
    case 'End':
      next = cells.length - 1
      break
    case 'Enter':
    case ' ':
      if (cur !== null) {
        event.preventDefault()
        clickCell(cur)
      }
      return
    default:
      return
  }
  event.preventDefault()
  if (next === null) return
  cursor.value = next
  const x = layout.value.left + cells[next].col * pitch.value
  reveal(x, x + cellSize.value)
  if (event.shiftKey) {
    anchor ??= cells[cur ?? next].key
    setSelected([anchor, cells[next].key])
  } else anchor = cells[next].key
}

// ---- 左右捲動：一開始看最近的日子；鍵盤移動時游標留在看得到的地方 ----
const scroller = ref<HTMLDivElement | null>(null)
const { reveal } = useChartScroll(scroller, {
  width: () => layout.value.width,
  latest: true,
  // 每一行是一週：用那一週的第一天認
  columns: {
    items: () => calendar.value.cells.filter((c, i, all) => c.col !== all[i - 1]?.col),
    id: (c) => c.key,
    mark: () => null,
    x: (i) => layout.value.left + i * pitch.value,
  },
})

defineExpose({
  /** 選取區間（'YYYY-MM-DD'；null 清除） */
  selectRange(start: string | null, end?: string): void {
    setSelected(start === null ? null : [start, end ?? start])
  },
  /** 目前選取區間的摘要；沒有選取時為 null */
  rangeSummary: () => selSummary.value,
  /** 把游標移到某一天（'YYYY-MM-DD'）；不在範圍內時不動，回傳是否成功 */
  focusDate(date: string): boolean {
    const i = calendar.value.cells.findIndex((c) => c.key === date)
    if (i < 0) return false
    cursor.value = i
    svg.value?.focus()
    return true
  },
})

</script>

<style scoped>
.ch-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}
@media (hover: hover) and (pointer: fine) {
  .ch-link:hover {
    text-decoration: underline;
  }
}
.ch-link:focus-visible,
.ch-swatch:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
