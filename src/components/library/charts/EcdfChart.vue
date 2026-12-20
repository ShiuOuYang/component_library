<template>
  <div class="ecdf-chart flex flex-col gap-2" :style="props.autoResize ? { width: '100%', height: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-content-secondary">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="ksText" :style="{ color: ksSignificant ? chartTheme.danger : undefined }" data-ks>{{ ksText }}</span>
      <span v-for="(st, i) in specTexts" :key="i" data-spec-text>{{ st }}</span>
    </div>
    <div v-if="groups.length > 1 || probeText" class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums text-content-secondary">
      <!-- 圖例：點一下強調該組 -->
      <template v-if="groups.length > 1">
        <button
          v-for="g in groupViews"
          :key="g.key"
          type="button"
          class="inline-flex items-center gap-1 rounded px-1 hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          :class="g.active ? 'font-semibold text-content-primary' : ''"
          :style="{ opacity: g.dim ? 0.5 : 1 }"
          :aria-pressed="g.active"
          :data-legend="g.key"
          @click="toggleGroup(g.key)"
        >
          <span class="inline-block h-0.5 w-3 rounded" :style="{ background: g.color }" />{{ g.text }}
        </button>
      </template>
      <span v-if="probeText" class="inline-flex items-center gap-1 text-content-primary" data-probe-text>
        {{ probeText }}
        <button type="button" class="ecdf-link" data-clear-probe @click="setProbe(null)">{{ t.clear }}</button>
      </span>
    </div>

    <div ref="containerRef" class="relative min-h-0 flex-1" :style="props.autoResize ? undefined : { height: `${props.height}px` }">
      <p v-if="!groups.length" class="flex h-full items-center justify-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <svg
        v-else
        :width="svgWidth"
        :height="svgHeight"
        class="ecdf-svg block select-none"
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

        <rect :x="M.l" :y="M.t" :width="plotW" :height="plotH" fill="transparent" class="cursor-crosshair" data-hit @mousemove="onMove" @click="onClick" />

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

    <div class="sr-only">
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
    </div>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { estimateTextWidth } from './utils/chartText'
import { dkwEpsilon, ecdfAt, ecdfGroups, ecdfQuantile, ecdfSteps, ksTwoSample, type EcdfGroup, type KsResult } from './utils/ecdf'
import { useLocale } from '../shared/config'

/**
 * EcdfChart —— 經驗累積分布圖（ECDF）
 *
 * 每組一條階梯線：橫軸是數值，縱軸是 ≤ 該數值的比例。不用分箱（直方圖的箱寬會影響判讀），樣本少也看得清楚，
 * 也能直接讀出「幾成低於規格」「中位數是多少」。兩組比較附 Kolmogorov–Smirnov 檢定，並標出差距最大的位置。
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
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
const i18n = useLocale()
const t = computed(() => i18n.value.ecdf)
const clipId = `ecdf-clip-${Math.random().toString(36).slice(2, 9)}`
const QUANTILES = [0.1, 0.25, 0.5, 0.75, 0.9]

// === 資料 ===
const groups = computed(() => ecdfGroups(props.data, { valueField: props.valueField, groupField: props.groupField, groups: props.groups }))
const palette = computed(() => (props.colors?.length ? props.colors : chartPalette.categorical))
const colorOf = (i: number) => palette.value[i % palette.value.length] ?? chartPalette.other
const nameOf = (key: string) => key || t.value.groupDefault

// === 文字 ===
const defaultFormat = d3.format(',~f')
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : defaultFormat(Number(v.toPrecision(4)))).replace(/^-/, '−')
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
const svgWidth = computed(() => Math.max(240, effectiveWidth.value))
const svgHeight = computed(() => Math.max(160, effectiveHeight.value))
const xDomainC = computed<[number, number]>(() => {
  if (props.xDomain) return props.xDomain
  const vals = groups.value.flatMap((g) => (g.n ? [g.values[0], g.values[g.n - 1]] : []))
  for (const sv of specValues.value) vals.push(sv.value)
  let lo = Math.min(...vals)
  let hi = Math.max(...vals)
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
  return xs.value.ticks(n).map((v) => ({ v, x: xs.value(v), label: fmt(v) }))
})

// === 圖形 ===
const groupViews = computed(() => {
  const [d0, d1] = xDomainC.value
  return groups.value.map((g, i) => {
    const steps = ecdfSteps(g.values)
    const pts: [number, number][] = [[Math.min(d0, g.values[0]), 0], ...steps, [Math.max(d1, g.values[g.n - 1]), 1]]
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
const tooltipStyle = computed(() => {
  const d = tooltipData.value
  if (!d) return {}
  return tooltipPlacement(xs.value(d.value), M.value.t + plotH.value / 2, svgWidth.value, svgHeight.value, 200, 26 + 18 * d.rows.length)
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
  const px = event.clientX - (rect?.left ?? 0)
  let v = xs.value.invert(px)
  let best = 8
  for (const g of groups.value) {
    for (const x of g.values) {
      const d = Math.abs(xs.value(x) - px)
      if (d < best) {
        best = d
        v = x
      }
    }
  }
  return Number(v.toPrecision(6))
}
function onMove(event: MouseEvent): void {
  showAt(valueAt(event))
}
function onClick(event: MouseEvent): void {
  setProbe(valueAt(event))
}

// === 鍵盤 ===
/** 鍵盤沿著強調組（沒有時第一組）的資料值移動 */
const walkValues = computed(() => {
  const g = groups.value.find((x) => x.key === activeKey.value) ?? groups.value[0]
  return g ? [...new Set(g.values)] : []
})
function onKeydown(event: KeyboardEvent): void {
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
    else if (probeValue.value !== null) setProbe(null)
    else if (activeKey.value !== null) setSelected(null)
  }
}

// 🔧 只在資料內容改變時清掉游標；父層每次重繪傳入新的 groups 陣列不算
watch(
  () => groups.value.map((g) => `${g.key}:${g.n}:${g.values[0]}:${g.values[g.n - 1]}`).join('|'),
  () => {
    hoverValue.value = null
  },
)

const ariaLabel = computed(() => {
  const name = props.title || t.value.title
  const total = groups.value.reduce((s, g) => s + g.n, 0)
  const ksPart = ksText.value ? `${t.value.separator}${ksText.value}` : ''
  return `${t.value.summary(name, groups.value.length, total)}${ksPart}${t.value.keyHint}`
})

defineExpose({
  /** 各組排序後的值 */
  groups: () => groups.value,
  /** KS 檢定結果（兩組，或強調組對其餘） */
  ks: () => ks.value,
  /** 各組在 x 的累積比例 */
  at: (x: number) => groups.value.map((g) => ({ key: g.key, share: ecdfAt(g.values, x) })),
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

.ecdf-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

.ecdf-link:hover {
  text-decoration: underline;
}

.ecdf-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
}
</style>
