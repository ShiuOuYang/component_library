<template>
  <div ref="containerRef" class="pie-chart" :style="containerStyle">
    <p v-if="title" class="pie-title text-sm font-semibold text-content-primary">{{ title }}</p>

    <!-- 展開「其他」後：返回上一層 -->
    <div v-if="drillStack.length" class="pie-drill" data-drill>
      <button
        type="button"
        class="rounded px-1 py-0.5 text-accent hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        data-export-ignore data-drill-back
        @click="drillUp"
      >
        <span aria-hidden="true">‹ </span>{{ i18n.pie.back }}
      </button>
      <span class="truncate text-content-secondary" :title="drillPath">{{ drillPath }}</span>
    </div>

    <!-- 有固定高度時填滿；容器沒有固定高度時，整張圖的高度就是 height -->
    <div class="pie-body" :class="legendPos === 'bottom' ? 'flex-col' : 'flex-row'" :style="{ flexBasis: `${bodyHeight(props.height)}px` }">
      <div class="pie-figure">
        <svg :width="diameter" :height="diameter" role="list" :aria-label="ariaSummary" @keydown="onKeydown">
          <g :transform="`translate(${diameter / 2}, ${diameter / 2})`">
            <g
              v-for="arc in arcs"
              :key="arc.slice.key"
              class="pie-slice"
              :class="{ 'is-active': activeKey === arc.slice.key, 'is-dimmed': arc.dimmed, 'is-selected': arc.selected }"
              :transform="activeKey === arc.slice.key || arc.selected ? arc.lift : undefined"
              role="listitem"
              :tabindex="focusable ? (arc.slice.key === tabKey ? 0 : -1) : undefined"
              :aria-label="arc.ariaLabel"
              :data-key="arc.slice.key"
              :data-selected="arc.selected ? '' : undefined"
              @mouseenter="onSliceEnter(arc, $event)"
              @mousemove="onSliceMove(arc, $event)"
              @mouseleave="clearHover"
              @focus="onSliceFocus(arc, $event)"
              @blur="clearHover"
              @click="onSliceClick(arc)"
            >
              <path class="pie-arc" :d="arc.d" :style="{ fill: arc.color }" />
              <text
                v-if="arc.labelText"
                class="pie-slice-label"
                :x="arc.labelX"
                :y="arc.labelY"
                text-anchor="middle"
                dominant-baseline="central"
                :style="{ fill: arc.textColor }"
              >{{ arc.labelText }}</text>
            </g>
          </g>
        </svg>

        <!-- 環圈中央：總數；滑過某一塊時換成那一塊 -->
        <div v-if="centerShown" class="pie-center" aria-hidden="true">
          <slot name="center" :total="visibleTotal" :active="activeEvent">
            <span class="pie-center-value">{{ centerValue }}</span>
            <span class="pie-center-label">{{ centerText }}</span>
          </slot>
        </div>

        <p v-if="!visibleSlices.length" class="absolute inset-0 flex items-center justify-center text-sm text-content-tertiary">
          {{ emptyText ?? i18n.chart.noData }}
        </p>
      </div>

      <!-- 圖例：顏色之外一定有名稱與數值（不能只靠顏色辨認） -->
      <ul
        v-if="legendPos !== 'none' && legendItems.length"
        class="pie-legend"
        :class="legendPos === 'bottom' ? 'is-bottom' : 'is-right'"
        :style="legendPos === 'right' ? { width: `${legend.width}px` } : undefined"
        :aria-label="i18n.chart.legend"
      >
        <li v-for="(item, i) in legendItems" :key="item.key" :style="legendPos === 'bottom' ? { minWidth: `${legend.items[i]}px` } : undefined">
          <button
            type="button"
            class="pie-legend-item focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus touch-target"
            :class="{ 'is-hidden': item.hidden, 'is-active': activeKey === item.key }"
            :aria-pressed="!item.hidden"
            :title="item.hidden ? i18n.chart.show(item.label) : i18n.chart.hide(item.label)"
            @click="toggleSlice(item.key)"
            @mouseenter="legendHover = item.key"
            @mouseleave="legendHover = null"
          >
            <span class="pie-swatch" :style="{ background: item.color }" aria-hidden="true"></span>
            <span class="pie-legend-label">{{ item.label }}</span>
            <span v-if="showLegendValues" class="pie-legend-value">
              <template v-if="legend.short">{{ item.percentText }}</template>
              <template v-else>{{ item.valueText }}<template v-if="item.percentText"> · {{ item.percentText }}</template></template>
            </span>
          </button>
        </li>
      </ul>
    </div>

    <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
      <!-- 環圈中央已經顯示滑過的那一塊：不再另外跳提示框蓋住它 -->
      <div
        v-if="tooltipVisible && tooltipData && enableTooltip && !centerShown"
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
          <span class="text-content-secondary">{{ fmtPercent(tooltipData.share) }}</span>
        </div>
        <div class="text-content-secondary">{{ tooltipData.label }}</div>
        <div v-for="line in tooltipLines" :key="line" class="text-content-tertiary">{{ line }}</div>
      </div>
    </slot>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, toRaw, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useKeepFocus } from './composables/useKeepFocus'
