<template>
  <div
    ref="containerRef"
    class="faceted-chart sr-only-parent"
    :class="{ 'auto-resize': autoResize }"
    :style="containerStyle"
    role="group"
    :aria-label="title || i18n.chart.faceted"
    :tabindex="keysOn ? 0 : undefined"
    :aria-description="keysOn ? keyHint : undefined"
    @mousemove="onMouseMove"
    @mouseleave="onMouseLeave"
    @pointermove="onTouchMove"
    @mousedown.capture="onMouseDown"
    @click="onClick"
    @keydown="onKeydown"
    @blur="clearHover"
  >
    <!-- 其他都是絕對定位，不會把外層撐高：容器沒有固定高度時，由它撐出 totalHeight -->
    <div v-if="autoResize" class="max-h-full" :style="{ height: `${totalHeight}px` }" aria-hidden="true"></div>

    <!-- 全域標題 -->
    <div v-if="title" class="chart-title" :style="titleStyle">
      {{ title }}
    </div>

    <!-- 共用圖例：點一下在所有分面隱藏 / 顯示該系列 -->
    <div
      v-if="sharedLegend && legendEntries.length"
      class="shared-legend"
      role="group"
      :aria-label="i18n.chart.legendToggle"
      :style="{ left: `${margin.left}px` }"
    >
      <button
        v-for="entry in legendEntries"
        :key="entry.label"
        type="button"
        class="legend-chip touch-target"
        :aria-pressed="!hiddenSeries.has(entry.label)"
        @click="toggleSeries(entry.label)"
      >
        <span
          class="legend-swatch"
          :class="entry.type === 'line' ? 'is-line' : ''"
          :style="{ backgroundColor: entry.color }"
          aria-hidden="true"
        ></span>
        {{ entry.label }}
      </button>
    </div>

    <!-- 分面容器 -->
    <div
      v-for="(facet, index) in facets"
      :key="facet.id"
      class="facet-item"
      :class="{ 'is-last': index === facets.length - 1 }"
      :style="getFacetStyle(index)"
      role="group"
      :aria-label="facet.title || i18n.chart.facet(index + 1)"
    >
      <!-- 分面標題：左側旋轉（寬度 = 分面高度，長標題不會被擠成好幾行）或上方；expandable 時是放大這一格的按鈕 -->
      <button
        v-if="expandable && facets.length > 1"
        type="button"
        class="facet-label is-button touch-target"
        :class="facetLabelPosition === 'top' ? 'is-top' : ''"
        :style="getFacetLabelStyle(index)"
        :title="facet.title"
        :aria-label="i18n.chart.facetExpand(facet.title || i18n.chart.facet(index + 1))"
        :aria-pressed="expandedIndex === index"
        :data-expand="facet.id"
        @click="setExpanded(expandedIndex === index ? null : facet.id)"
      >
        <span class="material-symbols-outlined" aria-hidden="true">{{ expandedIndex === index ? 'close_fullscreen' : 'open_in_full' }}</span>
        <span class="facet-label-text">{{ facet.title || i18n.chart.facet(index + 1) }}</span>
      </button>
      <div
        v-else-if="facet.title"
        class="facet-label"
        :class="facetLabelPosition === 'top' ? 'is-top' : ''"
        :style="getFacetLabelStyle(index)"
        :title="facet.title"
      >
        {{ facet.title }}
      </div>

      <!-- 讀數：游標（或釘選）所在的 X 各系列的值；沒有游標時為事件前後的比較或目前範圍的摘要 -->
      <div v-if="readouts[index]?.rows.length" class="facet-readout" :style="getReadoutStyle(index)" data-readout>
        <span v-if="readouts[index].title" class="readout-title">{{ readouts[index].title }}</span>
        <span v-for="row in readouts[index].rows" :key="row.label" class="readout-item">
          <span class="legend-swatch" :class="row.type === 'line' ? 'is-line' : ''" :style="{ backgroundColor: row.color }" aria-hidden="true"></span>
          <span class="readout-label">{{ row.label }}</span>
          <span class="readout-value">{{ row.text }}</span>
          <span v-if="row.delta" class="readout-delta">{{ row.delta }}</span>
        </span>
      </div>

      <!-- 圖表區域 -->
      <DualAxisComboChart
        v-if="ready"
        :width="chartWidth"
        :height="facetHeights[index]"
        :auto-resize="false"
        :margin="facetMargins[index]"
        :layers="shownLayers[index]"
        :x-scale-type="xScaleType"
        :x-domain="syncBrush ? shownXDomain : (facet.xDomain ?? baseXDomain)"
        :x-axis-format="xAxisFormat"
        :x-axis-label-rotate="xAxisLabelRotate"
        :y-left-scale-type="facet.yLeftScaleType || 'linear'"
        :y-left-domain="yDomains[index].left"
        :y-left-axis-format="facet.yLeftAxisFormat"
        :y-right-scale-type="facet.yRightScaleType"
        :y-right-domain="yDomains[index].right"
        :y-right-axis-format="facet.yRightAxisFormat"
        :trigger-lines="facet.triggerLines ?? NO_LINES"
        :enable-brush="enableBrush"
        :brush-mode="brushMode"
        :show-reset-button="showResetButton && !hasAnyZoom"
        :show-grid="facet.showGrid !== false"
        :animation-duration="300"
        :title="''"
        :enable-axis-drag="enableAxisDragging"
        :enable-wheel-zoom="enableWheelZoom"
        :keyboard="!syncBrush"
        @selection-change="handleSelectionChange($event, facet.id)"
        @axis-drag="handleAxisDrag($event, facet.id)"
        @wheel-zoom="handleWheelZoom($event, facet.id)"
        @zoom-reset="onChartReset"
      >
        <!-- Tooltip 插槽 -->
        <template #tooltip="{ tooltipData, tooltipVisible }">
          <slot 
            name="tooltip" 
            :tooltip-data="tooltipData" 
            :tooltip-visible="tooltipVisible" 
            :facet="facet"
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
              <div class="tooltip-title">{{ facet.title }}</div>
              <template v-for="(info, i) in [tooltipInfo(tooltipData, facet)]" :key="i">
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

    <!-- 事件：直線貫穿所有分面，上方的標籤可點，比較前後的平均 -->
    <template v-if="eventMarks.length">
      <div v-if="eventBand?.before" class="event-band" data-event-before aria-hidden="true" :style="bandStyle(eventBand.before)"></div>
      <div v-if="eventBand?.after" class="event-band is-after" data-event-after aria-hidden="true" :style="bandStyle(eventBand.after)"></div>
      <div
        v-for="m in eventMarks"
        :key="`line-${m.key}`"
        class="event-line"
        :class="{ 'is-selected': m.key === eventKey }"
        aria-hidden="true"
        :style="{ left: `${m.px}px`, top: `${margin.top + EVENT_LANE - 4}px`, height: `${Math.max(0, plotBottom - margin.top - EVENT_LANE + 4)}px`, borderColor: m.color }"
      ></div>
      <button
        v-for="m in eventMarks"
        :key="`pill-${m.key}`"
        type="button"
        class="event-pill touch-target"
        :class="{ 'is-dot': !m.showLabel }"
        :style="{ left: `${m.left}px`, top: `${margin.top}px`, width: `${m.width}px`, borderColor: m.color, '--event-color': m.color }"
        :title="m.title"
        :aria-label="i18n.facetedChart.eventCompare(m.title)"
        :aria-pressed="m.key === eventKey"
        :data-event="m.key"
        @click="selectEvent(m.key === eventKey ? null : m.key)"
      >
        <span v-if="m.showLabel" class="event-pill-text">{{ m.label }}</span>
      </button>
    </template>

    <!-- 釘選的位置：之後滑過別處就和它比較 -->
    <div v-if="pinX !== null" class="crosshair is-pinned" :style="{ left: `${pinX}px`, top: `${plotTop}px`, height: `${Math.max(0, plotBottom - plotTop)}px` }" data-pinned>
      <button type="button" class="crosshair-label is-pin touch-target" :aria-label="i18n.facetedChart.unpin(keyText(pinKey))" data-unpin @click="setPinned(null)">
        {{ keyText(pinKey) }}
        <span class="material-symbols-outlined" aria-hidden="true" data-export-ignore>close</span>
      </button>
    </div>

    <!-- 同步十字線：滑鼠在任一分面的繪圖區時，所有分面在同一個 X 位置畫一條線 -->
    <div
      v-if="(crosshair || byKey) && crosshairX !== null && facets.length"
      class="crosshair"
      aria-hidden="true"
      :style="crosshairStyle"
    >
      <span v-if="crosshairLabel" class="crosshair-label">{{ crosshairLabel }}</span>
    </div>

    <!-- 重置按鈕（全域） -->
    <button
      data-export-ignore
      v-if="showResetButton && hasAnyZoom"
      type="button"
      class="reset-button touch-target-sm"
      @click="handleResetZoom"
    >
      <span class="material-symbols-outlined" aria-hidden="true">zoom_out_map</span>
      {{ i18n.chart.resetZoom }}
    </button>
    <span v-if="keysOn || expandable" class="sr-only" aria-live="polite" data-live>{{ liveText }}</span>
  </div>
