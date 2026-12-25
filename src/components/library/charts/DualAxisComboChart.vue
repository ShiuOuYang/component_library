<template>
  <div
    ref="containerRef"
    class="dual-axis-chart"
    :class="{ 'touch-pan-y touch-pinch-zoom': !brushEnabled }"
    :style="autoResize ? {} : { width: width + 'px', height: height + 'px' }"
    role="group"
    :tabindex="keyboard && hasData ? 0 : undefined"
    :aria-label="chartLabel"
    :aria-description="keyboard && hasData ? keyHint : undefined"
    @mousemove="onCrosshairMove"
    @mouseleave="onCrosshairLeave"
    @pointermove="onTouchMove"
    @keydown="onKeydown"
    @blur="leaveKeys"
  >
    <!--
      ✅ 大量資料模式：散點與長條畫在 Canvas 上（數萬個 SVG 節點光排版就要好幾秒）。
      疊在 SVG 下方、對齊繪圖區；SVG 沒有底色，折線、參考線、brush 都在它上面。
      不用 <foreignObject> 放進 SVG：Safari 對變形／裁切中的 foreignObject 長期有繪製錯位的問題
    -->
    <canvas
      ref="canvasRef"
      class="canvas-layer"
      :style="{ left: `${plotMargin.left}px`, top: `${plotMargin.top}px` }"
      aria-hidden="true"
    ></canvas>
    <svg ref="svgRef" :width="effectiveWidth" :height="effectiveHeight" :class="{ 'is-panning': isPanning }">
      <defs>
        <!-- 定義漸層、陰影等可重用的 SVG 元素 -->
        <clipPath :id="`clip-${chartId}`">
          <rect :width="chartWidth" :height="chartHeight" />
        </clipPath>
      </defs>

      <g ref="plotRef" :transform="`translate(${plotMargin.left}, ${plotMargin.top})`">
        <!-- 圖層順序很重要：背景 -> 網格 -> 圖表 -> 座標軸 -> 標題 -->
        <g ref="gridLayerRef" class="grid-layer" aria-hidden="true"></g>
        <!-- 類別軸：目前這一格的底色，畫在資料下面 -->
        <rect
          v-if="cursorView?.band"
          class="cursor-band"
          data-cursor-band
          data-export-ignore
          aria-hidden="true"
          :x="cursorView.band.x"
          y="0"
          :width="cursorView.band.w"
          :height="chartHeight"
        />

        <!-- ✅ 圖層容器：使用 clip-path 防止圖表超出範圍 -->
        <g :clip-path="`url(#clip-${chartId})`" aria-hidden="true">
          <!-- 資料多時各自成一層：滑過只動十字線與標記，長條、折線不用跟著重畫 -->
          <g ref="stackedBarLayerRef" class="stacked-bar-layer" :class="{ 'will-change-transform': many }"></g>
          <g ref="lineLayerRef" class="line-layer" :class="{ 'will-change-transform': many }"></g>
          <!-- ✅ Trigger 線圖層（在數據圖層之上，Brush 之下） -->
          <g ref="triggerLineLayerRef" class="trigger-line-layer"></g>
          <!-- ✅ 連動高亮：highlightKey 對到的資料點／長條畫上標記（SVG 與 Canvas 模式通用） -->
          <g ref="highlightLayerRef" class="highlight-layer"></g>
          <!-- ✅ 大量資料模式的 hover 標記（Canvas 上的點沒有 DOM 元素可以放大） -->
          <g ref="hoverLayerRef" class="hover-layer"></g>
          <!-- ✅ Brush 圖層 (必須在最上層以接收事件) -->
          <g v-if="brushEnabled" ref="brushLayerRef" class="brush-layer"></g>
        </g>

        <!-- 指到的資料：導引線與標記 -->
        <g v-if="cursorView" class="cursor-layer" data-export-ignore aria-hidden="true">
          <line v-if="cursorView.line !== null && !crosshairView" class="cursor-line" data-cursor-line :x1="cursorView.line" :x2="cursorView.line" y1="0" :y2="chartHeight" />
          <template v-for="m in cursorView.marks" :key="m.id">
            <circle v-if="m.kind === 'point'" class="cursor-point" data-cursor-mark :data-active="m.active || undefined" :cx="m.x" :cy="m.y" :r="m.active ? 6 : 4" :fill="m.color" />
            <rect v-else class="cursor-rect" data-cursor-mark data-active :x="m.x" :y="m.y" :width="m.w" :height="m.h" />
          </template>
        </g>

        <!-- 座標軸 -->
        <g ref="xAxisRef" :transform="`translate(0, ${chartHeight})`" class="x-axis" aria-hidden="true"></g>
        <g ref="yAxisLeftRef" class="y-axis-left" aria-hidden="true"></g>
        <g ref="yAxisRightRef" :transform="`translate(${chartWidth}, 0)`" class="y-axis-right" aria-hidden="true"></g>
        
        <!-- 圖例和標題 -->
        <g ref="legendLayerRef" class="legend-layer"></g>
        <g ref="titleLayerRef" class="title-layer"></g>
      </g>
    </svg>

    <p v-if="!hasData && emptyLabel" class="dac-empty text-sm text-content-tertiary" data-empty>{{ emptyLabel }}</p>

    <!-- 重設縮放：與 StatusScatterMap、分面圖同一個文字與樣式。上方留白太小時放進繪圖區右上角 -->
    <button
      data-export-ignore
      v-if="resetBtnShow && showResetButton && (brushEnabled || enableWheelZoom || enableAxisDrag)"
      type="button"
      class="absolute z-20 rounded-md border border-stroke-light bg-surface-primary/80 px-2.5 py-1 text-xs text-content-secondary shadow-sm backdrop-blur hover:bg-surface-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target-sm"
      :style="resetPosition"
      @click="handleResetZoom"
    >
      {{ i18n.chart.resetZoom }}
    </button>

    <!-- 十字線：滑鼠所在的 X，或外部指定的 crosshairValue（多張圖同步） -->
    <div
      v-if="crosshairView"
      class="chart-crosshair"
      data-export-ignore
      aria-hidden="true"
      :style="{ left: `${plotMargin.left + crosshairView.x}px`, top: `${plotMargin.top}px`, height: `${chartHeight}px` }"
    >
      <span v-if="crosshairView.label" class="chart-crosshair-label">{{ crosshairView.label }}</span>
    </div>

    <!-- 有圖層被隱藏時，繪圖區左上角提示並可一鍵顯示全部（放在繪圖區內，不壓到標題） -->
    <div
      v-if="hiddenLayerCount > 0"
      class="dac-hidden"
      data-hidden-layers
      data-export-ignore
      :style="{ left: `${plotMargin.left + 4}px`, top: `${plotMargin.top + 4}px`, maxWidth: `${Math.max(120, chartWidth - 8)}px` }"
    >
      <span>{{ i18n.chart.hiddenSeriesCount(hiddenLayerCount) }}</span>
      <button type="button" class="dac-link touch-target" data-export-ignore data-show-all-layers @click="showAllLayers">{{ i18n.chart.showAllSeries }}</button>
    </div>
    <span class="sr-only" aria-live="polite" data-layer-announce>{{ layerLive }}</span>

    <!-- 提示框：可用插槽換成自己的；沒有插槽、也沒有自己監聽 tooltip-show 時顯示內建的 -->
    <slot 
      name="tooltip" 
      :tooltip-data="tooltipData" 
      :tooltip-visible="tooltipVisible"
    >
      <div
        v-if="tooltipBox && usesBuiltIn()"
        v-tip
        class="pointer-events-none absolute z-30 min-w-36 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
        role="tooltip"
        :style="tooltipBox.style"
        data-tooltip
        data-export-ignore
      >
        <div v-if="tooltipBox.x" class="font-medium text-content-primary" data-tooltip-x>{{ tooltipBox.x }}</div>
        <div
          v-for="(row, i) in tooltipBox.rows"
          :key="i"
          class="flex items-center gap-1.5 tabular-nums"
          :class="row.active && tooltipBox.rows.length > 1 ? 'font-medium' : ''"
          :data-active="row.active || undefined"
          data-tooltip-row
        >
          <span class="inline-block size-2 shrink-0 rounded-full" :style="{ background: row.color }" aria-hidden="true"></span>
          <span class="max-w-48 whitespace-normal break-words" :class="row.active ? 'text-content-primary' : 'text-content-secondary'">{{ row.label }}</span>
          <span class="ml-auto pl-3 text-content-primary">{{ row.text }}</span>
        </div>
        <div v-if="tooltipBox.more" class="text-content-tertiary" data-tooltip-more>{{ i18n.dualAxis.more(tooltipBox.more) }}</div>
        <div v-if="tooltipBox.total" class="mt-0.5 flex border-t border-stroke-light pt-0.5 tabular-nums" data-tooltip-total>
          <span class="text-content-secondary">{{ i18n.chart.total }}</span>
          <span class="ml-auto pl-3 font-medium text-content-primary">{{ tooltipBox.total }}</span>
        </div>
      </div>
    </slot>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, watchEffect, onMounted, onUnmounted, useId, type Ref } from 'vue';
