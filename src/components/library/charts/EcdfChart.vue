<template>
  <div class="ecdf-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%', height: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <!-- 圖例：點一下強調該組。排在檢定結果前面，文字變長換行時圖例不會移位 -->
      <template v-if="groups.length > 1">
        <button
          v-for="g in groupViews"
          :key="g.key"
          type="button"
          class="inline-flex items-center gap-1 rounded px-1 hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
          :class="g.active ? 'font-semibold text-content-primary' : ''"
          :style="{ opacity: g.dim ? 0.5 : 1 }"
          :aria-pressed="g.active"
          :data-legend="g.key"
          @click="toggleGroup(g.key)"
        >
          <span class="inline-block h-0.5 w-3 rounded" :style="{ background: g.color }" />{{ g.text }}
        </button>
      </template>
      <span v-if="ksText" :style="{ color: ksSignificant ? chartTheme.danger : undefined }" data-ks>{{ ksText }}</span>
      <span v-for="(st, i) in specTexts" :key="i" data-spec-text>{{ st }}</span>
      <span v-if="props.quantileSelectable && groups.length" class="ml-auto inline-flex overflow-hidden rounded-md border border-stroke-light" role="group" :aria-label="t.quantile" data-quantile-switch>
        <button
          v-for="q in quantileOptions"
          :key="q"
          type="button"
          class="border-l border-stroke-light px-2 py-0.5 text-content-secondary first:border-l-0 hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle pointer-coarse:py-1.5"
          :aria-pressed="quantileValue === q"
          :data-quantile="q"
          @click="setQuantile(quantileValue === q ? null : q)"
        >{{ qName(q) }}</button>
      </span>
    </div>
    <p v-if="quantileText" class="text-xs tabular-nums text-content-primary" data-quantile-text>{{ quantileText }}</p>

    <div ref="containerRef" class="relative min-h-0 flex-1" :style="props.autoResize ? undefined : { height: `${props.height}px` }">
      <p v-if="!groups.length" class="flex h-full items-center justify-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <svg
        v-else
        :width="svgWidth"
        :height="svgHeight"
        class="ecdf-svg block select-none touch-pan-y touch-pinch-zoom"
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
          <g v-for="tk in yTicks" :key="`y${tk.v}`">
            <line :x1="M.l" :x2="M.l + plotW" :y1="tk.y" :y2="tk.y" :style="{ stroke: chartTheme.grid }" shape-rendering="crispEdges" />
            <text :x="M.l - 6" :y="tk.y" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }" data-y-tick>{{ tk.label }}</text>
          </g>
          <text v-for="tk in xTicks" :key="`x${tk.v}`" :x="tk.x" :y="M.t + plotH + 15" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }" data-x-tick>{{ tk.label }}</text>
          <line :x1="M.l" :x2="M.l + plotW" :y1="M.t + plotH" :y2="M.t + plotH" :style="{ stroke: chartTheme.axis }" shape-rendering="crispEdges" />
          <text :x="M.l" :y="M.t - 6" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ t.yAxis }}</text>
          <text v-if="props.unit" :x="M.l + plotW" :y="M.t + plotH + 30" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ props.unit }}</text>
        </g>

        <defs>
          <clipPath :id="clipId"><rect :x="M.l" :y="M.t - 2" :width="plotW" :height="plotH + 4" /></clipPath>
        </defs>

        <!-- 規格界限 -->
        <g v-for="sl in specLines" :key="sl.key" pointer-events="none" :data-spec="sl.key">
          <line :x1="sl.x" :x2="sl.x" :y1="M.t" :y2="M.t + plotH" :style="{ stroke: chartPalette.critical }" stroke-width="1.25" stroke-dasharray="5 3" />
          <text :x="sl.x" :y="M.t - 6" :text-anchor="sl.key === 'lsl' ? 'start' : 'end'" font-size="10" :style="{ fill: chartTheme.danger }">{{ sl.label }}</text>
        </g>

        <!-- 選取的數值範圍 -->
        <rect
          v-if="rangeView"
          :x="rangeView.x"
          :y="M.t"
          :width="rangeView.w"
          :height="plotH"
          :style="{ fill: chartTheme.accent, stroke: chartTheme.accent }"
          fill-opacity="0.08"
          stroke-width="1"
          pointer-events="none"
          aria-hidden="true"
          data-range-band
        />

        <g :clip-path="`url(#${clipId})`" pointer-events="none">
          <!-- 信賴帶 -->
          <template v-if="props.showBand">
            <path v-for="gv in groupViews" :key="`b${gv.key}`" :d="gv.band" :style="{ fill: gv.color }" :fill-opacity="gv.dim ? 0.04 : 0.12" data-band />
          </template>
          <!-- 階梯線 -->
          <path
            v-for="gv in groupViews"
            :key="`l${gv.key}`"
            :d="gv.line"
            fill="none"
            :style="{ stroke: gv.color }"
            :stroke-width="gv.active ? 2.5 : 1.75"
            :stroke-opacity="gv.dim ? 0.25 : 1"
            :data-line="gv.key"
          />
          <!-- KS 最大距離 -->
          <g v-if="ksView" data-ks-gap>
            <line :x1="ksView.x" :x2="ksView.x" :y1="ksView.y1" :y2="ksView.y2" :style="{ stroke: chartTheme.text }" stroke-width="1.5" stroke-dasharray="2 2" />
            <text :x="ksView.x + 4" :y="(ksView.y1 + ksView.y2) / 2" dy="0.35em" font-size="10" font-weight="600" :style="{ fill: chartTheme.text }">D</text>
          </g>
        </g>

        <rect :x="M.l" :y="M.t" :width="plotW" :height="plotH" fill="transparent" class="cursor-crosshair" data-hit @pointerdown="onPointerdown" @mousemove="onMove" @pointermove="onTouchMove" @click="onClick" />

        <!-- 分位數：橫線碰到各組曲線後往下到數值軸 -->
        <g v-if="quantileView" pointer-events="none" aria-hidden="true" data-quantile-line>
          <line :x1="M.l" :x2="quantileView.xMax" :y1="quantileView.y" :y2="quantileView.y" :style="{ stroke: chartTheme.text }" stroke-width="1" stroke-dasharray="4 3" />
          <g v-for="d in quantileView.drops" :key="d.key" :opacity="d.dim ? 0.3 : 1">
            <line :x1="d.x" :x2="d.x" :y1="quantileView.y" :y2="M.t + plotH" :style="{ stroke: d.color }" stroke-width="1.25" stroke-dasharray="4 3" :data-quantile-drop="d.key" />
            <circle :cx="d.x" :cy="quantileView.y" r="3.5" :style="{ fill: d.color, stroke: chartTheme.surface }" stroke-width="1" />
          </g>
        </g>

        <!-- 固定的數值線 -->
        <g v-if="probeView" pointer-events="none" data-probe-line>
          <line :x1="probeView.x" :x2="probeView.x" :y1="M.t" :y2="M.t + plotH" :style="{ stroke: chartTheme.text }" stroke-width="1.25" />
          <circle v-for="d in probeView.dots" :key="d.key" :cx="probeView.x" :cy="d.y" r="4" :style="{ fill: d.color, stroke: chartTheme.surface }" stroke-width="1.5" />
        </g>
        <!-- 游標線 -->
        <g v-if="hoverView" pointer-events="none" data-crosshair>
          <line :x1="hoverView.x" :x2="hoverView.x" :y1="M.t" :y2="M.t + plotH" :style="{ stroke: chartTheme.textMuted }" stroke-dasharray="3 3" />
          <circle v-for="d in hoverView.dots" :key="d.key" :cx="hoverView.x" :cy="d.y" r="3.5" :style="{ fill: d.color, stroke: chartTheme.surface }" stroke-width="1" :data-hover-dot="d.key" />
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
          <div class="font-semibold text-content-primary">{{ t.atMost(withUnit(fmt(tooltipData.value))) }}</div>
          <div v-for="r in tooltipData.rows" :key="r.key" class="flex items-center gap-1.5 tabular-nums text-content-secondary">
            <span class="inline-block h-2 w-2 rounded-full" :style="{ background: r.color }" />
            <span v-if="r.key" class="text-content-primary">{{ r.key }}</span>
            <span>{{ pct(r.share) }}{{ t.separator }}{{ t.count(r.count, r.n) }}</span>
          </div>
        </div>
      </slot>
    </div>
    <p v-if="props.rangeSelectable && groups.length" class="text-xs text-content-secondary" data-range>
      <template v-if="rangeText">
        <span class="tabular-nums text-content-primary" data-range-text>{{ rangeText }}</span>
        <button type="button" class="ecdf-link touch-target" data-export-ignore data-clear-range @click="setRange(null)">{{ t.clearRange }}</button>
      </template>
      <span v-else data-export-ignore data-range-hint>{{ t.rangeHint }}</span>
    </p>

    <!-- 探針的讀數：寫在下面，點了之後圖不會往下跳 -->
    <p v-if="probeText" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-primary pointer-coarse:gap-y-2" data-probe-text>
      {{ probeText }}
      <button type="button" class="ecdf-link touch-target" data-export-ignore data-clear-probe @click="setProbe(null)">{{ t.clear }}</button>
    </p>

    <ChartHiddenTable>
      <table>
        <caption>{{ t.tableCaption(props.title || t.title) }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.groupHeader }}</th>
            <th scope="col">n</th>
            <th v-for="q in QUANTILES" :key="q" scope="col">P{{ q * 100 }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="g in groups" :key="g.key">
            <th scope="row">{{ nameOf(g.key) }}</th>
            <td>{{ g.n }}</td>
            <td v-for="q in QUANTILES" :key="q">{{ fmt(ecdfQuantile(g.values, q)) }}</td>
          </tr>
        </tbody>
      </table>
    </ChartHiddenTable>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import * as d3 from 'd3'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { useKeepFocus } from './composables/useKeepFocus'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useSpanDrag } from './composables/useSpanDrag'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { estimateTextWidth } from './utils/chartText'
