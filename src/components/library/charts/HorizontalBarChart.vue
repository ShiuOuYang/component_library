<template>
  <div ref="containerRef" class="horizontal-bar-chart" :style="containerStyle">
    <p v-if="title" class="hbc-title text-sm font-semibold text-content-primary">{{ title }}</p>

    <svg
      class="hbc-svg"
      :width="effectiveWidth"
      :height="svgHeight"
      role="list"
      :aria-label="ariaSummary"
      @keydown="onKeydown"
    >
      <!-- 數值軸（選用）與格線：髮絲線、實線、退到背景 -->
      <g v-if="showAxis" class="hbc-axis" :transform="`translate(0, ${rowsTop + rowsHeight})`" aria-hidden="true">
        <g v-for="t in axisTicks" :key="t.value">
          <line v-if="showGrid" class="hbc-grid" :x1="t.x" :x2="t.x" :y1="-rowsHeight" :y2="0" />
          <text class="hbc-tick" :x="t.x" :y="16" text-anchor="middle">{{ t.label }}</text>
        </g>
      </g>

      <!-- 基線（有負值時才看得出需要；全是正值時就是長條的起點） -->
      <line
        v-if="items.length"
        class="hbc-baseline"
        :x1="baselineX" :x2="baselineX" :y1="rowsTop" :y2="rowsTop + rowsHeight"
        aria-hidden="true"
      />

      <!-- 參考線（例如目標值）：畫在長條底下，不會蓋住數值 -->
      <g v-for="(line, i) in referenceViews" :key="`ref-${i}`" class="hbc-reference" aria-hidden="true">
        <line :x1="line.x" :x2="line.x" :y1="rowsTop - 4" :y2="rowsTop + rowsHeight" :style="{ stroke: line.color }" />
        <text v-if="line.label" :x="line.x" :y="rowsTop - 8" text-anchor="middle">{{ line.label }}</text>
      </g>

      <g
        v-for="row in rows"
        :key="row.item.key"
        v-memo="[row, hoverKey === row.item.key, row.item.key === tabKey, focusable, effectiveWidth, labelRight, showValues]"
        class="hbc-row"
        :class="{ 'is-hovered': hoverKey === row.item.key, 'is-dimmed': row.dimmed, 'is-selected': row.selected, 'is-extra': row.extra }"
        role="listitem"
        :tabindex="focusable ? (row.item.key === tabKey ? 0 : -1) : undefined"
        :aria-label="row.ariaLabel"
        :data-key="row.item.key"
        :data-selected="row.selected ? '' : undefined"
        @mouseenter="onRowEnter(row, $event)"
        @mousemove="onRowMove(row, $event)"
        @mouseleave="clearHover"
        @focus="onRowFocus(row, $event)"
        @blur="clearHover"
        @click="onRowClick(row)"
      >
        <!-- 整列都是滑鼠目標（比長條大，短長條也點得到） -->
        <rect class="hbc-hit" x="0" :y="row.bandY" :width="effectiveWidth" :height="row.bandH" />
        <text
          class="hbc-label"
          :x="labelRight"
          :y="row.cy"
          text-anchor="end"
          dominant-baseline="central"
        >
          <title>{{ row.item.label }}</title>{{ row.labelText }}
        </text>
        <path class="hbc-bar" :d="row.path" :style="{ fill: row.color }" :fill-opacity="row.extra ? 0.6 : undefined" />
        <text
          v-if="showValues"
          class="hbc-value"
          :x="row.valueX"
          :y="row.cy"
          :text-anchor="row.item.value < 0 ? 'end' : 'start'"
          dominant-baseline="central"
        >{{ row.valueText }}</text>
      </g>

    </svg>
    <!-- 展開「其他」後：收合回前 N 名 -->
    <div v-if="othersOpen && items.length" class="hbc-expand" data-others-open>
      <button
        type="button"
        class="rounded px-1 py-0.5 text-accent hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        data-export-ignore data-collapse-others
        @click="setOthersOpen(false)"
      >
        <span aria-hidden="true">‹ </span>{{ i18n.horizontalBar.collapse(topNCount) }}
      </button>
    </div>

    <p v-if="!items.length" class="absolute inset-0 flex items-center justify-center text-sm text-content-tertiary">
      {{ emptyText ?? i18n.chart.noData }}
    </p>

    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
    <!--
      Tooltip：數值在前（主角），名稱在後。
      ✅ 放在最後面：它每換一列就拿掉再放進來，後面還有兄弟元素時，Tailwind 的 space-*、divide-* 會讓瀏覽器把整張圖的樣式重算一次
    -->
    <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
      <div
        v-if="tooltipVisible && tooltipData && enableTooltip"
        v-tip
        class="pointer-events-none absolute z-30 min-w-28 rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
        role="tooltip"
        :style="tooltipStyle"
        data-tooltip
        data-export-ignore
      >
        <div class="flex items-center gap-1.5">
          <span class="h-0.5 w-3 rounded-full" :style="{ background: tooltipData.color }" aria-hidden="true"></span>
          <span class="text-sm font-semibold text-content-primary">{{ tooltipData.valueText }}</span>
        </div>
        <div class="text-content-secondary">{{ tooltipData.label }}</div>
        <div v-for="line in tooltipLines" :key="line" class="text-content-tertiary">{{ line }}</div>
      </div>
    </slot>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, toRaw, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useLiveTooltip } from './composables/useLiveTooltip'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameRows } from './composables/useFrameHeight'
