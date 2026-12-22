<template>
  <div class="pareto-chart">
    <!-- 載入狀態 -->
    <div v-if="isLoading" class="flex justify-center items-center py-8">
      <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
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
    <div v-else class="pareto-container relative">
      <div ref="chartContainer" class="w-full overflow-hidden rounded border border-stroke-light bg-surface-primary" :style="chartStyle"></div>
      <div
        v-if="tooltipVisible && tooltipData"
        class="pointer-events-none absolute z-10 min-w-36 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
        :style="tooltipStyle"
        data-export-ignore
      >
        <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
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
    <div v-if="showStatistics && paretoData.length > 0" class="statistics mt-4 bg-surface-secondary rounded-lg p-4">
      <h4 class="text-sm font-medium text-content-primary mb-2">{{ text.statistics }}</h4>
      <!-- 照容器寬度換行（不看視窗寬度）：放在窄的卡片裡時，欄位才不會擠成好幾行 -->
      <div class="flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <div>
          <span class="text-content-secondary">{{ text.count }}:</span>
          <span class="ml-1 font-medium">{{ totalDefects }}</span>
        </div>
        <div>
          <span class="text-content-secondary">{{ text.types }}:</span>
          <span class="ml-1 font-medium">{{ paretoData.length }}</span>
        </div>
        <div>
          <span class="text-content-secondary">{{ i18n.pareto.thresholdSetting }}:</span>
          <span class="ml-1 font-medium text-accent">{{ cumulativeThreshold }}%</span>
        </div>
        <div>
          <span class="text-content-secondary">{{ i18n.pareto.top3 }}:</span>
          <span class="ml-1 font-medium text-danger">{{ top3Percentage.toFixed(1) }}%</span>
        </div>
        <div>
          <span class="text-content-secondary">{{ text.max }}:</span>
          <span class="ml-1 font-medium text-danger">{{ maxDefect?.name || '-' }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { chartTheme } from './chartTheme'
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import * as d3 from 'd3'
import { useFrameHeight } from './composables/useFrameHeight'
import { buildParetoData } from './composables/useParetoData'
import { estimateTextWidth } from './utils/chartText'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { useLocale } from '../shared/config'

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
  /** 累積百分比閾值 (%)，超過此閾值的項目會歸類到 Other */
  cumulativeThreshold?: number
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
  }
})

const emit = defineEmits<{
  'update:paretoData': [data: ParetoChartDatum[]]
  /** 繪製完成；`@chart-rendered` 與舊的 `@chartRendered` 寫法都接得到 */
  'chart-rendered': [data: ParetoChartDatum[]]
  error: [error: unknown]
  /** 點長條（或鍵盤 Enter）；同時切換選取 */
  'bar-click': [bar: ParetoBarEvent]
  /** 滑過或鍵盤移到的長條；離開時為 null */
  'bar-hover': [bar: ParetoBarEvent | null]
  'update:selected': [name: string | null]
}>()

// ===== 響應式數據 =====
const isLoading = ref(false)
const paretoData = ref<ParetoChartDatum[]>([])
const chartContainer = ref<HTMLDivElement | null>(null)

// ===== 計時器管理 =====
/**
 * 這個元件用了不少延遲重繪（Modal 開啟時容器尺寸還沒定案），原本這些
 * setTimeout 都沒有被追蹤，卸載後仍會觸發；尤其 forceRerender 在容器
 * 一直沒有寬度時會每 100ms 自己排下一次，形成沒有盡頭的重試。
 * 這裡統一記下所有待處理的 timer，卸載時一次清掉。
 */
const pendingTimers = new Set<ReturnType<typeof setTimeout>>()

function later(fn: () => void, delay: number): void {
  const id = setTimeout(() => {
    pendingTimers.delete(id)
    fn()
  }, delay)
  pendingTimers.add(id)
}

function clearPendingTimers(): void {
  for (const id of pendingTimers) clearTimeout(id)
  pendingTimers.clear()
}

// ===== 互動：滑過、選取、鍵盤 =====
const active = ref(-1)
const selectedName = ref<string | null>(props.selected)
const tooltipVisible = ref(false)
const tipPos = ref({ x: 0, y: 0 })
const liveText = ref('')
/** 畫好之後記下的位置資訊，給鍵盤移動與高亮用 */
let geo: { left: number; top: number; width: number; height: number; innerWidth: number; center: (i: number) => number; barTop: (i: number) => number; cumY: (i: number) => number } | null = null
let barsSel: d3.Selection<SVGRectElement, ParetoChartDatum, SVGGElement, unknown> | null = null
let dotsSel: d3.Selection<SVGCircleElement, ParetoChartDatum, SVGGElement, unknown> | null = null
let guideSel: d3.Selection<SVGLineElement, unknown, null, undefined> | null = null

