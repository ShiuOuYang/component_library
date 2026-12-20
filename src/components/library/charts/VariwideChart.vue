<template>
  <div ref="containerRef" class="variwide-chart flex flex-col gap-2" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="largest" data-largest>{{ t.largest(areaName, catText(largest.key), pct(largest.areaShare)) }}</span>
      <span v-if="aboveCount !== null" class="tabular-nums" data-above-count :style="{ color: aboveCount ? chartPalette.critical : undefined }">{{ t.aboveCount(aboveCount, pct(aboveWeightShare)) }}</span>
      <!-- 參考線與平均線的圖例（長條佔滿整個寬度，線上寫字一定會壓到長條） -->
      <span v-if="refY !== null" class="inline-flex items-center gap-1 tabular-nums" data-reference-label>
        <svg width="16" height="6" aria-hidden="true"><line x1="0" x2="16" y1="3" y2="3" :style="{ stroke: chartPalette.critical }" stroke-width="1.5" stroke-dasharray="5 3" /></svg>{{ refText }}
      </span>
      <span v-if="meanY !== null" class="inline-flex items-center gap-1 tabular-nums" data-mean-label>
        <svg width="16" height="6" aria-hidden="true"><line x1="0" x2="16" y1="3" y2="3" :style="{ stroke: chartTheme.text }" stroke-opacity="0.6" stroke-dasharray="2 3" /></svg>{{ t.mean(withUnit(fmt(layout.weightedMean ?? 0))) }}
      </span>
      <span v-if="selBar" class="inline-flex items-center gap-1" data-selected-text>
        {{ t.selected(catText(selBar.key)) }}
        <button
          type="button"
          class="rounded px-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          data-clear-selection
          @click="setSelected(null)"
        >{{ t.clear }}</button>
      </span>
    </div>

    <p v-if="!bars.length" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <div v-else class="relative">
      <svg
        :width="svgWidth"
        :height="svgHeight"
        class="vw-svg block"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="clearHover"
        @mouseleave="clearHover"
      >
        <!-- 數值軸與格線 -->
        <g aria-hidden="true">
          <g v-for="tk in yTicks" :key="tk.v">
            <line :x1="M.l" :x2="M.l + plotW" :y1="tk.y" :y2="tk.y" :style="{ stroke: tk.v === 0 ? chartTheme.axis : chartTheme.grid }" stroke-width="1" shape-rendering="crispEdges" />
            <text :x="M.l - 6" :y="tk.y" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }" data-y-tick>{{ tk.label }}</text>
          </g>
          <text v-if="props.valueLabel" :x="M.l" :y="10" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ props.valueLabel }}</text>
          <text :x="M.l + plotW" :y="svgHeight - 4" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }" data-width-note>{{ t.widthNote(weightName) }}</text>
        </g>

        <!-- 長條：寬度 = 量、高度 = 比率 -->
        <g
          v-for="(bv, i) in barViews"
          :key="bv.bar.key"
          class="cursor-pointer"
          :data-bar="bv.bar.key"
          :data-selected="bv.selected ? '' : undefined"
          @mouseenter="show(i)"
          @click="toggleSelect(i)"
        >
          <rect :x="bv.x" :y="M.t" :width="bv.w" :height="plotH" :style="{ fill: cur === i ? chartTheme.surfaceMuted : 'transparent' }" data-col-hit />
          <rect
            :x="bv.x + gapHalf"
            :y="bv.y"
            :width="Math.max(1, bv.w - gapHalf * 2)"
            :height="Math.max(bv.h, 0.5)"
            :style="{ fill: bv.color, opacity: bv.dim ? 0.3 : 0.9, stroke: cur === i || bv.selected ? chartTheme.text : 'none' }"
            :stroke-width="cur === i || bv.selected ? 1.5 : 0"
            data-bar-rect
          />
          <text
            v-if="bv.valueText"
            :x="bv.x + bv.w / 2"
            :y="bv.bar.value >= 0 ? bv.y - 4 : bv.y + bv.h + 11"
            text-anchor="middle"
            font-size="10"
            :style="{ fill: chartTheme.text, opacity: bv.dim ? 0.4 : 1 }"
            data-value-label
          >{{ bv.valueText }}</text>
          <text
            v-if="bv.label"
            :x="bv.x + bv.w / 2"
            :y="M.t + plotH + 13"
            text-anchor="middle"
            font-size="10"
            :font-weight="cur === i || bv.selected ? 600 : 400"
            :style="{ fill: chartTheme.text }"
            data-x-label
          >{{ bv.label }}</text>
        </g>

        <!-- 參考線、加權平均 -->
        <g v-if="refY !== null" aria-hidden="true" data-reference>
          <line :x1="M.l" :x2="M.l + plotW" :y1="refY" :y2="refY" :style="{ stroke: chartPalette.critical }" stroke-width="1.5" stroke-dasharray="5 3" />
        </g>
        <g v-if="meanY !== null" aria-hidden="true" data-mean>
          <line :x1="M.l" :x2="M.l + plotW" :y1="meanY" :y2="meanY" :style="{ stroke: chartTheme.text }" stroke-opacity="0.6" stroke-width="1.25" stroke-dasharray="2 3" />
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
          <div class="mb-0.5 font-medium text-content-primary">{{ catText(tooltipData.key) }}</div>
          <div class="flex gap-3 tabular-nums text-content-secondary">
            <span>{{ valueName }}</span><span class="ml-auto font-semibold text-content-primary">{{ withUnit(fmt(tooltipData.value)) }}</span>
          </div>
          <div class="flex gap-3 tabular-nums text-content-secondary">
            <span>{{ weightName }}</span><span class="ml-auto">{{ t.withShare(withWeightUnit(weightFmt(tooltipData.weight)), pct(tooltipData.weightShare)) }}</span>
          </div>
          <div class="flex gap-3 tabular-nums text-content-secondary">
            <span>{{ areaName }}</span><span class="ml-auto">{{ t.withShare(areaFmt(tooltipData.area), pct(tooltipData.areaShare)) }}</span>
          </div>
          <div v-if="tooltipVsRef" class="tabular-nums" :style="{ color: tooltipVsRef.above ? chartPalette.critical : chartPalette.good }">{{ tooltipVsRef.text }}</div>
        </div>
      </slot>
    </div>

    <div class="sr-only">
      <table>
        <caption>{{ t.tableCaption(props.title || t.title) }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ props.categoryLabel || t.category }}</th>
            <th scope="col">{{ valueName }}</th>
            <th scope="col">{{ weightName }}</th>
            <th scope="col">{{ areaName }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="b in bars" :key="b.key">
            <th scope="row">{{ catText(b.key) }}</th>
            <td>{{ withUnit(fmt(b.value)) }}</td>
            <td>{{ withWeightUnit(weightFmt(b.weight)) }}</td>
            <td>{{ t.withShare(areaFmt(b.area), pct(b.areaShare)) }}</td>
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
import { largestArea, variwideDomain, variwideLayout, type VariwideBar, type VariwideSort } from './utils/variwide'
import { useLocale } from '../shared/config'
import { clipText } from '../shared/textClip'

/**
 * VariwideChart —— 寬度可變長條圖
 *
 * 高度是比率（不良率、單位成本、停機率），寬度是量（產量、工時、台數），面積就是實際影響（不良數、總成本）。
 * 一張圖同時看出「誰的比率高」與「誰的量大」：又高又寬的那條才是最該先處理的。
 *
 * - 可畫參考線（目標），高於目標的長條改用警示色，標題列顯示超標項目數與佔總量的比例
 * - 可畫加權平均線（整體比率）；可依比率、量或面積排序
 * - 滑過一欄：打底並顯示提示框（比率、量與佔比、面積與佔比、與目標的差距）
 * - 點一下選取（v-model:selected）；鍵盤：Tab 進入後 ← → 移動、Home / End、Enter 選取、Esc 關閉
 * - 附隱藏的完整資料表給螢幕閱讀器
 */

export interface VariwideChartProps {
  /** 每筆一條，例如 { product: 'A', rate: 1.8, output: 12000 } */
  data: Record<string, unknown>[]
  categoryField?: string
  /** 高度欄位（比率） */
  valueField?: string
  /** 寬度欄位（量；必須是正數） */
  weightField?: string
  sort?: VariwideSort
  /** 參考線（目標）；高於目標的長條改用警示色 */
  reference?: number | null
  referenceLabel?: string
  /** 畫加權平均線 */
  showMean?: boolean
  /** 在長條上方寫數值（放得下時） */
  showValues?: boolean
  /** 長條顏色（未超標時） */
  color?: string
  /** 長條間隔（px） */
  gap?: number
  /** 選取的類別（可 v-model:selected） */
  selected?: string | null
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  categoryLabel?: string
  /** 高度的名稱（例如「不良率」） */
  valueLabel?: string
  /** 寬度的名稱（例如「產量」） */
  weightLabel?: string
  /** 面積的名稱（例如「不良數」） */
  areaLabel?: string
  unit?: string
  weightUnit?: string
  valueFormat?: ((value: number) => string) | null
  weightFormat?: ((value: number) => string) | null
  /** 面積的格式；不給時用千分位整數 */
  areaFormat?: ((value: number) => string) | null
  categoryFormat?: ((category: string) => string) | null
  enableTooltip?: boolean
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.variwide)

const props = withDefaults(defineProps<VariwideChartProps>(), {
  categoryField: 'category',
  valueField: 'value',
  weightField: 'weight',
  sort: 'none',
  reference: null,
  referenceLabel: '',
  showMean: false,
  showValues: true,
  color: undefined,
  gap: 2,
  selected: null,
  width: 640,
  height: 320,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  categoryLabel: '',
  valueLabel: '',
  weightLabel: '',
  areaLabel: '',
  unit: '',
  weightUnit: '',
  valueFormat: null,
  weightFormat: null,
  areaFormat: null,
  categoryFormat: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'bar-click', bar: VariwideBar): void
  (e: 'bar-hover', bar: VariwideBar | null): void
  (e: 'update:selected', category: string | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))

// === 資料 ===
const layout = computed(() =>
  variwideLayout(props.data, { categoryField: props.categoryField, valueField: props.valueField, weightField: props.weightField, sort: props.sort }),
)
const bars = computed(() => layout.value.bars)
const largest = computed(() => (bars.value.length > 1 ? largestArea(bars.value) : null))
const hasRef = computed(() => props.reference !== null && Number.isFinite(props.reference))
const isAbove = (b: VariwideBar) => hasRef.value && b.value > (props.reference as number)
const aboveCount = computed(() => (hasRef.value ? bars.value.filter(isAbove).length : null))
const aboveWeightShare = computed(() => bars.value.filter(isAbove).reduce((s, b) => s + b.weightShare, 0))

// === 文字 ===
const defaultFormat = d3.format(',~f')
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : defaultFormat(Number(v.toPrecision(6))))
const weightFmt = (v: number) => (props.weightFormat ? props.weightFormat(v) : defaultFormat(Number(v.toPrecision(6))))
const areaFmt = (v: number) => (props.areaFormat ? props.areaFormat(v) : d3.format(',.0f')(v))
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
const withWeightUnit = (s: string) => (props.weightUnit ? `${s} ${props.weightUnit}` : s)
const pct = (v: number) => d3.format('.1%')(v)
const catText = (c: string) => (props.categoryFormat ? props.categoryFormat(c) : c)
const valueName = computed(() => props.valueLabel || t.value.value)
const weightName = computed(() => props.weightLabel || t.value.weight)
const areaName = computed(() => props.areaLabel || t.value.area)