import { useKeepFocus } from './composables/useKeepFocus'
import { clipNames } from '../shared/textClip'
import { estimateTextWidth } from './utils/chartText'
import { barPath, prepareRanking, type RankItem } from './utils/horizontalBar'
import { isKeyboardFocus } from './utils/keyboardFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { countTicks, numberText, ticksFormat } from './utils/numberText'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'

/**
 * HorizontalBarChart —— 水平長條圖（排行榜）
 *
 * - 不良原因 Top 10、機台產量排名、客戶出貨量…：類別名稱橫向排開，再長也讀得完整
 * - 預設由大到小排序；topN 只取前幾名，showOthers 把其餘併成「其他」
 * - 數值標在長條末端（預留了空間，不會被裁掉）；也可以改用數值軸
 * - highlightKey：強調一列，其餘轉灰（「這一項」才是重點時用）
 * - 負值從基線往左長
 * - 鍵盤：Tab 進入後 ↑ ↓ 逐列、Home / End 第一列 / 最後一列、Enter 等同點擊、Esc 關閉提示或收合「其他」
 * - selectable 可點選列（單選或複選，v-model:selected-keys），選取的列加框、其他轉灰
 * - expandOthers 時點「其他」展開成完整排名（原本併進「其他」的列顏色較淡），下方出現收合按鈕
 */

/** 列的事件 payload */
export interface HorizontalBarEvent {
  /** 原始資料；「其他」為 null */
  datum: Record<string, unknown> | null
  key: string
  label: string
  value: number
  /** 第幾名（從 1 開始；「其他」為 null） */
  rank: number | null
  /** 佔總數的比例（0～1；有負值時為 null） */
  share: number | null
  isOthers: boolean
  /** 併進「其他」的原始資料 */
  members: Record<string, unknown>[]
}

/** 提示框的資料 */
export interface HorizontalBarTooltip extends HorizontalBarEvent {
  valueText: string
  color: string
  position: { containerX: number; containerY: number }
}

/** 參考線（例如目標值） */
export interface HorizontalBarReferenceLine {
  value: number
  label?: string
  color?: string
}

type Row = Record<string, unknown>

interface HorizontalBarChartProps {
  // === 基礎配置 ===
  width?: number
  height?: number
  /** 跟著容器寬度調整（容器需有高度；autoHeight 時只跟寬度） */
  autoResize?: boolean
  /** 高度依列數撐開（每列 rowHeight），忽略 height */
  autoHeight?: boolean
  /** ResizeObserver 防抖延遲（毫秒） */
  debounceDelay?: number
  margin?: { top: number; right: number; bottom: number; left: number }