import * as d3 from 'd3';
import { useD3Brush } from './composables/useD3Brush';
import { useChartScales } from './composables/useChartScales';
import type {
  BrushMode,
  ChartAxisDomainEvent,
  ChartLayer,
  ChartLayerEvent,
  ChartMargin,
  ChartReadyEvent,
  ChartResizeEvent,
  ChartSelectionEvent,
  ContinuousScaleType,
  TooltipPayload,
  XDomain,
  XScaleType,
  YDomain,
} from './types/chart.types'
import type { TriggerLine } from './composables/faceChart/useFacetLayout'
import type { DualAxisContext } from './composables/dualAxis/context'
import { TITLE_FONT, yTickCountFor } from './composables/dualAxis/frameLayout'
import { useTooltip } from './composables/dualAxis/useTooltip'
import { useHighlight } from './composables/dualAxis/useHighlight'
import { useLargeData } from './composables/dualAxis/useLargeData'
import { useBrushZoom } from './composables/dualAxis/useBrushZoom'
import { useAxisDrag } from './composables/dualAxis/useAxisDrag'
import { useWheelZoom } from './composables/dualAxis/useWheelZoom'
import { useCrosshair } from './composables/dualAxis/useCrosshair'
import { useFrameLayout } from './composables/dualAxis/useFrameLayout'
import { useFrameRenderers } from './composables/dualAxis/useFrameRenderers'
import { useLayerRenderers } from './composables/dualAxis/useLayerRenderers'
import { usePlotCursor } from './composables/dualAxis/usePlotCursor'
import { useAutoResize } from './composables/useAutoResize'
import { useOwnTooltip } from './composables/useOwnTooltip'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { formatXValue, layerLabel, layerPaints } from './composables/faceChart/facetHelpers'
import { animate as animateFor, createMotion } from './utils/animate'
import { zoomFactor } from './utils/keyZoom'
import { cornerWidth } from './utils/cornerRoom'
import { estimateTextWidth } from './utils/chartText'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { useLocale } from '../shared/config'
import { barSpacing, domainsOverlap, dualAxisLayerKey, filterVisibleLayers, pixelsPerUnit } from './composables/dualAxis/helpers'
import { useKeepFocus } from './composables/useKeepFocus'
import { MANY_DOTS } from './utils/thin'
import { isImeKey, isShortcut } from '../shared/typing';

/**
 * DualAxisComboChart —— 雙軸組合圖
 *
 * 這個檔案只放 props、狀態（縮放範圍、比例尺、尺寸）、生命週期與主渲染循環；
 * 版面、框選、拖曳軸、滾輪縮放、大量資料、提示與鍵盤、高亮、十字線與各圖層的繪製都在 composables/dualAxis/。
 */

export interface DualAxisComboChartProps {