import { useLiveTooltip } from './composables/useLiveTooltip'
import { useHoverKey } from './composables/usePresent'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { estimateTextWidth, readableTextColor } from './utils/chartText'
import { resolveCanvasColor } from './utils/largeData'
import { preparePie, type PieSlice } from './utils/pie'
import { isKeyboardFocus } from './utils/keyboardFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { numberText } from './utils/numberText'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { maxOf } from './utils/extent'

/**
 * PieChart —— 圓餅圖／環圈圖（佔比）
 *
 * - innerRadiusRatio 0 是圓餅、預設 0.6 是環圈，中央顯示總數（滑過某一塊時換成那一塊）
 * - 一眼看佔比用：最多 maxSlices 塊（預設 6），其餘最小的幾塊併成「其他」
 * - 顏色跟著項目走（依資料順序），不跟大小排名：隱藏某一塊、數值變動，其他塊不會換色
 * - 圖例一定有名稱、數值與百分比；點圖例隱藏／顯示（可 v-model:hidden-keys）
 * - 只在夠大的扇形上標百分比；值要比較接近時，請改用水平長條圖
 * - 鍵盤：Tab 進入後方向鍵順著圓周切換扇形、Home / End 跳到第一塊 / 最後一塊、Enter 等同點擊、Esc 關閉或返回
 * - selectable 可點選扇形（單選或複選，v-model:selected-keys），選取的扇形突出、其他變淡，中央顯示選取合計
 * - drillOthers 時點「其他」展開它包含的項目，上方出現返回按鈕
 */

/** 扇形事件的 payload */
export interface PieSliceEvent {
  /** 原始資料；「其他」為 null */
  datum: Record<string, unknown> | null
  key: string
  label: string
  value: number
  /** 佔目前顯示中總數的比例（0～1） */
  share: number
  isOthers: boolean
  members: Record<string, unknown>[]
}

export interface PieTooltip extends PieSliceEvent {
  valueText: string
  color: string
  position: { containerX: number; containerY: number }
}

type Row = Record<string, unknown>

interface PieChartProps {
  // === 基礎配置 ===
  width?: number
  height?: number
  /** 跟著容器大小調整（容器需有高度） */
  autoResize?: boolean
  debounceDelay?: number
  margin?: { top: number; right: number; bottom: number; left: number }

  // === 數據配置 ===
  data: Row[]

  // === 欄位映射（支援任意資料結構）===
  labelField?: string
  valueField?: string
  /** 資料鍵的欄位（hiddenKeys、colorMap、事件的 key）；沒有時用名稱 */
  keyField?: string
  keyFn?: ((datum: Row, index: number) => string) | null

  // === 分組配置 ===
  /** 最多幾塊（含「其他」）；超過時最小的幾塊併成「其他」 */
  maxSlices?: number
  othersLabel?: string
  /** 'desc'：從 12 點鐘方向起由大到小；'none'：照資料順序 */
  sort?: 'desc' | 'none'

  // === 色階配置 ===
  /** 類別色（依資料順序取用，不循環）；未指定時用 8 色預設色 */
  colors?: string[] | null
  /** 指定某些項目的顏色（鍵 → 顏色），優先於 colors */
  colorMap?: Record<string, string> | null

  // === 元素樣式配置 ===
  /** 內半徑比例：0 為圓餅，0.6 為環圈 */
  innerRadiusRatio?: number
  /** 扇形之間的縫（px） */
  gap?: number

  // === 視覺配置 ===
  title?: string
  /** 扇形上的文字：百分比、數值或不顯示（只在夠大的扇形上標） */
  sliceLabel?: 'percent' | 'value' | 'none'
  /** 圖例位置；right 放不下（圓會小於 120px）時自動改放下方 */
  legendPosition?: 'right' | 'bottom' | 'none'
  /** 右側圖例的寬度 */
  legendWidth?: number
  /** 圖例顯示數值與百分比 */
  showLegendValues?: boolean
  /** 環圈中央顯示總數 */
  showCenter?: boolean
  /** 中央總數下方的文字 */
  centerLabel?: string
  valueFormat?: ((value: number) => string) | null
  emptyText?: string

