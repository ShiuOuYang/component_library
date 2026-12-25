<template>
  <div class="horizon-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-content-secondary">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span class="inline-flex items-center gap-1" data-legend="above">
        <span class="inline-flex" aria-hidden="true"><span v-for="b in props.bands" :key="b" class="h-2.5 w-2.5" :style="{ background: bandColor(1, b - 1) }" /></span>
        {{ i18n.horizon.above }}
      </span>
      <span class="inline-flex items-center gap-1" data-legend="below">
        <span class="inline-flex" aria-hidden="true"><span v-for="b in props.bands" :key="b" class="h-2.5 w-2.5" :style="{ background: bandColor(-1, b - 1) }" /></span>
        {{ i18n.horizon.below }}
      </span>
      <span v-if="rows.length">{{ props.scale === 'shared' ? i18n.horizon.perBand(fmtValue(sharedBand)) : i18n.horizon.perRow }}</span>
    </div>

    <div ref="containerRef" class="relative" :style="{ height: `${chartHeight}px` }">
      <p v-if="!rows.length" class="flex h-full items-center justify-center text-sm text-content-tertiary">{{ props.emptyText ?? i18n.horizon.empty }}</p>
      <svg
        v-else
        ref="svgRef"
        :width="chartWidth"
        :height="chartHeight"
        class="block touch-pan-y touch-pinch-zoom select-none overflow-visible outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        role="group"
        tabindex="0"
        :aria-label="ariaLabel"
        :aria-describedby="`${uid}-hint`"
        @mousemove="onPointer"
        @pointermove="onTouchMove"
        @pointerdown="onPointerdown"
        @mouseleave="onLeave"
        @keydown="onKey"
        @blur="kbActive = false"
      >
        <defs>
          <clipPath :id="`${uid}-clip`"><rect :x="plotLeft" :y="0" :width="plotWidth" :height="chartHeight" /></clipPath>
        </defs>
        <!-- 時間刻度 -->
        <g aria-hidden="true">
          <g v-for="tk in ticks" :key="tk">
            <line :x1="x(tk)" :x2="x(tk)" :y1="M.top" :y2="axisY" :style="{ stroke: chartTheme.grid }" />
            <text :x="x(tk)" :y="axisY + 14" text-anchor="middle" font-size="11" :style="{ fill: chartTheme.textMuted }">{{ fmtTick(tk) }}</text>
          </g>
        </g>

        <g
          v-for="(r, i) in ordered"
          :key="orderedKeys[i]"
          :transform="`translate(0, ${rowTop(i)})`"
          :data-row="r.name"
          :data-selected="isSel(r) || undefined"
          :style="{ opacity: activeRow !== null && activeRow !== i ? 0.45 : 1, willChange: many ? 'opacity' : undefined }"
          class="cursor-pointer"
          @mouseenter="activeRow = i"
          @click="onRowClick(r)"
        >
          <rect :x="plotLeft" :y="0" :width="plotWidth" :height="rowH" :style="{ fill: chartTheme.surfaceMuted }" />
          <g :clip-path="`url(#${uid}-clip)`" :class="{ 'will-change-transform': many }">
            <template v-for="side in ([1, -1] as const)" :key="side">
              <path v-for="b in props.bands" :key="b" :d="bandPaths[i][side][b - 1]" :style="{ fill: bandColor(side, b - 1) }" :data-band="`${side > 0 ? 'p' : 'n'}${b - 1}`" />
            </template>
          </g>
          <rect v-if="isSel(r)" :x="0" :y="2" width="3" :height="Math.max(2, rowH - 4)" rx="1.5" :style="{ fill: chartTheme.accent }" data-selected-mark />
          <text :x="plotLeft - 8" :y="rowH / 2" dy="0.35em" text-anchor="end" font-size="12" :font-weight="isSel(r) ? 600 : undefined" :style="{ fill: chartTheme.text }"><title v-if="shortLabel(r.name) !== r.name">{{ r.name }}</title>{{ shortLabel(r.name) }}</text>
          <text
            v-if="readouts[i]"
            :x="chartWidth - 4"
            :y="rowH / 2"
            dy="0.35em"
            text-anchor="end"
            font-size="11"
            font-weight="600"
            :style="{ fill: readouts[i]!.color }"
            :data-range-mean="readouts[i]!.range || undefined"
            data-readout
          >
            {{ readouts[i]!.text }}
          </text>
          <rect v-if="kbActive && activeRow === i" :x="plotLeft - 1" :y="-1" :width="plotWidth + 2" :height="rowH + 2" fill="none" :style="{ stroke: chartTheme.accent }" stroke-width="2" />
        </g>

        <!-- 框選的期間（拖曳中也顯示） -->
        <rect
          v-if="rangeView"
          :x="rangeView.x"
          :y="M.top - 2"
          :width="rangeView.w"
          :height="axisY - M.top + 2"
          :class="{ 'is-dragging': rangeView.dragging }"
          :style="{ fill: chartTheme.accent, fillOpacity: 0.1, stroke: chartTheme.accent, strokeOpacity: 0.6 }"
          pointer-events="none"
          data-range-band
        />
        <!-- 十字線 -->
        <line v-if="crossT !== null && inDomain(crossT)" :x1="x(crossT)" :x2="x(crossT)" :y1="M.top - 2" :y2="axisY" :style="{ stroke: chartTheme.text }" stroke-width="1" pointer-events="none" data-crosshair />
      </svg>

      <div
        v-if="tip"
        v-tip
        class="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs text-content-primary shadow-lg"
        :style="tip.style"
        data-export-ignore
        role="tooltip"
        data-tooltip
      >
        <div v-for="(line, k) in tip.lines" :key="k" :class="k === 0 ? 'font-medium' : 'text-content-secondary'">{{ line }}</div>
      </div>
    </div>

    <!-- 框選期間的摘要：偏高、偏低最多的序列 -->
    <div
      v-if="rangeSummary"
      class="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-stroke-light bg-surface-secondary px-3 py-1.5 text-xs text-content-secondary pointer-coarse:gap-y-2"
      data-range-summary
    >
      <span class="font-semibold text-content-primary" data-range-title>{{ i18n.horizon.rangeTitle(fmtTime(rangeSummary.from), fmtTime(rangeSummary.to)) }}</span>
      <span v-if="rangeSummary.highest" :style="{ color: chartTheme.danger }" data-range-highest>
        {{ i18n.horizon.highest(rangeSummary.highest.name, signed(rangeSummary.highest.meanDev, rangeSummary.highest.unit)) }}
      </span>
      <span v-if="rangeSummary.lowest" :style="{ color: chartTheme.accent }" data-range-lowest>
        {{ i18n.horizon.lowest(rangeSummary.lowest.name, signed(rangeSummary.lowest.meanDev, rangeSummary.lowest.unit)) }}
      </span>
      <button type="button" class="hz-link ml-auto touch-target" data-export-ignore data-clear-range @click="clearRange">{{ i18n.horizon.clear }}</button>
    </div>

    <ChartHiddenTable>
      <table>
        <caption>{{ props.title || i18n.horizon.title }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ i18n.horizon.colName }}</th>
            <th scope="col">{{ i18n.horizon.colBaseline }}</th>
            <th scope="col">{{ i18n.horizon.colMin }}</th>
            <th scope="col">{{ i18n.horizon.colMax }}</th>
            <th scope="col">{{ i18n.horizon.colMean }}</th>
            <th scope="col">{{ i18n.horizon.colLast }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(r, i) in ordered" :key="orderedKeys[i]">
            <th scope="row">{{ r.name }}</th>
            <td>{{ fmtValue(r.baseline, r.unit) }}</td>
            <template v-if="r.stats">
              <td>{{ fmtValue(r.stats.min, r.unit) }}</td>
              <td>{{ fmtValue(r.stats.max, r.unit) }}</td>
              <td>{{ fmtValue(r.stats.mean, r.unit) }}</td>
              <td>{{ r.stats.last === null ? i18n.horizon.noData : fmtValue(r.stats.last, r.unit) }}</td>
            </template>
            <td v-else colspan="4">{{ i18n.horizon.noData }}</td>
          </tr>
        </tbody>
      </table>
    </ChartHiddenTable>
    <p :id="`${uid}-hint`" class="sr-only">{{ i18n.horizon.hint }}</p>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import * as d3 from 'd3'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { useSpanDrag } from './composables/useSpanDrag'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameRows } from './composables/useFrameHeight'
