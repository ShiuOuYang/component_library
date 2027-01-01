<template>
  <div ref="containerRef" class="box-plot-chart" :style="containerStyle">
    <p v-if="title" class="bpc-title text-sm font-semibold text-content-primary">{{ title }}</p>
    <!-- 選取摘要：一組時列出統計，兩組時比較；固定佔一列，選取時圖不會跳動 -->
    <div v-if="selectable" ref="compareRowRef" class="bpc-compare-row text-xs leading-5 tabular-nums text-content-secondary" :style="{ minHeight: `${compareMinH}px` }" data-compare-summary>
      <template v-if="selectedGroups.length">
        <span>{{ compareText }}</span>
        <button
          type="button"
          class="ml-1 rounded px-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
          data-export-ignore data-clear-selection
          @click="setSelected([])"
        >{{ i18n.boxPlot.clear }}</button>
      </template>
      <span v-else class="text-content-tertiary" data-export-ignore>{{ i18n.boxPlot.selectHint }}</span>
    </div>

    <svg
      ref="svgRef"
      class="bpc-svg select-none"
      :width="effectiveWidth"
      :height="svgHeight"
      role="img"
      tabindex="0"
      :aria-label="ariaSummary"
      @keydown="onKeydown"
      @blur="clearHover"
    >
      <g :transform="`translate(${plotLeft}, ${margin.top})`">
        <!-- 數值軸與格線 -->
        <g class="bpc-axis" aria-hidden="true">
          <g v-for="t in yTicks" :key="t.value">
            <line class="bpc-grid" :x1="0" :x2="plotWidth" :y1="t.y" :y2="t.y" />
            <text class="bpc-tick" :x="-8" :y="t.y" text-anchor="end" dominant-baseline="central">{{ t.label }}</text>
          </g>
          <text v-if="yLabel" class="bpc-ylabel" :transform="`translate(${-plotLeft + 12}, ${plotHeight / 2}) rotate(-90)`" text-anchor="middle">{{ yLabel }}</text>
          <line class="bpc-baseline" :x1="0" :x2="plotWidth" :y1="plotHeight" :y2="plotHeight" />
        </g>

        <!-- 參考線（規格上下限、目標）：畫在箱子底下 -->
        <g v-for="(r, i) in referenceViews" :key="`ref-${i}`" class="bpc-reference" aria-hidden="true">
          <line :x1="0" :x2="plotWidth" :y1="r.y" :y2="r.y" :style="{ stroke: r.color }" />
          <text :x="plotWidth" :y="r.y - 4" text-anchor="end">{{ r.label }}</text>
        </g>

        <!-- 門檻線：點或拖曳左側數值軸 -->
        <rect
          v-if="probeable && groupViews.length"
          class="bpc-probe-hit"
          :x="-plotLeft + margin.left"
          :y="0"
          :width="Math.max(0, plotLeft - margin.left)"
          :height="plotHeight"
          data-probe-axis
          @pointerdown.stop="onProbeDown"
        />

        <g
          v-for="g in groupViews"
          :key="g.key"
          class="bpc-group"
          :class="{ 'is-hovered': hoverIndex === g.index && hoverPoint === null, 'is-dimmed': g.dimmed, 'is-selected': g.selected }"
          :data-key="g.key"
          :data-selected="g.selected ? '' : undefined"
          @mouseenter="onGroupEnter(g.index, $event)"
          @mousemove="onGroupMove(g.index, $event)"
          @mouseleave="clearHover"
          @click="onGroupClick(g.index)"
        >
          <!-- 整欄都是滑鼠目標 -->
          <rect class="bpc-hit" :x="g.x0" :y="0" :width="g.bandW" :height="plotHeight" />
          <!-- 選取外框 -->
          <rect
            v-if="g.selected"
            class="bpc-selected-ring"
            :x="g.x0 + 2"
            :y="-2"
            :width="Math.max(0, g.bandW - 4)"
            :height="plotHeight + 4"
            rx="4"
            :style="{ stroke: chartTheme.text }"
            data-selected-ring
          />
          <!-- 門檻線以上的比例 -->
          <text
            v-if="probeView && probeView.shares[g.index] !== null"
            class="bpc-share"
            :x="g.cx"
            :y="-4"
            text-anchor="middle"
            data-share
          >{{ pct(probeView.shares[g.index] as number) }}</text>
          <text class="bpc-label" :x="g.cx" :y="plotHeight + 16" text-anchor="middle">
            <title>{{ g.label }}</title>{{ g.labelText }}
          </text>
          <text v-if="showCount" class="bpc-count" :x="g.cx" :y="plotHeight + 31" text-anchor="middle">n = {{ g.stats?.n ?? 0 }}</text>

          <template v-if="g.stats">
            <!-- 資料點：離群值或全部；畫在最底下，不蓋住箱子 -->
            <circle
              v-for="p in g.points"
              :key="p.i"
              class="bpc-point"
              :class="{ 'is-outlier': p.outlier, 'is-hovered': hoverIndex === g.index && hoverPoint === p.i }"
              :cx="p.x"
              :cy="p.y"
              :r="p.outlier ? 3.5 : 2.5"
              :style="{ stroke: g.color, fill: p.outlier ? 'none' : g.color }"
              @mouseenter.stop="onPointEnter(g.index, p.i, $event)"
              @mouseleave="hoverRow = null"
              @click.stop="emit('point-click', pointEventOf(g.index, p.i))"
            />
            <!-- 小提琴（密度） -->
            <path v-if="g.violinPath" class="bpc-violin" :d="g.violinPath" :style="{ fill: g.color, stroke: g.color }" />
            <!-- 鬚 -->
            <g v-if="g.box" class="bpc-whisker" :style="{ stroke: g.color }">
              <line :x1="g.cx" :x2="g.cx" :y1="g.box.whiskerHigh" :y2="g.box.q3" />
              <line :x1="g.cx" :x2="g.cx" :y1="g.box.q1" :y2="g.box.whiskerLow" />
              <line :x1="g.cx - g.capW / 2" :x2="g.cx + g.capW / 2" :y1="g.box.whiskerHigh" :y2="g.box.whiskerHigh" />
              <line :x1="g.cx - g.capW / 2" :x2="g.cx + g.capW / 2" :y1="g.box.whiskerLow" :y2="g.box.whiskerLow" />
            </g>
            <!-- 箱子：Q1～Q3，中位數用粗線 -->
            <rect
              v-if="g.box"
              class="bpc-box"
              :x="g.cx - g.boxW / 2"
              :y="g.box.q3"
              :width="g.boxW"
              :height="Math.max(1, g.box.q1 - g.box.q3)"
              :style="{ stroke: g.color, fill: g.color }"
            />
            <line
              v-if="g.box"
              class="bpc-median"
              :x1="g.cx - g.boxW / 2" :x2="g.cx + g.boxW / 2" :y1="g.box.median" :y2="g.box.median"
            />
            <!-- 平均：菱形 -->
            <path v-if="showMean && g.box" class="bpc-mean" :d="diamond(g.cx, g.box.mean, 4)" />
          </template>
        </g>

        <g v-if="probeView" class="bpc-probe" data-probe>
          <line :x1="0" :x2="plotWidth" :y1="probeView.y" :y2="probeView.y" :style="{ stroke: chartTheme.accent }" />
          <!-- 粗的透明線：拖曳範圍 -->
          <line class="bpc-probe-grab" :x1="0" :x2="plotWidth" :y1="probeView.y" :y2="probeView.y" @pointerdown.stop="onProbeDown" @touchmove.prevent />
          <text :x="4" :y="probeView.y - 4">{{ probeView.label }}</text>
        </g>
      </g>
    </svg>

    <p v-if="!groupViews.length" class="absolute inset-0 flex items-center justify-center text-sm text-content-tertiary">{{ emptyText ?? i18n.chart.noData }}</p>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>

    <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
      <div
        v-if="tooltipVisible && tooltipData && enableTooltip"
        v-tip
        class="pointer-events-none absolute z-30 min-w-36 rounded-md border border-stroke-light bg-surface-primary text-content-primary px-2.5 py-1.5 text-xs shadow-lg"
        role="tooltip"
        data-tooltip
        :style="tooltipStyle"
        data-export-ignore
      >
        <template v-if="tooltipData.point">
          <div class="text-sm font-semibold text-content-primary">{{ fmt(tooltipData.point.value) }}</div>
          <div class="text-content-secondary">{{ tooltipData.label }}{{ tooltipData.point.outlier ? i18n.boxPlot.outlierMark : '' }}</div>
          <div v-if="tooltipData.point.name" class="text-content-tertiary">{{ tooltipData.point.name }}</div>
        </template>
        <template v-else>
          <div class="text-sm font-semibold text-content-primary">{{ tooltipData.label }}</div>
          <dl class="bpc-tip-stats">
            <template v-for="row in tooltipRows" :key="row[0]">
              <dt>{{ row[0] }}</dt>
              <dd>{{ row[1] }}</dd>
            </template>
          </dl>
        </template>
      </div>
    </slot>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef, toRaw, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useLiveTooltip } from './composables/useLiveTooltip'