  // === 互動配置 ===
  enableTooltip?: boolean
  /** 隱藏的項目（可 v-model:hidden-keys） */
  hiddenKeys?: string[]
  /** 強調某一塊（突出並讓其他塊變淡） */
  highlightKey?: string | number | null
  /** 點選扇形：none 不選取、single 單選、multiple 複選 */
  selectable?: 'none' | 'single' | 'multiple'
  /** 選取的項目鍵（可 v-model:selected-keys） */
  selectedKeys?: string[]
  /** 點「其他」時展開它包含的項目 */
  drillOthers?: boolean

  // === 企業級擴展點 ===
  customRenderers?: {
    /** 自訂扇形顏色（回傳 null 用預設） */
    sliceColor?: (datum: Row | null, slice: PieSliceEvent) => string | null | undefined
    /** 自訂提示框內容（每行一個字串，數值與名稱之下） */
    tooltip?: (datum: Row | null, slice: PieSliceEvent) => string[]
  }
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const props = withDefaults(defineProps<PieChartProps>(), {
  width: 480,
  height: 280,
  autoResize: false,
  debounceDelay: 150,
  margin: () => ({ top: 8, right: 8, bottom: 8, left: 8 }),
  labelField: 'label',
  valueField: 'value',
  keyField: 'id',
  keyFn: null,
  maxSlices: 6,
  othersLabel: undefined,
  sort: 'desc',
  colors: null,
  colorMap: null,
  innerRadiusRatio: 0.6,
  gap: 2,
  title: '',
  sliceLabel: 'percent',
  legendPosition: 'right',
  legendWidth: 200,
  showLegendValues: true,
  showCenter: true,
  centerLabel: undefined,
  valueFormat: null,
  emptyText: undefined,
  enableTooltip: true,
  hiddenKeys: () => [],
  highlightKey: null,
  selectable: 'none',
  selectedKeys: () => [],
  drillOthers: false,
  customRenderers: () => ({}),
})

const emit = defineEmits<{
  'chart-ready': [payload: { width: number; height: number }]
  'chart-resize': [payload: { width: number; height: number }]
  'slice-hover': [payload: PieSliceEvent]
  'slice-click': [payload: PieSliceEvent]
  'tooltip-show': [payload: PieTooltip]
  'tooltip-hide': []
  'legend-toggle': [payload: { key: string; hidden: boolean }]
  'update:hiddenKeys': [value: string[]]
  'update:selectedKeys': [value: string[]]
  'drill-change': [payload: { path: string[]; slice: PieSliceEvent | null }]
}>()

const containerRef = ref<HTMLDivElement | null>(null)
const inner = useAutoResize(containerRef, props, () => emit('chart-resize', { width: effectiveWidth.value, height: effectiveHeight.value }))
useTouchHover(containerRef, {
  clear: () => {
    clearHover()
    legendHover.value = null
  },
  marks: '.pie-slice',
})
// 🔧 量到的是內容區，不含 padding（margin），要加回來才是整張圖的大小；
//    少加的話圓會小一圈，容器沒有固定高度時還會越縮越小直到消失
const effectiveWidth = computed(() => inner.effectiveWidth.value + (props.autoResize ? props.margin.left + props.margin.right : 0))
const effectiveHeight = computed(() => inner.effectiveHeight.value + (props.autoResize ? props.margin.top + props.margin.bottom : 0))

// === 資料 ===

const prepare = (rows: Row[]) =>
  preparePie(rows, {
    labelField: props.labelField,
    valueField: props.valueField,
    keyField: props.keyField,
    keyFn: props.keyFn,
    maxSlices: props.maxSlices,
    othersLabel: props.othersLabel ?? i18n.value.chart.others,
    sort: props.sort,
  })

/** 展開了幾層「其他」 */
const drillDepth = ref(0)
/**
 * 展開中的「其他」（由外而內），每次由現在的資料算出來。
 * 🔧 原本資料一更新就跳回最外層：定時更新的看板上，展開後看沒幾秒就被關掉
 */
const drillStack = computed<PieSlice[]>(() => {
  const stack: PieSlice[] = []
  let rows = props.data ?? []
  while (stack.length < drillDepth.value) {
    const others = prepare(rows).slices.find((s) => s.isOthers)
    if (!others) break
    stack.push(others)
    rows = others.members
  }
  return stack
})
const sourceRows = computed<Row[]>(() => drillStack.value[drillStack.value.length - 1]?.members ?? props.data ?? [])

const prepared = computed(() => prepare(sourceRows.value))
const slices = computed<PieSlice[]>(() => prepared.value.slices)

const hidden = ref(new Set(props.hiddenKeys))
watch(
  () => props.hiddenKeys,
  (keys) => {
    hidden.value = new Set(keys)
  }
)

const visibleSlices = computed(() => slices.value.filter((s) => !hidden.value.has(s.key)))
const visibleTotal = computed(() => visibleSlices.value.reduce((sum, s) => sum + s.value, 0))

const selected = ref(new Set(props.selectedKeys))
watch(
  () => props.selectedKeys,
  (keys) => {
    selected.value = new Set(keys)
  }
)
const selectedVisible = computed(() => visibleSlices.value.filter((s) => selected.value.has(s.key)))

const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 6, 0, 6))
const percentFormat = d3.format('.1%')
const fmtPercent = (v: number) => percentFormat(v)

