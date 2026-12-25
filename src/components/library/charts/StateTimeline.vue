<template>
  <div ref="containerRef" class="state-timeline" :style="containerStyle">
    <div v-if="title || showLegend" class="stl-head">
      <p v-if="title" class="stl-title text-sm font-semibold text-content-primary">{{ title }}</p>
      <!-- 圖例：顏色一定配文字 -->
      <ul v-if="showLegend" class="stl-legend" :aria-label="i18n.chart.statusLegend">
        <li v-for="s in legendItems" :key="s.value">
          <button
            v-if="highlightable"
            type="button"
            class="stl-filter touch-target"
            :class="{ 'is-active': highlightLocal === s.value, 'is-muted': highlightLocal !== null && highlightLocal !== s.value }"
            :aria-pressed="highlightLocal === s.value"
            :data-state-filter="s.value"
            @click="toggleHighlight(s.value)"
          >
            <span class="stl-swatch" :style="{ background: s.color }" aria-hidden="true"></span>{{ s.label }}
          </button>
          <template v-else><span class="stl-swatch" :style="{ background: s.color }" aria-hidden="true"></span>{{ s.label }}</template>
        </li>
      </ul>
    </div>

    <!-- 疊在時間軸的右端（那裡的時刻會讓開）：放大後圖才不會往下掉；沒有標題與圖例時也按得到 -->
    <div v-if="isZoomed" class="relative z-20" data-export-ignore>
      <button
        data-export-ignore data-reset-zoom
        type="button"
        class="absolute top-0.5 rounded-md border border-stroke-light bg-surface-primary/80 px-2.5 py-1 text-xs text-content-secondary shadow-sm backdrop-blur hover:bg-surface-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target-sm"
        :style="{ right: `${effectiveWidth - plotLeft - plotWidth}px` }"
        @click="resetZoom"
      >
        {{ i18n.chart.resetZoom }}
      </button>
    </div>

    <svg
      ref="svgRef"
      class="stl-svg touch-pan-y touch-pinch-zoom"
      :class="{ 'is-zoomable': enableZoom }"
      :width="effectiveWidth"
      :height="svgHeight"
      role="img"
      tabindex="0"
      :aria-label="ariaSummary"
      @mousemove="onMouseMove"
      @mouseleave="clearHover"
      @pointermove="onTouchMove"
      @pointerdown="onPointerdown"
      @click="onClick"
      @keydown="onKeydown"
      @blur="clearHover"
      @wheel="onWheel"
    >
      <!-- 時間軸：上層日期、下層時刻 -->
      <g class="stl-axis" :transform="`translate(${plotLeft}, 0)`" aria-hidden="true">
        <g v-for="u in upperTicks" :key="`u${u.start}`">
          <line class="stl-upper-line" :x1="u.x" :x2="u.x" :y1="0" :y2="AXIS_H + rowsHeight" />
          <text v-if="u.showLabel" class="stl-upper" :x="u.labelX" :y="13">{{ u.label }}</text>
        </g>
        <g v-for="t in lowerTicks" :key="`l${t.value}`">
          <line class="stl-grid" :x1="t.x" :x2="t.x" :y1="AXIS_H - 6" :y2="AXIS_H + rowsHeight" />
          <text v-if="t.showLabel" class="stl-tick" :x="t.x + 3" :y="AXIS_H - 8">{{ t.label }}</text>
        </g>
      </g>

      <!-- 統計欄標題 -->
      <g v-if="showSummary" class="stl-summary-head" aria-hidden="true">
        <text :x="summaryLeft + 8" :y="AXIS_H - 8">{{ i18n.stateTimeline.utilization }}</text>
        <text v-if="summaryMode === 'full'" :x="effectiveWidth - margin.right" :y="AXIS_H - 8" text-anchor="end">{{ i18n.stateTimeline.downtime }}</text>
      </g>

      <g
        v-for="row in rowViews"
        :key="row.key"
        v-memo="[row, hover?.row === row.index, selectedRowLocal === row.key, highlightLocal, rowsKey]"
        class="stl-row"
        :class="{ 'is-hovered': hover?.row === row.index, 'is-selected': selectedRowLocal === row.key }"
        :data-row="row.key"
        :data-selected="selectedRowLocal === row.key ? '' : undefined"
      >
        <rect class="stl-row-bg" :x="0" :y="row.y" :width="effectiveWidth" :height="rowH" />
        <text class="stl-label" :x="labelRight" :y="row.cy" text-anchor="end" dominant-baseline="central">
          <title>{{ row.label }}</title>{{ row.labelText }}
        </text>
        <!-- 依像素合併後的狀態段 -->
        <g :transform="`translate(${plotLeft}, ${row.barY})`">
          <rect
            v-for="(r, i) in row.runs"
            :key="i"
            class="stl-run"
            :class="{ 'is-dimmed': highlightLocal !== null && r.state !== highlightLocal }"
            :x="r.x0"
            :y="0"
            :width="r.x1 - r.x0"
            :height="barHeight"
            :style="{ fill: colorOf(r.state) }"
          />
        </g>
        <!-- 統計：數字 + 圖示 + 文字，不只靠顏色 -->
        <g v-if="showSummary && row.summary" class="stl-summary">
          <g v-if="row.status" class="stl-status" :class="`is-${row.status.level}`">
            <circle :cx="summaryLeft + 15" :cy="row.cy" r="7" />
            <text class="stl-status-icon" :x="summaryLeft + 15" :y="row.cy" text-anchor="middle" dominant-baseline="central">{{ row.status.icon }}</text>
          </g>
          <text class="stl-util" :x="summaryLeft + 28" :y="row.cy" dominant-baseline="central">
            {{ row.utilText }}<tspan v-if="row.status && summaryMode !== 'value'" class="stl-status-label" dx="4">{{ row.status.label }}</tspan>
          </text>
          <text v-if="summaryMode === 'full'" class="stl-down" :x="effectiveWidth - margin.right" :y="row.cy" text-anchor="end" dominant-baseline="central">{{ row.downText }}</text>
        </g>
      </g>

      <!-- 滑鼠或鍵盤指到的那一段：外框 -->
      <rect
        v-if="hoverBox"
        class="stl-hover-box"
        :x="hoverBox.x"
        :y="hoverBox.y"
        :width="hoverBox.w"
        :height="barHeight"
        aria-hidden="true"
      />
      <line
        v-if="nowX !== null"
        class="stl-now"
        :x1="nowX" :x2="nowX" :y1="AXIS_H - 4" :y2="AXIS_H + rowsHeight"
        aria-hidden="true"
      />
    </svg>

    <p v-if="!rowViews.length" class="stl-empty text-sm text-content-tertiary">{{ emptyText ?? i18n.chart.noData }}</p>

    <!-- 只看某個狀態：各機台累計時間 -->
    <div v-if="highlightLocal !== null && rowViews.length" class="stl-panel" data-state-panel>
      <div class="flex flex-wrap items-center gap-2">
        <span class="font-semibold text-content-primary" data-state-panel-title>{{ i18n.stateTimeline.statePanelTitle(labelOf(highlightLocal)) }}</span>
        <button type="button" class="stl-link ml-auto touch-target" data-export-ignore data-clear-highlight @click="setHighlight(null)">{{ i18n.stateTimeline.showAll }}</button>
      </div>
      <p v-if="!ranking.length" class="text-content-tertiary">{{ i18n.stateTimeline.noneOfState(labelOf(highlightLocal)) }}</p>
      <ul v-else class="mt-1 flex flex-wrap gap-x-3 gap-y-1 pointer-coarse:gap-y-2">
        <li v-for="r in ranking" :key="r.row">
          <button type="button" class="stl-link tabular-nums touch-target" :data-state-row="r.row" :aria-pressed="selectedRowLocal === r.row" @click="setSelectedRow(r.row)">
            {{ rowLabelOf(r.row) }} {{ i18n.stateTimeline.shareOf(compactDuration(r.duration), fmtPercent(r.share)) }}
          </button>
        </li>
      </ul>
    </div>

    <!-- 選取的機台：狀態分布 -->
    <div v-if="selectedSummary" class="stl-panel" data-row-detail>
      <div class="flex flex-wrap items-center gap-2">
        <span class="font-semibold text-content-primary" data-row-detail-title>{{ i18n.stateTimeline.rowDetailTitle(rowLabelOf(selectedSummary.row)) }}</span>
        <span class="tabular-nums text-content-secondary" data-row-util>
          {{ i18n.stateTimeline.utilization }} {{ selectedSummary.utilization === null ? '—' : fmtPercent(selectedSummary.utilization) }}
        </span>
        <button type="button" class="stl-link ml-auto touch-target" data-export-ignore data-close-row @click="setSelectedRow(null)">{{ i18n.stateTimeline.close }}</button>
      </div>
      <ul class="mt-1 flex flex-wrap gap-x-3 gap-y-1">
        <li v-for="b in breakdown" :key="b.state" class="inline-flex items-center gap-1 tabular-nums" :data-row-state="b.state">
          <span class="stl-swatch" :style="{ background: colorOf(b.state) }" aria-hidden="true"></span>
          <span class="text-content-secondary">{{ labelOf(b.state) }}</span>
          <span class="text-content-primary">{{ i18n.stateTimeline.shareOf(compactDuration(b.duration), fmtPercent(b.share)) }}</span>
        </li>
      </ul>
      <p v-if="selectedSummary.downCount" class="mt-1 tabular-nums text-content-secondary" data-row-reliability>
        <span>{{ i18n.stateTimeline.downtime }} {{ i18n.stateTimeline.downCount(compactDuration(selectedSummary.downTime), selectedSummary.downCount) }}</span>
        <span class="ml-3">{{ reliabilityText }}</span>
      </p>
    </div>
    <p v-if="(highlightable || rowSelectable) && rowViews.length" class="stl-hint text-content-tertiary" data-export-ignore>{{ i18n.stateTimeline.selectHint }}</p>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>

    <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
      <div
        v-if="tooltipVisible && tooltipData && enableTooltip"
        v-tip
        class="pointer-events-none absolute z-30 min-w-36 rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
        role="tooltip"
        :style="tooltipStyle"
        data-tooltip
        data-export-ignore
      >
        <div class="flex items-center gap-1.5">
          <span class="h-2.5 w-2.5 rounded-sm" :style="{ background: tooltipData.color }" aria-hidden="true"></span>
          <span class="text-sm font-semibold text-content-primary">{{ tooltipData.stateLabel }}</span>
          <span class="text-content-secondary">{{ tooltipData.durationText }}</span>
        </div>
        <div class="text-content-secondary">{{ tooltipData.rowLabel }}</div>
        <div class="text-content-tertiary">{{ tooltipData.rangeText }}</div>
        <div v-for="line in tooltipLines" :key="line" class="text-content-tertiary">{{ line }}</div>
      </div>
    </slot>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef, toRaw, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette } from './chartTheme'
