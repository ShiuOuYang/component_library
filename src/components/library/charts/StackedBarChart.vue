<template>
  <div ref="containerRef" class="stacked-bar-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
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

    <!-- 比較兩個類別：各系列的變化 -->
    <div v-if="(props.comparable && layout.length > 1) || comparison" class="flex flex-wrap items-center gap-2 text-xs text-content-secondary" :data-export-ignore="comparison ? undefined : ''" data-compare>
      <template v-if="props.comparable">
        <select :value="compareDraft[0]" v-controlled :class="selectCls" :aria-label="t.compareFrom" data-compare-from @change="pickCompare(0, ($event.target as HTMLSelectElement).value)">
          <option value="">{{ t.compareNone }}</option>
          <option v-for="c in layout" :key="c.index" :value="c.key">{{ catText(c.key) }}</option>
        </select>
        <span aria-hidden="true">→</span>
        <select :value="compareDraft[1]" v-controlled :class="selectCls" :aria-label="t.compareTo" data-compare-to @change="pickCompare(1, ($event.target as HTMLSelectElement).value)">
          <option value="">{{ t.compareNone }}</option>
          <option v-for="c in layout" :key="c.index" :value="c.key">{{ catText(c.key) }}</option>
        </select>
      </template>
      <template v-if="comparison">
        <span class="font-medium tabular-nums text-content-primary" data-compare-total>{{ compareTitle }}</span>
        <button v-if="props.comparable" type="button" class="sb-link touch-target" data-export-ignore data-clear-compare @click="setCompare(null)">{{ t.clearCompare }}</button>
        <ul class="flex basis-full flex-wrap gap-1.5">
          <li v-for="d in comparison.items" :key="d.series" class="inline-flex items-center gap-1.5 rounded-full border border-stroke-light px-2 py-0.5 tabular-nums text-content-secondary" :data-compare-item="d.series">
            <span class="inline-block h-2 w-2 rounded-sm" :style="{ background: colorOf(d.seriesIndex) }" aria-hidden="true" />{{ d.label }}
            <span class="font-medium text-content-primary">{{ diffText(d) }}</span>
          </li>
        </ul>
      </template>
    </div>

    <!-- 圖例：點擊隱藏 / 顯示系列，滑過強調該系列 -->
    <ul v-if="allSeries.length > 1" class="flex flex-wrap gap-x-1 gap-y-1 text-xs pointer-coarse:gap-y-2" :aria-label="t.legend" data-legend>
      <li v-for="s in legend" :key="s.key">
        <button
          type="button"
          class="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
          :class="s.hidden ? 'text-content-tertiary line-through' : 'text-content-secondary'"
          :aria-pressed="!s.hidden"
          :data-series="s.key"
          @click="toggleSeries(s.key)"
          @mouseenter="legendHover = s.hidden ? null : s.key"
          @mouseleave="legendHover = null"
          @focus="legendHover = s.hidden ? null : s.key"
          @blur="legendHover = null"
        >
          <span class="inline-block h-2.5 w-2.5 rounded-sm" :style="{ background: s.hidden ? 'transparent' : s.color, border: `1.5px solid ${s.color}` }" aria-hidden="true" />{{ s.label }}
          <span v-if="!s.hidden && modeLocal !== 'percent'" class="tabular-nums text-content-tertiary">{{ fmt(s.total) }}</span>
        </button>
      </li>
    </ul>

    <p v-if="empty" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <div v-else class="relative">
      <svg
        :width="svgWidth"
        :height="svgHeight"
        class="sb-svg block"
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
          <text v-if="props.yLabel" :x="M.l" :y="10" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ props.yLabel }}</text>
        </g>

        <!-- 類別：滑過整欄打底 -->
        <g v-for="(c, ci) in cols" :key="c.cat.key" :data-category="c.cat.key" :data-faded="c.faded ? '' : undefined" :style="{ opacity: c.faded ? 0.35 : 1 }">
          <rect
            :x="c.x - bandPad / 2"
            :y="M.t"
            :width="c.w + bandPad"
            :height="plotH"
            :style="{ fill: cur && cur.c === ci ? chartTheme.surfaceMuted : 'transparent' }"
            data-col-hit
            @mouseenter="onColEnter(ci)"
          />
          <rect
            v-for="(sg, si) in c.segs"
            :key="sg.seg.series"
            :x="sg.x"
            :y="sg.y"
            :width="sg.w"
            :height="sg.h"
            :rx="sg.round ? 2 : 0"
            class="cursor-pointer"
            :style="{ fill: sg.color, opacity: sg.dim ? 0.25 : 1, stroke: sg.strong ? chartTheme.text : chartTheme.surface }"
            :stroke-width="sg.strong ? 1.5 : modeLocal === 'grouped' ? 0 : 0.75"
            :data-segment="sg.seg.series"
            :data-value="sg.seg.value"
            :data-selected="sg.selected ? '' : undefined"
            @mouseenter="show(ci, si)"
            @click="toggleSelect(ci, si)"
          />
          <text
            v-if="c.totalLabel"
            :x="c.x + c.w / 2"
            :y="c.totalY - 4"
            text-anchor="middle"
            font-size="10"
            :font-weight="cur && cur.c === ci ? 600 : 400"
            :style="{ fill: chartTheme.text }"
            aria-hidden="true"
            data-total-label
          >{{ c.totalLabel }}</text>
        </g>
        <g aria-hidden="true">
          <text
            v-for="lb in xLabels"
            :key="lb.i"
            :x="lb.x"
            :y="M.t + plotH + 14"
            text-anchor="middle"
            font-size="10"
            :font-weight="lb.strong ? 600 : 400"
            :style="{ fill: lb.strong ? chartTheme.text : chartTheme.textMuted, opacity: cols[lb.i]?.faded ? 0.35 : 1 }"
            data-x-label
          ><title v-if="lb.full">{{ lb.full }}</title>{{ lb.label }}</text>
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
          <div class="mb-0.5 font-medium text-content-primary">{{ catText(tooltipData.category) }}</div>
          <div
            v-for="row in tooltipRows"
            :key="row.series"
            class="flex items-center gap-1.5 tabular-nums"
            :class="row.series === tooltipData.series ? 'font-semibold text-content-primary' : 'text-content-secondary'"
          >
            <span class="inline-block h-2 w-2 rounded-sm" :style="{ background: row.color }" aria-hidden="true" />
            <span>{{ row.label }}</span>
            <span class="ml-auto pl-3">{{ withUnit(fmt(row.value)) }}<template v-if="modeLocal !== 'grouped'">{{ t.share(pct(row.share)) }}</template></span>
          </div>
          <div v-if="tooltipRows.length > 1" class="mt-0.5 flex border-t border-stroke-light pt-0.5 tabular-nums text-content-primary">
            <span>{{ t.total }}</span><span class="ml-auto pl-3">{{ withUnit(fmt(tooltipData.total)) }}</span>
          </div>
        </div>
      </slot>
    </div>
    <p v-if="selSeg" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-selected-text>
      {{ t.selected(catText(selSeg.category), selSeg.label) }}
      <button
        type="button"
        class="rounded px-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        data-export-ignore data-clear-selection
        @click="setSelected(null)"
      >{{ t.clear }}</button>
      <button
        v-if="props.rebaseable && modeLocal !== 'grouped' && visibleSeries.length > 1 && visibleSeries[0].key !== selSeg.series"
        type="button"
        class="sb-link touch-target"
        data-export-ignore
        data-to-base
        @click="setBase(selSeg.series)"
      >{{ t.toBase }}</button>
    </p>
    <p v-if="props.rebaseable && baseShown" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-base-text>
      {{ t.baseText(baseShown) }}
      <button type="button" class="sb-link touch-target" data-export-ignore data-reset-base @click="setBase(null)">{{ t.resetBase }}</button>
    </p>

    <ChartHiddenTable>
      <table>
        <caption>{{ t.tableCaption(props.title || t.title) }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ props.categoryLabel || t.category }}</th>
            <th v-for="s in visibleSeries" :key="s.key" scope="col">{{ s.label }}</th>
            <th scope="col">{{ t.total }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in layout" :key="c.key">
            <th scope="row">{{ catText(c.key) }}</th>
            <td v-for="sg in c.segments" :key="sg.series">{{ withUnit(fmt(sg.value)) }}</td>
            <td>{{ withUnit(fmt(c.total)) }}</td>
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
import { useFrameHeight } from './composables/useFrameHeight'
import { useItemCursor } from './composables/useItemCursor'
import { useKeepFocus } from './composables/useKeepFocus'
import { useHoverKey } from './composables/usePresent'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { pointTicks, strongTicks } from './utils/axisLabels'
import { estimateTextWidth } from './utils/chartText'
import {
  baseFirst,
  inferSeries,
  seriesTotals,
  stackCompare,
  stackDomain,
  stackLayout,
  stackStep,
  type StackedBarMode,
  type StackedDiff,
  type StackedSeries,
  type StackMove,
} from './utils/stackedBar'
import { countTicks, numberText, ticksFormat } from './utils/numberText'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { vControlled } from '../shared/controlled'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * StackedBarChart —— 堆疊長條圖（直立）
 *
 * 一個類別一根長條，系列往上疊：每天各不良類別的件數、各線各班的產量、各月各成本項目。
 * 同一份資料可切換三種模式：stacked（看合計與組成）、percent（看組成比例）、grouped（並排比較各系列）。
 *
 * - 圖例點擊隱藏 / 顯示系列（v-model:hidden-series），滑過圖例強調該系列
 * - 滑過任一段：整欄打底，tooltip 列出該類別所有系列（滑到的那段加粗）與合計
 * - 點一段選取（v-model:selected）；鍵盤：Tab 進入後 ← → 換類別、↑ ↓ 換系列、Home / End、Enter 選取、Esc 關閉
 * - 類別太多時 x 軸標籤隔幾個寫一個；合計標籤放得下才畫
 * - mode-switchable：標題列切換三種模式（v-model:mode）
 * - rebaseable：選取一段後可把那個系列移到最底層（v-model:base-series），各類別都從 0 開始才好比較
 * - 比較兩個類別（v-model:compare、comparable）：列出各系列增減多少，看合計的變化來自哪裡
 * - 附隱藏的完整資料表給螢幕閱讀器
 */

export interface StackedBarSelection {
  category: string
  series: string
}

export interface StackedBarSegmentEvent extends StackedBarSelection {
  label: string
  value: number
  /** 占該類別（可見系列）正值合計的比例 */
  share: number
  total: number
  datum: Record<string, unknown>
}

export interface StackedBarChartProps {
  /** 一列一個類別，例如 { day: '12/1', 空焊: 12, 短路: 4 } */
  data: Record<string, unknown>[]
  /** 類別欄位 */
  categoryField?: string
  /** 系列（欄位、名稱、顏色）；不給時取類別欄位以外的數值欄位 */
  series?: StackedSeries[]
  /** 顯示方式（v-model:mode） */
  mode?: StackedBarMode
  /** 標題列顯示模式切換 */
  modeSwitchable?: boolean
  /** 排在最底層的系列 key（v-model:base-series） */
  baseSeries?: string | null
  /** 選取一段後，可把那個系列移到最底層 */
  rebaseable?: boolean
  /** 比較的兩個類別 [起點, 終點]（v-model:compare） */
  compare?: [string, string] | null
  /** 顯示選擇比較類別的選單 */
  comparable?: boolean
  /** 隱藏的系列（可 v-model:hidden-series） */
  hiddenSeries?: string[]
  sort?: 'none' | 'total-desc'
  /** stacked 模式在長條上方標合計 */
  showTotals?: boolean
  /** 選取的一段（可 v-model:selected） */
  selected?: StackedBarSelection | null
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  /** 類別的名稱（資料表表頭用） */
  categoryLabel?: string
  /** 數值軸名稱（畫在左上角） */
  yLabel?: string
  unit?: string
  valueFormat?: ((value: number) => string) | null
  categoryFormat?: ((category: string) => string) | null
  enableTooltip?: boolean
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.stackedBar)

const props = withDefaults(defineProps<StackedBarChartProps>(), {
  categoryField: 'category',
  series: () => [],
  mode: 'stacked',
  modeSwitchable: false,
  baseSeries: null,
  rebaseable: false,
  compare: null,
  comparable: false,
  hiddenSeries: () => [],
  sort: 'none',
  showTotals: true,
  selected: null,
  width: 640,
  height: 320,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  categoryLabel: '',
  yLabel: '',
  unit: '',
  valueFormat: null,
  categoryFormat: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'segment-click', seg: StackedBarSegmentEvent): void
  (e: 'segment-hover', seg: StackedBarSegmentEvent | null): void
  (e: 'update:selected', sel: StackedBarSelection | null): void
  (e: 'update:hiddenSeries', keys: string[]): void
  (e: 'update:mode', mode: StackedBarMode): void
  (e: 'update:baseSeries', series: string | null): void
  (e: 'update:compare', compare: [string, string] | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()
/** 目前隱藏的系列；沒綁 v-model:hidden-series 時自己記著 */
const hiddenKeys = useOwnValue<string[]>(() => props.hiddenSeries, (v) => emit('update:hiddenSeries', v), 'hiddenSeries')
/** 目前選取的；沒綁 v-model:selected 時自己記著 */
const picked = useOwnValue<StackedBarSelection | null>(() => props.selected, (v) => emit('update:selected', v), 'selected')

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, {
  clear: () => {
    clearHover()
    legendHover.value = null
  },
  marks: '[data-col-hit], [data-segment]',
})

// === 顯示方式與最底層的系列 ===
const modeLocal = ref<StackedBarMode>(props.mode)
watch(
  () => props.mode,
  (v) => (modeLocal.value = v),
)
const modeOptions = computed<{ value: StackedBarMode; label: string }[]>(() => [
  { value: 'stacked', label: t.value.modeStacked },
  { value: 'percent', label: t.value.modePercent },
  { value: 'grouped', label: t.value.modeGrouped },
])
function setMode(m: StackedBarMode): void {
  if (m === modeLocal.value) return
  modeLocal.value = m
  emit('update:mode', m)
}
const baseLocal = ref<string | null>(props.baseSeries)
watch(
  () => props.baseSeries,
  (v) => (baseLocal.value = v),
)
function setBase(key: string | null): void {
  baseLocal.value = key
  emit('update:baseSeries', key)
  // 段的順序變了，原本游標的位置不再是同一段
  clearHover()
  if (baseShown.value) liveText.value = t.value.baseText(baseShown.value)
}

// === 資料 ===
const allSeries = computed<StackedSeries[]>(() => (props.series.length ? props.series : inferSeries(props.data, props.categoryField)))
const colorOf = (i: number) => allSeries.value[i]?.color ?? chartPalette.categorical[i % chartPalette.categorical.length]
const hidden = computed(() => new Set(hiddenKeys.value))
const visibleSeries = computed(() =>
  baseFirst(
    allSeries.value.map((s, i) => ({ key: s.key, label: s.label ?? s.key, color: colorOf(i) })).filter((s) => !hidden.value.has(s.key)),
    (s) => s.key,
    baseLocal.value,
  ),
)
/** 目前指定的最底層系列名稱；沒指定或被隱藏時為空字串 */
const baseShown = computed(() => (baseLocal.value ? (visibleSeries.value.find((s) => s.key === baseLocal.value)?.label ?? '') : ''))
const layout = computed(() =>
  stackLayout(props.data, { categoryField: props.categoryField, series: allSeries.value, mode: modeLocal.value, hidden: hiddenKeys.value, sort: props.sort, base: baseLocal.value }),
)
const totalsBySeries = computed(() => seriesTotals(stackLayout(props.data, { categoryField: props.categoryField, series: allSeries.value, mode: 'grouped' })))
const legend = computed(() =>
  allSeries.value.map((s, i) => ({ key: s.key, label: s.label ?? s.key, color: colorOf(i), hidden: hidden.value.has(s.key), total: totalsBySeries.value.get(s.key) ?? 0 })),
)
const empty = computed(() => !layout.value.length || !allSeries.value.length)

// === 文字 ===
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v))
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
const pctFormat = d3.format('.1%')
const pct = (v: number) => pctFormat(v)
const catText = (c: string) => (props.categoryFormat ? props.categoryFormat(c) : c)