// === 版面 ===
const svgWidth = computed(() => Math.max(240, effectiveWidth.value))
const svgHeight = computed(() => Math.max(160, props.height))
const yScaleRaw = computed(() => d3.scaleLinear().domain(variwideDomain(bars.value, [props.reference])).nice(5))
const tickFormat = (v: number) => (props.valueFormat ? props.valueFormat(v) : d3.format('~s')(v).replace('G', 'B'))
const M = computed(() => {
  const w = d3.max(yScaleRaw.value.ticks(5), (v) => estimateTextWidth(tickFormat(v), 10)) ?? 20
  return { l: Math.ceil(w) + 10, r: 10, t: 18, b: 34 }
})
const plotW = computed(() => Math.max(10, svgWidth.value - M.value.l - M.value.r))
const plotH = computed(() => Math.max(10, svgHeight.value - M.value.t - M.value.b))
const yScale = computed(() => yScaleRaw.value.copy().range([M.value.t + plotH.value, M.value.t]))
const yTicks = computed(() => yScale.value.ticks(5).map((v) => ({ v, y: Math.round(yScale.value(v)) + 0.5, label: tickFormat(v) })))
const gapHalf = computed(() => Math.max(0, props.gap) / 2)
const refY = computed(() => (hasRef.value ? yScale.value(props.reference as number) : null))
const refText = computed(() => {
  const v = withUnit(fmt(props.reference ?? 0))
  return props.referenceLabel ? `${props.referenceLabel} ${v}` : v
})
const meanY = computed(() => (props.showMean && layout.value.weightedMean !== null ? yScale.value(layout.value.weightedMean) : null))