  // === 基礎配置 ===
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  /**
   * 四周留白；沒給的那幾邊由圖表決定：上方看有沒有標題，下方依 X 標籤的角度、軸標題與圖例的列數，
   * 左右固定 80（圖寬不到 480 時依刻度文字的寬度縮小）
   */
  margin?: Partial<ChartMargin>

  // === 圖層配置 ===
  /**
   * 圖層陣列。一張圖可疊多個圖層（例如柱狀 + 折線雙軸），
   * 每個圖層各自帶資料與取值函式，並以 yAxis 指定掛在哪一側。
   */
  layers: ChartLayer[]

  // === X 軸配置 ===
  xScaleType?: XScaleType
  xDomain?: XDomain | null
  xAxisLabel?: string
  xAxisFormat?: ((value: never) => string) | null
  xAxisLabelRotate?: number

  // === 左 Y 軸配置 ===
  yLeftScaleType?: ContinuousScaleType
  yLeftDomain?: YDomain | null
  yLeftAxisLabel?: string
  yLeftAxisFormat?: ((value: number) => string) | null

  // === 右 Y 軸配置 ===
  yRightScaleType?: ContinuousScaleType
  yRightDomain?: YDomain | null
  yRightAxisLabel?: string
  yRightAxisFormat?: ((value: number) => string) | null

  // === 視覺配置 ===
  title?: string
  showGrid?: boolean
  animationDuration?: number
  /** 沒有資料時顯示的文字；空字串為不顯示 */
  emptyText?: string

  // === 互動配置 ===
  enableBrush?: boolean
  brushMode?: BrushMode
  enableAxisDrag?: boolean
  showResetButton?: boolean
  /**
   * 滑鼠滾輪縮放（像 Allegro）：在繪圖區以游標那一點為中心，X 與 Y 同時縮放；
   * 在 X 軸或左右 Y 軸的刻度上滾只縮放那一軸。觸控板左右滑動（或 Shift + 滾輪）平移 X 軸，
   * 按住滑鼠中鍵拖曳平移。已在全覽時往外滾會交還給頁面捲動。
   */
  enableWheelZoom?: boolean
  /** 在繪圖區滾動時縮放哪些軸：'xy' 同時縮放 X 與 Y（以游標為中心）；'x' 只縮放 X（Y 維持不動） */
  wheelZoomAxes?: 'xy' | 'x'
  /**
   * 縮小與平移限制在資料範圍內（全覽時往外滾交還給頁面捲動）。
   * 預設 false：像 Allegro，可以縮到比全覽還小、平移到資料範圍外 ——
   * 游標在圖上時滾輪一律由圖表處理，頁面上圖表很多時可搭配 wheelZoomModifier='ctrl'
   */
  limitZoomToData?: boolean
  /** 要按住哪個鍵才用滾輪縮放（'ctrl' 也接受 Mac 的 ⌘）；頁面上圖表很多時可設 'ctrl' 避免捲動頁面時誤觸 */
  wheelZoomModifier?: 'none' | 'ctrl' | 'alt'
  /** 最大放大倍率（相對全覽範圍） */
  maxZoomScale?: number
  /**
   * 內建提示框。預設自動：用了 tooltip 插槽、或自己監聽 tooltip-show 時不顯示，才不會出現兩個；
   * true 為一律顯示、false 為一律不顯示（事件照樣送出）
   */
  enableTooltip?: boolean
  /**
   * 什麼時候出現提示：'item' 滑到點或長條上；'axis' 滑鼠在繪圖區任何位置都讀最近的 X，並畫導引線與每條線的位置。
   * 'auto' 依圖層決定：用內建提示框、而且有不畫圓點的折線時用 'axis'（沒有東西可以滑到），其餘用 'item'
   */
  tooltipTrigger?: 'auto' | 'item' | 'axis'
  /** 可以用鍵盤逐筆查看（圖表成為一個 Tab 停駐點）；外層自己處理方向鍵時關掉 */
  keyboard?: boolean

  // === 連動高亮 ===
  /**
   * 要高亮的資料鍵（例如表格滑過的那一列、外部選取的批號）。
   * 每筆資料的鍵由圖層的 keyFn(datum, index) 產生；沒有 keyFn 時用 X 值（Date 以 ISO 字串比對）。
   * 對到的點與長條畫上標記，其餘的 SVG 元素淡化；null 取消高亮。
   * 搭配 layer-hover / layer-click 事件帶出的 key，就能雙向連動。
   */
  highlightKey?: string | number | Date | null

  // === 大量資料 ===
  /**
   * 圖層「目前可見」的資料筆數超過此值時切換為大量資料模式：
   * 折線依像素降採樣（不畫圓點）、散點與長條改畫在 Canvas 上；滑鼠提示仍指到每一筆原始資料。
   * 放大到可見筆數低於此值時自動切回一般 SVG 模式。
   */
  largeDataThreshold?: number

  // === Trigger 線配置（管制圖、良率分析圖） ===
  /** 參考線，例如規格上下限或良率門檻 */
  triggerLines?: TriggerLine[]

  // === 十字線（多張圖同步） ===
  /** 滑鼠在繪圖區時畫一條垂直十字線並送出 crosshair-move（該位置的 X 值） */
  crosshair?: boolean
  /**
   * 由外部指定十字線的 X 值（例如另一張圖 crosshair-move 送出的值）。
   * 滑鼠在本圖的繪圖區時以滑鼠位置為準；搭配 useChartSync() 不必自己接線
   */
  crosshairValue?: number | string | Date | null
  /**
   * 隱藏的圖層（v-model:hidden-layers）；值是圖層的 name，沒有 name 時用圖例文字或 layer-索引。
   * 隱藏只影響繪製，座標軸範圍不變，切換時不會跳動
   */
  hiddenLayers?: string[]
  /** 點圖例（或鍵盤 Enter／空白鍵）可切換圖層顯示 */
  layerToggle?: boolean
}

/**
 * 元件的事件（拆出去的 composables 用同一份型別）
 * @internal
 */
