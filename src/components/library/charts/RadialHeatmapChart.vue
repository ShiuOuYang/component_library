<template>
  <div class="radial-heatmap-chart flex flex-col gap-2" :style="props.autoResize ? { width: '100%', height: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-content-secondary">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="peak" data-peak>{{ t.peak(peak.ring, sectorText(peak.sector), withUnit(fmt(peak.value as number))) }}</span>
      <span v-if="focusText" class="inline-flex items-center gap-1 text-content-primary" data-focus-text>
        {{ focusText }}
        <button type="button" class="rh-link" data-clear-focus @click="clearFocus">{{ t.clear }}</button>
      </span>
      <span v-if="selectedCell" class="inline-flex items-center gap-1 text-content-primary" data-selected-text>
        {{ selectedText }}
        <button type="button" class="rh-link" data-clear-selection @click="setSelected(null)">{{ t.clear }}</button>
      </span>
    </div>
    <!-- 圈（內到外）：點一下強調整圈 -->
    <div v-if="result.rings.length > 1" class="flex flex-wrap items-center gap-x-1 gap-y-1 text-xs text-content-secondary">
      <span class="mr-1 text-content-tertiary">{{ t.ringsHint }}</span>
      <button
        v-for="(r, ri) in result.rings"
        :key="r"
        type="button"
        class="rounded px-1.5 py-0.5 hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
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
          <!-- 滑過的格子外框 -->
          <path v-if="hoverPath" :d="hoverPath" fill="none" :style="{ stroke: chartTheme.text }" stroke-width="1.5" pointer-events="none" data-hover-cell />
          <!-- 扇區標籤：點一下強調整個時段 -->
          <text
            v-for="sl in sectorLabels"
            :key="sl.si"
            :x="sl.x"
            :y="sl.y"
            text-anchor="middle"
            dy="0.35em"
            font-size="10"
            class="cursor-pointer select-none"
            :style="{ fill: focus?.kind === 'sector' && focus.index === sl.si ? chartTheme.text : chartTheme.textMuted }"
            :font-weight="focus?.kind === 'sector' && focus.index === sl.si ? 700 : 400"
            :data-sector="result.sectors[sl.si]"
            @click="toggleFocus('sector', sl.si)"
          >{{ sl.label }}</text>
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
          class="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
          role="tooltip"
          :style="tooltipStyle"
          data-tooltip
          data-export-ignore
        >
          <div class="font-semibold text-content-primary">{{ tooltipData.ring }}{{ t.separator }}{{ sectorText(tooltipData.sector) }}</div>
          <div class="tabular-nums text-content-primary">{{ tooltipData.value === null ? t.noData : withUnit(fmt(tooltipData.value)) }}</div>
          <div v-if="tooltipData.value !== null" class="tabular-nums text-content-tertiary">{{ t.ofRing(pct(tooltipData.ringShare)) }}{{ t.separator }}{{ t.rows(tooltipData.count) }}</div>
        </div>
      </slot>
    </div>

    <!-- 色階圖例：點一級只看該級 -->
    <div v-if="props.showLegend && result.cells.length" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary" data-legend>
      <button
        v-for="lv in legend"
        :key="lv.i"
        type="button"
        class="inline-flex items-center gap-1 rounded px-1 hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        :class="levelFocus === lv.i ? 'font-semibold text-content-primary' : ''"
        :aria-pressed="levelFocus === lv.i"
        :data-legend-level="lv.i"
        @click="toggleLevel(lv.i)"
      >
        <span class="inline-block h-3 w-4 rounded-sm" :style="{ background: lv.color }" />{{ lv.label }}
      </button>
    </div>

    <div class="sr-only">
      <table>
        <caption>{{ t.tableCaption(props.title || t.title) }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.ringHeader }}</th>
            <th v-for="s in result.sectors" :key="s" scope="col">{{ sectorText(s) }}</th>
            <th scope="col">{{ t.total }}</th>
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
    </div>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import * as d3 from 'd3'
import { chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { estimateTextWidth } from './utils/chartText'
import { evenThresholds, levelOf, levelRange } from './utils/calendarHeatmap'
import { peakCell, radialHeatmap, type RadialAggregate, type RadialCell } from './utils/radialHeatmap'
import { useLocale } from '../shared/config'

/**
 * RadialHeatmapChart —— 環狀熱度圖
 *
 * 一圈是一個類別（星期幾、產線、機台），一格扇區是週期裡的一個位置（24 小時、12 個月），
 * 顏色深淺代表數值。適合找出警報、停機、客訴集中在哪些時段，以及哪一天、哪一條線特別多。
 *
 * - 資料可以是明細（每筆一件事，aggregate="count"）或已彙總的值（valueField + sum / mean / max）
 * - 標題列寫出最高的一格；中心顯示滑過的格子或全部合計
 * - 點一格選取（v-model:selected）；點圈按鈕或外圈的扇區標籤強調整圈 / 整個時段，標題列顯示合計
 * - 色階圖例點一級只看那一級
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
  aggregate?: RadialAggregate | null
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
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))

// === 資料 ===
const result = computed(() =>
  radialHeatmap(props.data, {
    ringField: props.ringField,
    sectorField: props.sectorField,
    valueField: props.valueField || undefined,
    aggregate: props.aggregate ?? undefined,
    rings: props.rings,
    sectors: props.sectors,
  })
)
const S = computed(() => result.value.sectors.length)
const cellAt = (ri: number, si: number) => result.value.cells[ri * S.value + si]
const peak = computed(() => peakCell(result.value))
const grandTotal = computed(() => result.value.ringTotals.reduce((s, v) => s + v, 0))

// === 文字 ===
const defaultFormat = d3.format(',~f')
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : defaultFormat(Number(v.toPrecision(4))))
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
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
const svgWidth = computed(() => Math.max(200, effectiveWidth.value))
const svgHeight = computed(() => Math.max(200, effectiveHeight.value))
const cx = computed(() => svgWidth.value / 2)
const cy = computed(() => svgHeight.value / 2)
const LABEL_PAD = 18
const outerR = computed(() => Math.max(40, Math.min(svgWidth.value, svgHeight.value) / 2 - LABEL_PAD))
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
  const r = outerR.value + 10
  const widest = d3.max(result.value.sectors, (s) => estimateTextWidth(sectorText(s), 10)) ?? 10
  const arcLen = r * sectorAngle.value
  const every = Math.max(1, Math.ceil((widest + 6) / Math.max(1, arcLen)))
  return result.value.sectors
    .map((s, si) => {
      const a = (si + 0.5) * sectorAngle.value
      return { si, x: r * Math.sin(a), y: -r * Math.cos(a), label: sectorText(s) }
    })
    .filter((l) => l.si % every === 0)
})

// === 互動狀態 ===
type Focus = { kind: 'ring' | 'sector'; index: number }
const focus = ref<Focus | null>(null)
const levelFocus = ref<number | null>(null)
const hover = ref<{ ri: number; si: number } | null>(null)
const tooltipVisible = ref(false)
const liveText = ref('')
watch(result, () => {
  focus.value = null
  levelFocus.value = null
  hover.value = null
  tooltipVisible.value = false
})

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
      dim: !inFocus || !inLevel,
    }
  })
)
const hoverPath = computed(() => (tooltipVisible.value && hover.value ? cellPath(hover.value.ri, hover.value.si) : ''))

function tooltipAt(ri: number, si: number): RadialHeatmapTooltip {
  const c = cellAt(ri, si)
  const rt = result.value.ringTotals[ri]
  return { ring: c.ring, sector: c.sector, value: c.value, count: c.count, ringShare: rt > 0 && c.value !== null ? c.value / rt : 0, cell: c }
}
const tooltipData = computed(() => (tooltipVisible.value && hover.value ? tooltipAt(hover.value.ri, hover.value.si) : null))
const tooltipStyle = computed(() => {
  const h = hover.value
  if (!h) return {}
  const p = cellCenter(h.ri, h.si)
  return tooltipPlacement(p.x, p.y, svgWidth.value, svgHeight.value, 170, 64)
})
const center = computed(() => {
  const d = tooltipData.value
  if (d) return { value: d.value === null ? '—' : fmt(d.value), label: `${d.ring} ${sectorText(d.sector)}` }
  const f = focus.value
  if (f) {
    const tot = f.kind === 'ring' ? result.value.ringTotals[f.index] : result.value.sectorTotals[f.index]
    return { value: fmt(tot), label: f.kind === 'ring' ? result.value.rings[f.index] : sectorText(result.value.sectors[f.index]) }
  }
  return { value: fmt(grandTotal.value), label: t.value.total }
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
    return t.value.ringFocus(r.rings[f.index], withUnit(fmt(r.ringTotals[f.index])), best >= 0 ? sectorText(r.sectors[best]) : '—')
  }
  const share = grandTotal.value > 0 ? r.sectorTotals[f.index] / grandTotal.value : 0
  return t.value.sectorFocus(sectorText(r.sectors[f.index]), withUnit(fmt(r.sectorTotals[f.index])), pct(share))
})
const selectedText = computed(() => {
  const c = selectedCell.value
  if (!c) return ''
  return t.value.selected(c.ring, sectorText(c.sector), c.value === null ? t.value.noData : withUnit(fmt(c.value)))
})

function cellText(ri: number, si: number): string {
  const d = tooltipAt(ri, si)
  return `${d.ring} ${sectorText(d.sector)}${t.value.separator}${d.value === null ? t.value.noData : withUnit(fmt(d.value))}`
}
function show(ri: number, si: number): void {
  if (tooltipVisible.value && hover.value?.ri === ri && hover.value?.si === si) return
  hover.value = { ri, si }
  tooltipVisible.value = true
  liveText.value = cellText(ri, si)
  emit('cell-hover', cellAt(ri, si))
}
function clearHover(): void {
  if (!tooltipVisible.value) return
  tooltipVisible.value = false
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
  focus.value = focus.value?.kind === kind && focus.value.index === index ? null : { kind, index }
  liveText.value = focus.value ? focusText.value : t.value.cleared
}
function clearFocus(): void {
  focus.value = null
  liveText.value = t.value.cleared
}
function toggleLevel(i: number): void {
  levelFocus.value = levelFocus.value === i ? null : i
}

function onKeydown(event: KeyboardEvent): void {
  const R = result.value.rings.length
  const n = S.value
  if (!R || !n) return
  const k = event.key
  const h = tooltipVisible.value && hover.value ? hover.value : null
  const base = h ?? selIndex.value ?? null
  if (k === 'ArrowRight' || k === 'ArrowLeft' || k === 'ArrowUp' || k === 'ArrowDown') {
    event.preventDefault()
    if (!base) {
      show(R - 1, 0)
      return
    }
    let { ri, si } = base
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
    else if (selIndex.value) setSelected(null)
    else if (focus.value) clearFocus()
    else if (levelFocus.value !== null) levelFocus.value = null
  }
}

const ariaLabel = computed(() => {
  const name = props.title || t.value.title
  const p = peak.value
  const peakText = p ? `${t.value.separator}${t.value.peak(p.ring, sectorText(p.sector), withUnit(fmt(p.value as number)))}` : ''
  return `${t.value.summary(name, result.value.rings.length, result.value.sectors.length, withUnit(fmt(grandTotal.value)))}${peakText}${t.value.keyHint}`
})

defineExpose({
  /** 彙總後的圈、扇區與格子 */
  result: () => result.value,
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

.rh-link:hover {
  text-decoration: underline;
}

.rh-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
}
</style>
