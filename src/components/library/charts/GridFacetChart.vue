<template>
  <div 
    ref="containerRef" 
    class="grid-facet-chart sr-only-parent"
    :class="{ 'auto-resize': autoResize }"
    :style="[containerStyle, minSize]"
    role="group"
    :aria-label="title || i18n.chart.gridFaceted"
    :aria-description="expandedFacet || gridFacets.length < 2 ? undefined : i18n.chart.facetKeys"
    @keydown="onKeydown"
  >
    <!-- 其他都是絕對定位，不會把外層撐高：容器沒有固定高度時，由它撐出 height -->
    <div v-if="autoResize" class="max-h-full" :style="{ height: `${height}px` }" aria-hidden="true"></div>

    <!-- 標題列：標題（左）+ 共用圖例（右）
         ⚠️ 原本標題的模板整段被註解掉，title prop 傳了也不會顯示 -->
    <div v-if="titleBarHeight" class="title-bar" :style="{ height: `${titleBarHeight}px` }">
      <span class="title-text">{{ title }}</span>
      <div v-if="sharedLegend && legendEntries.length" class="shared-legend" role="group" :aria-label="i18n.chart.legendToggle">
        <button
          v-for="entry in legendEntries"
          :key="entry.label"
          type="button"
          class="legend-chip touch-target"
          :aria-pressed="!hiddenSeries.has(entry.label)"
          @click="toggleSeries(entry.label)"
        >
          <span class="legend-swatch" :class="entry.type === 'line' ? 'is-line' : ''" :style="{ backgroundColor: entry.color }" aria-hidden="true"></span>
          {{ entry.label }}
        </button>
      </div>
      <label v-if="sortable && stat && !expandedFacet" class="flex flex-none items-center gap-1.5 text-xs text-content-secondary" :data-export-ignore="sortState === 'none' ? '' : undefined">
        {{ i18n.chart.facetSort }}
        <select
          class="h-7 rounded-md border border-stroke-light bg-surface-primary px-1.5 text-xs text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          :value="sortState"
          v-controlled
          data-facet-sort
          @change="setSort(($event.target as HTMLSelectElement).value as GridFacetSort)"
        >
          <option value="none">{{ i18n.chart.facetSortNone }}</option>
          <option value="desc">{{ i18n.chart.facetSortDesc }}</option>
          <option value="asc">{{ i18n.chart.facetSortAsc }}</option>
        </select>
      </label>
      <span v-if="expandable && expandedFacet" class="flex flex-none items-center gap-1 text-xs" role="group" :aria-label="expandedName" data-expanded-bar>
        <button type="button" class="gf-link touch-target" :aria-label="i18n.chart.facetPrev" data-export-ignore data-facet-prev @click="stepExpanded(-1)">‹</button>
        <button type="button" class="gf-link touch-target" :aria-label="i18n.chart.facetNext" data-export-ignore data-facet-next @click="stepExpanded(1)">›</button>
        <button ref="backRef" type="button" class="gf-link touch-target" data-export-ignore data-facet-back @click="setExpanded(null)">{{ i18n.chart.facetBack }}</button>
      </span>
    </div>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>

    <!-- 容器比格子的最小寬度窄時，在這個框裡左右捲；標題列與重設按鈕在框外，留在原處 -->
    <div
      ref="scrollRef"
      v-scroll-region="title || i18n.chart.gridFaceted"
      class="gf-scroller"
      :class="{ 'is-scrolling': scrolls }"
      :style="{ scrollPaddingLeft: `${headerWidth}px`, '--gf-rail': `${headerWidth}px` }"
    >
      <div class="relative" :style="{ width: `${gridWidth}px`, height: `${gridHeight}px` }">
        <!-- 列標題（X 軸分面變數）：有 xFacetLabel 時顯示「標籤：值」，否則只顯示值 -->
        <div
          v-for="(colValue, colIndex) in uniqueXValues"
          :key="`col-${colValue}`"
          class="col-header"
          :style="getColHeaderStyle(colIndex)"
        >
          <span class="header-text" :title="headerText(xFacetLabel, colValue)">{{ headerText(xFacetLabel, colValue) }}</span>
        </div>

        <!-- 行標題（Y 軸分面變數）：左右捲動時固定在左邊。排在欄標題後面、格子前面，才會蓋住欄標題、又不擋到格子的提示框 -->
        <div class="row-rail" :style="{ width: `${headerWidth}px`, clipPath: `inset(${titleBarHeight}px -8px 0 0)` }">
          <div
            v-for="(rowValue, rowIndex) in uniqueYValues"
            :key="`row-${rowValue}`"
            class="row-header"
            :style="getRowHeaderStyle(rowIndex)"
          >
            <span class="header-text" :title="headerText(yFacetLabel, rowValue)">{{ headerText(yFacetLabel, rowValue) }}</span>
          </div>
        </div>

        <!-- 圖表網格 -->
        <div
          v-for="facetData in gridFacets"
          :key="facetData.id"
          class="grid-cell"
          :class="[
            `grid-row-${facetData.row}`,
            `grid-col-${facetData.col}`,
            { 'grid-row-last': facetData.row === rows - 1 },
            { 'grid-col-first': facetData.col === 0 },
            { 'grid-col-last': facetData.col === cols - 1 }
          ]"
          :style="getGridCellStyle(facetData.row, facetData.col)"
          role="group"
          :aria-label="`${headerText(xFacetLabel, facetData.xValue)}，${headerText(yFacetLabel, facetData.yValue)}`"
          @mousedown.capture="tabCell = facetData.id"
          @keydown.capture="onCellKeydown"
        >
          <div v-if="stat || expandable" class="cell-tools" :style="{ right: `${cellMargin(facetData).right}px` }">
            <span v-if="statTexts.get(facetData.id)" class="cell-stat" :title="statTexts.get(facetData.id)?.title" data-facet-stat>{{ statTexts.get(facetData.id)?.text }}</span>
            <button
              v-if="expandable && !expandedFacet"
              type="button"
              class="cell-expand touch-target"
              :aria-label="i18n.chart.facetExpand(cellName(facetData))"
              :data-expand="facetData.id"
              data-export-ignore
              @click="setExpanded(facetData.id)"
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M7 1h4v4M11 1 7 5M5 11H1V7M1 11l4-4" /></svg>
            </button>
          </div>
          <DualAxisComboChart
            v-if="ready"
            :key="`chart-${facetData.id}-reset${resetTrigger}${expandedFacet ? '-x' : ''}`"
            :width="cellWidth"
            :height="cellHeight"
            :auto-resize="false"
            :margin="cellMargin(facetData)"
            :layers="cellContent.get(facetData.id)?.layers ?? []"
            :x-scale-type="xScaleType"
            :x-domain="getFacetXDomain(facetData)"
            :x-axis-format="xAxisFormat || undefined"
            :x-axis-label-rotate="xAxisLabelRotate"
            :y-left-scale-type="facetData.yLeftScaleType || 'linear'"
            :y-left-domain="getFacetYLeftDomain(facetData)"
            :y-left-axis-format="facetData.yLeftAxisFormat"
            :y-right-scale-type="facetData.yRightScaleType"
            :y-right-domain="getFacetYRightDomain(facetData)"
            :y-right-axis-format="facetData.yRightAxisFormat"
            :trigger-lines="cellContent.get(facetData.id)?.triggerLines"
            :enable-brush="enableBrush"
            :brush-mode="brushMode"
            :show-reset-button="showResetButton && !hasAnyZoom()"
            :show-grid="showGrid"
            :animation-duration="300"
            :title="''"
            :enable-axis-drag="enableAxisDrag"
            :enable-wheel-zoom="enableWheelZoom"
            :keyboard="facetData.id === tabId"
            @selection-change="handleSelectionChange($event, facetData.id)"
            @axis-drag="handleAxisDrag($event, facetData.id)"
            @zoom-reset="resetByChart"
          >
            <!-- Tooltip 插槽：payload 型別由子元件的 slot 定義推論而來 -->
            <template #tooltip="{ tooltipData, tooltipVisible }">
              <slot
                name="tooltip"
                :tooltip-data="tooltipData"
                :tooltip-visible="tooltipVisible"
                :facet="facetData"
              >
                <div
                  v-if="tooltipVisible && tooltipData"
                  v-tip
                  class="default-tooltip"
                  role="tooltip"
                  data-tooltip
                  data-export-ignore
                  :style="tooltipPlacement(tooltipData.position.containerX ?? 0, tooltipData.position.containerY ?? 0)"
                >
                  <div class="tooltip-title">
                    {{ headerText(xFacetLabel, facetData.xValue) }} · {{ headerText(yFacetLabel, facetData.yValue) }}
                  </div>
                  <template v-for="(info, i) in [tooltipInfo(tooltipData, facetData)]" :key="i">
                    <div v-if="info.xRaw !== null" class="tooltip-x">{{ formatXValue(info.xRaw, xAxisFormat, i18n) }}</div>
                    <div v-for="row in info.rows" :key="row.label" class="tooltip-row">
                      <span class="tooltip-swatch" :style="{ backgroundColor: row.color }" aria-hidden="true"></span>
                      <span class="tooltip-label">{{ row.label }}</span>
                      <span class="tooltip-value">{{ row.value }}</span>
                    </div>
                  </template>
                </div>
              </slot>
            </template>
          </DualAxisComboChart>
        </div>
      </div>
    </div>
    <!-- 右邊還有沒看到的格子（格子有底色，畫在框的背景上會被蓋住） -->
    <div v-if="scrolls" class="gf-more" :style="{ top: `${titleBarHeight}px` }" aria-hidden="true" data-scroll-edges data-export-ignore></div>

    <!-- 重置按鈕（全域） -->
    <button
      data-export-ignore
      v-if="showResetButton && hasAnyZoom()"
      type="button"
      class="reset-button touch-target-sm"
      :style="{ top: `${titleBarHeight + 6}px` }"
      @click="handleResetZoom"
    >
      <span class="material-symbols-outlined" aria-hidden="true">zoom_out_map</span>
      {{ i18n.chart.resetZoom }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, watch, type ComputedRef } from 'vue'
