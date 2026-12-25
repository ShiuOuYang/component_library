<template>
  <div class="probability-plot flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%', height: '100%' } : { width: `${props.width}px` }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <div v-if="props.showPicker" class="ml-auto inline-flex overflow-hidden rounded-md border border-stroke-default" role="group" :aria-label="i18n.probability.distribution">
        <button
          v-for="d in dists"
          :key="d"
          type="button"
          class="px-2.5 py-1 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus"
          :class="dist === d ? SOLID_SELECTED : 'bg-surface-primary text-content-secondary hover:bg-surface-secondary'"
          :aria-pressed="dist === d"
          @click="setDist(d)"
        >
          {{ i18n.probability.dists[d] }}
        </button>
      </div>
    </div>

    <div v-if="fits.length && specTexts.length" class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-content-secondary">
      <span v-for="(st, i) in specTexts" :key="i" data-spec-text>{{ st }}</span>
    </div>

    <div ref="containerRef" class="relative min-h-0 flex-1" :style="props.autoResize ? undefined : { height: `${props.height}px` }">
      <p v-if="!fits.length" class="flex h-full items-center justify-center text-sm text-content-tertiary">{{ props.emptyText ?? i18n.probability.empty }}</p>
      <svg
        v-else
        :width="effectiveWidth"
        :height="effectiveHeight"
        class="pp-svg block select-none"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="clearHover"
        @mouseleave="clearHover"
      >
        <!-- 格線與刻度 -->
        <g>
          <g v-for="t in yTickList" :key="`y${t}`">
            <line :x1="M.left" :x2="effectiveWidth - M.right" :y1="y(probToY(t, dist))" :y2="y(probToY(t, dist))" :style="{ stroke: chartTheme.grid }" />
            <text :x="M.left - 6" :y="y(probToY(t, dist))" dy="0.32em" text-anchor="end" font-size="11" :style="{ fill: chartTheme.textMuted }">{{ pctTick(t) }}</text>
          </g>
          <g v-for="t in xTickList" :key="`x${t}`">
            <line :x1="x(valueToX(t, dist))" :x2="x(valueToX(t, dist))" :y1="M.top" :y2="M.top + plotH" :style="{ stroke: chartTheme.grid }" />
            <text :x="x(valueToX(t, dist))" :y="M.top + plotH + 16" text-anchor="middle" font-size="11" :style="{ fill: chartTheme.textMuted }">{{ xTickText(t) }}</text>
          </g>
          <text :x="M.left - 6" :y="M.top - 14" text-anchor="end" font-size="11" :style="{ fill: chartTheme.textMuted }">%</text>
          <text v-if="props.unit" :x="effectiveWidth - M.right" :y="M.top + plotH + 32" text-anchor="end" font-size="11" :style="{ fill: chartTheme.textMuted }">{{ props.unit }}</text>
        </g>

        <defs>
          <clipPath :id="clipId"><rect :x="M.left" :y="M.top" :width="Math.max(0, effectiveWidth - M.left - M.right)" :height="plotH" /></clipPath>
        </defs>
        <rect :x="M.left" :y="M.top" :width="Math.max(0, effectiveWidth - M.left - M.right)" :height="plotH" fill="transparent" :class="many && hover ? 'cursor-pointer' : 'cursor-crosshair'" data-hit @mousemove="onPlotMove" @click="onPlotClick" />
        <!-- 規格界限 -->
        <g v-for="sl in specLines" :key="sl.key" pointer-events="none" :data-spec="sl.key">
          <line :x1="sl.x" :x2="sl.x" :y1="M.top" :y2="M.top + plotH" :style="{ stroke: chartPalette.critical }" stroke-width="1.25" stroke-dasharray="5 3" />
          <text :x="sl.x" :y="M.top - 4" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.danger }">{{ sl.label }}</text>
        </g>
        <g v-for="(f, si) in fits" :key="f.name">
          <!-- 信賴帶 -->
          <path v-if="props.showBand && f.fit.ad === f.fit.ad" :clip-path="`url(#${clipId})`" :d="bandPath(f.fit)" :style="{ fill: 'none', stroke: f.color }" stroke-width="1" stroke-dasharray="4 3" opacity="0.8" />
          <!-- 配適線 -->
          <path v-if="f.fit.ad === f.fit.ad" :clip-path="`url(#${clipId})`" :d="linePath(f.fit)" :style="{ fill: 'none', stroke: f.color }" stroke-width="1.75" />
          <!-- 點：很多時合成路徑、自己一層，滑過時不用重畫 -->
          <g v-if="many" class="will-change-transform">
            <path
              v-for="l in layers[si]"
              :key="l.key"
              :d="l.d"
              fill="none"
              stroke-width="6"
              stroke-linecap="round"
              :style="{ stroke: l.color }"
              pointer-events="none"
              data-dots
            />
          </g>
          <g v-for="(pt, k) in f.fit.points" v-else :key="f.keys[k]">
            <circle
              :cx="x(valueToX(pt.value, dist))"
              :cy="y(probToY(pt.p, dist))"
              :r="isSelected(si, pt.index) ? 6 : hover && hover.si === si && hover.index === pt.index ? 5.5 : 3.5"
              :style="{ fill: outside(f.fit, pt) ? chartPalette.critical : f.color, stroke: isSelected(si, pt.index) ? chartTheme.text : chartTheme.surface }"
              :stroke-width="isSelected(si, pt.index) ? 2 : 1"
              class="cursor-pointer"
              :data-point="`${si}-${pt.index}`"
              @mouseenter="hover = { si, index: pt.index }"
              @click="activate(si, pt)"
            />
          </g>
        </g>
        <!-- 點很多時，滑過、選取的另外畫 -->
        <circle
          v-for="m in marked"
          :key="m.key"
          :cx="m.x"
          :cy="m.y"
          :r="m.selected ? 6 : 5.5"
          :style="{ fill: m.color, stroke: m.selected ? chartTheme.text : chartTheme.surface }"
          :stroke-width="m.selected ? 2 : 1"
          pointer-events="none"
          :data-marked="m.key"
        />
        <!-- 百分位線：每組配適線在這個累積機率的值 -->
        <g v-if="probeView" pointer-events="none" data-probe-line>
          <line :x1="M.left" :x2="effectiveWidth - M.right" :y1="probeView.y" :y2="probeView.y" :style="{ stroke: chartTheme.text }" stroke-width="1.25" />
          <text :x="effectiveWidth - M.right - 2" :y="probeView.y - 4" text-anchor="end" font-size="10" :style="{ fill: chartTheme.text }">P{{ pctTick(probeView.p) }}</text>
          <circle v-for="d in probeView.dots" :key="d.name" :cx="d.x" :cy="probeView.y" r="4" :style="{ fill: d.color, stroke: chartTheme.surface }" stroke-width="1.5" />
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
        <div v-for="(line, i) in tip.lines" :key="i" :class="i === 0 ? 'font-medium' : 'text-content-secondary'">{{ line }}</div>
      </div>
    </div>

    <!-- 探針、選到的點：寫在下面，點了之後圖不會往下跳 -->
    <div v-if="fits.length && (probeText || selectedInfo)" class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2">
      <span v-if="probeText" class="inline-flex items-center gap-1 text-content-primary" data-probe-text>
        {{ probeText }}
        <button type="button" class="pp-link touch-target" data-export-ignore data-clear-probe @click="setProbe(null)">{{ i18n.probability.clear }}</button>
      </span>
      <span v-if="selectedInfo" class="inline-flex items-center gap-1 text-content-primary" data-selected-text>
        {{ selectedInfo.text }}
        <button type="button" class="pp-link touch-target" data-export-ignore data-clear-selection @click="setSelected(null)">{{ i18n.probability.clear }}</button>
      </span>
    </div>

    <!-- 統計 -->
    <div v-if="props.showStats && fits.length" v-scroll-region.pin class="chart-scroller relative grid grid-cols-1 overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus">
      <table class="w-full whitespace-nowrap text-xs">
        <caption class="sr-only">{{ i18n.probability.statsCaption(i18n.probability.dists[dist]) }}</caption>
        <thead class="text-left text-content-secondary">
          <tr>
            <th v-if="fits.length > 1 || props.series" scope="col" class="px-2 py-1 font-medium"><span class="sr-only">{{ i18n.probability.data }}</span></th>
            <th scope="col" class="px-2 py-1 text-right font-medium">N</th>
            <th scope="col" class="px-2 py-1 text-right font-medium">{{ dist === 'weibull' ? i18n.probability.shape : i18n.probability.mean }}</th>
            <th scope="col" class="px-2 py-1 text-right font-medium">{{ dist === 'weibull' ? i18n.probability.scale : i18n.probability.sd }}</th>
            <th scope="col" class="px-2 py-1 text-right font-medium">AD</th>
            <th scope="col" class="px-2 py-1 text-right font-medium">{{ i18n.probability.pValue }}</th>
            <th scope="col" class="px-2 py-1 font-medium">{{ i18n.probability.verdict }}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-stroke-light">
          <tr v-for="f in fits" :key="f.name" class="text-content-primary">
            <th v-if="fits.length > 1 || props.series" scope="row" class="whitespace-nowrap px-2 py-1 text-left font-medium">
              <span class="mr-1 inline-block h-2.5 w-2.5 rounded-full align-middle" :style="{ background: f.color }" aria-hidden="true"></span>{{ f.name }}
            </th>
            <td class="px-2 py-1 text-right tabular-nums">{{ f.fit.n }}<span v-if="f.fit.excluded" class="text-content-tertiary">{{ i18n.probability.excluded(f.fit.excluded) }}</span></td>
            <td class="px-2 py-1 text-right tabular-nums">{{ dist === 'weibull' ? num(f.fit.params.shape!) : sig(f.fit.mean) }}</td>
            <td class="px-2 py-1 text-right tabular-nums">{{ dist === 'weibull' ? sig(f.fit.params.scale) : sig(f.fit.sd) }}</td>
            <td class="px-2 py-1 text-right tabular-nums">{{ num(f.fit.ad) }}</td>
            <td class="px-2 py-1 text-right tabular-nums">{{ pText(f.fit) }}</td>
            <td class="px-2 py-1" :style="{ color: verdictOk(f.fit) ? chartTheme.textMuted : chartTheme.danger }">
              {{ f.fit.ad !== f.fit.ad ? '—' : verdictOk(f.fit) ? i18n.probability.fits : i18n.probability.notFits }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-if="fits.length" class="text-xs text-content-tertiary">{{ i18n.probability.hint(String(props.alpha)) }}<span data-export-ignore>{{ i18n.probability.probeHint }}</span></p>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useItemMoves } from './composables/useFollowItem'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useKeepFocus } from './composables/useKeepFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { vScrollRegion } from '../shared/scrollRegion'