export interface DualAxisComboChartEmits {
  'layer-click': [payload: ChartLayerEvent]
  'layer-hover': [payload: ChartLayerEvent]
  'tooltip-show': [payload: TooltipPayload]
  'tooltip-hide': []
  'chart-ready': [payload: ChartReadyEvent]
  /** 圖表尺寸變化（autoResize） */
  'chart-resize': [payload: ChartResizeEvent]
  /** Brush 選取範圍改變 */
  'selection-change': [payload: ChartSelectionEvent]
  /** 重置縮放 */
  'zoom-reset': []
  /** 座標軸拖曳平移 */
  'axis-drag': [payload: ChartAxisDomainEvent]
  /** 滾輪縮放／平移；domain 為 null 代表回到全覽 */
  'wheel-zoom': [payload: ChartAxisDomainEvent]
  /** 十字線移動（crosshair 開啟時）：滑鼠所在的 X 值；離開繪圖區時為 null */
  'crosshair-move': [value: number | string | Date | null]
  /** 隱藏的圖層變更（v-model:hidden-layers） */
  'update:hiddenLayers': [keys: string[]]
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const props = withDefaults(defineProps<DualAxisComboChartProps>(), {
  width: 800,
  height: 500,
  autoResize: false,
  debounceDelay: 150,
  margin: undefined,
  xScaleType: 'band',
  xDomain: null,
  xAxisLabel: '',
  xAxisFormat: null,
  xAxisLabelRotate: 0,
  yLeftScaleType: 'linear',
  yLeftDomain: null,
  yLeftAxisLabel: '',
  yLeftAxisFormat: null,
  yRightScaleType: 'linear',
  yRightDomain: null,
  yRightAxisLabel: '',
  yRightAxisFormat: null,
  title: '',
  emptyText: undefined,
  showGrid: true,
  animationDuration: 750,
  enableBrush: true,
  brushMode: 'xy',
  enableAxisDrag: true,
  showResetButton: true,
  enableWheelZoom: true,
  wheelZoomAxes: 'xy',
  limitZoomToData: false,
  wheelZoomModifier: 'none',
  maxZoomScale: 10000,
  // 沒給時要分得出來（布林 prop 沒寫會被 Vue 當成 false）
  enableTooltip: undefined,
  tooltipTrigger: 'auto',
  keyboard: true,
  largeDataThreshold: 2000,
  highlightKey: null,
  triggerLines: () => [],
  crosshair: false,
  crosshairValue: null,
  hiddenLayers: () => [],
  layerToggle: true,
})

const emit = defineEmits<DualAxisComboChartEmits>();
useKeepFocus()

// === Refs ===
// 每個圖層是一個 <g>；D3 直接操作這些節點做 enter-update-exit
const containerRef = ref<HTMLDivElement | null>(null);
const svgRef = ref<SVGSVGElement | null>(null);
const gridLayerRef = ref<SVGGElement | null>(null);
const stackedBarLayerRef = ref<SVGGElement | null>(null);
const lineLayerRef = ref<SVGGElement | null>(null);
const triggerLineLayerRef = ref<SVGGElement | null>(null);
const xAxisRef = ref<SVGGElement | null>(null);
const yAxisLeftRef = ref<SVGGElement | null>(null);
const yAxisRightRef = ref<SVGGElement | null>(null);
const legendLayerRef = ref<SVGGElement | null>(null);
const titleLayerRef = ref<SVGGElement | null>(null);
const brushLayerRef = ref<SVGGElement | null>(null);
const plotRef = ref<SVGGElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);
const hoverLayerRef = ref<SVGGElement | null>(null);
const highlightLayerRef = ref<SVGGElement | null>(null);

/**
 * 每個實例的唯一 id。
 * 用來組 clip-path 的 id，避免同頁多張圖互相覆蓋彼此的裁切區域。
 */
// useId：SSR 與用戶端一致（原本 Math.random() 會造成 hydration 不一致）
const chartId = ref(`chart-${useId()}`);
// === 響應式尺寸管理 ===
/** 上次通知使用端的大小 */
let told = { width: props.width, height: props.height };
const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (size) => {
  if (size.width === told.width && size.height === told.height) return;
  told = size;
  emit('chart-resize', { ...size, chartWidth: chartWidth.value, chartHeight: chartHeight.value });
});

// === Brush 功能整合 ===
// 框選事件由本元件的 handleBrushEnd 自己發（含 mode 與左右 Y 軸），不經過 composable
const { resetBtnShow } = useD3Brush();

// 儲存當前的 domain（用於 Brush 縮放）
const currentXDomain = ref<XDomain | null>(null) as Ref<XDomain | null>;
const currentYLeftDomain = ref<YDomain | null>(null) as Ref<YDomain | null>;
const currentYRightDomain = ref<YDomain | null>(null) as Ref<YDomain | null>;

// 標記是否為本地 Brush 操作（用於區分自己 Brush vs 外部同步）
const isLocalBrush = ref(false);

// === 計算屬性 ===
/** 每個圖層的顏色；以全部圖層計算，切換顯示時顏色才不會換掉 */
const paints = computed(() => layerPaints(props.layers, i18n.value));
const paintAt = (index: number): string => paints.value[index];

// 四周留白、圖例排列與繪圖區大小
const layout = useFrameLayout({
  props,
  i18n,
  effectiveWidth,
  effectiveHeight,
  baseXDomain: () => baseXDomain.value,
  yBounds: (side) => (side === 'left' ? yLeftZoomBounds : yRightZoomBounds).value,
  paintAt,
});
const { chartWidth, chartHeight, plotMargin } = layout;

/** 依繪圖區大小決定刻度數量：約每 32px 一個 Y 刻度、每 70px 一個 X 刻度 */
const yTickCount = computed(() => yTickCountFor(chartHeight.value));
const xTickCount = computed(() => Math.max(2, Math.min(12, Math.floor(chartWidth.value / 70))));


// === 使用 Chart Scales Composable ===
const {
  xScale,
  yLeftScale,
  yRightScale,
  processedLeftLayers,   // ✅ 已過濾數據的左側圖層
  processedRightLayers,  // ✅ 已過濾數據的右側圖層
  xZoomBounds,
  yLeftBaseDomain,
  yRightBaseDomain,
  yLeftZoomBounds,
  yRightZoomBounds,
  baseXDomain
} = useChartScales(
  props,
  chartWidth,
  chartHeight,
  currentXDomain,
  currentYLeftDomain,
  currentYRightDomain
);