</template>

<script setup lang="ts">
import { useLocale } from '../shared/config'
import { ref, shallowRef, computed, watch } from 'vue';
import type { CSSProperties } from 'vue';
import DualAxisComboChart from './DualAxisComboChart.vue';
import {
  computeFacetHeights,
  computeFacetOffsets,
} from './composables/useStackedFacetLayout';
import { createXScale } from './composables/useChartScales';
import { useTooltipFit } from './composables/useTooltipFit';
import { useTouchHover } from './composables/useTouchHover';
import { zoomFactor } from './utils/keyZoom';
import { tooltipPlacement } from './utils/tooltipPlacement';
import { nearestIndex } from './utils/timeSeries';
import { estimateTextWidth } from './utils/chartText';
import { roundHalfUp } from './utils/kpi';
import { decimalsIn, numberText } from './utils/numberText';
import type {
  BrushMode,
  ChartAxisDomainEvent,
  ChartLayer,
  ChartMargin,
  ChartSelectionEvent,
  ContinuousScaleType,
  TooltipPayload,
  XDomain,
  XScaleType,
  YDomain,
} from './types/chart.types';
import { isBandScale } from './types/chart.types';
import { domainsOverlap, slideXDomain, zoomXDomain } from './composables/dualAxis/helpers';
import { useFacetLayout, type TriggerLine } from './composables/faceChart/useFacetLayout';
import {
  applySharedLegend,
  collectLegend,
  formatXValue,
  tooltipRows,
  type FacetStat,
} from './composables/faceChart/facetHelpers';
import {
  averageGap,
  facetBeforeAfter,
  facetSeries,
  facetSeriesStat,
  facetValueAt,
  facetXDomain,
  facetXKeys,
  inXDomain,
  sharedXDomain,
  zoomedYDomain,
  type FacetSeries,
  type FacetXKey,
} from './composables/faceChart/facetCursor';
import { useKeepFocus } from './composables/useKeepFocus'
import { isImeKey, isShortcut } from '../shared/typing';

/**
 * FacetedChart —— 垂直分面圖：同一段時間的多個指標上下對照（產量、良率、停機時間），共用 X 軸
 */

// ===== 型別 =====

/**
 * 一個垂直分面。
 *
 * height 的語意依「是否所有分面都指定」而定：全部指定時當權重按比例分配，
 * 只有部分指定時才是固定像素（詳見 useStackedFacetLayout）。
 */
export interface VerticalFacet {
  id: string | number
  title?: string
  layers?: ChartLayer[]
  height?: number
  xDomain?: XDomain | null
  yLeftScaleType?: ContinuousScaleType
  yLeftDomain?: YDomain | null
  yLeftAxisFormat?: (value: number) => string
  yRightScaleType?: ContinuousScaleType
  yRightDomain?: YDomain | null
  yRightAxisFormat?: (value: number) => string
  triggerLines?: TriggerLine[]
  showGrid?: boolean
}

/** 貫穿所有分面的事件（換刀、改參數、停機…） */
export interface FacetEvent {
  /** 識別值（v-model:selectedEvent）；不給時用順序 */
  key?: string | number
  /** 發生在哪個 X；時間軸可以是 Date、毫秒或 ISO 字串。這一點算在「之後」 */
  x: number | string | Date
  label: string
  color?: string
}

/** readoutAt 的一列 */
export interface FacetReading {
  facetId: string | number
  label: string
  value: number | null
}

/** eventSummary 的一列 */
export interface FacetEventStat {
  facetId: string | number
  label: string
  before: number | null
  after: number | null
  diff: number | null
}

interface FacetedChartProps {
  /** 垂直堆疊的分面；共用同一條 X 軸 */
  facets: VerticalFacet[]
  title?: string
  width?: number
  totalHeight?: number
  autoResize?: boolean
  margin?: ChartMargin
  /** 分面之間的間距 (px) */
  facetSpacing?: number
  xScaleType?: XScaleType
  xDomain?: XDomain | null
  xAxisFormat?: ((value: never) => string) | null
  xAxisLabelRotate?: number
  enableBrush?: boolean
  brushMode?: BrushMode
  /** 框選與拖曳是否同步到所有分面 */
  syncBrush?: boolean
  enableAxisDragging?: boolean
  /**
   * 滑鼠滾輪縮放：X 軸在 syncBrush 時同步到所有分面，Y 軸只縮放游標所在的那一格。
   * 預設關閉：分面圖通常很高，滾輪預設應該捲動頁面
   */
  enableWheelZoom?: boolean
  showResetButton?: boolean
  /** 最後一個分面的額外高度（只有它要畫 X 軸刻度） */
  lastFacetExtraHeight?: number
  /** 同步十字線：滑鼠所在的 X 位置在所有分面畫一條線，並顯示 X 讀數 */
  crosshair?: boolean
  /** 所有分面共用一份圖例（點選可在每個分面同時隱藏 / 顯示該系列） */
  sharedLegend?: boolean
  /** 分面標題的位置：left（旋轉 90°）/ top（圖表上方，適合長標題） */
  facetLabelPosition?: 'left' | 'top'
  /** 目前縮放的 X 範圍（v-model:zoom）；null 為全覽。需要 syncBrush */
  zoom?: XDomain | null

  // ===== 讀數與比較（需要 syncBrush，預設就是） =====
  /** 同步讀數：每個分面寫出十字線所在的 X 各系列的值；十字線對齊到有資料的 X，可用 ←→ 逐點移動 */
  readout?: boolean
  /** 點一下（或 Enter）釘選某個 X（v-model:pinned），之後滑過別處就顯示與它的差 */
  pinnable?: boolean
  pinned?: number | string | Date | null
  /** 沒有游標時，每個分面寫出目前範圍的摘要；縮放後跟著重算 */
  stat?: FacetStat | null
  /** 貫穿所有分面的事件；點標籤比較前後的平均 */
  events?: FacetEvent[]
  /** 選取的事件（v-model:selectedEvent；事件的 key，沒有 key 時為順序） */
  selectedEvent?: string | number | null
  /** 事件前後各取幾點來平均；遇到前後的其他事件就停 */
  eventWindow?: number

