<template>
  <div ref="containerRef" class="diverging-bar-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>

    <!-- 圖例：滑過只亮那一級；點擊依那一級的比例排序，再點一次還原 -->
    <div v-if="hasData" class="flex flex-wrap items-center gap-1 text-xs text-content-secondary pointer-coarse:gap-y-2" role="group" :aria-label="t.legend" data-legend>
      <button
        v-for="(lv, li) in props.levels"
        :key="`${li}-${lv}`"
        type="button"
        class="relative inline-flex items-center gap-1 rounded py-0.5 pl-1.5 pr-3 hover:bg-surface-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-stroke-focus touch-target"
        :class="sortLevel === li ? 'bg-surface-secondary font-medium text-content-primary' : ''"
        :aria-pressed="sortLevel === li"
        :title="sortLevel === li ? t.sortReset : t.sortBy(lv)"
        :data-legend-item="li"
        @mouseenter="levelFocus = li"
        @mouseleave="levelFocus = null"
        @focus="levelFocus = li"
        @blur="levelFocus = null"
        @click="toggleSort(li)"
      >
        <span class="inline-block size-2.5 rounded-sm" :style="{ background: levelColor(li) }" aria-hidden="true"></span>{{ lv }}
        <!-- 箭頭放在右邊的留白裡：換一級排序時其他級不會移位 -->
        <span v-if="sortLevel === li" class="absolute right-0.5 top-1/2 -translate-y-1/2 text-[10px] leading-none" aria-hidden="true">↓</span>
      </button>
    </div>

    <p v-if="!hasData" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <div v-else class="relative">
      <svg
        :width="svgWidth"
        :height="svgHeight"
        class="db-svg block"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="clearHover"
        @mouseleave="clearHover"
      >
        <!-- 格線與刻度 -->
        <g aria-hidden="true">
          <line v-for="tk in ticks" :key="`g${tk}`" :x1="sx(tk)" :x2="sx(tk)" :y1="M.t" :y2="M.t + plotH" :style="{ stroke: chartTheme.grid }" />
          <text
            v-for="tk in ticks"
            :key="`t${tk}`"
            :x="sx(tk)"
            :y="M.t + plotH + 14"
            text-anchor="middle"
            class="text-[10px] tabular-nums"
            :style="{ fill: chartTheme.textMuted }"
          >{{ tickText(tk) }}</text>
        </g>

        <!-- 每一列：排序時平移過去 -->
        <g
          v-for="(r, ri) in sortedRows"
          :key="sortedKeys[ri]"
          class="db-row"
          :style="{ transform: `translate(0px, ${rowY(ri)}px)` }"
          :opacity="rowDim(ri) ? 0.4 : 1"
          :data-row="r.index"
          :data-selected="isSel(r) || undefined"
          aria-hidden="true"
        >
          <rect v-if="isSel(r)" :x="0" :y="barPad" width="3" :height="Math.max(1, bandH - barPad * 2)" rx="1.5" :style="{ fill: chartTheme.accent }" data-selected-mark />
          <text
            :x="M.l - totalsPad - 2"
            :y="bandH / 2"
            text-anchor="end"
            dominant-baseline="central"
            class="text-xs"
            :class="props.selectable ? 'cursor-pointer' : ''"
            :style="{ fill: activeRow === ri || isSel(r) ? chartTheme.text : chartTheme.textMuted, fontWeight: activeRow === ri || isSel(r) ? 600 : 400 }"
            data-row-label
            @click="toggleRow(r)"
          >{{ clip(r.label) }}<title>{{ r.label }}</title></text>
          <rect
            v-for="s in r.segments"
            :key="s.level"
            :x="s.side ? sideX(0) : sx(s.x0)"
            :y="barPad"
            :width="Math.max(0, s.side ? sideX(s.x1) - sideX(0) : sx(s.x1) - sx(s.x0))"
            :height="Math.max(1, bandH - barPad * 2)"
            :style="{ fill: levelColor(s.level), stroke: isActiveSeg(ri, s.level) ? chartTheme.text : 'none' }"
            :stroke-width="isActiveSeg(ri, s.level) ? 1.5 : 0"
            :opacity="levelFocus !== null && levelFocus !== s.level ? 0.25 : 1"
            class="cursor-pointer"
            :data-seg="`${r.index}|${s.level}`"
            @mouseenter="onSegPointer(ri, s.level, $event)"
            @mousemove="onSegPointer(ri, s.level, $event)"
            @click="emitSegment(ri, s.level)"
          />
          <template v-if="props.showSideTotals">
            <text :x="sx(leftEdge(r)) - 4" :y="bandH / 2" text-anchor="end" dominant-baseline="central" class="text-[10px] tabular-nums" :style="{ fill: chartTheme.textMuted }" data-neg-total>{{ pct(r.negative) }}</text>
            <text :x="sx(rightEdge(r)) + 4" :y="bandH / 2" dominant-baseline="central" class="text-[10px] tabular-nums" :style="{ fill: chartTheme.textMuted }" data-pos-total>{{ pct(r.positive) }}</text>
          </template>
        </g>

        <!-- 中線 -->
        <line :x1="sx(0)" :x2="sx(0)" :y1="M.t - 4" :y2="M.t + plotH" :style="{ stroke: chartTheme.axis }" stroke-width="1.5" aria-hidden="true" data-center />
        <g v-if="sideOn" aria-hidden="true">
          <text :x="sideX(0)" :y="M.t - 6" class="text-[10px]" :style="{ fill: chartTheme.textMuted }">{{ props.levels[nl] }}</text>
          <line :x1="sideX(0)" :x2="sideX(0)" :y1="M.t" :y2="M.t + plotH" :style="{ stroke: chartTheme.axis }" />
        </g>
      </svg>

      <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
        <div
          v-if="tooltipVisible && tooltipData && props.enableTooltip"
          v-tip
          class="pointer-events-none absolute z-10 min-w-36 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
          role="tooltip"
          :style="tooltipStyle"
          data-tooltip
          data-export-ignore
        >
          <div class="font-medium text-content-primary">{{ tooltipData.label }}</div>
          <div class="flex items-center gap-1.5 tabular-nums">
            <span class="inline-block size-2 rounded-sm" :style="{ background: levelColor(tooltipData.level) }" aria-hidden="true"></span>
            <span class="text-content-primary">{{ tooltipData.levelLabel }}</span>
            <span class="ml-auto pl-3 text-content-primary">{{ countText(tooltipData.count) }}</span>
            <span class="text-content-secondary">{{ pct(tooltipData.share) }}</span>
          </div>
          <div class="mt-0.5 border-t border-stroke-light pt-0.5 tabular-nums text-content-secondary" data-tooltip-summary>
            {{ t.sides(pct(tooltipData.negative), nl >= 0 ? pct(tooltipData.neutral) : null, pct(tooltipData.positive)) }}
          </div>
          <div class="tabular-nums text-content-secondary" data-tooltip-net>{{ t.net(signedPct(tooltipData.positive - tooltipData.negative)) }}</div>
          <div class="tabular-nums text-content-tertiary">{{ t.n(fmt(tooltipData.total)) }}</div>
        </div>
      </slot>
    </div>
    <!-- 選兩列：後選的相對先選的差異（百分點） -->
    <div
      v-if="comparison"
      class="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-stroke-light bg-surface-secondary px-3 py-1.5 text-xs text-content-secondary pointer-coarse:gap-y-2"
      data-compare
    >
      <span class="font-semibold text-content-primary" data-compare-title>{{ t.compareTitle(comparison.b, comparison.a) }}</span>
      <span data-compare-positive>{{ t.positive }} <strong :style="{ color: diffColor(comparison.positiveDiff) }">{{ t.pp(signedPp(comparison.positiveDiff)) }}</strong></span>
      <span data-compare-negative>{{ t.negative }} <strong :style="{ color: diffColor(-comparison.negativeDiff) }">{{ t.pp(signedPp(comparison.negativeDiff)) }}</strong></span>
      <span data-compare-net>{{ t.net('') }}<strong :style="{ color: diffColor(comparison.netDiff) }">{{ t.pp(signedPp(comparison.netDiff)) }}</strong></span>
      <button type="button" class="dv-link ml-auto touch-target" data-export-ignore data-clear-selection @click="setSelected([])">{{ t.clear }}</button>
    </div>
    <div v-else-if="selRows.length === 1" class="flex flex-wrap items-center gap-2 text-xs text-content-secondary" data-compare-hint>
      <span data-export-ignore>{{ t.pickAnother(selRows[0].label, signedPct(selRows[0].positive - selRows[0].negative)) }}</span>
      <button type="button" class="dv-link touch-target" data-export-ignore data-clear-selection @click="setSelected([])">{{ t.clear }}</button>
    </div>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>

    <ChartHiddenTable>
      <table>
        <caption>{{ props.title || t.title }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.item }}</th>
            <th v-for="(lv, li) in props.levels" :key="`${li}-${lv}`" scope="col">{{ lv }}</th>
            <th scope="col">{{ t.negative }}</th>
            <th scope="col">{{ t.positive }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(r, ri) in sortedRows" :key="sortedKeys[ri]">
            <th scope="row">{{ r.label }}</th>
            <td v-for="s in r.segments" :key="s.level">{{ countText(s.count) }} · {{ pct(s.share) }}</td>
            <td>{{ pct(r.negative) }}</td>
            <td>{{ pct(r.positive) }}</td>
          </tr>
        </tbody>
      </table>
    </ChartHiddenTable>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import * as d3 from 'd3'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameRows } from './composables/useFrameHeight'