import { usePointerDrag } from './composables/usePointerDrag'
import { useTooltipFit } from './composables/useTooltipFit'
import { isTouch, useTouchHover } from './composables/useTouchHover'
import { useKeepFocus } from './composables/useKeepFocus'
import { estimateTextWidth } from './utils/chartText'
import { nameClipper } from '../shared/textClip'
import {
  boxCompare,
  boxStats,
  groupValues,
  jitter,
  kernelDensity,
  shareAtLeast,
  silvermanBandwidth,
  type BoxStats,
  type QuartileMethod,
} from './utils/boxPlot'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { decimalsIn, numberText, ticksFormat } from './utils/numberText'
import { findItem, rowMark } from './utils/trackItems'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'

/**
 * BoxPlotChart —— 箱型圖（可加小提琴圖）
 *
 * - 比較不同機台、班別、批次的分布：中位數、離散程度（IQR）、離群值一張圖看完
 * - mode="violin" 畫出密度形狀，看得出雙峰或偏態（箱型圖看不出來）
 * - quartileMethod="exclusive" 與 Minitab 的四分位數一致
 * - referenceLines 畫規格上下限，和 SPC、Cpk 一起看
 * - selectable：點兩組比較中位數、平均、四分位距；probeable：拖一條門檻線看各組超過的比例
 * - 鍵盤：Tab 進入後 ←→ 逐組、↑↓ 看這一組畫出來的點（離群值）、Home／End、Enter 等同點擊、Esc 依序關閉
 */

/** 組的事件 payload */
export interface BoxPlotGroupEvent {
  key: string
  label: string
  /** 沒有數值的組為 null */
  stats: BoxStats | null
  /** 這一組的原始資料（依數值由小到大） */
  rows: Record<string, unknown>[]
}