import { rowStateBreakdown, stateRanking } from './utils/stateTimeline'
import { useAutoResize } from './composables/useAutoResize'
import { useLiveTooltip } from './composables/useLiveTooltip'
import { usePointerDrag } from './composables/usePointerDrag'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameRows } from './composables/useFrameHeight'
import { useKeepFocus } from './composables/useKeepFocus'
import { usePresent } from './composables/usePresent'
import { estimateTextWidth } from './utils/chartText'
import { formatDuration, parseTime, timeTiers, upperSegments } from './utils/gantt'
import { nameClipper } from '../shared/textClip'
import {
  dominantSegment,
  normalizeStates,
  rasterizeRow,
  segmentAt,
  summarizeRow,
  type StateDef,
  type StateSegment,
  type StateSummary,
} from './utils/stateTimeline'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { zoomFactor, zoomSpan } from './utils/keyZoom'
import { wheelModifierPressed } from './utils/largeData'
import { maxOf } from './utils/extent'

/**
 * StateTimeline —— 機台狀態時間軸
 *
 * - 每台機台一列，用顏色畫出實際發生過的狀態（運轉、待機、故障、保養…）
 * - 紀錄可以只有開始時間：下一筆開始就是這一筆結束；最後一筆畫到「現在」
 * - 資料量大也不卡：每列依像素合併，一列最多畫「寬度」個矩形；
 *   一個像素裡有故障就畫故障（priority），短暫停機不會被運轉蓋掉
 * - 右側統計稼動率與停機（次數、時間），可依稼動率或停機時間排序，看哪台停最久
 * - Ctrl + 滾輪縮放、拖曳平移；統計跟著目前看到的範圍（summaryScope="view"）
 */

/** 段落事件的 payload */
export interface StateTimelineEvent {
  datum: Record<string, unknown>
  row: string
  rowLabel: string
  state: string
  stateLabel: string
  start: Date
  end: Date
  /** 毫秒 */
  duration: number
  /** 結束時間是推算的（下一筆的開始，或還在進行中） */
  openEnded: boolean
}

/** 提示框的資料 */
export interface StateTimelineTooltip extends StateTimelineEvent {
  color: string
  durationText: string
  rangeText: string
  position: { containerX: number; containerY: number }
}

/** 列的設定：字串就是機台代號；物件可另給顯示文字 */
export type StateTimelineRowInput = string | number | { value: string | number; label?: string }

type Row = Record<string, unknown>
type TimeInput = Date | number | string

interface StateTimelineProps {
  // === 基礎配置 ===
  width?: number
  /** 只在 autoResize 時用來量容器；圖高依機台數決定（每列的高度 × 列數） */
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  margin?: { top: number; right: number; bottom: number; left: number }

