import * as d3 from 'd3';
import type { ChartMargin, TooltipPosition } from './types/chart.types';
import { type HeatmapAggregate } from './utils/heatmapData';
import { type HeatmapCellRef, type HeatmapSelectionStats } from './utils/heatmapSelection';
/**
 * EnterpriseHeatmap —— 熱力圖
 *
 * 格子、數值與座標軸由 D3 畫（資料改變時有過渡動畫）；標題、圖例、外框、提示框是樣板。
 * 滑過、點擊用座標換算是哪一格，不靠格子自己收事件：框選層蓋在上面、換成自訂畫法時都一樣可以用。
 */
/** 熱力圖的一列資料；欄位名稱由 xField / yField / valueField 指定 */
export type HeatmapDatum = Record<string, any>;
/** 色階圖例的擺放位置 */
export type ColorLegendPosition = 'right' | 'bottom';
/**
 * 滑過時強調的範圍，其他地方變淡。
 * cell 只框出那一格；row / column 強調整列或整欄；both 是十字
 */
export type HighlightMode = 'cell' | 'row' | 'column' | 'both';
/** 色階函式：吃數值、回傳顏色字串 */
export type HeatmapColorScale = (value: d3.NumberValue) => string;
/**
 * 一格。
 * value 為 null 代表該 x/y 組合沒有資料（由 showMissingValues 決定是否畫出）
 */