/** 資料點的事件 payload */
export interface BoxPlotPointEvent {
  group: string
  groupLabel: string
  value: number
  outlier: boolean
  datum: Record<string, unknown>
}

/** 提示框的資料 */
export interface BoxPlotTooltip extends BoxPlotGroupEvent {
  /** 指到資料點時才有 */
  point: (BoxPlotPointEvent & { name: string }) | null
  position: { containerX: number; containerY: number }
}

/** 參考線（規格上下限、目標） */
export interface BoxPlotReferenceLine {
  value: number
  label?: string
  color?: string
}

/** 組的設定：字串就是組的值；物件可另給顯示文字 */
export type BoxPlotGroupInput = string | number | { value: string | number; label?: string }

type Row = Record<string, unknown>

interface BoxPlotChartProps {
  // === 基礎配置 ===
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  margin?: { top: number; right: number; bottom: number; left: number }

  // === 數據配置 ===
  data: Row[]
  groupField?: string
  valueField?: string
  /** 資料點提示框顯示的名稱欄位（例如批號、序號） */
  nameField?: string | null
  /** 組的順序與顯示文字；沒列到的組依出現順序接在後面 */
  groups?: BoxPlotGroupInput[]
  /** 組的排序：原順序、中位數由小到大、由大到小 */
  sort?: 'none' | 'median-asc' | 'median-desc'

  // === 統計配置 ===
  /** 四分位數算法：inclusive（Excel、R）或 exclusive（Minitab） */
  quartileMethod?: QuartileMethod
  /** 鬚的長度：k 倍 IQR；'minmax' 時鬚畫到最小、最大值 */
  whisker?: number | 'minmax'

  // === 視覺配置 ===
  /** box：箱型圖；violin：小提琴圖（中間有窄的箱子） */
  mode?: 'box' | 'violin'
  /** 畫出平均（菱形） */
  showMean?: boolean
  /** 畫出資料點：只畫離群值、全部、都不畫 */
  showPoints?: 'outliers' | 'all' | 'none'
  /** 組名下方標出筆數 */
  showCount?: boolean
  /** 參考線（規格上下限、目標） */
  referenceLines?: BoxPlotReferenceLine[]
  /** 數值範圍；未指定時涵蓋所有資料與參考線 */
  valueDomain?: [number, number] | null
  valueFormat?: ((value: number) => string) | null
  /** Y 軸名稱（單位） */
  yLabel?: string
  title?: string
  /** 箱子顏色；未指定時用類別色第 1 號 */
  color?: string | null
  /** 強調這一組，其餘轉灰 */
  highlightKey?: string | number | null
  emptyText?: string

  // === 互動配置 ===
  enableTooltip?: boolean
  /** 點組選取（最多兩組；選兩組時第二組與第一組比較） */
  selectable?: boolean
  /** 選取的組（v-model:selected，組的 key） */
  selected?: string[]
  /** 可在左側數值軸點或拖曳一條門檻線，各組上方標出 ≥ 門檻的比例 */
  probeable?: boolean
  /** 門檻值（v-model:probe） */
  probe?: number | null

  // === 企業級擴展點 ===
  customRenderers?: {
    /** 自訂組的提示框內容（每行 [名稱, 值]） */
    tooltip?: (event: BoxPlotGroupEvent) => [string, string][]
  }
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const props = withDefaults(defineProps<BoxPlotChartProps>(), {
  width: 640,
  height: 360,
  autoResize: false,
  debounceDelay: 150,
  margin: () => ({ top: 16, right: 16, bottom: 8, left: 8 }),
  groupField: 'group',
  valueField: 'value',
  nameField: null,
  groups: () => [],
  sort: 'none',
  quartileMethod: 'inclusive',
  whisker: 1.5,
  mode: 'box',
  showMean: true,
  showPoints: 'outliers',
  showCount: true,
  referenceLines: () => [],
  valueDomain: null,
  valueFormat: null,
  yLabel: '',
  title: '',
  color: null,
  highlightKey: null,
  emptyText: undefined,
  enableTooltip: true,
  selectable: false,
  selected: () => [],
  probeable: false,
  probe: null,
  customRenderers: () => ({}),
})

const emit = defineEmits<{
  'chart-ready': [payload: { width: number; height: number }]
  'chart-resize': [payload: { width: number; height: number }]
  'group-hover': [payload: BoxPlotGroupEvent]
  'group-click': [payload: BoxPlotGroupEvent]
  'point-hover': [payload: BoxPlotPointEvent]
  'point-click': [payload: BoxPlotPointEvent]
  'stats-change': [payload: BoxPlotGroupEvent[]]
  'tooltip-show': [payload: BoxPlotTooltip]
  'tooltip-hide': []
  'update:selected': [keys: string[]]
  'update:probe': [value: number | null]
}>()
useKeepFocus()

const containerRef = ref<HTMLDivElement | null>(null)
const svgRef = ref<SVGSVGElement | null>(null)
const compareRowRef = ref<HTMLDivElement | null>(null)

const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (size) => emit('chart-resize', size))
useTouchHover(containerRef, { clear: clearHover, marks: '.bpc-group, .bpc-point' })

// === 資料 ===

const groupInputs = computed(() =>
  props.groups.map((g) => (typeof g === 'object' && g !== null ? { value: String(g.value), label: g.label } : { value: String(g) }))
)