/** 事件送出原始物件（不是 Vue 的響應式代理），呼叫端才能用 === 比對自己的資料 */
function eventOf(s: PieSlice): PieSliceEvent {
  return {
    datum: s.datum ? toRaw(s.datum) : null,
    key: s.key,
    label: s.label,
    value: s.value,
    share: visibleTotal.value > 0 && !hidden.value.has(s.key) ? s.value / visibleTotal.value : 0,
    isOthers: s.isOthers,
    members: s.members.map((m) => toRaw(m)),
  }
}

/** 顏色：colorMap > 自訂 > 類別色（依資料順序）；「其他」用中性灰 */
function colorOf(s: PieSlice): string {
  const mapped = props.colorMap?.[s.key]
  if (mapped) return mapped
  const custom = props.customRenderers.sliceColor?.(s.datum, eventOf(s))
  if (custom) return custom
  if (s.isOthers) return chartPalette.other
  const palette = props.colors?.length ? props.colors : chartPalette.categorical
  return palette[s.colorIndex] ?? chartPalette.other
}

// === 版面 ===

const TITLE_H = 24
const DRILL_H = 24
const isDonut = computed(() => props.innerRadiusRatio > 0)
const centerShown = computed(() => isDonut.value && props.showCenter && visibleSlices.value.length > 0)

/** 整張圖這麼高時，標題與返回列以外留給圓和圖例的高度 */
const bodyHeight = (total: number) =>
  total - props.margin.top - props.margin.bottom - (props.title ? TITLE_H : 0) - (drillStack.value.length ? DRILL_H : 0)

/** 圖例與圓的間隔（.pie-body 的 gap） */
const LEGEND_GAP = 16
/** 圖例項目左右的間隔、一行的高度（.pie-legend 的 gap、項目 22 + 2） */
const ITEM_GAP = 16
const ITEM_H = 24

interface LegendPlan {
  position: 'right' | 'bottom' | 'none'
  /** 右側圖例的寬度 */
  width: number
  /** 下方圖例每一項的寬度 */
  items: number[]
  /** 只寫百分比，不寫數值 */
  short: boolean
  /** 這樣放時圓的直徑 */
  diameter: number
}

/** 每一項要多寬：色塊、名稱、數值。百分比一律抓最寬的 100.0%，點圖例隱藏某一項時才不會重排 */
function legendItemWidths(short: boolean): number[] {
  return slices.value.map((s) => {
    const value = !props.showLegendValues ? '' : short ? '100.0%' : `${fmt(s.value)} · 100.0%`
    return Math.ceil(26 + estimateTextWidth(s.label, 12) + (value ? 8 + estimateTextWidth(value, 12) : 0))
  })
}

/**
 * 🔧 圖例怎麼放，圓才不會太小（窄螢幕）：先照指定的位置與寬度；圓不到 160px 時改挑圓最大的 ——
 * 右側縮到內容的寬度，或放下方；還是不到 120px 就只寫百分比（數值在提示框與中央）
 */
const legend = computed<LegendPlan>(() => {
  const w = effectiveWidth.value - props.margin.left - props.margin.right
  const h = bodyHeight(effectiveHeight.value)
  const size = (width: number, height: number) => Math.max(0, Math.floor(Math.min(width, height)))
  if (props.legendPosition === 'none' || !slices.value.length) return { position: props.legendPosition, width: 0, items: [], short: false, diameter: size(w, h) }

  const right = (width: number, short: boolean): LegendPlan => ({ position: 'right', width, items: [], short, diameter: size(w - width - LEGEND_GAP, h) })
  const bottom = (wanted: number[], short: boolean): LegendPlan => {
    // 名稱很長的項目最多佔滿一行（名稱用「…」截短）
    const items = wanted.map((it) => Math.min(it, Math.max(0, w)))
    // 照 flex-wrap 的規則排，算出要幾行
    let rows = 1
    let x = 0
    for (const it of items) {
      if (x && x + ITEM_GAP + it > w) {
        rows++
        x = 0
      }
      x += (x ? ITEM_GAP : 0) + it
    }
    return { position: 'bottom', width: w, items, short, diameter: size(w, h - rows * ITEM_H - LEGEND_GAP) }
  }
  const plansOf = (short: boolean): LegendPlan[] => {
    const items = legendItemWidths(short)
    const below = bottom(items, short)
    return props.legendPosition === 'bottom' ? [below] : [right(Math.min(props.legendWidth, maxOf(items)), short), below]
  }
  const largest = (plans: LegendPlan[]) => plans.reduce((a, b) => (b.diameter > a.diameter ? b : a))

  const asked = props.legendPosition === 'bottom' ? plansOf(false)[0] : right(props.legendWidth, false)
  if (asked.diameter >= 160) return asked
  const full = plansOf(false)
  const best = full.find((p) => p.diameter >= 160) ?? largest([asked, ...full])
  return best.diameter >= 120 || !props.showLegendValues ? best : largest([best, ...plansOf(true)])
})
const legendPos = computed(() => legend.value.position)
const diameter = computed(() => legend.value.diameter)