import { useItemCursor } from './composables/useItemCursor'
import { usePresent } from './composables/usePresent'
import { useKeepFocus } from './composables/useKeepFocus'
import { axisRoom } from './utils/axisLabels'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { uniqueKeys } from './utils/trackItems'
import {
  bandFraction,
  bandSize,
  horizonExtent,
  horizonRows,
  horizonTimes,
  pointAt,
  sortHorizonRows,
  summarizeHorizonRange,
  toTime,
  typicalStep,
  type HorizonPoint,
  type HorizonRangeSummary,
  type HorizonRow,
  type HorizonSeriesInput,
  type HorizonSort,
  type HorizonTime,
} from './utils/horizon'
import { numberText } from './utils/numberText'
import { MANY_DOTS, lineRows } from './utils/thin'
import type { XDomain } from './types/chart.types'
import { useLocale } from '../shared/config'
import { nameClipper } from '../shared/textClip'
import { isShortcut } from '../shared/typing'
import { maxOf } from './utils/extent'

/**
 * HorizonChart —— 地平線圖（大量時間序列）
 *
 * 用途：幾十個感測器 / 機台的趨勢放在同一張圖比較 —— 每條只佔一列（約 28px），數值減掉基準線（0、平均或設定值）後，
 * 高於基準的一種顏色、低於基準的另一種顏色，切成幾層摺疊、越深代表偏離越多。哪台什麼時候偏高、偏低一眼看出。
 *
 * - 十字線：滑過時所有列對齊同一時間、右側列出該時間的值；可用 useChartSync 跟其他圖表同步（crosshair / crosshairValue）
 * - scale：每列各自比例（看每條的形狀）或共用比例（比較誰偏離最多）；sort 依最大偏離 / 平均 / 最新值 / 名稱排序
 * - 鍵盤：Tab 進入後 ←→ 移動時間、↑↓ 換列、Home / End、Esc；附隱藏的統計表
 */