// === 圖層顯示切換 ===
const hiddenLocal = ref<string[]>([...props.hiddenLayers]);
const layerLive = ref('');
watch(
  () => props.hiddenLayers,
  (v) => { hiddenLocal.value = [...(v ?? [])]; }
);
const hiddenLayerSet = computed(() => new Set(hiddenLocal.value));
/** 每個圖層的識別鍵，分左右兩側（順序與 processedLeft/RightLayers 一致） */
const sideLayerKeys = computed(() => {
  const left: string[] = [];
  const right: string[] = [];
  props.layers.forEach((l, i) => (l.yAxis === 'right' ? right : left).push(dualAxisLayerKey(l, i)));
  return { left, right };
});
const visibleLeftLayers = computed(() => filterVisibleLayers(processedLeftLayers.value, sideLayerKeys.value.left, hiddenLayerSet.value));
const visibleRightLayers = computed(() => filterVisibleLayers(processedRightLayers.value, sideLayerKeys.value.right, hiddenLayerSet.value));
/** 看得到的資料多：圖層要不要自成一層（一層要占顯示記憶體，資料少時不用） */
const many = computed(() => [...visibleLeftLayers.value, ...visibleRightLayers.value].reduce((sum, l) => sum + (l.data?.length ?? 0), 0) > MANY_DOTS);
/** 處理過的圖層，照 layers 的順序（上面是分左右兩側的） */
const orderedLayers = computed(() => {
  let left = 0;
  let right = 0;
  return props.layers.map((l) => (l.yAxis === 'right' ? processedRightLayers.value[right++] : processedLeftLayers.value[left++]));
});
const visibleLayers = computed(() => filterVisibleLayers(orderedLayers.value, props.layers.map(dualAxisLayerKey), hiddenLayerSet.value));
/** 處理過的圖層在 layers 裡的位置（隱藏其他圖層時不會變） */
const layerIndexOf = (layer: ChartLayer): number => Math.max(0, orderedLayers.value.indexOf(layer));
const paintOf = (layer: ChartLayer): string => paintAt(layerIndexOf(layer));
/**
 * 相鄰長條最小的間距。
 * 🔧 用全部的資料算：原本只看畫面上剩下的，放大到只剩一根時變成固定的 24px，
 *    分面圖裡被框選的那一格長條就比其他格細
 */
const spacing = computed(() => (props.xScaleType === 'band' ? 0 : barSpacing(props.layers.filter((l, i) => l.type === 'bar' && !hiddenLayerSet.value.has(dualAxisLayerKey(l, i))), props.xScaleType)));
const barGap = computed(() => (xScale.value && spacing.value ? spacing.value * pixelsPerUnit(xScale.value, props.xScaleType) : 0));
const hasData = computed(() => props.layers.some((l) => !!l.data?.length));
const emptyLabel = computed(() => props.emptyText ?? i18n.value.chart.noData);
/** 給螢幕報讀器的名稱：標題、有哪些系列、X 的範圍 */
const chartLabel = computed(() => {
  const title = props.title || i18n.value.dualAxis.title;
  const domain = baseXDomain.value;
  if (!hasData.value || !domain?.length) return i18n.value.chart.empty(title);
  const names = visibleLayers.value.filter((l) => l.type !== 'trigger-line' && l.tooltip !== false).flatMap((l) => (l.type === 'stacked-bar' ? (l.stackKeys ?? []) : [layerLabel(l, i18n.value)]));
  const xText = (v: unknown) => formatXValue(v, props.xAxisFormat, i18n.value);
  return i18n.value.dualAxis.summary(title, names.join(i18n.value.chart.listSeparator), xText(domain[0]), xText(domain[domain.length - 1]));
});
function setHiddenLayers(next: string[], msg: string): void {
  hiddenLocal.value = next;
  emit('update:hiddenLayers', [...next]);
  layerLive.value = msg;
}
function toggleLayer(key: string, label: string): void {
  const hidden = hiddenLocal.value.includes(key);
  setHiddenLayers(
    hidden ? hiddenLocal.value.filter((k) => k !== key) : [...hiddenLocal.value, key],
    hidden ? i18n.value.chart.seriesShown(label) : i18n.value.chart.seriesHidden(label)
  );
}
function showAllLayers(): void {
  if (!hiddenLocal.value.length) return;
  setHiddenLayers([], i18n.value.chart.showAllSeries);
}
/** 目前真的有對到圖層的隱藏數（傳進不存在的鍵不算） */
const hiddenLayerCount = computed(() =>
  [...sideLayerKeys.value.left, ...sideLayerKeys.value.right].filter((k) => hiddenLayerSet.value.has(k)).length
);

// === 動畫 ===
const motion = createMotion();
/** 這一次重畫的動畫時長：主渲染循環開頭決定（只是改大小、正在縮放時是 0） */
let renderDuration = 0;

/** 依這一次的動畫時長套用；時長為 0 時直接設定 */
const animate: DualAxisContext['animate'] = (selection, duration = renderDuration, ease) => animateFor(selection, duration, ease);

// === 拆出去的功能（composables/dualAxis/*）===
const brushEnabled = computed(() => props.enableBrush && props.brushMode !== 'none');