import { useItemCursor } from './composables/useItemCursor'
import { useKeepFocus } from './composables/useKeepFocus'
import { usePresent } from './composables/usePresent'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { uniqueKeys } from './utils/trackItems'
import {
  divergingExtent,
  divergingRows,
  divergingSideMax,
  compareDivergingRows,
  levelSide,
  neutralLevel,
  sortDivergingRows,
  type DivergingBarDatum,
  type DivergingMode,
  type DivergingNeutral,
  type DivergingRow,
  type DivergingSort,
} from './utils/divergingBar'
import { countTicks, numberText, ticksFormat } from './utils/numberText'
import { useLocale } from '../shared/config'
import { nameClipper, textWidth } from '../shared/textClip'
import { isShortcut } from '../shared/typing'
import { maxOf, minOf } from './utils/extent'

/**
 * DivergingBarChart —— 發散長條圖（李克特量表）
 *
 * 每一列是一題（或一個部門），負面的級往左、正面的往右，中線就是好壞的分界：
 * 哪題正面多、哪題負面多、哪題意見分歧，一眼看出來。比 100% 堆疊長條好比較，因為每一列都從同一條中線出發。
 *
 * - 級數是奇數時中間那級是中立：neutral="split" 跨在中線兩側（預設）、"side" 另外畫在右側一欄
 * - 圖例是按鈕：滑過只亮那一級；點擊依那一級的比例由高到低排序（再點一次還原），列會平移到新位置
 * - 滑過色段顯示 tooltip（該級人數、比例與該列的負面 / 中立 / 正面合計）
 * - 鍵盤 Tab 進圖後：上下鍵換列、左右鍵換級，Enter 發 segment-click
 */