  // === 數據配置 ===
  data: Row[]
  rowField?: string
  stateField?: string
  startField?: string
  /** 結束時間欄位；沒有（null）或某筆空白時，用同一台下一筆的開始時間 */
  endField?: string | null
  /** 列的順序與顯示文字；沒列到的機台依出現順序接在後面 */
  rows?: StateTimelineRowInput[]
  /** 狀態的顏色與文字 */
  states?: StateDef[]
  /** 不在 states 裡的狀態用的顏色 */
  unknownStateColor?: string

  // === 時間配置 ===
  /** 顯示的時間範圍；未指定時用資料的範圍 */
  timeDomain?: [TimeInput, TimeInput] | null
  /** 每台最後一筆沒有結束時間時畫到哪裡；未指定時用 timeDomain 的結束，再沒有就用現在 */
  openEndTime?: TimeInput | null
  /** 畫一條「現在」的線 */
  showNow?: boolean
  /** 現在的時間（測試或重播用）；未指定時用 Date.now() */
  now?: TimeInput | null
  /** 下層刻度的格式；未指定時依縮放程度自動決定 */
  timeFormat?: ((d: Date) => string) | null

  // === 統計配置 ===
  showSummary?: boolean
  /** 統計的範圍：目前看到的範圍（view）或全部資料（all） */
  summaryScope?: 'view' | 'all'
  /** 算「運轉」的狀態 */
  runStates?: string[]
  /** 算「停機」的狀態 */
  downStates?: string[]
  /** 不列入稼動率分母的狀態（例如計畫保養） */
  excludeStates?: string[]
  /** 稼動率門檻 [尚可, 達標]：低於第一個為「偏低」 */
  utilizationThresholds?: [number, number]
  /** 列的排序：原順序、稼動率由低到高、停機時間由多到少 */
  sortRows?: 'none' | 'utilization' | 'downTime'

  // === 版面配置 ===
  rowHeight?: number
  /** 左側機台名稱欄寬；未指定時依最長的名稱（最多圖寬的 25%） */
  labelWidth?: number | null
  summaryWidth?: number

  // === 視覺配置 ===
  title?: string
  showLegend?: boolean
  emptyText?: string

  // === 互動配置 ===
  enableTooltip?: boolean
  enableZoom?: boolean
  /** 滾輪縮放要按住的鍵（none 時直接滾就縮放，頁面會捲不動） */
  wheelZoomModifier?: 'none' | 'ctrl' | 'alt'
  /** 最多放大到畫面只剩這麼長的時間（毫秒） */
  minVisibleSpan?: number