// 共用的狀態與比例尺放進 ctx；各 composable 只拿自己需要的
const ctx: DualAxisContext = {
  props,
  emit,
  brushEnabled,
  hiddenLayerSet,
  toggleLayer,
  i18n,
  containerRef,
  svgRef,
  gridLayerRef,
  stackedBarLayerRef,
  lineLayerRef,
  triggerLineLayerRef,
  xAxisRef,
  yAxisLeftRef,
  yAxisRightRef,
  legendLayerRef,
  titleLayerRef,
  brushLayerRef,
  plotRef,
  canvasRef,
  hoverLayerRef,
  highlightLayerRef,
  visibleLayers,
  paintOf,
  layerIndexOf,
  layout,
  chartWidth,
  chartHeight,
  xTickCount,
  yTickCount,
  barGap,
  xScale,
  yLeftScale,
  yRightScale,
  processedLeftLayers: visibleLeftLayers,
  processedRightLayers: visibleRightLayers,
  xZoomBounds,
  yLeftBaseDomain,
  yRightBaseDomain,
  yLeftZoomBounds,
  yRightZoomBounds,
  baseXDomain,
  currentXDomain,
  currentYLeftDomain,
  currentYRightDomain,
  isLocalBrush,
  resetBtnShow,
  duration: () => renderDuration,
  animate,
};

const ownTooltip = useOwnTooltip();
/** 用內建的提示框；enableTooltip 明確給 true 時，有監聽 tooltip-show 也照樣顯示 */
const usesBuiltIn = (): boolean => !ownTooltip.hasSlot() && (props.enableTooltip ?? !ownTooltip.listens());

const { onCrosshairMove, onCrosshairLeave, setCrosshair, crosshairView } = useCrosshair(ctx);
const vTip = useTooltipFit();
const tooltip = useTooltip(ctx);
const { tooltipData, tooltipVisible } = tooltip;
const { onWheel, onPanMouseDown, isPanning, zoomByKey, revealX, disposeWheelZoom } = useWheelZoom(ctx);
const plotCursor = usePlotCursor(ctx, {
  ...tooltip,
  revealX,
  setCrosshair,
  isLargeLayer: (count) => count > props.largeDataThreshold,
  usesBuiltIn,
  announce: (text) => { layerLive.value = text; },
});
const { tooltipView, cursorView, handleLayerHover, handleLayerLeave, hoverAxisAt, clickAxis, moveByKey, zoomCenter, announceView, dismiss, leaveKeys, handOver, takeOver } = plotCursor;
const { renderHighlight, registerPointHighlights, addHighlightSource, resetHighlightSources } = useHighlight(ctx);
const large = useLargeData(ctx, { handleLayerHover, handleLayerLeave, hoverAxisAt, clickAxis });
const { renderBrush, handleResetZoom } = useBrushZoom(ctx, {
  handleLayerHover,
  handleLayerLeave,
  hoverAxisAt,
  clickAxis,
  hoverLargeAt: large.hoverLargeAt,
  largeHitAt: large.largeHitAt,
  clearLargeHover: large.clearLargeHover,
});
const { renderAxisDrag } = useAxisDrag(ctx);
const { renderGrid, renderAxes, renderTitle, renderLegend } = useFrameRenderers(ctx);
const { renderStackedBars, renderLines, renderScatter, renderTriggerLines } = useLayerRenderers(ctx, {
  handleLayerHover,
  handleLayerLeave,
  addHighlightSource,
  registerPointHighlights,
  isLargeLayer: large.isLargeLayer,
  projectPoints: large.projectPoints,
  drawPointsOnCanvas: large.drawPointsOnCanvas,
  createRectBatch: large.createRectBatch,
  drawRectsOnCanvas: large.drawRectsOnCanvas,
  registerLargeHits: large.registerLargeHits,
});
const { onSvgMouseMove, onSvgMouseLeave, onSvgClick } = large;
const { onPointermove: onTouchMove } = useTouchHover(containerRef, {
  clear: () => {
    onCrosshairLeave();
    onSvgMouseLeave();
  },
  // 可以框選時，左右滑就是框選
  follow: (event) => {
    if (brushEnabled.value) return;
    onCrosshairMove(event);
    if (!hoverAxisAt(event)) handleLayerLeave();
  },
  data: () => props.layers,
  settle: () => renderDuration,
});

/** 放大中的範圍和新資料完全沒有重疊（例如換了查詢條件、類別整批換掉）：回到全覽，不然整張圖是空的 */
watch(baseXDomain, (base) => {
  const zoomed = currentXDomain.value;
  if (!zoomed?.length || !base?.length) return;
  if (!domainsOverlap(zoomed, base, props.xScaleType === 'band')) handleResetZoom();
});

/** 分面圖換格。🔧 拿掉焦點所在元素的 tabindex 時瀏覽器不送 blur，游標與提示要自己收 */
watch(() => props.keyboard, (on) => {
  if (on) takeOver();
  else handOver();
});

/** 內建提示框的內容與位置 */
const tooltipBox = computed(() => {
  const view = tooltipView.value;
  const at = tooltipData.value?.position;
  if (!view || !at || at.containerX === null || at.containerY === null) return null;
  return { ...view, style: tooltipPlacement(at.containerX, at.containerY, effectiveWidth.value, effectiveHeight.value) };
});

/** 重設鈕：上方留白放得下就放在圖的右上角，否則放進繪圖區；🔧 圖窄、會蓋住標題時也是 */
const resetPosition = computed(() => {
  const { top, left, right } = plotMargin.value;
  const titleWidth = Math.min(estimateTextWidth(props.title, TITLE_FONT), chartWidth.value + 2 * Math.min(left, right));
  const free = !props.title || left + (chartWidth.value + titleWidth) / 2 < effectiveWidth.value - cornerWidth(i18n.value.chart.resetZoom);
  return top >= 36 && free ? { right: '8px', top: '8px' } : { right: `${right + 4}px`, top: `${top + 4}px` };
});

/** 滑鼠可以縮放的圖，鍵盤也可以 */
const zoomable = computed(() => brushEnabled.value || props.enableWheelZoom);
const keyHint = computed(() => i18n.value.dualAxis.keyHint + (zoomable.value ? i18n.value.chart.clauseSeparator + i18n.value.chart.zoomKeys : ''));

