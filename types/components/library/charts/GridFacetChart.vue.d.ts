import type { GridFacet, GridFacetDatum } from './composables/faceChart/useFacetLayout';
import type { FacetSyncMode } from './composables/faceChart/useFacetBrush';
import type { BrushMode, ChartAxisDomainEvent, ChartSelectionEvent, GridFacetCell, TooltipPayload, XScaleType } from './types/chart.types';
import { type FacetStat } from './composables/faceChart/facetHelpers';
/**
 * GridFacetChart —— 網格分面圖：兩個維度交叉比較（廠區 × 產線、機台 × 班別），每一格一張小圖，表頭在上方與左側
 */
/** 欄列的排列：依名稱、摘要由大到小、由小到大 */
export type GridFacetSort = 'none' | 'desc' | 'asc';
interface GridFacetChartProps {
    /**
     * 網格分面資料。每一筆代表一格，需含 xFacetVar / yFacetVar 指定的欄位，
     * 以及該格的 layers；domain 未提供時由 layers 的資料自動推算。
     */
    data: GridFacetDatum[];
    /** 決定欄的欄位名稱（例如 'region'） */
    xFacetVar: string;
    /** 決定列的欄位名稱（例如 'product'） */
    yFacetVar: string;
    /** 欄方向的標題（給了才會顯示成「標題：值」） */
    xFacetLabel?: string;
    /** 列方向的標題 */
    yFacetLabel?: string;
    width?: number;
    height?: number;
    /** 是否隨容器自動調整大小 */
    autoResize?: boolean;
    /** 欄表頭高度 */
    headerHeight?: number;
    /** 列表頭寬度 */
    headerWidth?: number;
    title?: string;
    /** X 軸比例尺種類 */
    xScaleType?: XScaleType;
    /** X 軸刻度格式化函式 */
    xAxisFormat?: ((value: unknown) => string) | null;
    /** X 軸標籤旋轉角度 */
    xAxisLabelRotate?: number;
    /** 是否顯示格線 */
    showGrid?: boolean;
    /**
     * 各格的座標軸範圍（同 ggplot 的 facet_wrap(scales = …)）：
     *   - free：每格依自己的資料（原本的行為；適合看各自的形狀）
     *   - fixed：所有格用同一個 X / Y 範圍（適合互相比大小 —— 小倍數圖的標準做法）
     *   - free_x / free_y：只有 X / 只有 Y 各自獨立
     */
    scales?: 'free' | 'fixed' | 'free_x' | 'free_y';
    /** 所有格共用一份圖例（放在標題列右側），點選可同時隱藏 / 顯示某系列 */
    sharedLegend?: boolean;
    /** 每格右上角的摘要數字：合計、平均、最大、最小或最後一筆 */
    stat?: FacetStat | null;
    /** 摘要用哪個系列（圖層名稱或堆疊的段名）；不給時用第一個圖層，堆疊長條為各段相加 */
    statSeries?: string;
    /** 摘要的格式；不給時用該軸的刻度格式 */
    statFormat?: ((value: number) => string) | null;
    /** 顯示欄列排列的選單（需要 stat） */
    sortable?: boolean;
    /** 欄與列依摘要排列（v-model:sort） */
    sort?: GridFacetSort;
    /** 每格可以放大到整張圖 */
    expandable?: boolean;
    /** 放大的那一格（v-model:expanded），格式為「欄值-列值」 */
    expanded?: string | null;
    /** 是否啟用框選縮放 */
    enableBrush?: boolean;
    /** 框選模式 */
    brushMode?: BrushMode;
    /** 分面之間的同步模式 */
    syncMode?: FacetSyncMode;
    /** 是否可拖曳座標軸平移 */
    enableAxisDrag?: boolean;
    /** 滑鼠滾輪縮放（各格獨立縮放）；預設關閉，滾輪預設捲動頁面 */
    enableWheelZoom?: boolean;
    /** 是否顯示重置縮放按鈕 */
    showResetButton?: boolean;
}
declare function setSort(v: GridFacetSort): void;
/** 放大一格（null 回到全部）；找不到那一格時不動 */
declare function setExpanded(id: string | null): void;
declare var __VLS_12: {
    tooltipData: TooltipPayload<import("./index.js").ChartDatum> | null;
    tooltipVisible: boolean;
    facet: GridFacet<import("./index.js").ChartDatum>;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_12) => any;
};
declare const __VLS_base: import("vue").DefineComponent<GridFacetChartProps, {
    containerRef: import("vue").Ref<HTMLElement | null, HTMLElement | null>;
    /** 放大一格（「欄值-列值」；null 回到全部） */
    setExpanded: typeof setExpanded;
    /** 改變欄列的排列 */
    setSort: typeof setSort;
    /** 每格的摘要數字 */
    stats: () => {
        x: unknown;
        y: unknown;
        value: number | null;
    }[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    "selection-change": (payload: ChartSelectionEvent & GridFacetCell) => any;
    "update:expanded": (id: string | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "zoom-reset": () => any;
    "axis-drag": (payload: ChartAxisDomainEvent & GridFacetCell) => any;
    "update:sort": (sort: GridFacetSort) => any;
}, string, import("vue").PublicProps, Readonly<GridFacetChartProps> & Readonly<{
    "onSelection-change"?: ((payload: ChartSelectionEvent & GridFacetCell) => any) | undefined;
    "onUpdate:expanded"?: ((id: string | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onZoom-reset"?: (() => any) | undefined;
    "onAxis-drag"?: ((payload: ChartAxisDomainEvent & GridFacetCell) => any) | undefined;
    "onUpdate:sort"?: ((sort: GridFacetSort) => any) | undefined;
}>, {
    title: string;
    sort: GridFacetSort;
    sortable: boolean;
    width: number;
    height: number;
    expanded: string | null;
    headerHeight: number;
    expandable: boolean;
    autoResize: boolean;
    xScaleType: XScaleType;
    xAxisFormat: ((value: unknown) => string) | null;
    xAxisLabelRotate: number;
    showGrid: boolean;
    enableBrush: boolean;
    brushMode: BrushMode;
    enableAxisDrag: boolean;
    showResetButton: boolean;
    enableWheelZoom: boolean;
    sharedLegend: boolean;
    stat: FacetStat | null;
    xFacetLabel: string;
    yFacetLabel: string;
    headerWidth: number;
    scales: "free" | "fixed" | "free_x" | "free_y";
    statSeries: string;
    statFormat: ((value: number) => string) | null;
    syncMode: FacetSyncMode;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
