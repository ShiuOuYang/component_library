import { type ControlChartType, type FixedLimits, type Violation } from './utils/spc';
import type { ChartMargin } from './types/chart.types';
/**
 * ControlChart —— SPC 管制圖
 *
 * - I-MR、X̄-R、X̄-S、p、u 五種；計量值圖下方有副圖（移動全距／全距／標準差）
 * - 自動計算中心線與 ±3σ 管制界限；子組大小或樣本數不同時，界限逐點計算
 * - Nelson 判異規則（可選），異常點畫成紅色菱形並標上規則編號
 * - baselineCount：用前 N 點建立界限（第一階段），之後的點拿來監控
 * - limits：直接指定已核定的界限
 * - selectable：點一點選取（v-model:selected）；工具列可在異常點之間跳轉
 * - zoomable：在圖上左右拖曳放大一段（v-model:range），界限仍以全部資料計算
 */
type Row = Record<string, any>;
/** 點的事件 payload */
export interface ControlChartPoint {
    index: number;
    label: string;
    /** 主圖的值（量測值、子組平均、不良率…） */
    value: number | null;
    /** 副圖的值（移動全距、全距、標準差） */
    secondary: number | null;
    /** 子組大小或樣本數 */
    n: number;
    /** 這一點的原始資料（子組時是多筆） */
    rows: Row[];
    /** 觸發的判異規則編號 */
    violations: number[];
    ucl: number;
    cl: number;
    lcl: number;
}
export interface ControlChartTooltip extends ControlChartPoint {
    valueText: string;
    position: {
        containerX: number;
        containerY: number;
    };
}
/** analysis-change 的 payload */
export interface ControlChartAnalysis {
    type: ControlChartType;
    /** 主圖的界限（樣本數不同時取最後一點） */
    limits: {
        cl: number;
        ucl: number;
        lcl: number;
    };
    secondaryLimits: {
        cl: number;
        ucl: number;
        lcl: number;
    } | null;
    /** 估計的製程標準差（計量值圖） */
    sigma: number | null;
    /** 主圖的異常點 */
    violations: Violation[];
    /** 副圖的異常點（只檢查規則 1） */
    secondaryViolations: Violation[];
}
/** 規格界限 */
export interface ControlChartSpec {
    lsl?: number | null;
    usl?: number | null;
    target?: number | null;
}
interface ControlChartProps {
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    /** 右邊要留給界限數值 */
    /** 四周留白；左、右沒給時照刻度與界限數值的長度留 */
    margin?: Partial<ChartMargin>;
    /** 量測資料（I-MR、X̄ 圖）或每批的不良數（p、u 圖）；I-MR 也可以直接給數字陣列 */
    data: Array<Row | number>;
    valueField?: string;
    labelField?: string;
    /** X̄ 圖：子組欄位（同值的列為一組）；沒有此欄位時依 subgroupSize 依序切 */
    subgroupField?: string;
    subgroupSize?: number;
    /** p、u 圖：不良數（缺點數）與樣本數（檢驗單位數）欄位 */
    defectsField?: string;
    sizeField?: string;
    type?: ControlChartType;
    /** 指定主圖的界限（已核定的界限）；優先於計算值 */
    limits?: FixedLimits | null;
    /** 指定副圖的界限 */
    secondaryLimits?: FixedLimits | null;
    /** 只用前 N 點計算界限（第一階段建立界限、之後監控） */
    baselineCount?: number | null;
    /** 要檢查的 Nelson 判異規則（1～8） */
    rules?: number[];
    /** 規格界限（畫在主圖上，與管制界限不同） */
    specLimits?: ControlChartSpec | null;
    title?: string;
    valueFormat?: ((value: number) => string) | null;
    /** 畫出 ±1σ、±2σ 區帶 */
    showZones?: boolean;
    /** 計量值圖顯示副圖 */
    showSecondary?: boolean;
    /** 副圖佔的高度比例 */
    secondaryRatio?: number;
    /** 畫出每一點；null 時點數少於 80 才畫 */
    showPoints?: boolean | null;
    emptyText?: string;
    enableTooltip?: boolean;
    /** 點一點選取；顯示工具列（異常點跳轉、選取的點） */
    selectable?: boolean;
    /** 選取的點（v-model:selected，樣本的索引，0 起算） */
    selected?: number | null;
    /** 在圖上左右拖曳放大一段；顯示工具列 */
    zoomable?: boolean;
    /** 顯示的範圍（v-model:range，[起, 迄] 樣本索引，含兩端）；null 時全部 */
    range?: [number, number] | null;
    customRenderers?: {
        /** 自訂提示框內容（每行一個字串，數值與標籤之下、異常規則之上） */
        tooltip?: (point: ControlChartPoint) => string[];
    };
}
/** 目前的分析結果（界限與異常點） */
declare function getAnalysis(): ControlChartAnalysis;
declare var __VLS_1: {
    tooltipData: {
        valueText: string;
        position: {
            containerX: number;
            containerY: number;
        };
        index: number;
        label: string;
        value: number | null;
        secondary: number | null;
        n: number;
        rows: Row[];
        violations: number[];
        ucl: number;
        cl: number;
        lcl: number;
    } | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ControlChartProps, {
    getAnalysis: typeof getAnalysis;
    containerRef: import("vue").Ref<HTMLDivElement | null, HTMLDivElement | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    "update:selected": (index: number | null) => any;
    "update:range": (range: [number, number] | null) => any;
    "chart-resize": (payload: {
        width: number;
        height: number;
    }) => any;
    "chart-ready": (payload: {
        width: number;
        height: number;
    }) => any;
    "point-hover": (payload: ControlChartPoint) => any;
    "tooltip-show": (payload: ControlChartTooltip) => any;
    "tooltip-hide": () => any;
    "point-click": (payload: ControlChartPoint) => any;
    "analysis-change": (payload: ControlChartAnalysis) => any;
}, string, import("vue").PublicProps, Readonly<ControlChartProps> & Readonly<{
    "onUpdate:selected"?: ((index: number | null) => any) | undefined;
    "onUpdate:range"?: ((range: [number, number] | null) => any) | undefined;
    "onChart-resize"?: ((payload: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onChart-ready"?: ((payload: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onPoint-hover"?: ((payload: ControlChartPoint) => any) | undefined;
    "onTooltip-show"?: ((payload: ControlChartTooltip) => any) | undefined;
    "onTooltip-hide"?: (() => any) | undefined;
    "onPoint-click"?: ((payload: ControlChartPoint) => any) | undefined;
    "onAnalysis-change"?: ((payload: ControlChartAnalysis) => any) | undefined;
}>, {
    title: string;
    margin: Partial<ChartMargin>;
    selected: number | null;
    type: ControlChartType;
    width: number;
    height: number;
    range: [number, number] | null;
    rules: number[];
    emptyText: string;
    limits: FixedLimits | null;
    selectable: boolean;
    autoResize: boolean;
    debounceDelay: number;
    valueField: string;
    labelField: string;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    customRenderers: {
        /** 自訂提示框內容（每行一個字串，數值與標籤之下、異常規則之上） */
        tooltip?: (point: ControlChartPoint) => string[];
    };
    specLimits: ControlChartSpec | null;
    showPoints: boolean | null;
    subgroupSize: number;
    subgroupField: string;
    defectsField: string;
    sizeField: string;
    secondaryLimits: FixedLimits | null;
    baselineCount: number | null;
    showZones: boolean;
    showSecondary: boolean;
    secondaryRatio: number;
    zoomable: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