import { dkwEpsilon, ecdfAt, ecdfBetween, ecdfGroups, ecdfQuantile, ecdfSteps, ksTwoSample, type EcdfGroup, type KsResult } from './utils/ecdf'
import { numberText, ticksFormat, tidyNumber } from './utils/numberText'
import { lineRows } from './utils/thin'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { extentOf, maxOf, minOf } from './utils/extent'

/**
 * EcdfChart —— 經驗累積分布圖（ECDF）
 *
 * 每組一條階梯線：橫軸是數值，縱軸是 ≤ 該數值的比例。不用分箱（直方圖的箱寬會影響判讀），樣本少也看得清楚，
 * 也能直接讀出「幾成低於規格」「中位數是多少」。兩組比較附 Kolmogorov–Smirnov 檢定，並標出差距最大的位置。
 *
 * - quantile：畫一條分位數線，讀出各組「九成在多少以下」（v-model:quantile；quantile-selectable 顯示切換）
 * - range-selectable：左右拖曳（或 Shift + ← →）選一段數值範圍，列出各組落在裡面的比例（v-model:range）
 */
export interface EcdfTooltip {
  value: number
  rows: { key: string; color: string; share: number; count: number; n: number }[]
}
export interface EcdfChartProps {
  /** 每列一筆量測，例如 { line: 'A 線', torque: 4.32 } */
  data: Record<string, unknown>[]
  valueField?: string
  /** 分組欄位；空字串時全部一組 */
  groupField?: string
  /** 組的順序；沒列到的依出現順序接在後面 */
  groups?: string[]
  /** DKW 信賴帶 */
  showBand?: boolean
  /** 信賴水準（信賴帶寬度與 KS 是否顯著） */
  confidence?: number
  /** 規格界限：畫線並寫出各組低於、超出的實際比例 */
  specLimits?: { lsl?: number | null; usl?: number | null } | null
  /** 固定的數值線（v-model:probe） */
  probe?: number | null
  /** 分位數線（0～1，v-model:quantile）；null 不畫 */
  quantile?: number | null
  /** 標題列顯示分位數切換 */
  quantileSelectable?: boolean
  /** 可切換的分位數 */
  quantiles?: number[]
  /** 可拖曳選一段數值範圍 */
  rangeSelectable?: boolean
  /** 選取的數值範圍 [起, 迄]，含兩端（v-model:range） */
  range?: [number, number] | null
  /** 強調的組（v-model:selected） */
  selected?: string | null
  /** 橫軸範圍；不給時用資料與規格界限的範圍 */
  xDomain?: [number, number] | null
  colors?: string[] | null
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  unit?: string
  valueFormat?: ((value: number) => string) | null
  enableTooltip?: boolean
  emptyText?: string
}