const fmtCount = (v: number) => d3.format(',')(v)
const pctText = (v: number) => `${Number(v.toFixed(1))}%`

function barEvent(i: number): ParetoBarEvent | null {
  const d = paretoData.value[i]
  return d ? { ...d, index: i } : null
}
const tooltipData = computed(() => (tooltipVisible.value ? barEvent(active.value) : null))
const tooltipStyle = computed(() => tooltipPlacement(tipPos.value.x, tipPos.value.y, geo?.width ?? 600, geo?.height ?? plotHeight.value, 180, 80))

const ariaLabel = computed(() => {
  const first = paretoData.value[0]
  return `${i18n.value.pareto.summary(paretoData.value.length, first?.name ?? '', `${top3Percentage.value.toFixed(1)}%`)}${i18n.value.pareto.keyHint}`
})

/** 依目前的滑過與選取，更新長條透明度、選取框、累積點與導引線 */
function applyHighlight(): void {
  if (!barsSel || !dotsSel || !guideSel || !geo) return
  const sel = selectedName.value
  const focus = active.value >= 0 ? active.value : paretoData.value.findIndex((d) => d.name === sel)
  const anyFocus = active.value >= 0 || (sel !== null && focus >= 0)
  barsSel
    .attr('opacity', (d, i) => (!anyFocus ? 0.8 : i === active.value || d.name === sel ? 1 : 0.3))
    .style('stroke', (d) => (d.name === sel ? chartTheme.text : 'none'))
    .attr('stroke-width', (d) => (d.name === sel ? 2 : 0))
  dotsSel.attr('r', (_, i) => (i === focus ? 5 : 3))
  if (focus >= 0) {
    const y = geo.cumY(focus)
    guideSel.attr('x1', geo.center(focus)).attr('x2', geo.innerWidth).attr('y1', y).attr('y2', y).attr('opacity', 0.8)
  } else guideSel.attr('opacity', 0)
}

function showBar(i: number, x: number, y: number): void {
  const changed = i !== active.value
  active.value = i
  tooltipVisible.value = true
  tipPos.value = { x, y }
  if (!changed) return
  applyHighlight()
  const ev = barEvent(i)
  if (ev) liveText.value = i18n.value.pareto.barText(ev.name, fmtCount(ev.count), pctText(ev.percentage), pctText(ev.cumulative))
  emit('bar-hover', ev)
}
function clearHover(): void {
  if (active.value < 0 && !tooltipVisible.value) return
  active.value = -1
  tooltipVisible.value = false
  applyHighlight()
  emit('bar-hover', null)
}
function setSelected(name: string | null): void {
  if (name === selectedName.value) return
  selectedName.value = name
  applyHighlight()
  emit('update:selected', name)
}
function clickBar(i: number): void {
  const ev = barEvent(i)
  if (!ev) return
  setSelected(selectedName.value === ev.name ? null : ev.name)
  emit('bar-click', ev)
}
function showBarAt(i: number): void {
  if (!geo) return
  showBar(i, geo.left + geo.center(i), geo.top + geo.barTop(i))
}
function onKeydown(event: KeyboardEvent): void {
  const n = paretoData.value.length
  if (!n) return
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
    if (active.value >= 0) clearHover()
    else if (selectedName.value !== null) setSelected(null)
    else return
    event.preventDefault()
    return
  } else return
  event.preventDefault()
  showBarAt(i)
}
watch(
  () => props.selected,
  (v) => {
    selectedName.value = v
    applyHighlight()
  },
)

// ===== 計算屬性 =====
/** 圖的高度：在 ChptChartFrame 裡配合外框，其他地方就是 chartHeight。改變時容器跟著變，ResizeObserver 會重畫 */
const plotHeight = useFrameHeight(props, {
  prop: 'chartHeight',
  min: () => 180,
  drawn: (): number => (isLoading.value || !paretoData.value.length ? 0 : plotHeight.value),
})
const chartStyle = computed(() => ({
  minHeight: `${plotHeight.value}px`,
  height: `${plotHeight.value}px`,
}))