const containerStyle = computed(() => {
  const m = props.margin
  return {
    width: props.autoResize ? '100%' : `${props.width}px`,
    height: props.autoResize ? '100%' : `${props.height}px`,
    padding: `${m.top}px ${m.right}px ${m.bottom}px ${m.left}px`,
  }
})

// === 扇形 ===

/** 滑過或聚焦中的那一塊 */
const hoverKey = ref<string | null>(null)
/** 滑過圖例的那一項 */
const legendHover = useHoverKey(() => slices.value.map((s) => s.key))

const highlightTarget = computed(() => {
  const k = props.highlightKey
  return k === null || k === undefined || k === '' ? null : String(k)
})

const activeKey = computed(() => hoverKey.value ?? legendHover.value ?? highlightTarget.value)

interface ArcView {
  slice: PieSlice
  d: string
  color: string
  textColor: string
  labelText: string
  labelX: number
  labelY: number
  /** 突出時的位移 */
  lift: string
  dimmed: boolean
  selected: boolean
  ariaLabel: string
  centroid: [number, number]
}

const arcs = computed<ArcView[]>(() => {
  const outer = diameter.value / 2 - 6 // 留給突出的空間
  if (outer <= 0 || !visibleSlices.value.length) return []
  const inner = outer * Math.min(0.9, Math.max(0, props.innerRadiusRatio))
  const single = visibleSlices.value.length === 1
  // 🔧 縫用固定寬度（padRadius × padAngle = gap px），內外圈的縫一樣寬；只有一塊時不留縫
  const padAngle = single ? 0 : props.gap / outer
  const pie = d3
    .pie<PieSlice>()
    .sort(null)
    .value((s) => s.value)
    .padAngle(padAngle)
  const arc = d3.arc<d3.PieArcDatum<PieSlice>>().innerRadius(inner).outerRadius(outer).padRadius(outer).cornerRadius(single ? 0 : 2)
  const labelArc = d3.arc<d3.PieArcDatum<PieSlice>>().innerRadius(inner === 0 ? outer * 0.6 : (inner + outer) / 2).outerRadius(inner === 0 ? outer * 0.6 : (inner + outer) / 2)
  const thickness = outer - inner
  const target = activeKey.value
  const anySelected = selectedVisible.value.length > 0
  const l = i18n.value.pie
  const shapes = pie(visibleSlices.value)
  /** 只在放得下的扇形上標：弧長夠寬、環夠厚 */
  const wideEnough = (p: d3.PieArcDatum<PieSlice>, text: string) =>
    (p.endAngle - p.startAngle) * (inner === 0 ? outer * 0.6 : (inner + outer) / 2) >= estimateTextWidth(text, 11) + 8 && (inner === 0 || thickness >= 18)
  /** 橫排的文字整個在環裡：左右兩側的扇形，文字的寬要小於環的厚度 */
  const inside = (p: d3.PieArcDatum<PieSlice>, text: string) => {
    if (inner === 0) return true
    const [cx, cy] = labelArc.centroid(p).map(Math.abs)
    const w = estimateTextWidth(text, 11) / 2
    // 字寬是估的：差 1px 以內算放得下
    return Math.hypot(Math.max(0, cx - w), Math.max(0, cy - 5)) >= inner - 1 && Math.hypot(cx + w, cy + 5) <= outer + 1
  }
  const share = (p: d3.PieArcDatum<PieSlice>) => eventOf(p.data).share
  // 環太薄、一位小數有一塊放不下時，全部改用整數（同一張圖的寫法一致）
  const short = props.sliceLabel === 'percent' && shapes.some((p) => wideEnough(p, fmtPercent(share(p))) && !inside(p, fmtPercent(share(p))))
  return shapes.map((p) => {
    const s = p.data
    const ev = eventOf(s)
    const color = colorOf(s)
    const [lx, ly] = labelArc.centroid(p)
    const mid = (p.startAngle + p.endAngle) / 2
    let labelText = ''
    if (props.sliceLabel !== 'none') {
      const text = props.sliceLabel === 'value' ? fmt(s.value) : short ? d3.format('.0%')(ev.share) : fmtPercent(ev.share)
      if (wideEnough(p, text) && inside(p, text)) labelText = text
    }
    return {
      slice: s,
      d: arc(p) ?? '',
      color,
      textColor: textColorFor(color),
      labelText,
      labelX: lx,
      labelY: ly,
      lift: `translate(${Math.sin(mid) * 4}, ${-Math.cos(mid) * 4})`,
      dimmed: target !== null ? target !== s.key : anySelected && !selected.value.has(s.key),
      selected: selected.value.has(s.key),
      ariaLabel: `${l.sliceText(s.label, fmt(s.value), fmtPercent(ev.share))}${selected.value.has(s.key) ? l.separator + l.selectedMark : ''}`,
      centroid: arc.centroid(p) as [number, number],
    }
  })
})

