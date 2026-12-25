<template>
  <div ref="containerRef" class="waterfall-chart" :style="containerStyle">
    <div v-if="title || showLegend" ref="headRef" class="wfc-head" :style="{ minHeight: `${HEAD_H}px` }">
      <p v-if="title" class="wfc-title text-sm font-semibold text-content-primary">{{ title }}</p>
      <!-- 圖例：增減的顏色配上 ▲▼ 與文字，不只靠顏色 -->
      <ul v-if="showLegend" class="wfc-legend" :aria-label="i18n.chart.legend">
        <li v-for="l in legendItems" :key="l.kind">
          <span class="wfc-swatch" :style="{ background: l.color }" aria-hidden="true"></span>{{ l.icon }} {{ l.label }}
        </li>
      </ul>
    </div>
    <!-- 區間選取：這一段的增減合計（開啟 selectable 時固定保留這一列的高度，選取時圖不跳動） -->
    <div v-if="selectable" ref="rangeRowRef" class="wfc-range-row" :style="{ minHeight: `${RANGE_MIN_H}px` }">
      <p v-if="rangeInfo" class="wfc-range-summary text-xs leading-4 tabular-nums text-content-secondary" data-range-summary>
        <span>{{ rangeText }}</span>
        <button
          type="button"
          class="ml-1 rounded px-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
          data-export-ignore data-clear-range
          @click="setRange(null)"
        >{{ i18n.waterfall.clear }}</button>
      </p>
    </div>

    <svg
      class="wfc-svg"
      :width="effectiveWidth"
      :height="svgHeight"
      role="img"
      tabindex="0"
      :aria-label="ariaSummary"
      @keydown="onKeydown"
      @blur="clearHover"
    >
      <g :transform="`translate(${plotLeft}, ${topPad})`">
        <g class="wfc-axis" aria-hidden="true">
          <g v-for="t in yTicks" :key="t.value">
            <line class="wfc-grid" :x1="0" :x2="plotWidth" :y1="t.y" :y2="t.y" />
            <text class="wfc-tick" :x="-8" :y="t.y" text-anchor="end" dominant-baseline="central">{{ t.label }}</text>
          </g>
          <line class="wfc-zero" :x1="0" :x2="plotWidth" :y1="zeroY" :y2="zeroY" />
        </g>

        <!-- 選取的區間打底 -->
        <rect
          v-if="rangeBand"
          class="wfc-range"
          :x="rangeBand.x"
          :y="0"
          :width="rangeBand.w"
          :height="plotHeight"
          aria-hidden="true"
          data-range-band
        />

        <!-- 連接線：前一根的結束接到下一根的開始 -->
        <g v-if="showConnectors" class="wfc-connectors" aria-hidden="true">
          <line v-for="c in connectors" :key="c.key" :x1="c.x1" :x2="c.x2" :y1="c.y" :y2="c.y" />
        </g>

        <g
          v-for="b in barViews"
          :key="b.item.key"
          class="wfc-bar-group"
          :class="{ 'is-hovered': hoverIndex === b.index, 'is-dimmed': inRange(b.index) === false }"
          :data-key="b.item.key"
          :data-selected="inRange(b.index) ? '' : undefined"
          @mouseenter="onEnter(b.index, $event)"
          @mousemove="onMove(b.index, $event)"
          @mouseleave="clearHover"
          @click="onBarClick(b.index, $event)"
        >
          <rect class="wfc-hit" :x="b.x0" :y="0" :width="b.bandW" :height="plotHeight" />
          <!-- 懸空的長條沒有基線，兩端都是小圓角 -->
          <rect class="wfc-bar" :x="b.barX" :y="b.barY" :width="b.barW" :height="b.barH" rx="2" :style="{ fill: b.color }" />
          <!-- 截斷記號：軸不是從 0 開始，這根長條的長度不能直接比 -->
          <path
            v-if="b.broken"
            class="wfc-break"
            :d="`M${b.barX - 2},${plotHeight - 10} l${(b.barW + 4) / 4},-4 l${(b.barW + 4) / 2},8 l${(b.barW + 4) / 4},-4`"
            aria-hidden="true"
          />
          <text v-if="valueViews[b.index]" class="wfc-value" :class="{ 'is-total': b.isTotal }" :x="valueViews[b.index]!.x" :y="valueViews[b.index]!.y" text-anchor="middle">
            <tspan v-for="(line, li) in valueViews[b.index]!.lines" :key="li" :x="valueViews[b.index]!.x" :dy="li ? VALUE_LINE : 0">{{ line }}</tspan>
          </text>
          <text v-if="tilted && b.tiltLabel" class="wfc-label" :transform="`translate(${b.cx}, ${plotHeight + belowPad}) rotate(-45)`" y="9" dx="-.8em" dy=".15em" text-anchor="end" data-tilted>
            <title>{{ b.item.label }}</title>{{ b.tiltLabel }}
          </text>
          <text v-else-if="!tilted" class="wfc-label" :x="b.cx" :y="plotHeight + belowPad + 16" text-anchor="middle">
            <title>{{ b.item.label }}</title>
            <tspan v-for="(line, li) in b.labelLines" :key="li" :x="b.cx" :dy="li ? 14 : 0">{{ line }}</tspan>
          </text>
        </g>
      </g>
    </svg>

    <p v-if="!barViews.length" class="absolute inset-0 flex items-center justify-center text-sm text-content-tertiary">{{ emptyText ?? i18n.chart.noData }}</p>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>

    <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
      <div
        v-if="tooltipVisible && tooltipData && enableTooltip"
        v-tip
        class="pointer-events-none absolute z-30 min-w-32 rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
        role="tooltip"
        :style="tooltipStyle"
        data-tooltip
        data-export-ignore
      >
        <div class="flex items-center gap-1.5">
          <span class="h-2.5 w-2.5 rounded-sm" :style="{ background: tooltipData.color }" aria-hidden="true"></span>
          <span class="text-sm font-semibold text-content-primary">{{ tooltipData.valueText }}</span>
        </div>
        <div class="text-content-secondary">{{ tooltipData.label }}</div>
        <div v-for="line in tooltipLines" :key="line" class="text-content-tertiary">{{ line }}</div>
      </div>
    </slot>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, toRaw, watch, watchEffect } from 'vue'