  // ===== 放大單一分面 =====
  /** 點分面標題放大這一格，其他格縮成一小條（v-model:expanded） */
  expandable?: boolean
  /** 放大的分面 id */
  expanded?: string | number | null
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const vTip = useTooltipFit()
useKeepFocus()
const props = withDefaults(defineProps<FacetedChartProps>(), {
  title: '',
  width: 1200,
  totalHeight: 800,
  autoResize: false,
  // bottom 原本 60：X 軸已經畫在最後一個分面自己的下緣裡，外框只需補不夠的部分（見 outerBottom）
  margin: () => ({ top: 40, right: 80, bottom: 40, left: 80 }),
  facetSpacing: 10,
  xScaleType: 'time',
  xDomain: null,
  xAxisFormat: null,
  xAxisLabelRotate: -45,
  enableBrush: true,
  brushMode: 'x',
  syncBrush: true,
  enableAxisDragging: false,
  enableWheelZoom: false,
  showResetButton: true,
  lastFacetExtraHeight: 50,
  crosshair: true,
  sharedLegend: false,
  facetLabelPosition: 'left',
  zoom: null,
  readout: false,
  pinnable: false,
  pinned: null,
  stat: null,
  events: () => [],
  selectedEvent: null,
  eventWindow: 5,
  expandable: false,
  expanded: null,
});

/** 子圖表事件再加上是哪個分面 */
type WithFacetId<T> = T & { facetId: string | number }

const emit = defineEmits<{
  'selection-change': [payload: WithFacetId<ChartSelectionEvent>]
  'axis-drag': [payload: WithFacetId<ChartAxisDomainEvent>]
  'wheel-zoom': [payload: WithFacetId<ChartAxisDomainEvent>]
  'zoom-reset': []
  'chart-resize': [size: { width: number; height: number }]
  'update:zoom': [domain: XDomain | null]
  'update:pinned': [x: number | string | Date | null]
  'update:selectedEvent': [key: string | number | null]
  'update:expanded': [id: string | number | null]
}>();

// ===== State =====
/** 目前縮放的範圍；null 為全覽 */
const currentXDomain = shallowRef<XDomain | null>(props.zoom);
const { containerRef, effectiveWidth, effectiveHeight, containerStyle, ready } = useFacetLayout(props, (event, size) => emit(event, size));

// ===== 哪些功能需要額外的版面 =====

/** 事件標籤列的高度 */
const EVENT_LANE = 24;
/** 放大一格時，其他格縮成這麼高 */
const COLLAPSED_HEIGHT = 80;
/** 沒有參考線時共用同一個陣列：每次渲染都給新陣列，子圖會以為資料變了而整張重畫 */
const NO_LINES: TriggerLine[] = [];

/** 需要對齊到資料點的游標（讀數、釘選、事件）；各分面各自縮放時 X 對不起來，不提供 */
const cursorOn = computed(() => props.syncBrush && (props.readout || props.pinnable || props.events.length > 0));
/**
 * 用鍵盤操作：同步的分面圖是一張圖，一個 Tab 停駐點，每一格一起讀數、一起縮放；
 * 不同步的是好幾張圖，每一格自己是一個（DualAxisComboChart 的 keyboard）
 */
const keysOn = computed(() => props.syncBrush && props.facets.length > 0);
const zoomable = computed(() => (props.enableBrush && props.brushMode !== 'none') || props.enableWheelZoom);
const keyHint = computed(() => {
  const { facetedChart, chart } = i18n.value;
  const hint = props.pinnable || props.events.length ? facetedChart.keyHint : facetedChart.keyHintPlain;
  return zoomable.value ? hint + chart.clauseSeparator + chart.zoomKeys : hint;
});
/** 讀數那一行的空間固定保留，滑過去時圖才不會跳 */
const hasReadoutLane = computed(() => cursorOn.value || !!props.stat);
const eventLane = computed(() => (cursorOn.value && props.events.length ? EVENT_LANE : 0));

const expandedLocal = ref<string | number | null>(props.expanded);
watch(() => props.expanded, (v) => { expandedLocal.value = v; });
const expandedIndex = computed(() => (props.facets.length > 1 && expandedLocal.value !== null ? props.facets.findIndex((f) => f.id === expandedLocal.value) : -1));

const chartWidth = computed(() => effectiveWidth.value);

/**
 * 最後一個分面自己的下緣邊距已經容納 X 軸刻度（見 getFacetMargin），
 * 外框的 margin.bottom 只需要補「不夠的部分」。
 * 原本兩者疊加，再加上 lastFacetExtraHeight 又沒從可用高度扣掉，
 * 圖表最下面平白多出約 50px 的空白。
 */
const outerBottom = computed(() =>
  props.facets.length ? Math.max(0, props.margin.bottom - facetMargins.value[props.facets.length - 1].bottom) : props.margin.bottom
);

const availableHeight = computed(() =>
  effectiveHeight.value - props.margin.top - eventLane.value - outerBottom.value -
  (props.facets.length - 1) * props.facetSpacing -
  (props.facets.length ? props.lastFacetExtraHeight : 0)
);

/** 每個分面的高度（三種分配規則見 useStackedFacetLayout） */
const facetHeights = computed(() =>
  computeFacetHeights({
    availableHeight: availableHeight.value,
    // 放大一格：其他格固定成一小條，剩下的高度都給它
    heights: props.facets.map((f, i) => (expandedIndex.value < 0 ? f.height : i === expandedIndex.value ? undefined : COLLAPSED_HEIGHT)),
    lastFacetExtraHeight: props.lastFacetExtraHeight,
    minHeight: expandedIndex.value < 0 ? undefined : COLLAPSED_HEIGHT,
  })
);

/** 每個分面的垂直偏移 */
const facetOffsets = computed(() =>
  computeFacetOffsets(facetHeights.value, props.margin.top + eventLane.value, props.facetSpacing)
);

/** 是否有任何縮放（決定重置按鈕要不要出現） */
const hasAnyZoom = computed(() => currentXDomain.value !== null);

// ===== Style Helpers =====
const getFacetStyle = (index: number): CSSProperties => ({
  position: 'absolute',
  top: `${facetOffsets.value[index]}px`,
  left: '0px',
  width: `${chartWidth.value}px`,
  height: `${facetHeights.value[index]}px`,
});

/**
 * 分面標題的位置。
 * 左側模式：先把寬度設成「分面高度」再旋轉 —— 原本固定 width: 50px，
 * 旋轉後標題最多只能有 50px 長，「SMT 印刷良率」這種標題會被擠成好幾行疊在 Y 軸上。
 */
const getFacetLabelStyle = (index: number): CSSProperties => {
  if (props.facetLabelPosition === 'top') {
    // 右邊有讀數時，標題最多佔四成
    const plot = chartWidth.value - props.margin.left - props.margin.right;
    return { position: 'absolute', top: '4px', left: `${props.margin.left}px`, maxWidth: `${hasReadoutLane.value ? plot * 0.4 : plot}px` };
  }
  const h = facetHeights.value[index] - (index === props.facets.length - 1 ? facetMargins.value[index].bottom : 0);
  return {
    position: 'absolute',
    // 標題最多兩行（旋轉後是兩欄），中心往右移一點，第二行才不會被左緣切掉
    left: '20px',
    top: `${h / 2}px`,
    width: `${Math.max(40, h - 16)}px`,
    transform: 'translate(-50%, -50%) rotate(-90deg)',
    transformOrigin: 'center',
    textAlign: 'center',
  };
};

/**
 * 每個分面的內部邊距。
 * 只有最後一個分面要畫 X 軸刻度，因此下緣留比較多；
 * 標籤有旋轉時還要再多一些。標題放上方、或有讀數時，上緣留出一行字的空間。
 *
 * 🔧 用 computed：原本每次渲染都產生新物件，滑鼠移動（十字線）就讓每張子圖整張重畫
 */
const facetMargins = computed<ChartMargin[]>(() => {
  const top = props.facetLabelPosition === 'top' ? 28 : hasReadoutLane.value ? 26 : 10;
  return props.facets.map((_, index) => ({
    top,
    right: props.margin.right,
    // 不旋轉的刻度標籤約 20px 高（刻度 6px + 一行 12px 字）；旋轉時需要更多
    bottom: index === props.facets.length - 1 ? (Math.abs(props.xAxisLabelRotate) > 0 ? 60 : 32) : 10,
    left: props.margin.left,
  }));
});

// ===== 預設 tooltip =====

const tooltipInfo = (payload: TooltipPayload, facet: VerticalFacet) =>
  tooltipRows(payload, { yLeft: facet.yLeftAxisFormat, yRight: facet.yRightAxisFormat }, i18n.value);

// ===== 共用圖例 =====

const hiddenSeries = ref<Set<string>>(new Set());
const legendEntries = computed(() => collectLegend(props.facets.map((f) => f.layers), i18n.value));

function toggleSeries(label: string): void {
  const next = new Set(hiddenSeries.value);
  if (next.has(label)) next.delete(label);
  else next.add(label);
  hiddenSeries.value = next;
}

/**
 * 標題預設置中；共用圖例會碰到它時（窄版、系列多）改接在圖例後面。
 * 🔧 原本兩者各自絕對定位，窄版會疊在一起
 */
const titleStyle = computed<CSSProperties>(() => {
  if (!props.sharedLegend || !legendEntries.value.length) return {};
  // 一個圖例 = 內距 16 + 框 2 + 色塊 10 + 間隔 6 + 文字，兩個之間 4
  const end = legendEntries.value.reduce((x, e) => x + Math.ceil(estimateTextWidth(e.label, 12)) + 38, props.margin.left) + 8;
  if (end <= chartWidth.value / 2 - estimateTextWidth(props.title, 18) / 2) return {};
  return { left: `${end}px`, transform: 'none', maxWidth: `${Math.max(0, chartWidth.value - end - (hasAnyZoom.value ? 112 : 8))}px` };
});

/** 每個分面實際要畫的圖層（同樣用 computed，內容沒變就不換陣列） */
const shownLayers = computed(() => props.facets.map((f) => applySharedLegend(f.layers, hiddenSeries.value, props.sharedLegend, i18n.value)));

// ===== 共用的 X 範圍 =====

/**
 * 全覽時的 X 範圍。
 * 🔧 原本各分面各用自己的資料範圍：資料期間不同、或只有其中幾格是長條（長條兩端會多半格）時，
 *    同一天在每一格的位置不一樣；xDomain 也只影響十字線的讀數
 */
const baseXDomain = computed<XDomain | null>(() => props.xDomain ?? sharedXDomain(props.facets.map((f) => f.layers), props.xScaleType));
const shownXDomain = computed<XDomain | null>(() => currentXDomain.value ?? baseXDomain.value);
/** 全覽實際的範圍：每一格都一樣時各圖自己算（baseXDomain 為 null），這裡取第一個有資料的分面 */
const overviewXDomain = computed<XDomain | null>(() => {
  if (baseXDomain.value) return baseXDomain.value;
  for (const f of props.facets) {
    const own = facetXDomain(f.layers, props.xScaleType);
    if (own) return own;
  }
  return null;
});
/** 畫面上實際的範圍 */
const visibleXDomain = computed<XDomain | null>(() => currentXDomain.value ?? overviewXDomain.value);

/**
 * 每個分面的 Y 範圍。框選縮放時一起依範圍內的資料重算。
 * 🔧 原本只有被框選的那一格會重算，其他格維持全覽的 Y 範圍
 */
const yDomains = computed(() => props.facets.map((f, i) => {
  const zoomed = props.syncBrush && props.brushMode === 'x' ? currentXDomain.value : null;
  const side = (s: 'left' | 'right') => (zoomed ? zoomedYDomain(shownLayers.value[i], s, zoomed, props.xScaleType, s === 'left' ? f.yLeftScaleType : f.yRightScaleType) : null);
  return { left: f.yLeftDomain ?? side('left'), right: f.yRightDomain ?? side('right') };
}));

// 比內容不比參照：父層每次渲染都傳新陣列時，才不會跟著一直重畫
watch(() => JSON.stringify(props.zoom ?? null), () => { currentXDomain.value = props.zoom; });
function setZoom(domain: XDomain | null): void {
  currentXDomain.value = domain;
  emit('update:zoom', domain);
}
// 🔧 資料往前走，放大的那一段已經完全沒有資料：回到全覽，不然每一格都是空的（資料一時是空的不算）。
// 等渲染後再看：父層同時換資料與 zoom 時，以新給的 zoom 為準
watch(overviewXDomain, (base) => {
  const zoomed = currentXDomain.value;
  if (zoomed?.length && base?.length && !domainsOverlap(zoomed, base, props.xScaleType === 'band')) handleResetZoom();
}, { flush: 'post' });

// ===== 同步十字線 =====

/** 滑鼠的像素位置（沒有開讀數時十字線跟著滑鼠走，不對齊資料點） */
const rawX = ref<number | null>(null);
/** 游標對到的 X（滑鼠或鍵盤） */
const hoverKey = ref<FacetXKey | null>(null);
/** 游標是用鍵盤移的：沒有開讀數的圖也要看得到數值；滑鼠只是經過時不動它 */
const byKey = ref(false);

/** 繪圖區的左右界（相對容器）；所有分面共用同一條 X 軸，所以左右界相同 */
const plotLeft = computed(() => props.margin.left);
const plotRight = computed(() => chartWidth.value - props.margin.right);
const plotTop = computed(() => (facetOffsets.value[0] ?? 0) + (facetMargins.value[0]?.top ?? 0));
const plotBottom = computed(() => {
  const last = props.facets.length - 1;
  if (last < 0) return 0;
  return (facetOffsets.value[last] ?? 0) + (facetHeights.value[last] ?? 0) - facetMargins.value[last].bottom;
});

/** 和子圖同一個比例尺，十字線、事件才會對齊圖上的點 */
const cursorScale = computed(() => (visibleXDomain.value?.length ? createXScale(props.xScaleType, visibleXDomain.value, Math.max(1, plotRight.value - plotLeft.value)) : null));

/** X → 相對容器的像素；不在目前範圍內時為 null */
function pixelOf(x: FacetXKey | null): number | null {
  const scale = cursorScale.value;
  if (x === null || !scale || !inXDomain(x, visibleXDomain.value)) return null;
  const p = isBandScale(scale) ? (scale(String(x)) ?? NaN) + scale.bandwidth() / 2 : Number((scale as unknown as (v: unknown) => number)(x));
  return Number.isFinite(p) ? plotLeft.value + p : null;
}

/** 每個分面可以讀數的系列；用到時才整理 */
const seriesOf = computed<FacetSeries[][]>(() =>
  shownLayers.value.map((layers, i) => {
    const list = facetSeries(layers, props.xScaleType, i18n.value);
    const title = props.facets[i].title;
    const unnamed = !layers?.some((l) => l.legend?.label || l.name || l.stackKeys?.length);
    // 只有一條、又沒取名：用分面的標題，不要只寫「折線」
    return list.length === 1 && title && unnamed ? [{ ...list[0], label: title }] : list;
  })
);
/** 目前範圍內有資料的 X */
const xKeys = computed(() => facetXKeys(seriesOf.value, visibleXDomain.value, props.xScaleType));
/** 放大時鍵盤走得到的 X：畫面外的也算，走過去時畫面跟著平移 */
const everyKey = computed(() => facetXKeys(seriesOf.value, overviewXDomain.value, props.xScaleType));

/** 像素位置最近的 X */
function keyAt(px: number): FacetXKey | null {
  const scale = cursorScale.value;
  const keys = xKeys.value;
  if (!scale || !keys.length) return null;
  if (isBandScale(scale)) {
    const i = Math.min(scale.domain().length - 1, Math.max(0, Math.floor((px - scale.step() * scale.paddingOuter()) / scale.step())));
    const c = scale.domain()[i];
    return keys.includes(c) ? c : null;
  }
  const v = Number((scale as unknown as { invert: (n: number) => unknown }).invert(px));
  return keys[nearestIndex(keys as number[], v)] ?? null;
}

/** 使用者給的 X（Date、毫秒、ISO 字串）→ 內部的鍵 */
function toKey(x: unknown): FacetXKey | null {
  if (x === null || x === undefined || x === '') return null;
  if (props.xScaleType === 'band') return String(x);
  const n = typeof x === 'string' && props.xScaleType === 'time' ? Date.parse(x) : Number(x);
  return Number.isFinite(n) ? n : null;
}
const fromKey = (k: FacetXKey | null): number | string | Date | null => (k !== null && props.xScaleType === 'time' ? new Date(k) : k);
const keyText = (k: FacetXKey | null): string => formatXValue(fromKey(k), props.xAxisFormat, i18n.value);

function onMouseMove(event: MouseEvent): void {
  if ((!props.crosshair && !cursorOn.value) || !containerRef.value) return;
  // 用鍵盤移動時圖會重畫，瀏覽器會在原地補一個 mousemove：滑鼠沒有真的動，不要跳回滑鼠那裡
  const still = mouseAt?.[0] === event.clientX && mouseAt[1] === event.clientY;
  mouseAt = [event.clientX, event.clientY];
  if (byKey.value && still) return;
  const rect = containerRef.value.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const inside = x >= plotLeft.value && x <= plotRight.value && y >= plotTop.value && y <= plotBottom.value;
  clearHover();
  if (!inside) return;
  if (cursorOn.value) hoverKey.value = keyAt(x - plotLeft.value);
  else rawX.value = x;
}
/** 滑鼠上次在哪裡 */
let mouseAt: [number, number] | null = null;

function clearHover(): void {
  rawX.value = null;
  hoverKey.value = null;
  byKey.value = false;
}
function onMouseLeave(): void {
  mouseAt = null;
  if (!byKey.value) clearHover();
}
const { onPointermove: onTouchMove } = useTouchHover(containerRef, {
  clear: clearHover,
  // 可以框選時，左右滑就是框選
  follow: (event) => {
    if (!props.enableBrush) onMouseMove(event);
  },
});

const crosshairX = computed(() => (hoverKey.value === null ? rawX.value : pixelOf(hoverKey.value)));

const crosshairStyle = computed<CSSProperties>(() => ({
  left: `${crosshairX.value}px`,
  top: `${plotTop.value}px`,
  height: `${Math.max(0, plotBottom.value - plotTop.value)}px`,
}));

/** 十字線的 X 讀數：對齊資料點時是那一點的 X；跟著滑鼠走時由比例尺換算（類別軸沒有「中間值」，不顯示） */
const crosshairLabel = computed(() => {
  if (hoverKey.value !== null) return keyText(hoverKey.value);
  const scale = cursorScale.value;
  if (crosshairX.value === null || !scale || isBandScale(scale)) return '';
  const raw = Number((scale as unknown as { invert: (n: number) => unknown }).invert(crosshairX.value - plotLeft.value));
  if (!Number.isFinite(raw)) return '';
  return formatXValue(props.xScaleType === 'time' ? new Date(raw) : raw, props.xAxisFormat, i18n.value);
});

// ===== 釘選 =====

const pinKey = ref<FacetXKey | null>(toKey(props.pinned));
watch(() => [toKey(props.pinned), props.xScaleType], ([k]) => { pinKey.value = k; });
const pinX = computed(() => (cursorOn.value ? pixelOf(pinKey.value) : null));

/** 釘選某個 X（null 取消）；與選取事件二選一 */
function setPinned(x: number | string | Date | null): void {
  const k = toKey(x);
  if (k === pinKey.value) return;
  if (k !== null && eventKey.value !== null) setEvent(null);
  pinKey.value = k;
  emit('update:pinned', fromKey(k));
  liveText.value = k === null ? i18n.value.facetedChart.unpinned : i18n.value.facetedChart.pinned(keyText(k));
}

// ===== 事件 =====

interface EventInfo { key: string | number; x: FacetXKey; label: string; color: string }
const eventList = computed<EventInfo[]>(() =>
  props.events
    .map((e, i) => ({ key: e.key ?? i, x: toKey(e.x), label: e.label, color: e.color ?? 'rgb(var(--t-content-secondary))' }))
    .filter((e): e is EventInfo => e.x !== null)
);
const eventKey = ref<string | number | null>(props.selectedEvent);
watch(() => props.selectedEvent, (v) => { eventKey.value = v; });
const activeEvent = computed(() => (cursorOn.value ? eventList.value.find((e) => e.key === eventKey.value) ?? null : null));

/** 每個事件的位置與標籤；放不下的只留圓點，文字在提示與讀螢幕的名稱裡 */
const eventMarks = computed(() => {
  if (!cursorOn.value) return [];
  const all = eventList.value.map((e) => ({ ...e, px: pixelOf(e.x) })).filter((e): e is EventInfo & { px: number } => e.px !== null);
  const taken: [number, number][] = [];
  const selectedFirst = [...all].sort((a, b) => Number(b.key === eventKey.value) - Number(a.key === eventKey.value) || a.px - b.px);
  return selectedFirst.map((e) => {
    const width = Math.min(160, Math.ceil(estimateTextWidth(e.label, 11)) + 18);
    const left = Math.min(Math.max(4, e.px - width / 2), chartWidth.value - width - 4);
    const fits = taken.every(([a, b]) => left > b + 3 || left + width < a - 3);
    if (fits) taken.push([left, left + width]);
    const title = i18n.value.chart.titled(keyText(e.x), e.label);
    return { ...e, left: fits ? left : e.px - 6, width: fits ? width : 12, showLabel: fits, title };
  }).sort((a, b) => a.px - b.px); // DOM 順序照時間，Tab 才會由左到右
});

/** 每個分面每個系列在選取事件前後的平均 */
const eventStats = computed(() => {
  const e = activeEvent.value;
  return e ? statsOf(e) : null;
});
function statsOf(e: EventInfo) {
  const others = eventList.value.filter((o) => o !== e).map((o) => o.x);
  const order = props.xScaleType === 'band' ? ((overviewXDomain.value ?? []) as string[]) : undefined;
  return seriesOf.value.map((g) => g.map((s) => ({ series: s, ...facetBeforeAfter(s, e.x, props.eventWindow, others, order) })));
}

/** 前後各用到哪一段（所有系列的聯集，像素） */
const eventBand = computed(() => {
  const at = pixelOf(activeEvent.value?.x ?? null);
  if (at === null || !eventStats.value) return null;
  let a = Infinity;
  let b = -Infinity;
  const scale = cursorScale.value;
  for (const s of eventStats.value.flat()) {
    // 長條以資料點為中心，兩端各多半格才蓋得住整根
    const gap = averageGap(s.series.xs) / 2;
    const edge = (x: FacetXKey | null, dir: 1 | -1): number => {
      if (x === null || !scale) return NaN;
      if (typeof x === 'string') return (pixelOf(x) ?? NaN) + (dir * (isBandScale(scale) ? scale.step() : 0)) / 2;
      return plotLeft.value + Number((scale as unknown as (v: number) => number)(x + dir * gap));
    };
    const [from, to] = [edge(s.from, -1), edge(s.to, 1)];
    if (from < a) a = from;
    if (to > b) b = to;
  }
  const clamp = (v: number) => Math.min(plotRight.value, Math.max(plotLeft.value, v));
  return {
    before: Number.isFinite(a) && clamp(a) < at ? ([clamp(a), at] as const) : null,
    after: Number.isFinite(b) && clamp(b) > at ? ([at, clamp(b)] as const) : null,
  };
});
const bandStyle = ([a, b]: readonly [number, number]): CSSProperties => ({ left: `${a}px`, width: `${b - a}px`, top: `${plotTop.value}px`, height: `${Math.max(0, plotBottom.value - plotTop.value)}px` });

/** 不在縮放範圍內時平移到那裡，倍率不變 */
function panTo(x: FacetXKey): void {
  const zoomed = currentXDomain.value;
  const all = overviewXDomain.value;
  if (!zoomed || !all || inXDomain(x, zoomed) || !inXDomain(x, all)) return;
  if (typeof x === 'string') {
    const list = all as string[];
    const start = Math.min(Math.max(0, list.indexOf(x) - Math.floor(zoomed.length / 2)), list.length - zoomed.length);
    setZoom(list.slice(start, start + zoomed.length));
    return;
  }
  const half = Math.abs(Number(zoomed[1]) - Number(zoomed[0])) / 2;
  const center = Math.min(Math.max(x, Number(all[0]) + half), Number(all[1]) - half);
  setZoom(props.xScaleType === 'time' ? [new Date(center - half), new Date(center + half)] : [center - half, center + half]);
}

function setEvent(key: string | number | null): void {
  eventKey.value = key;
  emit('update:selectedEvent', key);
}
/** 選取事件（null 取消）；與釘選二選一 */
function selectEvent(key: string | number | null): void {
  if (key === eventKey.value || (key !== null && !eventList.value.some((e) => e.key === key))) return;
  if (key !== null && pinKey.value !== null) {
    pinKey.value = null;
    emit('update:pinned', null);
  }
  setEvent(key);
  if (activeEvent.value) panTo(activeEvent.value.x);
  liveText.value = activeEvent.value ? spoken(activeEvent.value.label) : i18n.value.facetedChart.eventCleared;
}
/** 前一個 / 後一個事件（依 X 排序，循環） */
function stepEvent(dir: 1 | -1): void {
  const order = (overviewXDomain.value ?? []) as unknown[];
  const rank = (x: FacetXKey) => (typeof x === 'string' ? order.indexOf(x) : x);
  const list = eventList.value.filter((e) => inXDomain(e.x, overviewXDomain.value)).sort((a, b) => rank(a.x) - rank(b.x));
  if (!list.length) return;
  const i = list.findIndex((e) => e.key === eventKey.value);
  selectEvent(list[i < 0 ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length].key);
}

// ===== 讀數 =====

interface ReadoutRow { label: string; color: string; type: ChartLayer['type']; text: string; delta: string }

/** 依該側 Y 軸的格式寫出數值 */
function valueText(index: number, s: FacetSeries, v: number | null): string {
  if (v === null) return '—';
  const f = props.facets[index];
  const format = s.side === 'right' ? f.yRightAxisFormat : f.yLeftAxisFormat;
  return format ? format(v) : numberText(v, 4, 0, 4);
}
/** 差值：與兩個數字同樣的小數位數，畫面上的數字才對得起來 */
function deltaText(index: number, s: FacetSeries, from: number | null, to: number | null): string {
  if (from === null || to === null) return '';
  const d = roundHalfUp(to - from, decimalsIn([from, to]));
  return `(${d > 0 ? '+' : d < 0 ? '−' : '±'}${valueText(index, s, Math.abs(d))})`;
}

const NO_READOUTS: { title: string; rows: ReadoutRow[] }[] = [];
/** 每個分面那一行要寫什麼：游標 > 釘選 > 事件前後 > 目前範圍的摘要 */
const readouts = computed(() => {
  const showValues = byKey.value || (cursorOn.value && (props.readout || props.pinnable));
  const pin = cursorOn.value ? pinKey.value : null;
  const at = showValues ? hoverKey.value ?? pin : null;
  const stats = eventStats.value;
  if (at === null && !stats && !props.stat) return NO_READOUTS;
  const base = pin === at ? null : pin;
  const domain = props.syncBrush ? visibleXDomain.value : null;
  return seriesOf.value.map((group, i) => {
    const row = (s: FacetSeries, text: string, delta = ''): ReadoutRow => ({ label: s.label, color: s.color, type: s.type, text, delta });
    if (at !== null) {
      return { title: '', rows: group.map((s) => {
        const v = facetValueAt(s, at);
        return row(s, valueText(i, s, v), base === null ? '' : deltaText(i, s, facetValueAt(s, base), v));
      }) };
    }
    if (stats) {
      return { title: '', rows: stats[i].map((s) => row(s.series, i18n.value.facetedChart.beforeAfter(valueText(i, s.series, s.before), valueText(i, s.series, s.after)), deltaText(i, s.series, s.before, s.after))) };
    }
    const stat = props.stat as FacetStat;
    return { title: i18n.value.chart.facetStats[stat], rows: group.map((s) => row(s, valueText(i, s, facetSeriesStat(s, stat, domain)))) };
  });
});
/** 讀數靠左對齊 Y 軸（圖比容器寬、可以左右捲動時一開始就看得到）；標題在上方時接在標題後面 */
const getReadoutStyle = (index: number): CSSProperties => {
  // 上方有留一行時對齊軸線；沒有留（只有鍵盤逐點查看）時會壓在圖上，讓開軸線
  if (props.facetLabelPosition !== 'top') return { top: '4px', left: `${plotLeft.value + (hasReadoutLane.value ? -3 : 4)}px`, right: '8px' };
  const title = props.facets[index].title ?? (props.expandable ? i18n.value.chart.facet(index + 1) : '');
  const width = title ? Math.ceil(estimateTextWidth(title, 13)) + (props.expandable ? 38 : 8) : 0;
  return { top: '6px', left: `${plotLeft.value + Math.min((plotRight.value - plotLeft.value) * 0.4, width) + 4}px`, right: '8px' };
};

const liveText = ref('');
/** 讀數念成一句話 */
function spoken(title: string): string {
  const l = i18n.value.chart;
  const rows = readouts.value.flatMap((r) => r.rows.map((x) => `${x.label} ${x.text}${x.delta ? ` ${x.delta}` : ''}`));
  return l.titled(title, rows.join(l.listSeparator));
}

// ===== 滑鼠點擊與鍵盤 =====

/** 按下時的位置；拖曳（平移、拉軸）放開後瀏覽器也會送出 click，不能算是點一下 */
let downAt: [number, number] | null = null;
function onMouseDown(event: MouseEvent): void {
  downAt = [event.clientX, event.clientY];
}

function onClick(event: MouseEvent): void {
  if (!props.pinnable || !cursorOn.value || (event.target as Element | null)?.closest?.('button')) return;
  if (downAt && Math.hypot(event.clientX - downAt[0], event.clientY - downAt[1]) > 4) return;
  // 觸控沒有先移動：用點的位置
  onMouseMove(event);
  const k = hoverKey.value;
  if (k === null) return;
  // 觸控沒有「滑過」：已經釘選時，點別處是拿來比較，不是換釘選的位置
  if (pinKey.value !== null && k !== pinKey.value && (event as PointerEvent).pointerType === 'touch') return;
  setPinned(k === pinKey.value ? null : fromKey(k));
}

/** 游標或看得到的釘選位置 */
const current = (): FacetXKey | null => hoverKey.value ?? (pinX.value === null ? null : pinKey.value);

function moveCursor(key: string): void {
  const shown = xKeys.value;
  const zoomed = currentXDomain.value;
  const keys = zoomed ? everyKey.value : shown;
  if (!keys.length) return;
  const last = keys.length - 1;
  const from = current();
  const i = from === null ? -1 : keys.indexOf(from);
  // 還沒停在哪一點時，從畫面的邊上開始
  const edge = key === 'ArrowRight' ? shown[0] : shown[shown.length - 1];
  const next = key === 'Home' ? 0 : key === 'End' ? last : i < 0 ? Math.max(0, keys.indexOf(edge)) : Math.min(last, Math.max(0, i + (key === 'ArrowRight' ? 1 : -1)));
  const x = keys[next];
  // 走到畫面外面：平移到剛好看得到
  if (zoomed && !inXDomain(x, zoomed)) setZoom(slideXDomain(zoomed, x, overviewXDomain.value!, props.xScaleType));
  hoverKey.value = x;
  byKey.value = true;
  liveText.value = spoken(keyText(x));
}

/** ＋ − 0：以游標為中心縮放（沒有游標時用正中間），每一格一起 */
function zoomBy(k: number): void {
  const full = overviewXDomain.value;
  const now = visibleXDomain.value;
  if (!full?.length || !now?.length) return;
  const next = zoomXDomain(now, current() ?? keyAt((plotRight.value - plotLeft.value) / 2), k, full, props.xScaleType);
  if (next) {
    if (JSON.stringify(next) === JSON.stringify(now)) return;
    setZoom(next);
  } else if (currentXDomain.value !== null) handleResetZoom();
  else return;
  const { zoomedTo, zoomedOut } = i18n.value.chart;
  const keys = xKeys.value;
  liveText.value = next && keys.length ? zoomedTo(keyText(keys[0]), keyText(keys[keys.length - 1])) : zoomedOut;
}

/** Esc 一次只收一層：游標 → 釘選 → 事件 → 放大 → 縮放 */
function escape(): boolean {
  if (hoverKey.value !== null) clearHover();
  else if (cursorOn.value && pinKey.value !== null) setPinned(null);
  else if (cursorOn.value && eventKey.value !== null) selectEvent(null);
  else if (expandedIndex.value >= 0) setExpanded(null);
  else if (keysOn.value && currentXDomain.value !== null) handleResetZoom();
  else return false;
  return true;
}

function onKeydown(event: KeyboardEvent): void {
  // 各格自己操作時，裡面的圖先處理過了
  if (isImeKey(event) || event.defaultPrevented) return;
  if (!keysOn.value && !props.expandable) return;
  if (event.key === 'Escape') {
    if (escape()) {
      event.preventDefault();
      event.stopPropagation();
    }
    return;
  }
  if (!keysOn.value || isShortcut(event)) return;
  if ((event.key === 'n' || event.key === 'p') && props.events.length) {
    event.preventDefault();
    stepEvent(event.key === 'n' ? 1 : -1);
    return;
  }
  if (event.target !== containerRef.value) return;
  const k = zoomable.value ? zoomFactor(event.key) : null;
  if (k !== null) {
    event.preventDefault();
    zoomBy(k);
  } else if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
    event.preventDefault();
    moveCursor(event.key);
  } else if ((event.key === 'Enter' || event.key === ' ') && props.pinnable && hoverKey.value !== null) {
    event.preventDefault();
    setPinned(hoverKey.value === pinKey.value ? null : fromKey(hoverKey.value));
  }
}