  // === 企業級擴展點 ===
  // === 互動：只看某個狀態、選取機台 ===
  /** v-model:highlightState：只看這個狀態（其他狀態淡化，並列出各機台累計時間） */
  highlightState?: string | null
  /** v-model:selectedRow：選取的機台（列出狀態分布、稼動率、MTTR／MTBF） */
  selectedRow?: string | null
  /** 圖例可點選只看某個狀態 */
  highlightable?: boolean
  /** 點段落或 Enter 選取機台 */
  rowSelectable?: boolean
  customRenderers?: {
    /** 自訂提示框內容（每行一個字串，加在時間範圍之下） */
    tooltip?: (event: StateTimelineEvent) => string[]
  }
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const props = withDefaults(defineProps<StateTimelineProps>(), {
  width: 800,
  height: 320,
  autoResize: false,
  debounceDelay: 150,
  margin: () => ({ top: 4, right: 12, bottom: 8, left: 8 }),
  rowField: 'machine',
  stateField: 'state',
  startField: 'start',
  endField: 'end',
  rows: () => [],
  // 不給時用預設四種狀態（stateDefs）；名稱取語系 stateTimeline.states
  states: undefined,
  unknownStateColor: chartPalette.other,
  timeDomain: null,
  openEndTime: null,
  showNow: false,
  now: null,
  timeFormat: null,
  showSummary: true,
  summaryScope: 'view',
  runStates: () => ['run'],
  downStates: () => ['down'],
  excludeStates: () => ['maintenance'],
  utilizationThresholds: () => [0.6, 0.85],
  sortRows: 'none',
  rowHeight: 28,
  labelWidth: null,
  summaryWidth: 240,
  title: '',
  showLegend: true,
  emptyText: undefined,
  enableTooltip: true,
  enableZoom: true,
  wheelZoomModifier: 'ctrl',
  minVisibleSpan: 10 * 60_000,
  customRenderers: () => ({}),
  highlightState: null,
  selectedRow: null,
  highlightable: true,
  rowSelectable: true,
})

/** 狀態定義：沒傳 states 時用預設四種；名稱取語系 */
const stateDefs = computed<StateDef[]>(() => {
  if (props.states) return props.states
  const s = i18n.value.stateTimeline.states
  return [
    { value: 'run', label: s.run, color: chartPalette.good, priority: 0 },
    { value: 'idle', label: s.idle, color: chartPalette.warning, priority: 1 },
    { value: 'maintenance', label: s.maintenance, color: 'rgb(var(--t-info-solid))', priority: 2 },
    { value: 'down', label: s.down, color: chartPalette.critical, priority: 3 },
  ]
})

const emit = defineEmits<{
  'chart-ready': [payload: { width: number; height: number }]
  'chart-resize': [payload: { width: number; height: number }]
  'segment-hover': [payload: StateTimelineEvent]
  'segment-click': [payload: StateTimelineEvent]
  'summary-change': [payload: StateSummary[]]
  'zoom-change': [payload: { timeDomain: [Date, Date] }]
  'zoom-reset': []
  'tooltip-show': [payload: StateTimelineTooltip]
  'tooltip-hide': []
  /** 只看的狀態改變（null 為全部） */
  'update:highlightState': [state: string | null]
  /** 選取的機台改變 */
  'update:selectedRow': [row: string | null]
}>()

const containerRef = ref<HTMLDivElement | null>(null)
const svgRef = ref<SVGSVGElement | null>(null)

const { effectiveWidth } = useAutoResize(containerRef, props, (size) => emit('chart-resize', size))
const { onPointermove: onTouchMove } = useTouchHover(containerRef, {
  clear: clearHover,
  // 放大之後，左右滑就是平移
  follow: (e) => {
    if (!props.enableZoom || !isZoomed.value) onMouseMove(e)
  },
  data: () => props.data,
})

// === 狀態定義 ===

const stateMap = computed(() => new Map(stateDefs.value.map((s) => [s.value, s])))
const colorOf = (state: string) => stateMap.value.get(state)?.color ?? props.unknownStateColor
const labelOf = (state: string) => stateMap.value.get(state)?.label ?? (state || i18n.value.stateTimeline.unknown)
const priorityOf = (state: string) => stateMap.value.get(state)?.priority ?? 0

// === 資料 ===

const nowTime = ref(Date.now())
let nowTimer: ReturnType<typeof setInterval> | null = null
const currentNow = computed(() => {
  const t = parseTime(props.now)
  return Number.isFinite(t) ? t : nowTime.value
})

/**
 * 範圍的數值沒變時沿用上一個陣列。
 * 🔧 呼叫端常寫 :time-domain="[start, end]"，每次重新渲染都是新陣列 —— 不沿用的話整張圖跟著重算，
 *    父層若在 summary-change 裡改了自己的狀態，就會一直重繪下去
 */
function keepRange(prev: [number, number] | null | undefined, next: [number, number] | null): [number, number] | null {
  return prev && next && prev[0] === next[0] && prev[1] === next[1] ? prev : next
}

const fixedDomain = computed<[number, number] | null>((prev) => {
  if (!props.timeDomain) return null
  const a = parseTime(props.timeDomain[0])
  const b = parseTime(props.timeDomain[1])
  return keepRange(prev, Number.isFinite(a) && Number.isFinite(b) && b > a ? [a, b] : null)
})

const openEnd = computed(() => {
  const t = parseTime(props.openEndTime)
  if (Number.isFinite(t)) return t
  return fixedDomain.value ? fixedDomain.value[1] : currentNow.value
})

const rowInputs = computed(() =>
  props.rows.map((r) => (typeof r === 'object' && r !== null ? { value: String(r.value), label: r.label } : { value: String(r), label: undefined }))
)

const normalized = computed(() =>
  normalizeStates(props.data ?? [], {
    rowField: props.rowField,
    stateField: props.stateField,
    startField: props.startField,
    endField: props.endField,
    openEnd: openEnd.value,
    rows: rowInputs.value.map((r) => r.value),
  })
)

const rowLabelOf = (key: string) => rowInputs.value.find((r) => r.value === key)?.label ?? key

/** 資料的時間範圍 */
const baseDomain = computed<[number, number]>((prev) => keepRange(prev, computeBaseDomain())!)

function computeBaseDomain(): [number, number] {
  if (fixedDomain.value) return fixedDomain.value
  let lo = Infinity
  let hi = -Infinity
  for (const list of normalized.value.byRow) {
    if (!list.length) continue
    lo = Math.min(lo, list[0].start)
    hi = Math.max(hi, list[list.length - 1].end)
  }
  if (!Number.isFinite(lo)) {
    const t = currentNow.value
    return [t - 86_400_000, t]
  }
  return hi > lo ? [lo, hi] : [lo, lo + 3_600_000]
}

// === 版面 ===

const AXIS_H = 34
const LABEL_FONT = 12

const labelColumn = computed(() => {
  if (props.labelWidth !== null) return props.labelWidth
  let max = 0
  for (const key of normalized.value.rows) max = Math.max(max, estimateTextWidth(rowLabelOf(key), LABEL_FONT))
  return Math.min(Math.max(48, Math.ceil(max) + 16), Math.floor(effectiveWidth.value * 0.25))
})

const labelRight = computed(() => props.margin.left + labelColumn.value - 8)
const plotLeft = computed(() => props.margin.left + labelColumn.value)
/** 只放稼動率時的欄寬：圖示 + 百分比（+ 評等文字） */
const valueSummaryW = computed(() => Math.max(8 + estimateTextWidth(i18n.value.stateTimeline.utilization, 11), 28 + estimateTextWidth(fmtPercent(1), 12)) + 4)
const compactSummaryW = computed(() => {
  const l = i18n.value.stateTimeline
  return Math.max(valueSummaryW.value, 36 + estimateTextWidth(fmtPercent(1), 12) + maxOf([l.good, l.warning, l.critical].map((s) => estimateTextWidth(s, 11))))
})
/** 時間軸至少要有這麼寬，統計欄才放得下更多東西 */
const MIN_PLOT = 160
/**
 * 統計欄放多少：完整 → 收掉停機欄 → 再收掉評等文字
 * @description 欄寬是固定的，圖窄時會把時間軸擠到剩幾十 px；停機時間選取機台就看得到
 */
const summaryMode = computed<'full' | 'compact' | 'value'>(() => {
  const room = effectiveWidth.value - props.margin.right - plotLeft.value - 8
  if (props.summaryWidth <= compactSummaryW.value || room - props.summaryWidth >= Math.max(MIN_PLOT, room * 0.4)) return 'full'
  return room - compactSummaryW.value >= MIN_PLOT ? 'compact' : 'value'
})
const summaryW = computed(() => {
  if (!props.showSummary) return 0
  return { full: props.summaryWidth, compact: compactSummaryW.value, value: valueSummaryW.value }[summaryMode.value]
})
const summaryLeft = computed(() => effectiveWidth.value - props.margin.right - summaryW.value)
const plotWidth = computed(() => Math.max(0, Math.floor(summaryLeft.value - plotLeft.value - (props.showSummary ? 8 : 0))))

/** 每列的高度：在 ChptChartFrame 裡配合外框加高或縮一點，其他地方就是 rowHeight */
const rowH = useFrameRows(props, {
  rowHeight: () => props.rowHeight,
  rows: () => normalized.value.rows.length,
  extra: () => AXIS_H + props.margin.bottom,
})
const rowsHeight = computed(() => normalized.value.rows.length * rowH.value)
const svgHeight = computed(() => AXIS_H + rowsHeight.value + props.margin.bottom)
/** 色帶粗細：列與列之間留縫，看得出是不同機台 */
const barHeight = computed(() => Math.max(4, rowH.value - 8))

const containerStyle = computed(() => ({ width: props.autoResize ? '100%' : `${props.width}px` }))

// === 縮放 ===

/** 目前看到的範圍；null = 全覽 */
const viewDomain = shallowRef<[number, number] | null>(null)
const isZoomed = computed(() => viewDomain.value !== null)
const domain = computed<[number, number]>(() => viewDomain.value ?? baseDomain.value)

const xScale = computed(() => d3.scaleTime().domain(domain.value.map((t) => new Date(t))).range([0, plotWidth.value]))

function setView(next: [number, number] | null): void {
  const [b0, b1] = baseDomain.value
  if (next) {
    let [a, b] = next
    const minSpan = Math.min(props.minVisibleSpan, b1 - b0)
    if (b - a < minSpan) {
      const mid = (a + b) / 2
      a = mid - minSpan / 2
      b = mid + minSpan / 2
    }
    // 不平移到資料範圍外
    const span = Math.min(b - a, b1 - b0)
    a = Math.min(Math.max(a, b0), b1 - span)
    b = a + span
    next = b - a >= (b1 - b0) * (1 - 1e-9) ? null : [a, b]
  }
  const prev = viewDomain.value
  if (prev === next || (prev && next && prev[0] === next[0] && prev[1] === next[1])) return
  viewDomain.value = next
  if (next) emit('zoom-change', { timeDomain: [new Date(next[0]), new Date(next[1])] })
  else emit('zoom-reset')
}

function resetZoom(): void {
  setView(null)
}

/** 縮放到某個時間範圍 */
function zoomTo(start: TimeInput, end: TimeInput): void {
  const a = parseTime(start)
  const b = parseTime(end)
  if (Number.isFinite(a) && Number.isFinite(b) && b > a) setView([a, b])
}


/** 滑鼠在繪圖區的 X（px）；不在繪圖區時 null */
function plotXOf(event: MouseEvent): number | null {
  const svg = svgRef.value
  if (!svg) return null
  const rect = svg.getBoundingClientRect()
  const x = event.clientX - rect.left - plotLeft.value
  return x >= 0 && x <= plotWidth.value ? x : null
}

/** Ctrl + 滾輪：以游標為中心縮放；左右滑（或 Shift + 滾輪）：平移 */
function onWheel(event: WheelEvent): void {
  if (!props.enableZoom) return
  const x = plotXOf(event)
  if (x === null) return
  const [d0, d1] = domain.value
  const span = d1 - d0
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1
  const horizontal = event.shiftKey && event.deltaX === 0 ? event.deltaY : Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : 0
  if (horizontal !== 0) {
    if (!isZoomed.value) return
    event.preventDefault()
    const shift = (horizontal * unit / Math.max(1, plotWidth.value)) * span
    setView([d0 + shift, d1 + shift])
    return
  }
  if (!wheelModifierPressed(event, props.wheelZoomModifier)) return
  const k = Math.exp(event.deltaY * unit * 0.002)
  // 全覽時往外縮沒有作用：交還給頁面
  if (k > 1 && !isZoomed.value) return
  event.preventDefault()
  const anchor = d0 + (x / Math.max(1, plotWidth.value)) * span
  setView([anchor - (anchor - d0) * k, anchor + (d1 - anchor) * k])
}

// 拖曳平移
const isPanning = ref(false)
const { onPointerdown, consumeClick } = usePointerDrag<{ x: number; domain: [number, number] }>({
  start: (event) => (props.enableZoom && isZoomed.value && plotXOf(event) !== null ? { x: event.clientX, domain: domain.value } : null),
  move: (event, { x, domain: [d0, d1] }) => {
    if (!isPanning.value) {
      isPanning.value = true
      clearHover()
    }
    const shift = ((x - event.clientX) / Math.max(1, plotWidth.value)) * (d1 - d0)
    setView([d0 + shift, d1 + shift])
  },
  end: () => {
    isPanning.value = false
  },
  cancel: ({ domain: before }) => {
    if (isPanning.value) setView(before)
    isPanning.value = false
  },
})

// 範圍改變（換資料）時，看到的範圍超出新資料就移到最近的一端。
// 🔧 資料一時是空的不算：重新載入時先清空，填回來後看的就不是原本那一段了
watch(baseDomain, () => {
  if (viewDomain.value && (fixedDomain.value || normalized.value.byRow.some((list) => list.length))) setView(viewDomain.value)
})

// === 時間軸 ===

/** 時刻可以寫到哪裡：放大後右端是重設縮放鈕 */
const tickRoom = computed(() => plotWidth.value - (isZoomed.value ? estimateTextWidth(i18n.value.chart.resetZoom, 12) + 26 : 0))

const lowerTicks = computed(() => {
  const xs = xScale.value
  const w = plotWidth.value
  if (w <= 0) return []
  const ticks = xs.ticks(Math.max(2, Math.floor(w / 70)))
  const [d0, d1] = domain.value
  const step = ticks.length >= 2 ? ticks[1].getTime() - ticks[0].getTime() : d1 - d0
  const fmt = props.timeFormat ?? timeTiers(step, i18n.value).lowerFormat
  return ticks.map((t, i) => {
    const x = xs(t)
    const label = fmt(t)
    const nextX = i + 1 < ticks.length ? xs(ticks[i + 1]) : w
    return { value: t.getTime(), x, label, showLabel: Math.min(nextX, tickRoom.value) - x >= estimateTextWidth(label, 11) + 6 }
  })
})

const upperTicks = computed(() => {
  const xs = xScale.value
  if (plotWidth.value <= 0) return []
  const ticks = lowerTicks.value
  const step = ticks.length >= 2 ? ticks[1].value - ticks[0].value : domain.value[1] - domain.value[0]
  return upperSegments(domain.value, timeTiers(step, i18n.value)).map((seg) => {
    const x = xs(new Date(seg.start))
    const x2 = xs(new Date(seg.end))
    const labelX = Math.max(x, 0) + 4
    return { ...seg, x, labelX, showLabel: Math.min(x2, tickRoom.value) - labelX >= estimateTextWidth(seg.label, 11) + 4 }
  })
})

const nowX = computed(() => {
  if (!props.showNow || plotWidth.value <= 0) return null
  const x = xScale.value(new Date(currentNow.value))
  return x >= 0 && x <= plotWidth.value ? plotLeft.value + x : null
})

// === 統計 ===

const summaryWindow = computed<[number, number]>(() => (props.summaryScope === 'all' ? baseDomain.value : domain.value))

const summaries = computed<StateSummary[]>(() =>
  normalized.value.rows.map((key, i) =>
    summarizeRow(key, normalized.value.byRow[i], summaryWindow.value, {
      runStates: props.runStates,
      downStates: props.downStates,
      excludeStates: props.excludeStates,
    })
  )
)

// 掛載時也送一次：呼叫端不必另外呼叫 getSummary()。
// 內容沒變就不重送（例如 rows 寫成行內陣列，每次重新渲染都會重算一次）
let lastSummary = ''
watch(
  summaries,
  (list) => {
    const key = JSON.stringify(list)
    if (key === lastSummary) return
    lastSummary = key
    emit('summary-change', list.map((s) => ({ ...s, durations: { ...s.durations } })))
  },
  { immediate: true }
)

const fmtPercent = d3.format('.1%')

/** 統計欄的停機時間：一小時以上用小數的小時（欄寬固定，「11 小時 40 分」太長） */
function compactDuration(ms: number): string {
  return ms >= 3_600_000 ? i18n.value.chart.hoursDecimal((ms / 3_600_000).toFixed(1)) : formatDuration(ms, i18n.value)
}

function statusOf(u: number | null): { level: 'good' | 'warning' | 'critical'; icon: string; label: string } | null {
  if (u === null) return null
  const [ok, good] = props.utilizationThresholds
  if (u >= good) return { level: 'good', icon: '✓', label: i18n.value.stateTimeline.good }
  if (u >= ok) return { level: 'warning', icon: '!', label: i18n.value.stateTimeline.warning }
  return { level: 'critical', icon: '✕', label: i18n.value.stateTimeline.critical }
}

/** 列的顯示順序（索引） */
const order = computed(() => {
  const idx = normalized.value.rows.map((_, i) => i)
  const s = summaries.value
  if (props.sortRows === 'utilization') {
    // 沒有稼動率的（沒有資料）放最後
    idx.sort((a, b) => (s[a].utilization ?? Infinity) - (s[b].utilization ?? Infinity))
  } else if (props.sortRows === 'downTime') {
    idx.sort((a, b) => s[b].downTime - s[a].downTime)
  }
  return idx
})

interface RowView {
  key: string
  index: number
  label: string
  labelText: string
  y: number
  cy: number
  barY: number
  runs: ReturnType<typeof rasterizeRow>
  summary: StateSummary
  status: ReturnType<typeof statusOf>
  utilText: string
  downText: string
}

const rowViews = computed<RowView[]>(() => {
  const { rows, byRow } = normalized.value
  const w = plotWidth.value
  // 文字右邊離圖 8px；左邊放不下時可以寫到離邊緣 2px
  const short = nameClipper(rows.map(rowLabelOf), labelColumn.value - 10)
  return order.value.map((i, pos) => {
    const key = rows[i]
    const label = rowLabelOf(key)
    const y = AXIS_H + pos * rowH.value
    const summary = summaries.value[i]
    return {
      key,
      index: i,
      label,
      labelText: short(label),
      y,
      cy: y + rowH.value / 2,
      barY: y + (rowH.value - barHeight.value) / 2,
      runs: rasterizeRow(byRow[i], domain.value, w, priorityOf),
      summary,
      status: statusOf(summary.utilization),
      utilText: summary.utilization === null ? '—' : fmtPercent(summary.utilization),
      downText: summary.downCount ? i18n.value.stateTimeline.downCount(compactDuration(summary.downTime), summary.downCount) : '—',
    }
  })
})

/** ✅ 滑過時只重畫換了樣子的列；這些變了才全部重畫（v-memo 比的是同不同一個） */
const rowsKey = computed(() => ({
  colors: stateMap.value,
  unknown: props.unknownStateColor,
  at: [effectiveWidth.value, rowH.value, barHeight.value, labelRight.value, plotLeft.value, summaryLeft.value, props.margin.right],
  summary: props.showSummary && summaryMode.value,
}))

const legendItems = computed(() => {
  const seen = new Set<string>()
  for (const list of normalized.value.byRow) for (const s of list) seen.add(s.state)
  const defined = stateDefs.value.map((s) => ({ value: s.value, label: s.label ?? s.value, color: s.color }))
  const extra = [...seen].filter((v) => !stateMap.value.has(v)).map((v) => ({ value: v, label: labelOf(v), color: props.unknownStateColor }))
  return [...defined, ...extra]
})

const ariaSummary = computed(() => {
  const l = i18n.value
  const name = props.title || l.stateTimeline.title
  const n = normalized.value.rows.length
  if (!n) return l.chart.empty(name)
  const worst = [...summaries.value].filter((s) => s.utilization !== null).sort((a, b) => a.utilization! - b.utilization!)[0]
  const tail = worst ? l.stateTimeline.worst(rowLabelOf(worst.row), fmtPercent(worst.utilization!)) : ''
  const text = l.stateTimeline.summary(n, tail)
  return l.chart.titled(name, props.enableZoom ? text + l.chart.clauseSeparator + l.chart.zoomKeys : text)
})

// === 提示框 ===

/** 滑過的那一段：記的是哪一台、當時的那一段 */
const hovered = shallowRef<{ row: string; segment: StateSegment } | null>(null)
/** 在現在的資料裡是哪一段：同一個開始時間的；改過開始時間的，用當時中間那個時間點現在的那一段 */
const hover = computed<{ row: number; segment: StateSegment } | null>(() => {
  const h = hovered.value
  if (!h) return null
  const row = normalized.value.rows.indexOf(h.row)
  const list = normalized.value.byRow[row] ?? []
  const segment = list.find((s) => s.start === h.segment.start) ?? segmentAt(list, (h.segment.start + h.segment.end) / 2)
  return segment ? { row, segment } : null
})
/** 用鍵盤移到的：提示框對齊那一段，不是游標 */
let atSegment = false
const tooltipData = ref<StateTimelineTooltip | null>(null)
const tooltipVisible = ref(false)
const liveText = ref('')

const timeFormatFull = d3.timeFormat('%Y/%m/%d %H:%M')
const timeFormatClock = d3.timeFormat('%H:%M')

function rangeText(start: number, end: number): string {
  const sameDay = new Date(start).toDateString() === new Date(end).toDateString()
  return `${timeFormatFull(new Date(start))} ～ ${sameDay ? timeFormatClock(new Date(end)) : timeFormatFull(new Date(end))}`
}

function eventOf(row: number, s: StateSegment): StateTimelineEvent {
  const key = normalized.value.rows[row]
  return {
    datum: toRaw(s.datum),
    row: key,
    rowLabel: rowLabelOf(key),
    state: s.state,
    stateLabel: labelOf(s.state),
    start: new Date(s.start),
    end: new Date(s.end),
    duration: s.end - s.start,
    openEnded: s.openEnded,
  }
}

const tooltipLines = computed(() => {
  const t = tooltipData.value
  if (!t) return []
  if (props.customRenderers.tooltip) return props.customRenderers.tooltip(t)
  return t.openEnded && t.end.getTime() >= openEnd.value ? [i18n.value.stateTimeline.ongoing] : []
})

const vTip = useTooltipFit()
useKeepFocus()
const tooltipStyle = computed(() => {
  const t = tooltipData.value
  if (!t) return {}
  const height = containerRef.value?.clientHeight ?? svgHeight.value
  return tooltipPlacement(t.position.containerX, t.position.containerY, effectiveWidth.value, height)
})

/** 指到的那一段的外框（像素） */
const hoverBox = computed(() => {
  const h = hover.value
  if (!h) return null
  const pos = order.value.indexOf(h.row)
  if (pos < 0) return null
  const xs = xScale.value
  const x0 = Math.max(0, xs(new Date(h.segment.start)))
  const x1 = Math.min(plotWidth.value, xs(new Date(h.segment.end)))
  if (x1 < 0 || x0 > plotWidth.value) return null
  return {
    x: plotLeft.value + x0,
    y: AXIS_H + pos * rowH.value + (rowH.value - barHeight.value) / 2,
    // 不到一個像素的段落也要框得到
    w: Math.max(2, x1 - x0),
  }
})

function detailOf(row: number, segment: StateSegment): Omit<StateTimelineTooltip, 'position'> {
  const ev = eventOf(row, segment)
  return { ...ev, color: colorOf(segment.state), durationText: formatDuration(ev.duration, i18n.value), rangeText: rangeText(segment.start, segment.end) }
}
/** 那一段的中央：鍵盤移到時提示框的位置 */
function spotOf(row: number, segment: StateSegment): { containerX: number; containerY: number } {
  const xs = xScale.value
  const x = plotLeft.value + (Math.max(0, xs(new Date(segment.start))) + Math.min(plotWidth.value, xs(new Date(segment.end)))) / 2
  const svgTop = (containerRef.value?.querySelector('.stl-svg') as SVGSVGElement | null)?.getBoundingClientRect().top ?? 0
  const boxTop = containerRef.value?.getBoundingClientRect().top ?? 0
  return { containerX: x, containerY: svgTop - boxTop + AXIS_H + order.value.indexOf(row) * rowH.value + rowH.value / 2 }
}
// 🔧 資料更新時滑鼠沒動，提示框還是舊的狀態與時間（進行中的那一段一直沒有變長）
useLiveTooltip(
  tooltipData,
  tooltipVisible,
  () => {
    const h = hover.value
    return h && { ...detailOf(h.row, h.segment), ...(atSegment ? { position: spotOf(h.row, h.segment) } : {}) }
  },
  clearHover
)

function show(row: number, segment: StateSegment, x: number, y: number): void {
  const changed = hover.value?.segment !== segment
  hovered.value = { row: normalized.value.rows[row], segment }
  const ev = eventOf(row, segment)
  tooltipData.value = { ...detailOf(row, segment), position: { containerX: x, containerY: y } }
  tooltipVisible.value = true
  if (changed) {
    emit('segment-hover', ev)
    emit('tooltip-show', tooltipData.value)
  }
}

function clearHover(): void {
  if (!hovered.value && !tooltipVisible.value) return
  hovered.value = null
  tooltipVisible.value = false
  emit('tooltip-hide')
}

/** 滑鼠位置對到的列與段落 */
function hitTest(event: MouseEvent): { row: number; segment: StateSegment } | null {
  const svg = svgRef.value
  if (!svg) return null
  const rect = svg.getBoundingClientRect()
  const y = event.clientY - rect.top - AXIS_H
  const pos = Math.floor(y / rowH.value)
  if (y < 0 || pos >= order.value.length) return null
  const x = plotXOf(event)
  if (x === null) return null
  const row = order.value[pos]
  const col = Math.floor(x)
  const xs = xScale.value
  const ta = xs.invert(col).getTime()
  const tb = xs.invert(col + 1).getTime()
  // 這一格是什麼顏色，就說明那一段（短暫停機在全覽時只佔一個像素）
  const segment = dominantSegment(normalized.value.byRow[row], ta, tb, priorityOf) ?? segmentAt(normalized.value.byRow[row], (ta + tb) / 2)
  return segment ? { row, segment } : null
}

function onMouseMove(event: MouseEvent): void {
  if (isPanning.value) return
  const hit = hitTest(event)
  if (!hit) {
    clearHover()
    return
  }
  const rect = containerRef.value?.getBoundingClientRect()
  atSegment = false
  show(hit.row, hit.segment, event.clientX - (rect?.left ?? 0), event.clientY - (rect?.top ?? 0))
}

function onClick(event: MouseEvent): void {
  if (consumeClick()) return
  const hit = hitTest(event)
  if (hit) {
    emit('segment-click', eventOf(hit.row, hit.segment))
    if (props.rowSelectable) setSelectedRow(normalized.value.rows[hit.row])
  }
}

// === 只看某個狀態、選取機台 ===
const highlightLocal = ref<string | null>(props.highlightState ?? null)
watch(
  () => props.highlightState,
  (v) => (highlightLocal.value = v ?? null),
)
const heldRow = ref<string | null>(props.selectedRow ?? null)
/** 選取的機台；這批資料裡沒有時不算，但記著 */
const selectedRowLocal = usePresent(heldRow, () => normalized.value.rows)
watch(
  () => props.selectedRow,
  (v) => (heldRow.value = v ?? null),
)
function setHighlight(state: string | null): void {
  if (highlightLocal.value === state) return
  highlightLocal.value = state
  emit('update:highlightState', state)
  liveText.value = state === null ? i18n.value.stateTimeline.highlightCleared : i18n.value.stateTimeline.highlighted(labelOf(state))
}
function toggleHighlight(state: string): void {
  setHighlight(highlightLocal.value === state ? null : state)
}
function setSelectedRow(row: string | null): void {
  if (heldRow.value === row) return
  heldRow.value = row
  emit('update:selectedRow', row)
  liveText.value = row === null ? i18n.value.stateTimeline.rowCleared : i18n.value.stateTimeline.rowSelected(rowLabelOf(row))
}
const ranking = computed(() => (highlightLocal.value === null ? [] : stateRanking(summaries.value, highlightLocal.value)))
const selectedSummary = computed(() => (selectedRowLocal.value === null ? null : (summaries.value.find((s) => s.row === selectedRowLocal.value) ?? null)))
const reliabilityText = computed(() => {
  const s = selectedSummary.value
  if (!s) return ''
  return i18n.value.stateTimeline.mttrMtbf(s.mttr === null ? '—' : compactDuration(s.mttr), s.mtbf === null ? '—' : compactDuration(s.mtbf))
})
const breakdown = computed(() => (selectedSummary.value ? rowStateBreakdown(selectedSummary.value) : []))

/** 提示框放在那一段的中央（鍵盤移到的，不是滑鼠） */
function showAt(row: number, segment: StateSegment): void {
  const at = spotOf(row, segment)
  atSegment = true
  show(row, segment, at.containerX, at.containerY)
}

/** ＋ − 0：以指著的那一段在畫面裡的部分為中心；沒有指著時用正中間 */
function zoomBy(k: number): void {
  const h = hover.value
  const [a, b] = domain.value
  const [b0, b1] = baseDomain.value
  const at = h ? (Math.max(h.segment.start, a) + Math.min(h.segment.end, b)) / 2 : (a + b) / 2
  setView(zoomSpan([a, b], at, k, [b0, b1], Math.min(props.minVisibleSpan, b1 - b0)))
  if (h) showAt(h.row, h.segment)
  const l = i18n.value.chart
  liveText.value = isZoomed.value ? l.zoomedTo(...(domain.value.map((v) => timeFormatFull(new Date(v))) as [string, string])) : l.zoomedOut
}

/** 鍵盤：上下切換機台、左右逐段、Home／End 第一段與最後一段、Enter 等同點擊 */
function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const rows = order.value
  if (!rows.length) return
  const byRow = normalized.value.byRow
  const cur = hover.value
  let pos = cur ? rows.indexOf(cur.row) : 0
  let segment: StateSegment | null = cur?.segment ?? null
  const mid = (domain.value[0] + domain.value[1]) / 2
  const nearest = (row: number, t: number) => segmentAt(byRow[row], t) ?? byRow[row].find((s) => s.start >= t) ?? byRow[row][byRow[row].length - 1] ?? null