import * as d3 from 'd3'
import { chartPalette } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useItemMoves } from './composables/useFollowItem'
import { useLiveTooltip } from './composables/useLiveTooltip'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useKeepFocus } from './composables/useKeepFocus'
import { tickSpace, tiltedLabels, widestTick } from './utils/axisLabels'
import { clipNames } from '../shared/textClip'
import { estimateTextWidth } from './utils/chartText'
import { placeLabels, textBox, type Box, type TextSpot } from './utils/labelPlacement'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { moveSpan } from './utils/trackItems'
import { buildWaterfall, shareOfStart, waterfallExtent, type WaterfallItem, type WaterfallKind, waterfallRange } from './utils/waterfall'
import { countTicks, numberText, ticksFormat } from './utils/numberText'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'

/**
 * WaterfallChart —— 瀑布圖
 *
 * - 良率損失拆解：投入數 → 各站報廢 → 良品數；月營收、成本的增減分析
 * - 每根長條從前一根結束的地方開始，「每一步加減多少」一眼看出來
 * - 種類：start（起點）、delta（增減）、subtotal（小計）、total（總計）；totalLabel 自動補最後的總計
 * - 增減用 ▲▼ 與正負號標示，不只靠顏色；increaseIsGood 決定增加是好（綠）還是壞（紅）
 */

/** 長條的事件 payload */
export interface WaterfallEvent {
  key: string
  label: string
  kind: WaterfallKind
  /** start：絕對值；delta：增減；subtotal/total：累計值 */
  value: number
  from: number
  to: number
  /** 佔起點的比例（例如這一站報廢了投入數的幾 %；總計就是良率）；沒有起點時為 null */
  shareOfStart: number | null
  /** 原始資料；自動加上的總計為 null */
  datum: Record<string, unknown> | null
}

/** 提示框的資料 */
export interface WaterfallTooltip extends WaterfallEvent {
  valueText: string
  color: string
  position: { containerX: number; containerY: number }
}

type Row = Record<string, unknown>

interface WaterfallChartProps {
  // === 基礎配置 ===
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  margin?: { top: number; right: number; bottom: number; left: number }

  // === 數據配置 ===
  data: Row[]
  labelField?: string
  valueField?: string
  /** 種類欄位（'start' | 'delta' | 'subtotal' | 'total'）；沒有時第一項是起點，其餘是增減 */
  kindField?: string | null
  keyField?: string | null
  /** 沒有種類欄位時，第一項當起點 */
  firstIsStart?: boolean
  /** 最後自動加一根總計（例如「良品」）；null 時不加 */
  totalLabel?: string | null