interface GroupData {
  key: string
  label: string
  values: number[]
  rows: Row[]
  stats: BoxStats | null
}

const groups = computed<GroupData[]>(() => {
  const { groups: list } = groupValues(props.data ?? [], {
    groupField: props.groupField,
    valueField: props.valueField,
    groups: groupInputs.value,
  })
  const out = list.map((g) => ({ ...g, stats: boxStats(g.values, { method: props.quartileMethod, whisker: props.whisker }) }))
  if (props.sort !== 'none') {
    const dir = props.sort === 'median-asc' ? 1 : -1
    // 沒有數值的組放最後
    out.sort((a, b) => (a.stats && b.stats ? dir * (a.stats.median - b.stats.median) : a.stats ? -1 : b.stats ? 1 : 0))
  }
  return out
})

function eventOf(index: number): BoxPlotGroupEvent {
  const g = groups.value[index]
  return { key: g.key, label: g.label, stats: g.stats ? { ...g.stats, outliers: [...g.stats.outliers] } : null, rows: g.rows.map((r) => toRaw(r)) }
}

// 掛載時也送一次
watch(groups, (list) => emit('stats-change', list.map((_, i) => eventOf(i))), { immediate: true })

const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 3, domain.value[1] - domain.value[0], 4))

// === 版面 ===

const TITLE_H = 24
const containerStyle = computed(() => ({
  width: props.autoResize ? '100%' : `${props.width}px`,
  height: props.autoResize ? '100%' : `${props.height}px`,
}))

/** 選取摘要列：至少一列高；窄的畫面比較兩組時要兩列，先留好，點選時圖才不會往下掉。文字更長時量實際高度 */
const compareMinH = computed(() => (effectiveWidth.value < 480 ? 42 : 22))
const compareRowMeasured = ref(0)
const compareRowH = computed(() => (props.selectable ? Math.max(compareMinH.value, compareRowMeasured.value) : 0))
/** svg 上方的高度（標題＋摘要列） */
const topH = computed(() => (props.title ? TITLE_H : 0) + compareRowH.value)

const svgHeight = computed(() => Math.max(0, effectiveHeight.value - topH.value))

const domain = computed<[number, number]>(() => {
  if (props.valueDomain) return props.valueDomain
  let lo = Infinity
  let hi = -Infinity
  for (const g of groups.value) {
    if (!g.stats) continue
    lo = Math.min(lo, g.stats.min)
    hi = Math.max(hi, g.stats.max)
  }
  for (const r of props.referenceLines) {
    if (!Number.isFinite(r.value)) continue
    lo = Math.min(lo, r.value)
    hi = Math.max(hi, r.value)
  }
  if (!Number.isFinite(lo)) return [0, 1]
  if (lo === hi) return [lo - 1, hi + 1]
  const pad = (hi - lo) * 0.05
  return [lo - pad, hi + pad]
})

/** 先用暫定的高度算刻度，量出最寬的刻度文字當左邊界 */
const yScale = computed(() => {
  const bottom = (props.showCount ? 36 : 22) + props.margin.bottom
  const h = Math.max(0, svgHeight.value - props.margin.top - bottom)
  return d3.scaleLinear().domain(domain.value).range([h, 0]).nice()
})

const plotHeight = computed(() => yScale.value.range()[0])

const yTicks = computed(() => {
  const ys = yScale.value
  const count = Math.max(2, Math.floor(plotHeight.value / 40))
  const ticks = ys.ticks(count)
  const text = ticksFormat(ticks, props.valueFormat)
  return ticks.map((v) => ({ value: v, y: ys(v), label: text(v) }))
})

const plotLeft = computed(() => {
  let w = 0
  for (const t of yTicks.value) w = Math.max(w, estimateTextWidth(t.label, 11))
  return props.margin.left + Math.ceil(w) + 12 + (props.yLabel ? 18 : 0)
})

const plotWidth = computed(() => Math.max(0, effectiveWidth.value - plotLeft.value - props.margin.right))

// === 選取與門檻 ===

const selectedKeys = ref<string[]>([...(props.selected ?? [])])
watch(
  () => props.selected,
  (v) => {
    selectedKeys.value = [...(v ?? [])]
  }
)
/** 選取的組（依選取順序；不存在的 key 略過） */
const selectedGroups = computed(() => {
  if (!props.selectable) return []
  return selectedKeys.value.flatMap((k) => {
    const g = groups.value.find((x) => x.key === k)
    return g ? [g] : []
  })
})

const probeValue = ref<number | null>(props.probe ?? null)
watch(
  () => props.probe,
  (v) => {
    probeValue.value = v ?? null
  }
)

const highlightTarget = computed(() => {
  const k = props.highlightKey
  return k === null || k === undefined || k === '' ? null : String(k)
})

const diamond = (x: number, y: number, r: number) => `M${x},${y - r}L${x + r},${y}L${x},${y + r}L${x - r},${y}Z`

interface PointView {
  i: number
  x: number
  y: number
  outlier: boolean
}

interface GroupView {
  key: string
  index: number
  label: string
  labelText: string
  x0: number
  bandW: number
  cx: number
  boxW: number
  capW: number
  color: string
  dimmed: boolean
  selected: boolean
  stats: BoxStats | null
  box: { q1: number; median: number; q3: number; whiskerLow: number; whiskerHigh: number; mean: number } | null
  violinPath: string | null
  points: PointView[]
}