// === 比較兩個類別 ===
const selectCls =
  'h-7 rounded-md border border-stroke-light bg-surface-primary px-1.5 text-xs text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus'
/** 選單目前的值；只選了一邊時還不算比較 */
const compareDraft = ref<[string, string]>(props.compare ? [...props.compare] : ['', ''])
watch(
  () => (props.compare ? JSON.stringify(props.compare) : ''),
  () => {
    // 🔧 只清掉一邊時送出的是 null：另一邊已經選好的留著，換一個就好
    if (!props.compare && !(compareDraft.value[0] && compareDraft.value[1])) return
    compareDraft.value = props.compare ? [...props.compare] : ['', '']
  },
)
const comparePair = computed(() => {
  const [a, b] = compareDraft.value
  if (a === b) return null
  const from = layout.value.find((c) => c.key === a)
  const to = layout.value.find((c) => c.key === b)
  return from && to ? { from, to } : null
})
const byShare = computed(() => modeLocal.value === 'percent')
const comparison = computed(() => (comparePair.value ? stackCompare(comparePair.value.from, comparePair.value.to, byShare.value ? 'share' : 'value') : null))
/** 帶正負號；四捨五入後是 0 就不寫符號 */
const signedText = (v: number, text: (abs: number) => string) => (text(Math.abs(v)) === text(0) ? text(0) : `${v > 0 ? '+' : '−'}${text(Math.abs(v))}`)
const diffText = (d: StackedDiff) => (byShare.value ? t.value.points(signedText(d.shareDiff * 100, (v) => v.toFixed(1))) : withUnit(signedText(d.diff, fmt)))
const compareTitle = computed(() => {
  const p = comparePair.value
  if (!p || !comparison.value) return ''
  const names = [catText(p.from.key), catText(p.to.key)] as const
  return byShare.value ? t.value.compareShare(...names) : t.value.compareTotal(...names, withUnit(signedText(comparison.value.total, fmt)))
})
function setCompare(v: [string, string] | null): void {
  compareDraft.value = v ? [...v] : ['', '']
  emit('update:compare', v ? [...v] : null)
  liveText.value = v && comparison.value ? [compareTitle.value, ...comparison.value.items.map((d) => `${d.label} ${diffText(d)}`)].join(t.value.separator) : t.value.compareCleared
}
function pickCompare(side: 0 | 1, key: string): void {
  const next: [string, string] = [...compareDraft.value]
  const other = side === 0 ? 1 : 0
  // 選到另一邊已經選的：兩邊對調
  if (key && next[other] === key) next[other] = next[side]
  next[side] = key
  const had = !!comparePair.value
  compareDraft.value = next
  if (comparePair.value) setCompare(next)
  else if (had) {
    emit('update:compare', null)
    liveText.value = t.value.compareCleared
  }
}

