import { type ComputedRef, type CSSProperties, type Ref } from 'vue';
import type { ChartDatum, ChartLayer, ChartMargin, ContinuousScaleType, XDomain, XScaleType, YDomain } from '../../types/chart.types';
/**
 * Facet（分面）圖表的佈局計算
 *
 * 三個獨立的 composable：
 * - useFacetLayout：跟著容器大小
 * - useVerticalFacetLayout：垂直堆疊分面的高度與偏移
 * - useGridFacetLayout：二維網格分面
 */
/** 參考線（例如良率門檻、規格上下限） */
export interface TriggerLine {
    /** 穩定 id，供 enter-update-exit 的 key 使用；未提供時退回索引 */
    id?: string;
    /** 落在哪個值 */
    value: number;
    /** 水平線（對應 Y 值）或垂直線（對應 X 值） */
    type?: 'horizontal' | 'vertical';
    /** 掛在哪一側的 Y 軸 */
    yAxis?: 'left' | 'right';
    /** 線上顯示的文字 */
    label?: string;
    /** 標籤擺放位置 */
    labelPosition?: 'start' | 'middle' | 'end';
    color?: string;
    /** 線寬（px） */
    strokeWidth?: number;
    /** 虛線樣式，對應 SVG 的 stroke-dasharray */
    strokeDasharray?: string | null;
    /** 是否響應滑鼠（hover 高亮、顯示 tooltip） */
    interactive?: boolean;
    /** 是否列入圖例 */
    showInLegend?: boolean;
}
/** 單一分面的設定 */
export interface FacetConfig<T = ChartDatum> {
    /** 分面標題 */
    title?: string;
    /** 此分面的高度；垂直佈局時當作權重 */
    height?: number;
    /** 此分面的圖層 */
    layers?: ChartLayer<T>[];
    /** 明確指定的 domain；未提供時由 layers 的資料推算 */
    xDomain?: XDomain;
    yLeftDomain?: YDomain;
    yRightDomain?: YDomain;
    /** 此分面的 Y 軸比例尺種類（未指定時由使用端決定預設） */
    yLeftScaleType?: ContinuousScaleType;
    yRightScaleType?: ContinuousScaleType;
    /** Y 軸刻度格式化函式 */
    yLeftAxisFormat?: (value: number) => string;
    yRightAxisFormat?: (value: number) => string;
    /** 此分面要畫的參考線 */
    triggerLines?: TriggerLine[];
}
/** useFacetLayout 讀取的 props 子集 */
export interface FacetLayoutProps {
    width?: number;
    height?: number;
    totalHeight?: number;
    autoResize?: boolean;
}
/** 尺寸變化事件 */
type ResizeEmit = (event: 'chart-resize', payload: {
    width: number;
    height: number;
}) => void;
export interface UseFacetLayoutReturn {
    containerRef: Ref<HTMLElement | null>;
    effectiveWidth: ComputedRef<number>;
    effectiveHeight: ComputedRef<number>;
    containerStyle: ComputedRef<CSSProperties>;
    /** 容器量好了，可以畫子圖表 */
    ready: Ref<boolean>;
}
export declare function useFacetLayout(props: FacetLayoutProps, emit?: ResizeEmit): UseFacetLayoutReturn;
/** useVerticalFacetLayout 讀取的 props 子集 */
export interface VerticalFacetProps<T = ChartDatum> {
    width?: number;
    facets: FacetConfig<T>[];
    margin?: Partial<ChartMargin>;
    /** 分面之間的間距 */
    facetSpacing?: number;
    /** 最後一個分面多給的高度（留給 X 軸標籤） */
    lastFacetExtraHeight?: number;
}
export interface UseVerticalFacetLayoutReturn {
    chartWidth: ComputedRef<number>;
    availableHeight: ComputedRef<number>;
    facetHeights: ComputedRef<number[]>;
    facetOffsets: ComputedRef<number[]>;
}
export declare function useVerticalFacetLayout<T extends ChartDatum = ChartDatum>(props: VerticalFacetProps<T>, effectiveHeight: ComputedRef<number> | Ref<number>): UseVerticalFacetLayoutReturn;
/** 網格分面的一格資料 */
export interface GridFacetDatum<T = ChartDatum> extends FacetConfig<T> {
    [key: string]: any;
}
/** 組好的網格分面 */
export interface GridFacet<T = ChartDatum> extends FacetConfig<T> {
    id: string;
    row: number;
    col: number;
    xValue: unknown;
    yValue: unknown;
}
/** useGridFacetLayout 讀取的 props 子集 */
export interface GridFacetProps<T = ChartDatum> {
    data?: GridFacetDatum<T>[];
    /** 決定欄的欄位名稱 */
    xFacetVar?: string;
    /** 決定列的欄位名稱 */
    yFacetVar?: string;
    xScaleType?: XScaleType;
    headerWidth?: number;
    headerHeight?: number;
    /** 表頭上方保留的高度（標題 / 共用圖例列） */
    titleHeight?: number;
    /** 重新排列欄、列的值；不給時依名稱 */
    orderX?: (values: unknown[]) => unknown[];
    orderY?: (values: unknown[]) => unknown[];
    /** 顯示中的圖層（共用圖例隱藏了一部分時）：Y 範圍只看它們 */
    visibleLayers?: (layers: ChartLayer<T>[]) => ChartLayer<T>[];
}
/**
 * 多個分面的 domain 合成一個（scales: 'fixed' 用）。
 * 連續值取最小 / 最大；類別（band）取聯集並保留出現順序。
 */
export declare function unionDomain<D extends XDomain | YDomain>(domains: (D | null | undefined)[]): D | undefined;
/** 網格分面圖最外圈留給座標軸的空間 */
export declare const GRID_AXIS = 40;
export interface UseGridFacetLayoutReturn<T = ChartDatum> {
    uniqueXValues: ComputedRef<unknown[]>;
    uniqueYValues: ComputedRef<unknown[]>;
    cols: ComputedRef<number>;
    rows: ComputedRef<number>;
    cellWidth: ComputedRef<number>;
    cellHeight: ComputedRef<number>;
    headerWidth: ComputedRef<number>;
    headerHeight: ComputedRef<number>;
    gridFacets: ComputedRef<GridFacet<T>[]>;
    getGridCellStyle: (row: number, col: number) => CSSProperties;
    getColHeaderStyle: (colIndex: number) => CSSProperties;
    getRowHeaderStyle: (rowIndex: number) => CSSProperties;
    getCellMargin: (row: number, col: number, sides?: {
        left: number;
        right: number;
    }) => ChartMargin;
}
export declare function useGridFacetLayout<T extends ChartDatum = ChartDatum>(props: GridFacetProps<T>, effectiveWidth: ComputedRef<number> | Ref<number>, effectiveHeight: ComputedRef<number> | Ref<number>): UseGridFacetLayoutReturn<T>;
export {};