const groupViews = computed<GroupView[]>(() => {
  const n = groups.value.length
  if (!n) return []
  const ys = yScale.value
  const bandW = plotWidth.value / n
  const violin = props.mode === 'violin'
  // 箱子最寬 56px；小提琴時中間的箱子窄一點
  const boxW = Math.max(4, Math.min(bandW * (violin ? 0.14 : 0.5), violin ? 14 : 56))
  const violinHalf = Math.min(bandW * 0.42, 80)
  const hasHighlight = highlightTarget.value !== null && groups.value.some((g) => g.key === highlightTarget.value)
  const short = nameClipper(groups.value.map((g) => g.label), bandW - 4)

  // 小提琴：各組用同一個密度比例（寬度可以比較），以最大密度撐滿
  const densities = groups.value.map((g) => (violin && g.stats ? kernelDensity(g.values, silvermanBandwidth(g.stats)) : []))
  let maxDensity = 0
  for (const d of densities) for (const p of d) maxDensity = Math.max(maxDensity, p.density)

  return groups.value.map((g, i) => {
    const x0 = i * bandW
    const cx = x0 + bandW / 2
    const dimmed = hasHighlight && g.key !== highlightTarget.value
    const color = dimmed ? chartPalette.muted : props.color || chartPalette.primary
    const s = g.stats
    let violinPath: string | null = null
    if (violin && densities[i].length && maxDensity > 0) {
      const w = (d: number) => (d / maxDensity) * violinHalf
      const right = densities[i].map((p) => `${cx + w(p.density)},${ys(p.value)}`)
      const left = densities[i].map((p) => `${cx - w(p.density)},${ys(p.value)}`).reverse()
      violinPath = `M${right.join('L')}L${left.join('L')}Z`
    }
    const points: PointView[] = []
    if (s && props.showPoints !== 'none') {
      const spread = Math.min(bandW * 0.3, 24)
      g.values.forEach((v, j) => {
        const outlier = v < s.lowerFence || v > s.upperFence
        if (props.showPoints === 'outliers' && !outlier) return
        points.push({ i: j, x: props.showPoints === 'all' ? cx + jitter(j) * spread : cx, y: ys(v), outlier })
      })
    }
    return {
      key: g.key,
      index: i,
      label: g.label,
      labelText: short(g.label),
      x0,
      bandW,
      cx,
      boxW,
      capW: Math.max(4, boxW * 0.5),
      color,
      dimmed,
      selected: selectedKeys.value.includes(g.key),
      stats: s,
      box: s
        ? { q1: ys(s.q1), median: ys(s.median), q3: ys(s.q3), whiskerLow: ys(s.whiskerLow), whiskerHigh: ys(s.whiskerHigh), mean: ys(s.mean) }
        : null,
      violinPath,
      points,
    }
  })
})

const referenceViews = computed(() =>
  props.referenceLines
    .filter((r) => Number.isFinite(r.value))
    .map((r) => ({ y: yScale.value(r.value), label: r.label ?? fmt(r.value), color: r.color ?? chartTheme.danger }))
)

const ariaSummary = computed(() => {
  const l = i18n.value
  const name = props.title || l.boxPlot.title
  const list = groups.value.filter((g) => g.stats)
  if (!list.length) return l.chart.empty(name)
  const widest = [...list].sort((a, b) => b.stats!.iqr - a.stats!.iqr)[0]
  return l.chart.titled(name, l.boxPlot.summary(groups.value.length, widest.label, fmt(widest.stats!.iqr), groupViews.value.some((g) => g.points.length))) + (props.probeable ? l.boxPlot.probeKeyHint : '')
})

// === 提示框 ===

/** 滑過的組與資料點記的是哪一組、哪一筆：資料更新後順序或筆數變了，還是同一個 */
const hoverKey = ref<string | null>(null)
const hoverRow = shallowRef<Record<string, unknown> | null>(null)
const hoverIndex = computed<number | null>(() => {
  const i = hoverKey.value === null ? -1 : groups.value.findIndex((g) => g.key === hoverKey.value)
  return i < 0 ? null : i
})
const hoverPoint = computed<number | null>(() => {
  if (hoverIndex.value === null || !hoverRow.value) return null
  const rows = groups.value[hoverIndex.value].rows.map((d) => toRaw(d))
  const j = findItem(hoverRow.value, rows, { id: (d) => (props.nameField ? d[props.nameField] : null), mark: rowMark })
  return j < 0 ? null : j
})
/** 用鍵盤移到的：提示框對齊箱子，不是游標 */
let atBox = false
const tooltipData = ref<BoxPlotTooltip | null>(null)
const tooltipVisible = ref(false)
const liveText = ref('')

const tooltipRows = computed<[string, string][]>(() => {
  const t = tooltipData.value
  if (!t) return []
  if (props.customRenderers.tooltip) return props.customRenderers.tooltip(t)
  const s = t.stats
  const b = i18n.value.boxPlot
  if (!s) return [[b.n, '0']]
  const rows: [string, string][] = [
    [b.n, String(s.n)],
    [b.max, fmt(s.max)],
    ['Q3', fmt(s.q3)],
    [b.median, fmt(s.median)],
    ['Q1', fmt(s.q1)],
    [b.min, fmt(s.min)],
    [i18n.value.chart.mean, fmt(s.mean)],
    [b.sd, fmt(s.sd)],
    [b.iqr, fmt(s.iqr)],
  ]
  if (s.outliers.length) rows.push([b.outliers, b.outlierCount(s.outliers.length)])
  const view = probeView.value
  if (view) {
    const share = shareAtLeast(groups.value.find((g) => g.key === t.key)?.values ?? [], view.value)
    if (share !== null) rows.push([view.label, pct(share)])
  }
  return rows
})