  // === 視覺配置 ===
  /** 增加是好事（營收）還是壞事（成本）：決定增加用綠色還是紅色 */
  increaseIsGood?: boolean
  /** 起點、小計、總計的顏色；未指定時用類別色第 1 號 */
  totalColor?: string | null
  /**
   * Y 軸從 0 開始（預設）。起點很大、增減很小時（投入一萬片、每站報廢幾十片）可以關掉：
   * 軸改從資料附近開始，起點與合計的長條底部畫截斷記號，提醒長度不是從 0 量起
   */
  zeroBaseline?: boolean
  /** 長條最寬（px） */
  barMaxWidth?: number
  showConnectors?: boolean
  showValues?: boolean
  /** 增減的數值後面加上佔起點的比例 */
  showPercent?: boolean
  showLegend?: boolean
  valueFormat?: ((value: number) => string) | null
  title?: string
  emptyText?: string

  // === 互動配置 ===
  enableTooltip?: boolean
  /** 點長條選取（Shift＋點擊擴大成一段），顯示這一段的增減合計 */
  selectable?: boolean
  /** 選取的區間 [第一項, 最後一項]（位置，含；可 v-model:selected-range） */
  selectedRange?: [number, number] | null

  // === 企業級擴展點 ===
  customRenderers?: {
    /** 自訂長條顏色（回傳 null 用預設） */
    barColor?: (event: WaterfallEvent) => string | null | undefined
    /** 自訂提示框內容（每行一個字串，數值與名稱之下） */
    tooltip?: (event: WaterfallEvent) => string[]
  }
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const props = withDefaults(defineProps<WaterfallChartProps>(), {
  width: 640,
  height: 360,
  autoResize: false,
  debounceDelay: 150,
  margin: () => ({ top: 20, right: 16, bottom: 8, left: 8 }),
  labelField: 'label',
  valueField: 'value',
  kindField: 'type',
  keyField: 'id',
  firstIsStart: true,
  totalLabel: null,
  increaseIsGood: true,
  totalColor: null,
  zeroBaseline: true,
  barMaxWidth: 40,
  showConnectors: true,
  showValues: true,
  showPercent: false,
  showLegend: true,
  valueFormat: null,
  title: '',
  emptyText: undefined,
  enableTooltip: true,
  selectable: false,
  selectedRange: null,
  customRenderers: () => ({}),
})

const emit = defineEmits<{
  'chart-ready': [payload: { width: number; height: number }]
  'chart-resize': [payload: { width: number; height: number }]
  'bar-hover': [payload: WaterfallEvent]
  'bar-click': [payload: WaterfallEvent]
  'tooltip-show': [payload: WaterfallTooltip]
  'tooltip-hide': []
  'update:selectedRange': [range: [number, number] | null]
}>()
useKeepFocus()

const containerRef = ref<HTMLDivElement | null>(null)

const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (size) => emit('chart-resize', size))
useTouchHover(containerRef, { clear: clearHover, marks: '.wfc-bar-group' })

// === 資料 ===

const items = computed<WaterfallItem[]>(() =>
  buildWaterfall(props.data ?? [], {
    labelField: props.labelField,
    valueField: props.valueField,
    kindField: props.kindField,
    keyField: props.keyField,
    firstIsStart: props.firstIsStart,
    totalLabel: props.totalLabel,
  })
)

function eventOf(index: number): WaterfallEvent {
  const it = items.value[index]
  return {
    key: it.key,
    label: it.label,
    kind: it.kind,
    value: it.value,
    from: it.from,
    to: it.to,
    shareOfStart: shareOfStart(items.value, index),
    datum: it.datum ? toRaw(it.datum) : null,
  }
}

const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 6, 0, 6))
const fmtPercent = d3.format('.1%')
/** 增減帶正負號（負號用真正的減號，跟連字號區分） */
const signed = (v: number) => (v > 0 ? `+${fmt(v)}` : v < 0 ? `−${fmt(-v)}` : fmt(0))

const isTotalKind = (k: WaterfallKind) => k !== 'delta'

const colors = computed(() => ({
  increase: props.increaseIsGood ? chartPalette.good : chartPalette.critical,
  decrease: props.increaseIsGood ? chartPalette.critical : chartPalette.good,
  total: props.totalColor || chartPalette.primary,
}))

function colorOf(index: number): string {
  const it = items.value[index]
  const custom = props.customRenderers.barColor?.(eventOf(index))
  if (custom) return custom
  if (isTotalKind(it.kind)) return colors.value.total
  return it.value < 0 ? colors.value.decrease : colors.value.increase
}

/** 數值，和要一起寫的比例 */
function valueParts(index: number): { value: string; percent: string | null } {
  const it = items.value[index]
  if (isTotalKind(it.kind)) return { value: fmt(it.value), percent: null }
  const share = props.showPercent ? shareOfStart(items.value, index) : null
  return { value: signed(it.value), percent: share === null ? null : fmtPercent(Math.abs(share)) }
}