const props = withDefaults(defineProps<EcdfChartProps>(), {
  valueField: 'value',
  groupField: '',
  groups: () => [],
  showBand: true,
  confidence: 0.95,
  specLimits: null,
  probe: null,
  quantile: null,
  quantileSelectable: false,
  quantiles: () => [0.5, 0.9, 0.95],
  rangeSelectable: false,
  range: null,
  selected: null,
  xDomain: null,
  colors: null,
  width: 640,
  height: 340,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  unit: '',
  valueFormat: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'value-hover', value: number | null): void
  (e: 'group-click', group: EcdfGroup): void
  (e: 'update:selected', key: string | null): void
  (e: 'update:probe', value: number | null): void
  (e: 'update:quantile', value: number | null): void
  (e: 'update:range', range: [number, number] | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
const { onPointermove: onTouchMove } = useTouchHover(containerRef, {
  clear: clearHover,
  // 可以拖曳選範圍時，左右滑就是選範圍
  follow: (e) => {
    if (!props.rangeSelectable) onMove(e)
  },
  marks: '[data-hit]',
  data: () => props.data,
})
const i18n = useLocale()
const t = computed(() => i18n.value.ecdf)
const clipId = `ecdf-clip-${useId()}`
const QUANTILES = [0.1, 0.25, 0.5, 0.75, 0.9]

// === 資料 ===
const groups = computed(() => ecdfGroups(props.data, { valueField: props.valueField, groupField: props.groupField, groups: props.groups }))
const palette = computed(() => (props.colors?.length ? props.colors : chartPalette.categorical))
const colorOf = (i: number) => palette.value[i % palette.value.length] ?? chartPalette.other
const nameOf = (key: string) => key || t.value.groupDefault

// === 文字 ===
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 4, xDomainC.value[1] - xDomainC.value[0])).replace(/^-/, '−')
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
const pct = (v: number) => (v > 0 && v < 0.001 ? '< 0.1%' : `${Number((v * 100).toPrecision(3))}%`)
const pText = (p: number) => (p < 0.001 ? '< 0.001' : `= ${p.toFixed(3)}`)