const vTip = useTooltipFit()
const tooltipStyle = computed(() => {
  const t = tooltipData.value
  if (!t) return {}
  return tooltipPlacement(t.position.containerX, t.position.containerY, effectiveWidth.value, effectiveHeight.value)
})

function pointEventOf(index: number, j: number): BoxPlotPointEvent {
  const g = groups.value[index]
  const v = g.values[j]
  const s = g.stats!
  return { group: g.key, groupLabel: g.label, value: v, outlier: v < s.lowerFence || v > s.upperFence, datum: toRaw(g.rows[j]) }
}

function relative(event: MouseEvent): { x: number; y: number } {
  const rect = containerRef.value?.getBoundingClientRect()
  return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) }
}

/** 提示框的內容：那一組的統計，指在資料點上時加上那一點 */
function detailOf(index: number, j: number | null): Omit<BoxPlotTooltip, 'position'> {
  if (j === null) return { ...eventOf(index), point: null }
  const ev = pointEventOf(index, j)
  return { ...eventOf(index), point: { ...ev, name: props.nameField ? String(ev.datum[props.nameField] ?? '') : '' } }
}
/** 鍵盤移到時提示框的位置：箱子右邊、中位數的高度，停在資料點上時是那一點旁邊 */
function spotOf(index: number, j: number | null = null): { containerX: number; containerY: number } {
  const g = groupViews.value[index]
  const top = topH.value + props.margin.top
  const p = j === null ? undefined : g.points.find((v) => v.i === j)
  if (p) return { containerX: plotLeft.value + p.x + 4, containerY: top + p.y }
  return { containerX: plotLeft.value + g.cx + g.boxW, containerY: top + (g.box?.median ?? plotHeight.value / 2) }
}
// 🔧 資料更新時滑鼠沒動，提示框還是舊的統計
useLiveTooltip(
  tooltipData,
  tooltipVisible,
  () => {
    const i = hoverIndex.value
    return i === null ? null : { ...detailOf(i, hoverPoint.value), ...(atBox ? { position: spotOf(i, hoverPoint.value) } : {}) }
  },
  clearHover
)

function showGroup(index: number, x: number, y: number): void {
  const changed = hoverIndex.value !== index || hoverPoint.value !== null || !tooltipVisible.value
  hoverKey.value = groups.value[index].key
  hoverRow.value = null
  tooltipData.value = { ...detailOf(index, null), position: { containerX: x, containerY: y } }
  tooltipVisible.value = true
  if (changed) {
    emit('group-hover', eventOf(index))
    emit('tooltip-show', tooltipData.value)
  }
}

function onGroupEnter(index: number, event: MouseEvent): void {
  const p = relative(event)
  atBox = false
  showGroup(index, p.x, p.y)
}

function onGroupMove(index: number, event: MouseEvent): void {
  // 指在資料點上時，提示框留給那一點
  if (hoverPoint.value !== null && hoverIndex.value === index) return
  const p = relative(event)
  atBox = false
  showGroup(index, p.x, p.y)
}

function showPoint(index: number, j: number, position: { containerX: number; containerY: number }): void {
  const g = groups.value[index]
  hoverKey.value = g.key
  hoverRow.value = toRaw(g.rows[j])
  tooltipData.value = { ...detailOf(index, j), position }
  tooltipVisible.value = true
  emit('point-hover', pointEventOf(index, j))
  emit('tooltip-show', tooltipData.value)
}

function onPointEnter(index: number, j: number, event: MouseEvent): void {
  const p = relative(event)
  atBox = false
  showPoint(index, j, { containerX: p.x, containerY: p.y })
}

function clearHover(): void {
  if (hoverKey.value === null && !tooltipVisible.value) return
  hoverKey.value = null
  hoverRow.value = null
  tooltipVisible.value = false
  emit('tooltip-hide')
}

/**
 * 從箱子或目前的點往上（1）、往下（-1）一個：由低到高是中位數以下的點、箱子（null）、中位數以上的點。
 * 到底了就停在原處
 */
function pointBeside(index: number, dir: 1 | -1): number | null {
  const { values, stats } = groups.value[index]
  const drawn = groupViews.value[index].points.map((p) => p.i).sort((a, b) => values[a] - values[b] || a - b)
  const below = drawn.filter((i) => values[i] < stats!.median)
  const stops = [...below, null, ...drawn.slice(below.length)]
  return stops[Math.max(0, Math.min(stops.length - 1, stops.indexOf(hoverPoint.value) + dir))]
}

