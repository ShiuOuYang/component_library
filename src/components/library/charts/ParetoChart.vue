<template>
  <div class="pareto-chart">
    <!-- 載入中 -->
    <div v-if="loading" class="flex items-center justify-center py-8" role="status" data-loading>
      <div class="h-8 w-8 animate-spin rounded-full border-b-2 border-accent" aria-hidden="true"></div>
      <span class="ml-2 text-content-secondary">{{ text.loading }}</span>
    </div>

    <!-- 空數據狀態 -->
    <div v-else-if="paretoData.length === 0" class="flex flex-col justify-center items-center py-12 text-content-tertiary">
      <svg class="w-16 h-16 mb-4 text-content-disabled" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path>
      </svg>
      <p class="text-sm">{{ text.empty }}</p>
    </div>

    <!-- Pareto 圖表 -->
    <div v-else class="relative">
      <div ref="chartContainer" class="w-full overflow-hidden rounded border border-stroke-light bg-surface-primary text-content-primary" :style="{ height: `${plotHeight}px` }">
        <svg
          ref="svgEl"
          class="pc-svg"
          :width="width"
          :height="plotHeight"
          role="img"
          tabindex="0"
          :aria-label="ariaLabel"
          :style="{ backgroundColor: chartTheme.surfaceMuted }"
          data-plot
          @keydown="onKeydown"
          @blur="clearHover"
          @mouseleave="clearHover"
        >
          <g :transform="`translate(${plot.left},${plot.top})`">
            <rect
              v-for="(b, i) in plot.bars"
              :key="b.name"
              class="bar"
              :x="b.x"
              :y="b.y"
              :width="b.width"
              :height="b.height"
              :fill="b.color"
              :opacity="opacityOf(i)"
              :stroke-width="b.name === selectedName ? 2 : 0"
              :style="{ stroke: b.name === selectedName ? chartTheme.text : 'none' }"
              :data-bar="i"
            />

            <!-- 累積百分比 -->
            <path class="cumulative-line" :d="plot.line" fill="none" stroke-width="2" :style="{ stroke: chartTheme.danger }" />
            <circle v-for="(b, i) in plot.bars" :key="b.name" class="cumulative-dot" :cx="b.center" :cy="b.lineY" :r="i === focused ? 5 : 3" :style="{ fill: chartTheme.danger }" />

            <!-- 門檻 -->
            <line class="threshold-line" x1="0" :x2="plot.width" :y1="plot.thresholdY" :y2="plot.thresholdY" stroke-width="2" stroke-dasharray="5,5" opacity="0.8" :style="{ stroke: chartTheme.warning }" />

            <!-- 從滑過（或選取）那一項的累積點拉到右軸，看得出對到多少 -->
            <line
              v-if="plot.bars[focused]"
              class="cumulative-guide"
              :x1="plot.bars[focused].center"
              :x2="plot.width"
              :y1="plot.bars[focused].lineY"
              :y2="plot.bars[focused].lineY"
              stroke-dasharray="3,3"
              opacity="0.8"
              :style="{ stroke: chartTheme.danger }"
              data-export-ignore
            />

            <!-- 文字最後畫，外圈描底色：壓在長條與線上也看得清楚 -->
            <g :style="{ stroke: chartTheme.surfaceMuted }" stroke-width="3" stroke-linejoin="round" paint-order="stroke" text-anchor="middle" font-weight="600">
              <template v-for="b in plot.bars" :key="b.name">
                <text v-if="b.countText" class="bar-label" :x="b.center" :y="b.countY" font-size="11" :style="{ fill: chartTheme.text }">{{ b.countText }}</text>
                <text v-if="b.lineText" class="cumulative-label" :x="b.center" :y="b.lineY - 8" font-size="10" :style="{ fill: chartTheme.danger }">{{ b.lineText }}</text>
              </template>
              <!-- 放在線的下方：累積線過了門檻之後都在上面，不會蓋到百分比 -->
              <text class="threshold-label" :x="plot.width - 5" :y="plot.thresholdY + 14" text-anchor="end" font-size="11" :style="{ fill: chartTheme.text }">{{ cumulativeThreshold }}% {{ text.threshold }}</text>
            </g>

            <!-- 座標軸 -->
            <g class="x-axis" :transform="`translate(0,${plot.height})`" font-size="12" :text-anchor="plot.rotate ? 'end' : 'middle'">
              <path class="axis-line" :d="`M0,0H${plot.width}`" />
              <g v-for="t in plot.names" :key="t.full" class="tick" :transform="`translate(${t.x},0)`">
                <line class="axis-line" y2="6" />
                <text y="9" :dx="plot.rotate ? '-.8em' : 0" :dy="plot.rotate ? '.15em' : '.71em'" :transform="`rotate(${plot.rotate})`">{{ t.text }}<title v-if="t.text !== t.full">{{ t.full }}</title></text>
              </g>
            </g>
            <g class="y-axis-left" font-size="12" text-anchor="end">
              <path class="axis-line" :d="`M0,0V${plot.height}`" />
              <g v-for="t in plot.counts" :key="t.text" class="tick" :transform="`translate(0,${t.y})`">
                <line class="axis-line" x2="-6" />
                <text x="-9" dy="0.32em">{{ t.text }}</text>
              </g>
              <text v-if="plot.leftTitle" class="axis-title" transform="rotate(-90)" :x="-plot.height / 2" :y="14 - plot.left">{{ plot.leftTitle.text }}<title v-if="plot.leftTitle.full">{{ plot.leftTitle.full }}</title></text>
            </g>
            <g class="y-axis-right" :transform="`translate(${plot.width},0)`" font-size="12" text-anchor="start">
              <path class="axis-line" :d="`M0,0V${plot.height}`" />
              <g v-for="t in plot.percents" :key="t.text" class="tick" :transform="`translate(0,${t.y})`">
                <line class="axis-line" x2="6" />
                <text x="9" dy="0.32em">{{ t.text }}</text>
              </g>
              <text v-if="plot.rightTitle" class="axis-title" transform="rotate(-90)" :x="-plot.height / 2" :y="plot.right - 5">{{ plot.rightTitle.text }}<title v-if="plot.rightTitle.full">{{ plot.rightTitle.full }}</title></text>
            </g>

            <!-- 感應區：整欄都能滑過、點擊（數量很少的長條也點得到） -->
            <rect
              v-for="(b, i) in plot.bars"
              :key="b.name"
              class="bar-hit"
              :x="b.center - plot.step / 2"
              y="0"
              :width="plot.step"
              :height="plot.height"
              fill="transparent"
              :data-hit="i"
              @mousemove="showBar(i, pointIn($event))"
              @click="onBarClick($event, i)"
            />
          </g>
        </svg>
      </div>
      <div
        v-if="tooltipData && (enableTooltip || $slots.tooltip)"
        v-tip
        class="pointer-events-none absolute z-10 min-w-36 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary text-content-primary px-2.5 py-1.5 text-xs shadow-lg"
        :style="tooltipStyle"
        data-export-ignore
      >
        <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="true">
          <div v-if="enableTooltip" role="tooltip" data-tooltip>
            <p class="font-semibold text-content-primary">{{ tooltipData.name }}</p>
            <p class="tabular-nums text-content-primary" data-tooltip-count>{{ text.yLeft }}{{ i18n.pareto.colon }}{{ fmtCount(tooltipData.count) }} <span class="text-content-secondary">{{ i18n.pareto.share(pctText(tooltipData.percentage)) }}</span></p>
            <p class="tabular-nums text-content-secondary" data-tooltip-cumulative>{{ text.yRight }}{{ i18n.pareto.colon }}{{ pctText(tooltipData.cumulative) }}</p>
          </div>
        </slot>
      </div>
      <p class="sr-only" aria-live="polite">{{ liveText }}</p>
    </div>

    <!-- 統計資訊 -->
    <div v-if="showStatistics && paretoData.length > 0" class="statistics mt-4 bg-surface-secondary text-content-primary rounded-lg p-4">
      <h4 class="text-sm font-medium text-content-primary mb-2">{{ text.statistics }}</h4>
      <!-- 照容器寬度換行（不看視窗寬度）：放在窄的卡片裡時，欄位才不會擠成好幾行 -->
      <div class="flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <div>
          <span class="text-content-secondary">{{ text.count }}:</span>
          <span class="ml-1 font-medium">{{ fmtCount(statistics.total) }}</span>
        </div>
        <div>
          <span class="text-content-secondary">{{ text.types }}:</span>
          <span class="ml-1 font-medium">{{ statistics.types }}</span>
        </div>
        <div>
          <span class="text-content-secondary">{{ i18n.pareto.thresholdSetting }}:</span>
          <span class="ml-1 font-medium text-accent">{{ cumulativeThreshold }}%</span>
        </div>
        <div>
          <span class="text-content-secondary">{{ i18n.pareto.top3 }}:</span>
          <span class="ml-1 font-medium text-danger">{{ statistics.top3.toFixed(1) }}%</span>
        </div>
        <div>
          <span class="text-content-secondary">{{ text.max }}:</span>
          <span class="ml-1 font-medium text-danger">{{ statistics.max }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, onMounted, ref, watch } from 'vue'
