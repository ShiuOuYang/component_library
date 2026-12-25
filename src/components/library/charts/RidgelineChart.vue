<template>
  <div class="ridgeline-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
    <div ref="containerRef" class="relative" :style="{ height: `${chartHeight}px` }">
      <p v-if="!series.groups.length" class="flex h-full items-center justify-center text-sm text-content-tertiary">{{ props.emptyText ?? i18n.ridgeline.empty }}</p>
      <svg v-else :width="chartWidth" :height="chartHeight" class="block overflow-visible" :class="{ 'touch-pan-y touch-pinch-zoom': props.showValueCursor }" role="group" :aria-label="ariaLabel" @mousemove="onSvgMove" @mouseleave="onSvgLeave" @pointermove="onTouchMove">
        <!-- 刻度 -->
        <g aria-hidden="true">
          <g v-for="t in ticks" :key="`t${t}`">
            <line :x1="x(t)" :x2="x(t)" :y1="EDGE.top" :y2="plotBottom" :style="{ stroke: chartTheme.grid }" />
            <text :x="tickX(x(t), tickText(t), 11, chartWidth)" :y="plotBottom + 15" text-anchor="middle" font-size="11" :style="{ fill: chartTheme.textMuted }">{{ tickText(t) }}</text>
          </g>
        </g>

        <!-- 每一組：由上往下畫，下面的疊在上面的前面 -->
        <template v-for="(g, i) in ordered" :key="orderedKeys[i]">
        <g
          :ref="(el) => setRowEl(i, el as SVGGElement | null)"
          role="button"
          :tabindex="i === tabStop ? 0 : -1"
          :aria-label="groupAria(g)"
          :aria-pressed="isSel(g)"
          class="cursor-pointer outline-none"
          :data-group="g.name"
          :data-selected="isSel(g) || undefined"
          :style="{ opacity: rowOpacity(i, g) }"
          @mouseenter="hover = i"
          @focus="onFocus($event, i)"
          @blur="onBlur"
          @keydown="onKey($event, i)"
          @click="onGroupClick(g)"
        >
          <line :x1="M.left" :x2="chartWidth - M.right" :y1="baseline(i)" :y2="baseline(i)" :style="{ stroke: chartTheme.axis }" />
          <path v-if="g.stats" :d="ridgePath(g, i)" :style="{ fill: colorOf(g), fillOpacity: props.fillOpacity, stroke: chartTheme.surface, strokeWidth: 1.5 }" data-ridge />
          <path v-if="g.stats" :d="ridgeLine(g, i)" fill="none" :style="{ stroke: colorOf(g), strokeWidth: 1.25 }" />
          <template v-if="g.stats && props.showQuartiles">
            <line
              v-for="q in quartileMarks(g, i)"
              :key="q.key"
              :x1="q.x"
              :x2="q.x"
              :y1="baseline(i)"
              :y2="q.top"
              :stroke-width="q.key === 'median' ? 2 : 1"
              :stroke-dasharray="q.key === 'median' ? undefined : '2 2'"
              :style="{ stroke: chartTheme.surface }"
              :data-q="q.key"
            />
          </template>
          <!-- 名稱（擋住刻度線） -->
          <text :x="M.left - 8" :y="baseline(i) - 4" text-anchor="end" font-size="12" :style="{ fill: chartTheme.text }">{{ shortLabel(g.name) }}</text>
          <text v-if="!g.stats" :x="M.left + 6" :y="baseline(i) - 4" font-size="11" :style="{ fill: chartTheme.textMuted }">{{ i18n.ridgeline.noData }}</text>
          <rect v-if="isSel(g)" :x="2" :y="baseline(i) - rowH + 2" width="3" :height="Math.max(0, rowH - 4)" rx="1.5" :style="{ fill: colorOf(g) }" data-selected-mark />
          <rect v-if="kbFocus === i" :x="1" :y="baseline(i) - rowH" :width="chartWidth - 2" :height="rowH" rx="3" fill="none" :style="{ stroke: chartTheme.accent }" stroke-width="2" />
          <!-- 滑過的感應區：這一列的高度 -->
          <rect :x="0" :y="baseline(i) - rowH" :width="chartWidth" :height="rowH" fill="transparent" />
        </g>
        <!--
          規格外比例放在按鈕外（aria-hidden、不攔滑鼠）：放在裡面，按鈕的可見文字會是「P-03 0.2%」，
          跟無障礙名稱（以名稱開頭、規格外在最後）對不上（WCAG 2.5.3）；名稱裡本來就有規格外比例
        -->
        <text
          v-if="specOut(g)"
          :x="chartWidth - 2"
          :y="baseline(i) - 4"
          text-anchor="end"
          font-size="11"
          font-weight="600"
          aria-hidden="true"
          pointer-events="none"
          :style="{ fill: chartTheme.danger, opacity: rowOpacity(i, g) }"
          :data-out="g.name"
        >
          {{ specOut(g) }}
        </text>
        </template>

        <!-- 規格線 -->
        <g aria-hidden="true">
          <g v-for="s in specLines" :key="s.key" :data-spec="s.key">
            <line :x1="x(s.value)" :x2="x(s.value)" :y1="EDGE.top - 4" :y2="plotBottom" stroke-dasharray="5 3" :style="{ stroke: s.color }" stroke-width="1.5" />
            <text :x="s.labelX" :y="EDGE.top - 8 - s.row * SPEC_ROW" text-anchor="middle" font-size="11" font-weight="600" :style="{ fill: s.color }">{{ s.label }}</text>
          </g>
        </g>

        <!-- 數值游標：每一組在這個值以下的比例 -->
        <g v-if="cursorView" aria-hidden="true" pointer-events="none" data-value-cursor>
          <line :x1="cursorView.x" :x2="cursorView.x" :y1="EDGE.top" :y2="plotBottom" stroke-width="1" stroke-dasharray="3 2" :style="{ stroke: chartTheme.text }" />
          <text :x="cursorView.x" :y="plotBottom + 15" text-anchor="middle" font-size="11" font-weight="600" paint-order="stroke" stroke-width="4" stroke-linejoin="round" :style="{ fill: chartTheme.text, stroke: chartTheme.surface }" data-cursor-value>
            {{ i18n.ridgeline.cursorLabel(withUnit(fmt(cursorView.v))) }}
          </text>
          <text
            v-for="r in cursorView.rows"
            :key="r.i"
            :x="cursorView.x + (cursorView.left ? -4 : 4)"
            :y="baseline(r.i) - 4"
            :text-anchor="cursorView.left ? 'end' : 'start'"
            font-size="10"
            font-weight="600"
            paint-order="stroke"
            stroke-width="3"
            stroke-linejoin="round"
            :style="{ fill: chartTheme.text, stroke: chartTheme.surface }"
            :data-share="r.name"
          >{{ r.text }}</text>
        </g>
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

    <!-- 選兩組比較 -->
    <div v-if="comparison" class="flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-md border border-stroke-light bg-surface-secondary px-3 py-1.5 text-xs pointer-coarse:gap-y-2" data-compare>
      <span class="font-semibold text-content-primary" data-compare-title>{{ i18n.ridgeline.compareTitle(comparison.b, comparison.a) }}</span>
      <span class="text-content-secondary">{{ i18n.ridgeline.meanDiff }} <strong class="tabular-nums text-content-primary" data-compare-mean>{{ withUnit(signed(comparison.meanDiff)) }}</strong></span>
      <span class="text-content-secondary">{{ i18n.ridgeline.medianDiff }} <strong class="tabular-nums text-content-primary" data-compare-median>{{ withUnit(signed(comparison.medianDiff)) }}</strong></span>
      <span class="text-content-secondary">{{ i18n.ridgeline.sdRatio }} <strong class="tabular-nums text-content-primary" data-compare-sd>{{ comparison.sdRatio === null ? '—' : `× ${d3.format('.2f')(comparison.sdRatio)}` }}</strong></span>
      <span v-if="comparison.outDiff !== null" class="text-content-secondary">{{ i18n.ridgeline.outDiff }} <strong class="tabular-nums" :style="{ color: comparison.outDiff > 0 ? chartTheme.danger : chartTheme.text }" data-compare-out>{{ signedPct(comparison.outDiff) }}</strong></span>
      <button type="button" class="rl-link ml-auto touch-target" data-export-ignore data-clear-selection @click="setSelected([])">{{ i18n.ridgeline.clear }}</button>
    </div>
    <p v-else-if="selList.length === 1" class="flex flex-wrap items-baseline gap-x-2 text-xs text-content-tertiary" data-export-ignore data-compare-hint>
      {{ i18n.ridgeline.pickAnother(selList[0]) }}
      <button type="button" class="rl-link touch-target" data-clear-selection @click="setSelected([])">{{ i18n.ridgeline.clear }}</button>
    </p>

    <ChartHiddenTable>
      <table>
        <caption>{{ props.title || i18n.ridgeline.title }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ i18n.ridgeline.group }}</th>
            <th v-for="c in tableCols" :key="c" scope="col">{{ c }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(g, i) in ordered" :key="orderedKeys[i]">
            <th scope="row">{{ g.name }}</th>
            <td v-for="(v, k) in tableRow(g)" :key="k">{{ v }}</td>
          </tr>
        </tbody>
      </table>
    </ChartHiddenTable>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import * as d3 from 'd3'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { useItemCursor } from './composables/useItemCursor'
import { useKeepFocus } from './composables/useKeepFocus'
import { usePresent } from './composables/usePresent'
import { placeLabels } from './utils/labelPlacement'
import { isKeyboardFocus } from './utils/keyboardFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { uniqueKeys } from './utils/trackItems'
import { compareRidgelineGroups, ridgelineGroups, shareAtOrBelow, sortRidgelineGroups, type RidgelineGroup, type RidgelineSeries, type RidgelineSort, type RidgelineSpec } from './utils/ridgeline'
import type { QuartileMethod } from './utils/boxPlot'
import { axisRoom, tickX } from './utils/axisLabels'
import { numberText, ticksFormat } from './utils/numberText'
import { useLocale } from '../shared/config'
import { nameClipper } from '../shared/textClip'
import { isShortcut } from '../shared/typing'
import { maxOf } from './utils/extent'

/**
 * RidgelineChart —— 山脊圖（多組分佈）
 *
 * 用途：比較很多組的分佈形狀 —— 各機台 / 各班 / 各批的量測值、每天的週期時間。每組一條核密度曲線，
 * 上下錯開並部分重疊，一眼看出哪組偏移、變寬、雙峰。給 spec（LSL / USL / 目標）時畫規格線，並標出每組規格外比例。
 *
 * - 曲線內：中位數（實線）與 Q1 / Q3（虛線）
 * - sort 依中位數、平均、標準差或名稱排序；normalize 決定每組各自放大到同高（看形狀）或共用比例（看集中程度）
 * - 滑過 / 鍵盤焦點：tooltip 顯示 n、平均 ± 標準差、中位數、Q1–Q3、範圍、規格外比例
 * - 鍵盤：Tab 進入後 ↑↓ 移動、Home / End、Enter 等同點擊；附隱藏的統計表給螢幕閱讀器
 * - 點擊（或 Enter）選取組，選兩組時列出平均、中位數、標準差與規格外比例的差異（v-model:selected）
 * - 滑過時有數值游標：每一組標出在該值以下的比例（像讀累積分布）
 */

interface RidgelineChartProps {
  series: RidgelineSeries[]
  width?: number
  /** 高度；0 = 依組數自動 */
  height?: number
  /** 每組佔的高度（px） */
  rowHeight?: number
  /** 重疊程度：曲線最高可以伸進上面幾列（0 = 不重疊） */
  overlap?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  unit?: string
  valueFormat?: ((value: number) => string) | null
  /** 頻寬：數字或經驗法則 */
  bandwidth?: number | 'silverman' | 'scott'
  /** 密度曲線的取樣點數 */
  resolution?: number
  /** X 範圍；不給時依資料與規格 */
  domain?: [number, number] | null
  sort?: RidgelineSort
  sortDescending?: boolean
  /** each：每組最高點同高（比形狀）；shared：共用比例（比集中程度） */
  normalize?: 'each' | 'shared'
  showQuartiles?: boolean
  /** 規格：LSL、USL、目標 */
  spec?: RidgelineSpec | null
  /** 所有組用同一個顏色（不給時依序用類別色） */
  color?: string | null
  fillOpacity?: number
  /** 四分位數算法 */
  quartileMethod?: QuartileMethod
  emptyText?: string
  /** 選取的組（名稱；最多兩組，選兩組時列出差異；v-model:selected） */
  selected?: string[] | null
  /** 滑過時顯示數值游標與各組在該值以下的比例 */
  showValueCursor?: boolean
}

const i18n = useLocale()
const props = withDefaults(defineProps<RidgelineChartProps>(), {
  width: 720,
  height: 0,
  rowHeight: 36,
  overlap: 1,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  unit: '',
  valueFormat: null,
  bandwidth: 'silverman',
  resolution: 120,
  domain: null,
  sort: 'none',
  sortDescending: true,
  normalize: 'each',
  showQuartiles: true,
  spec: null,
  color: null,
  fillOpacity: 0.75,
  quartileMethod: 'inclusive',
  emptyText: undefined,
  selected: null,
  showValueCursor: true,
})

const emit = defineEmits<{
  (e: 'group-click', group: RidgelineGroup): void
  (e: 'update:selected', names: string[]): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (size) => emit('chart-resize', size))
const { onPointermove: onTouchMove } = useTouchHover(containerRef, { clear: onSvgLeave, follow: onSvgMove, marks: '[data-group]', data: () => props.series })

// ---- 資料 ----
const spec = computed<RidgelineSpec>(() => props.spec ?? {})
const series = computed(() =>
  ridgelineGroups(props.series, { bandwidth: props.bandwidth, resolution: props.resolution, domain: props.domain, spec: spec.value, method: props.quartileMethod })
)
const ordered = computed(() => sortRidgelineGroups(series.value.groups, props.sort, props.sortDescending))
const maxPeak = computed(() => maxOf(series.value.groups.map((g) => g.peak), 0))

// ---- 尺寸 ----
const chartWidth = computed(() => Math.max(160, effectiveWidth.value))
const hasSpec = computed(() => spec.value.lsl != null || spec.value.usl != null)
const labelW = computed(() => Math.min(chartWidth.value * 0.3, axisRoom(ordered.value.map((g) => g.name), 12, { min: 40, beside: 6 })))
/** 左右留多寬 */
const side = computed(() => ({ left: labelW.value + 8, right: hasSpec.value ? 52 : 12 }))
const xScale = computed(() => d3.scaleLinear().domain(series.value.domain).range([side.value.left, chartWidth.value - side.value.right]))
const x = (v: number) => xScale.value(v)

/** 規格線上方的文字一列多高 */
const SPEC_ROW = 13
/** 規格線與文字：文字會相疊時往上排一列 */
const specLines = computed(() => {
  const s = spec.value
  const t = i18n.value.ridgeline
  const out: { key: string; value: number; label: string; color: string }[] = []
  if (s.lsl != null) out.push({ key: 'lsl', value: s.lsl, label: `${t.lsl} ${fmt(s.lsl)}`, color: chartTheme.danger })
  if (s.target != null) out.push({ key: 'target', value: s.target, label: `${t.target} ${fmt(s.target)}`, color: chartTheme.textMuted })
  if (s.usl != null) out.push({ key: 'usl', value: s.usl, label: `${t.usl} ${fmt(s.usl)}`, color: chartTheme.danger })
  // 上下限先排，目標在中間、讓開的是它
  const order = d3.sort(out, (o) => Number(o.key === 'target'))
  const spots = placeLabels(
    order.map((o) => ({ text: o.label, spots: out.map((_o, row) => ({ x: x(o.value), y: -row * SPEC_ROW, anchor: 'middle' as const })) })),
    { fontSize: 11, within: { left: 0, right: chartWidth.value }, gap: 6 },
  )
  return out.map((o) => {
    const at = spots[order.indexOf(o)] ?? { x: x(o.value), y: 0 }
    return { ...o, labelX: at.x, row: Math.round(-at.y / SPEC_ROW) }
  })
})
const EDGE = computed(() => ({ top: 22 + SPEC_ROW * maxOf(specLines.value.map((o) => o.row), 0), bottom: 22 }))
/** 共有幾列高：第一列的曲線會往上超出 overlap 列 */
const rowUnits = computed(() => Math.max(1, ordered.value.length) + Math.max(0, props.overlap))
const rowsHeight = (rowHeight: number) => EDGE.value.top + EDGE.value.bottom + rowUnits.value * rowHeight
/** 在 ChptChartFrame 裡配合外框：每列加高或縮一點，最多兩倍 */
const chartHeight = useFrameHeight(props, {
  prop: ['height', 'rowHeight'],
  natural: () => (props.height > 0 ? props.height : rowsHeight(props.rowHeight)),
  min: () => rowsHeight(Math.min(props.rowHeight, 24)),
  max: () => rowsHeight(props.rowHeight * 2),
})
const rowH = computed(() => Math.max(1, (chartHeight.value - EDGE.value.top - EDGE.value.bottom) / rowUnits.value))
const M = computed(() => ({
  top: EDGE.value.top + rowH.value * Math.max(0, props.overlap),
  bottom: EDGE.value.bottom,
  left: side.value.left,
  right: side.value.right,
}))
const plotBottom = computed(() => chartHeight.value - M.value.bottom)
const baseline = (i: number) => M.value.top + rowH.value * (i + 1)
/** 曲線最高點的高度 */
const ridgeH = computed(() => rowH.value + rowH.value * Math.max(0, props.overlap))

const ticks = computed(() => xScale.value.ticks(Math.max(2, Math.floor((chartWidth.value - M.value.left - M.value.right) / 80))))

// ---- 曲線 ----
const scaleOf = (g: RidgelineGroup) => (props.normalize === 'shared' ? maxPeak.value : g.peak) || 1
function points(g: RidgelineGroup, i: number): [number, number][] {
  const grid = series.value.grid
  const k = ridgeH.value / scaleOf(g)
  return g.density.map((d, j) => [x(grid[j]), baseline(i) - d * k])
}
function ridgePath(g: RidgelineGroup, i: number): string {
  return d3.area<[number, number]>().x((p) => p[0]).y0(baseline(i)).y1((p) => p[1]).curve(d3.curveBasis)(points(g, i)) ?? ''
}
function ridgeLine(g: RidgelineGroup, i: number): string {
  return d3.line<[number, number]>().curve(d3.curveBasis)(points(g, i)) ?? ''
}
/** 某個值在曲線上的高度（格點之間線性內插） */
function curveTop(g: RidgelineGroup, i: number, v: number): number {
  const grid = series.value.grid
  const k = ridgeH.value / scaleOf(g)
  const step = (grid[grid.length - 1] - grid[0]) / (grid.length - 1) || 1
  const f = (v - grid[0]) / step
  const lo = Math.max(0, Math.min(grid.length - 1, Math.floor(f)))
  const hi = Math.min(grid.length - 1, lo + 1)
  const t = Math.max(0, Math.min(1, f - lo))
  const d = g.density[lo] * (1 - t) + g.density[hi] * t
  return baseline(i) - d * k
}
function quartileMarks(g: RidgelineGroup, i: number) {
  const s = g.stats!
  return (['q1', 'median', 'q3'] as const).map((key) => ({ key, x: x(s[key]), top: curveTop(g, i, s[key]) }))
}

// ---- 顏色與文字 ----
const colorOf = (g: RidgelineGroup) => props.color ?? g.color ?? chartPalette.categorical[g.index % chartPalette.categorical.length]
const fmt = (v: number) => {
  const [lo, hi] = series.value.domain
  return props.valueFormat ? props.valueFormat(v) : numberText(v, 5, hi - lo)
}
const tickText = computed(() => ticksFormat(ticks.value, props.valueFormat))
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
const pct = (p: number) => `${d3.format('.1f')(p * 100)}%`
function specOut(g: RidgelineGroup): string {
  const total = (g.belowLsl ?? 0) + (g.aboveUsl ?? 0)
  return hasSpec.value && g.stats && total > 0 ? pct(total) : ''
}
function groupLines(g: RidgelineGroup): string[] {
  const t = i18n.value.ridgeline
  const s = g.stats
  if (!s) return [g.name, t.noData]
  const lines = [
    g.name,
    t.n(s.n),
    t.mean(withUnit(fmt(s.mean)), fmt(s.sd)),
    t.median(withUnit(fmt(s.median))),
    t.quartiles(fmt(s.q1), fmt(s.q3)),
    t.range(fmt(s.min), fmt(s.max)),
  ]
  // 細項只列有超出的那一側
  if (hasSpec.value) lines.push(t.outOfSpec(pct((g.belowLsl ?? 0) + (g.aboveUsl ?? 0)), g.belowLsl ? pct(g.belowLsl) : '', g.aboveUsl ? pct(g.aboveUsl) : ''))
  return lines
}
const groupAria = (g: RidgelineGroup) => groupLines(g).join(i18n.value.ridgeline.separator)
const ariaLabel = computed(() => i18n.value.ridgeline.ariaLabel(props.title || i18n.value.ridgeline.title, ordered.value.length))
const tableCols = computed(() => {
  const t = i18n.value.ridgeline
  return [t.colN, t.colMean, t.colSd, t.colMedian, t.colQ1, t.colQ3, t.colMin, t.colMax, ...(hasSpec.value ? [t.colOut] : [])]
})
function tableRow(g: RidgelineGroup): string[] {
  const s = g.stats
  if (!s) return tableCols.value.map(() => i18n.value.ridgeline.noData)
  return [String(s.n), fmt(s.mean), fmt(s.sd), fmt(s.median), fmt(s.q1), fmt(s.q3), fmt(s.min), fmt(s.max), ...(hasSpec.value ? [pct((g.belowLsl ?? 0) + (g.aboveUsl ?? 0))] : [])]
}
const shortLabel = computed(() => nameClipper(ordered.value.map((g) => g.name), labelW.value - 4, { min: 3 }))

// ---- 互動 ----
/** 資料裡每一組的 key */
const keys = computed(() => uniqueKeys(props.series.map((s) => s.name)))
const orderedKeys = computed(() => ordered.value.map((g) => keys.value[g.index]))
const hover = useItemCursor(() => orderedKeys.value)
const kbFocus = useItemCursor(() => orderedKeys.value)
const focusIndex = useItemCursor(() => orderedKeys.value)
const tabStop = computed(() => focusIndex.value ?? 0)
const vTip = useTooltipFit()
useKeepFocus()
const tip = computed(() => {
  const i = hover.value
  const g = i === null ? undefined : ordered.value[i]
  if (!g) return null
  const px = g.stats ? x(g.stats.median) : M.value.left
  return { lines: groupLines(g), style: tooltipPlacement(px, baseline(i!) - rowH.value, chartWidth.value, chartHeight.value) }
})
const announcement = ref('')
const rowEls = new Map<number, SVGGElement>()
function setRowEl(i: number, el: SVGGElement | null): void {
  if (el) rowEls.set(i, el)
  else rowEls.delete(i)
}
function onFocus(e: FocusEvent, i: number): void {
  focusIndex.value = i
  kbFocus.value = isKeyboardFocus(e) ? i : null
  hover.value = i
  announcement.value = groupAria(ordered.value[i])
}
function onBlur(): void {
  kbFocus.value = null
  hover.value = null
}
function onKey(e: KeyboardEvent, i: number): void {
  if (isShortcut(e)) return
  const n = ordered.value.length
  let next: number | null = null
  if (e.key === 'ArrowDown') next = Math.min(n - 1, i + 1)
  else if (e.key === 'ArrowUp') next = Math.max(0, i - 1)
  else if (e.key === 'Home') next = 0
  else if (e.key === 'End') next = n - 1
  else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    emitClick(ordered.value[i])
    return
  } else if (e.key === 'Escape') {
    // 先收起提示，再清除選取
    if (hover.value !== null) hover.value = null
    else if (selList.value.length) setSelected([])
    else return
    e.preventDefault()
    return
  } else return
  e.preventDefault()
  focusIndex.value = next
  void nextTick(() => rowEls.get(next!)?.focus())
}
function emitClick(g: RidgelineGroup): void {
  emit('group-click', g)
  toggleSelect(g)
}
function onGroupClick(g: RidgelineGroup): void {
  emitClick(g)
}

