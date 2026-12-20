<template>
  <div class="tornado-chart flex flex-col gap-2" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-content-secondary">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="rows.length" data-baseline-text>{{ t.baseline(withUnit(fmt(props.baseline))) }}</span>
      <span v-if="rows.length > 1" data-top-share>{{ t.topShare(topK, pct(topShare(sorted, topK))) }}</span>
      <span v-if="targetOk && rows.length" :style="{ color: crossCount ? chartTheme.danger : undefined }" data-cross-text>
        {{ t.crosses(crossCount, withUnit(fmt(props.target as number))) }}
      </span>
    </div>
    <div v-if="rows.length" class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-content-secondary">
      <span class="inline-flex items-center gap-1" data-legend="low"><span class="inline-block h-2.5 w-2.5 rounded-sm" :style="{ background: lowColor }" />{{ lowName }}</span>
      <span class="inline-flex items-center gap-1" data-legend="high"><span class="inline-block h-2.5 w-2.5 rounded-sm" :style="{ background: highColor }" />{{ highName }}</span>
      <span v-if="selectedRow" class="inline-flex items-center gap-1 text-content-primary" data-selected-text>
        {{ t.selected(selectedRow.label) }}
        <button type="button" class="tornado-link" data-clear-selection @click="setSelected(null)">{{ t.clear }}</button>
      </span>
    </div>

    <div ref="containerRef" class="relative">
      <p v-if="!rows.length" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <svg
        v-else
        :width="svgWidth"
        :height="svgHeight"
        class="tornado-svg block select-none"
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
          <g v-for="tk in xTicks" :key="`x${tk.v}`">
            <line :x1="tk.x" :x2="tk.x" :y1="M.t" :y2="M.t + plotH" :style="{ stroke: chartTheme.grid }" shape-rendering="crispEdges" />
            <text :x="tk.x" :y="M.t + plotH + 15" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }" data-x-tick>{{ tk.label }}</text>
          </g>
          <text v-if="props.unit" :x="M.l + plotW" :y="M.t + plotH + 30" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ props.unit }}</text>
        </g>

        <!-- 每一列：底色、標籤、兩段長條、數值 -->
        <g
          v-for="(r, i) in shown"
          :key="r.index"
          :data-row="r.index"
          :data-crosses="r.crossesTarget || undefined"
          :data-selected="r.index === selIndex || undefined"
          class="cursor-pointer"
          @mouseenter="showRow(i)"
          @click="clickRow(r)"
        >
          <rect
            :x="0"
            :y="rowY(i)"
            :width="svgWidth"
            :height="ROW"
            :style="{ fill: r.index === selIndex ? chartPalette.primary : chartTheme.text }"
            :fill-opacity="r.index === selIndex ? 0.1 : hoverPos === i ? 0.05 : 0"
            data-row-bg
          />
          <text
            :x="M.l - 8"
            :y="rowY(i) + ROW / 2"
            dy="0.35em"
            text-anchor="end"
            font-size="11"
            :font-weight="r.index === selIndex ? 600 : 400"
            :style="{ fill: chartTheme.text }"
            aria-hidden="true"
          >
            {{ clipText(r.label, M.l - 14, { unit: 5.5 }) }}
          </text>
          <rect v-bind="barRect(r.low, i)" rx="2" :style="{ fill: lowColor }" :fill-opacity="dimOf(r) ? 0.3 : 0.9" data-bar="low" />
          <rect v-bind="barRect(r.high, i)" rx="2" :style="{ fill: highColor }" :fill-opacity="dimOf(r) ? 0.3 : 0.9" data-bar="high" />
          <text
            v-for="side in endLabels(r)"
            :key="side.key"
            :x="side.x"
            :y="rowY(i) + ROW / 2"
            dy="0.35em"
            :text-anchor="side.anchor"
            font-size="10"
            :style="{ fill: chartTheme.textMuted }"
            aria-hidden="true"
            :data-end="side.key"
          >
            {{ side.text }}
          </text>
          <circle v-if="r.crossesTarget" :cx="M.l - 4" :cy="rowY(i) + 5" r="2.5" :style="{ fill: chartTheme.danger }" aria-hidden="true" />
        </g>

        <!-- 基準線與目標線 -->
        <g pointer-events="none" aria-hidden="true">
          <line :x1="bx" :x2="bx" :y1="M.t - 4" :y2="M.t + plotH" :style="{ stroke: chartTheme.text }" stroke-width="1.5" data-baseline />
          <text :x="bx" :y="M.t - 8" text-anchor="middle" font-size="10" font-weight="600" :style="{ fill: chartTheme.text }">{{ fmt(props.baseline) }}</text>
          <template v-if="targetOk">
            <line :x1="tx" :x2="tx" :y1="M.t - 4" :y2="M.t + plotH" :style="{ stroke: chartPalette.critical }" stroke-width="1.25" stroke-dasharray="5 3" data-target />
            <text :x="tx" :y="M.t - 8" :text-anchor="tx < bx ? 'end' : 'start'" font-size="10" :style="{ fill: chartTheme.danger }">{{ t.target(fmt(props.target as number)) }}</text>
          </template>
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
          <div class="font-semibold text-content-primary">{{ tooltipData.row.label }}</div>
          <div v-for="s in tooltipLines" :key="s.key" class="flex items-center gap-1.5 tabular-nums text-content-secondary">
            <span class="inline-block h-2 w-2 rounded-sm" :style="{ background: s.color }" />
            <span>{{ s.text }}</span>
          </div>
          <div class="tabular-nums text-content-secondary">{{ t.swing(withUnit(fmt(tooltipData.row.swing)), pct(tooltipData.row.share)) }}</div>
          <div v-if="tooltipData.row.crossesTarget" :style="{ color: chartTheme.danger }">{{ t.crossesRow }}</div>
        </div>
      </slot>
    </div>

    <button
      v-if="hiddenCount > 0 || expanded"
      type="button"
      class="tornado-link self-start text-xs"
      :aria-expanded="expanded"
      data-more
      @click="toggleExpanded"
    >
      {{ expanded ? t.collapse : t.more(hiddenCount, pct(1 - topShare(sorted, limitN))) }}
    </button>

    <div class="sr-only">
      <table>
        <caption>{{ t.tableCaption(props.title || t.title) }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.variable }}</th>
            <th scope="col">{{ lowName }}</th>
            <th scope="col">{{ highName }}</th>
            <th scope="col">{{ t.swingHeader }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in sorted" :key="r.index">
            <th scope="row">{{ r.label }}</th>
            <td>{{ fmt(r.low) }}</td>
            <td>{{ fmt(r.high) }}</td>
            <td>{{ fmt(r.swing) }}</td>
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
import { sortTornado, topShare, tornadoDomain, tornadoRows, type TornadoRow, type TornadoSort } from './utils/tornado'
import { useLocale } from '../shared/config'
import { clipText } from '../shared/textClip'

/**
 * TornadoChart —— 龍捲風圖（單因子敏感度分析）
 *
 * 每一列是一個輸入變數：把它單獨調到偏低、偏高（其他維持基準）時，結果落在哪裡。
 * 中間直線是基準結果，長條越長代表這個變數對結果影響越大；依擺幅由大到小排成上寬下窄的「龍捲風」。
 * 給 target（損益兩平、規格界限）時，標出單獨變動就可能讓結果越過目標的變數。
 */
export interface TornadoTooltip {
  row: TornadoRow
}
export interface TornadoChartProps {
  /** 每列一個變數，例如 { name: '單價', low: 820, high: 1260, lowInput: 95, highInput: 105 } */
  data: Record<string, unknown>[]
  /** 基準結果（所有變數都在基準值時） */
  baseline: number
  labelField?: string
  /** 變數偏低時的結果 */
  lowField?: string
  /** 變數偏高時的結果 */
  highField?: string
  /** 變數偏低、偏高時的輸入值（顯示用） */
  lowInputField?: string
  highInputField?: string
  /** 目標值（損益兩平、規格）；null 時不畫 */
  target?: number | null
  sort?: TornadoSort
  /** 只顯示前幾項，其餘收合（0 為全部顯示） */
  limit?: number
  /** 兩種輸入水準的名稱（圖例、提示） */
  lowLabel?: string
  highLabel?: string
  /** 選取的變數（資料列索引，v-model:selected） */
  selected?: number | null
  /** [偏低顏色, 偏高顏色] */
  colors?: [string, string] | null
  width?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  unit?: string
  valueFormat?: ((value: number) => string) | null
  enableTooltip?: boolean
  emptyText?: string
}

const props = withDefaults(defineProps<TornadoChartProps>(), {
  labelField: 'name',
  lowField: 'low',
  highField: 'high',
  lowInputField: '',
  highInputField: '',
  target: null,
  sort: 'swing',
  limit: 0,
  lowLabel: '',
  highLabel: '',
  selected: null,
  colors: null,
  width: 640,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  unit: '',
  valueFormat: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'row-hover', row: TornadoRow | null): void
  (e: 'row-click', row: TornadoRow): void
  (e: 'update:selected', index: number | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
const i18n = useLocale()
const t = computed(() => i18n.value.tornado)

// === 資料 ===
const targetOk = computed(() => typeof props.target === 'number' && Number.isFinite(props.target))
const rows = computed(() =>
  tornadoRows(props.data, {
    labelField: props.labelField,
    lowField: props.lowField,
    highField: props.highField,
    lowInputField: props.lowInputField,
    highInputField: props.highInputField,
    target: targetOk.value ? props.target : null,
  }),
)
const sorted = computed(() => sortTornado(rows.value, props.sort))
const crossCount = computed(() => rows.value.filter((r) => r.crossesTarget).length)
const topK = computed(() => Math.min(3, rows.value.length))

// 收合：只顯示前 limit 項（選取的項目在後面時一併顯示）
const expanded = ref(false)
const limitN = computed(() => (props.limit > 0 && !expanded.value ? Math.min(props.limit, sorted.value.length) : sorted.value.length))
const shown = computed(() => {
  const head = sorted.value.slice(0, limitN.value)
  const sel = sorted.value.find((r) => r.index === selIndex.value)
  return sel && !head.includes(sel) ? [...head, sel] : head
})
const hiddenCount = computed(() => sorted.value.length - limitN.value)
function toggleExpanded(): void {
  expanded.value = !expanded.value
  hoverPos.value = null
}

const lowColor = computed(() => props.colors?.[0] ?? chartPalette.categorical[0])
const highColor = computed(() => props.colors?.[1] ?? chartPalette.categorical[1])
const lowName = computed(() => props.lowLabel || t.value.lowLabel)
const highName = computed(() => props.highLabel || t.value.highLabel)

// === 文字 ===
const defaultFormat = d3.format(',~f')
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : defaultFormat(Number(v.toPrecision(4)))).replace(/^-/, '−')
const withUnit = (s: string) => (!props.unit ? s : props.unit === '%' ? `${s}%` : `${s} ${props.unit}`)
const pct = (v: number) => `${Number((v * 100).toPrecision(3))}%`
const signedDelta = (v: number) => (v > 0 ? `+${fmt(v)}` : v < 0 ? fmt(v) : '±0')

// === 版面 ===
const ROW = 28
const svgWidth = computed(() => Math.max(effectiveWidth.value, 300))
const M = computed(() => {
  const widest = Math.max(40, ...rows.value.map((r) => estimateTextWidth(r.label, 11)))
  return { l: Math.min(Math.round(svgWidth.value * 0.32), Math.max(60, widest + 16)), r: 16, t: 22, b: props.unit ? 36 : 24 }
})
const plotW = computed(() => Math.max(40, svgWidth.value - M.value.l - M.value.r))
const plotH = computed(() => Math.max(1, shown.value.length) * ROW)
const svgHeight = computed(() => M.value.t + plotH.value + M.value.b)
const rowY = (i: number) => M.value.t + i * ROW
const xs = computed(() =>
  d3
    .scaleLinear()
    .domain(tornadoDomain(rows.value, props.baseline, targetOk.value ? (props.target as number) : null))
    .range([M.value.l, M.value.l + plotW.value])
    .nice(),
)
const bx = computed(() => xs.value(props.baseline))
const tx = computed(() => (targetOk.value ? xs.value(props.target as number) : 0))
const xTicks = computed(() => {
  const n = Math.max(2, Math.floor(plotW.value / 80))
  return xs.value.ticks(n).map((v) => ({ v, x: xs.value(v), label: fmt(v) }))
})
/** 從基準到某個結果的長條；兩段同側時窄的那段疊在上面 */
function barRect(v: number, i: number) {
  const x0 = Math.min(bx.value, xs.value(v))
  return { x: x0, y: rowY(i) + 5, width: Math.max(1, Math.abs(xs.value(v) - bx.value)), height: ROW - 10 }
}
/** 兩端數值：放在長條外側；同側時只標較遠的那端 */
function endLabels(r: TornadoRow) {
  const out: { key: string; x: number; anchor: 'start' | 'end'; text: string }[] = []
  const left = r.min
  const right = r.max
  if (left < props.baseline) out.push({ key: 'min', x: xs.value(left) - 4, anchor: 'end', text: fmt(left) })
  if (right > props.baseline) out.push({ key: 'max', x: xs.value(right) + 4, anchor: 'start', text: fmt(right) })
  return out
}

// === 選取 ===
const selState = ref<number | null>(props.selected)
watch(
  () => props.selected,
  (v) => {
    selState.value = v
  },
)
const selIndex = computed(() => (selState.value !== null && rows.value.some((r) => r.index === selState.value) ? selState.value : null))
const selectedRow = computed(() => rows.value.find((r) => r.index === selIndex.value) ?? null)
const dimOf = (r: TornadoRow) => selIndex.value !== null && r.index !== selIndex.value
function setSelected(index: number | null): void {
  selState.value = index
  emit('update:selected', index)
  const r = rows.value.find((x) => x.index === index)
  liveText.value = r ? t.value.selected(r.label) : t.value.cleared
}
function clickRow(r: TornadoRow): void {
  emit('row-click', r)
  setSelected(selIndex.value === r.index ? null : r.index)
}

// === 游標 ===
const hoverPos = ref<number | null>(null)
const liveText = ref('')
const hoverRow = computed(() => (hoverPos.value === null ? null : shown.value[hoverPos.value] ?? null))
const tooltipVisible = computed(() => hoverRow.value !== null)
const tooltipData = computed<TornadoTooltip | null>(() => (hoverRow.value ? { row: hoverRow.value } : null))
function sidePart(name: string, input: string, out: number): string {
  return t.value.sideText(input ? t.value.inputAt(name, input) : name, withUnit(fmt(out)), signedDelta(out - props.baseline))
}
const tooltipLines = computed(() => {
  const r = hoverRow.value
  if (!r) return []
  return [
    { key: 'low', color: lowColor.value, text: sidePart(lowName.value, r.lowInput, r.low) },
    { key: 'high', color: highColor.value, text: sidePart(highName.value, r.highInput, r.high) },
  ]
})
const tooltipStyle = computed(() => {
  const r = hoverRow.value
  if (!r || hoverPos.value === null) return {}
  return tooltipPlacement(xs.value(r.max), rowY(hoverPos.value) + ROW, svgWidth.value, svgHeight.value, 230, r.crossesTarget ? 96 : 78)
})
function rowText(r: TornadoRow): string {
  return t.value.rowText(r.label, sidePart(lowName.value, r.lowInput, r.low), sidePart(highName.value, r.highInput, r.high), t.value.swing(withUnit(fmt(r.swing)), pct(r.share)))
}
function showRow(i: number): void {
  if (hoverPos.value === i) return
  hoverPos.value = i
  const r = shown.value[i]
  if (!r) return
  liveText.value = rowText(r)
  emit('row-hover', r)
}
function clearHover(): void {
  if (hoverPos.value === null) return
  hoverPos.value = null
  emit('row-hover', null)
}
watch(
  () => shown.value.map((r) => r.index).join(','),
  () => {
    hoverPos.value = null
  },
)

// === 鍵盤 ===
function onKeydown(event: KeyboardEvent): void {
  const n = shown.value.length
  if (!n) return
  const k = event.key
  if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Home' || k === 'End') {
    event.preventDefault()
    const cur = hoverPos.value
    let i: number
    if (k === 'Home') i = 0
    else if (k === 'End') i = n - 1
    else if (cur === null) i = k === 'ArrowDown' ? 0 : n - 1
    else i = Math.min(n - 1, Math.max(0, cur + (k === 'ArrowDown' ? 1 : -1)))
    showRow(i)
    return
  }
  if ((k === 'Enter' || k === ' ') && hoverRow.value) {
    event.preventDefault()
    clickRow(hoverRow.value)
    return
  }
  if (k === 'Escape') {
    if (hoverPos.value !== null) clearHover()
    else if (selIndex.value !== null) setSelected(null)
    else if (expanded.value) toggleExpanded()
  }
}

const ariaLabel = computed(() => {
  const name = props.title || t.value.title
  const top = sorted.value[0]
  const topPart = top ? `${t.value.separator}${t.value.topItem(top.label, pct(top.share))}` : ''
  const cross = targetOk.value ? `${t.value.separator}${t.value.crosses(crossCount.value, withUnit(fmt(props.target as number)))}` : ''
  return `${t.value.summary(name, rows.value.length, withUnit(fmt(props.baseline)))}${topPart}${cross}${t.value.keyHint}`
})

defineExpose({
  /** 依擺幅排序後的列 */
  rows: () => sorted.value,
  /** 目前畫出來的列（收合時只有前幾項） */
  visibleRows: () => shown.value,
})
</script>

<style scoped>
.tornado-svg {
  overflow: visible;
  outline: none;
}

.tornado-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

.tornado-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

.tornado-link:hover {
  text-decoration: underline;
}

.tornado-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
}
</style>