interface HorizonChartProps {
  series: HorizonSeriesInput[]
  width?: number
  /** 每列高度（px） */
  rowHeight?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  /** 層數（每一邊） */
  bands?: number
  /** 基準線：數字或每條用自己的平均；各序列的 baseline 優先 */
  baseline?: number | 'mean'
  /** 每列各自比例或共用比例 */
  scale?: 'row' | 'shared'
  sort?: HorizonSort
  /** 高於 / 低於基準線的顏色 */
  positiveColor?: string
  negativeColor?: string
  /** 顯示的時間範圍（可跟 useChartSync 的 xDomain 同步） */
  xDomain?: XDomain | null
  /** 十字線 */
  crosshair?: boolean
  /** 外部的十字線位置（useChartSync） */
  crosshairValue?: HorizonTime | null
  /** 右側顯示十字線（或最新）時間的值 */
  showValues?: boolean
  /** 預設單位（序列自己的 unit 優先） */
  unit?: string
  valueFormat?: ((value: number) => string) | null
  timeFormat?: ((t: Date) => string) | null
  emptyText?: string
  /** 框選的期間（v-model:range）；拖曳或 Shift + ←→ 設定 */
  range?: [HorizonTime, HorizonTime] | null
  /** 拖曳框選期間 */
  enableRangeSelect?: boolean
  /** 釘選的序列名稱（v-model:selected）；點一列或 Enter 切換 */
  selected?: string[]
  /** 釘選的列移到最上面 */
  pinSelected?: boolean
}

const i18n = useLocale()
const props = withDefaults(defineProps<HorizonChartProps>(), {
  width: 720,
  rowHeight: 28,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  bands: 3,
  baseline: 0,
  scale: 'row',
  sort: 'none',
  positiveColor: chartPalette.critical,
  negativeColor: chartPalette.primary,
  xDomain: null,
  crosshair: true,
  crosshairValue: null,
  showValues: true,
  unit: '',
  valueFormat: null,
  timeFormat: null,
  emptyText: undefined,
  range: null,
  enableRangeSelect: true,
  selected: () => [],
  pinSelected: true,
})

const emit = defineEmits<{
  /** 十字線移動（離開時為 null）；給 useChartSync 用 */
  (e: 'crosshair-move', value: Date | null): void
  (e: 'row-click', row: HorizonRow): void
  (e: 'range-select', summary: HorizonRangeSummary): void
  (e: 'update:range', range: [Date, Date] | null): void
  (e: 'update:selected', names: string[]): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()
useKeepFocus()

const uid = useId()
const containerRef = ref<HTMLElement | null>(null)
// 高度由列數決定，只跟著容器寬度（height 不會用到）
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))