import DualAxisComboChart from './DualAxisComboChart.vue';
import { useSideScroll } from './composables/useSideScroll'
import { createYScale } from './composables/useChartScales'
import { GRID_AXIS, unionDomain, useFacetLayout, useGridFacetLayout } from './composables/faceChart/useFacetLayout'
import type { GridFacet, GridFacetDatum } from './composables/faceChart/useFacetLayout'
import { useKeepFocus } from './composables/useKeepFocus'
import type {
  FacetAxisDragEvent,
  FacetBrushEvent,
  FacetSyncMode,
} from './composables/faceChart/useFacetBrush'
import type {
  BrushMode,
  ChartAxisDomainEvent,
  ChartLayer,
  ChartMargin,
  ChartSelectionEvent,
  GridFacetCell,
  TooltipPayload,
  XDomain,
  XScaleType,
  YDomain,
} from './types/chart.types'
import { useLocale } from '../shared/config'
import { vScrollRegion } from '../shared/scrollRegion'
import { vControlled } from '../shared/controlled'
import { yAxisTicks, yTickCountFor } from './composables/dualAxis/frameLayout';
import { domainsOverlap } from './composables/dualAxis/helpers';
import { CELL_RELAY, type CellRelay } from './composables/faceChart/cellRelay';
import { useFacetBrush } from './composables/faceChart/useFacetBrush';
import { useTooltipFit } from './composables/useTooltipFit';
import { axisSpace, widestTick } from './utils/axisLabels';
import { numberText } from './utils/numberText';
import { tooltipPlacement } from './utils/tooltipPlacement';
import {
  applySharedLegend,
  collectLegend,
  facetStat,
  formatXValue,
  layerLabel,
  rankFacetValues,
  tooltipRows,
  type FacetStat,
} from './composables/faceChart/facetHelpers';
import { zoomFactor } from './utils/keyZoom';
import { isImeKey, isShortcut } from '../shared/typing';