export interface DivergingSegmentEvent {
  label: string
  /** 列的原始順序 */
  index: number
  level: number
  levelLabel: string
  count: number
  share: number
  total: number
  negative: number
  neutral: number
  positive: number
}

export interface DivergingBarChartProps {
  data: DivergingBarDatum[]
  /** 各級名稱，最負面 → 最正面（例如 非常不同意 … 非常同意） */
  levels: string[]
  /** 中立的畫法（級數是奇數時才有中立） */
  neutral?: DivergingNeutral
  /** percent 比例（每列等長，適合比較）、count 數量（看出各列人數差異） */
  mode?: DivergingMode
  /** 列的排序 */
  sort?: DivergingSort
  /** 各級顏色（與 levels 同長）；沒給時負面用紅、正面用藍、中立用灰，越極端越深 */
  colors?: string[]
  /** 每列的高度（px） */
  rowHeight?: number
  /** 列左右兩端顯示負面、正面合計 */
  showSideTotals?: boolean
  width?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  unit?: string
  valueFormat?: ((value: number) => string) | null
  enableTooltip?: boolean
  emptyText?: string
  /** 已選的列（label；v-model:selected，最多兩列，選兩列時列出差異） */
  selected?: string[]
  /** 點列名或色段（或 Enter）時切換選取 */
  selectable?: boolean
}