// ---- 選取與比較 ----
// 🔧 選取的組不在這批資料裡時不算，不然其他組一直是淡的
const selList = usePresent(ref<string[]>([...(props.selected ?? [])].slice(-2)), () => ordered.value.map((g) => g.name))
watch(
  () => props.selected,
  (v) => (selList.value = [...(v ?? [])].slice(-2)),
)
const isSel = (g: RidgelineGroup) => selList.value.includes(g.name)
function setSelected(names: string[]): void {
  const next = [...new Set(names)].slice(-2)
  selList.value = next
  emit('update:selected', next)
  const t = i18n.value.ridgeline
  announcement.value = next.length ? t.selectedText(next.join(t.separator)) : t.cleared
}
/** 點一組：已選就取消；否則加入（最多兩組，超過時換掉最早選的） */
function toggleSelect(g: RidgelineGroup): void {
  setSelected(isSel(g) ? selList.value.filter((n) => n !== g.name) : [...selList.value, g.name])
}
const comparison = computed(() => {
  if (selList.value.length < 2) return null
  const a = ordered.value.find((g) => g.name === selList.value[0])
  const b = ordered.value.find((g) => g.name === selList.value[1])
  return a && b ? compareRidgelineGroups(a, b) : null
})
/** 滑過時只亮那一組；有選取時沒選的淡化 */
function rowOpacity(i: number, g: RidgelineGroup): number {
  if (hover.value !== null) return hover.value === i ? 1 : 0.3
  if (selList.value.length) return isSel(g) ? 1 : 0.35
  return 1
}
const signed = (v: number) => (v > 0 ? `+${fmt(v)}` : v < 0 ? `\u2212${fmt(-v)}` : '\u00b10')
const signedPct = (v: number) => (v > 0 ? `+${pct(v)}` : v < 0 ? `\u2212${pct(-v)}` : '\u00b10%')