// ---- 資料 ----
const rows = computed(() => horizonRows(props.series, props.baseline))
const baseOrdered = computed(() => sortHorizonRows(rows.value, props.sort))
// ---- 釘選 ----
/** 釘選的列；這批資料裡沒有的不算，但記著 */
const selLocal = usePresent(ref<string[]>([...props.selected]), () => rows.value.map((r) => r.name))
watch(
  () => props.selected,
  (v) => (selLocal.value = [...v])
)
const selSet = computed(() => new Set(selLocal.value))
const isSel = (r: HorizonRow) => selSet.value.has(r.name)
/** 顯示順序：釘選的列（依原本排序）在最上面 */
const ordered = computed(() => (props.pinSelected && selLocal.value.length ? [...baseOrdered.value.filter(isSel), ...baseOrdered.value.filter((r) => !isSel(r))] : baseOrdered.value))
const sharedMax = computed(() => maxOf(rows.value.map((r) => r.stats?.maxAbs ?? 0), 0))
const sharedBand = computed(() => bandSize(sharedMax.value, props.bands))
const bandOf = (r: HorizonRow) => (props.scale === 'shared' ? sharedBand.value : bandSize(r.stats?.maxAbs ?? 0, props.bands))
const times = computed(() => horizonTimes(rows.value))

// ---- 版面 ----
const GAP = 2
const M = { top: 4, bottom: 22 }
const chartWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
const labelW = computed(() => Math.min(chartWidth.value * 0.28, axisRoom(rows.value.map((r) => r.name), 12, { min: 40, beside: 6 })))
const plotLeft = computed(() => labelW.value + 8)
const valueW = computed(() => (props.showValues ? 68 : 8))
const plotWidth = computed(() => Math.max(20, chartWidth.value - plotLeft.value - valueW.value))
/** 每列的高度：在 ChptChartFrame 裡配合外框加高或縮一點，其他地方就是 rowHeight */
const rowH = useFrameRows(props, {
  rowHeight: () => props.rowHeight,
  rows: () => ordered.value.length,
  extra: () => M.top + M.bottom + (Math.max(1, ordered.value.length) - 1) * GAP,
})
const chartHeight = computed(() => M.top + Math.max(1, ordered.value.length) * (rowH.value + GAP) - GAP + M.bottom)
const axisY = computed(() => chartHeight.value - M.bottom)
const rowTop = (i: number) => M.top + i * (rowH.value + GAP)

const domain = computed<[number, number]>(() => {
  const d = props.xDomain
  if (d && d.length === 2 && typeof d[0] !== 'string') {
    const a = toTime(d[0] as number | Date)
    const b = toTime(d[1] as number | Date)
    if (Number.isFinite(a) && Number.isFinite(b) && b > a) return [a, b]
  }
  const e = horizonExtent(rows.value)
  return e && e[1] > e[0] ? e : e ? [e[0] - 1, e[0] + 1] : [0, 1]
})
const xScale = computed(() => d3.scaleLinear().domain(domain.value).range([plotLeft.value, plotLeft.value + plotWidth.value]))
const x = (t: number) => xScale.value(t)
const inDomain = (t: number) => t >= domain.value[0] && t <= domain.value[1]
const ticks = computed(() => {
  const n = Math.max(2, Math.floor(plotWidth.value / 110))
  return d3.scaleTime().domain(domain.value).ticks(n).map((d) => d.getTime())
})