import {
  bandHalfWidth,
  fitCdf,
  fitQuantile,
  fitProbability,
  fitX,
  probToY,
  probabilityTicks,
  valueToX,
  xToValue,
  yToProb,
  type ProbabilityDistribution,
  type ProbabilityFit,
  type ProbabilityPoint,
} from './utils/probability'
import { nearestPointIndex } from './utils/largeData'
import { numberText, ticksFormat } from './utils/numberText'
import { MANY_DOTS, dotLayers } from './utils/thin'
import { uniqueKeys, type ItemMover } from './utils/trackItems'
import { useLocale } from '../shared/config'
import { extentOf, maxOf } from './utils/extent'
import { SOLID_SELECTED } from '../shared/toggleClasses'
import { isShortcut } from '../shared/typing'

/**
 * ProbabilityPlot —— 機率圖（常態 / 對數常態 / Weibull）
 *
 * 用途：做製程能力（Cpk）或管制圖之前，先確認資料是否符合假設的分配。點落在直線附近 = 符合；
 * 彎曲、S 形、尾巴翹起 = 不符合（偏態、雙峰、離群）。附 Anderson-Darling 檢定的 p 值（p < α 判定不符合）。
 *
 * - 縱軸是累積機率（%），依分配換算座標；對數常態與 Weibull 的橫軸是對數
 * - 實線是配適的分配，虛線是 95% 信賴帶；落在帶外的點標紅
 * - series 可以同時比較多組（例如兩條線、兩個模具）
 * - 統計表：N、平均 / 標準差（Weibull 為形狀 / 尺度）、AD、p 值、判定
 */