import * as d3 from 'd3'
import { chartTheme } from './chartTheme'
import { useContainerSize } from './composables/useContainerSize'
import { useFrameHeight } from './composables/useFrameHeight'
import { usePresent } from './composables/usePresent'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { buildParetoData } from './composables/useParetoData'
import type { ChartDatum } from './types/chart.types'
import { axisSpace, bandFrame, bandTicks, widestTick } from './utils/axisLabels'
import { estimateTextWidth, fitLabel } from './utils/chartText'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'

/**
 * ParetoChart —— 柏拉圖（簡易版，附統計資訊）；新程式建議用 EnterprisePareto
 */

// ===== 型別 =====

/** 傳入的一筆資料 */
export interface ParetoInputItem {
  name: string
  count: number
}

/**
 * 圖表實際使用的一筆資料。
 *
 * ⚠️ 這裡的 cumulative 是「累積百分比」，不是累積數量
 *    （與 EnterprisePareto 的欄位語意不同）。這個形狀會透過
 *    update:paretoData 與 chartRendered 對外發出，屬於公開介面，
 *    因此轉型時原樣保留。
 */
export interface ParetoChartDatum {
  name: string
  count: number
  /** 該項佔總量的百分比 */
  percentage: number
  /** 累積百分比（0–100） */
  cumulative: number
}