// ---- 層 ----
/** ✅ 點很多時每一列的色帶各自一個圖層：滑到別列時其他列只變淡，不用重畫 */
const many = computed(() => d3.sum(rows.value, (r) => r.points.length) > MANY_DOTS)
/** ✅ 每一列每一層的形狀：滑過時不用重算 */
const bandPaths = computed(() =>
  ordered.value.map((r) => {
    const size = bandOf(r)
    const h = rowH.value
    const px = r.points.map((p) => x(p.t))
    const drawn = lineRows(px, r.points.map((p) => p.d ?? NaN))
    const area = (side: 1 | -1, band: number) => {
      const level = drawn.map((k) => bandFraction(r.points[k].d, band, size, side))
      return (
        d3
          .area<number>()
          .defined((j) => level[j] !== null)
          .x((j) => px[drawn[j]])
          .y0(h)
          .y1((j) => h - level[j]! * h)(
          // 一直沒到這一層（或一直超過）的一段平平的，只要頭尾
          d3.range(drawn.length).filter((j) => level[j] !== level[j - 1] || level[j] !== level[j + 1]),
        ) ?? ''
      )
    }
    const bands = d3.range(props.bands)
    return { 1: bands.map((b) => area(1, b)), [-1]: bands.map((b) => area(-1, b)) } as Record<1 | -1, string[]>
  }),
)
/** 第 band 層的顏色：越外層越深 */
function bandColor(side: 1 | -1, band: number): string {
  const c = side > 0 ? props.positiveColor : props.negativeColor
  const pct = Math.round(30 + (70 * (band + 1)) / Math.max(1, props.bands))
  return `color-mix(in srgb, ${c} ${pct}%, rgb(var(--t-surface-primary)))`
}

// ---- 文字 ----
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 4, sharedMax.value))
const fmtValue = (v: number, unit?: string) => {
  const u = unit ?? props.unit
  return u ? `${fmt(v)} ${u}` : fmt(v)
}
const span = computed(() => domain.value[1] - domain.value[0])
const DAY = 86_400_000
function fmtTick(t: number): string {
  const d = new Date(t)
  if (props.timeFormat) return props.timeFormat(d)
  if (span.value <= 2 * DAY) return d3.timeFormat(d.getHours() === 0 && d.getMinutes() === 0 ? '%m/%d' : '%H:%M')(d)
  return d3.timeFormat('%m/%d')(d)
}
function fmtTime(t: number): string {
  const d = new Date(t)
  if (props.timeFormat) return props.timeFormat(d)
  return d3.timeFormat(span.value <= 2 * DAY ? '%m/%d %H:%M' : '%Y-%m-%d %H:%M')(d)
}
const signed = (v: number, unit?: string) => (v > 0 ? `+${fmtValue(v, unit)}` : fmtValue(v, unit))
const shortLabel = computed(() => nameClipper(rows.value.map((r) => r.name), labelW.value - 4, { min: 3 }))

// ---- 十字線 ----
const hoverT = ref<number | null>(null)
const externalT = computed(() => {
  const v = props.crosshairValue
  if (v === null || v === undefined) return null
  const t = toTime(v)
  return Number.isFinite(t) ? t : null
})
const crossT = computed(() => (props.crosshair ? (hoverT.value ?? externalT.value) : null))
/** 資料裡每一列的 key */
const keys = computed(() => uniqueKeys(props.series.map((s) => s.name)))
const orderedKeys = computed(() => ordered.value.map((r) => keys.value[r.index]))
const activeRow = useItemCursor(() => orderedKeys.value)
const kbActive = ref(false)

/** 每一列的資料大約隔多久一點 */
const steps = computed(() => new Map(rows.value.map((r) => [r, typicalStep(r.points)])))
function valueAt(r: HorizonRow, t: number): HorizonPoint | null {
  const p = pointAt(r.points, t, steps.value.get(r)! * 1.5)
  return p && p.v !== null ? p : null
}
function readout(r: HorizonRow): { text: string; color: string; range?: boolean } | null {
  const t = crossT.value
  // 有框選期間、沒有十字線時：顯示期間平均
  if (t === null && rangeSummary.value) {
    const st = rangeSummary.value.rows.find((s) => s.name === r.name)
    if (!st) return null
    return { text: i18n.value.horizon.rangeMean(fmtValue(st.mean, r.unit)), color: st.meanDev > 0 ? chartTheme.danger : st.meanDev < 0 ? chartTheme.accent : chartTheme.textMuted, range: true }
  }
  const p = t === null ? (r.stats?.last != null ? { v: r.stats.last, d: r.stats.last - r.baseline } : null) : valueAt(r, t)
  if (!p || p.v === null) return null
  return { text: fmtValue(p.v, r.unit), color: p.d! > 0 ? chartTheme.danger : p.d! < 0 ? chartTheme.accent : chartTheme.textMuted }
}
const readouts = computed(() => (props.showValues ? ordered.value.map(readout) : []))
function lines(r: HorizonRow, t: number | null): string[] {
  const s = i18n.value.horizon
  const out = [r.name]
  const p = t === null ? null : valueAt(r, t)
  if (t !== null) out.push(fmtTime(p?.t ?? t))
  if (p) out.push(fmtValue(p.v!, r.unit), s.deviation(signed(p.d!, r.unit), fmtValue(r.baseline, r.unit)))
  else out.push(s.noData)
  return out
}
const vTip = useTooltipFit()
const tip = computed(() => {
  const i = activeRow.value
  const r = i === null ? undefined : ordered.value[i]
  const t = crossT.value
  if (!r || t === null || (!hoverT.value && !kbActive.value)) return null
  return { lines: lines(r, t), style: tooltipPlacement(x(t), rowTop(i!) + rowH.value, chartWidth.value, chartHeight.value) }
})