/** 鍵盤：左右逐組、上下看這一組畫出來的點、Home／End、Enter 等同點擊 */
function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const n = groups.value.length
  if (!n) return
  const cur = hoverIndex.value
  // Shift + 上下：移動門檻線
  if (props.probeable && event.shiftKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
    event.preventDefault()
    const [lo, hi] = yScale.value.domain()
    const base = probeValue.value ?? (cur !== null ? groups.value[cur].stats?.median : null) ?? (lo + hi) / 2
    const step = d3.tickStep(lo, hi, 20) || 1
    setProbe(probeValue.value === null ? base : base + (event.key === 'ArrowUp' ? step : -step))
    announceProbe()
    return
  }
  let next: number
  let point: number | null = null
  switch (event.key) {
    case 'ArrowRight':
      next = cur === null ? 0 : Math.min(n - 1, cur + 1)
      break
    case 'ArrowLeft':
      next = cur === null ? 0 : Math.max(0, cur - 1)
      break
    case 'ArrowDown':
    case 'ArrowUp':
      next = cur ?? 0
      if (cur !== null && groups.value[cur].stats) point = pointBeside(cur, event.key === 'ArrowUp' ? 1 : -1)
      break
    case 'Home':
      next = 0
      break
    case 'End':
      next = n - 1
      break
    case 'Enter':
    case ' ':
      if (cur !== null && hoverPoint.value !== null) emit('point-click', pointEventOf(cur, hoverPoint.value))
      else if (cur !== null) onGroupClick(cur)
      event.preventDefault()
      return
    case 'Escape':
      // 先關提示框，再清選取，最後清門檻線
      if (hoverIndex.value !== null || tooltipVisible.value) clearHover()
      else if (selectedGroups.value.length) setSelected([])
      else if (probeValue.value !== null) setProbe(null)
      else return
      event.preventDefault()
      return
    default:
      return
  }
  event.preventDefault()
  const g = groupViews.value[next]
  const at = spotOf(next, point)
  atBox = true
  if (point !== null) {
    showPoint(next, point, at)
    const { name, value, outlier } = tooltipData.value!.point!
    liveText.value = i18n.value.chart.titled(g.label, `${name ? `${name} ` : ''}${fmt(value)}${outlier ? i18n.value.boxPlot.outlierMark : ''}`)
    return
  }
  showGroup(next, at.containerX, at.containerY)
  const s = g.stats
  liveText.value = s
    ? i18n.value.chart.titled(g.label, i18n.value.boxPlot.group(s.n, fmt(s.median), fmt(s.q1), fmt(s.q3), s.outliers.length))
    : i18n.value.chart.empty(g.label)
}

/** 比較的差值：比資料多顯示一位小數，不會出現一長串 */
const diffFormat = computed(() => props.valueFormat ?? d3.format(`,.${decimalsIn(groups.value.flatMap((g) => g.values), 6) + 1}~f`))

/** 差值加正負號；四捨五入後是 0 就不加 */
function signed(v: number): string {
  const f = diffFormat.value
  const s = f(Math.abs(v))
  if (s === f(0)) return s
  return `${v > 0 ? '+' : '\u2212'}${s}`
}
const ratioFormat = d3.format('.2~f')
const pct = (v: number) => `${Math.round(v * 100)}%`

const compareText = computed(() => {
  const list = selectedGroups.value
  const b = i18n.value.boxPlot
  if (!list.length) return ''
  if (list.length === 1 || !list[0].stats || !list[1].stats) {
    const g = list[list.length - 1]
    return g.stats ? b.selectedOne(g.label, fmt(g.stats.median), fmt(g.stats.iqr)) : i18n.value.chart.empty(g.label)
  }
  const [a, c] = list
  const r = boxCompare(a.stats!, c.stats!)
  return b.compare(c.label, a.label, signed(r.medianDiff), signed(r.meanDiff), r.iqrRatio === null ? null : ratioFormat(r.iqrRatio), r.overlap)
})

function setSelected(keys: string[]): void {
  selectedKeys.value = keys
  emit('update:selected', [...keys])
  liveText.value = keys.length ? compareText.value : i18n.value.boxPlot.cleared
}

/** 點組：送出 group-click；可選取時切換（第三組取代最早選的那組） */
function onGroupClick(index: number): void {
  emit('group-click', eventOf(index))
  if (!props.selectable) return
  const key = groups.value[index].key
  const cur = selectedKeys.value.filter((k) => groups.value.some((g) => g.key === k))
  if (cur.includes(key)) setSelected(cur.filter((k) => k !== key))
  else setSelected(cur.length < 2 ? [...cur, key] : [cur[1], key])
}

/** 門檻的最小單位：數值範圍的約 1/50 */
const probeStep = computed(() => {
  const [lo, hi] = yScale.value.domain()
  return d3.tickStep(lo, hi, 50) || 1
})

const probeView = computed(() => {
  const v = probeValue.value
  if (!props.probeable || v === null || !Number.isFinite(v) || !groups.value.length) return null
  const y = Math.max(0, Math.min(plotHeight.value, yScale.value(v)))
  return { y, value: v, label: i18n.value.boxPlot.probe(fmt(v)), shares: groups.value.map((g) => shareAtLeast(g.values, v)) }
})

function setProbe(v: number | null): void {
  let next = v
  if (next !== null) {
    const [lo, hi] = yScale.value.domain()
    const step = probeStep.value
    next = Number((Math.round(Math.max(lo, Math.min(hi, next)) / step) * step).toPrecision(12))
  }
  if (next === probeValue.value) return
  probeValue.value = next
  emit('update:probe', next)
}

/** 門檻比例最高的組（給螢幕閱讀器） */
function announceProbe(): void {
  const view = probeView.value
  if (!view) return
  let best = -1
  view.shares.forEach((s, i) => {
    if (s !== null && (best < 0 || s > (view.shares[best] as number))) best = i
  })
  if (best >= 0) liveText.value = i18n.value.boxPlot.probeLive(fmt(view.value), groups.value[best].label, pct(view.shares[best] as number))
}

