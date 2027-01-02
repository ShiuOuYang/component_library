import { type BinMethod, type HistogramNormalize, type HistogramSeries, type HistogramStats } from './utils/histogram';
/**
 * HistogramChart —— 直方圖
 *
 * 看一組數值的分布：集中在哪、散多開、有沒有雙峰或長尾。多組資料共用同一組 bins，可以疊在一起或堆疊比較。
 * y 軸可切換筆數 / 百分比 / 密度；可加核密度曲線、平均線與參考線（例如規格上下限）。下方統計表列出精確數字。
 *
 * 互動：
 * - 滑過任一欄（整欄都是目標）：該欄底色加深、其他欄淡化，tooltip 一次列出各組的筆數與百分比
 * - 鍵盤：Tab 進入圖表後 ← → 逐組、Home / End、Enter 等同點擊、Esc 關閉；目前的組會念給螢幕閱讀器
 * - 多組資料時圖例是切換按鈕：點一下隱藏 / 顯示該組（v-model:hidden-series），至少留一組
 */
export type HistogramLayout = 'overlay' | 'stack';
export interface HistogramRefLine {
    value: number;
    label?: string;
    color?: string;
}
/** 一格裡某組資料的筆數（tooltip 與事件用） */
export interface HistogramBinSeries {
    name: string;
    color: string;
    count: number;
    /** 佔該組有效筆數的比例（0 ~ 1）；該組沒有資料時為 null */
    share: number | null;
}
/** bin-click / bin-hover / tooltip slot 的內容 */
export interface HistogramBinEvent {
    index: number;
    x0: number;
    x1: number;
    /** 只含顯示中的組 */
    series: HistogramBinSeries[];
}
export interface HistogramChartProps {
    series: HistogramSeries[];
    /** 組寬規則 */
    binMethod?: BinMethod;
    /** 直接指定組寬 */
    binWidth?: number;
    /** 大約的組數 */
    binCount?: number;
    /** 只看這個範圍 */
    range?: [number, number];
    /** y 軸（v-model:normalize） */
    normalize?: HistogramNormalize;
    /** 多組資料的排法（v-model:layout） */
    layout?: HistogramLayout;
    showDensity?: boolean;
    showMean?: boolean;
    /** 顯示統計表 */
    showStats?: boolean;
    /** 顯示 y 軸與排法的切換按鈕 */
    controls?: boolean;
    refLines?: HistogramRefLine[];
    /** 隱藏的組（依名稱；v-model:hidden-series） */
    hiddenSeries?: string[];
    /** 滑過或鍵盤選到時顯示 tooltip（關掉時仍可用 tooltip slot） */
    enableTooltip?: boolean;
    xLabel?: string;
    unit?: string;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    emptyText?: string;
}
declare var __VLS_1: {
    tooltipData: {
        index: number;
        x0: number;
        x1: number;
        series: {
            name: string;
            color: string;
            count: number;
            share: number | null;
        }[];
    } | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<HistogramChartProps, {
    /** 分組結果 */
    bins: () => import(".").HistogramResult;
    /** 每組資料的統計 */
    stats: () => (HistogramStats | null)[];
    /** 隱藏的組名 */
    hiddenSeries: () => string[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "update:hiddenSeries": (names: string[]) => any;
    "bin-hover": (bin: HistogramBinEvent | null) => any;
    "bin-click": (bin: HistogramBinEvent) => any;
    "update:normalize": (v: HistogramNormalize) => any;
    "update:layout": (v: HistogramLayout) => any;
}, string, import("vue").PublicProps, Readonly<HistogramChartProps> & Readonly<{
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onUpdate:hiddenSeries"?: ((names: string[]) => any) | undefined;
    "onBin-hover"?: ((bin: HistogramBinEvent | null) => any) | undefined;
    "onBin-click"?: ((bin: HistogramBinEvent) => any) | undefined;
    "onUpdate:normalize"?: ((v: HistogramNormalize) => any) | undefined;
    "onUpdate:layout"?: ((v: HistogramLayout) => any) | undefined;
}>, {
    title: string;
    unit: string;
    normalize: HistogramNormalize;
    width: number;
    height: number;
    range: [number, number];
    controls: boolean;
    emptyText: string;
    layout: HistogramLayout;
    autoResize: boolean;
    debounceDelay: number;
    enableTooltip: boolean;
    hiddenSeries: string[];
    xLabel: string;
    showStats: boolean;
    binCount: number;
    showMean: boolean;
    binMethod: BinMethod;
    binWidth: number;
    showDensity: boolean;
    refLines: HistogramRefLine[];
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