  switch (event.key) {
    case 'ArrowDown':
    case 'ArrowUp': {
      pos = Math.min(rows.length - 1, Math.max(0, pos + (event.key === 'ArrowDown' ? 1 : -1)))
      const t = segment ? (Math.max(segment.start, domain.value[0]) + Math.min(segment.end, domain.value[1])) / 2 : mid
      segment = nearest(rows[pos], t)
      break
    }
    case 'ArrowRight':
    case 'ArrowLeft': {
      const list = byRow[rows[pos]]
      if (!segment) segment = nearest(rows[pos], mid)
      else {
        const i = list.indexOf(segment) + (event.key === 'ArrowRight' ? 1 : -1)
        segment = list[Math.min(list.length - 1, Math.max(0, i))] ?? segment
      }
      break
    }
    case 'Home':
      segment = byRow[rows[pos]][0] ?? null
      break
    case 'End':
      segment = byRow[rows[pos]][byRow[rows[pos]].length - 1] ?? null
      break
    case 'Enter':
    case ' ':
      if (cur) {
        emit('segment-click', eventOf(cur.row, cur.segment))
        if (props.rowSelectable) setSelectedRow(normalized.value.rows[cur.row])
      }
      event.preventDefault()
      return
    case 'Escape':
      // 🔧 Esc 分層：提示框 → 選取的機台 → 只看的狀態 → 縮放
      if (cur) clearHover()
      else if (selectedRowLocal.value !== null) setSelectedRow(null)
      else if (highlightLocal.value !== null) setHighlight(null)
      else if (isZoomed.value) resetZoom()
      else return
      event.preventDefault()
      return
    default: {
      const k = props.enableZoom ? zoomFactor(event.key) : null
      if (k === null) return
      event.preventDefault()
      zoomBy(k)
      return
    }
  }
  event.preventDefault()
  if (!segment) return
  const row = rows[pos]
  // 段落在畫面外：把畫面移過去（保持目前的縮放）
  const [d0, d1] = domain.value
  if (isZoomed.value && (segment.end <= d0 || segment.start >= d1)) {
    const span = d1 - d0
    const c = (segment.start + segment.end) / 2
    setView([c - span / 2, c + span / 2])
  }
  showAt(row, segment)
  const ev = eventOf(row, segment)
  liveText.value = i18n.value.stateTimeline.segment(ev.rowLabel, ev.stateLabel, rangeText(segment.start, segment.end), formatDuration(ev.duration, i18n.value))
}