  // === 數據配置 ===
  data: Row[]

  // === 欄位映射（支援任意資料結構）===
  labelField?: string
  valueField?: string
  /** 資料鍵的欄位（highlightKey、事件的 key）；沒有時用名稱 */
  keyField?: string
  keyFn?: ((datum: Row, index: number) => string) | null

  // === 排序與分組 ===
  sort?: 'desc' | 'asc' | 'none'
  /** 只顯示前 N 名 */
  topN?: number | null
  /** 把前 N 名以外的併成一列 */
  showOthers?: boolean
  othersLabel?: string

  // === 軸配置 ===
  /** 數值範圍；未指定時 [min(0, 最小值), max(0, 最大值)] */
  valueDomain?: [number, number] | null
  /** 數值格式（長條末端、提示框） */
  valueFormat?: ((value: number) => string) | null
  /** 顯示底部數值軸 */
  showAxis?: boolean
  /** 數值軸的格線（showAxis 時） */
  showGrid?: boolean

  // === 版面配置 ===
  /** 左側名稱欄寬；未指定時依最長的名稱（最多圖寬的 40%） */
  labelWidth?: number | null
  /** 長條粗細（px，最多 24：細長條比粗色塊好讀） */
  barThickness?: number
  /** autoHeight 時每列高度 */
  rowHeight?: number

  // === 視覺配置 ===
  title?: string
  /** 長條顏色；未指定時用類別色第 1 號 */
  color?: string | null
  /** 在長條末端標出數值 */
  showValues?: boolean
  /** 數值後面加上佔總數的比例 */
  showPercent?: boolean
  /** 名稱前加上名次 */
  showRank?: boolean
  /** 參考線（例如目標值） */
  referenceLines?: HorizontalBarReferenceLine[]
  emptyText?: string

  // === 互動配置 ===
  enableTooltip?: boolean
  /** 強調這一列，其餘轉灰 */
  highlightKey?: string | number | null
  /** 點選列：none 不選取、single 單選、multiple 複選 */
  selectable?: 'none' | 'single' | 'multiple'
  /** 選取的項目鍵（可 v-model:selected-keys） */
  selectedKeys?: string[]
  /** 點「其他」時展開成完整排名 */
  expandOthers?: boolean

  // === 企業級擴展點 ===
  customRenderers?: {
    /** 自訂長條顏色（回傳 null 用預設） */
    barColor?: (datum: Row | null, item: HorizontalBarEvent) => string | null | undefined
    /** 自訂末端的數值文字 */
    valueLabel?: (datum: Row | null, item: HorizontalBarEvent) => string
    /** 自訂提示框內容（每行一個字串，數值與名稱之下） */
    tooltip?: (datum: Row | null, item: HorizontalBarEvent) => string[]
  }
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const props = withDefaults(defineProps<HorizontalBarChartProps>(), {
  width: 560,
  height: 320,
  autoResize: false,
  autoHeight: false,
  debounceDelay: 150,
  margin: () => ({ top: 8, right: 16, bottom: 8, left: 8 }),
  labelField: 'label',
  valueField: 'value',
  keyField: 'id',
  keyFn: null,
  sort: 'desc',
  topN: null,
  showOthers: false,
  othersLabel: undefined,
  valueDomain: null,
  valueFormat: null,
  showAxis: false,
  showGrid: true,
  labelWidth: null,
  barThickness: 20,
  rowHeight: 32,
  title: '',
  color: null,
  showValues: true,
  showPercent: false,
  showRank: false,
  referenceLines: () => [],
  emptyText: undefined,
  enableTooltip: true,
  highlightKey: null,
  selectable: 'none',
  selectedKeys: () => [],
  expandOthers: false,
  customRenderers: () => ({}),
})

const emit = defineEmits<{
  'chart-ready': [payload: { width: number; height: number }]
  'chart-resize': [payload: { width: number; height: number }]
  'bar-hover': [payload: HorizontalBarEvent]
  'bar-click': [payload: HorizontalBarEvent]
  'tooltip-show': [payload: HorizontalBarTooltip]
  'tooltip-hide': []
  'update:selectedKeys': [value: string[]]
  'others-toggle': [payload: { expanded: boolean; members: Record<string, unknown>[] }]
}>()

const containerRef = ref<HTMLDivElement | null>(null)

const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (size) => emit('chart-resize', size))
useTouchHover(containerRef, { clear: clearHover, marks: '.hbc-row' })