// === 版面 ===
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
const svgHeight = useFrameHeight(props, { natural: () => Math.max(160, props.height), min: () => 160 })
const domain = computed(() => stackDomain(layout.value, modeLocal.value))
const yScaleRaw = computed(() => {
  const s = d3.scaleLinear().domain(domain.value)
  return modeLocal.value === 'percent' ? s : s.nice(5)
})
const yTickValues = computed(() =>
  countTicks(yScaleRaw.value.ticks(5), () => modeLocal.value !== 'percent' && layout.value.every((c) => c.segments.every((s) => Number.isInteger(s.value))))
)
const yTickText = computed(() => (modeLocal.value === 'percent' ? d3.format('.0%') : ticksFormat(yTickValues.value, null, true)))
const M = computed(() => {
  const w = d3.max(yTickValues.value, (v) => estimateTextWidth(yTickText.value(v), 10)) ?? 20
  return { l: Math.ceil(w) + 10, r: 8, t: props.showTotals && modeLocal.value === 'stacked' ? 22 : 16, b: 22 }
})
const plotW = computed(() => Math.max(10, svgWidth.value - M.value.l - M.value.r))
const plotH = computed(() => Math.max(10, svgHeight.value - M.value.t - M.value.b))
const yScale = computed(() => yScaleRaw.value.copy().range([M.value.t + plotH.value, M.value.t]))
const yTicks = computed(() => yTickValues.value.map((v) => ({ v, y: Math.round(yScale.value(v)) + 0.5, label: yTickText.value(v) })))
const xScale = computed(() =>
  d3
    .scaleBand<string>()
    .domain(layout.value.map((c) => String(c.index)))
    .range([M.value.l, M.value.l + plotW.value])
    .paddingInner(modeLocal.value === 'grouped' ? 0.2 : 0.3)
    .paddingOuter(0.15),
)
const bandPad = computed(() => xScale.value.step() - xScale.value.bandwidth())
const catNames = computed(() => layout.value.map((c) => catText(c.key)))
const xCenter = (i: number) => (xScale.value(String(layout.value[i].index)) ?? 0) + xScale.value.bandwidth() / 2
const xTicks = computed(() => pointTicks(catNames.value, { at: xCenter, step: xScale.value.step(), fontSize: 10, width: svgWidth.value }))