const i18n = useLocale()
const t = computed(() => i18n.value.divergingBar)

const props = withDefaults(defineProps<DivergingBarChartProps>(), {
  neutral: 'split',
  mode: 'percent',
  sort: 'none',
  colors: () => [],
  rowHeight: 30,
  showSideTotals: true,
  width: 640,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  unit: '',
  valueFormat: null,
  enableTooltip: true,
  emptyText: undefined,
  selected: () => [],
  selectable: true,
})

const emit = defineEmits<{
  (e: 'segment-click', segment: DivergingSegmentEvent): void
  (e: 'segment-hover', segment: DivergingSegmentEvent | null): void
  (e: 'sort-change', level: number | null): void
  (e: 'update:selected', labels: string[]): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, {
  clear: () => {
    clearHover()
    levelFocus.value = null
  },
  marks: '[data-seg]',
})

// === 資料 ===
const nLevels = computed(() => props.levels.length)
const nl = computed(() => neutralLevel(nLevels.value))
const rows = computed(() => divergingRows(props.data, nLevels.value, { neutral: props.neutral, mode: props.mode }))
const sortLevel = ref<number | null>(null)
const sortedRows = computed(() => sortDivergingRows(rows.value, props.sort, sortLevel.value))
const hasData = computed(() => nLevels.value > 0 && rows.value.some((r) => r.total > 0))
const sideOn = computed(() => props.neutral === 'side' && nl.value >= 0)

function toggleSort(level: number): void {
  sortLevel.value = sortLevel.value === level ? null : level
  emit('sort-change', sortLevel.value)
}
// 🔧 級數變少時原本的排序級可能不存在
watch(nLevels, (n) => {
  if (sortLevel.value !== null && sortLevel.value >= n) sortLevel.value = null
})