// === 對外方法 ===

/** 目前統計範圍內每台機台的統計 */
function getSummary(): StateSummary[] {
  return summaries.value.map((s) => ({ ...s, durations: { ...s.durations } }))
}

onMounted(() => {
  // 沒有指定 now 時，每分鐘更新一次「現在」（進行中的那一段跟著變長）
  if (!Number.isFinite(parseTime(props.now))) nowTimer = setInterval(() => (nowTime.value = Date.now()), 60_000)
  emit('chart-ready', { width: effectiveWidth.value, height: svgHeight.value })
})

onUnmounted(() => {
  if (nowTimer) clearInterval(nowTimer)
})

defineExpose({
  containerRef,
  getSummary,
  resetZoom,
  zoomTo,
  /** 只看某個狀態；null 顯示全部 */
  highlight: (state: string | null) => setHighlight(state),
  /** 選取機台；null 取消 */
  selectRow: (row: string | null) => setSelectedRow(row),
  /** 某個狀態在各機台的累計時間（由多到少） */
  stateRanking: (state: string) => stateRanking(summaries.value, state),
})
</script>

<style scoped>
.state-timeline {
  position: relative;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
}

.stl-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 16px;
  min-height: 28px;
  padding: 0 8px 4px;
}

.stl-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  font-size: 12px;
  color: rgb(var(--t-content-secondary));
}
@media (pointer: coarse) {
  .stl-legend {
    row-gap: 8px;
  }
}