// === 互動狀態 ===
const activeCol = useItemCursor(() => layout.value.map((c) => c.key), clearHover)
const activeSeg = useItemCursor(() => (activeCol.value === null ? [] : layout.value[activeCol.value].segments.map((s) => s.series)), clearHover)
const tooltipVisible = ref(false)
const legendHover = useHoverKey(() => allSeries.value.map((s) => s.key))
const liveText = ref('')
const cur = computed(() => (tooltipVisible.value && activeCol.value !== null && activeSeg.value !== null ? { c: activeCol.value, s: activeSeg.value } : null))
/** 類別名稱：放不下時隔幾個標一個或截短；滑到的那一個寫完整 */
const xLabels = computed(() => strongTicks(xTicks.value, [cur.value?.c], { name: (i) => catNames.value[i], at: xCenter, fontSize: 10, width: svgWidth.value }))
const selSeg = computed(() => {
  const s = picked.value
  if (!s) return null
  const c = layout.value.find((x) => x.key === String(s.category))
  const seg = c?.segments.find((x) => x.series === String(s.series))
  return c && seg ? { category: c.key, series: seg.series, label: seg.label } : null
})

const cols = computed(() => {
  const x = xScale.value
  const y = yScale.value
  const bw = x.bandwidth()
  const vis = visibleSeries.value
  const inner = d3
    .scaleBand<string>()
    .domain(vis.map((s) => s.key))
    .range([0, bw])
    .paddingInner(vis.length > 1 ? 0.08 : 0)
  const focusSeries = cur.value ? layout.value[cur.value.c]?.segments[cur.value.s]?.series : null
  return layout.value.map((cat, ci) => {
    const cx = x(String(cat.index)) ?? 0
    const segs = cat.segments.map((seg, si) => {
      const top = y(Math.max(seg.y0, seg.y1))
      const bottom = y(Math.min(seg.y0, seg.y1))
      const grouped = modeLocal.value === 'grouped'
      const isCur = !!cur.value && cur.value.c === ci && cur.value.s === si
      const isSel = !!selSeg.value && selSeg.value.category === cat.key && selSeg.value.series === seg.series
      let dim = false
      if (legendHover.value) dim = seg.series !== legendHover.value
      else if (cur.value) dim = seg.series !== focusSeries
      else if (selSeg.value) dim = !isSel
      return {
        seg,
        x: grouped ? cx + (inner(seg.series) ?? 0) : cx,
        w: grouped ? inner.bandwidth() : bw,
        y: top,
        h: Math.max(seg.value === 0 ? 0 : 1, bottom - top),
        color: colorOf(seg.seriesIndex),
        round: grouped,
        strong: isCur || isSel,
        selected: isSel,
        // 🔧 同一欄的其他段不淡化太多：滑過時只淡化其他欄的不同系列
        dim: dim && !(cur.value && cur.value.c === ci && !legendHover.value),
      }
    })
    const positive = cat.segments.reduce((a, s) => a + Math.max(0, s.value), 0)
    const label = modeLocal.value === 'stacked' && props.showTotals && cat.segments.length ? fmt(cat.total) : ''
    const fits = label && estimateTextWidth(label, 10) <= x.step() - 2
    const p = comparePair.value
    const faded = !!p && cat !== p.from && cat !== p.to
    return { cat, x: cx, w: bw, faded, segs, totalY: y(positive), totalLabel: fits ? label : '' }
  })
})