const totalDefects = computed(() =>
  paretoData.value.reduce((sum, item) => sum + item.count, 0)
)

const maxDefect = computed<ParetoChartDatum | null>(() =>
  paretoData.value.length > 0 ? paretoData.value[0] : null
)

const top3Percentage = computed(() => {
  if (paretoData.value.length === 0) return 0
  const top3Count = paretoData.value.slice(0, 3).reduce((sum, item) => sum + item.count, 0)
  return (top3Count / totalDefects.value) * 100
})

const cumulativeThreshold = computed(() => props.cumulativeThreshold)

/**
 * 處理輸入數據，轉換為柏拉圖格式，並按閾值分類。
 *
 * 排序、累積與「歸為 Other」的計算與 EnterprisePareto 共用
 * （見 composables/useParetoData）。這裡只負責驗證輸入、
 * 以及把結果轉成本元件對外的欄位形狀。
 */
function processInputData(inputData: ParetoInputItem[] | null | undefined): ParetoChartDatum[] {
  if (!inputData || inputData.length === 0) return []

  // 驗證數據格式：名稱不可為空、數量必須是非負數字
  const validData = inputData.filter(
    (item) => item.name != null && item.name !== '' && typeof item.count === 'number' && item.count >= 0
  )

  if (validData.length === 0) {
    console.warn('ParetoChart - 無有效數據')
    return []
  }

  const total = validData.reduce((sum, item) => sum + item.count, 0)
  if (total === 0) return []

  const rows = buildParetoData(validData as unknown as Record<string, unknown>[], {
    categoryField: 'name',
    valueField: 'count',
    sortOrder: 'desc',
    enableThresholdFilter: true,
    thresholdPercent: props.cumulativeThreshold,
    otherLabel: 'Other',
  })

  return rows.map((row) => {
    const count = Number(row.count) || 0
    return {
      // 名稱一律轉成字串：X 軸是 band scale，後面還要用 name.length
      // 算標籤空間，非字串會讓 margin 變成 NaN，整張圖就畫不出來
      name: String(row.name ?? ''),
      count,
      percentage: (count / total) * 100,
      // 本元件的 cumulative 指的是累積百分比
      cumulative: row.cumulativePercent,
    }
  })
}

/**
 * 繪製 Pareto 圖表
 */