export interface ProbabilitySeries {
  name: string
  values: unknown[]
  color?: string
}

/** 哪一組的第幾個量測值 */
interface PointRef {
  series: string
  index: number
}

interface ProbabilityPlotProps {
  /** 單一組資料（與 series 二擇一） */
  values?: unknown[]
  /** 多組資料 */
  series?: ProbabilitySeries[] | null
  /** v-model:distribution */
  distribution?: ProbabilityDistribution
  /** 顯示分配切換 */
  showPicker?: boolean
  /** 95% 信賴帶 */
  showBand?: boolean
  /** 統計表 */
  showStats?: boolean
  /** 顯著水準：p < alpha 判定不符合 */
  alpha?: number
  title?: string
  unit?: string
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  valueFormat?: ((value: number) => string) | null
  emptyText?: string
  /** 選取的點（v-model:selected）：{ series, index }，index 是原始資料的位置 */
  selected?: PointRef | null
  /** 百分位線的累積機率（0～1，v-model:probe），例如 0.1 = B10 壽命 */
  probe?: number | null
  /** 規格界限：畫成直線，並依配適的分配估計超出的比例 */
  specLimits?: { lsl?: number | null; usl?: number | null } | null
}

const i18n = useLocale()
const props = withDefaults(defineProps<ProbabilityPlotProps>(), {
  values: () => [],
  series: null,
  distribution: 'normal',
  showPicker: true,
  showBand: true,
  showStats: true,
  alpha: 0.05,
  title: '',
  unit: '',
  width: 560,
  height: 380,
  autoResize: false,
  debounceDelay: 100,
  valueFormat: null,
  emptyText: undefined,
  selected: null,
  probe: null,
  specLimits: null,
})