.stl-legend li {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.stl-swatch {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 2px;
}

.stl-svg {
  display: block;
  outline: none;
  user-select: none;
}

.stl-svg:focus-visible {
  box-shadow: 0 0 0 2px rgb(var(--t-stroke-focus));
  border-radius: 4px;
}

.stl-svg.is-zoomable {
  cursor: crosshair;
}

.stl-row-bg {
  fill: transparent;
}

.stl-row.is-hovered .stl-row-bg {
  fill: rgb(var(--t-surface-secondary));
}

.stl-row.is-selected .stl-row-bg {
  fill: rgb(var(--t-accent) / 0.1);
}

.stl-row.is-selected .stl-label {
  font-weight: 600;
}

.stl-run.is-dimmed {
  opacity: 0.15;
}

.stl-filter {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border-radius: 0.25rem;
  padding: 0 0.25rem;
}

@media (hover: hover) and (pointer: fine) {
  .stl-filter:hover {
    background: rgb(var(--t-surface-secondary));
  }
}

.stl-filter.is-active {
  font-weight: 600;
  box-shadow: inset 0 0 0 1px rgb(var(--t-stroke-medium));
}

.stl-filter.is-muted {
  opacity: 0.55;
}

.stl-filter:focus-visible,
.stl-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}

.stl-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .stl-link:hover {
    text-decoration: underline;
  }
}