// === 選取（強調的組） ===
const selState = ref<string | null>(props.selected)
watch(
  () => props.selected,
  (v) => {
    selState.value = v
  }
)
const activeKey = computed(() => (selState.value !== null && groups.value.some((g) => g.key === selState.value) ? selState.value : null))
function setSelected(key: string | null): void {
  selState.value = key
  emit('update:selected', key)
  liveText.value = key === null ? t.value.cleared : t.value.selected(nameOf(key))
}
function toggleGroup(key: string): void {
  const g = groups.value.find((x) => x.key === key)
  if (g) emit('group-click', g)
  setSelected(activeKey.value === key ? null : key)
}

// === KS 檢定：兩組直接比；三組以上時拿強調的組對其餘合併 ===
const ksPair = computed<{ a: EcdfGroup; b: { key: string; values: number[] }; label: string } | null>(() => {
  const gs = groups.value
  if (gs.length === 2) return { a: gs[0], b: gs[1], label: t.value.ksPair(nameOf(gs[0].key), nameOf(gs[1].key)) }
  if (gs.length > 2 && activeKey.value !== null) {
    const a = gs.find((g) => g.key === activeKey.value)!
    const rest = gs
      .filter((g) => g.key !== a.key)
      .flatMap((g) => g.values)
      .sort((x, y) => x - y)
    return { a, b: { key: '', values: rest }, label: t.value.ksPair(nameOf(a.key), t.value.others) }
  }
  return null
})
const ks = computed<KsResult | null>(() => (ksPair.value ? ksTwoSample(ksPair.value.a.values, ksPair.value.b.values) : null))
const ksSignificant = computed(() => !!ks.value && ks.value.p < 1 - props.confidence)
const ksText = computed(() => {
  const k = ks.value
  if (!k || !ksPair.value) return ''
  return t.value.ks(ksPair.value.label, k.d.toFixed(3), pText(k.p), ksSignificant.value)
})