/** 扇形上的文字色：依底色亮度選白或深色（CSS 變數要先解開） */
function textColorFor(color: string): string {
  const resolved = color.includes('var(') ? resolveCanvasColor(color, containerRef.value) : color
  return readableTextColor(resolved)
}

const legendItems = computed(() =>
  slices.value.map((s) => {
    const ev = eventOf(s)
    const isHidden = hidden.value.has(s.key)
    return {
      key: s.key,
      label: s.label,
      color: colorOf(s),
      hidden: isHidden,
      valueText: fmt(s.value),
      percentText: isHidden ? '' : fmtPercent(ev.share),
    }
  })
)

function toggleSlice(key: string): void {
  const next = new Set(hidden.value)
  const nowHidden = !next.has(key)
  if (nowHidden) next.add(key)
  else next.delete(key)
  hidden.value = next
  clearHover()
  emit('legend-toggle', { key, hidden: nowHidden })
  emit('update:hiddenKeys', [...next])
}

// === 中央文字 ===

const activeEvent = computed<PieSliceEvent | null>(() => {
  const key = activeKey.value
  const s = key === null ? undefined : visibleSlices.value.find((x) => x.key === key)
  return s ? eventOf(s) : null
})

const selectedSum = computed(() => selectedVisible.value.reduce((sum, s) => sum + s.value, 0))
const centerValue = computed(() => {
  if (activeEvent.value) return fmt(activeEvent.value.value)
  if (selectedVisible.value.length) return fmt(selectedSum.value)
  return fmt(visibleTotal.value)
})
const centerText = computed(() => {
  if (activeEvent.value) return `${activeEvent.value.label} · ${fmtPercent(activeEvent.value.share)}`
  if (selectedVisible.value.length) {
    const share = visibleTotal.value > 0 ? selectedSum.value / visibleTotal.value : 0
    return `${i18n.value.pie.selectedCount(selectedVisible.value.length)} · ${fmtPercent(share)}`
  }
  return props.centerLabel ?? i18n.value.chart.total
})

const ariaSummary = computed(() => {
  const l = i18n.value
  const name = props.title || l.pie.title
  const parts = visibleSlices.value.map((s) => `${s.label} ${fmtPercent(eventOf(s).share)}`)
  if (!parts.length) return l.chart.empty(name)
  return `${l.chart.titled(name, parts.join(l.chart.listSeparator))}${focusable.value ? l.pie.keyHint : ''}`
})

// === 提示框 ===

const tooltipData = ref<PieTooltip | null>(null)
const tooltipVisible = ref(false)
/** 用鍵盤移到的：提示框對齊扇形，不是游標 */
let atSlice = false

const tooltipLines = computed(() => {
  const t = tooltipData.value
  if (!t) return []
  if (props.customRenderers.tooltip) return props.customRenderers.tooltip(t.datum, t)
  return t.isOthers ? [i18n.value.chart.membersTotal(t.members.length)] : []
})

const vTip = useTooltipFit()
useKeepFocus()
const tooltipStyle = computed(() => {
  const t = tooltipData.value
  if (!t) return {}
  return tooltipPlacement(t.position.containerX, t.position.containerY, effectiveWidth.value, effectiveHeight.value)
})

const detailOf = (a: ArcView) => ({ ...eventOf(a.slice), valueText: fmt(a.slice.value), color: a.color })
/** 扇形中心：鍵盤移到時提示框的位置 */
function spotOf(a: ArcView): { containerX: number; containerY: number } {
  const left = props.margin.left + diameter.value / 2
  const top = props.margin.top + (props.title ? TITLE_H : 0) + (drillStack.value.length ? DRILL_H : 0) + diameter.value / 2
  return { containerX: left + a.centroid[0], containerY: top + a.centroid[1] }
}
function showTooltip(a: ArcView, x: number, y: number): void {
  tooltipData.value = { ...detailOf(a), position: { containerX: x, containerY: y } }
  tooltipVisible.value = true
}
// 🔧 資料更新時滑鼠沒動，提示框還是舊的數值與佔比
useLiveTooltip(
  tooltipData,
  tooltipVisible,
  () => {
    const a = arcs.value.find((x) => x.slice.key === hoverKey.value)
    return a ? { ...detailOf(a), ...(atSlice ? { position: spotOf(a) } : {}) } : null
  },
  clearHover
)

