<template>
  <div ref="containerRef" class="forest-plot-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span data-confidence>{{ t.confidence(confText) }}</span>
      <span v-if="props.filterable && hasReference && statusOptions.length" class="inline-flex flex-wrap items-center gap-1.5 pointer-coarse:gap-y-2" role="group" :aria-label="t.filterBy" data-status-filters>
        <button
          v-for="o in statusOptions"
          :key="o.value"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-full border border-stroke-light px-2 py-0.5 tabular-nums text-content-secondary hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle touch-target"
          :aria-pressed="filterActive.includes(o.value)"
          :data-filter-status="o.value"
          @click="toggleStatus(o.value)"
        >
          <span class="inline-block h-2 w-2 rounded-sm" :style="{ background: statusColor(o.value) }" aria-hidden="true" />{{ o.label }}
        </button>
        <template v-if="filterActive.length">
          <span class="tabular-nums" data-filter-info>{{ t.shownOf(rows.length, allRows.length) }}</span>
          <button type="button" class="fp-link touch-target" data-export-ignore data-clear-filter @click="setStatusFilter([])">{{ t.clearFilter }}</button>
        </template>
      </span>
      <span v-else-if="countText" class="tabular-nums" data-status-counts>{{ countText }}</span>
    </div>

    <p v-if="!rows.length" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <div v-else class="relative">
      <svg
        :width="svgWidth"
        :height="svgHeight"
        class="fp-svg block"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="clearHover"
        @mouseleave="clearHover"
      >
        <!-- 數值軸（上方）與格線 -->
        <g aria-hidden="true">
          <rect
            v-if="bandX"
            :x="bandX[0]"
            :y="M.t"
            :width="Math.max(0, bandX[1] - bandX[0])"
            :height="plotH"
            :style="{ fill: chartPalette.good }"
            fill-opacity="0.1"
            data-band
          />
          <g v-for="tk in xTicks" :key="tk.v">
            <line :x1="tk.x" :x2="tk.x" :y1="M.t" :y2="M.t + plotH" :style="{ stroke: chartTheme.grid }" stroke-width="1" shape-rendering="crispEdges" />
            <text :x="tk.x" :y="M.t - 6" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }" data-x-tick>{{ tk.label }}</text>
          </g>
        </g>

        <!-- 目標線 -->
        <g v-if="refX !== null" aria-hidden="true" data-reference>
          <line :x1="refX" :x2="refX" :y1="M.t - 2" :y2="M.t + plotH" :style="{ stroke: chartTheme.text }" stroke-width="1.5" stroke-dasharray="4 3" />
          <text :x="refX" :y="M.t + plotH + 13" text-anchor="middle" font-size="10" font-weight="600" :style="{ fill: chartTheme.text }" data-reference-label>{{ refText }}</text>
        </g>

        <g
          v-for="(rv, ri) in rowViews"
          :key="rv.row.key"
          :data-row="rv.row.key"
          :data-status="rv.row.status"
          :data-selected="rv.selected ? '' : undefined"
          :style="{ opacity: rv.dim ? 0.4 : 1 }"
          class="cursor-pointer"
          @click="toggleSelect(ri)"
        >
          <rect
            :x="0"
            :y="rv.y - rowH / 2"
            :width="svgWidth"
            :height="rowH"
            :style="{ fill: cur === ri || rv.selected ? chartTheme.surfaceMuted : 'transparent' }"
            data-row-hit
            @mouseenter="show(ri)"
          />
          <text
            :x="M.l - 8"
            :y="rv.y"
            dy="0.35em"
            text-anchor="end"
            font-size="11"
            :font-weight="cur === ri || rv.selected ? 600 : 400"
            :style="{ fill: chartTheme.text }"
            pointer-events="none"
            data-row-label
          >{{ rv.label }}</text>
          <!-- 信賴區間：橫線加兩端短線 -->
          <g :style="{ stroke: rv.color }" stroke-width="1.75" pointer-events="none" data-interval>
            <line :x1="rv.x0" :x2="rv.x1" :y1="rv.y" :y2="rv.y" />
            <line :x1="rv.x0" :x2="rv.x0" :y1="rv.y - 4" :y2="rv.y + 4" />
            <line :x1="rv.x1" :x2="rv.x1" :y1="rv.y - 4" :y2="rv.y + 4" />
          </g>
          <!-- 平均：方塊大小依樣本數 -->
          <rect
            :x="rv.xm - rv.size / 2"
            :y="rv.y - rv.size / 2"
            :width="rv.size"
            :height="rv.size"
            :style="{ fill: rv.color, stroke: cur === ri ? chartTheme.text : chartTheme.surface }"
            :stroke-width="cur === ri ? 2 : 1"
            pointer-events="none"
            data-mean
          />
          <text
            v-if="showValueCol"
            :x="svgWidth - 4"
            :y="rv.y"
            dy="0.35em"
            text-anchor="end"
            font-size="10.5"
            :style="{ fill: chartTheme.textMuted }"
            class="tabular-nums"
            pointer-events="none"
            data-value-text
          >{{ rv.valueText }}</text>
        </g>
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
          <div class="font-medium text-content-primary">{{ labelText(tooltipData.key) }}</div>
          <div class="font-semibold tabular-nums text-content-primary">{{ t.mean(withUnit(fmt(tooltipData.mean))) }}</div>
          <div class="tabular-nums text-content-secondary">{{ t.interval(confText, withUnit(fmt(tooltipData.lower)), withUnit(fmt(tooltipData.upper))) }}</div>
          <div class="tabular-nums text-content-secondary">
            {{ t.halfWidth(withUnit(fmt((tooltipData.upper - tooltipData.lower) / 2))) }}<template v-if="tooltipData.n !== null">{{ t.separator }}{{ t.n(tooltipData.n) }}</template>
          </div>
          <div v-if="tooltipData.status !== 'none'" class="mt-0.5 border-t border-stroke-light pt-0.5 tabular-nums" :style="{ color: statusColor(tooltipData.status) }">
            {{ statusText(tooltipData.status) }}{{ t.separator }}{{ t.vsReference(signed(tooltipData.mean - (props.reference as number))) }}
          </div>
          <div v-if="neededN !== null" class="tabular-nums text-content-secondary" data-needed-n>{{ t.neededN(d3.format(',')(neededN)) }}</div>
        </div>
      </slot>
    </div>
    <p v-if="selRow" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-selected-text>
      {{ t.selected(labelText(selRow.key)) }}
      <button
        type="button"
        class="rounded px-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        data-export-ignore data-clear-selection
        @click="setSelected(null)"
      >{{ t.clear }}</button>
    </p>

    <!-- 選取一組後，與其他各組比較平均差 -->
    <div v-if="props.showComparison && selRow && diffs.length" class="flex flex-col gap-1 text-xs text-content-secondary" data-comparison>
      <p class="font-medium text-content-primary" data-comparison-title>{{ comparisonTitle }}</p>
      <ul class="flex flex-wrap gap-1.5">
        <li
          v-for="d in diffs"
          :key="d.key"
          class="inline-flex items-center gap-1.5 rounded-full border border-stroke-light px-2 py-0.5 whitespace-nowrap tabular-nums text-content-secondary"
          :class="{ 'font-medium text-content-primary': d.significant }"
          :data-diff-item="d.key"
          :data-significant="d.significant ? '' : undefined"
        >
          <span>{{ labelText(d.key) }}</span>
          <span>{{ t.diffText(signed(d.diff), signedNum(d.lower), signedNum(d.upper)) }}</span>
          <span>{{ d.significant ? t.significant : t.notSignificant }}</span>
        </li>
      </ul>
      <p>{{ t.comparisonNote(confText) }}</p>
    </div>

    <ChartHiddenTable>
      <table>
        <caption>{{ t.tableCaption(props.title || t.title, confText) }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.label }}</th>
            <th scope="col">{{ t.meanHeader }}</th>
            <th scope="col">{{ t.lowerHeader }}</th>
            <th scope="col">{{ t.upperHeader }}</th>
            <th scope="col">{{ t.nHeader }}</th>
            <th v-if="hasReference" scope="col">{{ t.statusHeader }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.key">
            <th scope="row">{{ labelText(r.key) }}</th>
            <td>{{ withUnit(fmt(r.mean)) }}</td>
            <td>{{ withUnit(fmt(r.lower)) }}</td>
            <td>{{ withUnit(fmt(r.upper)) }}</td>
            <td>{{ r.n ?? '—' }}</td>
            <td v-if="hasReference">{{ statusText(r.status) }}</td>
          </tr>
        </tbody>
      </table>
    </ChartHiddenTable>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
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
import { tooltipPlacement } from './utils/tooltipPlacement'
import { nameClipper } from '../shared/textClip'
import { estimateTextWidth } from './utils/chartText'
import { forestCounts, forestDiff, forestDomain, forestRequiredN, forestRows, type ForestRow, type ForestSort, type ForestStatus } from './utils/forestPlot'
import { numberText, ticksFormat } from './utils/numberText'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { maxOf, minOf } from './utils/extent'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * ForestPlotChart —— 信賴區間圖
 *
 * 每組一列：平均值（方塊）與信賴區間（橫線），跟目標比較：各機台的平均尺寸、各班的平均 Cycle Time、各供應商的平均強度。
 * 區間整段在目標之上或之下才算「顯著」不同，跨過目標表示樣本還看不出差異 —— 比只看平均值更不容易誤判。
 *
 * - 可直接給平均與上下限，或給每組原始樣本（samplesField）由元件用 t 分配算信賴區間
 * - 方塊大小依樣本數；依「越高越好 / 越低越好」把顯著的組上色；可畫可接受範圍
 * - 標題列寫出顯著高於、低於目標的組數；滑過一列看平均、區間、半寬、樣本數與跟目標的差
 * - 點一列選取（v-model:selected）；鍵盤：Tab 進入後 ↑ ↓ 換列、Home / End、Enter 選取、Esc 關閉
 * - show-comparison：選取一組後列出它與其他各組平均差的信賴區間（兩個區間重疊不代表沒有差異，要看平均差的區間）
 * - filterable：標題列的組數改成按鈕，依與目標的比較篩選（v-model:status-filter）
 * - 看不出差異的組，提示框估計約需多少樣本才看得出來
 * - 附隱藏的完整資料表給螢幕閱讀器
 */

export interface ForestPlotChartProps {
  /** 每組一列，例如 { machine: 'M-01', mean: 10.02, lower: 9.98, upper: 10.06, n: 30 } */
  data: Record<string, unknown>[]
  labelField?: string
  valueField?: string
  lowerField?: string
  upperField?: string
  /** 每組原始樣本的欄位（數字陣列）；有給時平均與上下限由樣本算 */
  samplesField?: string
  nField?: string
  /** 信賴水準（samplesField 時用來算區間，也顯示在標題列） */
  confidence?: number
  /** 目標值 */
  reference?: number | null
  referenceLabel?: string
  /** 可接受範圍（打底） */
  band?: [number, number] | null
  /** true：越高越好；false：越低越好；null：只標出顯著與否 */
  higherIsBetter?: boolean | null
  sort?: ForestSort
  /** 數值軸範圍；不給時依資料 */
  domain?: [number, number] | null
  /** 右側顯示「平均 [下限, 上限]」 */
  showValues?: boolean
  rowHeight?: number
  /** 選取的組（v-model:selected） */
  selected?: string | null
  /** 選取一組後，列出與其他各組平均差的信賴區間（要綁定 v-model:selected） */
  showComparison?: boolean
  /** 可依與目標的比較篩選（需要 reference） */
  filterable?: boolean
  /** 只顯示這些狀態的組（v-model:status-filter）；空陣列為全部 */
  statusFilter?: ForestStatus[]
  width?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  unit?: string
  valueFormat?: ((value: number) => string) | null
  labelFormat?: ((label: string) => string) | null
  enableTooltip?: boolean
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.forestPlot)

const props = withDefaults(defineProps<ForestPlotChartProps>(), {
  labelField: 'label',
  valueField: 'mean',
  lowerField: 'lower',
  upperField: 'upper',
  samplesField: '',
  nField: 'n',
  confidence: 0.95,
  reference: null,
  referenceLabel: '',
  band: null,
  higherIsBetter: null,
  sort: 'none',
  domain: null,
  showValues: true,
  rowHeight: 28,
  selected: null,
  showComparison: false,
  filterable: false,
  statusFilter: () => [],
  width: 640,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  unit: '',
  valueFormat: null,
  labelFormat: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'row-hover', row: ForestRow | null): void
  (e: 'row-click', row: ForestRow): void
  (e: 'update:selected', label: string | null): void
  (e: 'update:statusFilter', status: ForestStatus[]): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()
/** 目前選取的；沒綁 v-model:selected 時自己記著 */
const picked = useOwnValue<string | null>(() => props.selected, (v) => emit('update:selected', v), 'selected')
useKeepFocus()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, { clear: clearHover, marks: '[data-row-hit]' })

// === 資料 ===
const hasReference = computed(() => props.reference !== null && Number.isFinite(props.reference))
const allRows = computed(() =>
  forestRows(props.data, {
    labelField: props.labelField,
    valueField: props.valueField,
    lowerField: props.lowerField,
    upperField: props.upperField,
    samplesField: props.samplesField,
    nField: props.nField,
    confidence: props.confidence,
    reference: props.reference,
    sort: props.sort,
  })
)
const counts = computed(() => forestCounts(allRows.value))

// === 狀態篩選 ===
const filterLocal = ref<ForestStatus[]>([...props.statusFilter])
watch(
  () => props.statusFilter.join(','),
  () => (filterLocal.value = [...props.statusFilter]),
)
/** 資料更新後某個狀態可能已經沒有組了，那個條件不算（否則整張圖會是空的） */
const filterActive = computed(() => (props.filterable && hasReference.value ? filterLocal.value.filter((s) => counts.value[s] > 0) : []))
const rows = computed(() => (filterActive.value.length ? allRows.value.filter((r) => filterActive.value.includes(r.status)) : allRows.value))
const statusOptions = computed(() => {
  const c = counts.value
  const all: { value: ForestStatus; label: string }[] = [
    { value: 'above', label: t.value.countAbove(c.above) },
    { value: 'below', label: t.value.countBelow(c.below) },
    { value: 'overlap', label: t.value.countOverlap(c.overlap) },
  ]
  return all.filter((o) => c[o.value] > 0)
})
function setStatusFilter(v: ForestStatus[]): void {
  filterLocal.value = [...v]
  emit('update:statusFilter', [...v])
  clearHover()
  liveText.value = t.value.shownOf(rows.value.length, allRows.value.length)
}
function toggleStatus(s: ForestStatus): void {
  setStatusFilter(filterActive.value.includes(s) ? filterActive.value.filter((x) => x !== s) : [...filterActive.value, s])
}

// === 文字 ===
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 4, xDomain.value[1] - xDomain.value[0]))
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
const signedNum = (v: number) => {
  const s = fmt(Math.abs(v))
  return `${Number(s.replace(/[^\d.]/g, '')) === 0 ? '' : v > 0 ? '+' : '−'}${s}`
}
const signed = (v: number) => withUnit(signedNum(v))
const labelText = (k: string) => (props.labelFormat ? props.labelFormat(k) : k)
const confText = computed(() => `${Number((props.confidence * 100).toFixed(1))}%`)
const statusText = (s: ForestStatus) => (s === 'above' ? t.value.above : s === 'below' ? t.value.below : s === 'overlap' ? t.value.overlap : '')
const countText = computed(() => {
  if (!hasReference.value) return ''
  const c = counts.value
  const parts = [c.above ? t.value.countAbove(c.above) : '', c.below ? t.value.countBelow(c.below) : '', c.overlap ? t.value.countOverlap(c.overlap) : '']
  return parts.filter(Boolean).join(t.value.listSeparator)
})