function valueTextOf(index: number): string {
  const { value, percent } = valueParts(index)
  return percent === null ? value : `${value}（${percent}）`
}

const legendItems = computed(() => {
  const kinds = new Set<string>(items.value.map((it) => (isTotalKind(it.kind) ? 'total' : it.value < 0 ? 'decrease' : 'increase')))
  return [
    { kind: 'increase', icon: '▲', label: i18n.value.waterfall.increase, color: colors.value.increase },
    { kind: 'decrease', icon: '▼', label: i18n.value.waterfall.decrease, color: colors.value.decrease },
    { kind: 'total', icon: '■', label: i18n.value.waterfall.startTotal, color: colors.value.total },
  ].filter((l) => kinds.has(l.kind))
})

// === 版面 ===

const HEAD_H = 28
const LABEL_LINE = 14

const containerStyle = computed(() => ({
  width: props.autoResize ? '100%' : `${props.width}px`,
  height: props.autoResize ? '100%' : `${props.height}px`,
}))

/** 區間摘要列：至少保留兩行；文字換到第三行時依實際高度 */
const RANGE_MIN_H = 36
const rangeRowRef = ref<HTMLElement | null>(null)
const rangeRowMeasured = ref(0)
const rangeRowH = computed(() => (props.selectable ? Math.max(RANGE_MIN_H, rangeRowMeasured.value) : 0))
/** 🔧 標題與圖例窄的時候會換行：照實際高度留，不然會蓋到圖 */
const headRef = ref<HTMLElement | null>(null)
const headMeasured = ref(0)
/** svg 上方被標題列與摘要列佔掉的高度 */
const topH = computed(() => (props.title || props.showLegend ? Math.max(HEAD_H, headMeasured.value) : 0) + rangeRowH.value)
const svgHeight = computed(() => Math.max(0, effectiveHeight.value - topH.value))

/** 名稱平放、最多兩行 */
const LABEL_H = 16 + LABEL_LINE + 6
/** 每一項大約多寬：左側刻度的寬度這時還不知道，先抓 44 */
const roughBand = computed(() => (effectiveWidth.value - props.margin.left - props.margin.right - 44) / Math.max(1, items.value.length))
/** 每一項很窄、兩行也寫不完時，名稱改成斜的 */
const tilted = computed(() => {
  const line = roughBand.value - 6
  return line < 48 && wrapLabels(line).some((lines, i) => lines.join('') !== items.value[i].label)
})
const labelH = computed(() => (tilted.value ? Math.ceil(tickSpace(widestTick(items.value.map((it) => it.label)), -45, svgHeight.value)) + 4 : LABEL_H))

const VALUE_FONT = 12
/** 比例換到第二行時的行高 */
const VALUE_LINE = 13
/** 比例寫在數值後面；寬度不夠換到第二行；再不夠就不寫（提示框裡有） */
const percentAt = computed<'inline' | 'stacked' | null>(() => {
  const all = items.value.map((_it, i) => ({ ...valueParts(i), full: valueTextOf(i) })).filter((p) => p.percent !== null)
  if (!props.showValues || !all.length) return null
  const fits = (text: string) => estimateTextWidth(text, VALUE_FONT) + 4 <= roughBand.value
  if (all.every((p) => fits(p.full))) return 'inline'
  return all.every((p) => fits(p.value) && fits(p.percent ?? '')) ? 'stacked' : null
})
const topPad = computed(() => props.margin.top + (percentAt.value === 'stacked' ? VALUE_LINE : 0))
/** 虧損的合計數值寫在長條下方：長條到底時留一行，才不會壓到名稱 */
const belowPad = computed(() => (props.showValues && items.value.some((it) => isTotalKind(it.kind) && it.to < 0) ? 16 : 0))

const yScale = computed(() => {
  const h = Math.max(0, svgHeight.value - topPad.value - belowPad.value - props.margin.bottom - labelH.value)
  return d3.scaleLinear().domain(waterfallExtent(items.value, props.zeroBaseline)).range([h, 0]).nice()
})

/** 軸沒有從 0 開始（起點、合計的長條被截斷） */
const truncated = computed(() => {
  const [d0, d1] = yScale.value.domain()
  return d0 > 0 || d1 < 0
})

const plotHeight = computed(() => yScale.value.range()[0])
const zeroY = computed(() => yScale.value(Math.min(Math.max(0, yScale.value.domain()[0]), yScale.value.domain()[1])))