function segEvent(c: number, s: number): StackedBarSegmentEvent | null {
  const cat = layout.value[c]
  const seg = cat?.segments[s]
  if (!cat || !seg) return null
  return { category: cat.key, series: seg.series, label: seg.label, value: seg.value, share: seg.share, total: cat.total, datum: cat.datum }
}
const tooltipData = computed(() => (cur.value ? segEvent(cur.value.c, cur.value.s) : null))
const tooltipRows = computed(() => {
  if (!cur.value) return []
  const cat = layout.value[cur.value.c]
  // 由上往下列（和堆疊順序一致）
  return [...(cat?.segments ?? [])].reverse().map((s) => ({ series: s.series, label: s.label, value: s.value, share: s.share, color: colorOf(s.seriesIndex) }))
})
const vTip = useTooltipFit()
useKeepFocus()
const tooltipStyle = computed(() => {
  if (!cur.value) return {}
  const c = cols.value[cur.value.c]
  const sg = c?.segs[cur.value.s]
  if (!c || !sg) return {}
  return tooltipPlacement(sg.x + sg.w / 2, sg.y + Math.min(sg.h, 12) / 2, svgWidth.value, svgHeight.value)
})

function segText(e: StackedBarSegmentEvent): string {
  return t.value.segmentText(catText(e.category), e.label, withUnit(fmt(e.value)), modeLocal.value === 'grouped' ? '' : pct(e.share))
}
function show(c: number, s: number): void {
  const e = segEvent(c, s)
  if (!e) return
  if (cur.value?.c === c && cur.value.s === s) return
  activeCol.value = c
  activeSeg.value = s
  tooltipVisible.value = true
  liveText.value = segText(e)
  emit('segment-hover', e)
}
/** 滑到欄的空白處：顯示該欄最上面一段（grouped 時取最大的一段） */
function onColEnter(c: number): void {
  const segs = layout.value[c]?.segments ?? []
  if (!segs.length) return
  if (cur.value?.c === c) return
  let s = segs.length - 1
  if (modeLocal.value === 'grouped') s = segs.reduce((b, x, i) => (x.value > segs[b].value ? i : b), 0)
  show(c, s)
}
function clearHover(): void {
  if (!tooltipVisible.value) return
  tooltipVisible.value = false
  emit('segment-hover', null)
}