// ===== 放大一格 =====

function setExpanded(id: string | number | null): void {
  if (id === expandedLocal.value || (id !== null && !props.facets.some((f) => f.id === id))) return;
  expandedLocal.value = id;
  emit('update:expanded', id);
  const i = expandedIndex.value;
  liveText.value = i < 0 ? i18n.value.chart.facetAll : i18n.value.facetedChart.expanded(props.facets[i].title || i18n.value.chart.facet(i + 1));
}

// ===== Event Handlers =====
const handleSelectionChange = (
  event: ChartSelectionEvent,
  facetId: string | number
): void => {
  if (props.syncBrush && event.xDomain) {
    setZoom(event.xDomain);
  }
  emit('selection-change', { ...event, facetId });
};

const handleAxisDrag = (event: ChartAxisDomainEvent, facetId: string | number): void => {
  // X 軸拖曳同步到所有分面
  if (props.syncBrush && event.axis === 'x' && event.domain) {
    setZoom(event.domain);
  }
  emit('axis-drag', { ...event, facetId });
};

/** 滾輪縮放：X 軸同步到所有分面；縮回全覽（domain 為 null）時一起回到全覽 */
const handleWheelZoom = (event: ChartAxisDomainEvent, facetId: string | number): void => {
  if (props.syncBrush && event.axis === 'x') {
    setZoom(event.domain ?? null);
  }
  emit('wheel-zoom', { ...event, facetId });
};