const yTicks = computed(() => {
  const ys = yScale.value
  const ticks = countTicks(ys.ticks(Math.max(2, Math.floor(plotHeight.value / 44))), () => items.value.every((d) => Number.isInteger(d.value)))
  // 同一個軸用同一種格式：最大的刻度上萬時全部用 12k 這種寫法
  const useCompact = ticks.some((v) => Math.abs(v) >= 10000)
  const text = ticksFormat(ticks, useCompact ? null : props.valueFormat, useCompact)
  return ticks.map((v) => ({ value: v, y: ys(v), label: text(v) }))
})

const plotLeft = computed(() => {
  let w = 0
  for (const t of yTicks.value) w = Math.max(w, estimateTextWidth(t.label, 11))
  return props.margin.left + Math.ceil(w) + 12
})

const plotWidth = computed(() => Math.max(0, effectiveWidth.value - plotLeft.value - props.margin.right))

/** 每一項的名稱依寬度斷成最多兩行；第二行放不下就截短，截短後仍分得出是哪一個 */
function wrapLabels(maxW: number): string[][] {
  const firsts = items.value.map(({ label }) => {
    let cut = 0
    let w = 0
    for (const ch of label) {
      w += estimateTextWidth(ch, 12)
      if (w > maxW && cut) break
      cut += ch.length
    }
    return label.slice(0, cut)
  })
  const rests = clipNames(items.value.map((it, i) => it.label.slice(firsts[i].length)), maxW)
  return firsts.map((first, i) => (rests[i] ? [first, rests[i]] : [first]))
}

interface BarView {
  item: WaterfallItem
  index: number
  x0: number
  bandW: number
  cx: number
  barX: number
  barY: number
  barW: number
  barH: number
  color: string
  isTotal: boolean
  /** 數值放在長條上方、下方時的基線 */
  aboveY: number
  belowY: number
  /** 數值先試下方 */
  valueBelow: boolean
  labelLines: string[]
  /** 斜著寫時的名稱；null 是排不下、這根不標 */
  tiltLabel: string | null
  /** 長條被截斷（畫截斷記號） */
  broken: boolean
}

const barViews = computed<BarView[]>(() => {
  const n = items.value.length
  if (!n) return []
  const ys = yScale.value
  const bandW = plotWidth.value / n
  const barW = Math.max(2, Math.min(props.barMaxWidth, bandW * 0.6))
  const lines = tilted.value ? [] : wrapLabels(bandW - 6)
  const tilt = tilted.value ? tiltedLabels(items.value.map((it, i) => ({ at: (i + 0.5) * bandW, text: it.label })), { fontSize: 12, room: labelH.value - 2, left: -plotLeft.value }) : null
  return items.value.map((item, i) => {
    const x0 = i * bandW
    const cx = x0 + bandW / 2
    // 軸被截斷時，從 0 起算的長條畫到繪圖區邊緣為止
    const clampY = (y: number) => Math.min(Math.max(y, 0), plotHeight.value)
    const y0 = clampY(ys(item.from))
    const y1 = clampY(ys(item.to))
    const top = Math.min(y0, y1)
    const h = Math.max(1, Math.abs(y1 - y0))
    // 總計在 0 以下（虧損）時數值放在長條下方
    const valueBelow = isTotalKind(item.kind) && item.to < 0
    return {
      item,
      index: i,
      x0,
      bandW,
      cx,
      barX: cx - barW / 2,
      barY: top,
      barW,
      barH: h,
      color: colorOf(i),
      isTotal: isTotalKind(item.kind),
      aboveY: top - 6,
      belowY: top + h + 14,
      valueBelow,
      labelLines: lines[i] ?? [],
      tiltLabel: tilt?.[i] ?? null,
      broken: truncated.value && isTotalKind(item.kind),
    }
  })
})

/**
 * 數值寫在哪：先試長條上方（虧損的合計在下方），上面有別的數值或長條時換另一邊。
 * 起點與合計優先；增減還是會壓到別根長條時不寫，提示框裡有
 */