/**
 * GridFacetChart —— 網格分面圖：兩個維度交叉比較（廠區 × 產線、機台 × 班別），每一格一張小圖，表頭在上方與左側
 */

/** 欄列的排列：依名稱、摘要由大到小、由小到大 */
export type GridFacetSort = 'none' | 'desc' | 'asc'

interface GridFacetChartProps {
  // === 數據配置 ===
  /**
   * 網格分面資料。每一筆代表一格，需含 xFacetVar / yFacetVar 指定的欄位，
   * 以及該格的 layers；domain 未提供時由 layers 的資料自動推算。
   */
  data: GridFacetDatum[]
  /** 決定欄的欄位名稱（例如 'region'） */
  xFacetVar: string
  /** 決定列的欄位名稱（例如 'product'） */
  yFacetVar: string
  /** 欄方向的標題（給了才會顯示成「標題：值」） */
  xFacetLabel?: string
  /** 列方向的標題 */
  yFacetLabel?: string

  // === 尺寸配置 ===
  width?: number
  height?: number
  /** 是否隨容器自動調整大小 */
  autoResize?: boolean
  /** 欄表頭高度 */
  headerHeight?: number
  /** 列表頭寬度 */
  headerWidth?: number

  // === 圖表配置 ===
  title?: string
  /** X 軸比例尺種類 */
  xScaleType?: XScaleType
  /** X 軸刻度格式化函式 */
  xAxisFormat?: ((value: unknown) => string) | null
  /** X 軸標籤旋轉角度 */
  xAxisLabelRotate?: number
  /** 是否顯示格線 */
  showGrid?: boolean
  /**
   * 各格的座標軸範圍（同 ggplot 的 facet_wrap(scales = …)）：
   *   - free：每格依自己的資料（原本的行為；適合看各自的形狀）
   *   - fixed：所有格用同一個 X / Y 範圍（適合互相比大小 —— 小倍數圖的標準做法）
   *   - free_x / free_y：只有 X / 只有 Y 各自獨立
   */
  scales?: 'free' | 'fixed' | 'free_x' | 'free_y'
  /** 所有格共用一份圖例（放在標題列右側），點選可同時隱藏 / 顯示某系列 */
  sharedLegend?: boolean
  /** 每格右上角的摘要數字：合計、平均、最大、最小或最後一筆 */
  stat?: FacetStat | null
  /** 摘要用哪個系列（圖層名稱或堆疊的段名）；不給時用第一個圖層，堆疊長條為各段相加 */
  statSeries?: string
  /** 摘要的格式；不給時用該軸的刻度格式 */
  statFormat?: ((value: number) => string) | null
  /** 顯示欄列排列的選單（需要 stat） */
  sortable?: boolean
  /** 欄與列依摘要排列（v-model:sort） */
  sort?: GridFacetSort
  /** 每格可以放大到整張圖 */
  expandable?: boolean
  /** 放大的那一格（v-model:expanded），格式為「欄值-列值」 */
  expanded?: string | null