const handleResetZoom = (): void => {
  setZoom(null);
  emit('zoom-reset');
};
/** 分面自己重設的：沒有同步時只有它放大，別格不動 */
const onChartReset = (): void => {
  if (hasAnyZoom.value) handleResetZoom();
  else emit('zoom-reset');
};

defineExpose({
  /** 縮放到某個 X 範圍；null 回到全覽 */
  setZoom,
  /** 釘選某個 X；null 取消（需要 pinnable、readout 或 events） */
  setPinned,
  /** 選取事件（key，沒有 key 時為順序）；null 取消 */
  selectEvent,
  /** 放大某個分面；null 回到全部 */
  setExpanded,
  /** 每個分面每個系列在某個 X 的值 */
  readoutAt: (x: number | string | Date): FacetReading[] => {
    const k = toKey(x);
    return k === null ? [] : seriesOf.value.flatMap((g, i) => g.map((s) => ({ facetId: props.facets[i].id, label: s.label, value: facetValueAt(s, k) })));
  },
  /** 每個分面每個系列在事件前後的平均 */
  eventSummary: (key: string | number): FacetEventStat[] => {
    const e = eventList.value.find((v) => v.key === key);
    return e ? statsOf(e).flatMap((g, i) => g.map((s) => ({ facetId: props.facets[i].id, label: s.series.label, before: s.before, after: s.after, diff: s.diff }))) : [];
  },
});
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
.faceted-chart {
  position: relative;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
  background-color: rgb(var(--t-surface-secondary));
}
.faceted-chart.auto-resize {
  width: 100%;
  height: 100%;
  min-width: 200px;
  min-height: 300px;
}