const emit = defineEmits<{
  (e: 'update:distribution', d: ProbabilityDistribution): void
  (e: 'point-click', detail: { series: string; value: number; index: number; rank: number; p: number }): void
  (e: 'chart-resize', size: { width: number; height: number }): void
  (e: 'point-hover', detail: { series: string; value: number; index: number; rank: number; p: number } | null): void
  (e: 'update:selected', value: { series: string; index: number } | null): void
  (e: 'update:probe', p: number | null): void
}>()
useKeepFocus()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (size) => emit('chart-resize', size))

// ---- 分配 ----
const dists: ProbabilityDistribution[] = ['normal', 'lognormal', 'weibull']
const localDist = ref<ProbabilityDistribution>(props.distribution)
watch(
  () => props.distribution,
  (d) => (localDist.value = d)
)
const dist = computed(() => localDist.value)
function setDist(d: ProbabilityDistribution): void {
  localDist.value = d
  hover.value = null
  emit('update:distribution', d)
}

// ---- 配適 ----
const seriesList = computed<ProbabilitySeries[]>(() => props.series ?? [{ name: props.title || i18n.value.probability.data, values: props.values }])
const fits = computed(() => {
  return seriesList.value
    .map((s, i) => ({ name: s.name, color: s.color ?? chartPalette.categorical[i] ?? chartPalette.other, fit: fitProbability(s.values, dist.value) }))
    .filter((f): f is { name: string; color: string; fit: ProbabilityFit } => f.fit !== null)
    .map((f) => ({ ...f, keys: many.value ? [] : uniqueKeys(f.fit.points.map((pt) => pt.value)) }))
})
/** 點太多：合成路徑來畫，用座標找指到哪一點 */
const many = computed(() => seriesList.value.reduce((n, s) => n + s.values.length, 0) > MANY_DOTS)
useTouchHover(containerRef, { clear: clearHover, marks: '[data-point]', data: () => many.value && seriesList.value })

// ---- 版面 ----
const M = { top: 26, right: 14, bottom: 40, left: 46 }
const clipId = `pp-clip-${useId()}`
const plotH = computed(() => Math.max(10, effectiveHeight.value - M.top - M.bottom))
const maxN = computed(() => maxOf(fits.value.map((f) => f.fit.n), 3))
const yTickList = computed(() => probabilityTicks(dist.value, maxN.value, plotH.value < 220))
const yDomain = computed(() => {
  const ys = yTickList.value.map((t) => probToY(t, dist.value))
  return extentOf(ys) as [number, number]
})
const y = computed(() => d3.scaleLinear().domain(yDomain.value).range([M.top + plotH.value, M.top]))
/** 有效的規格界限（對數座標下 ≤ 0 的略過） */
const specValues = computed(() => {
  const sl = props.specLimits
  if (!sl) return []
  const out: { key: 'lsl' | 'usl'; value: number }[] = []
  for (const key of ['lsl', 'usl'] as const) {
    const v = sl[key]
    if (typeof v === 'number' && Number.isFinite(v) && (dist.value === 'normal' || v > 0)) out.push({ key, value: v })
  }
  return out
})
const xDomain = computed<[number, number]>(() => {
  const xs = fits.value.flatMap((f) => f.fit.points.map((p) => valueToX(p.value, dist.value)))
  // 配適線在縱軸兩端的位置也要放得下
  for (const f of fits.value) if (f.fit.ad === f.fit.ad) xs.push(fitX(f.fit, yDomain.value[0]), fitX(f.fit, yDomain.value[1]))
  for (const v of specValues.value) xs.push(valueToX(v.value, dist.value))
  const finite = xs.filter(Number.isFinite)
  let [lo, hi] = d3.extent(finite) as [number, number]
  if (lo === hi) {
    lo -= 1
    hi += 1
  }
  const pad = (hi - lo) * 0.04
  return [lo - pad, hi + pad]
})
const x = computed(() => d3.scaleLinear().domain(xDomain.value).range([M.left, effectiveWidth.value - M.right]))
const xTickList = computed(() => {
  const count = Math.max(2, Math.floor((effectiveWidth.value - M.left - M.right) / 70))
  const [a, b] = xDomain.value
  if (dist.value === 'normal') return d3.scaleLinear().domain([a, b]).ticks(count)
  const ticks = d3.scaleLog().domain([xToValue(a, 'lognormal'), xToValue(b, 'lognormal')]).ticks(count)
  // 對數刻度：太多時只留 1、2、5 開頭的
  return ticks.length > count * 1.5 ? ticks.filter((t) => /^[125]/.test(String(t).replace(/^0\.0*/, ''))) : ticks
})