// === 版面 ===
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
/** 左側標籤寬：依最長的標籤，但不超過 35% */
const labelW = computed(() => Math.min(svgWidth.value * 0.35, maxOf(props.data.map((d) => textWidth(d.label)), 40) + 10))
const sideW = computed(() => (sideOn.value ? Math.min(90, svgWidth.value * 0.16) : 0))
/** 列名與長條之間：寫左側合計的地方（列名要讓出來，長條頂到最左邊時才不會疊在一起） */
const totalsPad = computed(() => (props.showSideTotals ? 34 : 6))
// 🔧 中立另欄時上方要放欄名
const M = computed(() => ({ t: sideOn.value ? 20 : 8, r: 8 + sideW.value + (sideOn.value ? 12 : 0), b: 22, l: labelW.value + totalsPad.value }))
/** 每列的高度：在 ChptChartFrame 裡配合外框加高或縮一點，其他地方就是 rowHeight */
const bandH = useFrameRows(props, {
  rowHeight: () => Math.max(14, props.rowHeight),
  rows: () => sortedRows.value.length,
  extra: () => M.value.t + M.value.b,
})
const barPad = computed(() => Math.max(2, bandH.value * 0.16))
const plotH = computed(() => sortedRows.value.length * bandH.value)
const svgHeight = computed(() => M.value.t + plotH.value + M.value.b)
const plotW = computed(() => Math.max(40, svgWidth.value - M.value.l - M.value.r - (props.showSideTotals ? totalsPad.value : 0)))
const extent = computed(() => divergingExtent(rows.value) || 1)
const sx = computed(() => d3.scaleLinear().domain([-extent.value, extent.value]).range([M.value.l, M.value.l + plotW.value]).nice())
const ticks = computed(() =>
  countTicks(sx.value.ticks(Math.max(3, Math.floor(plotW.value / 70))), () => props.mode === 'count' && rows.value.every((r) => r.segments.every((s) => Number.isInteger(s.count))))
)
const sideMax = computed(() => divergingSideMax(rows.value) || 1)
const sideX = (v: number) => svgWidth.value - M.value.r + 12 + (v / sideMax.value) * sideW.value
const rowY = (ri: number) => M.value.t + ri * bandH.value
const leftEdge = (r: DivergingRow) => minOf(r.segments.filter((s) => !s.side).map((s) => s.x0), 0)
const rightEdge = (r: DivergingRow) => maxOf(r.segments.filter((s) => !s.side).map((s) => s.x1), 0)
/** 標籤太長時截斷（完整名稱在 title） */
const clip = computed(() => nameClipper(props.data.map((d) => d.label), labelW.value - 4))

/** 預設配色：負面紅、正面藍，越靠兩端越深；中立灰 */
function levelColor(level: number): string {
  if (props.colors[level]) return props.colors[level]
  const n = nLevels.value
  const side = levelSide(level, n)
  if (side === 0) return `color-mix(in srgb, ${chartPalette.other} 45%, ${chartTheme.surface})`
  const half = Math.floor(n / 2)
  // 距中線幾級（1 = 最靠近中間）
  const dist = side < 0 ? Math.ceil(n / 2) - level - (nl.value >= 0 ? 1 : 0) : level - Math.floor(n / 2) + 1 - (nl.value >= 0 ? 1 : 0)
  const strength = half <= 1 ? 100 : Math.round(45 + ((dist - 1) / (half - 1)) * 55)
  return `color-mix(in srgb, ${side < 0 ? chartPalette.critical : chartPalette.primary} ${strength}%, ${chartTheme.surface})`
}

// === 文字 ===
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v))
const pct = (share: number) => d3.format('.0~%')(share)
const countText = (v: number) => (props.unit ? `${fmt(v)} ${props.unit}` : fmt(v))
const countTick = computed(() => ticksFormat(ticks.value, props.valueFormat))
const tickText = (v: number) => (props.mode === 'percent' ? pct(Math.abs(v)) : countTick.value(Math.abs(v)))
const ariaLabel = computed(() => {
  const parts = sortedRows.value.map((r) => t.value.rowText(r.label, pct(r.negative), pct(r.positive)))
  return `${t.value.summary(props.title || t.value.title, props.levels[0] ?? '', props.levels[nLevels.value - 1] ?? '', parts.join(t.value.separator))}${t.value.keyHint}`
})

// === 互動 ===
/** 資料裡每一列的 key */
const keys = computed(() => uniqueKeys(props.data.map((d) => d.label)))
const sortedKeys = computed(() => sortedRows.value.map((r) => keys.value[r.index]))
const rowCursor = useItemCursor(() => sortedKeys.value, clearHover, () => (pointer.value = null))
const activeRow = computed(() => rowCursor.value ?? -1)
const activeLevel = ref(-1)
const levelFocus = useItemCursor(() => uniqueKeys(props.levels))
const tooltipVisible = ref(false)
/** 滑鼠的位置；鍵盤移動時（或資料更新後那一列換了位置）放在色段中央 */
const pointer = ref<{ x: number; y: number } | null>(null)
const tipPos = computed(() => pointer.value ?? segCenter(activeRow.value, activeLevel.value) ?? { x: 0, y: 0 })
const liveText = ref('')
const vTip = useTooltipFit()
useKeepFocus()
const tooltipStyle = computed(() => tooltipPlacement(tipPos.value.x, tipPos.value.y, svgWidth.value, svgHeight.value))
const isActiveSeg = (ri: number, level: number) => activeRow.value === ri && activeLevel.value === level