function enter(a: ArcView, x: number, y: number): void {
  hoverKey.value = a.slice.key
  showTooltip(a, x, y)
  emit('slice-hover', eventOf(a.slice))
  if (tooltipData.value) emit('tooltip-show', tooltipData.value)
}

function pointerPosition(event: MouseEvent): { x: number; y: number } {
  const rect = containerRef.value?.getBoundingClientRect()
  return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) }
}

function onSliceEnter(a: ArcView, event: MouseEvent): void {
  const p = pointerPosition(event)
  atSlice = false
  enter(a, p.x, p.y)
}

function onSliceMove(a: ArcView, event: MouseEvent): void {
  const p = pointerPosition(event)
  atSlice = false
  if (hoverKey.value !== a.slice.key) enter(a, p.x, p.y)
  else showTooltip(a, p.x, p.y)
}

/** 鍵盤聚焦：提示框放在扇形中心（與滑鼠看到的一樣） */
function onSliceFocus(a: ArcView, event?: FocusEvent): void {
  rovingKey.value = a.slice.key
  // 用滑鼠點的：提示框已經在游標旁邊，不要跳到扇形中央
  if (event && !isKeyboardFocus(event)) return
  const at = spotOf(a)
  atSlice = true
  enter(a, at.containerX, at.containerY)
}

function clearHover(): void {
  if (hoverKey.value === null) return
  hoverKey.value = null
  tooltipVisible.value = false
  emit('tooltip-hide')
}

// === 鍵盤、選取、展開「其他」 ===

const focusable = computed(() => props.enableTooltip || props.selectable !== 'none' || props.drillOthers)
const liveText = ref('')
/** 可 Tab 進入的那一塊（roving tabindex）：最後聚焦的，不在了就用第一塊 */
const rovingKey = ref<string | null>(null)
const tabKey = computed(() => {
  const keys = arcs.value.map((a) => a.slice.key)
  return rovingKey.value !== null && keys.includes(rovingKey.value) ? rovingKey.value : (keys[0] ?? null)
})

function setSelection(next: Set<string>): void {
  selected.value = next
  emit('update:selectedKeys', [...next])
}

function toggleSelected(s: PieSlice): void {
  const l = i18n.value.pie
  const was = selected.value.has(s.key)
  if (props.selectable === 'single') setSelection(was ? new Set() : new Set([s.key]))
  else {
    const next = new Set(selected.value)
    if (was) next.delete(s.key)
    else next.add(s.key)
    setSelection(next)
  }
  liveText.value = `${s.label}${l.separator}${was ? l.unselectedMark : l.selectedMark}`
}

const drillPath = computed(() => drillStack.value.map((s) => s.label).join(' › '))

// 更新後沒有「其他」了（種類變少）：回到還在的那一層（先清空、還沒填回來時不算）
watch(drillStack, (stack) => {
  if (stack.length === drillDepth.value || !props.data?.length) return
  drillDepth.value = stack.length
  clearHover()
  emit('drill-change', { path: stack.map((x) => x.label), slice: null })
})

function drillInto(s: PieSlice): void {
  clearHover()
  // 佔比是在原本這一層的佔比：要在展開前算
  const slice = eventOf(s)
  drillDepth.value = drillStack.value.length + 1
  rovingKey.value = null
  liveText.value = i18n.value.pie.drillText(s.label, s.members.length)
  emit('drill-change', { path: drillStack.value.map((x) => x.label), slice })
  void nextTick(() => focusSlice(tabKey.value))
}

function drillUp(): void {
  if (!drillStack.value.length) return
  clearHover()
  const left = drillStack.value[drillStack.value.length - 1]
  drillDepth.value = drillStack.value.length - 1
  rovingKey.value = left.key
  const label = drillStack.value.length ? drillPath.value : props.title || i18n.value.pie.title
  liveText.value = i18n.value.pie.backText(label)
  emit('drill-change', { path: drillStack.value.map((x) => x.label), slice: null })
  void nextTick(() => focusSlice(tabKey.value))
}

function onSliceClick(a: ArcView): void {
  emit('slice-click', eventOf(a.slice))
  if (props.drillOthers && a.slice.isOthers && a.slice.members.length) drillInto(a.slice)
  else if (props.selectable !== 'none') toggleSelected(a.slice)
}