// === 資料 ===

/** 「其他」展開中。🔧 原本資料一更新就收合：定時更新的看板上，展開後看沒幾秒就不見 */
const othersOpen = ref(false)
const topNCount = computed(() => (props.topN !== null && props.topN > 0 ? Math.floor(props.topN) : 0))

const prepared = computed(() =>
  prepareRanking(props.data ?? [], {
    labelField: props.labelField,
    valueField: props.valueField,
    keyField: props.keyField,
    keyFn: props.keyFn,
    sort: props.sort,
    topN: othersOpen.value ? null : props.topN,
    showOthers: props.showOthers,
    othersLabel: props.othersLabel ?? i18n.value.chart.others,
    othersCountLabel: i18n.value.chart.othersCount,
  })
)
const items = computed<RankItem[]>(() => prepared.value.items)
// 更新後剩下的不到 N 名，沒有「其他」可以展開了（先清空、還沒填回來時不算）
watch([items, topNCount], ([list, n]) => {
  if (!othersOpen.value || !list.length || (n > 0 && list.length > n)) return
  othersOpen.value = false
  emit('others-toggle', { expanded: false, members: [] })
})

/** 佔比的分母：全部資料（含 topN 以外的）；有負值時佔比沒有意義 */
const total = computed(() => {
  let sum = 0
  for (const d of props.data ?? []) {
    const v = Number(d?.[props.valueField])
    if (!Number.isFinite(v)) continue
    if (v < 0) return null
    sum += v
  }
  return sum > 0 ? sum : null
})

const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 6, 0, 6))
const fmtPercent = d3.format('.1%')

/** 事件送出原始物件（不是 Vue 的響應式代理），呼叫端才能用 === 比對自己的資料 */
function eventOf(item: RankItem, index: number): HorizontalBarEvent {
  return {
    datum: item.datum ? toRaw(item.datum) : null,
    key: item.key,
    label: item.label,
    value: item.value,
    rank: item.isOthers ? null : index + 1,
    share: total.value === null ? null : item.value / total.value,
    isOthers: item.isOthers,
    members: item.members.map((m) => toRaw(m)),
  }
}

function valueTextOf(item: RankItem, ev: HorizontalBarEvent): string {
  if (props.customRenderers.valueLabel) return props.customRenderers.valueLabel(item.datum, ev)
  const base = fmt(item.value)
  return props.showPercent && ev.share !== null ? `${base}（${fmtPercent(ev.share)}）` : base
}

// === 版面 ===

const TITLE_H = 24
const AXIS_H = 24
const EXPAND_H = 24
/** 有參考線時，上方留一行放參考線的文字 */
const referenceTop = computed(() => (props.referenceLines.length ? 18 : 0))

const rowsTop = computed(() => props.margin.top + referenceTop.value)

/** autoHeight 時每列的高度：在 ChptChartFrame 裡配合外框加高或縮一點，其他地方就是 rowHeight */
const rowH = useFrameRows(props, {
  rowHeight: () => props.rowHeight,
  rows: () => items.value.length,
  extra: () => rowsTop.value + (props.showAxis ? AXIS_H : 0) + props.margin.bottom,
  enabled: () => props.autoHeight,
})

const rowsHeight = computed(() => {
  if (props.autoHeight) return items.value.length * rowH.value
  const chrome = props.margin.top + props.margin.bottom + referenceTop.value + (props.title ? TITLE_H : 0) + (props.showAxis ? AXIS_H : 0) + (othersOpen.value && items.value.length ? EXPAND_H : 0)
  return Math.max(0, effectiveHeight.value - chrome)
})

const svgHeight = computed(() => rowsTop.value + rowsHeight.value + (props.showAxis ? AXIS_H : 0) + props.margin.bottom)