// === 顏色：顯著的組依好壞上色，跨過目標的組用中性色 ===
function statusColor(s: ForestStatus): string {
  if (s === 'none') return chartPalette.primary
  if (s === 'overlap') return chartPalette.other
  if (props.higherIsBetter === null) return chartPalette.primary
  const good = (s === 'above') === props.higherIsBetter
  return good ? chartPalette.good : chartPalette.critical
}

// === 版面 ===
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
/** 每列的高度：在 ChptChartFrame 裡配合外框加高或縮一點，其他地方就是 rowHeight */
const rowH = useFrameRows(props, {
  rowHeight: () => Math.max(20, props.rowHeight),
  rows: () => rows.value.length,
  extra: (): number => M.value.t + M.value.b,
})
const labelW = computed(() => {
  const longest = d3.max(rows.value, (r) => estimateTextWidth(labelText(r.key), 11)) ?? 20
  return Math.min(svgWidth.value * 0.28, longest + 6)
})
const valueTextOf = (r: ForestRow) => `${fmt(r.mean)} [${fmt(r.lower)}, ${fmt(r.upper)}]`
const valueColW = computed(() => (d3.max(rows.value, (r) => estimateTextWidth(valueTextOf(r), 10.5)) ?? 0) + 10)
// 🔧 窄螢幕放不下右側數值欄時不畫（數值仍在提示框與資料表）
const showValueCol = computed(() => props.showValues && svgWidth.value - labelW.value - valueColW.value > 180)
const M = computed(() => ({ l: labelW.value + 14, r: showValueCol.value ? valueColW.value + 8 : 14, t: 22, b: hasReference.value ? 20 : 6 }))
const plotW = computed(() => Math.max(10, svgWidth.value - M.value.l - M.value.r))
const plotH = computed(() => rowH.value * Math.max(1, rows.value.length))
const svgHeight = computed(() => M.value.t + plotH.value + M.value.b)
const xDomain = computed<[number, number]>(() => props.domain ?? forestDomain(allRows.value, [props.reference, ...(props.band ?? [])]))
const xScale = computed(() => d3.scaleLinear().domain(xDomain.value).range([M.value.l, M.value.l + plotW.value]))
const xTicks = computed(() => {
  const n = Math.max(2, Math.min(8, Math.floor(plotW.value / 70)))
  const ticks = xScale.value.ticks(n)
  const text = ticksFormat(ticks, props.valueFormat)
  return ticks.map((v) => ({ v, x: Math.round(xScale.value(v)) + 0.5, label: text(v) }))
})
const refX = computed(() => (hasReference.value ? xScale.value(props.reference as number) : null))
const refText = computed(() => (props.referenceLabel ? `${props.referenceLabel} ${fmt(props.reference ?? 0)}` : fmt(props.reference ?? 0)))
const bandX = computed(() => (props.band ? ([xScale.value(minOf(props.band)), xScale.value(maxOf(props.band))] as [number, number]) : null))
const sizeOf = computed(() => {
  const ns = rows.value.map((r) => r.n).filter((n): n is number => n !== null && n > 0)
  if (!ns.length) return () => 9
  const s = d3.scaleSqrt().domain([0, maxOf(ns)]).range([4, Math.min(14, rowH.value - 8)])
  return (n: number | null) => (n === null || n <= 0 ? 9 : Math.max(5, s(n)))
})

