<template>
  <div class="bland-altman-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%', height: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-content-secondary">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <template v-if="stats">
        <span :style="{ color: stats.biased ? chartTheme.danger : undefined }" data-bias-text>{{ biasText }}</span>
        <span data-loa-text>{{ t.loaText(signed(stats.lower), signed(stats.upper)) }}</span>
        <span v-if="outsideCount" :style="{ color: chartTheme.danger }" data-outside-count>{{ t.outside(outsideCount) }}</span>
        <span v-if="withinText" data-within>{{ withinText }}</span>
        <span v-if="stats.proportional" :style="{ color: chartTheme.warning }" data-proportional>{{ t.proportional }}</span>
      </template>
      <span v-else-if="points.length" class="text-content-tertiary">{{ t.needTwo }}</span>
      <span v-if="props.modeSwitchable" class="ml-auto inline-flex overflow-hidden rounded-md border border-stroke-light" role="group" :aria-label="t.mode" data-mode-switch>
        <button
          v-for="m in modeOptions"
          :key="m.value"
          type="button"
          class="border-l border-stroke-light px-2 py-0.5 text-content-secondary first:border-l-0 hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle pointer-coarse:py-1.5"
          :aria-pressed="modeLocal === m.value"
          :data-mode="m.value"
          @click="setMode(m.value)"
        >{{ m.label }}</button>
      </span>
    </div>
    <!-- 各組分開計算：整體偏差可能只來自其中一組 -->
    <ul v-if="groupStats.length" class="flex flex-wrap gap-1.5 text-xs" data-group-stats>
      <li v-for="g in groupStats" :key="g.key" class="inline-flex items-center gap-1.5 rounded-xl border border-stroke-light px-2 py-0.5 tabular-nums text-content-secondary" :data-group-stat="g.key">
        <span class="inline-block h-2 w-2 shrink-0 rounded-full" :style="{ background: g.color }" aria-hidden="true" />
        <span>{{ g.text }}<span v-if="g.biased" :style="{ color: chartTheme.danger }">{{ t.separator }}{{ t.groupBiased }}</span></span>
      </li>
    </ul>
    <div v-if="groups.length > 1" class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2">
      <!-- 分組圖例：點一下強調該組 -->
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
        <span class="inline-block h-2.5 w-2.5 rounded-full" :style="{ background: g.color }" />{{ g.key }}
      </button>
    </div>

    <div ref="containerRef" class="relative min-h-0 flex-1" :style="props.autoResize ? undefined : { height: `${props.height}px` }">
      <p v-if="!points.length" class="flex h-full items-center justify-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <svg
        v-else
        :width="svgWidth"
        :height="svgHeight"
        class="ba-svg block touch-pan-y touch-pinch-zoom"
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
          <text :x="M.l + plotW" :y="M.t + plotH + 30" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ xAxisText }}</text>
          <text :x="M.l + 4" :y="M.t + 10" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ yAxisText }}</text>
          <line :x1="M.l" :x2="M.l + plotW" :y1="yOf(0)" :y2="yOf(0)" :style="{ stroke: chartTheme.axis }" shape-rendering="crispEdges" data-zero />
        </g>

        <!-- 可接受誤差帶 -->
        <rect
          v-if="acceptY"
          :x="M.l"
          :width="plotW"
          :y="acceptY[0]"
          :height="Math.max(0, acceptY[1] - acceptY[0])"
          :style="{ fill: chartPalette.good }"
          fill-opacity="0.08"
          pointer-events="none"
          data-accept
        />

        <template v-if="stats">
          <!-- 信賴區間帶 -->
          <g v-if="props.showConfidence" pointer-events="none" aria-hidden="true">
            <rect
              v-for="c in ciRects"
              :key="c.key"
              :x="M.l"
              :width="plotW"
              :y="c.y"
              :height="c.h"
              :style="{ fill: c.key === 'bias' ? chartTheme.text : chartPalette.critical }"
              fill-opacity="0.07"
              :data-ci="c.key"
            />
          </g>
          <!-- 偏差與一致性界限 -->
          <g pointer-events="none">
            <line :x1="M.l" :x2="M.l + plotW" :y1="yOf(stats.bias)" :y2="yOf(stats.bias)" :style="{ stroke: chartTheme.text }" stroke-width="1.5" data-bias-line />
            <line :x1="M.l" :x2="M.l + plotW" :y1="yOf(stats.upper)" :y2="yOf(stats.upper)" :style="{ stroke: chartPalette.critical }" stroke-width="1.25" stroke-dasharray="5 3" data-loa="upper" />
            <line :x1="M.l" :x2="M.l + plotW" :y1="yOf(stats.lower)" :y2="yOf(stats.lower)" :style="{ stroke: chartPalette.critical }" stroke-width="1.25" stroke-dasharray="5 3" data-loa="lower" />
            <line v-if="regLine" :x1="regLine.x1" :x2="regLine.x2" :y1="regLine.y1" :y2="regLine.y2" :style="{ stroke: chartTheme.warning }" stroke-width="1.25" stroke-dasharray="2 2" data-regression />
          </g>
          <g font-size="10" class="tabular-nums" aria-hidden="true">
            <text v-for="lb in lineLabels" :key="lb.key" :x="M.l + plotW + 6" :y="lb.y" dy="0.35em" :style="{ fill: lb.color }" :data-line-label="lb.key">{{ lb.text }}</text>
          </g>
        </template>

        <rect :x="M.l" :y="M.t" :width="plotW" :height="plotH" fill="transparent" class="cursor-crosshair" data-hit @mousemove="onMove" @pointermove="onTouchMove" @click="onClick" />

        <!-- 點：很多時合成路徑、自己一層（滑過時不用重畫），滑過、選取、排除的另外畫 -->
        <g pointer-events="none">
          <g v-if="many" class="will-change-transform">
            <path v-for="l in layers" :key="l.key" :d="l.d" fill="none" :stroke-width="dotR * 2" stroke-linecap="round" :style="{ stroke: l.color }" :stroke-opacity="l.dim ? 0.2 : 0.85" data-dots />
          </g>
          <circle
            v-for="pv in pointViews"
            :key="pv.p.index"
            :cx="pv.x"
            :cy="pv.y"
            :r="pv.selected ? 6 : pv.hover ? 5.5 : 4"
            :style="{ fill: pv.excluded ? chartTheme.surface : pv.color, stroke: pv.selected ? chartTheme.text : pv.excluded ? pv.color : chartTheme.surface }"
            :stroke-width="pv.selected ? 2 : 1"
            :stroke-dasharray="pv.excluded ? '2 2' : undefined"
            :data-excluded="pv.excluded ? '' : undefined"
            :fill-opacity="pv.dim ? 0.2 : 0.85"
            :data-point="pv.p.index"
            :data-status="pv.status"
          />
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
          <div class="font-semibold text-content-primary">{{ tooltipData.point.label }}<span v-if="tooltipData.group" class="ml-1 font-normal text-content-tertiary">{{ tooltipData.group }}</span></div>
          <div class="tabular-nums text-content-secondary">{{ aName }} {{ withUnit(fmt(tooltipData.point.a)) }}{{ t.separator }}{{ bName }} {{ withUnit(fmt(tooltipData.point.b)) }}</div>
          <div class="tabular-nums text-content-secondary">{{ t.mean }} {{ withUnit(fmt(tooltipData.point.mean)) }}</div>
          <div class="tabular-nums font-medium" :style="{ color: tooltipData.status === 'inside' ? chartTheme.text : chartTheme.danger }">
            {{ t.diff }} {{ diffText(tooltipData.point.diff) }}{{ t.separator }}{{ statusLabel(tooltipData.point) }}
          </div>
        </div>
      </slot>
    </div>

    <!-- 選到的點、排除的點：寫在下面，點了之後圖不會往下跳 -->
    <p v-if="selectedPoint" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-selected-text>
      {{ selectedText }}
      <button
        type="button"
        class="whitespace-nowrap rounded px-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        data-export-ignore data-clear-selection
        @click="setSelected(null)"
      >{{ t.clear }}</button>
      <button v-if="props.excludable" type="button" class="ba-link touch-target" data-export-ignore data-toggle-exclude @click="toggleExcluded(selectedPoint)">
        {{ excludedSet.has(selectedPoint.index) ? t.include : t.exclude }}
      </button>
    </p>
    <p v-if="excludedCount" class="text-xs tabular-nums text-content-primary" data-excluded-text>
      {{ excludedText }}
      <button v-if="props.excludable" type="button" class="ba-link touch-target" data-export-ignore data-include-all @click="setExcluded([])">{{ t.includeAll }}</button>
    </p>

    <ChartHiddenTable>
      <table>
        <caption>{{ t.tableCaption(props.title || t.title) }}{{ tableNote }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.sampleHeader }}</th>
            <th scope="col">{{ aName }}</th>
            <th scope="col">{{ bName }}</th>
            <th scope="col">{{ t.diff }}</th>
            <th scope="col">{{ t.statusHeader }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in tableRows" :key="p.index">
            <th scope="row">{{ p.label }}</th>
            <td>{{ fmt(p.a) }}</td>
            <td>{{ fmt(p.b) }}</td>
            <td>{{ diffText(p.diff) }}</td>
            <td>{{ statusLabel(p) }}</td>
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
import { useFollowItem, useItemMoves } from './composables/useFollowItem'
import { useKeepFocus } from './composables/useKeepFocus'
import { usePresent } from './composables/usePresent'
import { useTableRows } from './composables/useTableRows'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { estimateTextWidth } from './utils/chartText'
import {
  blandAltmanPoints,
  blandAltmanStats,
  blandAltmanStatus,
  withinLimit,
  type BlandAltmanMode,
  type BlandAltmanPoint,
  type BlandAltmanStatus,
} from './utils/blandAltman'
import { nearestPointIndex } from './utils/largeData'
import { numberText, ticksFormat } from './utils/numberText'
import { MANY_DOTS, dotLayers, dotRadius } from './utils/thin'
import { rowMark } from './utils/trackItems'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { maxOf, minOf } from './utils/extent'

/**
 * BlandAltmanChart —— Bland–Altman 一致性分析圖
 *
 * 比較兩種量測方法（新舊量具、兩台設備、兩位檢驗員）量同一批樣品的結果是否可互換：
 * 橫軸是兩者平均、縱軸是差值（A − B）。
 *
 * - 實線是偏差（差值平均），紅色虛線是一致性界限（偏差 ± 1.96 SD）；淺色帶是各自的信賴區間
 * - 偏差的信賴區間不含 0 時標示系統性偏差；差值隨量測大小變化時標示比例偏差（可畫出迴歸線）
 * - acceptableLimit：工程上可接受的誤差（±），畫成綠色帶並算出落在裡面的比例
 * - mode="percent" 以平均的百分比表示差值（誤差隨大小放大時用）
 * - mode-switchable：標題列切換差值與百分比（v-model:mode）
 * - excludable：排除選取的樣品（v-model:excluded）重新計算，並與排除前對照；show-group-stats：各組分開列出偏差與界限
 * - 滑過看單一樣品，點一下選取（v-model:selected）；groupField 依分組上色，點圖例強調一組
 * - 鍵盤：Tab 進入後 ← → 依平均逐點、n / p 跳到界限外的點、Enter 選取、Esc 依序關提示、清選取
 */

export interface BlandAltmanTooltip {
  point: BlandAltmanPoint
  status: BlandAltmanStatus
  group: string
}

export interface BlandAltmanChartProps {
  /** 每列一個樣品，例如 { part: 'S01', gaugeA: 10.12, gaugeB: 10.05 } */
  data: Record<string, unknown>[]
  aField?: string
  bField?: string
  /** 樣品名稱欄位；沒有時用序號 */
  labelField?: string
  /** 分組上色（例如檢驗員、班別） */
  groupField?: string
  /** A、B 的名稱（軸標題與提示） */
  aLabel?: string
  bLabel?: string
  /** 差值表示方式（v-model:mode） */
  mode?: BlandAltmanMode
  /** 標題列顯示差值／百分比切換 */
  modeSwitchable?: boolean
  /** 不列入計算的樣品（資料列索引，v-model:excluded） */
  excluded?: number[]
  /** 可排除選取的樣品 */
  excludable?: boolean
  /** 列出各組自己的偏差與界限（需要 groupField） */
  showGroupStats?: boolean
  /** 信賴水準（一致性界限的倍數與信賴區間） */
  confidence?: number
  showConfidence?: boolean
  /** 畫出差值對平均的迴歸線（看比例偏差） */
  showRegression?: boolean
  /** 可接受誤差（±，與差值同單位）；null 不畫 */
  acceptableLimit?: number | null
  /** 選取的樣品（資料列索引，v-model:selected） */
  selected?: number | null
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

const i18n = useLocale()
const t = computed(() => i18n.value.blandAltman)

const props = withDefaults(defineProps<BlandAltmanChartProps>(), {
  aField: 'a',
  bField: 'b',
  labelField: '',
  groupField: '',
  aLabel: '',
  bLabel: '',
  mode: 'absolute',
  modeSwitchable: false,
  excluded: () => [],
  excludable: false,
  showGroupStats: false,
  confidence: 0.95,
  showConfidence: true,
  showRegression: false,
  acceptableLimit: null,
  selected: null,
  colors: null,
  width: 640,
  height: 360,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  unit: '',
  valueFormat: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'point-hover', point: BlandAltmanPoint | null): void
  (e: 'point-click', point: BlandAltmanPoint): void
  (e: 'group-click', group: string): void
  (e: 'update:selected', index: number | null): void
  (e: 'update:mode', mode: BlandAltmanMode): void
  (e: 'update:excluded', indexes: number[]): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
const { onPointermove: onTouchMove } = useTouchHover(containerRef, { clear: clearHover, follow: onMove, marks: '[data-hit]', data: () => props.data })

// === 差值表示方式 ===
const modeLocal = ref<BlandAltmanMode>(props.mode)
watch(
  () => props.mode,
  (v) => {
    modeLocal.value = v
  }
)
const modeOptions = computed<{ value: BlandAltmanMode; label: string }[]>(() => [
  { value: 'absolute', label: t.value.modeAbsolute },
  { value: 'percent', label: t.value.modePercent },
])
function setMode(m: BlandAltmanMode): void {
  if (m === modeLocal.value) return
  modeLocal.value = m
  emit('update:mode', m)
}

// === 資料 ===
const points = computed(() => blandAltmanPoints(props.data, { aField: props.aField, bField: props.bField, labelField: props.labelField, mode: modeLocal.value }))
const excludedSet = ref(new Set(props.excluded))
// 🔧 比較內容：寫在 template 裡的陣列每次重繪都是新的，不能把使用者排除的蓋掉
watch(
  () => props.excluded.join(','),
  () => {
    excludedSet.value = new Set(props.excluded)
  }
)
/** 認得出同一個樣品的東西 */
const sameSample = { items: () => props.data, id: (d: Record<string, unknown>) => (props.labelField ? d?.[props.labelField] : null), mark: rowMark }
// 🔧 記的是第幾筆：資料更新後順序或筆數變了，會變成排除別的樣品，算出來的偏差就不對
useItemMoves({
  ...sameSample,
  current: () => [...excludedSet.value],
  model: { name: 'excluded', given: () => props.excluded },
  moved: (move) => {
    const was = [...excludedSet.value]
    const now = move(was).filter((i) => i !== null).sort((a, b) => a - b)
    if (now.join() !== was.sort((a, b) => a - b).join()) setExcluded(now)
  },
})
/** 列入計算的點 */
const included = computed(() => points.value.filter((p) => !excludedSet.value.has(p.index)))
const excludedCount = computed(() => points.value.length - included.value.length)
const stats = computed(() => blandAltmanStats(included.value, props.confidence))
const statusOf = (p: BlandAltmanPoint) => blandAltmanStatus(p, stats.value)
const outsideCount = computed(() => included.value.filter((p) => statusOf(p) !== 'inside').length)
/** 依平均排序（鍵盤逐點用） */
const order = computed(() => [...points.value].sort((a, b) => a.mean - b.mean || a.index - b.index))

const groupOf = (p: BlandAltmanPoint) => (props.groupField && p.datum[props.groupField] != null ? String(p.datum[props.groupField]) : '')
const groups = computed(() => {
  const list: string[] = []
  for (const p of points.value) {
    const g = groupOf(p)
    if (g && !list.includes(g)) list.push(g)
  }
  return list
})
const palette = computed(() => (props.colors?.length ? props.colors : chartPalette.categorical))
const colorOf = (g: string) => (g ? (palette.value[groups.value.indexOf(g)] ?? chartPalette.other) : palette.value[0])
const activeGroup = usePresent(ref<string | null>(null), () => groups.value)
const groupViews = computed(() =>
  groups.value.length > 1
    ? groups.value.map((key) => ({ key, color: colorOf(key), active: activeGroup.value === key, dim: activeGroup.value !== null && activeGroup.value !== key }))
    : []
)

// === 文字 ===
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 4, xDomain.value[1] - xDomain.value[0]))
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
const pctSuffix = computed(() => (modeLocal.value === 'percent' ? '%' : ''))
/** 帶正負號（Unicode 減號） */
function signed(v: number): string {
  const s = modeLocal.value === 'percent' ? numberText(Math.abs(v), 3) : fmt(Math.abs(v))
  const sign = v > 0 ? '+' : v < 0 ? '−' : ''
  return `${sign}${s.replace(/^-/, '')}${pctSuffix.value}`
}
const diffText = (v: number) => (modeLocal.value === 'percent' ? signed(v) : withUnit(signed(v)))
const aName = computed(() => props.aLabel || 'A')
const bName = computed(() => props.bLabel || 'B')
const statusText = (s: BlandAltmanStatus) => (s === 'above' ? t.value.statusAbove : s === 'below' ? t.value.statusBelow : t.value.statusInside)
const biasText = computed(() => {
  const s = stats.value
  if (!s) return ''
  return t.value.biasText(signed(s.bias), signed(s.biasCI[0]), signed(s.biasCI[1]), s.biased)
})
const statusLabel = (p: BlandAltmanPoint) => (excludedSet.value.has(p.index) ? t.value.statusExcluded : statusText(statusOf(p)))
/** 沒有正負號的寬度 */
const widthText = (v: number) => (modeLocal.value === 'percent' ? signed(v).replace('+', '') : withUnit(fmt(v)))
const excludedText = computed(() => {
  const before = blandAltmanStats(points.value, props.confidence)
  const s = stats.value
  if (!before || !s) return t.value.excludedOnly(excludedCount.value)
  return t.value.excludedText(excludedCount.value, signed(before.bias), signed(s.bias), widthText(before.upper - before.lower), widthText(s.upper - s.lower))
})
const groupStats = computed(() => {
  if (!props.showGroupStats || groups.value.length < 2) return []
  return groups.value.flatMap((key) => {
    const s = blandAltmanStats(
      included.value.filter((p) => groupOf(p) === key),
      props.confidence
    )
    return s ? [{ key, color: colorOf(key), biased: s.biased, text: t.value.groupStat(key, s.n, signed(s.bias), signed(s.lower), signed(s.upper)) }] : []
  })
})
function setExcluded(list: number[]): void {
  excludedSet.value = new Set(list)
  emit('update:excluded', [...list])
  liveText.value = excludedCount.value ? excludedText.value : t.value.includeAll
}
function toggleExcluded(p: BlandAltmanPoint): void {
  const had = excludedSet.value.has(p.index)
  setExcluded(had ? [...excludedSet.value].filter((i) => i !== p.index) : [...excludedSet.value, p.index].sort((a, b) => a - b))
  liveText.value = `${t.value.excludedLive(p.label, !had)}${excludedCount.value ? `${t.value.separator}${excludedText.value}` : ''}`
}
const withinText = computed(() => {
  const lim = props.acceptableLimit
  if (lim === null || !(lim >= 0)) return ''
  const share = withinLimit(included.value, lim)
  if (share === null) return ''
  const limText = modeLocal.value === 'percent' ? `${numberText(lim)}%` : withUnit(fmt(lim))
  return t.value.within(limText, `${Math.round(share * 100)}%`)
})
const xAxisText = computed(() => t.value.meanAxis(aName.value, bName.value))
const yAxisText = computed(() => t.value.diffAxis(aName.value, bName.value, modeLocal.value === 'percent'))

// === 版面 ===
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
const svgHeight = computed(() => Math.max(180, effectiveHeight.value))
const yDomain = computed<[number, number]>(() => {
  const vs = points.value.map((p) => p.diff)
  vs.push(0)
  const s = stats.value
  if (s) {
    vs.push(s.lower, s.upper)
    if (props.showConfidence) vs.push(s.lowerCI[0], s.upperCI[1])
  }
  if (props.acceptableLimit !== null && props.acceptableLimit >= 0) vs.push(-props.acceptableLimit, props.acceptableLimit)
  let lo = minOf(vs)
  let hi = maxOf(vs)
  if (lo === hi) {
    lo -= 1
    hi += 1
  }
  const pad = (hi - lo) * 0.08
  return [lo - pad, hi + pad]
})
const yScale = computed(() => d3.scaleLinear().domain(yDomain.value).nice())
const yTickValues = computed(() => yScale.value.ticks(6))
// 🔧 自訂 valueFormat（例如 toFixed）會輸出 ASCII 連字號，刻度統一成 Unicode 減號
const tickText = computed(() => ticksFormat(yTickValues.value, modeLocal.value === 'percent' ? null : props.valueFormat))
const tickLabel = (v: number) => (modeLocal.value === 'percent' ? `${tickText.value(v)}%` : tickText.value(v).replace(/^-/, '−'))
const lineLabelTexts = computed(() => {
  const s = stats.value
  if (!s) return []
  return [
    { key: 'upper', text: `${t.value.upper} ${signed(s.upper)}` },
    { key: 'bias', text: `${t.value.bias} ${signed(s.bias)}` },
    { key: 'lower', text: `${t.value.lower} ${signed(s.lower)}` },
  ]
})
const M = computed(() => {
  const yw = d3.max(yTickValues.value, (v) => estimateTextWidth(tickLabel(v), 10)) ?? 20
  const rw = d3.max(lineLabelTexts.value, (l) => estimateTextWidth(l.text, 10)) ?? 0
  return { l: Math.ceil(yw) + 12, r: rw ? Math.ceil(rw) + 12 : 12, t: 18, b: 36 }
})
const plotW = computed(() => Math.max(10, svgWidth.value - M.value.l - M.value.r))
const plotH = computed(() => Math.max(10, svgHeight.value - M.value.t - M.value.b))
const ys = computed(() => yScale.value.copy().range([M.value.t + plotH.value, M.value.t]))
const yOf = (v: number) => ys.value(v)
const yTicks = computed(() => yTickValues.value.map((v) => ({ v, y: Math.round(yOf(v)) + 0.5, label: tickLabel(v) })))
const xDomain = computed<[number, number]>(() => {
  const ms = points.value.map((p) => p.mean)
  let lo = minOf(ms)
  let hi = maxOf(ms)
  if (!Number.isFinite(lo)) return [0, 1]
  if (lo === hi) {
    lo -= Math.abs(lo) * 0.1 || 1
    hi += Math.abs(hi) * 0.1 || 1
  }
  const pad = (hi - lo) * 0.05
  return [lo - pad, hi + pad]
})
const xs = computed(() => d3.scaleLinear().domain(xDomain.value).range([M.value.l, M.value.l + plotW.value]))
const xTicks = computed(() => {
  const n = Math.max(2, Math.min(8, Math.floor(plotW.value / 80)))
  const ticks = xs.value.ticks(n)
  const text = ticksFormat(ticks, props.valueFormat)
  return ticks.map((v) => ({ v, x: xs.value(v), label: text(v) }))
})

const acceptY = computed<[number, number] | null>(() => {
  const lim = props.acceptableLimit
  if (lim === null || !(lim >= 0)) return null
  return [yOf(lim), yOf(-lim)]
})
const ciRects = computed(() => {
  const s = stats.value
  if (!s) return []
  const r = (key: string, [lo, hi]: [number, number]) => ({ key, y: yOf(hi), h: Math.max(0, yOf(lo) - yOf(hi)) })
  return [r('upper', s.upperCI), r('bias', s.biasCI), r('lower', s.lowerCI)]
})
const regLine = computed(() => {
  const s = stats.value
  if (!s || !props.showRegression) return null
  const [x0, x1] = xDomain.value
  return { x1: xs.value(x0), x2: xs.value(x1), y1: yOf(s.intercept + s.slope * x0), y2: yOf(s.intercept + s.slope * x1) }
})
/** 右側標籤：太近時往外推開 */
const lineLabels = computed(() => {
  const s = stats.value
  if (!s) return []
  const ysRaw = [yOf(s.upper), yOf(s.bias), yOf(s.lower)]
  const gap = 12
  if (ysRaw[1] - ysRaw[0] < gap) ysRaw[0] = ysRaw[1] - gap
  if (ysRaw[2] - ysRaw[1] < gap) ysRaw[2] = ysRaw[1] + gap
  return lineLabelTexts.value.map((l, i) => ({ ...l, y: ysRaw[i], color: l.key === 'bias' ? chartTheme.text : chartPalette.critical }))
})

// === 互動狀態 ===
const hoverIndex = ref<number | null>(null)
const liveText = ref('')
const selState = ref<number | null>(props.selected)
watch(
  () => props.selected,
  (v) => {
    selState.value = v
  }
)
// 滑過與選取的點也一樣：跟著同一個樣品，不在了就取消
useFollowItem({ ...sameSample, brief: true, state: hoverIndex, moved: (i) => i === null && emit('point-hover', null) })
useFollowItem({ ...sameSample, state: selState, model: { name: 'selected', given: () => props.selected }, moved: (i) => emit('update:selected', i) })
const selectedPoint = computed(() => (selState.value === null ? null : (points.value.find((p) => p.index === selState.value) ?? null)))
const hoverPoint = computed(() => (hoverIndex.value === null ? null : (points.value.find((p) => p.index === hoverIndex.value) ?? null)))
const tooltipVisible = computed(() => hoverPoint.value !== null)

/** 每一點在圖上的位置 */
const at = computed(() => ({ px: Float64Array.from(points.value, (p) => xs.value(p.mean)), py: Float64Array.from(points.value, (p) => yOf(p.diff)) }))
const lookOf = (p: BlandAltmanPoint) => {
  const g = groupOf(p)
  return {
    color: statusOf(p) === 'inside' || groups.value.length > 1 ? colorOf(g) : chartPalette.critical,
    dim: activeGroup.value !== null && g !== activeGroup.value,
  }
}
/** 點太多：合成路徑來畫，只有滑過、選取、排除的一點一個元素 */
const many = computed(() => points.value.length > MANY_DOTS)
const dotR = computed(() => dotRadius(points.value.length, 3.5))
const layers = computed(() => {
  if (!many.value) return []
  const { px, py } = at.value
  const shown = points.value.map((p) => !excludedSet.value.has(p.index))
  return dotLayers(px.map((x, i) => (shown[i] ? x : NaN)), py, (i) => lookOf(points.value[i]), { r: dotR.value })
})
const excludedPoints = computed(() => points.value.filter((p) => excludedSet.value.has(p.index)))
const drawnPoints = computed(() => {
  if (!many.value) return points.value
  return [...new Set([...excludedPoints.value, selectedPoint.value, hoverPoint.value])].filter((p) => p !== null)
})
const pointViews = computed(() =>
  drawnPoints.value.map((p) => ({
    p,
    x: xs.value(p.mean),
    y: yOf(p.diff),
    ...lookOf(p),
    status: statusOf(p),
    excluded: excludedSet.value.has(p.index),
    selected: selectedPoint.value?.index === p.index,
    hover: hoverPoint.value?.index === p.index,
  }))
)

const selectedText = computed(() => {
  const p = selectedPoint.value
  if (!p) return ''
  return t.value.selected(p.label, diffText(p.diff), statusLabel(p))
})
const tooltipData = computed<BlandAltmanTooltip | null>(() => {
  const p = hoverPoint.value
  return p ? { point: p, status: statusOf(p), group: groupOf(p) } : null
})
const vTip = useTooltipFit()
/** 給螢幕閱讀器的表格 */
const { list: tableRows, note: tableNote } = useTableRows(() => points.value)
useKeepFocus()
const tooltipStyle = computed(() => {
  const p = hoverPoint.value
  if (!p) return {}
  return tooltipPlacement(xs.value(p.mean), yOf(p.diff), svgWidth.value, svgHeight.value)
})

function pointText(p: BlandAltmanPoint): string {
  return t.value.pointText(p.label, `${aName.value} ${fmt(p.a)}`, `${bName.value} ${fmt(p.b)}`, diffText(p.diff), statusLabel(p))
}
function show(p: BlandAltmanPoint): void {
  if (hoverIndex.value === p.index) return
  hoverIndex.value = p.index
  liveText.value = pointText(p)
  emit('point-hover', p)
}
function clearHover(): void {
  if (hoverIndex.value === null) return
  hoverIndex.value = null
  emit('point-hover', null)
}
/** 游標最近的點（像素距離 32 以內） */
function nearest(event: MouseEvent): BlandAltmanPoint | null {
  const svg = (event.currentTarget as SVGElement | null)?.ownerSVGElement
  const rect = svg?.getBoundingClientRect()
  const mx = event.clientX - (rect?.left ?? 0)
  const my = event.clientY - (rect?.top ?? 0)
  // 圖例挑了一組：其他組的不找
  const near = nearestPointIndex(at.value.px, at.value.py, mx, my, 32, (i) => activeGroup.value === null || groupOf(points.value[i]) === activeGroup.value)
  return points.value[near] ?? null
}
function onMove(event: MouseEvent): void {
  const p = nearest(event)
  if (p) show(p)
  else clearHover()
}
function onClick(event: MouseEvent): void {
  const p = nearest(event)
  if (p) activate(p)
}
function activate(p: BlandAltmanPoint): void {
  emit('point-click', p)
  setSelected(selState.value === p.index ? null : p.index)
}
function setSelected(i: number | null): void {
  selState.value = i
  emit('update:selected', i)
  liveText.value = i === null ? t.value.cleared : selectedText.value
}
function toggleGroup(g: string): void {
  emit('group-click', g)
  activeGroup.value = activeGroup.value === g ? null : g
}

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const list = order.value.filter((p) => activeGroup.value === null || groupOf(p) === activeGroup.value)
  if (!list.length) return
  const k = event.key
  const cur = hoverPoint.value ? list.findIndex((p) => p.index === hoverPoint.value!.index) : -1
  if (k === 'ArrowRight' || k === 'ArrowLeft' || k === 'Home' || k === 'End') {
    event.preventDefault()
    let i: number
    if (k === 'Home') i = 0
    else if (k === 'End') i = list.length - 1
    else if (cur < 0) i = k === 'ArrowRight' ? 0 : list.length - 1
    else i = Math.max(0, Math.min(list.length - 1, cur + (k === 'ArrowRight' ? 1 : -1)))
    show(list[i])
    return
  }
  if (k === 'n' || k === 'p') {
    const out = d3.range(list.length).filter((i) => statusOf(list[i]) !== 'inside' && !excludedSet.value.has(list[i].index))
    if (!out.length) return
    event.preventDefault()
    const base = cur < 0 ? (k === 'n' ? -1 : list.length) : cur
    const next = k === 'n' ? (out.find((i) => i > base) ?? out[0]) : ([...out].reverse().find((i) => i < base) ?? out[out.length - 1])
    show(list[next])
    return
  }
  if (k === 'x' && props.excludable) {
    const p = hoverPoint.value ?? selectedPoint.value
    if (p) {
      event.preventDefault()
      toggleExcluded(p)
    }
    return
  }
  if ((k === 'Enter' || k === ' ') && hoverPoint.value) {
    event.preventDefault()
    activate(hoverPoint.value)
    return
  }
  if (k === 'Escape') {
    if (tooltipVisible.value) clearHover()
    else if (selState.value !== null) setSelected(null)
    else if (activeGroup.value !== null) activeGroup.value = null
    else return
    event.preventDefault()
  }
}

const ariaLabel = computed(() => {
  const name = props.title || t.value.title
  const s = stats.value
  const base = s ? t.value.summary(name, s.n, signed(s.bias), signed(s.lower), signed(s.upper)) : t.value.summaryShort(name, points.value.length)
  const extra = [outsideCount.value ? t.value.outside(outsideCount.value) : '', s?.proportional ? t.value.proportional : ''].filter(Boolean)
  return `${base}${extra.length ? t.value.separator + extra.join(t.value.separator) : ''}${t.value.keyHint}${props.excludable ? t.value.excludeKeyHint : ''}`
})

defineExpose({
  /** 整理後的點 */
  points: () => points.value,
  /** 偏差、一致性界限、信賴區間與比例偏差（少於 2 點時為 null） */
  stats: () => stats.value,
  /** 切換差值表示方式 */
  setMode,
  /** 指定不列入計算的樣品（資料列索引）；空陣列全部恢復 */
  setExcluded,
})
</script>

<style scoped>
.ba-svg {
  overflow: visible;
  outline: none;
}

.ba-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

.ba-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
  white-space: nowrap;
}

@media (hover: hover) and (pointer: fine) {
  .ba-link:hover {
    text-decoration: underline;
  }
}

.ba-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