// === 互動狀態 ===
const active = ref<number | null>(null)
const tooltipVisible = ref(false)
const liveText = ref('')
const cur = computed(() => (tooltipVisible.value ? active.value : null))
const selBar = computed(() => (props.selected === null ? null : (bars.value.find((b) => b.key === String(props.selected)) ?? null)))

const barViews = computed(() => {
  const y = yScale.value
  const y0 = y(0)
  const base = props.color ?? chartPalette.primary
  return bars.value.map((bar, i) => {
    const x = M.value.l + bar.x0 * plotW.value
    const w = Math.max(1, bar.weightShare * plotW.value)
    const yv = y(bar.value)
    const name = catText(bar.key)
    const value = withUnit(fmt(bar.value))
    const selected = !!selBar.value && selBar.value.key === bar.key
    return {
      bar,
      x,
      w,
      y: Math.min(yv, y0),
      h: Math.abs(y0 - yv),
      color: isAbove(bar) ? chartPalette.critical : base,
      selected,
      dim: !!selBar.value && !selected && cur.value !== i,
      label: w >= 14 ? clipText(name, w - 4, { min: 1 }) : '',
      valueText: props.showValues && estimateTextWidth(value, 10) + 4 <= w ? value : '',
    }
  })
})

const tooltipData = computed(() => (cur.value === null ? null : (bars.value[cur.value] ?? null)))
const tooltipVsRef = computed(() => {
  const b = tooltipData.value
  if (!b || !hasRef.value) return null
  const d = b.value - (props.reference as number)
  const sign = d > 0 ? '+' : d < 0 ? '−' : ''
  return { above: d > 0, text: t.value.vsReference(props.referenceLabel || t.value.reference, `${sign}${withUnit(fmt(Math.abs(d)))}`) }
})
const tooltipStyle = computed(() => {
  if (cur.value === null) return {}
  const bv = barViews.value[cur.value]
  if (!bv) return {}
  return tooltipPlacement(bv.x + bv.w / 2, bv.y, svgWidth.value, svgHeight.value, 200, 110)
})