// === 規格 ===
const specValues = computed(() => {
  const sl = props.specLimits
  const out: { key: 'lsl' | 'usl'; value: number }[] = []
  if (typeof sl?.lsl === 'number' && Number.isFinite(sl.lsl)) out.push({ key: 'lsl', value: sl.lsl })
  if (typeof sl?.usl === 'number' && Number.isFinite(sl.usl)) out.push({ key: 'usl', value: sl.usl })
  return out
})
/** 低於 LSL：< LSL 的比例；超出 USL：> USL 的比例 */
function beyondOf(g: EcdfGroup): { below: number | null; above: number | null } {
  let below: number | null = null
  let above: number | null = null
  for (const sv of specValues.value) {
    if (sv.key === 'lsl') below = g.values.filter((v) => v < sv.value).length / g.n
    else above = 1 - ecdfAt(g.values, sv.value)
  }
  return { below, above }
}
const specTexts = computed(() => {
  if (!specValues.value.length) return []
  return groups.value.map((g) => {
    const b = beyondOf(g)
    const parts: string[] = []
    if (b.below !== null) parts.push(t.value.below('LSL', pct(b.below)))
    if (b.above !== null) parts.push(t.value.above('USL', pct(b.above)))
    return t.value.beyond(groups.value.length > 1 ? nameOf(g.key) : '', parts.join(t.value.listSeparator))
  })
})

// === 尺度 ===
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
const svgHeight = computed(() => Math.max(160, effectiveHeight.value))
const xDomainC = computed<[number, number]>(() => {
  if (props.xDomain) return props.xDomain
  const vals = groups.value.flatMap((g) => (g.n ? [g.values[0], g.values[g.n - 1]] : []))
  for (const sv of specValues.value) vals.push(sv.value)
  let lo = minOf(vals)
  let hi = maxOf(vals)
  if (!Number.isFinite(lo)) return [0, 1]
  if (lo === hi) {
    lo -= Math.abs(lo) * 0.1 || 1
    hi += Math.abs(hi) * 0.1 || 1
  }
  const pad = (hi - lo) * 0.04
  return [lo - pad, hi + pad]
})
const yTickValues = [0, 0.25, 0.5, 0.75, 1]
const M = computed(() => {
  const yw = d3.max(yTickValues, (v) => estimateTextWidth(pct(v), 10)) ?? 24
  return { l: Math.ceil(yw) + 12, r: 14, t: 20, b: props.unit ? 38 : 26 }
})
const plotW = computed(() => Math.max(10, svgWidth.value - M.value.l - M.value.r))
const plotH = computed(() => Math.max(10, svgHeight.value - M.value.t - M.value.b))
const xs = computed(() => d3.scaleLinear().domain(xDomainC.value).range([M.value.l, M.value.l + plotW.value]))
const ys = computed(() => d3.scaleLinear().domain([0, 1]).range([M.value.t + plotH.value, M.value.t]))
const yTicks = computed(() => yTickValues.map((v) => ({ v, y: Math.round(ys.value(v)) + 0.5, label: pct(v) })))
const xTicks = computed(() => {
  const n = Math.max(2, Math.min(8, Math.floor(plotW.value / 80)))
  const ticks = xs.value.ticks(n)
  const text = ticksFormat(ticks, props.valueFormat)
  return ticks.map((v) => ({ v, x: xs.value(v), label: text(v).replace(/^-/, '−') }))
})

// === 圖形 ===
const groupViews = computed(() => {
  const [d0, d1] = xDomainC.value
  return groups.value.map((g, i) => {
    const steps = ecdfSteps(g.values)
    // ✅ 幾萬個值時，一個像素寬的範圍裡只留看得出來的轉折
    const drawn = lineRows(
      steps.map((p) => xs.value(p[0])),
      steps.map((p) => ys.value(p[1])),
    ).map((k) => steps[k])
    const pts: [number, number][] = [[Math.min(d0, g.values[0]), 0], ...drawn, [Math.max(d1, g.values[g.n - 1]), 1]]
    const line = d3
      .line<[number, number]>()
      .x((p) => xs.value(p[0]))
      .y((p) => ys.value(p[1]))
      .curve(d3.curveStepAfter)(pts)
    const eps = dkwEpsilon(g.n, props.confidence)
    const band = d3
      .area<[number, number]>()
      .x((p) => xs.value(p[0]))
      .y0((p) => ys.value(Math.max(0, p[1] - eps)))
      .y1((p) => ys.value(Math.min(1, p[1] + eps)))
      .curve(d3.curveStepAfter)(pts)
    const med = ecdfQuantile(g.values, 0.5)
    const active = activeKey.value === g.key
    return {
      key: g.key,
      color: colorOf(i),
      line: line ?? '',
      band: band ?? '',
      active,
      dim: activeKey.value !== null && !active,
      text: t.value.legendItem(nameOf(g.key), g.n, fmt(med)),
    }
  })
})
const ksView = computed(() => {
  const k = ks.value
  if (!k) return null
  return { x: xs.value(k.at), y1: ys.value(k.fa), y2: ys.value(k.fb) }
})
const specLines = computed(() => {
  const [x0, x1] = xs.value.range()
  return specValues.value
    .map((sv) => ({ key: sv.key, x: xs.value(sv.value), label: `${sv.key.toUpperCase()} ${fmt(sv.value)}` }))
    .filter((l) => l.x >= x0 - 0.5 && l.x <= x1 + 0.5)
})
const dotsAt = (x: number) => groups.value.map((g, i) => ({ key: g.key, color: colorOf(i), y: ys.value(ecdfAt(g.values, x)) }))