const drawParetoChart = async (): Promise<void> => {
  // console.log('ParetoChart - drawParetoChart called:', {
  //   hasContainer: !!chartContainer.value,
  //   dataLength: paretoData.value.length
  // })
  
  // 等待 DOM 更新
  await nextTick()
  
  if (!chartContainer.value || paretoData.value.length === 0) {
    return
  }

  try {
    // 清除現有圖表
    d3.select(chartContainer.value).selectAll('*').remove()

    // 再次檢查容器是否存在
    if (!chartContainer.value) {
      console.error('ParetoChart - 容器不存在，無法繪製圖表')
      return
    }
    
    const container = d3.select(chartContainer.value)
    const containerRect = chartContainer.value.getBoundingClientRect()
    
    // 確保容器有有效尺寸
    if (containerRect.width === 0 || containerRect.height === 0) {
      // Modal 剛開啟時容器還沒有尺寸，稍後再試
      later(() => void drawParetoChart(), 100)
      return
    }
    
    // 如果有設定 props.chartWidth 則使用，否則使用容器寬度
    // 移除原本的 Math.max(..., 600) 限制，以便在小容器中也能正常顯示
    const width = props.chartWidth > 0 ? props.chartWidth : containerRect.width
    const height = plotHeight.value
    
    // console.log('ParetoChart - 容器尺寸:', { width, height, containerRect })
    
    // 下緣：最長的項目名稱旋轉 45 度後的高度；名稱很長時最多佔一半，長條才看得到
    const labelWidth = Math.max(...paretoData.value.map((d) => estimateTextWidth(d.name, 10)))
    const bottom = Math.min(Math.max(48, Math.ceil(labelWidth * Math.SQRT1_2) + 28), 200, Math.floor(height / 2))
    // 左緣：軸標題讓開最寬的刻度
    const maxCount = d3.max(paretoData.value, (d) => d.count) || 1
    const leftLabelX = Math.max(40, 17 + Math.ceil(estimateTextWidth(d3.format(',')(maxCount), 10)))

    const margin = { top: 20, right: 80, bottom, left: Math.max(60, leftLabelX + 14) }
    const innerWidth = width - margin.left - margin.right
    const innerHeight = height - margin.top - margin.bottom
    // 圖矮的時候刻度少一點，數字才不會疊在一起
    const tickCount = Math.max(2, Math.min(10, Math.floor(innerHeight / 24)))

    // 創建 SVG
    const svg = container
      .append('svg')
      .attr('width', width)
      .attr('height', height)
      .style('background-color', chartTheme.surfaceMuted)
      .attr('class', 'pc-svg')
      .attr('role', 'img')
      .attr('tabindex', 0)
      .attr('aria-label', ariaLabel.value)
      .attr('data-plot', '')
      .on('keydown', (event: KeyboardEvent) => onKeydown(event))
      .on('blur', () => clearHover())
      .on('mouseleave', () => clearHover())
      
    // console.log('ParetoChart - SVG 已創建')

    const g = svg.append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`)

    // 設置比例尺
    const xScale = d3.scaleBand<string>()
      .domain(paretoData.value.map((d) => d.name))
      .range([0, innerWidth])
      .padding(0.1)

    /** 長條水平中心：折線、點與標籤共用 */
    const barCenterX = (d: ParetoChartDatum): number =>
      (xScale(d.name) ?? 0) + xScale.bandwidth() / 2

    const yScale = d3.scaleLinear()
      .domain([0, maxCount])
      .range([innerHeight, 0])
      .nice()
      
    // console.log('ParetoChart - 比例尺設定:', { 
    //   maxCount, 
    //   dataCount: paretoData.value.length
    // })

    const yScalePercent = d3.scaleLinear()
      .domain([0, 100])
      .range([innerHeight, 0])

    // 顏色比例尺
    const colorScale = d3.scaleOrdinal<string, string>()
      .domain(paretoData.value.map((d) => d.name))
      .range(props.colorScheme)

    // 繪製柱狀圖
    barsSel = g.selectAll<SVGRectElement, ParetoChartDatum>('.bar')
      .data(paretoData.value)
      .enter()
      .append('rect')
      .attr('class', 'bar')
      .attr('x', (d) => xScale(d.name) ?? 0)
      .attr('y', (d) => yScale(d.count))
      .attr('width', xScale.bandwidth())
      .attr('height', (d) => innerHeight - yScale(d.count))
      .attr('fill', (d) => colorScale(d.name))
      .attr('opacity', 0.8)
      .attr('data-bar', (_, i) => i)
      .style('cursor', 'pointer')
      
    // console.log('ParetoChart - 柱狀圖繪製:', {
    //   barsCount: bars.size()
    // })

    // 添加數值標籤
    g.selectAll<SVGTextElement, ParetoChartDatum>('.bar-label')
      .data(paretoData.value)
      .enter()
      .append('text')
      .attr('class', 'bar-label')
      .attr('x', barCenterX)
      .attr('y', (d) => yScale(d.count) - 5)
      .attr('text-anchor', 'middle')
      .attr('font-size', '10px')
      .attr('font-weight', 'bold')
      .style('fill', chartTheme.text)
      .text((d) => d.count)

    // 繪製累積百分比線
    const line = d3.line<ParetoChartDatum>()
      .x(barCenterX)
      .y((d) => yScalePercent(d.cumulative))
      .curve(d3.curveMonotoneX)

    g.append('path')
      .datum(paretoData.value)
      .attr('class', 'cumulative-line')
      .attr('fill', 'none')
      .style('stroke', chartTheme.danger)
      .attr('stroke-width', 2)
      .attr('d', line)

    // 添加累積百分比點
    dotsSel = g.selectAll<SVGCircleElement, ParetoChartDatum>('.cumulative-dot')
      .data(paretoData.value)
      .enter()
      .append('circle')
      .attr('class', 'cumulative-dot')
      .attr('cx', barCenterX)
      .attr('cy', (d) => yScalePercent(d.cumulative))
      .attr('r', 3)
      .style('fill', chartTheme.danger)

    // 添加累積百分比標籤
    g.selectAll<SVGTextElement, ParetoChartDatum>('.cumulative-label')
      .data(paretoData.value)
      .enter()
      .append('text')
      .attr('class', 'cumulative-label')
      .attr('x', barCenterX)
      .attr('y', (d) => yScalePercent(d.cumulative) - 8)
      .attr('text-anchor', 'middle')
      .attr('font-size', '9px')
      .style('fill', chartTheme.danger)
      .text((d) => `${d.cumulative.toFixed(1)}%`)

    // 添加累積閾值參考線
    const thresholdY = yScalePercent(props.cumulativeThreshold)
    g.append('line')
      .attr('class', 'threshold-line')
      .attr('x1', 0)
      .attr('x2', innerWidth)
      .attr('y1', thresholdY)
      .attr('y2', thresholdY)
      .style('stroke', chartTheme.warning)
      .attr('stroke-width', 2)
      .attr('stroke-dasharray', '5,5')
      .attr('opacity', 0.8)

    // 添加閾值標籤
    g.append('text')
      .attr('class', 'threshold-label')
      .attr('x', innerWidth - 5)
      .attr('y', thresholdY - 5)
      .attr('text-anchor', 'end')
      .attr('font-size', '11px')
      .attr('font-weight', 'bold')
      .style('fill', chartTheme.warning)
      .text(`${props.cumulativeThreshold}% ${text.value.threshold}`)

    // 添加 X 軸
    g.append('g')
      .attr('class', 'x-axis')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(d3.axisBottom(xScale))
      .selectAll('text')
      .style('text-anchor', 'end')
      .attr('dx', '-.8em')
      .attr('dy', '.15em')
      .attr('transform', 'rotate(-45)')
      .attr('font-size', '10px')

    // 添加 Y 軸 (數量)
    g.append('g')
      .attr('class', 'y-axis-left')
      .call(d3.axisLeft(yScale).ticks(tickCount))
      .append('text')
      .attr('transform', 'rotate(-90)')
      .attr('y', -leftLabelX)
      .attr('x', -innerHeight / 2)
      .attr('text-anchor', 'middle')
      .style('fill', chartTheme.text)
      .style('font-size', '12px')
      .text(text.value.yLeft)

    // 添加 Y 軸 (百分比)
    g.append('g')
      .attr('class', 'y-axis-right')
      .attr('transform', `translate(${innerWidth},0)`)
      .call(d3.axisRight(yScalePercent).ticks(tickCount).tickFormat((v) => `${v}%`))
      .append('text')
      .attr('transform', 'rotate(-90)')
      .attr('y', 50)
      .attr('x', -innerHeight / 2)
      .attr('text-anchor', 'middle')
      .style('fill', chartTheme.text)
      .style('font-size', '12px')
      .text(text.value.yRight)

    // 累積導引線：從滑過（或選取）項目的累積點拉到右側百分比軸
    guideSel = g.append('line')
      .attr('class', 'cumulative-guide')
      .style('stroke', chartTheme.danger)
      .attr('stroke-dasharray', '3,3')
      .attr('opacity', 0)
      .attr('pointer-events', 'none') as unknown as d3.Selection<SVGLineElement, unknown, null, undefined>

    // 感應區：整欄都能滑過、點擊（數量很少的長條也點得到）
    const svgNode = svg.node()
    g.selectAll<SVGRectElement, ParetoChartDatum>('.bar-hit')
      .data(paretoData.value)
      .enter()
      .append('rect')
      .attr('class', 'bar-hit')
      .attr('x', (d) => barCenterX(d) - xScale.step() / 2)
      .attr('y', 0)
      .attr('width', xScale.step())
      .attr('height', innerHeight)
      .attr('fill', 'transparent')
      .attr('data-hit', (_, i) => i)
      .style('cursor', 'pointer')
      .on('mousemove', (event: MouseEvent, d) => {
        const [mx, my] = d3.pointer(event, svgNode)
        showBar(paretoData.value.indexOf(d), mx, my)
      })
      .on('click', (event: MouseEvent, d) => {
        const i = paretoData.value.indexOf(d)
        const [mx, my] = d3.pointer(event, svgNode)
        // 觸控沒有 hover：點一下也顯示提示
        showBar(i, mx, my)
        clickBar(i)
      })

    geo = {
      left: margin.left,
      top: margin.top,
      width,
      height,
      innerWidth,
      center: (i) => barCenterX(paretoData.value[i]),
      barTop: (i) => yScale(paretoData.value[i]?.count ?? 0),
      cumY: (i) => yScalePercent(paretoData.value[i]?.cumulative ?? 0),
    }
    if (active.value >= paretoData.value.length) {
      active.value = -1
      tooltipVisible.value = false
    }
    applyHighlight()

    // 發送渲染完成事件
    emit('chart-rendered', paretoData.value)
  } catch (error) {
    console.error('ParetoChart - 繪製圖表失敗:', error)
    emit('error', error)
  }
}

/**
 * 更新柏拉圖數據
 */
const updateParetoData = async (): Promise<void> => {
  isLoading.value = true
  
  try {
    // console.log('ParetoChart - updateParetoData called:', {
    //   inputDataLength: props.paretoInputData?.length || 0,
    //   threshold: props.cumulativeThreshold + '%'
    // })
    
    if (props.paretoInputData && props.paretoInputData.length > 0) {
      // 處理輸入數據
      paretoData.value = processInputData(props.paretoInputData)
      // console.log('ParetoChart - 處理後的數據:', paretoData.value)
      
      // 發送更新事件
      emit('update:paretoData', paretoData.value)
    } else {
      paretoData.value = []
      console.warn('[ChptParetoChart] 資料中沒有可繪製的有效數值')
    }
    
    // 確保在下一個 tick 後繪製，讓 DOM 有時間更新
    await nextTick()
    if (paretoData.value.length > 0) {
      // 設置 ResizeObserver
      setupResizeObserver()
      // 延遲渲染以確保容器尺寸正確
      later(() => void drawParetoChart(), 150)
    }
  } catch (error) {
    console.error('ParetoChart - 更新數據失敗:', error)
    paretoData.value = []
    emit('error', error)
  } finally {
    isLoading.value = false
  }
}

// 監聽傳入數據變化
watch(() => props.paretoInputData, async () => {
  // 延遲執行以確保組件已掛載
  await nextTick()
  later(() => void updateParetoData(), 50)
}, { deep: true, immediate: false })

// 監聽閾值變化
watch(() => props.cumulativeThreshold, async () => {
  if (props.paretoInputData && props.paretoInputData.length > 0) {
    await nextTick()
    later(() => void updateParetoData(), 50)
  }
}, { immediate: false })

// 強制重新渲染（用於 Modal 打開後的渲染問題）
const forceRerender = async (): Promise<void> => {
  await nextTick()
  if (paretoData.value.length === 0 || !chartContainer.value) return

  if (chartContainer.value.getBoundingClientRect().width > 0) {
    await drawParetoChart()
  } else {
    // 容器還沒有尺寸（例如 Modal 尚未展開），稍後再試；
    // 重試的 timer 會被記錄下來，卸載時一併清掉
    later(() => void forceRerender(), 100)
  }
}

// 暴露方法供父組件調用
defineExpose({
  forceRerender,
  updateParetoData,
  paretoData: computed(() => paretoData.value),
  /** 目前選取的項目名稱 */
  selected: () => selectedName.value,
})

// 監聽視窗大小變化
let resizeTimeout: ReturnType<typeof setTimeout> | null = null
let resizeObserver: ResizeObserver | null = null

const handleResize = (): void => {
  if (resizeTimeout) clearTimeout(resizeTimeout)
  resizeTimeout = setTimeout(() => {
    resizeTimeout = null
    if (paretoData.value.length > 0) void drawParetoChart()
  }, 100)
}

// 設置容器尺寸監聽器
const setupResizeObserver = (): void => {
  if (chartContainer.value && !resizeObserver) {
    resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect
        if (width > 0 && height > 0) handleResize()
      }
    })
    resizeObserver.observe(chartContainer.value)
  }
}

// 清理 ResizeObserver
const cleanupResizeObserver = (): void => {
  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }
}

onMounted(async () => {
  // 等待 DOM 完全載入
  await nextTick()
  // 延遲執行以確保 Modal 完全載入
  later(() => void updateParetoData(), 300)
  window.addEventListener('resize', handleResize)
})

// 組件卸載時清理
onUnmounted(() => {
  cleanupResizeObserver()
  window.removeEventListener('resize', handleResize)
  if (resizeTimeout) {
    clearTimeout(resizeTimeout)
    resizeTimeout = null
  }
  // 所有延遲重繪的 timer 一併取消，卸載後不該再有人動 DOM
  clearPendingTimers()
})
</script>

<style scoped>
.pareto-container :deep(.pc-svg) {
  outline: none;
}

.pareto-container :deep(.pc-svg:focus-visible) {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
}

/*
 * 軸線與刻度文字沿用 d3-axis 預設的 currentColor，跟著外層文字色（主題）走；
 * 其餘顏色見 chartTheme.ts。原本這裡是整段註解掉的寫死色值，已移除。
 */
</style>