const valueViews = computed<({ x: number; y: number; lines: string[] } | null)[]>(() => {
  const bars = barViews.value
  const out: ({ x: number; y: number; lines: string[] } | null)[] = bars.map(() => null)
  if (!props.showValues) return out
  const within = { left: 2 - plotLeft.value, right: plotWidth.value + props.margin.right, top: -topPad.value, bottom: plotHeight.value + belowPad.value }
  // 差幾 px 碰到不算
  const blocks = bars.map((b) => ({ left: b.barX + 3, right: b.barX + b.barW - 3, top: b.barY, bottom: b.barY + b.barH }))
  const taken: Box[] = []
  const place = (list: BarView[], hard: boolean) => {
    const labels = list.map((b) => {
      const { value, percent } = valueParts(b.index)
      const lines = percent !== null && percentAt.value === 'stacked' ? [value, percent] : [percentAt.value === 'inline' ? valueTextOf(b.index) : value]
      const lead = (lines.length - 1) * VALUE_LINE
      const above: TextSpot = { x: b.cx, y: b.aboveY, anchor: 'middle' }
      const below: TextSpot = { x: b.cx, y: b.belowY + lead, anchor: 'middle' }
      return { lines, lead, text: lines.reduce((x, y) => (estimateTextWidth(y) > estimateTextWidth(x) ? y : x)), spots: b.valueBelow ? [below, above] : [above, below] }
    })
    placeLabels(labels, { fontSize: VALUE_FONT, within, taken: hard ? [...taken, ...blocks] : taken, marks: blocks }).forEach((spot, i) => {
      if (!spot) return
      const { lead, lines, text } = labels[i]
      const box = textBox(text, spot, VALUE_FONT)
      taken.push({ ...box, top: box.top - lead })
      out[list[i].index] = { x: spot.x, y: spot.y - lead, lines }
    })
  }
  place(bars.filter((b) => b.isTotal), false)
  place([...bars].filter((b) => !b.isTotal).sort((x, y) => Math.abs(y.item.value) - Math.abs(x.item.value)), true)
  return out
})

/** 連接線：第 i 根的結束（to）接到第 i+1 根 */
const connectors = computed(() => {
  const bars = barViews.value
  const ys = yScale.value
  const out: { key: string; x1: number; x2: number; y: number }[] = []
  for (let i = 0; i + 1 < bars.length; i++) {
    const a = bars[i]
    const b = bars[i + 1]
    out.push({ key: a.item.key, x1: a.barX + a.barW, x2: b.barX, y: ys(a.item.to) })
  }
  return out
})

const ariaSummary = computed(() => {
  const l = i18n.value
  const name = props.title || l.waterfall.title
  const list = items.value
  if (!list.length) return l.chart.empty(name)
  const deltas = list.map((it, i) => ({ it, i })).filter(({ it }) => it.kind === 'delta')
  const biggest = [...deltas].sort((a, b) => Math.abs(b.it.value) - Math.abs(a.it.value))[0]
  const last = list[list.length - 1]
  const tail = biggest ? l.waterfall.biggest(biggest.it.label, signed(biggest.it.value)) : ''
  return l.chart.titled(name, l.waterfall.summary(fmt(list[0].kind === 'delta' ? list[0].from : list[0].to), fmt(last.to), tail)) + (props.selectable ? l.waterfall.rangeHint : '')
})

// === 區間選取 ===

const range = ref<[number, number] | null>(props.selectedRange)
watch(
  () => props.selectedRange,
  (r) => (range.value = r),
)
/** Shift 擴大時的起點 */
const anchor = ref<number | null>(null)
// 更新後多了或少了幾項：還是原本選的那幾項，一端不見了就縮到還在的
useItemMoves({
  items: () => items.value,
  id: (it) => it.key,
  mark: () => null,
  current: () => range.value ?? [],
  model: { name: 'selectedRange', given: () => props.selectedRange },
  moved: (move, before, after) => {
    if (anchor.value !== null) anchor.value = move([anchor.value])[0]
    const was = range.value && waterfallRange(before, range.value[0], range.value[1])
    // 給的位置本來就超出範圍（資料還沒到齊）：先留著
    if (!was) return
    const next = moveSpan(move, d3.range(was.first, was.last + 1), before.length, after.length)
    if (next?.[0] === was.first && next[1] === was.last) return
    range.value = next
    emit('update:selectedRange', next)
  },
})
const rangeInfo = computed(() => (range.value ? waterfallRange(items.value, range.value[0], range.value[1]) : null))
/** 在區間內：true / 不在：false / 沒有選取：null */
const inRange = (i: number): boolean | null => (rangeInfo.value ? i >= rangeInfo.value.first && i <= rangeInfo.value.last : null)
const rangeBand = computed(() => {
  const r = rangeInfo.value
  const bars = barViews.value
  if (!r || !bars[r.first] || !bars[r.last]) return null
  return { x: bars[r.first].x0, w: bars[r.last].x0 + bars[r.last].bandW - bars[r.first].x0 }
})
const rangeText = computed(() => {
  const r = rangeInfo.value
  if (!r) return ''
  const l = i18n.value.waterfall
  const share = r.shareOfStart === null ? '' : l.shareParen(fmtPercent(Math.abs(r.shareOfStart)))
  return l.rangeSummary(l.rangeLabel(items.value[r.first].label, items.value[r.last].label), r.count, signed(r.sum), share)
})