/** 長條事件：資料加上它在圖上的位置（0 起算） */
export interface ParetoBarEvent extends ParetoChartDatum {
  index: number
}

interface ParetoChartProps {
  /** 柏拉圖輸入數據 */
  paretoInputData?: ParetoInputItem[]
  /** 累積百分比閾值 (%)，超過此閾值的項目會併成一筆「其他」 */
  cumulativeThreshold?: number
  /** 併起來的那一筆叫什麼，預設依語系（其他 / Other） */
  otherLabel?: string
  /** 載入中：顯示 loadingText，不畫圖 */
  loading?: boolean
  /** 圖表寬度 (0 為自動適應容器) */
  chartWidth?: number
  /** 圖表高度 */
  chartHeight?: number
  /** 是否顯示統計資訊 */
  showStatistics?: boolean
  /** 載入中文字 */
  loadingText?: string
  /** 空數據文字 */
  emptyText?: string
  /** 統計標題 */
  statisticsTitle?: string
  /** 數量標籤 */
  countLabel?: string
  /** 類型標籤 */
  typeLabel?: string
  /** 最大項目標籤 */
  maxLabel?: string
  /** Y軸左側標籤 */
  yAxisLeftLabel?: string
  /** Y軸右側標籤 */
  yAxisRightLabel?: string
  /** 閾值線標籤 */
  thresholdLabel?: string
  /** 顏色方案 */
  colorScheme?: string[]
  /** 選取的項目名稱（v-model:selected）；選取的長條加框、其他變淡 */
  selected?: string | null
  /** 內建 tooltip（tooltip 插槽不受影響） */
  enableTooltip?: boolean
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const props = withDefaults(defineProps<ParetoChartProps>(), {
  paretoInputData: () => [],
  cumulativeThreshold: 80,
  otherLabel: undefined,
  loading: false,
  chartWidth: 0,
  chartHeight: 400,
  showStatistics: true,
  loadingText: undefined,
  emptyText: undefined,
  statisticsTitle: undefined,
  countLabel: undefined,
  typeLabel: undefined,
  maxLabel: undefined,
  yAxisLeftLabel: undefined,
  yAxisRightLabel: undefined,
  thresholdLabel: undefined,
  selected: null,
  enableTooltip: true,
  colorScheme: () => [
    '#ef4444',
    '#f97316',
    '#eab308',
    '#22c55e',
    '#3b82f6',
    '#8b5cf6',
    '#ec4899',
    '#6b7280',
    '#14b8a6',
  ],
})

/** 內建文字：prop 有傳就用 prop，沒傳取語系（pareto 群組） */
const text = computed(() => {
  const p = i18n.value.pareto
  return {
    loading: props.loadingText ?? p.loading,
    empty: props.emptyText ?? p.empty,
    statistics: props.statisticsTitle ?? p.statistics,
    count: props.countLabel ?? p.totalCount,
    types: props.typeLabel ?? p.types,
    max: props.maxLabel ?? p.max,
    yLeft: props.yAxisLeftLabel ?? p.count,
    yRight: props.yAxisRightLabel ?? p.cumulative,
    threshold: props.thresholdLabel ?? p.threshold,
    other: props.otherLabel ?? i18n.value.chart.others,
  }
})

const emit = defineEmits<{
  'update:paretoData': [data: ParetoChartDatum[]]
  /** 畫完；資料、大小、文字或顏色改變後也會發。`@chart-rendered` 與舊的 `@chartRendered` 寫法都接得到 */
  'chart-rendered': [data: ParetoChartDatum[]]
  error: [error: unknown]
  /** 點長條（或鍵盤 Enter）；同時切換選取 */
  'bar-click': [bar: ParetoBarEvent]
  /** 滑過或鍵盤移到的長條；離開時為 null */
  'bar-hover': [bar: ParetoBarEvent | null]
  'update:selected': [name: string | null]
}>()

const chartContainer = ref<HTMLDivElement | null>(null)
useTouchHover(chartContainer, { clear: clearHover, marks: '[data-hit]', data: () => props.paretoInputData })
const svgEl = ref<SVGSVGElement | null>(null)

const fmtCount = d3.format(',')
const pctText = (v: number) => `${Number(v.toFixed(1))}%`

// ===== 資料 =====
/** updateParetoData() 用：資料不是響應式的，直接改內容後要自己通知 */
const version = ref(0)

/** 排序、累積與併成「其他」的計算和 EnterprisePareto 共用（見 composables/useParetoData） */
const processed = computed(() => {
  void version.value
  try {
    const input = props.paretoInputData ?? []
    // 名稱不可為空、數量必須是 0 以上的數字
    const valid = input.filter((d) => d?.name != null && d.name !== '' && Number.isFinite(d.count) && d.count >= 0)
    const build = (merge: boolean) =>
      buildParetoData(valid as unknown as ChartDatum[], {
        categoryField: 'name',
        valueField: 'count',
        enableThresholdFilter: merge,
        thresholdPercent: props.cumulativeThreshold,
        otherLabel: text.value.other,
      })
    const total = d3.sum(valid, (d) => d.count)
    const rows = build(true).map((row): ParetoChartDatum => {
      const count = Number(row.count) || 0
      // 名稱一律轉成字串；本元件的 cumulative 指的是累積百分比
      return { name: String(row.name ?? ''), count, percentage: (count / total) * 100, cumulative: row.cumulativePercent }
    })
    return { rows, all: build(false), total, skipped: input.length - valid.length, error: null }
  } catch (error) {
    return { rows: [], all: [], total: 0, skipped: 0, error }
  }
})

const sameRow = (a: ParetoChartDatum, b: ParetoChartDatum | undefined) => a.name === b?.name && a.count === b.count && a.cumulative === b.cumulative
/** ✅ 內容沒變就沿用原本的陣列：使用端每次渲染都給新陣列時，才不會一直重發事件 */
const paretoData = computed<ParetoChartDatum[]>((old) => {
  const { rows } = processed.value
  return old?.length === rows.length && old.every((d, i) => sameRow(d, rows[i])) ? old : rows
})

/** 統計資訊。🔧 用併成「其他」之前的項目算，不然類型數會變少、「其他」也會被當成前三項 */
const statistics = computed(() => {
  const { all, total } = processed.value
  // 資料裡本來就叫「其他」的，不算最大項與前三項
  const named = all.filter((d) => String(d.name) !== text.value.other)
  const ranked = named.length ? named : all
  return { total, types: all.length, top3: total ? (d3.sum(ranked.slice(0, 3), (d) => Number(d.count)) / total) * 100 : 0, max: String(ranked[0]?.name ?? '-') }
})

watch(
  () => processed.value.skipped,
  (n) => {
    if (import.meta.env.DEV && n > 0) console.warn(`[ParetoChart] ${n} 筆資料沒有名稱，或數量不是 0 以上的數字，沒有畫出來`)
  },
  { immediate: true }
)

// ===== 大小 =====
/** 圖的高度：在 ChptChartFrame 裡配合外框，其他地方就是 chartHeight */
const plotHeight = useFrameHeight(props, {
  prop: 'chartHeight',
  min: () => 180,
  drawn: (): number => (props.loading || !paretoData.value.length ? 0 : plotHeight.value),
})
const containerWidth = ref(600)
useContainerSize(chartContainer, {
  enabled: () => props.chartWidth <= 0,
  delay: () => 100,
  onMeasure: ({ width: w }) => {
    containerWidth.value = Math.floor(w)
  },
})
const width = computed(() => (props.chartWidth > 0 ? props.chartWidth : containerWidth.value))

// ===== 版面 =====
/** 上方留給最後一點的「100.0%」 */
const TOP = 22

const plot = computed(() => {
  const rows = paretoData.value
  const y = d3
    .scaleLinear()
    .domain([0, d3.max(rows, (d) => d.count) || 1])
    .nice()
  // 數量都是整數時，不要出現 0.5 這種刻度
  const whole = rows.every((d) => Number.isInteger(d.count))
  const countTicks = (n: number) => y.ticks(n).filter((v) => !whole || Number.isInteger(v))
  const countFormat = (n: number) => (whole ? fmtCount : y.tickFormat(n))
  const percentText = (v: number) => `${v}%`

  const left = axisSpace(widestTick(countTicks(10).map(countFormat(10))), !!text.value.yLeft)
  const right = axisSpace(widestTick([percentText(100)]), !!text.value.yRight)
  const names = rows.map((d) => d.name)
  const frame = bandFrame({ width: width.value, height: plotHeight.value, texts: names, angle: null, title: false, left, right, margin: undefined })
  const w = Math.max(0, width.value - frame.left - frame.right)
  const h = Math.max(0, plotHeight.value - TOP - frame.bottom)

  y.range([h, 0])
  const percent = d3.scaleLinear([0, 100], [h, 0])
  const x = d3.scaleBand(names, [0, w]).padding(0.1)
  const centerOf = (name: string) => (x(name) ?? 0) + x.bandwidth() / 2
  // 圖矮的時候刻度少一點，數字才不會疊在一起
  const n = Math.max(2, Math.min(10, Math.floor(h / 28)))
  const { shown, label } = bandTicks({ scale: x, text: (c) => c, ...frame })

  /** 長條上的數字、線上的百分比：比一欄寬時隔幾個標一個 */
  const thin = (texts: string[], size: number): (string | null)[] => {
    const every = Math.max(1, Math.ceil(((d3.max(texts, (t) => estimateTextWidth(t, size)) ?? 0) + 4) / (x.step() || 1)))
    return texts.map((t, i) => (i % every === 0 ? t : null))
  }
  const countTexts = thin(rows.map((d) => fmtCount(d.count)), 11)
  const lineTexts = thin(rows.map((d) => `${d.cumulative.toFixed(1)}%`), 10)
  const colors = props.colorScheme

  /** 數量寫在長條上方；累積點和它的百分比剛好在那裡時，改寫在長條裡、點的下方 */
  const countY = (top: number, dot: number) => {
    const inside = Math.max(top, dot) + 14
    return dot > top - 18 && dot < top + 14 && inside < h - 2 ? inside : top - 5
  }
  const bars = rows.map((d, i) => ({
    name: d.name,
    x: x(d.name) ?? 0,
    width: x.bandwidth(),
    center: centerOf(d.name),
    y: y(d.count),
    height: h - y(d.count),
    lineY: percent(d.cumulative),
    countY: countY(y(d.count), percent(d.cumulative)),
    color: colors[i % colors.length] ?? '#3b82f6',
    countText: countTexts[i],
    lineText: lineTexts[i],
  }))
  const line = d3
    .line<(typeof bars)[number]>()
    .x((b) => b.center)
    .y((b) => b.lineY)
    .curve(d3.curveMonotoneX)
  /** 直的軸標題最長可以比軸長一點（用到上下的留白） */
  const sideTitle = (title: string) => (title ? fitLabel(title, h + 2 * TOP - 8, 12) : null)

  return {
    left: frame.left,
    right: frame.right,
    top: TOP,
    width: w,
    height: h,
    step: x.step(),
    rotate: frame.rotate,
    bars,
    line: line(bars) ?? '',
    thresholdY: percent(props.cumulativeThreshold),
    names: shown.map((name) => ({ full: name, text: label(name), x: centerOf(name) })),
    counts: countTicks(n).map((v) => ({ y: y(v), text: countFormat(n)(v) })),
    percents: percent.ticks(n).map((v) => ({ y: percent(v), text: percentText(v) })),
    leftTitle: sideTitle(text.value.yLeft),
    rightTitle: sideTitle(text.value.yRight),
  }
})

// ===== 互動：滑過、選取、鍵盤 =====
/** 滑過或鍵盤移到的項目；記名稱，資料更新後還是同一項 */
const activeName = ref<string | null>(null)
/** 滑鼠的位置；null 是鍵盤移過去的，提示放在長條頂端 */
const pointer = ref<{ x: number; y: number } | null>(null)
const heldName = ref<string | null>(props.selected)
/** 選取的項目；這批資料裡沒有時不算，但記著 */
const selectedName = usePresent(heldName, () => paretoData.value.map((d) => d.name))
const liveText = ref('')

const indexOf = (name: string | null) => (name === null ? -1 : paretoData.value.findIndex((d) => d.name === name))
const active = computed(() => indexOf(activeName.value))
/** 要標出累積點的那一項：滑過的優先，沒有滑過時是選取的 */
const focused = computed(() => (active.value >= 0 ? active.value : indexOf(selectedName.value)))
const opacityOf = (i: number) => (focused.value < 0 ? 0.8 : i === active.value || paretoData.value[i].name === selectedName.value ? 1 : 0.3)

function barEvent(i: number): ParetoBarEvent | null {
  const d = paretoData.value[i]
  return d ? { ...d, index: i } : null
}
const tooltipData = computed(() => barEvent(active.value))
const vTip = useTooltipFit()
const tooltipStyle = computed(() => {
  const bar = plot.value.bars[active.value]
  const at = pointer.value ?? { x: plot.value.left + (bar?.center ?? 0), y: plot.value.top + (bar?.y ?? 0) }
  return tooltipPlacement(at.x, at.y, width.value, plotHeight.value)
})

const ariaLabel = computed(() => {
  const { types, max, top3 } = statistics.value
  return `${i18n.value.pareto.summary(types, max, `${top3.toFixed(1)}%`)}${i18n.value.pareto.keyHint}`
})

const pointIn = (event: MouseEvent) => {
  const [x, y] = d3.pointer(event, svgEl.value)
  return { x, y }
}
function showBar(i: number, at: { x: number; y: number } | null): void {
  const ev = barEvent(i)
  if (!ev) return
  pointer.value = at
  if (ev.name === activeName.value) return
  activeName.value = ev.name
  liveText.value = i18n.value.pareto.barText(ev.name, fmtCount(ev.count), pctText(ev.percentage), pctText(ev.cumulative))
  emit('bar-hover', ev)
}
function clearHover(): void {
  if (activeName.value === null) return
  activeName.value = null
  emit('bar-hover', null)
}
// 資料更新後那一項不見了
watch(active, (i) => i < 0 && clearHover())

function setSelected(name: string | null): void {
  if (name === heldName.value) return
  heldName.value = name
  emit('update:selected', name)
}
watch(
  () => props.selected,
  (v) => (heldName.value = v)
)
function clickBar(i: number): void {
  const ev = barEvent(i)
  if (!ev) return
  setSelected(selectedName.value === ev.name ? null : ev.name)
  emit('bar-click', ev)
}
function onBarClick(event: MouseEvent, i: number): void {
  // 觸控沒有 hover：點一下也顯示提示
  showBar(i, pointIn(event))
  clickBar(i)
}
function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const n = paretoData.value.length
  let i = active.value
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') i = i < 0 ? 0 : Math.min(n - 1, i + 1)
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') i = i < 0 ? 0 : Math.max(0, i - 1)
  else if (event.key === 'Home') i = 0
  else if (event.key === 'End') i = n - 1
  else if ((event.key === 'Enter' || event.key === ' ') && i >= 0) {
    event.preventDefault()
    clickBar(i)
    return
  } else if (event.key === 'Escape') {
    if (i >= 0) clearHover()
    else if (selectedName.value !== null) setSelected(null)
    else return
    event.preventDefault()
    return
  } else return
  event.preventDefault()
  showBar(i, null)
}