function onKeydown(event: KeyboardEvent): void {
  if (isImeKey(event)) return;
  if (!props.keyboard || event.defaultPrevented || isShortcut(event)) return;
  if (event.key === 'Escape') {
    // 先收提示框與游標，再回到全覽；都沒有時交給外層（關閉對話框、結束放大檢視）
    if (dismiss()) event.preventDefault();
    else if (resetBtnShow.value) {
      event.preventDefault();
      handleResetZoom();
    }
    return;
  }
  // 焦點在圖例、按鈕上時，方向鍵與 Enter 是它們的
  if (event.target !== event.currentTarget) return;
  const k = zoomable.value ? zoomFactor(event.key) : null;
  if (k === null) {
    if (moveByKey(event.key)) event.preventDefault();
    return;
  }
  event.preventDefault();
  const done = Number.isFinite(k) ? zoomByKey(k, zoomCenter()) : 'whole';
  if (!done || (done === 'whole' && !resetBtnShow.value)) return;
  // 0，或再縮小就是全部：跟按「重設縮放」一樣
  if (done === 'whole') handleResetZoom();
  announceView();
}

// === 主渲染循環 ===
let lastHiddenSig = '';
watchEffect(() => {
  const hiddenSig = hiddenLocal.value.join('\u0000');
  if (hiddenSig !== lastHiddenSig) {
    lastHiddenSig = hiddenSig;
    if (lineLayerRef.value) d3.select(lineLayerRef.value).selectAll('*').remove();
  }
  renderDuration = motion(effectiveWidth.value, effectiveHeight.value, resetBtnShow.value ? 0 : props.animationDuration);
  resetHighlightSources(); // 各圖層渲染時重新登記高亮來源
  large.beginCanvasFrame(); // ✅ 大量資料模式的 Canvas 與命中測試資料每輪重建
  renderGrid();
  renderAxes();
  renderStackedBars();
  renderLines();
  renderScatter(); // ✅ 渲染散點圖
  renderTriggerLines(); // ✅ 渲染 Trigger 線（管制圖參考線）
  renderHighlight(); // ✅ 連動高亮（要在所有資料圖層之後）
  renderTitle();
  renderLegend();
  renderBrush(); // ✅ 渲染 Brush 功能
  renderAxisDrag(); // ✅ 渲染座標軸拖曳功能
});

// === 🔧 監聽外部 domain 變化（處理分面同步） ===
watch(
  () => [props.xDomain, props.yLeftDomain, props.yRightDomain],
  (newDomains, oldDomains) => {
    // 只有當不是本地 Brush 且 domain 確實改變時，才清除 selection
    if (!isLocalBrush.value && brushLayerRef.value) {
      const [newX, newYLeft, newYRight] = newDomains;
      const [oldX, oldYLeft, oldYRight] = oldDomains || [];
      
      const hasChange = 
        JSON.stringify(newX) !== JSON.stringify(oldX) ||
        JSON.stringify(newYLeft) !== JSON.stringify(oldYLeft) ||
        JSON.stringify(newYRight) !== JSON.stringify(oldYRight);
      
      if (hasChange) {
        // 外部 domain 改變（其他分面 Brush），清除本地的 selection overlay
        const brushLayer = d3.select(brushLayerRef.value);
        const brush = props.brushMode === 'xy' ? d3.brush() : d3.brushX();
        brushLayer.call(brush.move, null);
        
        // 同步更新 currentDomain（避免顯示舊的縮放）
        currentXDomain.value = null;
        currentYLeftDomain.value = null;
        currentYRightDomain.value = null;
        // 🔧 縮放狀態清掉了，重置按鈕也要跟著收起
        resetBtnShow.value = false;
      }
    }
    
    // 重置 isLocalBrush 標記（下次 Brush 時會重新設置）
    if (isLocalBrush.value) {
      isLocalBrush.value = false;
    }
  },
  { deep: true }
);

/** 註冊了滾輪與 hover 監聽的 SVG 元素 */
let listenerTarget: SVGSVGElement | null = null;

onMounted(() => {
  // 滾輪要能 preventDefault（攔下頁面捲動），必須註冊成非 passive。
  // 🔧 記住元素本身：卸載時 template ref 已被清成 null，拿 svgRef 會移除不到監聽
  listenerTarget = svgRef.value;
  listenerTarget?.addEventListener('wheel', onWheel, { passive: false });
  listenerTarget?.addEventListener('mousemove', onSvgMouseMove);
  listenerTarget?.addEventListener('mouseleave', onSvgMouseLeave);
  listenerTarget?.addEventListener('mousedown', onPanMouseDown);
  listenerTarget?.addEventListener('click', onSvgClick);

  emit('chart-ready', {
    scales: { x: xScale.value, yLeft: yLeftScale.value, yRight: yRightScale.value },
    dimensions: { width: chartWidth.value, height: chartHeight.value }
  });
});

onUnmounted(() => {
  // 滾輪縮放與大量資料 hover
  disposeWheelZoom();
  listenerTarget?.removeEventListener('wheel', onWheel);
  listenerTarget?.removeEventListener('mousemove', onSvgMouseMove);
  listenerTarget?.removeEventListener('mouseleave', onSvgMouseLeave);
  listenerTarget?.removeEventListener('mousedown', onPanMouseDown);
  listenerTarget?.removeEventListener('click', onSvgClick);
  listenerTarget = null;
  large.disposeLargeData();
});

// SVG 與容器對外開放，方便呼叫端截圖或量測
defineExpose({
  containerRef,
  svgRef,
  /** 切換圖層顯示（key 為圖層 name，或圖例文字、layer-索引） */
  toggleLayer: (key: string) => toggleLayer(key, key),
  /** 顯示全部圖層 */
  showAllLayers,
  /** 目前隱藏的圖層鍵 */
  hiddenLayers: () => [...hiddenLocal.value],
})
</script>

<style scoped>
/* 中鍵拖曳平移中 */
svg.is-panning,
svg.is-panning * {
  cursor: grabbing !important;
}

.dual-axis-chart {
  position: relative;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
}

/* 十字線：與 FacetedChart 同一個樣式 */
.chart-crosshair {
  position: absolute;
  z-index: 15;
  width: 0;
  border-left: 1px dashed rgb(var(--t-content-tertiary));
  pointer-events: none;
}