watchEffect(
  () => {
    // 這些會改變標題列、摘要列的高度
    void [effectiveWidth.value, props.title, legendItems.value, rangeInfo.value && rangeText.value]
    headMeasured.value = headRef.value?.offsetHeight ?? 0
    rangeRowMeasured.value = rangeRowRef.value?.offsetHeight ?? 0
  },
  { flush: 'post' }
)
function setRange(r: [number, number] | null): void {
  range.value = r
  emit('update:selectedRange', r)
  if (!r) anchor.value = null
  liveText.value = r ? rangeText.value : i18n.value.waterfall.cleared
}
/** 點長條：一般點擊選這一項（再點一次取消）；Shift＋點擊從上次點的那項擴大成一段 */
function selectAt(index: number, extend: boolean): void {
  if (!props.selectable) return
  if (extend && anchor.value !== null) {
    setRange([Math.min(anchor.value, index), Math.max(anchor.value, index)])
    return
  }
  const r = range.value
  if (r && r[0] === index && r[1] === index) {
    setRange(null)
    return
  }
  anchor.value = index
  setRange([index, index])
}
function onBarClick(index: number, event: MouseEvent): void {
  emit('bar-click', eventOf(index))
  selectAt(index, event.shiftKey)
}

// === 提示框 ===

/** 滑過的項目記的是名稱：更新後前面多了或少了幾項，還是同一項 */
const hoverKey = ref<string | null>(null)
const hoverIndex = computed<number | null>(() => {
  const i = hoverKey.value === null ? -1 : items.value.findIndex((it) => it.key === hoverKey.value)
  return i < 0 ? null : i
})
/** 用鍵盤移到的：提示框對齊長條，不是游標 */
let atBar = false
const tooltipData = ref<WaterfallTooltip | null>(null)
const tooltipVisible = ref(false)
const liveText = ref('')

const tooltipLines = computed(() => {
  const t = tooltipData.value
  if (!t) return []
  if (props.customRenderers.tooltip) return props.customRenderers.tooltip(t)
  const lines: string[] = []
  if (t.kind === 'delta') lines.push(`${fmt(t.from)} → ${fmt(t.to)}`)
  else if (t.kind !== 'start') lines.push(t.kind === 'total' ? i18n.value.chart.total : i18n.value.waterfall.subtotal)
  if (t.shareOfStart !== null && t.kind !== 'start') lines.push(i18n.value.waterfall.shareOfStart(fmtPercent(t.kind === 'delta' ? Math.abs(t.shareOfStart) : t.shareOfStart)))
  return lines
})

const vTip = useTooltipFit()
const tooltipStyle = computed(() => {
  const t = tooltipData.value
  if (!t) return {}
  return tooltipPlacement(t.position.containerX, t.position.containerY, effectiveWidth.value, effectiveHeight.value)
})

const detailOf = (index: number) => ({ ...eventOf(index), valueText: valueTextOf(index), color: colorOf(index) })
/** 數值旁邊：鍵盤移到時提示框的位置 */
function spotOf(index: number): { containerX: number; containerY: number } {
  const b = barViews.value[index]
  return { containerX: plotLeft.value + b.cx + 12, containerY: topH.value + topPad.value + (b.valueBelow ? b.belowY : b.aboveY) }
}
// 🔧 資料更新時滑鼠沒動，提示框還是舊的數值
useLiveTooltip(
  tooltipData,
  tooltipVisible,
  () => {
    const i = hoverIndex.value
    return i === null ? null : { ...detailOf(i), ...(atBar ? { position: spotOf(i) } : {}) }
  },
  clearHover
)

function show(index: number, x: number, y: number): void {
  const changed = hoverIndex.value !== index || !tooltipVisible.value
  hoverKey.value = items.value[index].key
  tooltipData.value = { ...detailOf(index), position: { containerX: x, containerY: y } }
  tooltipVisible.value = true
  if (changed) {
    emit('bar-hover', eventOf(index))
    emit('tooltip-show', tooltipData.value)
  }
}

function relative(event: MouseEvent): { x: number; y: number } {
  const rect = containerRef.value?.getBoundingClientRect()
  return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) }
}

function onEnter(index: number, event: MouseEvent): void {
  const p = relative(event)
  atBar = false
  show(index, p.x, p.y)
}