function onPointer(e: MouseEvent): void {
  if (!props.crosshair) return
  const svg = e.currentTarget as SVGSVGElement
  const box = svg.getBoundingClientRect()
  const px = e.clientX - box.left
  const py = e.clientY - box.top
  const row = Math.floor((py - M.top) / (rowH.value + GAP))
  const inRows = row >= 0 && row < ordered.value.length
  if (px < plotLeft.value || px > plotLeft.value + plotWidth.value || py > axisY.value) {
    // 🔧 移到名稱、數值上時只收起十字線：那一列還是可以點的，照樣強調
    activeRow.value = inRows ? row : null
    clearCross()
    return
  }
  hoverT.value = xScale.value.invert(px)
  if (inRows) activeRow.value = row
  emit('crosshair-move', new Date(hoverT.value))
}
function onLeave(): void {
  activeRow.value = null
  clearCross()
}
function clearCross(): void {
  if (hoverT.value === null) return
  hoverT.value = null
  emit('crosshair-move', null)
}
// 資料往前推，正在看的時間已經不在圖上
watch(domain, () => {
  if (hoverT.value === null || inDomain(hoverT.value)) return
  kbActive.value = false
  onLeave()
})
const { onPointermove: onTouchMove } = useTouchHover(containerRef, {
  clear: onLeave,
  // 可以拖曳選期間時，左右滑就是選期間
  follow: (e) => {
    if (!props.enableRangeSelect) onPointer(e)
  },
  data: () => props.series,
})

// ---- 鍵盤 ----
const announcement = ref('')
function onKey(e: KeyboardEvent): void {
  if (isShortcut(e)) return
  const ts = times.value.filter(inDomain)
  if (!ts.length) return
  const n = ordered.value.length
  let t = crossT.value
  let row = activeRow.value ?? 0
  const idx = t === null ? -1 : d3.bisectLeft(ts, t)
  const extending = e.shiftKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')
  if (!extending) anchor = null
  else anchor ??= t ?? ts[ts.length - 1]
  if (e.key === 'Enter' || e.key === ' ') {
    const r = ordered.value[row]
    if (!r) return
    e.preventDefault()
    onRowClick(r)
    return
  }
  if (e.key === 'ArrowRight') t = ts[Math.min(ts.length - 1, t === null ? 0 : ts[idx] === t ? idx + 1 : idx)]
  else if (e.key === 'ArrowLeft') t = ts[Math.max(0, t === null ? ts.length - 1 : idx - 1)]
  else if (e.key === 'Home') t = ts[0]
  else if (e.key === 'End') t = ts[ts.length - 1]
  else if (e.key === 'ArrowDown') row = Math.min(n - 1, row + 1)
  else if (e.key === 'ArrowUp') row = Math.max(0, row - 1)
  else if (e.key === 'Escape') {
    // 分層：先收十字線與 tooltip，再清除期間，最後取消釘選
    if (hoverT.value !== null || kbActive.value) {
      kbActive.value = false
      onLeave()
    } else if (rangeLocal.value) clearRange()
    else if (selLocal.value.length) {
      setSelected([])
      announcement.value = i18n.value.horizon.cleared
    } else return
    e.preventDefault()
    return
  } else return
  e.preventDefault()
  kbActive.value = true
  t ??= ts[ts.length - 1]
  hoverT.value = t
  activeRow.value = row
  emit('crosshair-move', new Date(t))
  if (extending && anchor !== null && anchor !== t) {
    setRange(anchor, t)
    return
  }
  announcement.value = lines(ordered.value[row], t).join(i18n.value.horizon.separator)
}