const containerStyle = computed(() => {
  const height = props.autoHeight ? 'auto' : props.autoResize ? '100%' : `${props.height}px`
  return { width: props.autoResize ? '100%' : `${props.width}px`, height }
})

const labelPrefix = (i: number, item: RankItem) => (props.showRank && !item.isOthers ? `${i + 1}. ` : '')

/** 名稱欄寬：依最長的名稱，最多圖寬的 40% */
const labelColumn = computed(() => {
  if (props.labelWidth !== null) return props.labelWidth
  let max = 0
  items.value.forEach((it, i) => {
    max = Math.max(max, estimateTextWidth(labelPrefix(i, it) + it.label, 12))
  })
  return Math.min(Math.max(48, Math.ceil(max) + 12), Math.floor(effectiveWidth.value * 0.4))
})

/** 名稱文字的右緣 */
const labelRight = computed(() => props.margin.left + labelColumn.value - 8)

/** 數值文字要預留的寬度（長條末端外面；不夠放就被裁掉是最糟的情況） */
const valueSpace = computed(() => {
  if (!props.showValues) return { pos: 0, neg: 0 }
  let pos = 0
  let neg = 0
  items.value.forEach((it, i) => {
    const w = estimateTextWidth(valueTextOf(it, eventOf(it, i)), 12) + 8
    if (it.value < 0) neg = Math.max(neg, w)
    else pos = Math.max(pos, w)
  })
  return { pos, neg }
})

const domain = computed<[number, number]>(() => {
  if (props.valueDomain) return props.valueDomain
  let lo = 0
  let hi = 0
  for (const it of items.value) {
    lo = Math.min(lo, it.value)
    hi = Math.max(hi, it.value)
  }
  // 🔧 全部是 0（或沒有資料）時給一個範圍，比例尺才不會壞
  return lo === hi ? [0, 1] : [lo, hi]
})

const xScale = computed(() => {
  const left = props.margin.left + labelColumn.value + valueSpace.value.neg
  const right = effectiveWidth.value - props.margin.right - valueSpace.value.pos
  return d3.scaleLinear().domain(domain.value).range([left, Math.max(left, right)])
})

const baselineX = computed(() => xScale.value(Math.min(Math.max(0, domain.value[0]), domain.value[1])))

const highlightTarget = computed(() => {
  const k = props.highlightKey
  return k === null || k === undefined || k === '' ? null : String(k)
})

interface RowView {
  item: RankItem
  index: number
  bandY: number
  bandH: number
  cy: number
  path: string
  color: string
  dimmed: boolean
  selected: boolean
  /** 展開「其他」後、原本在「其他」裡的列 */
  extra: boolean
  labelText: string
  valueText: string
  valueX: number
  ariaLabel: string
}

const rows = computed<RowView[]>(() => {
  const n = items.value.length
  if (!n) return []
  const band = rowsHeight.value / n
  // 長條最粗 24px，而且上下至少留 2px 縫：細長條比塞滿的色塊好讀
  const thickness = Math.max(1, Math.min(props.barThickness, 24, band - 4))
  const xs = xScale.value
  const x0 = baselineX.value
  const hasHighlight = highlightTarget.value !== null && items.value.some((it) => it.key === highlightTarget.value)
  const anySelected = !hasHighlight && items.value.some((it) => selected.value.has(it.key))
  const l = i18n.value.horizontalBar
  const prefixes = items.value.map((item, i) => labelPrefix(i, item))
  const names = clipNames(items.value.map((item) => item.label), prefixes.map((p) => labelColumn.value - 12 - estimateTextWidth(p, 12)))
  return items.value.map((item, i) => {
    const ev = eventOf(item, i)
    const bandY = rowsTop.value + i * band
    const cy = bandY + band / 2
    const x1 = xs(Math.min(Math.max(item.value, domain.value[0]), domain.value[1]))
    const custom = props.customRenderers.barColor?.(item.datum, ev)
    const base = custom || (item.isOthers ? chartPalette.other : props.color || chartPalette.primary)
    const isSel = selected.value.has(item.key)
    const dimmed = hasHighlight ? item.key !== highlightTarget.value : anySelected && !isSel
    const valueText = valueTextOf(item, ev)
    const label = prefixes[i] + item.label
    return {
      item,
      index: i,
      bandY,
      bandH: band,
      cy,
      path: barPath(x0, x1, cy - thickness / 2, thickness),
      color: dimmed ? chartPalette.muted : base,
      dimmed,
      selected: isSel,
      extra: othersOpen.value && topNCount.value > 0 && i >= topNCount.value,
      labelText: prefixes[i] + names[i],
      valueText,
      valueX: item.value < 0 ? x1 - 6 : x1 + 6,
      ariaLabel: `${l.rowText(label, valueText)}${isSel ? l.separator + l.selectedMark : ''}`,
    }
  })
})