function linePath(fit: ProbabilityFit): string {
  const [y0, y1] = yDomain.value
  return `M${x.value(fitX(fit, y0))},${y.value(y0)}L${x.value(fitX(fit, y1))},${y.value(y1)}`
}
function bandPath(fit: ProbabilityFit): string {
  const [y0, y1] = yDomain.value
  const ys = d3.range(41).map((i) => y0 + ((y1 - y0) * i) / 40)
  const side = (sign: 1 | -1) => ys.map((yy, i) => `${i ? 'L' : 'M'}${x.value(fitX(fit, yy) + sign * bandHalfWidth(fit, yy))},${y.value(yy)}`).join('')
  return side(-1) + side(1)
}
function outside(fit: ProbabilityFit, pt: ProbabilityPoint): boolean {
  if (!props.showBand || fit.ad !== fit.ad) return false
  const yy = probToY(pt.p, dist.value)
  return Math.abs(valueToX(pt.value, dist.value) - fitX(fit, yy)) > bandHalfWidth(fit, yy)
}

// ---- 點很多時 ----
const pointX = (pt: ProbabilityPoint) => x.value(valueToX(pt.value, dist.value))
const pointY = (pt: ProbabilityPoint) => y.value(probToY(pt.p, dist.value))
const dots = computed(() => (many.value ? fits.value.map((f) => ({ px: Float64Array.from(f.fit.points, pointX), py: Float64Array.from(f.fit.points, pointY) })) : []))
/** 每組最多兩條路徑：在信賴帶裡的、落在外面的 */
const layers = computed(() =>
  dots.value.map(({ px, py }, si) => {
    const { fit, color } = fits.value[si]
    return dotLayers(px, py, (k) => ({ color: outside(fit, fit.points[k]) ? chartPalette.critical : color }))
  })
)
/** 滑過、選取的點 */
const marked = computed(() => {
  if (!many.value) return []
  const h = hover.value
  const s = selectedInfo.value
  const at = h && fits.value[h.si].fit.points.find((q) => q.index === h.index)
  const same = s && h?.si === s.si && h.index === s.pt.index
  return [...(at && !same ? [{ key: 'hover', si: h!.si, pt: at, selected: false }] : []), ...(s ? [{ key: 'selected', si: s.si, pt: s.pt, selected: true }] : [])].map((m) => ({
    ...m,
    x: pointX(m.pt),
    y: pointY(m.pt),
    color: outside(fits.value[m.si].fit, m.pt) ? chartPalette.critical : fits.value[m.si].color,
  }))
})
/** 圖上的位置最近的是哪一點 */
function pointNear(at: { x: number; y: number }): { si: number; pt: ProbabilityPoint } | null {
  let best: { si: number; pt: ProbabilityPoint } | null = null
  let reach = 8
  dots.value.forEach(({ px, py }, si) => {
    const k = nearestPointIndex(px, py, at.x, at.y, reach)
    if (k < 0) return
    best = { si, pt: fits.value[si].fit.points[k] }
    reach = Math.hypot(px[k] - at.x, py[k] - at.y)
  })
  return best
}

// ---- 文字 ----
/** 資料的範圍：很窄時（10,000.1～10,000.4）多留幾位小數 */
const valueSpan = computed(() => {
  const [lo, hi] = d3.extent(fits.value.flatMap((f) => f.fit.points.map((p) => p.value)))
  return lo === undefined ? 0 : hi - lo
})
const sig = (v: number) => numberText(v, 4, valueSpan.value)
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : sig(v))
const xTickText = computed(() => ticksFormat(xTickList.value, props.valueFormat))
const num = (v: number) => (Number.isFinite(v) ? d3.format('.3f')(v) : '—')
const pct = (p: number) => `${Number((p * 100).toPrecision(3))}%`
const pctTick = (p: number) => String(Number((p * 100).toPrecision(3)))
const verdictOk = (fit: ProbabilityFit) => fit.ad !== fit.ad || fit.pValue >= props.alpha
function pText(fit: ProbabilityFit): string {
  if (fit.ad !== fit.ad) return '—'
  const v = d3.format('.3f')(fit.pValue)
  return fit.pBound === 'gt' ? `> ${v}` : fit.pBound === 'lt' ? `< ${v}` : v
}