// === 數值線（固定） ===
const probeState = ref<number | null>(props.probe)
watch(
  () => props.probe,
  (v) => {
    probeState.value = v
  }
)
const probeValue = computed(() => (typeof probeState.value === 'number' && Number.isFinite(probeState.value) ? probeState.value : null))
const probeView = computed(() => {
  const v = probeValue.value
  if (v === null) return null
  const x = xs.value(v)
  const [x0, x1] = xs.value.range()
  if (x < x0 - 0.5 || x > x1 + 0.5) return null
  return { x, dots: dotsAt(v) }
})
const probeText = computed(() => {
  const v = probeValue.value
  if (v === null || !groups.value.length) return ''
  const multi = groups.value.length > 1
  const parts = groups.value.map((g) => t.value.part(multi ? nameOf(g.key) : '', pct(ecdfAt(g.values, v))))
  return t.value.probe(withUnit(fmt(v)), parts.join(t.value.listSeparator))
})
function setProbe(v: number | null): void {
  probeState.value = v
  emit('update:probe', v)
  liveText.value = v === null ? t.value.cleared : probeText.value
}

// === 分位數線 ===
const validQ = (q: unknown): q is number => typeof q === 'number' && q > 0 && q < 1
const quantileOptions = computed(() => [...new Set(props.quantiles.filter(validQ))].sort((a, b) => a - b))
const qName = (q: number) => `P${Number((q * 100).toFixed(2))}`
const quantileState = ref<number | null>(props.quantile)
watch(
  () => props.quantile,
  (v) => {
    quantileState.value = v
  }
)
const quantileValue = computed(() => (validQ(quantileState.value) ? quantileState.value : null))
const quantileRows = computed(() => {
  const q = quantileValue.value
  return q === null ? [] : groups.value.map((g, i) => ({ key: g.key, value: ecdfQuantile(g.values, q), color: colorOf(i), dim: activeKey.value !== null && activeKey.value !== g.key }))
})
const quantileText = computed(() => {
  const rows = quantileRows.value
  if (quantileValue.value === null || !rows.length) return ''
  const multi = rows.length > 1
  const text = t.value.quantileText(qName(quantileValue.value), rows.map((r) => t.value.part(multi ? nameOf(r.key) : '', withUnit(fmt(r.value)))).join(t.value.listSeparator))
  const vs = rows.map((r) => r.value)
  return multi ? `${text}${t.value.separator}${t.value.quantileGap(withUnit(fmt(maxOf(vs) - minOf(vs))))}` : text
})
const quantileView = computed(() => {
  if (quantileValue.value === null || !quantileRows.value.length) return null
  const [x0, x1] = xs.value.range()
  const all = quantileRows.value.map((r) => ({ ...r, x: xs.value(r.value) }))
  // 自訂橫軸範圍時，範圍外的組不畫
  const drops = all.filter((d) => d.x >= x0 - 0.5 && d.x <= x1 + 0.5)
  return { y: ys.value(quantileValue.value), xMax: Math.min(x1, maxOf(all.map((d) => d.x))), drops }
})
function setQuantile(q: number | null): void {
  quantileState.value = q
  emit('update:quantile', q)
  liveText.value = q === null ? t.value.cleared : quantileText.value
}

