<template>
  <div ref="containerRef" class="cycle-plot-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="extremes.high && extremes.low && extremes.high !== extremes.low" data-extremes>{{ t.highLow(cycText(extremes.high.key), cycText(extremes.low.key)) }}</span>
      <span v-if="latestOrder" class="inline-flex items-center gap-1" data-latest-legend>
        <span class="inline-block h-2.5 w-2.5 rounded-full" :style="{ background: chartPalette.primary, boxShadow: `0 0 0 2px ${chartTheme.surface}, 0 0 0 3px ${chartPalette.primary}` }" aria-hidden="true" />{{ t.latest(ordText(latestOrder)) }}
      </span>
      <span v-if="props.showMean" class="inline-flex items-center gap-1" data-mean-legend>
        <svg width="16" height="6" aria-hidden="true"><line x1="0" x2="16" y1="3" y2="3" :style="{ stroke: chartPalette.warning }" stroke-width="2" /></svg>{{ t.meanLegend }}
      </span>
      <span v-if="props.showTrend && trends.size" class="inline-flex items-center gap-1 tabular-nums" data-trend-legend>
        <svg width="16" height="6" aria-hidden="true"><line x1="0" x2="16" y1="3" y2="3" :style="{ stroke: chartTheme.text }" stroke-width="1.5" stroke-dasharray="4 2" /></svg>{{ t.trendLegend }}<template v-if="trendText">{{ t.separator }}{{ trendText }}</template>
      </span>
      <span v-if="indexes" data-index-note>{{ t.indexNote }}</span>
    </div>

    <!-- 比較兩期 -->
    <div v-if="(props.comparable && orders.length > 1) || comparison" class="flex flex-wrap items-center gap-2 text-xs text-content-secondary" :data-export-ignore="comparison ? undefined : ''" data-compare>
      <template v-if="props.comparable">
        <select :value="compareLocal[0]" v-controlled :class="selectCls" :aria-label="t.compareFrom" data-compare-from @change="pickCompare(0, ($event.target as HTMLSelectElement).value)">
          <option value="">{{ t.compareNone }}</option>
          <option v-for="o in orders" :key="o" :value="o">{{ ordText(o) }}</option>
        </select>
        <span aria-hidden="true">→</span>
        <select :value="compareLocal[1]" v-controlled :class="selectCls" :aria-label="t.compareTo" data-compare-to @change="pickCompare(1, ($event.target as HTMLSelectElement).value)">
          <option value="">{{ t.compareNone }}</option>
          <option v-for="o in orders" :key="o" :value="o">{{ ordText(o) }}</option>
        </select>
      </template>
      <template v-if="comparison">
        <span class="tabular-nums text-content-primary" data-compare-text>{{ compareText }}</span>
        <button v-if="props.comparable" type="button" class="cp-link touch-target" data-export-ignore data-clear-compare @click="setCompare(null)">{{ t.clearCompare }}</button>
      </template>
    </div>

    <p v-if="empty" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <div v-else class="relative">
      <svg
        :width="svgWidth"
        :height="svgHeight"
        class="cp-svg block"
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
            <line :x1="M.l" :x2="M.l + plotW" :y1="tk.y" :y2="tk.y" :style="{ stroke: chartTheme.grid }" stroke-width="1" shape-rendering="crispEdges" />
            <text :x="M.l - 6" :y="tk.y" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }" data-y-tick>{{ tk.label }}</text>
          </g>
          <text v-if="props.valueLabel" :x="M.l" :y="10" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ props.valueLabel }}</text>
        </g>

        <!-- 參考線 -->
        <g v-if="refY !== null" aria-hidden="true" data-reference>
          <line :x1="M.l" :x2="M.l + plotW" :y1="refY" :y2="refY" :style="{ stroke: chartPalette.critical }" stroke-width="1.25" stroke-dasharray="5 3" />
        </g>

        <!-- 每個面板：小折線＋平均線 -->
        <g
          v-for="(pv, pi) in panelViews"
          :key="pv.panel.key"
          class="cursor-pointer"
          :data-panel="pv.panel.key"
          :data-selected="pv.selected ? '' : undefined"
          :style="{ opacity: pv.dim ? 0.35 : 1 }"
          @click="toggleSelect(pi)"
        >
          <rect
            :x="pv.x0"
            :y="M.t"
            :width="panelW"
            :height="plotH"
            :style="{ fill: (cur && cur.p === pi) || pv.selected ? chartTheme.surfaceMuted : 'transparent' }"
            data-panel-hit
            @mouseenter="onPanelEnter(pi)"
          />
          <!-- 🔧 線都不攔滑鼠：沿著平均線、折線走時，提示框原本會中途收起來 -->
          <line v-if="pi > 0" :x1="pv.x0" :x2="pv.x0" :y1="M.t" :y2="M.t + plotH" :style="{ stroke: chartTheme.border }" stroke-width="1" pointer-events="none" aria-hidden="true" />
          <line
            v-if="props.showMean && pv.meanY !== null"
            :x1="pv.x0 + innerPad"
            :x2="pv.x0 + panelW - innerPad"
            :y1="pv.meanY"
            :y2="pv.meanY"
            :style="{ stroke: chartPalette.warning }"
            stroke-width="2"
            pointer-events="none"
            data-mean
          />
          <line
            v-if="pv.trend"
            :x1="pv.trend.x1"
            :x2="pv.trend.x2"
            :y1="pv.trend.y1"
            :y2="pv.trend.y2"
            :style="{ stroke: chartTheme.text }"
            stroke-width="1.5"
            stroke-dasharray="4 2"
            pointer-events="none"
            data-trend
          />
          <path v-if="pv.path" :d="pv.path" fill="none" :style="{ stroke: chartPalette.primary }" stroke-width="1.5" stroke-linejoin="round" pointer-events="none" data-line />
          <circle
            v-for="(dot, di) in pv.dots"
            :key="dot.pt.order"
            :cx="dot.x"
            :cy="dot.y"
            :r="dot.strong ? 5 : dot.sameOrder ? 4 : dot.latest ? 3.5 : 2.5"
            :style="{
              fill: dot.filled || dot.strong ? chartPalette.primary : chartTheme.surface,
              opacity: dot.faded && !dot.strong ? 0.3 : 1,
              stroke: dot.strong ? chartTheme.text : chartPalette.primary,
            }"
            :stroke-width="dot.strong ? 2 : 1.25"
            :data-dot="dot.pt.order"
            @mouseenter="show(pi, di)"
          />
          <text
            :x="pv.x0 + panelW / 2"
            :y="M.t + plotH + 14"
            text-anchor="middle"
            font-size="10"
            :font-weight="(cur && cur.p === pi) || pv.selected ? 600 : 400"
            :style="{ fill: chartTheme.text }"
            data-panel-label
          ><title v-if="pv.name?.full">{{ pv.name.full }}</title>{{ pv.name?.text }}</text>
          <text v-if="pv.index" :x="pv.x0 + panelW / 2" :y="M.t + plotH + 26" text-anchor="middle" font-size="9" :style="{ fill: chartTheme.textMuted }" data-index>{{ pv.index }}</text>
          <text v-if="pv.diff" :x="pv.x0 + panelW / 2" :y="M.t - 5" text-anchor="middle" font-size="9" font-weight="600" :style="{ fill: pv.diff.color }" data-diff>{{ pv.diff.text }}</text>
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
          <div class="font-medium text-content-primary">{{ cycText(tooltipData.cycle) }} · {{ ordText(tooltipData.order) }}</div>
          <div class="font-semibold tabular-nums text-content-primary">{{ withUnit(fmt(tooltipData.value)) }}</div>
          <div v-if="tooltipData.mean !== null" class="tabular-nums text-content-secondary">
            {{ t.mean(withUnit(fmtD(tooltipData.mean))) }}{{ t.separator }}{{ t.vsMean(signed(tooltipData.value - tooltipData.mean)) }}
          </div>
          <div v-if="tooltipData.change !== null" class="tabular-nums text-content-secondary">{{ t.change(signed(tooltipData.change)) }}</div>
          <div v-for="line in tooltipExtra" :key="line" class="tabular-nums text-content-secondary" data-tooltip-extra>{{ line }}</div>
        </div>
      </slot>
    </div>
    <p v-if="selPanel" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-selected-text>
      {{ t.selected(cycText(selPanel.key)) }}
      <button
        type="button"
        class="rounded px-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        data-export-ignore data-clear-selection
        @click="setSelected(null)"
      >{{ t.clear }}</button>
    </p>

    <ChartHiddenTable>
      <table>
        <caption>{{ t.tableCaption(props.title || t.title) }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.cycle }}</th>
            <th v-for="o in orders" :key="o" scope="col">{{ ordText(o) }}</th>
            <th scope="col">{{ t.meanHeader }}</th>
            <th v-if="indexes" scope="col">{{ t.index }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(p, pi) in panels" :key="p.key">
            <th scope="row">{{ cycText(p.key) }}</th>
            <td v-for="o in orders" :key="o">{{ cellText(p, o) }}</td>
            <td>{{ p.mean === null ? '—' : withUnit(fmtD(p.mean)) }}</td>
            <td v-if="indexes">{{ indexes[pi] === null ? '—' : Math.round(indexes[pi] ?? 0) }}</td>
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
import { tooltipPlacement } from './utils/tooltipPlacement'
import { fitBandLabels } from './utils/axisLabels'
import { clipNames } from '../shared/textClip'
import { estimateTextWidth } from './utils/chartText'
import { cycleCompare, cycleDomain, cycleExtremes, cycleIndexes, cycleOrders, cyclePanels, cycleStep, cycleTrends, type CycleMove, type CyclePanel } from './utils/cyclePlot'
import { countTicks, decimalsIn, numberText, ticksFormat } from './utils/numberText'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { vControlled } from '../shared/controlled'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * CyclePlotChart —— 週期子序列圖
 *
 * 時間序列依「週期內的位置」分組：一月～十二月、週一～週日、0～23 時，每組一小段折線（跨年、跨週的變化）加一條平均線。
 * 同時看得出季節性（哪個月平均最高）與每個月自己的趨勢（三月逐年變差），比一條長長的折線好讀。
 *
 * - 標題列寫出平均最高與最低的組；最新一期（例如今年）的點實心強調
 * - 滑過一點：同一期在所有組的點一起放大，看出那一期的季節形狀；提示框列出數值、與該組平均的差、該組首尾變化
 * - 點一組選取（v-model:selected）；鍵盤：Tab 進入後 ← → 逐點、↑ ↓ 跳到相鄰組的同一期、Home / End、Enter 選取、Esc 關閉
 * - show-trend：每組一條趨勢線，標題列寫出上升、下降最多的組；show-index：組名下方寫季節指數
 * - 比較兩期（v-model:compare、comparable）：每組上方寫出變化，標題列寫出平均變化與變化最大的組
 * - 可畫參考線；附隱藏的完整資料表給螢幕閱讀器
 */

export interface CyclePointEvent {
  cycle: string
  order: string
  value: number
  /** 該組平均 */
  mean: number | null
  /** 該組首尾變化 */
  change: number | null
  datum: Record<string, unknown>
}

export interface CyclePlotChartProps {
  /** 每筆一個值，例如 { month: '1月', year: '2024', defects: 120 } */
  data: Record<string, unknown>[]
  /** 週期內位置欄位（月份、星期、時段） */
  cycleField?: string
  /** 週期序欄位（年份、週次） */
  orderField?: string
  valueField?: string
  /** 週期內位置的順序；不給時依出現順序 */
  cycleOrder?: string[]
  /** 週期序的順序；不給時依出現順序 */
  orders?: string[]
  /** 畫每組的平均線 */
  showMean?: boolean
  /** 強調最新一期的點 */
  highlightLatest?: boolean
  reference?: number | null
  /** 選取的組（可 v-model:selected） */
  selected?: string | null
  /** 每組畫直線趨勢 */
  showTrend?: boolean
  /** 組名下方寫季節指數（該組平均相對於全部組的平均，100 是一般水準） */
  showIndex?: boolean
  /** 比較的兩期 [起點, 終點]（v-model:compare） */
  compare?: [string, string] | null
  /** 顯示選擇比較期別的選單 */
  comparable?: boolean
  /** 比較時增加是好（true）還是壞（false）；null 不分好壞 */
  higherIsBetter?: boolean | null
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  valueLabel?: string
  unit?: string
  valueFormat?: ((value: number) => string) | null
  cycleFormat?: ((cycle: string) => string) | null
  orderFormat?: ((order: string) => string) | null
  enableTooltip?: boolean
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.cyclePlot)

const props = withDefaults(defineProps<CyclePlotChartProps>(), {
  cycleField: 'cycle',
  orderField: 'order',
  valueField: 'value',
  cycleOrder: () => [],
  orders: () => [],
  showMean: true,
  highlightLatest: true,
  reference: null,
  selected: null,
  showTrend: false,
  showIndex: false,
  compare: null,
  comparable: false,
  higherIsBetter: null,
  width: 720,
  height: 280,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  valueLabel: '',
  unit: '',
  valueFormat: null,
  cycleFormat: null,
  orderFormat: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'point-hover', point: CyclePointEvent | null): void
  (e: 'panel-click', panel: CyclePanel): void
  (e: 'update:selected', cycle: string | null): void
  (e: 'update:compare', compare: [string, string] | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()
/** 目前選取的；沒綁 v-model:selected 時自己記著 */
const picked = useOwnValue<string | null>(() => props.selected, (v) => emit('update:selected', v), 'selected')
useKeepFocus()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, { clear: clearHover, marks: '[data-panel-hit], [data-dot]' })

// === 資料 ===
const opts = computed(() => ({ cycleField: props.cycleField, orderField: props.orderField, valueField: props.valueField, cycleOrder: props.cycleOrder, orders: props.orders }))
const orders = computed(() => cycleOrders(props.data, opts.value))
const panels = computed(() => cyclePanels(props.data, opts.value))
const extremes = computed(() => cycleExtremes(panels.value))
const empty = computed(() => panels.value.every((p) => !p.points.length))
const latestOrder = computed(() => (props.highlightLatest && orders.value.length > 1 ? orders.value[orders.value.length - 1] : null))

// === 文字 ===
const fmt = (v: number) => {
  const [lo, hi] = yScaleRaw.value.domain()
  return props.valueFormat ? props.valueFormat(v) : numberText(v, 6, hi - lo)
}
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
// 🔧 平均與差值是算出來的（22.6667）：只比原始資料多留一位小數
const derivedFormat = computed(() => d3.format(`,.${decimalsIn(panels.value.flatMap((p) => p.points.map((pt) => pt.value))) + 1}~f`))
const fmtD = (v: number) => (props.valueFormat ? props.valueFormat(v) : derivedFormat.value(v))
const signedNum = (v: number) => {
  const s = fmtD(Math.abs(v))
  // 🔧 四捨五入後是 0 就不加正負號
  return `${Number(s.replace(/[^\d.]/g, '')) === 0 ? '' : v > 0 ? '+' : v < 0 ? '−' : ''}${s}`
}
const signed = (v: number) => withUnit(signedNum(v))
const cycText = (c: string) => (props.cycleFormat ? props.cycleFormat(c) : c)
const ordText = (o: string) => (props.orderFormat ? props.orderFormat(o) : o)
const cellText = (p: CyclePanel, o: string) => {
  const pt = p.points.find((x) => x.order === o)
  return pt ? withUnit(fmt(pt.value)) : '—'
}

// === 趨勢與季節指數 ===
const trends = computed(() => new Map((props.showTrend ? cycleTrends(panels.value, orders.value) : []).map((x) => [x.key, x])))
/** 上升、下降最多的組 */
const trendText = computed(() => {
  const list = [...trends.value.values()].sort((a, b) => b.slope - a.slope)
  if (list.length < 2) return ''
  const [up, down] = [list[0], list[list.length - 1]]
  return [up.slope > 0 ? t.value.trendUp(cycText(up.key), signed(up.slope)) : '', down.slope < 0 ? t.value.trendDown(cycText(down.key), signed(down.slope)) : '']
    .filter(Boolean)
    .join(t.value.listSeparator)
})
const indexes = computed(() => {
  const list = props.showIndex ? cycleIndexes(panels.value) : []
  return list.some((v) => v !== null) ? list : null
})

// === 比較兩期 ===
const selectCls =
  'h-7 rounded-md border border-stroke-light bg-surface-primary px-1.5 text-xs text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus'
/** 選單目前的值；只選了一邊時還不算比較 */
const compareLocal = ref<[string, string]>(props.compare ? [...props.compare] : ['', ''])
// 🔧 比較內容：寫在 template 裡的陣列每次重繪都是新的，不能把使用者選的蓋掉
watch(
  () => JSON.stringify(props.compare),
  () => {
    // 🔧 只清掉一邊時送出的是 null：另一邊已經選好的留著，換一個就好
    if (!props.compare && !(compareLocal.value[0] && compareLocal.value[1])) return
    compareLocal.value = props.compare ? [...props.compare] : ['', '']
  }
)
const comparison = computed(() => {
  const [a, b] = compareLocal.value
  return a && b ? cycleCompare(panels.value, a, b) : null
})
const compareText = computed(() => {
  const c = comparison.value
  if (!c) return ''
  const [a, b] = compareLocal.value
  const head = t.value.compareText(ordText(a), ordText(b), signed(c.mean), c.up, c.down)
  return c.largest.diff === 0 ? head : `${head}${t.value.separator}${t.value.compareLargest(cycText(c.largest.key), signed(c.largest.diff))}`
})
function setCompare(v: [string, string] | null): void {
  compareLocal.value = v ? [...v] : ['', '']
  emit('update:compare', v ? [...v] : null)
  liveText.value = v ? compareText.value : t.value.compareCleared
}
function pickCompare(side: 0 | 1, order: string): void {
  const had = !!comparison.value
  const next: [string, string] = [...compareLocal.value]
  const other = side === 0 ? 1 : 0
  // 選到另一邊已經選的：兩邊對調
  if (order && next[other] === order) next[other] = next[side]
  next[side] = order
  compareLocal.value = next
  if (comparison.value) setCompare(next)
  else if (had) {
    emit('update:compare', null)
    liveText.value = t.value.compareCleared
  }
}
const diffColor = (d: number) => (props.higherIsBetter === null || d === 0 ? chartTheme.text : d > 0 === props.higherIsBetter ? chartTheme.success : chartTheme.danger)

// === 版面 ===
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
const svgHeight = useFrameHeight(props, { natural: () => Math.max(160, props.height), min: () => 160 })
/** 趨勢線的頭尾可能超出資料範圍，也要放得進去 */
const yScaleRaw = computed(() => d3.scaleLinear().domain(cycleDomain(panels.value, [props.reference, ...[...trends.value.values()].flatMap((x) => [x.start, x.end])])).nice(5))
const yTickValues = computed(() => countTicks(yScaleRaw.value.ticks(5), () => panels.value.every((p) => p.points.every((q) => Number.isInteger(q.value)))))
const yTickText = computed(() => ticksFormat(yTickValues.value, props.valueFormat, true))
const M = computed(() => {
  const w = d3.max(yTickValues.value, (v) => estimateTextWidth(yTickText.value(v), 10)) ?? 20
  return { l: Math.ceil(w) + 10, r: 6, t: comparison.value ? 28 : 16, b: indexes.value ? 34 : 22 }
})
const plotW = computed(() => Math.max(10, svgWidth.value - M.value.l - M.value.r))
const plotH = computed(() => Math.max(10, svgHeight.value - M.value.t - M.value.b))
const panelW = computed(() => plotW.value / Math.max(1, panels.value.length))
const innerPad = computed(() => Math.min(8, panelW.value * 0.15))
/** 面板名稱放不下時隔幾個標一個，標的寫完整 */
/** 每個面板的名稱寫什麼；放不下時隔幾個標一個（null 是不標） */
const panelNames = computed(() => {
  const names = panels.value.map((p) => cycText(p.key))
  const { every, max } = fitBandLabels(names.map((s) => estimateTextWidth(s, 10)), panelW.value)
  const texts = clipNames(names, names.map((_s, i) => (i % every ? Infinity : max)), { size: 10 })
  return names.map((s, i) => (i % every ? null : { text: texts[i], full: texts[i] === s ? null : s }))
})
const yScale = computed(() => yScaleRaw.value.copy().range([M.value.t + plotH.value, M.value.t]))
const yTicks = computed(() => yTickValues.value.map((v) => ({ v, y: Math.round(yScale.value(v)) + 0.5, label: yTickText.value(v) })))
const refY = computed(() => (props.reference !== null && Number.isFinite(props.reference) ? yScale.value(props.reference) : null))
const orderRank = computed(() => new Map(orders.value.map((o, i) => [o, i])))
/** 面板內的 x：所有面板同一期在同一個相對位置 */
const xIn = (x0: number, order: string) => {
  const n = orders.value.length
  const inner = panelW.value - innerPad.value * 2
  return n <= 1 ? x0 + panelW.value / 2 : x0 + innerPad.value + ((orderRank.value.get(order) ?? 0) / (n - 1)) * inner
}

// === 互動狀態 ===
const activePanel = useItemCursor(() => panels.value.map((p) => p.key), clearHover)
const activePoint = useItemCursor(() => (activePanel.value === null ? [] : panels.value[activePanel.value].points.map((p) => p.order)), clearHover)
const tooltipVisible = ref(false)
const liveText = ref('')
const cur = computed(() => (tooltipVisible.value && activePanel.value !== null && activePoint.value !== null ? { p: activePanel.value, i: activePoint.value } : null))
const selPanel = computed(() => (picked.value === null ? null : (panels.value.find((p) => p.key === String(picked.value)) ?? null)))
const curOrder = computed(() => (cur.value ? (panels.value[cur.value.p]?.points[cur.value.i]?.order ?? null) : null))

const panelViews = computed(() => {
  const y = yScale.value
  const inner = panelW.value - innerPad.value * 2
  const pair = comparison.value ? compareLocal.value : null
  return panels.value.map((panel, pi) => {
    const x0 = M.value.l + pi * panelW.value
    const dots = panel.points.map((pt, di) => ({
      pt,
      x: xIn(x0, pt.order),
      y: y(pt.value),
      strong: !!cur.value && cur.value.p === pi && cur.value.i === di,
      sameOrder: curOrder.value !== null && pt.order === curOrder.value,
      latest: latestOrder.value !== null && pt.order === latestOrder.value,
      // 比較時改成強調被比較的兩期
      filled: pair ? pair.includes(pt.order) : latestOrder.value !== null && pt.order === latestOrder.value,
      faded: !!pair && !pair.includes(pt.order),
    }))
    const tr = trends.value.get(panel.key)
    const d = comparison.value?.items.find((i) => i.key === panel.key)
    const diffLabel = d ? signedNum(d.diff) : ''
    const idx = indexes.value?.[pi] ?? null
    const selected = !!selPanel.value && selPanel.value.key === panel.key
    return {
      panel,
      x0,
      dots,
      path: dots.length > 1 ? `M${dots.map((d) => `${d.x},${d.y}`).join('L')}` : '',
      meanY: panel.mean === null ? null : y(panel.mean),
      name: panelNames.value[pi],
      trend: tr ? { x1: x0 + innerPad.value, x2: x0 + innerPad.value + inner, y1: y(tr.start), y2: y(tr.end) } : null,
      index: idx === null ? '' : String(Math.round(idx)),
      // 面板太窄放不下時不寫（提示框仍看得到）
      diff: d && estimateTextWidth(diffLabel, 9) <= panelW.value + 2 ? { text: diffLabel, color: diffColor(d.diff) } : null,
      selected,
      dim: !!selPanel.value && !selected && !(cur.value && cur.value.p === pi),
    }
  })
})

function pointEvent(p: number, i: number): CyclePointEvent | null {
  const panel = panels.value[p]
  const pt = panel?.points[i]
  if (!panel || !pt) return null
  return { cycle: panel.key, order: pt.order, value: pt.value, mean: panel.mean, change: panel.change, datum: pt.datum }
}
const tooltipData = computed(() => (cur.value ? pointEvent(cur.value.p, cur.value.i) : null))
/** 提示框的補充：趨勢、季節指數、比較的變化 */
const tooltipExtra = computed(() => {
  const c = tooltipData.value
  if (!c || !cur.value) return []
  const tr = trends.value.get(c.cycle)
  const idx = indexes.value?.[cur.value.p] ?? null
  const d = comparison.value?.items.find((i) => i.key === c.cycle)
  return [
    tr ? t.value.perPeriod(signed(tr.slope)) : '',
    idx === null ? '' : `${t.value.index} ${Math.round(idx)}`,
    d ? `${compareLocal.value.map(ordText).join(' → ')} ${signed(d.diff)}` : '',
  ].filter(Boolean)
})
const vTip = useTooltipFit()
const tooltipStyle = computed(() => {
  if (!cur.value) return {}
  const dot = panelViews.value[cur.value.p]?.dots[cur.value.i]
  if (!dot) return {}
  return tooltipPlacement(dot.x, dot.y, svgWidth.value, svgHeight.value)
})

function show(p: number, i: number): void {
  const e = pointEvent(p, i)
  if (!e) return
  if (cur.value?.p === p && cur.value.i === i) return
  activePanel.value = p
  activePoint.value = i
  tooltipVisible.value = true
  liveText.value = t.value.pointText(cycText(e.cycle), ordText(e.order), withUnit(fmt(e.value)))
  emit('point-hover', e)
}
/** 滑到面板空白處：顯示最新一期的點（沒有就最後一點） */
function onPanelEnter(p: number): void {
  const pts = panels.value[p]?.points ?? []
  if (!pts.length || cur.value?.p === p) return
  const j = latestOrder.value ? pts.findIndex((x) => x.order === latestOrder.value) : -1
  show(p, j >= 0 ? j : pts.length - 1)
}
function clearHover(): void {
  if (!tooltipVisible.value) return
  tooltipVisible.value = false
  emit('point-hover', null)
}

function setSelected(c: string | null): void {
  picked.value = c
  if (c === null) liveText.value = t.value.cleared
}
function toggleSelect(p: number): void {
  const panel = panels.value[p]
  if (!panel) return
  emit('panel-click', panel)
  const was = selPanel.value?.key === panel.key
  picked.value = was ? null : panel.key
  liveText.value = `${cycText(panel.key)}${t.value.separator}${was ? t.value.unselected : t.value.isSelected}`
}

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  if (empty.value) return
  const moves: Record<string, CycleMove> = { ArrowLeft: 'prev', ArrowRight: 'next', ArrowUp: 'prevPanel', ArrowDown: 'nextPanel', Home: 'first', End: 'last' }
  const k = event.key
  if (k in moves) {
    event.preventDefault()
    if (!cur.value) {
      const s = selPanel.value ? panels.value.findIndex((p) => p.key === selPanel.value!.key) : -1
      if (s >= 0 && panels.value[s].points.length) onPanelEnter(s)
      else {
        const first = cycleStep(panels.value, 0, 0, 'first')
        show(first.p, first.i)
      }
      return
    }
    const n = cycleStep(panels.value, cur.value.p, cur.value.i, moves[k])
    show(n.p, n.i)
    return
  }
  if ((k === 'Enter' || k === ' ') && cur.value) {
    event.preventDefault()
    toggleSelect(cur.value.p)
    return
  }
  if (k === 'Escape') {
    if (tooltipVisible.value) clearHover()
    else if (props.comparable && comparison.value) setCompare(null)
    else return
    event.preventDefault()
  }
}

const ariaLabel = computed(() => {
  const name = props.title || t.value.title
  const { high, low } = extremes.value
  return `${t.value.summary(name, panels.value.length, orders.value.length, high ? cycText(high.key) : '', low ? cycText(low.key) : '')}${t.value.keyHint}`
})

defineExpose({
  /** 分組後的面板（含平均、最小、最大、首尾變化） */
  panels: () => panels.value,
  /** 數值軸範圍 */
  domain: () => yScaleRaw.value.domain() as [number, number],
  /** 每組的直線趨勢（showTrend 時才有） */
  trends: () => [...trends.value.values()],
  /** 比較兩期 [起點, 終點]；null 取消 */
  setCompare,
  /** 比較的結果；沒有比較時為 null */
  comparison: () => comparison.value,
})
</script>

<style scoped>
.cp-svg {
  overflow: visible;
  outline: none;
}

.cp-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

.cp-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .cp-link:hover {
    text-decoration: underline;
  }
}

.cp-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