// ---- 提示 ----
/** 滑過（或鍵盤停著）的點：哪一組的第幾個量測值 */
const hoverAt = ref<PointRef | null>(null)
const hover = computed({
  get: () => {
    const at = hoverAt.value
    const si = at ? fits.value.findIndex((f) => f.name === at.series) : -1
    return at && si >= 0 ? { si, index: at.index } : null
  },
  set: (h) => {
    const was = hover.value
    if (h?.si === was?.si && h?.index === was?.index) return
    hoverAt.value = h && { series: fits.value[h.si].name, index: h.index }
    const pt = h && fits.value[h.si].fit.points.find((q) => q.index === h.index)
    emit('point-hover', pt ? detailOf(h.si, pt) : null)
    if (pt) liveText.value = pointText(h.si, pt)
  },
})
/** 所有組的量測值接在一起：資料定時更新後，滑過與選取的點跟著同一個量測值 */
const sameValue = {
  items: () => seriesList.value.flatMap((s) => s.values.map((value, index) => ({ series: s.name, index, value }))),
  id: () => null,
  mark: (m: PointRef & { value: unknown }) => `${m.series}\t${m.value}`,
}
type Measured = ReturnType<typeof sameValue.items>
/** 資料更新後那個量測值在哪裡；不在了是 null */
function nowAt(at: PointRef, move: ItemMover, before: Readonly<Measured>, after: Readonly<Measured>): PointRef | null {
  const i = before.findIndex((m) => m.series === at.series && m.index === at.index)
  // 本來就沒有這一點（資料還沒到）：先留著
  if (i < 0) return at
  const j = move([i])[0]
  return j === null ? null : { series: after[j].series, index: after[j].index }
}
useItemMoves({
  ...sameValue,
  current: () => (hoverAt.value ? [hoverAt.value.series, hoverAt.value.index] : []),
  moved: (move, before, after) => {
    if (!hoverAt.value) return
    hoverAt.value = nowAt(hoverAt.value, move, before, after)
    if (!hoverAt.value) emit('point-hover', null)
  },
})
const vTip = useTooltipFit()
const tip = computed(() => {
  const h = hover.value
  if (!h) return null
  const f = fits.value[h.si]
  const pt = f?.fit.points.find((p) => p.index === h.index)
  if (!pt) return null
  const lines = [props.unit ? `${fmt(pt.value)} ${props.unit}` : fmt(pt.value), i18n.value.probability.rank(pt.rank, f.fit.n, pct(pt.p))]
  if (fits.value.length > 1) lines.unshift(f.name)
  if (outside(f.fit, pt)) lines.push(i18n.value.probability.outside)
  return { lines, style: tooltipPlacement(x.value(valueToX(pt.value, dist.value)), y.value(probToY(pt.p, dist.value)), effectiveWidth.value, effectiveHeight.value) }
})

// ---- 選取、百分位線、規格 ----
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
const liveText = ref('')
const multi = computed(() => fits.value.length > 1)
const detailOf = (si: number, pt: ProbabilityPoint) => ({ series: fits.value[si].name, value: pt.value, index: pt.index, rank: pt.rank, p: pt.p })
/** 每組依大小排好的點（鍵盤逐點用） */
const sortedPoints = computed(() => fits.value.map((f) => [...f.fit.points].sort((a, b) => a.rank - b.rank)))
function pointText(si: number, pt: ProbabilityPoint): string {
  const f = fits.value[si]
  return `${multi.value ? `${f.name} ` : ''}${withUnit(fmt(pt.value))}${i18n.value.probability.listSeparator}${i18n.value.probability.rank(pt.rank, f.fit.n, pct(pt.p))}`
}
function clearHover(): void {
  hover.value = null
}