// === 互動狀態 ===
const active = useItemCursor(() => rows.value.map((r) => r.key), clearHover)
const tooltipVisible = ref(false)
const liveText = ref('')
const cur = computed(() => (tooltipVisible.value ? active.value : null))
const selRow = computed(() => (picked.value === null ? null : (allRows.value.find((r) => r.key === String(picked.value)) ?? null)))
/** 與選取的組比較，依差異大小排序 */
const diffs = computed(() => {
  const base = selRow.value
  if (!props.showComparison || !base) return []
  return allRows.value
    .filter((r) => r !== base)
    .map((r) => forestDiff(r, base, props.confidence))
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
})
const sameAsBase = computed(() => new Set(diffs.value.filter((d) => !d.significant).map((d) => d.key)))
const comparisonTitle = computed(() => {
  if (!selRow.value) return ''
  const n = diffs.value.filter((d) => d.significant).length
  const name = labelText(selRow.value.key)
  return n ? t.value.comparison(name, n) : t.value.comparisonNone(name)
})
// 選取由外部的 selected 決定，等它真的改變後再播報比較結果
watch(
  () => (props.showComparison ? comparisonTitle.value : ''),
  (v) => {
    if (v) liveText.value = v
  },
)

const rowViews = computed(() => {
  const x = xScale.value
  const short = nameClipper(rows.value.map((r) => labelText(r.key)), labelW.value, { size: 11 })
  return rows.value.map((row, ri) => {
    const selected = !!selRow.value && selRow.value.key === row.key
    return {
      row,
      y: M.value.t + (ri + 0.5) * rowH.value,
      label: short(labelText(row.key)),
      x0: x(row.lower),
      x1: x(row.upper),
      xm: x(row.mean),
      size: sizeOf.value(row.n),
      color: statusColor(row.status),
      valueText: valueTextOf(row),
      selected,
      // 比較時只淡化沒有顯著差異的組
      dim: !!selRow.value && !selected && cur.value !== ri && (!props.showComparison || sameAsBase.value.has(row.key)),
    }
  })
})