function probeFromEvent(event: MouseEvent): number {
  const rect = svgRef.value?.getBoundingClientRect()
  const y = event.clientY - (rect?.top ?? 0) - props.margin.top
  return yScale.value.invert(Math.max(0, Math.min(plotHeight.value, y)))
}

const { onPointerdown: onProbeDown } = usePointerDrag<{ before: number | null }>({
  threshold: 0,
  start: (event) => {
    const before = probeValue.value
    // 手指按在數值軸上可能只是要捲動頁面：等放開或拖動再設
    if (!isTouch(event)) setProbe(probeFromEvent(event))
    return { before }
  },
  move: (event) => setProbe(probeFromEvent(event)),
  end: announceProbe,
  press: (event) => {
    setProbe(probeFromEvent(event))
    announceProbe()
  },
  cancel: ({ before }) => setProbe(before),
})

// 摘要列換行時量實際高度
watch(
  [compareText, effectiveWidth, () => props.selectable],
  async () => {
    await nextTick()
    compareRowMeasured.value = compareRowRef.value?.offsetHeight ?? 0
  },
  { flush: 'post', immediate: true }
)

// === 對外方法 ===

/** 每組的統計 */
function getStats(): BoxPlotGroupEvent[] {
  return groups.value.map((_, i) => eventOf(i))
}

onMounted(() => {
  emit('chart-ready', { width: effectiveWidth.value, height: effectiveHeight.value })
})

defineExpose({ containerRef, getStats })
</script>

<style scoped>
.box-plot-chart {
  position: relative;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
}

.bpc-title {
  height: 24px;
  line-height: 24px;
  padding: 0 8px;
}

.bpc-svg {
  display: block;
  overflow: visible;
  outline: none;
}

.bpc-svg:focus-visible {
  box-shadow: 0 0 0 2px rgb(var(--t-stroke-focus));
  border-radius: 4px;
}

.bpc-grid {
  stroke: rgb(var(--t-stroke-light));
  shape-rendering: crispEdges;
}

.bpc-baseline {
  stroke: rgb(var(--t-stroke-medium));
  shape-rendering: crispEdges;
}

.bpc-tick {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  fill: rgb(var(--t-content-tertiary));
}

.bpc-ylabel {
  font-size: 11px;
  fill: rgb(var(--t-content-secondary));
}

.bpc-hit {
  fill: transparent;
}

.bpc-group {
  cursor: pointer;
}

.bpc-group.is-hovered .bpc-hit {
  fill: rgb(var(--t-surface-secondary));
}

.bpc-label {
  font-size: 12px;
  fill: rgb(var(--t-content-primary));
}

.bpc-count {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  fill: rgb(var(--t-content-tertiary));
}

.bpc-group.is-dimmed .bpc-label {
  fill: rgb(var(--t-content-tertiary));
}

.bpc-violin {
  fill-opacity: 0.18;
  stroke-width: 1;
}

.bpc-whisker line {
  stroke-width: 1.5;
}

.bpc-box {
  fill-opacity: 0.22;
  stroke-width: 1.5;
}

/* 中位數用文字色的粗線：深淺主題下都比箱子的顏色明顯 */
.bpc-median {
  stroke: rgb(var(--t-content-primary));
  stroke-width: 2.5;
}

.bpc-mean {
  fill: rgb(var(--t-surface-primary));
  stroke: rgb(var(--t-content-primary));
  stroke-width: 1.5;
}

.bpc-point {
  stroke-width: 1.5;
  fill-opacity: 0.55;
}

.bpc-point.is-hovered {
  stroke-width: 2.5;
  stroke: rgb(var(--t-content-primary)) !important;
}

.bpc-reference line {
  stroke-width: 1.5;
  stroke-dasharray: 4 3;
}

.bpc-reference text {
  font-size: 11px;
  paint-order: stroke;
  stroke: rgb(var(--t-surface-primary));
  stroke-width: 3px;
  stroke-linejoin: round;
  fill: rgb(var(--t-content-secondary));
}

.bpc-compare-row {
  padding: 0 8px;
}

.bpc-selected-ring {
  fill: none;
  stroke-width: 1.5;
  pointer-events: none;
}

.bpc-share {
  font-size: 10px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  fill: rgb(var(--t-content-secondary));
  pointer-events: none;
}

.bpc-probe-hit {
  fill: transparent;
  cursor: ns-resize;
}

.bpc-probe line {
  stroke-width: 1.5;
}

.bpc-probe .bpc-probe-grab {
  stroke: transparent;
  stroke-width: 10px;
  cursor: ns-resize;
  /* SVG 裡的元素要是 block，touch-action 才有效 */
  display: block;
  touch-action: none;
}

/* 手指沒有滑鼠準：可以抓的範圍加寬 */
@media (pointer: coarse) {
  .bpc-probe .bpc-probe-grab {
    stroke-width: 28px;
  }
}

.bpc-probe text {
  font-size: 11px;
  font-weight: 600;
  paint-order: stroke;
  stroke: rgb(var(--t-surface-primary));
  stroke-width: 3px;
  stroke-linejoin: round;
  fill: rgb(var(--t-content-primary));
  pointer-events: none;
}

.bpc-tip-stats {
  display: grid;
  grid-template-columns: auto auto;
  gap: 0 12px;
  margin-top: 2px;
  font-variant-numeric: tabular-nums;
}

.bpc-tip-stats dt {
  color: rgb(var(--t-content-tertiary));
}

.bpc-tip-stats dd {
  text-align: right;
  color: rgb(var(--t-content-primary));
}
</style>