  // === 互動配置 ===
  /** 是否啟用框選縮放 */
  enableBrush?: boolean
  /** 框選模式 */
  brushMode?: BrushMode
  /** 分面之間的同步模式 */
  syncMode?: FacetSyncMode
  /** 是否可拖曳座標軸平移 */
  enableAxisDrag?: boolean
  /** 滑鼠滾輪縮放（各格獨立縮放）；預設關閉，滾輪預設捲動頁面 */
  enableWheelZoom?: boolean
  /** 是否顯示重置縮放按鈕 */
  showResetButton?: boolean
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const vTip = useTooltipFit()
useKeepFocus()
const props = withDefaults(defineProps<GridFacetChartProps>(), {
  xFacetLabel: '',
  yFacetLabel: '',
  width: 1200,
  height: 800,
  autoResize: true,
  headerHeight: 40,
  headerWidth: 80,
  title: '',
  xScaleType: 'time',
  xAxisFormat: null,
  xAxisLabelRotate: -45,
  showGrid: true,
  scales: 'free',
  sharedLegend: false,
  stat: null,
  statSeries: '',
  statFormat: null,
  sortable: false,
  sort: 'none',
  expandable: false,
  expanded: null,
  enableBrush: true,
  brushMode: 'xy',
  syncMode: 'both',
  enableAxisDrag: false,
  enableWheelZoom: false,
  showResetButton: true,
})

const emit = defineEmits<{
  'selection-change': [payload: ChartSelectionEvent & GridFacetCell]
  'axis-drag': [payload: ChartAxisDomainEvent & GridFacetCell]
  'zoom-reset': []
  'chart-resize': [size: { width: number; height: number }]
  'update:sort': [sort: GridFacetSort]
  'update:expanded': [id: string | null]
}>();

// ===== 共用圖例 =====

const hiddenSeries = ref<Set<string>>(new Set())
const legendEntries = computed(() => collectLegend(props.data.map((d) => d.layers), i18n.value))

function toggleSeries(label: string): void {
  const next = new Set(hiddenSeries.value)
  if (next.has(label)) next.delete(label)
  else next.add(label)
  hiddenSeries.value = next
}

// ===== 摘要、排列、放大 =====

/** 圖例上沒有隱藏的圖層 */
const visibleLayers = (layers: ChartLayer[] | undefined) => applySharedLegend(layers, hiddenSeries.value, props.sharedLegend, i18n.value)
/** 每格的摘要：只算圖例上沒有隱藏的系列，數字才和看到的一致 */
const cellStats = computed(() => {
  const out = new Map<GridFacetDatum, NonNullable<ReturnType<typeof facetStat>>>()
  if (!props.stat) return out
  for (const d of props.data) {
    const s = facetStat(visibleLayers(d.layers), props.stat, props.statSeries, i18n.value)
    if (s) out.set(d, s)
  }
  return out
})
const sortState = ref<GridFacetSort>(props.sort)
watch(() => props.sort, (v) => { sortState.value = v })
function setSort(v: GridFacetSort): void {
  if (v === sortState.value) return
  sortState.value = v
  emit('update:sort', v)
}
/** 依摘要重新排列欄或列的值 */
function orderBy(field: string): ((values: unknown[]) => unknown[]) | undefined {
  const dir = sortState.value
  if (dir === 'none' || !props.stat) return undefined
  return (values) => rankFacetValues(values, props.data.map((d) => ({ key: d[field], stat: cellStats.value.get(d)?.value ?? null })), dir)
}

const idOf = (d: GridFacetDatum) => `${String(d[props.xFacetVar])}-${String(d[props.yFacetVar])}`
const expandedLocal = ref<string | null>(props.expanded)
watch(() => props.expanded, (v) => { expandedLocal.value = v })
/** 放大中的那一格；資料裡沒有時當作沒放大 */
const expandedFacet = computed(() => (expandedLocal.value === null ? null : (props.data.find((d) => idOf(d) === expandedLocal.value) ?? null)))

/** 標題列高度：有標題或共用圖例時才佔位 */
const titleBarHeight = computed(() => (props.title || props.sharedLegend || (props.sortable && props.stat) || expandedFacet.value ? 36 : 0))

// ===== 使用 Composables =====
const {
  containerRef,
  effectiveWidth,
  effectiveHeight,
  containerStyle,
  ready,
} = useFacetLayout(props, emit as (event: 'chart-resize', payload: { width: number; height: number }) => void);

/** 每格至少約 160px 才看得清楚；容器更窄時格子維持這個寬度，在框裡左右捲（放大成一格、或欄很少時不必撐到 600） */
const gridWidth: ComputedRef<number> = computed(() =>
  props.autoResize ? Math.max(effectiveWidth.value, Math.min(600, props.headerWidth + cols.value * 160)) : effectiveWidth.value
)
/** 傳統的捲軸佔掉的高度（手機與 macOS 的捲軸浮在內容上，是 0）：不扣掉的話，最下面的 X 軸會被捲軸蓋住 */
const barHeight = ref(0)
const gridHeight = computed(() => effectiveHeight.value - barHeight.value)

/** 版面計算要扣掉標題列（getter：保持對 props 的反應性） */
const layoutProps = {
  get data() { return expandedFacet.value ? [expandedFacet.value] : props.data },
  get orderX() { return orderBy(props.xFacetVar) },
  get orderY() { return orderBy(props.yFacetVar) },
  visibleLayers,
  get xFacetVar() { return props.xFacetVar },
  get yFacetVar() { return props.yFacetVar },
  get xScaleType() { return props.xScaleType },
  get headerWidth() { return props.headerWidth },
  get headerHeight() { return props.headerHeight },
  get titleHeight() { return titleBarHeight.value },
}

const {
  uniqueXValues,
  uniqueYValues,
  cols,
  rows,
  cellWidth,
  cellHeight,
  gridFacets,
  getGridCellStyle,
  getColHeaderStyle,
  getRowHeaderStyle,
  getCellMargin,
} = useGridFacetLayout(layoutProps, gridWidth, gridHeight);

const scrollRef = ref<HTMLElement | null>(null)
const scrolls = computed(() => gridWidth.value > effectiveWidth.value)
// 捲軸出現或消失時，框的內容區高度會變，observer 就會通知
const barObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
  const el = scrollRef.value
  if (el) barHeight.value = el.offsetHeight - el.clientHeight
})
onMounted(() => scrollRef.value && barObserver?.observe(scrollRef.value))
// 固定寬度的圖放在使用端自己的捲動容器裡
useSideScroll(containerRef)
onBeforeUnmount(() => barObserver?.disconnect())