// ---- 框選期間 ----
const rangeLocal = ref<[number, number] | null>(null)
function syncRange(v: [HorizonTime, HorizonTime] | null | undefined): void {
  if (!v) {
    rangeLocal.value = null
    return
  }
  const a = toTime(v[0])
  const b = toTime(v[1])
  rangeLocal.value = Number.isFinite(a) && Number.isFinite(b) && a !== b ? [Math.min(a, b), Math.max(a, b)] : null
}
syncRange(props.range)
watch(
  () => props.range,
  (v) => syncRange(v)
)
const rangeSummary = computed(() => (rangeLocal.value ? summarizeHorizonRange(rows.value, rangeLocal.value[0], rangeLocal.value[1]) : null))
function setRange(a: number, b: number): void {
  rangeLocal.value = [Math.min(a, b), Math.max(a, b)]
  emit('update:range', [new Date(rangeLocal.value[0]), new Date(rangeLocal.value[1])])
  const s = rangeSummary.value!
  emit('range-select', s)
  announcement.value = [i18n.value.horizon.rangeTitle(fmtTime(s.from), fmtTime(s.to)), s.highest && i18n.value.horizon.highest(s.highest.name, signed(s.highest.meanDev, s.highest.unit)), s.lowest && i18n.value.horizon.lowest(s.lowest.name, signed(s.lowest.meanDev, s.lowest.unit))]
    .filter(Boolean)
    .join(i18n.value.horizon.separator)
}
function clearRange(): void {
  if (!rangeLocal.value) return
  rangeLocal.value = null
  emit('update:range', null)
  announcement.value = i18n.value.horizon.clearedRange
}
/** Shift + ←→ 延伸期間的起點 */
let anchor: number | null = null
const svgRef = ref<SVGSVGElement | null>(null)
// 🔧 拖曳的位置自己算：原本借用十字線的位置，crosshair 關掉就拖不出範圍
const { dragSpan, onPointerdown, consumeClick } = useSpanDrag({
  enabled: () => props.enableRangeSelect,
  indexAt: (e) => {
    const px = e.clientX - (svgRef.value?.getBoundingClientRect().left ?? 0)
    const inside = Math.max(plotLeft.value, Math.min(plotLeft.value + plotWidth.value, px))
    // 從列名上按下不算；拖出圖外就停在邊上
    return e.type === 'pointerdown' && px !== inside ? null : inside
  },
  onSelect: ([a, b]) => setRange(xScale.value.invert(a), xScale.value.invert(b)),
  threshold: 3,
})
const rangeView = computed(() => {
  const r = dragSpan.value ?? rangeLocal.value?.map((t) => x(t))
  if (!r) return null
  const x0 = Math.max(plotLeft.value, r[0])
  const x1 = Math.min(plotLeft.value + plotWidth.value, r[1])
  if (x1 <= x0) return null
  return { x: x0, w: Math.max(2, x1 - x0), dragging: !!dragSpan.value }
})

// ---- 點選列（釘選） ----
function setSelected(names: string[]): void {
  selLocal.value = names
  emit('update:selected', [...names])
}
function onRowClick(r: HorizonRow): void {
  if (consumeClick()) return
  emit('row-click', r)
  const on = !isSel(r)
  setSelected(on ? [...selLocal.value, r.name] : selLocal.value.filter((n) => n !== r.name))
  announcement.value = i18n.value.horizon.selectedText(r.name, on)
}

const ariaLabel = computed(() => i18n.value.horizon.ariaLabel(props.title || i18n.value.horizon.title, rows.value.length))

defineExpose({
  /** 排序後的列（含基準線與統計） */
  rows: () => ordered.value,
  /** 框選期間的摘要（沒有時為 null） */
  range: () => rangeSummary.value,
  /** 用程式框選期間；from 為 null 時清除 */
  selectRange: (from: HorizonTime | null, to?: HorizonTime) => {
    if (from === null) return clearRange()
    const a = toTime(from)
    const b = toTime(to ?? from)
    if (Number.isFinite(a) && Number.isFinite(b) && a !== b) setRange(a, b)
  },
  /** 用程式設定釘選的列 */
  select: (names: string[]) => setSelected(names.filter((n) => rows.value.some((r) => r.name === n))),
  /** 目前釘選的序列名稱 */
  selection: () => [...selLocal.value],
})
</script>

<style scoped>
.hz-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}
@media (hover: hover) and (pointer: fine) {
  .hz-link:hover {
    text-decoration: underline;
  }
}
.hz-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