.chart-title {
  position: absolute;
  top: 8px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 1.125rem;
  font-weight: 700;
  color: rgb(var(--t-content-primary));
  z-index: 10;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.facet-item {
  background-color: rgb(var(--t-surface-primary));
  border-bottom: 2px solid rgb(var(--t-stroke-default));
}
.facet-item.is-last {
  border-bottom: none;
}
/* 隱藏非最後分面的 X 軸 */
.facet-item:not(.is-last) :deep(.x-axis) {
  visibility: hidden;
}
/* 確保 Y 軸顯示 */
.facet-item :deep(.y-axis-left),
.facet-item :deep(.y-axis-right) {
  display: block;
  opacity: 1;
}
.facet-item :deep(.y-axis-left) path.domain,
.facet-item :deep(.y-axis-right) path.domain {
  stroke: rgb(var(--t-stroke-dark));
  stroke-width: 2;
}
.facet-item :deep(.y-axis-left) line,
.facet-item :deep(.y-axis-right) line {
  stroke: rgb(var(--t-stroke-medium));
  stroke-width: 1;
}
.facet-item :deep(.y-axis-left) text,
.facet-item :deep(.y-axis-right) text {
  fill: rgb(var(--t-content-primary));
  font-size: 11px;
  font-weight: 500;
}
/* X 軸樣式（只在最後分面顯示） */
.facet-item.is-last :deep(.x-axis) {
  visibility: visible;
}
.facet-item.is-last :deep(.x-axis) path.domain {
  stroke: rgb(var(--t-stroke-dark));
  stroke-width: 2;
}
.facet-item.is-last :deep(.x-axis) line {
  stroke: rgb(var(--t-stroke-medium));
  stroke-width: 1;
}
.facet-item.is-last :deep(.x-axis) text {
  fill: rgb(var(--t-content-primary));
  font-size: 11px;
  font-weight: 500;
}
/* 網格線 */
.facet-item :deep(.grid-layer line) {
  stroke: rgb(var(--t-stroke-light));
  stroke-opacity: 0.6;
}

/*
 * 左側旋轉的標題：寬度等於分面高度，矮的分面放不下長標題（「停機時間（分）」原本被截成「停機時間（…」）。
 * 允許換成兩行再截斷；上方模式維持單行。
 */
.facet-label:not(.is-top) {
  white-space: normal;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  line-height: 1.2;
  overflow-wrap: anywhere;
}

.facet-label {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  pointer-events: none;
  font-size: 0.875rem;
  font-weight: 600;
  color: rgb(var(--t-content-primary));
  z-index: 5;
}
.facet-label.is-top {
  font-size: 0.8125rem;
}

/* expandable：標題本身就是放大的按鈕 */
.facet-label.is-button {
  /* 截斷交給裡面的 .facet-label-text；這裡裁掉的話，手指按得到的範圍也會被裁掉 */
  overflow: visible;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 2px 6px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  pointer-events: auto;
  cursor: pointer;
}
.facet-label.is-button .material-symbols-outlined {
  flex: none;
  font-size: 14px;
  color: rgb(var(--t-content-tertiary));
}
@media (hover: hover) and (pointer: fine) {
  .facet-label.is-button:hover {
    background-color: rgb(var(--t-surface-tertiary));
  }
}
.facet-label.is-button:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
.facet-label.is-button[aria-pressed='true'] {
  background-color: rgb(var(--t-accent-subtle));
  color: rgb(var(--t-accent-on-subtle));
}
.facet-label.is-button[aria-pressed='true'] .material-symbols-outlined {
  color: inherit;
}

/* 標題在上方時釘選與事件的直線會從後面經過，要有底色才看得清楚 */
.facet-label.is-top {
  z-index: 16;
  border-radius: 6px;
  background-color: rgb(var(--t-surface-primary) / 0.9);
}

.facet-label-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.facet-label:not(.is-top) .facet-label-text {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

/* 讀數：每個分面上緣的一行；放不下時換行，有底色，壓到圖上也看得清楚 */
.facet-readout {
  position: absolute;
  z-index: 16;
  display: flex;
  flex-wrap: wrap;
  gap: 0 12px;
  pointer-events: none;
  font-size: 0.75rem;
  line-height: 18px;
  color: rgb(var(--t-content-primary));
}

.readout-title,
.readout-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  padding: 0 3px;
  border-radius: 4px;
  background-color: rgb(var(--t-surface-primary) / 0.9);
  white-space: nowrap;
}

.readout-title,
.readout-label,
.readout-delta {
  color: rgb(var(--t-content-secondary));
}

.readout-value {
  font-weight: 600;
}

.readout-value,
.readout-delta {
  font-variant-numeric: tabular-nums;
}

/* 事件 */
.event-line {
  position: absolute;
  z-index: 14;
  width: 0;
  border-left: 1px solid;
  opacity: 0.7;
  pointer-events: none;
}
.event-line.is-selected {
  border-left-width: 2px;
  opacity: 1;
}

.event-pill {
  position: absolute;
  z-index: 17;
  height: 20px;
  padding: 0 8px;
  border: 1px solid;
  border-radius: 9999px;
  background-color: rgb(var(--t-surface-primary));
  color: rgb(var(--t-content-primary));
  font-size: 11px;
  line-height: 18px;
  text-align: center;
  cursor: pointer;
}
@media (hover: hover) and (pointer: fine) {
  .event-pill:hover {
    background-color: rgb(var(--t-surface-tertiary));
  }
}
.event-pill:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
.event-pill[aria-pressed='true'] {
  background-color: rgb(var(--t-accent-subtle));
  color: rgb(var(--t-accent-on-subtle));
  font-weight: 600;
}
.event-pill.is-dot {
  z-index: 18;
  height: 12px;
  margin-top: 4px;
  padding: 0;
  background-color: var(--event-color);
}

.event-pill-text {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 前後比較用到的範圍：之後的一段顏色較深 */
.event-band {
  position: absolute;
  z-index: 13;
  background-color: rgb(var(--t-content-tertiary) / 0.1);
  pointer-events: none;
}
.event-band.is-after {
  background-color: rgb(var(--t-accent-solid) / 0.12);
}

.faceted-chart:focus-visible {
  outline: none;
  /* 畫在裡面：圖常常剛好塞滿有圓角的卡片，畫在外面會整圈被卡片切掉；疊在最上面，才不會被各分面的底色蓋住 */
}
.faceted-chart:focus-visible::after {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 35;
  pointer-events: none;
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: -2px;
}

/* 共用圖例：左上角（標題在正中間）；外觀見 facetShared.scss */
.shared-legend {
  position: absolute;
  top: 8px;
  z-index: 20;
  max-width: 45%;
}

/* 同步十字線 */
.crosshair {
  position: absolute;
  z-index: 15;
  width: 0;
  border-left: 1px dashed rgb(var(--t-content-tertiary));
  pointer-events: none;
}

.crosshair-label {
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

/* 釘選的位置：實線，標籤是取消釘選的按鈕 */
.crosshair.is-pinned {
  z-index: 14;
  border-left: 2px solid rgb(var(--t-accent-solid));
}

.crosshair-label.is-pin {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  bottom: -23px;
  border: 0;
  background-color: rgb(var(--t-accent-solid));
  color: rgb(var(--t-accent-on-solid));
  pointer-events: auto;
  cursor: pointer;
}
.crosshair-label.is-pin .material-symbols-outlined {
  font-size: 13px;
}
.crosshair-label.is-pin:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