/** 把焦點移到某一塊（focus 事件會顯示它的數值） */
function focusSlice(key: string | null): void {
  if (key === null) return
  rovingKey.value = key
  const el = [...(containerRef.value?.querySelectorAll<SVGGElement>('.pie-slice') ?? [])].find((g) => g.dataset.key === key)
  el?.focus()
  // 🔧 有些環境（或元素還沒掛上）focus 不會觸發事件：直接顯示
  if (!el || document.activeElement !== el) {
    const a = arcs.value.find((x) => x.slice.key === key)
    if (a) onSliceFocus(a)
  }
}

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const list = arcs.value
  if (!list.length || !focusable.value) return
  // 🔧 從有焦點的那一塊走：提示框按 Esc 收起來、滑鼠停在別塊上時，不會回到第一塊
  const at = (event.target as Element).closest<SVGElement>('.pie-slice')?.dataset.key ?? hoverKey.value
  const cur = list.findIndex((a) => a.slice.key === at)
  let next: number
  switch (event.key) {
    case 'ArrowRight':
    case 'ArrowDown':
      next = cur < 0 ? 0 : (cur + 1) % list.length
      break
    case 'ArrowLeft':
    case 'ArrowUp':
      next = cur < 0 ? list.length - 1 : (cur - 1 + list.length) % list.length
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
        onSliceClick(list[cur])
      }
      return
    case 'Escape':
      if (drillStack.value.length) {
        event.preventDefault()
        drillUp()
      } else if (hoverKey.value !== null) {
        event.preventDefault()
        clearHover()
      }
      return
    default:
      return
  }
  event.preventDefault()
  focusSlice(list[next].slice.key)
}

onMounted(() => {
  emit('chart-ready', { width: effectiveWidth.value, height: effectiveHeight.value })
})

defineExpose({ containerRef })
</script>

<style scoped>
.pie-chart {
  position: relative;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
}

.pie-title {
  height: 24px;
  line-height: 24px;
}

.pie-body {
  display: flex;
  flex: 1 1 0%;
  min-height: 0;
  align-items: center;
  justify-content: center;
  gap: 16px;
}

.pie-figure {
  position: relative;
  /* 大小由 svg 撐；可以縮，放在 grid / flex 裡時格子才不會被圖目前的寬度撐住 */
  flex: 0 1 auto;
}

.pie-figure svg {
  display: block;
  overflow: visible;
}

.pie-slice {
  cursor: pointer;
  outline: none;
  transition: opacity 0.15s ease;
}

.pie-slice.is-dimmed {
  opacity: 0.35;
}

.pie-slice:focus-visible .pie-arc {
  stroke: rgb(var(--t-stroke-focus));
  stroke-width: 2;
}

.pie-slice.is-selected .pie-arc {
  stroke: rgb(var(--t-content-primary));
  stroke-width: 1.5;
}

.pie-drill {
  display: flex;
  height: 24px;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}

.pie-slice-label {
  font-size: 11px;
  font-weight: 600;
  pointer-events: none;
}

.pie-center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  text-align: center;
  padding: 0 20%;
}

.pie-center-value {
  font-size: 20px;
  font-weight: 600;
  line-height: 1.2;
  color: rgb(var(--t-content-primary));
}

.pie-center-label {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: rgb(var(--t-content-secondary));
}

.pie-legend {
  display: flex;
  gap: 2px 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.pie-legend.is-right {
  flex: none;
  flex-direction: column;
  max-height: 100%;
  overflow-y: auto;
}

.pie-legend.is-bottom {
  width: 100%;
  flex-wrap: wrap;
  justify-content: center;
}

.pie-legend.is-bottom li {
  max-width: 100%;
}

.pie-legend.is-bottom .pie-legend-item {
  width: auto;
  max-width: 100%;
}

.pie-legend-item {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 8px;
  border-radius: 4px;
  padding: 2px 4px;
  font-size: 12px;
  text-align: left;
}

.pie-legend-item.is-active {
  background: rgb(var(--t-surface-secondary));
}
@media (hover: hover) and (pointer: fine) {
  .pie-legend-item:hover {
    background: rgb(var(--t-surface-secondary));
  }
}

.pie-swatch {
  width: 10px;
  height: 10px;
  flex: none;
  border-radius: 2px;
}

.pie-legend-label {
  min-width: 0;
  flex: 1 1 auto;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: rgb(var(--t-content-primary));
}

.pie-legend-value {
  flex: none;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--t-content-secondary));
}

.pie-legend-item.is-hidden .pie-swatch {
  opacity: 0.3;
}

.pie-legend-item.is-hidden .pie-legend-label,
.pie-legend-item.is-hidden .pie-legend-value {
  color: rgb(var(--t-content-tertiary));
  text-decoration: line-through;
}
</style>