// === 選一段數值範圍 ===
const rangeState = ref<[number, number] | null>(props.range)
// 🔧 比較內容：寫在 template 裡的陣列每次重繪都是新的，不能把使用者選的蓋掉
watch(
  () => JSON.stringify(props.range),
  () => {
    rangeState.value = props.range
  }
)
/** 拖曳用像素位置，放開後才換成數值（吸附到附近的資料值） */
const { dragSpan, onPointerdown, consumeClick } = useSpanDrag({
  enabled: () => props.rangeSelectable && groups.value.length > 0,
  indexAt: (e) => {
    const [x0, x1] = xs.value.range()
    return Math.max(x0, Math.min(x1, e.clientX - (containerRef.value?.getBoundingClientRect().left ?? 0)))
  },
  onSelect: (s) => setRange([snap(s[0]), snap(s[1])]),
  threshold: 4,
})
const rangeValue = computed<[number, number] | null>(() => {
  if (!props.rangeSelectable) return null
  const r: [number, number] | null = dragSpan.value ? [snap(dragSpan.value[0]), snap(dragSpan.value[1])] : rangeState.value
  return r && r.every(Number.isFinite) ? extentOf(r) : null
})
const rangeView = computed(() => {
  const r = rangeValue.value
  if (!r) return null
  const [x0, x1] = xs.value.range()
  const [a, b] = r.map((v) => Math.max(x0, Math.min(x1, xs.value(v))))
  return b > a ? { x: a, w: b - a } : null
})
const rangeText = computed(() => {
  const r = rangeValue.value
  if (!r || !groups.value.length) return ''
  const multi = groups.value.length > 1
  const parts = groups.value.map((g) => t.value.part(multi ? nameOf(g.key) : '', pct(ecdfBetween(g.values, r[0], r[1]))))
  return t.value.rangeText(fmt(r[0]), withUnit(fmt(r[1])), parts.join(t.value.listSeparator))
})
function setRange(r: [number, number] | null): void {
  rangeState.value = r
  emit('update:range', r)
  liveText.value = r === null ? t.value.rangeCleared : rangeText.value
}
/** Shift + ← → 的起點；沒按 Shift 移動後重新計算 */
let anchor: number | null = null

// === 游標 ===
const hoverValue = ref<number | null>(null)
const tooltipVisible = computed(() => hoverValue.value !== null)
const liveText = ref('')
const hoverView = computed(() => (hoverValue.value === null ? null : { x: xs.value(hoverValue.value), dots: dotsAt(hoverValue.value) }))
const tooltipData = computed<EcdfTooltip | null>(() => {
  const v = hoverValue.value
  if (v === null) return null
  return {
    value: v,
    rows: groups.value.map((g, i) => {
      const count = Math.round(ecdfAt(g.values, v) * g.n)
      return { key: groups.value.length > 1 ? nameOf(g.key) : '', color: colorOf(i), share: count / g.n, count, n: g.n }
    }),
  }
})
const vTip = useTooltipFit()
useKeepFocus()
const tooltipStyle = computed(() => {
  const d = tooltipData.value
  if (!d) return {}
  return tooltipPlacement(xs.value(d.value), M.value.t + plotH.value / 2, svgWidth.value, svgHeight.value)
})
function hoverText(v: number): string {
  const d = groups.value.map((g) => t.value.part(groups.value.length > 1 ? nameOf(g.key) : '', pct(ecdfAt(g.values, v))))
  return t.value.probe(withUnit(fmt(v)), d.join(t.value.listSeparator))
}
function showAt(v: number): void {
  if (hoverValue.value === v) return
  hoverValue.value = v
  liveText.value = hoverText(v)
  emit('value-hover', v)
}
function clearHover(): void {
  if (hoverValue.value === null) return
  hoverValue.value = null
  emit('value-hover', null)
}
/** 游標位置對應的數值，吸附到最近的資料值（8px 內） */
function valueAt(event: MouseEvent): number {
  const svg = (event.currentTarget as SVGElement | null)?.ownerSVGElement
  const rect = svg?.getBoundingClientRect()
  return snap(event.clientX - (rect?.left ?? 0))
}
function snap(px: number): number {
  let v: number | null = null
  let best = 8
  const at = xs.value.invert(px)
  for (const { values } of groups.value) {
    // ✅ 值已經排好：只有游標左右的兩個可能最近
    const k = d3.bisectLeft(values, at)
    for (const x of values.slice(Math.max(0, k - 1), k + 1)) {
      const d = Math.abs(xs.value(x) - px)
      if (d < best) {
        best = d
        v = x
      }
    }
  }
  // 🔧 吸附到資料點時用原本的值：四捨五入後可能比那一點小，算出來的比例就少了它
  return v ?? tidyNumber(xs.value.invert(px), 6, xDomainC.value[1] - xDomainC.value[0])
}
function onMove(event: MouseEvent): void {
  showAt(valueAt(event))
}
function onClick(event: MouseEvent): void {
  // 拖曳結束時的 click 不要再放數值線
  if (consumeClick()) return
  setProbe(valueAt(event))
}

