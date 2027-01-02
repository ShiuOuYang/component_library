import type { BrushMode, ChartAxisDomainEvent, ChartLayer, ChartMargin, ChartSelectionEvent, ContinuousScaleType, TooltipPayload, XDomain, XScaleType, YDomain } from './types/chart.types';
import { type TriggerLine } from './composables/faceChart/useFacetLayout';
import { type FacetStat } from './composables/faceChart/facetHelpers';
/**
 * FacetedChart —— 垂直分面圖：同一段時間的多個指標上下對照（產量、良率、停機時間），共用 X 軸
 */
/**
 * 一個垂直分面。
 *
 * height 的語意依「是否所有分面都指定」而定：全部指定時當權重按比例分配，
 * 只有部分指定時才是固定像素（詳見 useStackedFacetLayout）。
 */
export interface VerticalFacet {
    id: string | number;
    title?: string;
    layers?: ChartLayer[];
    height?: number;
    xDomain?: XDomain | null;
    yLeftScaleType?: ContinuousScaleType;
    yLeftDomain?: YDomain | null;
    yLeftAxisFormat?: (value: number) => string;
    yRightScaleType?: ContinuousScaleType;
    yRightDomain?: YDomain | null;
    yRightAxisFormat?: (value: number) => string;
    triggerLines?: TriggerLine[];
    showGrid?: boolean;
}
/** 貫穿所有分面的事件（換刀、改參數、停機…） */
export interface FacetEvent {
    /** 識別值（v-model:selectedEvent）；不給時用順序 */
    key?: string | number;
    /** 發生在哪個 X；時間軸可以是 Date、毫秒或 ISO 字串。這一點算在「之後」 */
    x: number | string | Date;
    label: string;
    color?: string;
}
/** readoutAt 的一列 */
export interface FacetReading {
    facetId: string | number;
    label: string;
    value: number | null;
}
/** eventSummary 的一列 */
export interface FacetEventStat {
    facetId: string | number;
    label: string;
    before: number | null;
    after: number | null;
    diff: number | null;
}
interface FacetedChartProps {
    /** 垂直堆疊的分面；共用同一條 X 軸 */
    facets: VerticalFacet[];
    title?: string;
    width?: number;
    totalHeight?: number;
    autoResize?: boolean;
    margin?: ChartMargin;
    /** 分面之間的間距 (px) */
    facetSpacing?: number;
    xScaleType?: XScaleType;
    xDomain?: XDomain | null;
    xAxisFormat?: ((value: never) => string) | null;
    xAxisLabelRotate?: number;
    enableBrush?: boolean;
    brushMode?: BrushMode;
    /** 框選與拖曳是否同步到所有分面 */
    syncBrush?: boolean;
    enableAxisDragging?: boolean;
    /**
     * 滑鼠滾輪縮放：X 軸在 syncBrush 時同步到所有分面，Y 軸只縮放游標所在的那一格。
     * 預設關閉：分面圖通常很高，滾輪預設應該捲動頁面
     */
    enableWheelZoom?: boolean;
    showResetButton?: boolean;
    /** 最後一個分面的額外高度（只有它要畫 X 軸刻度） */
    lastFacetExtraHeight?: number;
    /** 同步十字線：滑鼠所在的 X 位置在所有分面畫一條線，並顯示 X 讀數 */
    crosshair?: boolean;
    /** 所有分面共用一份圖例（點選可在每個分面同時隱藏 / 顯示該系列） */
    sharedLegend?: boolean;
    /** 分面標題的位置：left（旋轉 90°）/ top（圖表上方，適合長標題） */
    facetLabelPosition?: 'left' | 'top';
    /** 目前縮放的 X 範圍（v-model:zoom）；null 為全覽。需要 syncBrush */
    zoom?: XDomain | null;
    /** 同步讀數：每個分面寫出十字線所在的 X 各系列的值；十字線對齊到有資料的 X，可用 ←→ 逐點移動 */
    readout?: boolean;
    /** 點一下（或 Enter）釘選某個 X（v-model:pinned），之後滑過別處就顯示與它的差 */
    pinnable?: boolean;
    pinned?: number | string | Date | null;
    /** 沒有游標時，每個分面寫出目前範圍的摘要；縮放後跟著重算 */
    stat?: FacetStat | null;
    /** 貫穿所有分面的事件；點標籤比較前後的平均 */
    events?: FacetEvent[];
    /** 選取的事件（v-model:selectedEvent；事件的 key，沒有 key 時為順序） */
    selectedEvent?: string | number | null;
    /** 事件前後各取幾點來平均；遇到前後的其他事件就停 */
    eventWindow?: number;
    /** 點分面標題放大這一格，其他格縮成一小條（v-model:expanded） */
    expandable?: boolean;
    /** 放大的分面 id */
    expanded?: string | number | null;
}
/** 子圖表事件再加上是哪個分面 */
type WithFacetId<T> = T & {
    facetId: string | number;
};
declare function setZoom(domain: XDomain | null): void;
/** 釘選某個 X（null 取消）；與選取事件二選一 */
declare function setPinned(x: number | string | Date | null): void;
/** 選取事件（null 取消）；與釘選二選一 */
declare function selectEvent(key: string | number | null): void;
declare function setExpanded(id: string | number | null): void;
declare var __VLS_13: {
    tooltipData: TooltipPayload<import(".").ChartDatum> | null;
    tooltipVisible: boolean;
    facet: VerticalFacet;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_13) => any;
};
declare const __VLS_base: import("vue").DefineComponent<FacetedChartProps, {
    /** 縮放到某個 X 範圍；null 回到全覽 */
    setZoom: typeof setZoom;
    /** 釘選某個 X；null 取消（需要 pinnable、readout 或 events） */
    setPinned: typeof setPinned;
    /** 選取事件（key，沒有 key 時為順序）；null 取消 */
    selectEvent: typeof selectEvent;
    /** 放大某個分面；null 回到全部 */
    setExpanded: typeof setExpanded;
    /** 每個分面每個系列在某個 X 的值 */
    readoutAt: (x: number | string | Date) => FacetReading[];
    /** 每個分面每個系列在事件前後的平均 */
    eventSummary: (key: string | number) => FacetEventStat[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    "selection-change": (payload: WithFacetId<ChartSelectionEvent>) => any;
    "update:expanded": (id: string | number | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "zoom-reset": () => any;
    "axis-drag": (payload: WithFacetId<ChartAxisDomainEvent>) => any;
    "wheel-zoom": (payload: WithFacetId<ChartAxisDomainEvent>) => any;
    "update:zoom": (domain: XDomain | null) => any;
    "update:pinned": (x: string | number | Date | null) => any;
    "update:selectedEvent": (key: string | number | null) => any;
}, string, import("vue").PublicProps, Readonly<FacetedChartProps> & Readonly<{
    "onSelection-change"?: ((payload: WithFacetId<ChartSelectionEvent>) => any) | undefined;
    "onUpdate:expanded"?: ((id: string | number | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onZoom-reset"?: (() => any) | undefined;
    "onAxis-drag"?: ((payload: WithFacetId<ChartAxisDomainEvent>) => any) | undefined;
    "onWheel-zoom"?: ((payload: WithFacetId<ChartAxisDomainEvent>) => any) | undefined;
    "onUpdate:zoom"?: ((domain: XDomain | null) => any) | undefined;
    "onUpdate:pinned"?: ((x: string | number | Date | null) => any) | undefined;
    "onUpdate:selectedEvent"?: ((key: string | number | null) => any) | undefined;
}>, {
    title: string;
    margin: ChartMargin;
    width: number;
    expanded: string | number | null;
    crosshair: boolean;
    zoom: XDomain | null;
    events: FacetEvent[];
    pinnable: boolean;
    expandable: boolean;
    totalHeight: number;
    autoResize: boolean;
    xDomain: XDomain | null;
    xScaleType: XScaleType;
    xAxisFormat: ((value: never) => string) | null;
    xAxisLabelRotate: number;
    enableBrush: boolean;
    brushMode: BrushMode;
    showResetButton: boolean;
    enableWheelZoom: boolean;
    facetSpacing: number;
    syncBrush: boolean;
    enableAxisDragging: boolean;
    lastFacetExtraHeight: number;
    sharedLegend: boolean;
    facetLabelPosition: "left" | "top";
    readout: boolean;
    pinned: number | string | Date | null;
    stat: FacetStat | null;
    selectedEvent: string | number | null;
    eventWindow: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
