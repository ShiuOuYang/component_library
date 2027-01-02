import { type ScatterPoint } from './utils/scatter';
/**
 * ScatterChart —— 散佈圖與迴歸
 *
 * 用途：看兩個變數的關係 —— 爐溫與空焊率、錫膏厚度與良率、機台速度與拋料率。
 *   - 分類（category）用不同顏色，圖例可顯示 / 隱藏
 *   - 直線迴歸：regression='all' 全部一條（虛線）、'category' 每個分類一條；顯示迴歸式、R²、n
 *   - 平均反應的 95% 信賴帶（showBand）：點越少、越靠兩端越寬
 *   - 框選（brushable）：拖曳框出一群點 → select 事件；沒選到的變淡；點一下空白處取消
 *     （觸控時上下滑動仍是捲動頁面，左右拖曳才框選）
 *   - 點多於 canvasThreshold 時改畫在 Canvas（10 萬點也順），滑過仍可看單點
 *   - 滑過的點畫十字線、兩軸標出數值（showCrosshair）；tooltip 可用插槽自訂
 *   - 鍵盤：Tab 進圖後方向鍵移到那個方向最近的點、Home / End 最左 / 最右、Enter 等同點擊、Esc 取消；目前的點會念出。
 *     Shift + 方向鍵從目前的點往那個方向框選，馬上往回按就縮回來
 *   - 滑過圖例只亮那一類；點圖例顯示 / 隱藏（v-model:hidden-categories）
 *   - 隱藏的統計表給螢幕閱讀器（各組的 n、迴歸式、R²）
 */
interface ScatterChartProps {
    data: ScatterPoint[];
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    xLabel?: string;
    yLabel?: string;
    xUnit?: string;
    yUnit?: string;
    /** 軸範圍；不給時依資料（留一點邊再取整） */
    xDomain?: [number, number] | null;
    yDomain?: [number, number] | null;
    /** 分類顏色；不給時依出現順序用圖表色 */
    categoryColors?: Record<string, string>;
    /** 迴歸線：none 不畫、all 全部一條、category 每個分類一條 */
    regression?: 'none' | 'all' | 'category';
    /** 迴歸的 95% 信賴帶 */
    showBand?: boolean;
    /** 拖曳框選 */
    brushable?: boolean;
    pointRadius?: number;
    /** 點數超過這個值時改用 Canvas */
    canvasThreshold?: number;
    showLegend?: boolean;
    valueFormat?: ((value: number, axis: 'x' | 'y') => string) | null;
    /** 隱藏的分類（v-model:hidden-categories） */
    hiddenCategories?: string[];
    /** 滑過的點畫十字線、軸上標數值 */
    showCrosshair?: boolean;
    /** 內建 tooltip（關掉時仍可用 tooltip slot） */
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function clearSelection(): void;
declare var __VLS_1: {
    tooltipData: {
        point: ScatterPoint;
        index: number;
    } | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ScatterChartProps, {
    clearSelection: typeof clearSelection;
    /** 目前框選的點 */
    selected: import("vue").ComputedRef<ScatterPoint[]>;
    /** 各組的迴歸結果 */
    regressions: import("vue").ComputedRef<{
        slope: number;
        intercept: number;
        r2: number;
        r: number;
        n: number;
        meanX: number;
        sxx: number;
        se: number;
        xMin: number;
        xMax: number;
        group: string | null;
    }[]>;
    /** 隱藏的分類 */
    hiddenCategories: () => string[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    select: (points: ScatterPoint[]) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "point-hover": (point: ScatterPoint | null) => any;
    "point-click": (point: ScatterPoint) => any;
    "visibility-change": (visible: string[]) => any;
    "update:hiddenCategories": (hidden: string[]) => any;
}, string, import("vue").PublicProps, Readonly<ScatterChartProps> & Readonly<{
    onSelect?: ((points: ScatterPoint[]) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onPoint-hover"?: ((point: ScatterPoint | null) => any) | undefined;
    "onPoint-click"?: ((point: ScatterPoint) => any) | undefined;
    "onVisibility-change"?: ((visible: string[]) => any) | undefined;
    "onUpdate:hiddenCategories"?: ((hidden: string[]) => any) | undefined;
}>, {
    title: string;
    width: number;
    height: number;
    emptyText: string;
    autoResize: boolean;
    debounceDelay: number;
    xDomain: [number, number] | null;
    yDomain: [number, number] | null;
    valueFormat: ((value: number, axis: "x" | "y") => string) | null;
    enableTooltip: boolean;
    pointRadius: number;
    showLegend: boolean;
    xLabel: string;
    yLabel: string;
    xUnit: string;
    yUnit: string;
    categoryColors: Record<string, string>;
    regression: "none" | "all" | "category";
    showBand: boolean;
    brushable: boolean;
    canvasThreshold: number;
    hiddenCategories: string[];
    showCrosshair: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