// === 鍵盤 ===
/** 鍵盤沿著強調組（沒有時第一組）的資料值移動 */
const walkValues = computed(() => {
  const g = groups.value.find((x) => x.key === activeKey.value) ?? groups.value[0]
  return g ? [...new Set(g.values)] : []
})
function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const list = walkValues.value
  if (!list.length) return
  const k = event.key
  const cur = hoverValue.value
  if (k === 'ArrowRight' || k === 'ArrowLeft' || k === 'Home' || k === 'End') {
    event.preventDefault()
    let i: number
    if (k === 'Home') i = 0
    else if (k === 'End') i = list.length - 1
    else if (cur === null) i = k === 'ArrowRight' ? 0 : list.length - 1
    else if (k === 'ArrowRight') i = list.findIndex((v) => v > cur)
    else i = list.length - 1 - [...list].reverse().findIndex((v) => v < cur)
    if (i < 0 || i >= list.length) i = k === 'ArrowRight' ? list.length - 1 : 0
    if (event.shiftKey && props.rangeSelectable && cur !== null) {
      anchor ??= cur
      showAt(list[i])
      setRange(anchor === list[i] ? null : [Math.min(anchor, list[i]), Math.max(anchor, list[i])])
      return
    }
    anchor = null
    showAt(list[i])
    return
  }
  if ((k === 'ArrowUp' || k === 'ArrowDown') && groups.value.length > 1) {
    event.preventDefault()
    const keys = groups.value.map((g) => g.key)
    const n = keys.length
    const pos = activeKey.value === null ? (k === 'ArrowDown' ? -1 : 0) : keys.indexOf(activeKey.value)
    setSelected(keys[(pos + (k === 'ArrowDown' ? 1 : -1) + n) % n])
    return
  }
  if ((k === 'Enter' || k === ' ') && cur !== null) {
    event.preventDefault()
    setProbe(cur)
    return
  }
  if (k === 'Escape') {
    if (hoverValue.value !== null) clearHover()
    else if (rangeValue.value) setRange(null)
    else if (probeValue.value !== null) setProbe(null)
    else if (activeKey.value !== null) setSelected(null)
    else return
    event.preventDefault()
  }
}

// 🔧 資料更新後游標留在同一個數值，比例照新的資料算（原本會收掉）；那個數值已經在圖外才收起
watch(
  () => {
    const v = hoverValue.value
    if (v === null) return false
    const [lo, hi] = xs.value.domain()
    return !groups.value.length || v < lo || v > hi
  },
  (gone) => gone && clearHover(),
  { flush: 'post' },
)

const ariaLabel = computed(() => {
  const name = props.title || t.value.title
  const total = groups.value.reduce((s, g) => s + g.n, 0)
  const ksPart = ksText.value ? `${t.value.separator}${ksText.value}` : ''
  return `${t.value.summary(name, groups.value.length, total)}${ksPart}${t.value.keyHint}${props.rangeSelectable ? t.value.rangeKeyHint : ''}`
})

defineExpose({
  /** 各組排序後的值 */
  groups: () => groups.value,
  /** KS 檢定結果（兩組，或強調組對其餘） */
  ks: () => ks.value,
  /** 各組在 x 的累積比例 */
  at: (x: number) => groups.value.map((g) => ({ key: g.key, share: ecdfAt(g.values, x) })),
  /** 指定分位數線（0～1）；null 清除 */
  setQuantile,
  /** 指定數值範圍 [起, 迄]；null 取消 */
  setRange,
  /** 各組落在 lo～hi（含兩端）的比例 */
  between: (lo: number, hi: number) => groups.value.map((g) => ({ key: g.key, share: ecdfBetween(g.values, lo, hi) })),
})
</script>

<style scoped>
.ecdf-svg {
  overflow: visible;
  outline: none;
}

.ecdf-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

/* 左右拖曳選一段；上下滑動仍可捲頁 */
.ecdf-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .ecdf-link:hover {
    text-decoration: underline;
  }
}

.ecdf-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
}
</style>