/**
 * 每格的圖層與參考線。圖例畫在圖下方 30px，格子放不下、只會露出上半截，所以預設不畫：
 * 要圖例就開 sharedLegend；真的要畫在格子裡時，在圖層設 legend.show: true
 */
const cellContent = computed(
  () =>
    new Map(
      gridFacets.value.map((f) => [
        f.id,
        {
          layers: visibleLayers(f.layers).map((l): ChartLayer => (l.legend?.show ? l : { ...l, legend: { ...l.legend, show: false } })),
          triggerLines: (f.triggerLines ?? []).map((l) => ({ ...l, showInLegend: l.showInLegend === true })),
        },
      ])
    )
)

/** 每格至少要這麼高才看得清楚；放大成一格、或列很少時不必撐到 400。寬度不夠時左右捲（gridWidth） */
const minSize = computed(() =>
  props.autoResize ? { minHeight: `${Math.min(400, titleBarHeight.value + props.headerHeight + rows.value * 110)}px` } : {}
)

const {
  resetTrigger,
  currentXDomain,
  colXDomains,
  getXDomain,
  getYLeftDomain,
  getYRightDomain,
  hasAnyZoom,
  handleSelectionChange: handleSelection,
  handleAxisDrag: handleDrag,
  handleResetZoom: handleReset,
} = useFacetBrush({
  cols: () => uniqueXValues.value.map(String),
  rows: () => uniqueYValues.value.map(String),
});

const headerText = (label: string, value: unknown): string => (label ? `${label}：${String(value)}` : String(value))

/** 所有格的排列（放大時畫面上只有一格，但座標範圍與上一格／下一格要看全部） */
const fullLayout = useGridFacetLayout(
  {
    get data() { return props.data },
    get orderX() { return layoutProps.orderX },
    get orderY() { return layoutProps.orderY },
    visibleLayers,
    get xFacetVar() { return props.xFacetVar },
    get yFacetVar() { return props.yFacetVar },
    get xScaleType() { return props.xScaleType },
  },
  gridWidth,
  gridHeight,
)
const allFacets = computed(() => (expandedFacet.value ? fullLayout.gridFacets.value : gridFacets.value))

/** 看板開著，時間往前走：放大的範圍裡已經完全沒有資料的那一欄回到全覽，不然整欄是空的 */
watch(allFacets, (facets) => {
  const emptied = (zoomed: XDomain, shown: readonly GridFacet[]) => {
    const base = unionDomain<XDomain>(shown.map((f) => f.xDomain))
    return !!base?.length && !domainsOverlap(zoomed, base, props.xScaleType === 'band')
  }
  const before = hasAnyZoom()
  if (currentXDomain.value && emptied(currentXDomain.value, facets)) currentXDomain.value = null
  for (const [name, zoomed] of Object.entries(colXDomains.value)) {
    if (emptied(zoomed, facets.filter((f) => String(f.xValue) === name))) delete colXDomains.value[name]
  }
  if (before && !hasAnyZoom()) handleResetZoom()
})

/** 右上角有摘要或放大按鈕時，上方多留一條，不要壓到圖 */
const withTools = (m: ChartMargin): ChartMargin => (props.stat || props.expandable ? { ...m, top: 28 } : m)