const selState = ref(props.selected)
watch(
  () => props.selected,
  (v) => {
    selState.value = v
  }
)
useItemMoves({
  ...sameValue,
  current: () => (selState.value ? [selState.value.series, selState.value.index] : []),
  model: { name: 'selected', given: () => (props.selected ? [props.selected.series, props.selected.index] : null) },
  moved: (move, before, after) => {
    const was = selState.value
    if (!was) return
    const next = nowAt(was, move, before, after)
    if (next?.series === was.series && next.index === was.index) return
    selState.value = next
    emit('update:selected', next)
  },
})
const selectedInfo = computed(() => {
  const s = selState.value
  if (!s) return null
  const si = fits.value.findIndex((f) => f.name === s.series)
  const pt = si < 0 ? undefined : fits.value[si].fit.points.find((q) => q.index === s.index)
  if (!pt) return null
  const f = fits.value[si]
  return { si, pt, text: i18n.value.probability.selected(multi.value ? f.name : '', withUnit(fmt(pt.value)), i18n.value.probability.rank(pt.rank, f.fit.n, pct(pt.p))) }
})
const isSelected = (si: number, index: number) => selectedInfo.value?.si === si && selectedInfo.value.pt.index === index
function setSelected(v: { series: string; index: number } | null): void {
  selState.value = v
  emit('update:selected', v)
  liveText.value = v === null ? i18n.value.probability.cleared : (selectedInfo.value?.text ?? '')
}
function activate(si: number, pt: ProbabilityPoint): void {
  emit('point-click', detailOf(si, pt))
  setSelected(isSelected(si, pt.index) ? null : { series: fits.value[si].name, index: pt.index })
}

const probeState = ref(props.probe)
watch(
  () => props.probe,
  (v) => {
    probeState.value = v
  }
)
const probeP = computed(() => {
  const p = probeState.value
  return typeof p === 'number' && p > 0 && p < 1 ? p : null
})
const fitted = computed(() => fits.value.filter((f) => f.fit.ad === f.fit.ad))
const probeView = computed(() => {
  const p = probeP.value
  if (p === null) return null
  const yy = probToY(p, dist.value)
  const [d0, d1] = yDomain.value
  if (yy < d0 || yy > d1) return null
  const [x0, x1] = x.value.range()
  const dots = fitted.value
    .map((f) => ({ name: f.name, color: f.color, x: x.value(fitX(f.fit, yy)) }))
    .filter((d) => d.x >= x0 && d.x <= x1)
  return { p, y: y.value(yy), dots }
})
const probeText = computed(() => {
  const p = probeP.value
  if (p === null || !fitted.value.length) return ''
  const values = fitted.value.map((f) => `${multi.value ? `${f.name} ` : ''}${withUnit(fmt(fitQuantile(f.fit, p)))}`)
  return i18n.value.probability.probe(pct(p), values.join(i18n.value.probability.listSeparator))
})
function setProbe(p: number | null): void {
  probeState.value = p
  emit('update:probe', p)
  liveText.value = p === null ? i18n.value.probability.cleared : probeText.value
}
function localPoint(event: MouseEvent): { x: number; y: number } {
  const rect = (event.currentTarget as SVGElement | null)?.ownerSVGElement?.getBoundingClientRect()
  return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) }
}
/** 點很多時沒有各自的元素：游標附近的那一點 */
function onPlotMove(event: MouseEvent): void {
  if (!many.value) return
  const near = pointNear(localPoint(event))
  hover.value = near && { si: near.si, index: near.pt.index }
}
function onPlotClick(event: MouseEvent): void {
  const at = localPoint(event)
  const near = many.value ? pointNear(at) : null
  if (near) {
    activate(near.si, near.pt)
    return
  }
  const p = yToProb(y.value.invert(at.y), dist.value)
  setProbe(Math.min(0.999, Math.max(0.001, Math.round(p * 1000) / 1000)))
}

const specLines = computed(() => {
  const [x0, x1] = x.value.range()
  return specValues.value
    .map((v) => ({ key: v.key, x: x.value(valueToX(v.value, dist.value)), label: `${v.key.toUpperCase()} ${fmt(v.value)}` }))
    .filter((l) => l.x >= x0 - 0.5 && l.x <= x1 + 0.5)
})
/** 超出比例：小於 0.01% 時寫成 < 0.01% */
const sharePct = (v: number) => (v < 0.0001 ? '< 0.01%' : `${Number((v * 100).toPrecision(2))}%`)
const specTexts = computed(() => {
  if (!specValues.value.length) return []
  return fitted.value.map((f) => {
    const parts = specValues.value.map((sv) =>
      i18n.value.probability.beyondPart(sv.key.toUpperCase(), sharePct(sv.key === 'lsl' ? fitCdf(f.fit, sv.value) : 1 - fitCdf(f.fit, sv.value)), sv.key === 'lsl')
    )
    return i18n.value.probability.beyond(multi.value ? f.name : '', parts.join(i18n.value.probability.listSeparator))
  })
})