const tooltipData = computed(() => (cur.value !== null ? (rows.value[cur.value] ?? null) : null))
const neededN = computed(() => {
  const r = tooltipData.value
  return r?.status === 'overlap' ? forestRequiredN(r, props.reference as number, props.confidence) : null
})
const vTip = useTooltipFit()
const tooltipStyle = computed(() => {
  if (cur.value === null) return {}
  const rv = rowViews.value[cur.value]
  if (!rv) return {}
  return tooltipPlacement(rv.x1, rv.y, svgWidth.value, svgHeight.value)
})

function show(r: number): void {
  const row = rows.value[r]
  if (!row) return
  if (active.value === r && tooltipVisible.value) return
  active.value = r
  tooltipVisible.value = true
  liveText.value = t.value.rowText(labelText(row.key), withUnit(fmt(row.mean)), withUnit(fmt(row.lower)), withUnit(fmt(row.upper))) + (row.status !== 'none' ? `${t.value.separator}${statusText(row.status)}` : '')
  emit('row-hover', row)
}
function clearHover(): void {
  if (!tooltipVisible.value) return
  tooltipVisible.value = false
  emit('row-hover', null)
}

function setSelected(k: string | null): void {
  picked.value = k
  if (k === null) liveText.value = t.value.cleared
}
function toggleSelect(r: number): void {
  const row = rows.value[r]
  if (!row) return
  emit('row-click', row)
  const was = selRow.value?.key === row.key
  picked.value = was ? null : row.key
  liveText.value = `${labelText(row.key)}${t.value.separator}${was ? t.value.unselected : t.value.isSelected}`
}

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const n = rows.value.length
  if (!n) return
  const k = event.key
  if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'Home' || k === 'End') {
    event.preventDefault()
    const c = cur.value
    let next: number
    if (k === 'Home') next = 0
    else if (k === 'End') next = n - 1
    else if (c === null) next = selRow.value ? Math.max(0, rows.value.indexOf(selRow.value)) : 0
    else next = Math.min(n - 1, Math.max(0, c + (k === 'ArrowUp' ? -1 : 1)))
    show(next)
    return
  }
  if ((k === 'Enter' || k === ' ') && cur.value !== null) {
    event.preventDefault()
    toggleSelect(cur.value)
    return
  }
  if (k === 'Escape' && tooltipVisible.value) {
    event.preventDefault()
    clearHover()
  }
}

const ariaLabel = computed(() => {
  const name = props.title || t.value.title
  const c = counts.value
  return `${t.value.summary(name, allRows.value.length, confText.value, hasReference.value ? fmt(props.reference as number) : '', c.above, c.below)}${t.value.keyHint}`
})

defineExpose({
  /** 整理後的列（含平均、上下限、樣本數、跟目標的比較） */
  rows: () => rows.value,
  /** 數值軸範圍 */
  domain: () => xDomain.value,
  /** 與選取的組比較的結果（showComparison 且有選取時才有） */
  comparison: () => diffs.value,
  /** 指定狀態篩選；空陣列清除 */
  setStatusFilter,
})
</script>

<style scoped>
.fp-svg {
  overflow: visible;
  outline: none;
}

.fp-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

.fp-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .fp-link:hover {
    text-decoration: underline;
  }
}

.fp-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