/** 🔧 最左、最右兩欄照最長的 Y 刻度留白（原本固定 40px，「100,000」會切掉兩個字）；同一欄的每一列一樣寬，圖才對得齊 */
const sideRoom = computed(() => {
  const room = (left: boolean): number => {
    const texts = gridFacets.value.filter((f) => f.col === (left ? 0 : cols.value - 1)).flatMap((f) => {
      const domain = left ? getFacetYLeftDomain(f) : getFacetYRightDomain(f)
      const { top, bottom } = withTools(getCellMargin(f.row, f.col))
      const height = cellHeight.value - top - bottom
      if (!domain || height <= 0) return []
      const [scaleType, format] = left ? [f.yLeftScaleType, f.yLeftAxisFormat] : [f.yRightScaleType, f.yRightAxisFormat]
      const { ticks, text } = yAxisTicks(createYScale(scaleType, domain, height).nice(), yTickCountFor(height), { scaleType, format })
      return ticks.map((v) => String(text(v) ?? ''))
    })
    return Math.max(GRID_AXIS, axisSpace(widestTick(texts), false))
  }
  return { left: room(true), right: room(false) }
})
/** 每格的留白。存起來：換到別格、讀出文字時網格會重新渲染，不要讓每一格都以為留白變了而重畫 */
const margins = computed(() => new Map(gridFacets.value.map((f) => [f.id, withTools(getCellMargin(f.row, f.col, sideRoom.value))])))
const cellMargin = (f: GridFacet): ChartMargin => margins.value.get(f.id)!

const cellName = (f: { xValue: unknown; yValue: unknown }): string => `${String(f.xValue)} · ${String(f.yValue)}`

/** 每格摘要的文字與說明 */
const statTexts = computed(() => {
  const out = new Map<string, { text: string; title: string }>()
  const stat = props.stat
  if (!stat) return out
  for (const d of props.data) {
    const s = cellStats.value.get(d)
    if (!s) continue
    const axis = s.layer.yAxis === 'right' ? d.yRightAxisFormat : d.yLeftAxisFormat
    const text = props.statFormat ? props.statFormat(s.value) : axis ? axis(s.value) : numberText(s.value, 4)
    // 堆疊長條沒指定段名時是各段相加，不必寫圖層類型
    const name = props.statSeries || (s.layer.type === 'stacked-bar' ? '' : layerLabel(s.layer, i18n.value))
    const kind = i18n.value.chart.facetStats[stat]
    out.set(idOf(d), { text, title: name ? i18n.value.chart.facetStat(name, kind) : kind })
  }
  return out
})

const backRef = ref<HTMLButtonElement | null>(null)
const liveText = ref('')
const expandedName = computed(() => (gridFacets.value[0] ? cellName(gridFacets.value[0]) : ''))
function showCell(id: string | null): void {
  expandedLocal.value = id
  emit('update:expanded', id)
  const s = id === null ? undefined : statTexts.value.get(id)
  liveText.value = id === null ? i18n.value.chart.facetAll : s ? i18n.value.chart.titled(expandedName.value, `${s.title} ${s.text}`) : expandedName.value
}

// ===== 鍵盤 =====

const hasData = (f: GridFacet): boolean => !!cellContent.value.get(f.id)?.layers.some((l) => l.data?.length)
/** 整個網格是一個 Tab 停駐點：上次停的那一格，裡面的方向鍵是逐點查看，Shift 加方向鍵才是換格 */
const tabCell = ref<string | null>(null)
const tabId = computed(() => {
  const list = gridFacets.value.filter(hasData)
  return (list.find((f) => f.id === tabCell.value) ?? list[0])?.id ?? null
})
const isChart = (target: EventTarget | null): target is HTMLElement => target instanceof HTMLElement && target.matches('.dual-axis-chart')

const STEPS: Record<string, readonly [row: number, col: number]> = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }
const relay: CellRelay = { x: null, series: -1, moving: false }
provide(CELL_RELAY, relay)
/** Shift 加方向鍵：換到隔壁那一格，接著看同一個 X；沒有資料的格子跳過。要比裡面的圖先收到，不然會變成換一點 */
function onCellKeydown(event: KeyboardEvent): void {
  const step = STEPS[event.key]
  if (!step || !event.shiftKey || isImeKey(event) || isShortcut(event) || !isChart(event.target) || expandedFacet.value) return
  event.preventDefault()
  event.stopPropagation()
  const from = gridFacets.value.find((f) => f.id === tabId.value)
  if (!from) return
  const line = gridFacets.value.filter((f) => hasData(f) && (step[0] ? f.col === from.col : f.row === from.row))
  const ahead = (f: GridFacet) => (f.row - from.row) * step[0] + (f.col - from.col) * step[1]
  const next = line.filter((f) => ahead(f) > 0).sort((a, b) => ahead(a) - ahead(b))[0]
  if (!next) return
  relay.moving = true
  tabCell.value = next.id
  void nextTick(() => {
    relay.moving = false
    containerRef.value?.querySelector<HTMLElement>('.dual-axis-chart[tabindex="0"]')?.focus()
  })
}

/** Esc 一次只收一層：裡面的圖自己的 → 放大的那一格 → 縮放；0 是縮放。這一格沒有放大，是跟著同一欄、同一列的，也一起回到全覽 */
function onKeydown(event: KeyboardEvent): void {
  if (isImeKey(event)) return
  if (event.key === 'Escape') {
    if (event.defaultPrevented) return
    if (props.expandable && expandedLocal.value !== null) setExpanded(null)
    else if (hasAnyZoom()) resetByChart()
    else return
    event.preventDefault()
  } else if (zoomFactor(event.key) === Infinity && !isShortcut(event) && isChart(event.target) && hasAnyZoom()) {
    resetByChart()
    liveText.value = i18n.value.chart.zoomedOut
  }
}