const axisTicks = computed(() => {
  const xs = xScale.value
  const [r0, r1] = xs.range()
  const count = Math.max(2, Math.floor((r1 - r0) / 80))
  const ticks = countTicks(xs.ticks(count), () => items.value.every((d) => Number.isInteger(d.value)))
  const short = ticksFormat(ticks, null, true)
  const full = ticksFormat(ticks, props.valueFormat)
  return ticks.map((v) => ({ value: v, x: xs(v), label: Math.abs(v) >= 1000 ? short(v) : full(v) }))
})

const referenceViews = computed(() =>
  props.referenceLines
    .filter((l) => Number.isFinite(l.value))
    .map((l) => ({
      x: xScale.value(Math.min(Math.max(l.value, domain.value[0]), domain.value[1])),
      label: l.label ?? fmt(l.value),
      color: l.color ?? chartTheme.textMuted,
    }))
)

const ariaSummary = computed(() => {
  const l = i18n.value
  const name = props.title || l.horizontalBar.title
  const first = items.value[0]
  if (!first) return l.chart.empty(name)
  return `${l.chart.titled(name, l.horizontalBar.summary(items.value.length, first.label, fmt(first.value)))}${focusable.value ? l.horizontalBar.keyHint : ''}`
})

// === 提示框 ===

const hoverKey = ref<string | null>(null)
/** 用鍵盤移到的：提示框對齊長條，不是游標 */
let atBar = false
const tooltipData = ref<HorizontalBarTooltip | null>(null)
const tooltipVisible = ref(false)

const tooltipLines = computed(() => {
  const t = tooltipData.value
  if (!t) return []
  if (props.customRenderers.tooltip) return props.customRenderers.tooltip(t.datum, t)
  const lines: string[] = []
  const l = i18n.value
  if (t.rank !== null) lines.push(l.horizontalBar.rank(t.rank))
  if (t.share !== null) lines.push(l.horizontalBar.share(fmtPercent(t.share)))
  if (t.isOthers) lines.push(l.chart.membersTotal(t.members.length))
  return lines
})

const vTip = useTooltipFit()
useKeepFocus()
const tooltipStyle = computed(() => {
  const t = tooltipData.value
  if (!t) return {}
  return tooltipPlacement(t.position.containerX, t.position.containerY, effectiveWidth.value, svgHeight.value)
})

const detailOf = (row: RowView) => ({ ...eventOf(row.item, row.index), valueText: row.valueText, color: row.color })
/** 長條末端：鍵盤移到時提示框的位置 */
const spotOf = (row: RowView) => ({ containerX: row.valueX, containerY: row.cy })
function showTooltip(row: RowView, x: number, y: number): void {
  tooltipData.value = { ...detailOf(row), position: { containerX: x, containerY: y } }
  tooltipVisible.value = true
}
// 🔧 資料更新時滑鼠沒動，提示框還是舊的數值與名次
useLiveTooltip(
  tooltipData,
  tooltipVisible,
  () => {
    const row = rows.value.find((r) => r.item.key === hoverKey.value)
    return row ? { ...detailOf(row), ...(atBar ? { position: spotOf(row) } : {}) } : null
  },
  clearHover
)