function onMove(index: number, event: MouseEvent): void {
  const p = relative(event)
  atBar = false
  show(index, p.x, p.y)
}

function clearHover(): void {
  if (hoverKey.value === null && !tooltipVisible.value) return
  hoverKey.value = null
  tooltipVisible.value = false
  emit('tooltip-hide')
}

/** 鍵盤：左右逐項、Home／End、Enter 等同點擊 */
function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const n = items.value.length
  if (!n) return
  const cur = hoverIndex.value
  let next: number
  switch (event.key) {
    case 'ArrowRight':
    case 'ArrowDown':
      next = cur === null ? 0 : Math.min(n - 1, cur + 1)
      break
    case 'ArrowLeft':
    case 'ArrowUp':
      next = cur === null ? 0 : Math.max(0, cur - 1)
      break
    case 'Home':
      next = 0
      break
    case 'End':
      next = n - 1
      break
    case 'Enter':
    case ' ':
      if (cur !== null) {
        emit('bar-click', eventOf(cur))
        selectAt(cur, event.shiftKey)
      }
      event.preventDefault()
      return
    case 'Escape':
      // 先關提示框，再按一次清除選取
      if (tooltipVisible.value) clearHover()
      else if (range.value) setRange(null)
      else return
      event.preventDefault()
      return
    default:
      return
  }
  event.preventDefault()
  // Shift＋方向鍵：從目前這項擴大選取
  if (event.shiftKey && props.selectable && cur !== null) {
    if (anchor.value === null) anchor.value = cur
    selectAt(next, true)
  }
  const at = spotOf(next)
  atBar = true
  show(next, at.containerX, at.containerY)
  const ev = eventOf(next)
  if (!(event.shiftKey && props.selectable)) liveText.value = i18n.value.chart.titled(ev.label, valueTextOf(next)) + (ev.kind === 'delta' ? i18n.value.waterfall.change(fmt(ev.from), fmt(ev.to)) : '')
}

onMounted(() => {
  emit('chart-ready', { width: effectiveWidth.value, height: effectiveHeight.value })
})

defineExpose({ containerRef })
</script>

<style scoped>
.waterfall-chart {
  position: relative;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
}

.wfc-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 16px;
  padding: 0 8px;
}

.wfc-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  font-size: 12px;
  color: rgb(var(--t-content-secondary));
}

.wfc-legend li {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.wfc-swatch {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 2px;
}

.wfc-svg {
  display: block;
  overflow: visible;
  outline: none;
}

.wfc-svg:focus-visible {
  box-shadow: 0 0 0 2px rgb(var(--t-stroke-focus));
  border-radius: 4px;
}

.wfc-grid {
  stroke: rgb(var(--t-stroke-light));
  shape-rendering: crispEdges;
}

.wfc-zero {
  stroke: rgb(var(--t-stroke-medium));
  shape-rendering: crispEdges;
}

.wfc-tick {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  fill: rgb(var(--t-content-tertiary));
}

.wfc-connectors line {
  stroke: rgb(var(--t-content-tertiary));
  stroke-width: 1;
  stroke-dasharray: 3 2;
  shape-rendering: crispEdges;
}

.wfc-break {
  fill: none;
  stroke: rgb(var(--t-surface-primary));
  stroke-width: 3;
}

.wfc-hit {
  fill: transparent;
}

.wfc-bar-group {
  cursor: pointer;
}

.wfc-bar-group.is-hovered .wfc-hit {
  fill: rgb(var(--t-surface-secondary));
}

.wfc-label {
  font-size: 12px;
  fill: rgb(var(--t-content-primary));
}

/* 數值用文字色，不用長條的顏色 */
.wfc-value {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  fill: rgb(var(--t-content-secondary));
  /* 描一圈底色，壓到格線或長條時還看得清楚 */
  stroke: rgb(var(--t-surface-primary));
  stroke-width: 3;
  stroke-linejoin: round;
  paint-order: stroke;
}

.wfc-value.is-total {
  font-weight: 600;
  fill: rgb(var(--t-content-primary));
}

.wfc-bar-group.is-hovered .wfc-value {
  fill: rgb(var(--t-content-primary));
}

/* 區間選取：打底、區間外的長條變淡 */
.wfc-range {
  fill: rgb(var(--t-surface-secondary));
}

.wfc-bar-group.is-dimmed .wfc-bar,
.wfc-bar-group.is-dimmed .wfc-value {
  opacity: 0.35;
}

.wfc-range-summary {
  margin: 0;
  padding-bottom: 4px;
}
</style>