.stl-panel {
  margin-top: 8px;
  border: 1px solid rgb(var(--t-stroke-light));
  border-radius: 0.375rem;
  background: rgb(var(--t-surface-secondary));
  padding: 6px 12px;
  font-size: 12px;
}

.stl-hint {
  margin-top: 4px;
  font-size: 11px;
}

.stl-label {
  font-size: 12px;
  fill: rgb(var(--t-content-primary));
}

.stl-run {
  shape-rendering: crispEdges;
}

.stl-hover-box {
  fill: none;
  stroke: rgb(var(--t-content-primary));
  stroke-width: 2;
  pointer-events: none;
}

.stl-grid {
  stroke: rgb(var(--t-stroke-light));
  shape-rendering: crispEdges;
}

.stl-upper-line {
  stroke: rgb(var(--t-stroke-medium));
  shape-rendering: crispEdges;
}

.stl-tick {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  fill: rgb(var(--t-content-tertiary));
}

.stl-upper {
  font-size: 11px;
  font-weight: 600;
  fill: rgb(var(--t-content-secondary));
}

.stl-now {
  stroke: rgb(var(--t-accent));
  stroke-width: 1.5;
  stroke-dasharray: 3 3;
}

.stl-summary-head text {
  font-size: 11px;
  fill: rgb(var(--t-content-tertiary));
}

.stl-util,
.stl-down {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.stl-util {
  font-weight: 600;
  fill: rgb(var(--t-content-primary));
}

.stl-down {
  fill: rgb(var(--t-content-secondary));
}

.stl-status-label {
  font-size: 11px;
  font-weight: 400;
  fill: rgb(var(--t-content-secondary));
}

.stl-status-icon {
  font-size: 9px;
  font-weight: 700;
  fill: rgb(var(--t-content-on-solid));
}

.stl-status.is-good circle {
  fill: rgb(var(--t-success-solid));
}

.stl-status.is-warning circle {
  fill: rgb(var(--t-warning-solid));
}

.stl-status.is-critical circle {
  fill: rgb(var(--t-danger-solid));
}

.stl-empty {
  padding: 24px 0;
  text-align: center;
}
</style>