function show(i: number): void {
  const b = bars.value[i]
  if (!b) return
  if (active.value === i && tooltipVisible.value) return
  active.value = i
  tooltipVisible.value = true
  liveText.value = t.value.barText(catText(b.key), withUnit(fmt(b.value)), withWeightUnit(weightFmt(b.weight)), pct(b.areaShare))
  emit('bar-hover', b)
}
function clearHover(): void {
  if (!tooltipVisible.value) return
  tooltipVisible.value = false
  emit('bar-hover', null)
}
watch(bars, (l) => {
  if (active.value !== null && !l[active.value]) {
    clearHover()
    active.value = null
  }
})

function setSelected(c: string | null): void {
  emit('update:selected', c)
  if (c === null) liveText.value = t.value.cleared
}
function toggleSelect(i: number): void {
  const b = bars.value[i]
  if (!b) return
  emit('bar-click', b)
  const was = selBar.value?.key === b.key
  emit('update:selected', was ? null : b.key)
  liveText.value = `${catText(b.key)}${t.value.separator}${was ? t.value.unselected : t.value.isSelected}`
}

function onKeydown(event: KeyboardEvent): void {
  const n = bars.value.length
  if (!n) return
  const k = event.key
  if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Home' || k === 'End') {
    event.preventDefault()
    if (cur.value === null) {
      const s = selBar.value ? bars.value.findIndex((b) => b.key === selBar.value!.key) : -1
      show(s >= 0 ? s : k === 'End' ? n - 1 : 0)
      return
    }
    const next = k === 'Home' ? 0 : k === 'End' ? n - 1 : Math.min(n - 1, Math.max(0, cur.value + (k === 'ArrowLeft' ? -1 : 1)))
    show(next)
    return
  }
  if ((k === 'Enter' || k === ' ') && cur.value !== null) {
    event.preventDefault()
    toggleSelect(cur.value)
    return
  }
  if (k === 'Escape') clearHover()
}

const ariaLabel = computed(() => {
  const name = props.title || t.value.title
  const l = largest.value
  return `${t.value.summary(name, bars.value.length, valueName.value, weightName.value, l ? catText(l.key) : '', l ? pct(l.areaShare) : '')}${t.value.keyHint}`
})

defineExpose({
  /** 版面（含寬度起訖、面積與佔比） */
  bars: () => bars.value,
  /** 加權平均 */
  weightedMean: () => layout.value.weightedMean,
})
</script>

<style scoped>
.vw-svg {
  overflow: visible;
  outline: none;
}

.vw-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}
</style>