function enter(row: RowView, x: number, y: number): void {
  hoverKey.value = row.item.key
  showTooltip(row, x, y)
  emit('bar-hover', eventOf(row.item, row.index))
  if (tooltipData.value) emit('tooltip-show', tooltipData.value)
}

function pointerPosition(event: MouseEvent): { x: number; y: number } {
  const rect = containerRef.value?.getBoundingClientRect()
  return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) }
}

function onRowEnter(row: RowView, event: MouseEvent): void {
  const p = pointerPosition(event)
  atBar = false
  enter(row, p.x, p.y)
}

function onRowMove(row: RowView, event: MouseEvent): void {
  const p = pointerPosition(event)
  atBar = false
  if (hoverKey.value !== row.item.key) enter(row, p.x, p.y)
  else showTooltip(row, p.x, p.y)
}

/** 鍵盤聚焦：提示框放在長條末端（與滑鼠看到的一樣） */
function onRowFocus(row: RowView, event?: FocusEvent): void {
  rovingKey.value = row.item.key
  // 用滑鼠點的：提示框已經在游標旁邊，不要跳到長條末端
  if (event && !isKeyboardFocus(event)) return
  const at = spotOf(row)
  atBar = true
  enter(row, at.containerX, at.containerY)
}

function clearHover(): void {
  if (hoverKey.value === null) return
  hoverKey.value = null
  tooltipVisible.value = false
  emit('tooltip-hide')
}

// === 鍵盤、選取、展開「其他」 ===

const focusable = computed(() => props.enableTooltip || props.selectable !== 'none' || props.expandOthers)
const liveText = ref('')
const selected = ref(new Set(props.selectedKeys))
watch(
  () => props.selectedKeys,
  (keys) => {
    selected.value = new Set(keys)
  }
)
/** 可 Tab 進入的那一列（roving tabindex）：最後聚焦的，不在了就用第一列 */
const rovingKey = ref<string | null>(null)
const tabKey = computed(() => {
  const keys = items.value.map((it) => it.key)
  return rovingKey.value !== null && keys.includes(rovingKey.value) ? rovingKey.value : (keys[0] ?? null)
})

function toggleSelected(item: RankItem): void {
  const l = i18n.value.horizontalBar
  const was = selected.value.has(item.key)
  let next: Set<string>
  if (props.selectable === 'single') next = was ? new Set() : new Set([item.key])
  else {
    next = new Set(selected.value)
    if (was) next.delete(item.key)
    else next.add(item.key)
  }
  selected.value = next
  emit('update:selectedKeys', [...next])
  liveText.value = `${item.label}${l.separator}${was ? l.unselectedMark : l.selectedMark}`
}

function setOthersOpen(open: boolean): void {
  if (othersOpen.value === open) return
  const members = open ? (items.value.find((it) => it.isOthers)?.members ?? []) : []
  clearHover()
  othersOpen.value = open
  const l = i18n.value.horizontalBar
  liveText.value = open ? l.expandedText(members.length) : l.collapsedText(topNCount.value)
  emit('others-toggle', { expanded: open, members: members.map((m) => toRaw(m)) })
  // 展開：焦點留在第一個原本在「其他」裡的列；收合：回到「其他」
  rovingKey.value = open ? (items.value[topNCount.value]?.key ?? null) : '__others__'
  void nextTick(() => focusRow(tabKey.value, true))
}

function onRowClick(row: RowView): void {
  emit('bar-click', eventOf(row.item, row.index))
  if (props.expandOthers && row.item.isOthers && row.item.members.length) setOthersOpen(true)
  else if (props.selectable !== 'none' && !row.item.isOthers) toggleSelected(row.item)
}