/** 鍵盤：← → 逐點、↑ ↓ 換組、Shift + ↑ ↓ 移動百分位線、Enter 選取、Esc 依序關提示、清選取、清百分位線 */
const PROBE_LADDER = [0.01, 0.05, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.99]
function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  if (!fits.value.length) return
  const k = event.key
  if (event.shiftKey && (k === 'ArrowUp' || k === 'ArrowDown')) {
    event.preventDefault()
    const cur = probeP.value
    const next =
      cur === null
        ? 0.5
        : k === 'ArrowUp'
          ? (PROBE_LADDER.find((v) => v > cur + 1e-9) ?? PROBE_LADDER[PROBE_LADDER.length - 1])
          : ([...PROBE_LADDER].reverse().find((v) => v < cur - 1e-9) ?? PROBE_LADDER[0])
    setProbe(next)
    return
  }
  const h = hover.value
  const si = h ? h.si : (selectedInfo.value?.si ?? 0)
  const list = sortedPoints.value[si] ?? []
  const pos = h ? list.findIndex((q) => q.index === h.index) : selectedInfo.value ? list.findIndex((q) => q.index === selectedInfo.value!.pt.index) : -1
  if (k === 'ArrowRight' || k === 'ArrowLeft' || k === 'Home' || k === 'End') {
    event.preventDefault()
    if (!list.length) return
    let i: number
    if (k === 'Home') i = 0
    else if (k === 'End') i = list.length - 1
    else if (pos < 0) i = k === 'ArrowRight' ? 0 : list.length - 1
    else i = Math.max(0, Math.min(list.length - 1, pos + (k === 'ArrowRight' ? 1 : -1)))
    hover.value = { si, index: list[i].index }
    return
  }
  if (k === 'ArrowUp' || k === 'ArrowDown') {
    event.preventDefault()
    const n = fits.value.length
    if (n < 2) return
    const ni = (si + (k === 'ArrowDown' ? 1 : -1) + n) % n
    const other = sortedPoints.value[ni]
    if (!other.length) return
    // 換組時停在相同的累積位置
    const ratio = pos < 0 || list.length < 2 ? 0 : pos / (list.length - 1)
    hover.value = { si: ni, index: other[Math.round(ratio * (other.length - 1))].index }
    return
  }
  if ((k === 'Enter' || k === ' ') && h) {
    const pt = fits.value[h.si]?.fit.points.find((q) => q.index === h.index)
    if (!pt) return
    event.preventDefault()
    activate(h.si, pt)
    return
  }
  if (k === 'Escape') {
    if (hover.value) clearHover()
    else if (selectedInfo.value) setSelected(null)
    else if (probeP.value !== null) setProbe(null)
    else return
    event.preventDefault()
  }
}

const ariaLabel = computed(() => {
  const d = i18n.value.probability.dists[dist.value]
  const parts = fits.value.map((f) => i18n.value.probability.seriesLabel(f.name, f.fit.n, pText(f.fit), verdictOk(f.fit) ? i18n.value.probability.fits : i18n.value.probability.notFits))
  return i18n.value.probability.ariaLabel(props.title || i18n.value.probability.title, d, parts) + i18n.value.probability.keyHint
})

defineExpose({
  /** 各組的配適結果 */
  fits: computed(() => fits.value.map((f) => ({ name: f.name, ...f.fit }))),
  /** 各組配適分配在累積機率 p 的值（例如 p = 0.1 為 B10 壽命） */
  quantile: (p: number) => fitted.value.map((f) => ({ name: f.name, value: fitQuantile(f.fit, p) })),
  /** 各組依配適分配估計低於 LSL、高於 USL 的比例 */
  beyond: () =>
    fitted.value.map((f) => {
      const sl = props.specLimits
      const lsl = typeof sl?.lsl === 'number' ? fitCdf(f.fit, sl.lsl) : null
      const usl = typeof sl?.usl === 'number' ? 1 - fitCdf(f.fit, sl.usl) : null
      return { name: f.name, belowLsl: lsl, aboveUsl: usl }
    }),
})
</script>

<style scoped>
.pp-svg {
  outline: none;
}

.pp-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

.pp-link {
  border-radius: 4px;
  padding: 0 4px;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .pp-link:hover {
    text-decoration: underline;
  }
}

.pp-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
}
</style>