function segEvent(ri: number, level: number): DivergingSegmentEvent | null {
  const r = sortedRows.value[ri]
  const s = r?.segments.find((x) => x.level === level)
  if (!r || !s) return null
  return {
    label: r.label,
    index: r.index,
    level,
    levelLabel: props.levels[level] ?? '',
    count: s.count,
    share: s.share,
    total: r.total,
    negative: r.negative,
    neutral: r.neutral,
    positive: r.positive,
  }
}
const tooltipData = computed(() => (tooltipVisible.value && activeRow.value >= 0 ? segEvent(activeRow.value, activeLevel.value) : null))

function show(ri: number, level: number, at: { x: number; y: number } | null): void {
  const changed = ri !== activeRow.value || level !== activeLevel.value
  rowCursor.value = ri
  activeLevel.value = level
  tooltipVisible.value = true
  pointer.value = at
  if (!changed) return
  const ev = segEvent(ri, level)
  if (ev) liveText.value = t.value.segText(ev.label, ev.levelLabel, countText(ev.count), pct(ev.share))
  emit('segment-hover', ev)
}
function onSegPointer(ri: number, level: number, event: MouseEvent): void {
  const svg = (event.currentTarget as SVGElement | null)?.ownerSVGElement
  const rect = svg?.getBoundingClientRect()
  show(ri, level, { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) })
}
function emitSegment(ri: number, level: number): void {
  const ev = segEvent(ri, level)
  if (!ev) return
  emit('segment-click', ev)
  const r = sortedRows.value[ri]
  if (r) toggleRow(r)
}