/** 放大一格（null 回到全部）；找不到那一格時不動 */
function setExpanded(id: string | null): void {
  if (id === expandedLocal.value || (id !== null && !props.data.some((d) => idOf(d) === id))) return
  const from = expandedLocal.value
  // 按下的按鈕會消失：原本焦點在圖裡時，接到對應的按鈕
  const hadFocus = !!containerRef.value?.contains(document.activeElement)
  showCell(id)
  if (!hadFocus) return
  void nextTick(() => {
    if (id !== null) backRef.value?.focus()
    else [...(containerRef.value?.querySelectorAll<HTMLElement>('[data-expand]') ?? [])].find((el) => el.dataset.expand === from)?.focus()
  })
}
/** 放大時換到上一格（−1）或下一格（1），依畫面順序由左到右、由上到下 */
function stepExpanded(dir: 1 | -1): void {
  const ids = fullLayout.gridFacets.value.map((f) => f.id)
  const at = ids.indexOf(expandedLocal.value ?? '')
  if (at >= 0) showCell(ids[(at + dir + ids.length) % ids.length])
}

// ===== 共用座標範圍（scales） =====

const sharedX = computed(() => unionDomain<XDomain>(allFacets.value.map((f) => f.xDomain)))
const sharedYLeft = computed(() => unionDomain<YDomain>(allFacets.value.map((f) => f.yLeftDomain)))
const sharedYRight = computed(() => unionDomain<YDomain>(allFacets.value.map((f) => f.yRightDomain)))
const fixX = computed(() => props.scales === 'fixed' || props.scales === 'free_y')
const fixY = computed(() => props.scales === 'fixed' || props.scales === 'free_x')

// ===== 計算每個圖表的 Domain（框選同步優先，其次是 scales 設定） =====
const getFacetXDomain = (facet: GridFacet) => {
  return getXDomain(props.syncMode, facet.col, fixX.value ? sharedX.value : facet.xDomain);
};

const getFacetYLeftDomain = (facet: GridFacet) => {
  return getYLeftDomain(props.syncMode, facet.row, fixY.value ? sharedYLeft.value : facet.yLeftDomain);
};

const getFacetYRightDomain = (facet: GridFacet) => {
  return getYRightDomain(props.syncMode, facet.row, fixY.value ? sharedYRight.value : facet.yRightDomain);
};

// ===== 事件處理（包裝 Composable 函數） =====
type BrushEmit = Parameters<typeof handleSelection>[5]

const handleSelectionChange = (event: FacetBrushEvent, facetId: string): void => {
  const facet = gridFacets.value.find(f => f.id === facetId);
  if (facet) {
    handleSelection(event, facetId, props.syncMode, facet.row, facet.col, emit as unknown as BrushEmit);
  }
};

const handleAxisDrag = (event: FacetAxisDragEvent, facetId: string): void => {
  const facet = gridFacets.value.find(f => f.id === facetId);
  if (facet) {
    handleDrag(event, facetId, props.syncMode, facet.row, facet.col, emit as unknown as BrushEmit);
  }
};

const handleResetZoom = (): void => {
  handleReset(emit as unknown as BrushEmit);
};
/** 在圖上按 Esc、0，或按它自己的重設鈕：它已經回到全覽了，一起縮放的跟著回去 */
const resetByChart = (): void => {
  handleReset(emit as unknown as BrushEmit, false);
};

// ===== 預設 tooltip =====
const tooltipInfo = (payload: TooltipPayload, facet: GridFacet) =>
  tooltipRows(payload, { yLeft: facet.yLeftAxisFormat, yRight: facet.yRightAxisFormat }, i18n.value)

// 容器元素對外開放，方便呼叫端量測尺寸或截圖
defineExpose({
  containerRef,
  /** 放大一格（「欄值-列值」；null 回到全部） */
  setExpanded,
  /** 改變欄列的排列 */
  setSort,
  /** 每格的摘要數字 */
  stats: () => props.data.map((d) => ({ x: d[props.xFacetVar], y: d[props.yFacetVar], value: cellStats.value.get(d)?.value ?? null })),
})
</script>

<style scoped>
@import './facetShared.css';

/*
 * 上面那一行：分面圖共用樣式（共用圖例、預設 tooltip、重設縮放按鈕），打包時內嵌進來，一樣是 scoped。
 * 🔧 原本用 <style scoped src="./facetShared.scss"> 引入：@vitejs/plugin-vue 處理共用的 src 樣式時，
 *    若 .scss 的請求先於 .vue 抵達（開發伺服器重啟、Windows 路徑大小寫不一致…），會退回只有
 *    styles[0] 的暫時描述，而這個區塊是第 2 個 → "Cannot read properties of undefined (reading 'scoped')"
 *    之後改用 Sass 的 @use，但引用組件庫的專案要另外安裝 sass 才打包得過，所以是一般的 CSS。
 */