.chart-crosshair-label {
  position: absolute;
  bottom: -22px;
  left: 0;
  transform: translateX(-50%);
  white-space: nowrap;
  padding: 1px 6px;
  border-radius: 4px;
  background-color: rgb(var(--t-content-primary));
  color: rgb(var(--t-surface-primary));
  font-size: 0.6875rem;
  font-variant-numeric: tabular-nums;
}

/* ✅ 自動響應式模式：容器填滿父元素 */
.dual-axis-chart:has(svg) {
  width: 100%;
  height: 100%;
}

.dual-axis-chart svg {
  display: block;
  /* 疊在 Canvas 之上（定位元素的繪製順序高於一般元素） */
  position: relative;
}

.dual-axis-chart:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 0.25rem;
}

/* 沒有資料時的文字，放在正中間 */
.dac-empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 指到的資料：D3 畫的圖形在框選層底下，:hover 不會觸發，標記另外畫 */
.cursor-layer {
  pointer-events: none;
}

.cursor-line {
  stroke: rgb(var(--t-content-tertiary));
  stroke-dasharray: 3 3;
}

.cursor-point {
  stroke: rgb(var(--t-surface-primary));
  stroke-width: 2;
}

.cursor-rect {
  fill: none;
  stroke: rgb(var(--t-content-primary));
  stroke-width: 1.5;
}

.cursor-band {
  fill: rgb(var(--t-content-primary) / 0.06);
  pointer-events: none;
}

:deep(.x-axis) text,
:deep(.y-axis-left) text,
:deep(.y-axis-right) text {
  font-size: 12px;
  fill: rgb(var(--t-content-secondary));
}

:deep(.x-axis) path,
:deep(.y-axis-left) path,
:deep(.y-axis-right) path {
  stroke: rgb(var(--t-stroke-medium));
}

:deep(.x-axis) line,
:deep(.y-axis-left) line,
:deep(.y-axis-right) line {
  stroke: rgb(var(--t-stroke-medium));
}

/* D3 加上的 text-content-primary 只設 color，SVG 文字吃的是 fill（預設黑色）——
   沒有這條，暗色模式下圖例與標題是黑字壓在深色底上 */
:deep(.legend-text),
:deep(.chart-title) {
  fill: rgb(var(--t-content-primary));
}

:deep(.axis-title) {
  font-size: 12px;
  fill: rgb(var(--t-content-secondary));
}

/* 🔧 圖例由 D3 建立，沒有 :deep() 選不到：原本滑過可以點的圖例沒有任何反應 */
:deep(.legend-item.is-toggleable) {
  cursor: pointer;
}

@media (hover: hover) and (pointer: fine) {
  :deep(.legend-item.is-toggleable:hover .legend-text) {
    text-decoration: underline;
  }
}

:deep(.legend-item.is-toggleable:focus-visible) {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
}

.dac-hidden {
  position: absolute;
  z-index: 20;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: 0.5rem;
  border-radius: 0.375rem;
  border: 1px solid rgb(var(--t-stroke-light));
  background: rgb(var(--t-surface-primary) / 0.85);
  padding: 0.125rem 0.5rem;
  font-size: 0.75rem;
  color: rgb(var(--t-content-secondary));
}

.dac-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .dac-link:hover {
    text-decoration: underline;
  }
}

.dac-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}

/* ✅ Brush 樣式 - 支援雙模式 */
:deep(.brush-layer .selection) {
  fill: rgb(var(--t-accent-solid));
  fill-opacity: 0.15;
  stroke: rgb(var(--t-accent-solid));
  stroke-width: 2;
}

/* BrushX 模式的垂直手柄 */
:deep(.brush-layer .handle--w),
:deep(.brush-layer .handle--e) {
  fill: rgb(var(--t-accent-solid));
  fill-opacity: 0.8;
}

/* Brush(XY) 模式的所有手柄 */
:deep(.brush-layer .handle) {
  fill: rgb(var(--t-accent-solid));
  fill-opacity: 0.6;
}

/* 選取框懸停效果 */
@media (hover: hover) and (pointer: fine) {
  :deep(.brush-layer .selection:hover) {
    fill-opacity: 0.25;
  }
}

/* overlay 游標樣式 */
:deep(.brush-layer .overlay) {
  cursor: crosshair;
}

/* ✅ Trigger 線樣式 */
:deep(.trigger-line-layer .trigger-line) {
  shape-rendering: crispEdges;
}

@media (hover: hover) and (pointer: fine) {
  :deep(.trigger-line-layer .trigger-line:hover) {
    filter: brightness(1.2);
  }
}

:deep(.trigger-line-layer .trigger-label) {
  user-select: none;
  /*
   * 文字外圈用圖表底色（深色模式下不能是一圈白光）。
   * 原本用 3px 模糊的 text-shadow：壓在實心長條上時外圈太淡，紅字疊藍柱幾乎讀不出來。
   * 改用 SVG 的描邊光暈（先畫描邊再畫填色），邊緣清楚且不吃字重
   */
  paint-order: stroke fill;
  stroke: rgb(var(--t-surface-primary));
  stroke-width: 3px;
  stroke-linejoin: round;
}

/* ✅ 連動高亮：其餘資料元素淡化；標記不攔截滑鼠 */
:deep(.is-dimmed) {
  opacity: 0.25;
  transition: opacity 150ms ease-out;
}

:deep(.highlight-layer) {
  pointer-events: none;
}

/* ✅ 大量資料模式的 Canvas：不攔截滑鼠，事件交給上層的 brush / SVG 處理 */
.canvas-layer {
  position: absolute;
  display: block;
  pointer-events: none;
}

:deep(.hover-layer) {
  pointer-events: none;
}

/* ✅ 座標軸拖曳樣式 */
:deep(.axis-drag-overlay) {
  cursor: inherit;
}

@media (hover: hover) and (pointer: fine) {
  :deep(.x-axis .axis-drag-overlay:hover),
  :deep(.y-axis-left .axis-drag-overlay:hover),
  :deep(.y-axis-right .axis-drag-overlay:hover) {
    fill: rgb(var(--t-accent-solid) / 0.05);
  }
}
</style>