export interface HeatmapCell {
    x: string;
    y: string;
    value: number | null;
    /** 這一格的資料；沒有資料、或由好幾列合併出來時沒有 */
    rawData?: HeatmapDatum;
    /** 落在這一格的每一列 */
    rows?: HeatmapDatum[];
}
/** linearGradient 的一個色階停點 */
export interface GradientStop {
    offset: number;
    color: string;
}
/** 每一格畫在哪裡（繪圖區座標），給自訂畫法用 */
export interface HeatmapCellLayout {
    /** 左上角 */
    x: (cell: HeatmapCell) => number;
    y: (cell: HeatmapCell) => number;
    /** 扣掉 cellPadding 後的大小 */
    width: number;
    height: number;
}
/** 企業級擴展點：接手單元格的繪製 */
export interface HeatmapCustomRenderers {
    /** 圖形的 class 用 heatmap-cell 時，鍵盤操作、朗讀的文字也會套上去 */
    cell?: (selection: d3.Selection<d3.BaseType, HeatmapCell, SVGGElement, unknown>, data: HeatmapCell[], colorScale: HeatmapColorScale, layout: HeatmapCellLayout) => void;
}
interface EnterpriseHeatmapProps {
    width?: number;
    height?: number;
    /** 啟用自動響應容器大小 */
    autoResize?: boolean;
    /** ResizeObserver 防抖延遲（毫秒） */
    debounceDelay?: number;
    /** 四周留白；沒給的那幾邊依標題、刻度文字、圖例的大小決定。下方的圖例不算在 bottom 裡 */
    margin?: Partial<ChartMargin>;
    /**
     * 熱力圖資料，每列一個單元格。
     * 例：[{ x: 'A', y: 'Product1', value: 23.5 }, …]
     */
    data: HeatmapDatum[];
    /** 同一格有好幾列時怎麼合併；預設用最後一列。count 是筆數，不看數值 */
    aggregate?: HeatmapAggregate;
    xField?: string;
    yField?: string;
    valueField?: string;
    /** 自訂 X 軸順序；null 則由資料推算（文字裡的數字照大小排） */
    xDomain?: Array<string | number> | null;
    xAxisLabel?: string;
    xAxisFormat?: ((value: string) => string) | null;
    /** 刻度文字的角度；沒給時放得下就放平，放不下轉 -45 度 */
    xAxisAngle?: number;
    /** 自訂 Y 軸順序；null 則由資料推算（文字裡的數字照大小排） */
    yDomain?: Array<string | number> | null;
    yAxisLabel?: string;
    yAxisFormat?: ((value: string) => string) | null;
    /** D3 內建色階名稱，例如 interpolateRdYlGn / interpolateViridis */
    colorScheme?: string;
    /** 自訂色階顏色，至少兩個；有指定時優先於 colorScheme */
    colorRange?: string[] | null;
    /** 數值範圍 [min, max]；null 則自動計算。超出範圍的用兩端的顏色 */
    valueDomain?: [number, number] | null;
    /** 反轉色階（高值 → 冷色，低值 → 暖色） */
    reverseColorScale?: boolean;
    cellPadding?: number;
    cellBorderRadius?: number;
    cellBorderWidth?: number;
    cellBorderColor?: string;
    /** 在單元格內顯示數值；格子太小、字會小到看不清楚時不顯示 */
    showCellValues?: boolean;
    /** 數值的寫法（格子、提示框、選取統計）；預設千分位、小數 1 位，筆數為整數 */
    cellValueFormat?: (value: number) => string;
    title?: string;
    showColorLegend?: boolean;
    /** 圖例放右邊還是下面；沒給時放右邊，圖很窄（不到 480px）又夠高就放下面 */
    colorLegendPosition?: ColorLegendPosition;
    /** 圖例的標題，也是提示框裡數值的名稱；預設依語系，給空字串就不顯示標題 */
    colorLegendTitle?: string;
    /** 圖例刻度的寫法 */
    colorLegendFormat?: ((value: number) => string) | null;
    animationDuration?: number;
    /** 沒有資料時的文字；預設依語系，給空字串就不顯示 */
    emptyText?: string;
    /** 啟用框選縮放 */
    enableBrush?: boolean;
    /**
     * 內建提示框。沒給時：用了 tooltip 插槽或監聽 tooltip-show 就不顯示，其他情況顯示。
     * 關閉時也不會發出 tooltip-show
     */
    enableTooltip?: boolean;
    highlightMode?: HighlightMode;
    /** 點格子（或 Enter）選取／取消，可複選；點座標軸上的名稱選整欄、整列。右上角顯示合計、平均、最小、最大 */
    selectable?: boolean;
    /** v-model:selected：選取的格子（x、y 類別） */
    selected?: HeatmapCellRef[];
    /** 無數據單元格的顏色 */
    missingValueColor?: string;
    /** 是否畫出無數據的單元格 */
    showMissingValues?: boolean;
    /** 企業級擴展點：允許完全自定義渲染邏輯 */
    customRenderers?: HeatmapCustomRenderers;
}
/** cell-click、cell-hover 帶的內容 */
export interface HeatmapCellDetail {
    /** 這一格的資料列；沒有資料、或由好幾列合併時是這一格（HeatmapCell） */
    data: HeatmapDatum | HeatmapCell;
    /** 哪一格、多少；欄位叫什麼名稱都一樣 */
    x: string;
    y: string;
    value: number | null;
    /** 落在這一格的每一列 */
    rows: HeatmapDatum[];
}
declare function clearSelection(): void;
declare function resetZoom(): void;
declare var __VLS_1: {
    tooltipData: HeatmapDatum | null;
    tooltipVisible: boolean;
    position: TooltipPosition | null;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<EnterpriseHeatmapProps, {
    containerRef: import("vue").Ref<HTMLDivElement | null, HTMLDivElement | null>;
    svgRef: import("vue").Ref<SVGSVGElement | null, SVGSVGElement | null>;
    /** 選取格子（同 v-model:selected） */
    selectCells: (list: HeatmapCellRef[]) => void;
    /** 清除選取 */
    clearSelection: typeof clearSelection;
    /** 目前選取的格子 */
    selection: () => {
        x: string;
        y: string;
    }[];
    /** 選取格子的統計 */
    selectionStats: () => HeatmapSelectionStats;
    /** 重設縮放 */
    resetZoom: typeof resetZoom;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    "selection-change": (payload: {
        xDomain: string[];
        yDomain: string[];
    }) => any;
    "update:selected": (cells: HeatmapCellRef[]) => any;
    "cell-click": (payload: {
        event: MouseEvent | KeyboardEvent;
    } & HeatmapCellDetail) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "chart-ready": () => any;
    "tooltip-show": (payload: {
        data: HeatmapDatum;
        position: TooltipPosition;
    }) => any;
    "tooltip-hide": () => any;
    "zoom-reset": () => any;
    "cell-hover": (payload: {
        event: MouseEvent;
        clientX: number;
        clientY: number;
    } & HeatmapCellDetail) => any;
    "chart-rendered": () => any;
}, string, import("vue").PublicProps, Readonly<EnterpriseHeatmapProps> & Readonly<{
    "onSelection-change"?: ((payload: {
        xDomain: string[];
        yDomain: string[];
    }) => any) | undefined;
    "onUpdate:selected"?: ((cells: HeatmapCellRef[]) => any) | undefined;
    "onCell-click"?: ((payload: {
        event: MouseEvent | KeyboardEvent;
    } & HeatmapCellDetail) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onChart-ready"?: (() => any) | undefined;
    "onTooltip-show"?: ((payload: {
        data: HeatmapDatum;
        position: TooltipPosition;
    }) => any) | undefined;
    "onTooltip-hide"?: (() => any) | undefined;
    "onZoom-reset"?: (() => any) | undefined;
    "onCell-hover"?: ((payload: {
        event: MouseEvent;
        clientX: number;
        clientY: number;
    } & HeatmapCellDetail) => any) | undefined;
    "onChart-rendered"?: (() => any) | undefined;
}>, {
    title: string;
    margin: Partial<ChartMargin>;
    selected: HeatmapCellRef[];
    width: number;
    height: number;
    emptyText: string;
    animationDuration: number;
    selectable: boolean;
    colorScheme: string;
    autoResize: boolean;
    debounceDelay: number;
    xDomain: Array<string | number> | null;
    valueField: string;
    yDomain: Array<string | number> | null;
    enableTooltip: boolean;
    xAxisLabel: string;
    xAxisFormat: ((value: string) => string) | null;
    enableBrush: boolean;
    aggregate: HeatmapAggregate;
    xField: string;
    yField: string;
    xAxisAngle: number;
    yAxisLabel: string;
    yAxisFormat: ((value: string) => string) | null;
    colorRange: string[] | null;
    valueDomain: [number, number] | null;
    reverseColorScale: boolean;
    cellPadding: number;
    cellBorderRadius: number;
    cellBorderWidth: number;
    cellBorderColor: string;
    showCellValues: boolean;
    cellValueFormat: (value: number) => string;
    showColorLegend: boolean;
    colorLegendPosition: ColorLegendPosition;
    colorLegendTitle: string;
    colorLegendFormat: ((value: number) => string) | null;
    highlightMode: HighlightMode;
    missingValueColor: string;
    showMissingValues: boolean;
    customRenderers: HeatmapCustomRenderers;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