.grid-facet-chart {
  position: relative;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
  background-color: rgb(var(--t-surface-secondary));
}
.grid-facet-chart.auto-resize {
  width: 100%;
  height: 100%;
}

.title-bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 12px;
}
.title-bar .title-text {
  /* 標題靠左，圖例與控制項靠右 */
  margin-right: auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 1rem;
  font-weight: 700;
  color: rgb(var(--t-content-primary));
}
.title-bar .shared-legend {
  justify-content: flex-end;
}

/* 捲動的框蓋滿整張圖；放得下時不捲也不裁切，跟沒有這一層一樣 */
.gf-scroller {
  position: absolute;
  inset: 0;
}
.gf-scroller.is-scrolling {
  overflow-x: auto;
  overflow-y: hidden;
}
.gf-scroller:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
}
/* 捲過去之後，列標題右邊畫一道陰影：格子是從底下滑過去的 */
.gf-scroller[data-more-start] .row-rail {
  box-shadow: 8px 0 8px -8px rgb(var(--t-content-primary) / 0.35);
}

.row-rail {
  position: sticky;
  left: 0;
  z-index: 10;
  height: 100%;
  background-color: rgb(var(--t-surface-secondary));
}

.gf-more {
  position: absolute;
  right: 0;
  bottom: 0;
  z-index: 10;
  width: 14px;
  background: linear-gradient(to left, rgb(var(--t-content-primary) / 0.18), transparent);
  opacity: 0;
  pointer-events: none;
}

.gf-scroller[data-more-end] ~ .gf-more {
  opacity: 1;
}

/* 欄標題的文字：格子只剩一部分在畫面上時，字還是看得到 */
.is-scrolling .col-header .header-text {
  position: sticky;
  left: var(--gf-rail);
  right: 0;
}

.col-header,
.row-header {
  background-color: rgb(var(--t-surface-secondary));
  z-index: 10;
}
.col-header .header-text,
.row-header .header-text {
  font-size: 0.875rem;
  color: rgb(var(--t-content-primary));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  padding: 0 8px;
}

/* 列表頭是窄欄（預設 80px）：允許換行，最多三行 */
.row-header .header-text {
  white-space: normal;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  line-height: 1.3;
}

.grid-cell {
  background-color: rgb(var(--t-surface-primary));
  /* 🔧 指到的格子用內框標示：原本的陰影要墊高 z-index 才看得到，格子裡的提示框就會被固定的列標題蓋住 */
}
@media (hover: hover) and (pointer: fine) {
  .grid-cell:hover::after {
    content: "";
    position: absolute;
    inset: 0;
    box-shadow: inset 0 0 0 1px rgb(var(--t-stroke-medium));
    pointer-events: none;
  }
}
/* 🔧 焦點框畫在格子裡面：畫在外面會被隔壁的格子蓋掉，只剩一個角（圖比格子多出框線的寬度，再往內一點） */
.grid-cell :deep(.dual-axis-chart:focus-visible) {
  outline-offset: -4px;
}
/* 只在外圍顯示座標軸標籤 */
.grid-cell:not(.grid-col-first) :deep(.y-axis-left text) {
  display: none;
}
.grid-cell:not(.grid-col-last) :deep(.y-axis-right text) {
  display: none;
}
.grid-cell:not(.grid-row-last) :deep(.x-axis text) {
  display: none;
}
/* 保留座標軸線條和刻度 */
.grid-cell :deep(.x-axis) path.domain,
.grid-cell :deep(.y-axis-left) path.domain,
.grid-cell :deep(.y-axis-right) path.domain {
  stroke: rgb(var(--t-stroke-medium));
  stroke-width: 1;
}
.grid-cell :deep(.x-axis) line,
.grid-cell :deep(.y-axis-left) line,
.grid-cell :deep(.y-axis-right) line {
  stroke: rgb(var(--t-stroke-default));
  stroke-width: 1;
}
/* 網格線 */
.grid-cell :deep(.grid-layer line) {
  stroke: rgb(var(--t-stroke-light));
  stroke-opacity: 0.5;
}

.cell-tools {
  position: absolute;
  top: 4px;
  z-index: 6;
  display: flex;
  align-items: center;
  gap: 4px;
}

.cell-stat {
  padding: 0 6px;
  border-radius: 9999px;
  background-color: rgb(var(--t-surface-primary) / 0.85);
  color: rgb(var(--t-content-primary));
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 20px;
  font-variant-numeric: tabular-nums;
}

.cell-expand {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 4px;
  background-color: rgb(var(--t-surface-primary) / 0.85);
  color: rgb(var(--t-content-secondary));
}
@media (hover: hover) and (pointer: fine) {
  .cell-expand:hover {
    color: rgb(var(--t-content-primary));
    background-color: rgb(var(--t-surface-tertiary));
  }
}
.cell-expand:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}

.gf-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .gf-link:hover {
    text-decoration: underline;
  }
}
.gf-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