function setSelected(s: StackedBarSelection | null): void {
  picked.value = s
  if (!s) liveText.value = t.value.cleared
}
function toggleSelect(c: number, s: number): void {
  const e = segEvent(c, s)
  if (!e) return
  emit('segment-click', e)
  const was = selSeg.value?.category === e.category && selSeg.value?.series === e.series
  picked.value = was ? null : { category: e.category, series: e.series }
  liveText.value = `${catText(e.category)} · ${e.label}${t.value.separator}${was ? t.value.unselected : t.value.isSelected}`
}
function toggleSeries(key: string): void {
  const next = new Set(hidden.value)
  const label = allSeries.value.find((s) => s.key === key)?.label ?? key
  if (next.has(key)) next.delete(key)
  else {
    // 至少留一個系列
    if (allSeries.value.length - next.size <= 1) return
    next.add(key)
  }
  legendHover.value = null
  hiddenKeys.value = allSeries.value.map((s) => s.key).filter((k) => next.has(k))
  liveText.value = next.has(key) ? t.value.hiddenText(label) : t.value.shownText(label)
}

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const l = layout.value
  if (!l.length) return
  const moves: Record<string, StackMove> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Home: 'first', End: 'last' }
  const k = event.key
  if (k in moves) {
    event.preventDefault()
    if (!cur.value) {
      show(0, 0)
      return
    }
    const n = stackStep(l, cur.value.c, cur.value.s, moves[k])
    show(n.c, n.s)
    return
  }
  if ((k === 'Enter' || k === ' ') && cur.value) {
    event.preventDefault()
    toggleSelect(cur.value.c, cur.value.s)
    return
  }
  if (k === 'Escape' && tooltipVisible.value) {
    event.preventDefault()
    clearHover()
  }
}

const ariaLabel = computed(() => {
  const name = props.title || t.value.title
  const top = [...layout.value].sort((a, b) => b.total - a.total)[0]
  return `${t.value.summary(name, layout.value.length, visibleSeries.value.length, top ? catText(top.key) : '', top ? withUnit(fmt(top.total)) : '')}${t.value.keyHint}`
})

defineExpose({
  /** 整理後的類別與每一段的起訖 */
  layout: () => layout.value,
  /** 數值軸範圍 */
  domain: () => domain.value,
  /** 切換顯示方式 */
  setMode,
  /** 指定最底層的系列；null 還原 */
  setBase,
  /** 比較兩個類別 [起點, 終點]；null 取消 */
  setCompare,
  /** 比較的結果；沒有比較時為 null */
  comparison: () => comparison.value,
})
</script>

<style scoped>
.sb-svg {
  overflow: visible;
  outline: none;
}

.sb-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

.sb-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .sb-link:hover {
    text-decoration: underline;
  }
}

.sb-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
