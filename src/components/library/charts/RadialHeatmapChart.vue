<template>
  <div class="radial-heatmap-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%', height: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-content-secondary">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="peak" data-peak>{{ t.peak(peak.ring, sectorText(peak.sector), valueText(peak.value as number)) }}</span>
      <span v-if="props.aggregateSwitchable && props.valueField" class="ml-auto inline-flex overflow-hidden rounded-md border border-stroke-light" role="group" :aria-label="t.aggregate" data-aggregate-switch>
        <button
          v-for="a in aggOptions"
          :key="a.value"
          type="button"
          class="border-l border-stroke-light px-2 py-0.5 text-content-secondary first:border-l-0 hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle pointer-coarse:py-1.5"
          :aria-pressed="result.aggregate === a.value"
          :data-aggregate="a.value"
          @click="setAggregate(a.value)"
        >{{ a.label }}</button>
      </span>
    </div>
    <!-- 選一段時段：可跨過起點（例如 22 時～5 時） -->
    <div v-if="props.spanSelectable && result.sectors.length > 1" class="flex flex-wrap items-center gap-2 text-xs text-content-secondary" :data-export-ignore="spanSummary ? undefined : ''" data-span>
      <select :value="spanLocal[0]" v-controlled :class="selectCls" :aria-label="t.spanFrom" data-span-from @change="pickSpan(0, ($event.target as HTMLSelectElement).value)">
        <option value="">{{ t.spanNone }}</option>
        <option v-for="s in result.sectors" :key="s" :value="s">{{ sectorText(s) }}</option>
      </select>
      <span aria-hidden="true">→</span>
      <select :value="spanLocal[1]" v-controlled :class="selectCls" :aria-label="t.spanTo" data-span-to @change="pickSpan(1, ($event.target as HTMLSelectElement).value)">
        <option value="">{{ t.spanNone }}</option>
        <option v-for="s in result.sectors" :key="s" :value="s">{{ sectorText(s) }}</option>
      </select>
      <template v-if="spanSummary">
        <span class="tabular-nums text-content-primary" data-span-text>{{ spanText }}</span>
        <button type="button" class="rh-link touch-target" data-export-ignore data-clear-span @click="setSpan(null)">{{ t.clearSpan }}</button>
      </template>
    </div>
    <!-- 圈（內到外）：點一下強調整圈 -->
    <div v-if="result.rings.length > 1" class="flex flex-wrap items-center gap-x-1 gap-y-1 text-xs text-content-secondary pointer-coarse:gap-y-2">
      <span class="mr-1 text-content-tertiary">{{ t.ringsHint }}</span>
      <button
        v-for="(r, ri) in result.rings"
        :key="r"
        type="button"
        class="rounded px-1.5 py-0.5 hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        :class="focus?.kind === 'ring' && focus.index === ri ? 'bg-surface-secondary font-semibold text-content-primary' : ''"
        :aria-pressed="focus?.kind === 'ring' && focus.index === ri"
        :data-ring="r"
        @click="toggleFocus('ring', ri)"
      >{{ r }}</button>
    </div>

    <div ref="containerRef" class="relative min-h-0 flex-1" :style="props.autoResize ? undefined : { height: `${props.height}px` }">
      <p v-if="!result.cells.length" class="flex h-full items-center justify-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <svg
        v-else
        :width="svgWidth"
        :height="svgHeight"
        class="rh-svg block"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="clearHover"
        @mouseleave="clearHover"
      >
        <g :transform="`translate(${cx},${cy})`">
          <!-- 格子 -->
          <path
            v-for="cv in cellViews"
            :key="cv.key"
            :d="cv.d"
            :style="{ fill: cv.fill, stroke: cv.selected ? chartTheme.text : chartTheme.surface }"
            :stroke-width="cv.selected ? 2 : 0.75"
            :opacity="cv.dim ? 0.18 : 1"
            class="cursor-pointer"
            :data-cell="cv.key"
            :data-level="cv.level"
            @mouseenter="show(cv.ri, cv.si)"
            @click="activate(cv.ri, cv.si)"
          />
          <!-- 選取的時段外框 -->
          <path v-if="spanPath" :d="spanPath" fill="none" :style="{ stroke: chartTheme.accent }" stroke-width="2" pointer-events="none" data-span-outline />
          <!-- 滑過的格子外框 -->
          <path v-if="hoverPath" :d="hoverPath" fill="none" :style="{ stroke: chartTheme.text }" stroke-width="1.5" pointer-events="none" data-hover-cell />
          <!-- 扇區標籤：點一下強調整個時段 -->
          <text
            v-for="sl in sectorLabels"
            :key="sl.i"
            :x="sl.x"
            :y="sl.y"
            text-anchor="middle"
            dy="0.35em"
            font-size="10"
            class="cursor-pointer select-none"
            :style="{ fill: focus?.kind === 'sector' && focus.index === sl.i ? chartTheme.text : chartTheme.textMuted }"
            :font-weight="focus?.kind === 'sector' && focus.index === sl.i ? 700 : 400"
            :data-sector="result.sectors[sl.i]"
            @click="toggleFocus('sector', sl.i)"
          ><title v-if="sl.full">{{ sl.full }}</title>{{ sl.text }}</text>
          <!-- 中心：滑過的格子或總計 -->
          <g pointer-events="none" text-anchor="middle" data-center>
            <text y="-2" font-size="16" font-weight="600" class="tabular-nums" :style="{ fill: chartTheme.text }">{{ center.value }}</text>
            <text y="14" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ center.label }}</text>
          </g>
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
          <div class="font-semibold text-content-primary">{{ tooltipData.ring }}{{ t.separator }}{{ sectorText(tooltipData.sector) }}</div>
          <div class="tabular-nums text-content-primary">{{ tooltipData.value === null ? t.noData : valueText(tooltipData.value) }}</div>
          <div v-if="tooltipData.value !== null" class="tabular-nums text-content-tertiary"><template v-if="additive">{{ t.ofRing(pct(tooltipData.ringShare)) }}{{ t.separator }}</template>{{ t.rows(tooltipData.count) }}</div>
        </div>
      </slot>
    </div>
    <p v-if="focusText" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-focus-text>
      {{ focusText }}
      <button type="button" class="rh-link touch-target" data-export-ignore data-clear-focus @click="clearFocus">{{ t.clear }}</button>
    </p>
    <p v-if="selectedCell" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-selected-text>
      {{ selectedText }}
      <button type="button" class="rh-link touch-target" data-export-ignore data-clear-selection @click="setSelected(null)">{{ t.clear }}</button>
    </p>

    <!-- 色階圖例：點一級只看該級 -->
    <div v-if="props.showLegend && result.cells.length" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-legend>
      <button
        v-for="lv in legend"
        :key="lv.i"
        type="button"
        class="inline-flex items-center gap-1 rounded px-1 hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        :class="levelFocus === lv.i ? 'font-semibold text-content-primary' : ''"
        :aria-pressed="levelFocus === lv.i"
        :data-legend-level="lv.i"
        @click="toggleLevel(lv.i)"
      >
        <span class="inline-block h-3 w-4 rounded-sm" :style="{ background: lv.color }" />{{ lv.label }}
      </button>
    </div>

    <ChartHiddenTable>
      <table>
        <caption>{{ t.tableCaption(props.title || t.title) }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.ringHeader }}</th>
            <th v-for="s in result.sectors" :key="s" scope="col">{{ sectorText(s) }}</th>
            <th scope="col">{{ totalLabel }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(r, ri) in result.rings" :key="r">
            <th scope="row">{{ r }}</th>
            <td v-for="(s, si) in result.sectors" :key="s">{{ cellAt(ri, si).value === null ? '—' : fmt(cellAt(ri, si).value as number) }}</td>
            <td>{{ fmt(result.ringTotals[ri]) }}</td>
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
import { chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { useKeepFocus } from './composables/useKeepFocus'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { ringLabels, ringSide } from './utils/ringLabels'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { estimateTextWidth } from './utils/chartText'
import { evenThresholds, levelOf, levelRange } from './utils/calendarHeatmap'
import { peakCell, radialHeatmap, radialSpan, type RadialAggregate, type RadialCell } from './utils/radialHeatmap'
import { numberText } from './utils/numberText'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { vControlled } from '../shared/controlled'

/**
 * RadialHeatmapChart —— 環狀熱度圖
 *
 * 一圈是一個類別（星期幾、產線、機台），一格扇區是週期裡的一個位置（24 小時、12 個月），
 * 顏色深淺代表數值。適合找出警報、停機、客訴集中在哪些時段，以及哪一天、哪一條線特別多。
 *
 * - 資料可以是明細（每筆一件事，aggregate="count"）或已彙總的值（valueField + sum / mean / max）
 * - 標題列寫出最高的一格；中心顯示滑過的格子或全部合計
 * - 點一格選取（v-model:selected）；點圈按鈕或外圈的扇區標籤強調整圈 / 整個時段，圖下方顯示合計
 * - 色階圖例點一級只看那一級
 * - aggregate-switchable：標題列切換加總、平均、最大、筆數（v-model:aggregate）
 * - span-selectable：用選單（或 Shift + ← →）選一段時段，可跨過起點（夜班 22 時～5 時），列出合計、佔比與平均分布時的比例（v-model:span）
 * - 鍵盤：Tab 進入後 ← → 換扇區、↑ ↓ 換圈（↑ 往外）、Enter 選取、Esc 依序關提示、清選取、清強調
 */

export interface RadialHeatmapSelection {
  ring: string
  sector: string
}
export interface RadialHeatmapTooltip {
  ring: string
  sector: string
  value: number | null
  count: number
  /** 佔該圈合計的比例 */
  ringShare: number
  cell: RadialCell
}

export interface RadialHeatmapChartProps {
  /** 明細或彙總資料，例如 { day: '週一', hour: '14', alarms: 3 } */
  data: Record<string, unknown>[]
  ringField?: string
  sectorField?: string
  /** 數值欄位；不給時計算筆數 */
  valueField?: string
  /** 同一格多筆時的彙總（v-model:aggregate） */
  aggregate?: RadialAggregate | null
  /** 標題列顯示彙總方式切換（需要 valueField） */
  aggregateSwitchable?: boolean
  /** 可選一段連續的扇區看彙總 */
  spanSelectable?: boolean
  /** 選取的一段 [起, 迄] 扇區，順時針、可跨過起點（v-model:span） */
  span?: [string, string] | null
  /** 圈的順序（內到外） */
  rings?: string[]
  /** 扇區順序（從 12 點方向順時針） */
  sectors?: string[]
  /** 色階級數 */
  levels?: number
  /** 各級顏色（淺到深）；不給時用主題色深淺 */
  colors?: string[] | null
  /** 內圈半徑佔外半徑的比例 */
  innerRadius?: number
  /** 選取的格子（v-model:selected） */
  selected?: RadialHeatmapSelection | null
  showLegend?: boolean
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  unit?: string
  valueFormat?: ((value: number) => string) | null
  /** 扇區標籤文字（例如 '14' → '14 時'） */
  sectorFormat?: ((sector: string) => string) | null
  enableTooltip?: boolean
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.radialHeatmap)

const props = withDefaults(defineProps<RadialHeatmapChartProps>(), {
  ringField: 'ring',
  sectorField: 'sector',
  valueField: '',
  aggregate: null,
  aggregateSwitchable: false,
  spanSelectable: false,
  span: null,
  rings: () => [],
  sectors: () => [],
  levels: 5,
  colors: null,
  innerRadius: 0.3,
  selected: null,
  showLegend: true,
  width: 520,
  height: 420,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  unit: '',
  valueFormat: null,
  sectorFormat: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'cell-hover', cell: RadialCell | null): void
  (e: 'cell-click', cell: RadialCell): void
  (e: 'ring-click', ring: string): void
  (e: 'sector-click', sector: string): void
  (e: 'update:selected', value: RadialHeatmapSelection | null): void
  (e: 'update:aggregate', aggregate: RadialAggregate): void
  (e: 'update:span', span: [string, string] | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, { clear: clearHover, marks: '[data-cell]' })

// === 彙總方式 ===
const aggLocal = ref<RadialAggregate | null>(props.aggregate)
watch(
  () => props.aggregate,
  (v) => {
    aggLocal.value = v
  }
)
const aggOptions = computed<{ value: RadialAggregate; label: string }[]>(() => [
  { value: 'sum', label: t.value.aggSum },
  { value: 'mean', label: t.value.aggMean },
  { value: 'max', label: t.value.aggMax },
  { value: 'count', label: t.value.aggCount },
])
function setAggregate(a: RadialAggregate): void {
  if (a === result.value.aggregate) return
  aggLocal.value = a
  emit('update:aggregate', a)
}

// === 資料 ===
const result = computed(() =>
  radialHeatmap(props.data, {
    ringField: props.ringField,
    sectorField: props.sectorField,
    valueField: props.valueField || undefined,
    aggregate: aggLocal.value ?? undefined,
    rings: props.rings,
    sectors: props.sectors,
  })
)
const S = computed(() => result.value.sectors.length)
const cellAt = (ri: number, si: number) => result.value.cells[ri * S.value + si]
const peak = computed(() => peakCell(result.value))
const grandTotal = computed(() => result.value.total)
/** 可以相加的彙總（加總、筆數）；平均與最大不能算佔比 */
const additive = computed(() => result.value.aggregate === 'sum' || result.value.aggregate === 'count')
const totalLabel = computed(() => (additive.value ? t.value.total : result.value.aggregate === 'mean' ? t.value.aggMean : t.value.aggMax))

// === 文字 ===
const fmt = (v: number) => {
  const [lo, hi] = result.value.domain
  return props.valueFormat ? props.valueFormat(v) : numberText(v, 4, hi - lo)
}
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
/** 有數值欄位但算筆數時，數字是筆數，不能接數值的單位 */
const countsRows = computed(() => !!props.valueField && result.value.aggregate === 'count')
const valueText = (v: number) => (countsRows.value ? t.value.rows(v) : withUnit(fmt(v)))
const sectorText = (s: string) => (props.sectorFormat ? props.sectorFormat(s) : s)
const pct = (v: number) => `${Math.round(v * 100)}%`

// === 色階 ===
const thresholds = computed(() => {
  const n = props.colors?.length || props.levels
  const [lo, hi] = result.value.domain
  return evenThresholds(lo, hi, Math.max(2, n))
})
const levelColors = computed(() => {
  const n = thresholds.value.length + 1
  return Array.from({ length: n }, (_, i) => props.colors?.[i] ?? `rgb(var(--t-chart-1) / ${(0.15 + (0.85 * i) / Math.max(1, n - 1)).toFixed(2)})`)
})
const legend = computed(() =>
  levelColors.value.map((color, i) => {
    const r = levelRange(i, thresholds.value)
    const label = r.from === null ? `< ${fmt(r.to as number)}` : r.to === null ? `≥ ${fmt(r.from)}` : `${fmt(r.from)}–${fmt(r.to)}`
    return { i, color, label }
  })
)

// === 版面 ===
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
const svgHeight = computed(() => Math.max(200, effectiveHeight.value))
const cx = computed(() => svgWidth.value / 2)
const cy = computed(() => svgHeight.value / 2)
const LABEL_PAD = 18
const sectorNames = computed(() => result.value.sectors.map(sectorText))
// 🔧 左右兩側的標籤是橫的，要留整個字寬，不然會壓到最外圈；太長的截短，不把圓擠到看不清楚
const outerR = computed(() =>
  Math.max(40, Math.min(svgWidth.value / 2 - ringSide(sectorNames.value, 10, { min: LABEL_PAD, beside: 6, width: svgWidth.value }), svgHeight.value / 2 - LABEL_PAD)),
)
const innerR = computed(() => outerR.value * Math.max(0.1, Math.min(0.7, props.innerRadius)))
const ringW = computed(() => (outerR.value - innerR.value) / Math.max(1, result.value.rings.length))
const sectorAngle = computed(() => (2 * Math.PI) / Math.max(1, S.value))
const arc = d3.arc<{ innerRadius: number; outerRadius: number; startAngle: number; endAngle: number }>()
function cellPath(ri: number, si: number): string {
  return (
    arc({
      innerRadius: innerR.value + ri * ringW.value + 0.5,
      outerRadius: innerR.value + (ri + 1) * ringW.value - 0.5,
      startAngle: si * sectorAngle.value,
      endAngle: (si + 1) * sectorAngle.value,
    }) ?? ''
  )
}
/** 格子中心（tooltip 定位用，相對 svg） */
function cellCenter(ri: number, si: number): { x: number; y: number } {
  const r = innerR.value + (ri + 0.5) * ringW.value
  const a = (si + 0.5) * sectorAngle.value
  return { x: cx.value + r * Math.sin(a), y: cy.value - r * Math.cos(a) }
}
const sectorLabels = computed(() => {
  const arcLen = (outerR.value + 10) * sectorAngle.value
  // 隔幾個標一個：長的名稱以四個字算（上下兩端放不下的由 ringLabels 略過）
  const widest = d3.max(sectorNames.value, (s) => estimateTextWidth(s, 10)) ?? 10
  const every = Math.max(1, Math.ceil((Math.min(widest, 40) + 6) / Math.max(1, arcLen)))
  return ringLabels(sectorNames.value, {
    angle: (i) => (i + 0.5) * sectorAngle.value,
    radius: outerR.value,
    offset: 10,
    half: svgWidth.value / 2,
    fontSize: 10,
    every,
    front: focus.value?.kind === 'sector' ? focus.value.index : null,
  })
})

// === 互動狀態 ===
type Focus = { kind: 'ring' | 'sector'; index: number }
// 🔧 記圈與扇區的名稱：資料更新後順序可能不同，記第幾圈的話會變成別的（原本是一更新就全部清掉）
const focusName = ref<{ kind: 'ring' | 'sector'; name: string } | null>(null)
const focus = computed<Focus | null>(() => {
  const f = focusName.value
  const index = f ? (f.kind === 'ring' ? result.value.rings : result.value.sectors).indexOf(f.name) : -1
  return f && index >= 0 ? { kind: f.kind, index } : null
})
const levelFocus = ref<number | null>(null)
const hoverAt = ref<{ ring: string; sector: string } | null>(null)
const hover = computed(() => {
  const at = hoverAt.value
  if (!at) return null
  const ri = result.value.rings.indexOf(at.ring)
  const si = result.value.sectors.indexOf(at.sector)
  return ri < 0 || si < 0 ? null : { ri, si }
})
const tooltipVisible = computed(() => hover.value !== null)
const liveText = ref('')
// 換彙總方式後，顏色的分級是另一種數值的
watch(
  () => result.value.aggregate,
  () => (levelFocus.value = null)
)
// 資料更新後那一格不在了
watch(() => hoverAt.value !== null && !hover.value, (gone) => gone && clearHover(), { flush: 'post' })

// ✅ 沒綁 v-model:selected 時也能選取
const selState = ref<RadialHeatmapSelection | null>(props.selected)
watch(
  () => props.selected,
  (v) => {
    selState.value = v
  }
)
const selIndex = computed(() => {
  const s = selState.value
  if (!s) return null
  const ri = result.value.rings.indexOf(String(s.ring))
  const si = result.value.sectors.indexOf(String(s.sector))
  return ri < 0 || si < 0 ? null : { ri, si }
})
const selectedCell = computed(() => (selIndex.value ? cellAt(selIndex.value.ri, selIndex.value.si) : null))

// === 選一段時段 ===
const selectCls =
  'h-7 rounded-md border border-stroke-light bg-surface-primary px-1.5 text-xs text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus'
/** 選單目前的值；只選了一邊時還不算選取 */
const spanLocal = ref<[string, string]>(props.span ? [...props.span] : ['', ''])
// 🔧 比較內容：寫在 template 裡的陣列每次重繪都是新的，不能把使用者選的蓋掉
watch(
  () => JSON.stringify(props.span),
  () => {
    spanLocal.value = props.span ? [...props.span] : ['', '']
  }
)
const spanSummary = computed(() => {
  if (!props.spanSelectable) return null
  const [a, b] = spanLocal.value.map((v) => result.value.sectors.indexOf(String(v)))
  return radialSpan(result.value, a, b)
})
const spanSet = computed(() => (spanSummary.value ? new Set(spanSummary.value.sectors) : null))
const spanPath = computed(() => {
  const s = spanSummary.value
  if (!s) return ''
  const start = s.sectors[0] * sectorAngle.value
  return arc({ innerRadius: innerR.value - 1, outerRadius: outerR.value + 1, startAngle: start, endAngle: start + s.sectors.length * sectorAngle.value }) ?? ''
})
const spanText = computed(() => {
  const s = spanSummary.value
  if (!s) return ''
  const v = (x: number | null) => (x === null ? t.value.noData : valueText(x))
  return [
    t.value.spanText(sectorText(spanLocal.value[0]), sectorText(spanLocal.value[1]), s.sectors.length),
    s.share === null ? t.value.spanStat(totalLabel.value, v(s.value), s.rest === null ? '' : valueText(s.rest)) : t.value.spanTotal(v(s.value ?? 0), pct(s.share), pct(s.expected)),
    ...(s.rings.length > 1 ? [t.value.spanPeak(s.rings[0].ring, valueText(s.rings[0].value))] : []),
  ].join(t.value.separator)
})
function setSpan(v: [string, string] | null): void {
  spanLocal.value = v ? [...v] : ['', '']
  emit('update:span', v ? [...v] : null)
  liveText.value = v ? spanText.value : t.value.spanCleared
}
function pickSpan(side: 0 | 1, sector: string): void {
  const had = !!spanSummary.value
  const next: [string, string] = [...spanLocal.value]
  next[side] = sector
  spanLocal.value = next
  if (spanSummary.value) setSpan(next)
  else if (had) {
    emit('update:span', null)
    liveText.value = t.value.spanCleared
  }
}
/** Shift + ← → 的起點與走了幾格（往右為正）；沒按 Shift 移動後重新計算 */
let anchor: { si: number; steps: number } | null = null
function extendSpan(si: number, dir: 1 | -1): number {
  const n = S.value
  anchor ??= { si, steps: 0 }
  anchor.steps = Math.max(1 - n, Math.min(n - 1, anchor.steps + dir))
  const end = (anchor.si + anchor.steps + n) % n
  const [a, b] = anchor.steps >= 0 ? [anchor.si, end] : [end, anchor.si]
  setSpan(anchor.steps === 0 ? null : [result.value.sectors[a], result.value.sectors[b]])
  return end
}

const cellViews = computed(() =>
  result.value.cells.map((c) => {
    const level = c.value === null ? -1 : levelOf(c.value, thresholds.value)
    const inFocus = !focus.value || (focus.value.kind === 'ring' ? c.ri === focus.value.index : c.si === focus.value.index)
    const inLevel = levelFocus.value === null || level === levelFocus.value
    return {
      key: `${c.ri}-${c.si}`,
      ri: c.ri,
      si: c.si,
      d: cellPath(c.ri, c.si),
      level,
      fill: c.value === null ? chartTheme.grid : levelColors.value[level],
      selected: selIndex.value?.ri === c.ri && selIndex.value?.si === c.si,
      dim: !inFocus || !inLevel || (spanSet.value !== null && !spanSet.value.has(c.si)),
    }
  })
)
const hoverPath = computed(() => (hover.value ? cellPath(hover.value.ri, hover.value.si) : ''))

function tooltipAt(ri: number, si: number): RadialHeatmapTooltip {
  const c = cellAt(ri, si)
  const rt = result.value.ringTotals[ri]
  return { ring: c.ring, sector: c.sector, value: c.value, count: c.count, ringShare: additive.value && rt > 0 && c.value !== null ? c.value / rt : 0, cell: c }
}
const tooltipData = computed(() => (hover.value ? tooltipAt(hover.value.ri, hover.value.si) : null))
const vTip = useTooltipFit()
useKeepFocus()
const tooltipStyle = computed(() => {
  const h = hover.value
  if (!h) return {}
  const p = cellCenter(h.ri, h.si)
  return tooltipPlacement(p.x, p.y, svgWidth.value, svgHeight.value)
})
const center = computed(() => {
  const d = tooltipData.value
  if (d) return { value: d.value === null ? '—' : fmt(d.value), label: `${d.ring} ${sectorText(d.sector)}` }
  const f = focus.value
  if (f) {
    const tot = f.kind === 'ring' ? result.value.ringTotals[f.index] : result.value.sectorTotals[f.index]
    return { value: fmt(tot), label: f.kind === 'ring' ? result.value.rings[f.index] : sectorText(result.value.sectors[f.index]) }
  }
  return { value: fmt(grandTotal.value), label: totalLabel.value }
})

const focusText = computed(() => {
  const f = focus.value
  if (!f) return ''
  const r = result.value
  if (f.kind === 'ring') {
    let best = -1
    r.sectors.forEach((_, si) => {
      const v = cellAt(f.index, si).value
      if (v !== null && (best < 0 || v > (cellAt(f.index, best).value as number))) best = si
    })
    const at = best >= 0 ? sectorText(r.sectors[best]) : '—'
    return additive.value ? t.value.ringFocus(r.rings[f.index], valueText(r.ringTotals[f.index]), at) : t.value.ringFocusOf(r.rings[f.index], totalLabel.value, valueText(r.ringTotals[f.index]), at)
  }
  if (!additive.value) return t.value.sectorFocusOf(sectorText(r.sectors[f.index]), totalLabel.value, valueText(r.sectorTotals[f.index]))
  const share = grandTotal.value > 0 ? r.sectorTotals[f.index] / grandTotal.value : 0
  return t.value.sectorFocus(sectorText(r.sectors[f.index]), valueText(r.sectorTotals[f.index]), pct(share))
})
const selectedText = computed(() => {
  const c = selectedCell.value
  if (!c) return ''
  return t.value.selected(c.ring, sectorText(c.sector), c.value === null ? t.value.noData : valueText(c.value))
})

function cellText(ri: number, si: number): string {
  const d = tooltipAt(ri, si)
  return `${d.ring} ${sectorText(d.sector)}${t.value.separator}${d.value === null ? t.value.noData : valueText(d.value)}`
}
function show(ri: number, si: number): void {
  if (hover.value?.ri === ri && hover.value?.si === si) return
  hoverAt.value = { ring: result.value.rings[ri], sector: result.value.sectors[si] }
  liveText.value = cellText(ri, si)
  emit('cell-hover', cellAt(ri, si))
}
function clearHover(): void {
  if (!hoverAt.value) return
  hoverAt.value = null
  emit('cell-hover', null)
}
function activate(ri: number, si: number): void {
  const c = cellAt(ri, si)
  emit('cell-click', c)
  const was = selIndex.value?.ri === ri && selIndex.value?.si === si
  setSelected(was ? null : { ring: c.ring, sector: c.sector })
}
function setSelected(v: RadialHeatmapSelection | null): void {
  selState.value = v
  emit('update:selected', v)
  liveText.value = v === null ? t.value.cleared : cellText(result.value.rings.indexOf(v.ring), result.value.sectors.indexOf(v.sector))
}
function toggleFocus(kind: 'ring' | 'sector', index: number): void {
  if (kind === 'ring') emit('ring-click', result.value.rings[index])
  else emit('sector-click', result.value.sectors[index])
  const same = focus.value?.kind === kind && focus.value.index === index
  focusName.value = same ? null : { kind, name: (kind === 'ring' ? result.value.rings : result.value.sectors)[index] }
  liveText.value = focus.value ? focusText.value : t.value.cleared
}
function clearFocus(): void {
  focusName.value = null
  liveText.value = t.value.cleared
}
function toggleLevel(i: number): void {
  levelFocus.value = levelFocus.value === i ? null : i
}

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const R = result.value.rings.length
  const n = S.value
  if (!R || !n) return
  const k = event.key
  const h = hover.value
  const base = h ?? selIndex.value ?? null
  if (k === 'ArrowRight' || k === 'ArrowLeft' || k === 'ArrowUp' || k === 'ArrowDown') {
    event.preventDefault()
    if (!base) {
      show(R - 1, 0)
      return
    }
    let { ri, si } = base
    if (event.shiftKey && props.spanSelectable && (k === 'ArrowRight' || k === 'ArrowLeft')) {
      si = extendSpan(si, k === 'ArrowRight' ? 1 : -1)
      const spoken = liveText.value
      show(ri, si)
      liveText.value = spoken
      return
    }
    anchor = null
    if (k === 'ArrowRight') si = (si + 1) % n
    else if (k === 'ArrowLeft') si = (si - 1 + n) % n
    else if (k === 'ArrowUp') ri = Math.min(R - 1, ri + 1)
    else ri = Math.max(0, ri - 1)
    show(ri, si)
    return
  }
  if ((k === 'Enter' || k === ' ') && h) {
    event.preventDefault()
    activate(h.ri, h.si)
    return
  }
  if (k === 'Escape') {
    if (tooltipVisible.value) clearHover()
    else if (spanSummary.value) setSpan(null)
    else if (selIndex.value) setSelected(null)
    else if (focus.value) clearFocus()
    else if (levelFocus.value !== null) levelFocus.value = null
    else return
    event.preventDefault()
  }
}

const ariaLabel = computed(() => {
  const name = props.title || t.value.title
  const p = peak.value
  const peakText = p ? `${t.value.separator}${t.value.peak(p.ring, sectorText(p.sector), valueText(p.value as number))}` : ''
  const [rings, sectors, total] = [result.value.rings.length, result.value.sectors.length, valueText(grandTotal.value)]
  const base = additive.value ? t.value.summary(name, rings, sectors, total) : t.value.summaryOf(name, rings, sectors, totalLabel.value, total)
  return `${base}${peakText}${t.value.keyHint}${props.spanSelectable ? t.value.spanKeyHint : ''}`
})

defineExpose({
  /** 彙總後的圈、扇區與格子 */
  result: () => result.value,
  /** 切換彙總方式 */
  setAggregate,
  /** 指定一段扇區 [起, 迄]（順時針，可跨過起點）；null 取消 */
  setSpan,
  /** 選取的一段的彙總；沒有選時為 null */
  spanSummary: () => spanSummary.value,
})
</script>

<style scoped>
.rh-svg {
  overflow: visible;
  outline: none;
}

.rh-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

.rh-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .rh-link:hover {
    text-decoration: underline;
  }
}

.rh-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
}
</style>