// ===== 通知使用端 =====
watch(paretoData, (rows) => emit('update:paretoData', rows))
watch(
  () => processed.value.error,
  (error) => error && emit('error', error)
)

/** 第一次要等量到寬度、重畫之後才算畫完 */
let ready = false
function rendered(): void {
  if (ready && !props.loading && paretoData.value.length) emit('chart-rendered', paretoData.value)
}
// 顏色比內容，不比陣列本身：使用端每次渲染都給新陣列時，才不會一直重發
watch([plot, text, () => props.colorScheme.join(), () => props.loading], rendered, { flush: 'post' })
onMounted(() => {
  if (processed.value.error) emit('error', processed.value.error)
  if (paretoData.value.length) emit('update:paretoData', paretoData.value)
  void nextTick(() => {
    ready = true
    rendered()
  })
})

const instance = getCurrentInstance()
/** 重畫；資料、大小、文字、顏色改變時會自己重畫，通常不必呼叫 */
async function forceRerender(): Promise<void> {
  instance?.proxy?.$forceUpdate()
  await nextTick()
  rendered()
}
/** 重新計算資料並重畫：資料不是響應式的、直接改內容時用 */
async function updateParetoData(): Promise<void> {
  const before = paretoData.value
  version.value += 1
  if (paretoData.value !== before) return nextTick()
  // 內容沒變，上面的 watch 不會發
  emit('update:paretoData', before)
  await forceRerender()
}

defineExpose({
  forceRerender,
  updateParetoData,
  paretoData,
  /** 目前選取的項目名稱 */
  selected: () => selectedName.value,
})
</script>

<style scoped>
.pc-svg {
  display: block;
  outline: none;
}

.pc-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: -2px;
}

.bar-hit {
  cursor: pointer;
}

.axis-line {
  fill: none;
  stroke: rgb(var(--t-stroke-medium));
}

.x-axis text,
.y-axis-left text,
.y-axis-right text {
  fill: rgb(var(--t-content-secondary));
}

.pc-svg .axis-title {
  text-anchor: middle;
  fill: rgb(var(--t-content-primary));
}
</style>