/** 把焦點移到某一列（focus 事件會顯示提示框） */
function focusRow(key: string | null, onlyIfInside = false): void {
  if (key === null) return
  rovingKey.value = key
  // 展開 / 收合後：焦點原本就在圖內（鍵盤操作）才跟著搬
  if (onlyIfInside && !containerRef.value?.contains(document.activeElement)) return
  const el = [...(containerRef.value?.querySelectorAll<SVGGElement>('.hbc-row') ?? [])].find((g) => g.dataset.key === key)
  el?.focus()
  // 🔧 有些環境 focus 不會觸發事件：直接顯示
  if (!el || document.activeElement !== el) {
    const r = rows.value.find((x) => x.item.key === key)
    if (r) onRowFocus(r)
  }
}

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const list = rows.value
  if (!list.length || !focusable.value) return
  // 🔧 從有焦點的那一列走：提示框按 Esc 收起來、滑鼠停在別列上時，不會回到第一列
  const at = (event.target as Element).closest<SVGElement>('.hbc-row')?.dataset.key ?? hoverKey.value
  const cur = list.findIndex((r) => r.item.key === at)
  let next: number
  switch (event.key) {
    case 'ArrowDown':
      next = cur < 0 ? 0 : Math.min(list.length - 1, cur + 1)
      break
    case 'ArrowUp':
      next = cur < 0 ? 0 : Math.max(0, cur - 1)
      break
    case 'Home':
      next = 0
      break
    case 'End':
      next = list.length - 1
      break
    case 'Enter':
    case ' ':
      if (cur >= 0) {
        event.preventDefault()
        onRowClick(list[cur])
      }
      return
    case 'Escape':
      if (othersOpen.value) {
        event.preventDefault()
        setOthersOpen(false)
      } else if (hoverKey.value !== null) {
        event.preventDefault()
        clearHover()
      }
      return
    default:
      return
  }
  event.preventDefault()
  focusRow(list[next].item.key)
}

onMounted(() => {
  emit('chart-ready', { width: effectiveWidth.value, height: svgHeight.value })
})

defineExpose({ containerRef })
</script>

<style scoped>
.horizontal-bar-chart {
  position: relative;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
}

.hbc-title {
  height: 24px;
  line-height: 24px;
  padding: 0 8px;
}

.hbc-svg {
  display: block;
  overflow: visible;
}

.hbc-hit {
  fill: transparent;
}

.hbc-row {
  cursor: pointer;
  outline: none;
}

.hbc-row.is-hovered .hbc-hit,
.hbc-row:focus-visible .hbc-hit {
  fill: rgb(var(--t-surface-secondary));
}

.hbc-row.is-selected .hbc-bar {
  stroke: rgb(var(--t-content-primary));
  stroke-width: 1.5;
}

.hbc-row.is-selected .hbc-label {
  font-weight: 600;
}

.hbc-expand {
  display: flex;
  height: 24px;
  align-items: center;
  padding: 0 4px;
  font-size: 12px;
}

.hbc-row:focus-visible .hbc-bar {
  stroke: rgb(var(--t-stroke-focus));
  stroke-width: 2;
}

.hbc-label {
  font-size: 12px;
  fill: rgb(var(--t-content-primary));
}

.hbc-row.is-dimmed .hbc-label {
  fill: rgb(var(--t-content-tertiary));
}

/* 數值用文字色，不用長條的顏色（淺色長條的顏色當文字看不清楚） */
.hbc-value {
  font-size: 12px;
  /* 背景色的外框：壓在參考線上也看得清楚 */
  paint-order: stroke;
  stroke: rgb(var(--t-surface-primary));
  stroke-width: 3px;
  stroke-linejoin: round;
  font-variant-numeric: tabular-nums;
  fill: rgb(var(--t-content-secondary));
}

.hbc-row.is-hovered .hbc-value {
  fill: rgb(var(--t-content-primary));
  font-weight: 600;
}

.hbc-baseline {
  stroke: rgb(var(--t-stroke-medium));
  shape-rendering: crispEdges;
}

.hbc-grid {
  stroke: rgb(var(--t-stroke-light));
  shape-rendering: crispEdges;
}

.hbc-tick {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  fill: rgb(var(--t-content-tertiary));
}

.hbc-reference line {
  stroke-width: 1.5;
  stroke-dasharray: 4 3;
}

.hbc-reference text {
  font-size: 11px;
  fill: rgb(var(--t-content-secondary));
}
</style>