// ---- 數值游標 ----
const cursorV = ref<number | null>(null)
function onSvgMove(e: MouseEvent): void {
  if (!props.showValueCursor) return
  const svg = e.currentTarget as SVGSVGElement
  const box = svg.getBoundingClientRect()
  const mx = e.clientX - box.left
  const [x0, x1] = xScale.value.range()
  cursorV.value = mx < x0 || mx > x1 ? null : xScale.value.invert(mx)
}
function onSvgLeave(): void {
  hover.value = null
  cursorV.value = null
}
const cursorView = computed(() => {
  const v = cursorV.value
  if (v === null) return null
  const cx = x(v)
  return {
    v,
    x: cx,
    left: cx > (M.value.left + chartWidth.value - M.value.right) / 2,
    rows: ordered.value.flatMap((g, i) => (g.stats ? [{ i, name: g.name, text: `\u2264 ${pct(shareAtOrBelow(g.sorted, v))}` }] : [])),
  }
})

defineExpose({
  /** 排序後的各組（統計、頻寬、密度、規格外比例） */
  groups: () => ordered.value,
  /** 密度的取樣格點 */
  grid: () => series.value.grid,
  /** 選取兩組時的比較（否則為 null） */
  comparison: () => comparison.value,
})
</script>

<style scoped>
.rl-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .rl-link:hover {
    text-decoration: underline;
  }
}

.rl-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