// === 選取與比較 ===
// 🔧 選取的列不在這批資料裡時不算，不然其他列一直是淡的
const selLocal = usePresent(ref<string[]>(props.selected.slice(-2)), () => rows.value.map((r) => r.label))
watch(
  () => props.selected,
  (v) => (selLocal.value = v.slice(-2))
)
const isSel = (r: DivergingRow) => selLocal.value.includes(r.label)
/** 依選取順序的列 */
const selRows = computed(() => selLocal.value.map((l) => rows.value.find((r) => r.label === l)).filter((r): r is DivergingRow => !!r))
const comparison = computed(() => (selRows.value.length === 2 ? compareDivergingRows(selRows.value[0], selRows.value[1]) : null))
/** 滑過時只亮那一列；否則有選取時淡化沒選的列 */
const rowDim = (ri: number) => (activeRow.value >= 0 ? activeRow.value !== ri : selLocal.value.length > 0 && !isSel(sortedRows.value[ri]))
function setSelected(labels: string[]): void {
  const had = selLocal.value.length
  selLocal.value = labels.slice(-2)
  emit('update:selected', [...selLocal.value])
  if (had && !labels.length) liveText.value = t.value.cleared
}
/** 第三列會換掉最早選的 */
function toggleRow(r: DivergingRow): void {
  if (!props.selectable) return
  const on = !isSel(r)
  setSelected(on ? [...selLocal.value, r.label] : selLocal.value.filter((l) => l !== r.label))
  liveText.value = t.value.selectedText(r.label, on)
}
const signedPct = (v: number) => (v > 0 ? `+${pct(v)}` : pct(v))
const signedPp = (v: number) => {
  const s = d3.format('.1f')(v * 100)
  return v > 0 ? `+${s}` : s
}
/** 正向（正面變多、淨分變高）用成功色，反向用危險色 */
const diffColor = (v: number) => (v > 0 ? chartTheme.success : v < 0 ? chartTheme.danger : chartTheme.text)
function clearHover(): void {
  if (!tooltipVisible.value) return
  rowCursor.value = null
  activeLevel.value = -1
  tooltipVisible.value = false
  emit('segment-hover', null)
}
function segCenter(ri: number, level: number): { x: number; y: number } | null {
  const s = sortedRows.value[ri]?.segments.find((x) => x.level === level)
  if (!s) return null
  return { x: s.side ? (sideX(0) + sideX(s.x1)) / 2 : (sx.value(s.x0) + sx.value(s.x1)) / 2, y: rowY(ri) + bandH.value / 2 }
}
/** 該列有數量的級（左到右）；全部是 0 時回傳全部 */
function levelsOf(ri: number): number[] {
  const segs = sortedRows.value[ri]?.segments ?? []
  const nonzero = segs.filter((s) => s.count > 0).map((s) => s.level)
  return nonzero.length ? nonzero : segs.map((s) => s.level)
}
function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const n = sortedRows.value.length
  if (!n) return
  let ri = activeRow.value
  let lv = activeLevel.value
  const k = event.key
  if (k === 'ArrowDown' || k === 'ArrowUp') {
    ri = ri < 0 ? (k === 'ArrowDown' ? 0 : n - 1) : Math.min(n - 1, Math.max(0, ri + (k === 'ArrowDown' ? 1 : -1)))
    const ls = levelsOf(ri)
    // 換列時盡量停在同一級
    if (!ls.includes(lv)) lv = ls.reduce((best, l) => (Math.abs(l - lv) < Math.abs(best - lv) ? l : best), ls[0])
  } else if (k === 'ArrowRight' || k === 'ArrowLeft') {
    if (ri < 0) ri = 0
    const ls = levelsOf(ri)
    const at = ls.indexOf(lv)
    lv = at < 0 ? ls[k === 'ArrowRight' ? 0 : ls.length - 1] : ls[Math.min(ls.length - 1, Math.max(0, at + (k === 'ArrowRight' ? 1 : -1)))]
  } else if (k === 'Home' || k === 'End') {
    ri = k === 'Home' ? 0 : n - 1
    const ls = levelsOf(ri)
    if (!ls.includes(lv)) lv = ls[0]
  } else if ((k === 'Enter' || k === ' ') && ri >= 0) {
    event.preventDefault()
    emitSegment(ri, lv)
    return
  } else if (k === 'Escape') {
    // 分層：先收 tooltip，再清除選取
    if (activeRow.value >= 0) clearHover()
    else if (selLocal.value.length) setSelected([])
    else return
    event.preventDefault()
    return
  } else return
  event.preventDefault()
  if (lv === undefined || lv < 0) lv = levelsOf(ri)[0] ?? 0
  if (segEvent(ri, lv)) show(ri, lv, null)
}

defineExpose({
  /** 目前顯示順序的各列（含各段位置與比例） */
  rows: () => sortedRows.value,
  /** 依哪一級排序（null = 沒有） */
  sortLevel: () => sortLevel.value,
  /** 用程式設定選取（最多兩列，略過不存在的列） */
  select: (labels: string[]) => setSelected(labels.filter((l) => rows.value.some((r) => r.label === l))),
  /** 目前選取的列（依選取順序） */
  selection: () => selRows.value,
  /** 選兩列時的差異（b 為後選） */
  comparison: () => comparison.value,
  /** 取消圖例排序 */
  resetSort: () => {
    if (sortLevel.value === null) return
    sortLevel.value = null
    emit('sort-change', null)
  },
})
</script>

<style scoped>
.db-svg {
  outline: none;
}

.dv-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}
@media (hover: hover) and (pointer: fine) {
  .dv-link:hover {
    text-decoration: underline;
  }
}
.dv-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}

.db-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

.db-row {
  transition: transform 300ms ease;
}

@media (prefers-reduced-motion: reduce) {
  .db-row {
    transition: none;
  }
}
</style>
