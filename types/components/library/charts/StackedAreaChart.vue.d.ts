import { type StackMode } from './utils/stackedArea';
/**
 * StackedAreaChart —— 堆疊面積圖
 *
 * 每期一列、每個系列一欄（各不良類別的件數、各產品線的產量、各原因的停機時間），疊起來看總量與組成怎麼隨時間變化。
 *
 * - mode：absolute 直接疊加看總量、percent 換成佔比看組成、stream 以中線上下對稱（流線圖）看各系列起伏
 * - 點圖例顯示 / 隱藏系列（v-model:hidden），隱藏後其餘系列重新疊、佔比重新計算
 * - 點一塊面積強調該系列（v-model:selected），圖下方寫出它的平均佔比與佔比最高的期
 * - 滑過顯示十字線與該期各系列的數值、佔比與合計；鍵盤 ← → 換期、↑ ↓ 換系列、Enter 等同點這個系列、Esc 依序關閉
 * - mode-switchable：標題列切換三種模式（v-model:mode）；rebaseable：把選取的系列移到最底層（v-model:base-series）
 * - range-selectable：拖曳（或 Shift + ← →）選一段期間（v-model:range），比較段內與其他期各系列的每期平均
 * - 附隱藏的完整資料表給螢幕閱讀器
 */
/** 提示框的資料 */
export interface StackedAreaTooltip {
    index: number;
    x: string;
    total: number;
    rows: Array<{
        key: string;
        label: string;
        color: string;
        value: number;
        share: number;
    }>;
}
export interface StackedAreaChartProps {
    /** 每期一列，例如 { week: 'W01', scratch: 12, dent: 5, stain: 3 } */
    data: Record<string, any>[];
    xField?: string;
    /** 系列欄位（由下往上疊）；空陣列時用所有數值欄位 */
    series?: string[];
    /** 系列的顯示名稱 */
    seriesLabels?: Record<string, string>;
    /** 顯示方式（v-model:mode） */
    mode?: StackMode;
    /** 標題列顯示模式切換 */
    modeSwitchable?: boolean;
    /** 排在最底層的系列（v-model:base-series） */
    baseSeries?: string | null;
    /** 選取一個系列後，可把它移到最底層 */
    rebaseable?: boolean;
    /** 可拖曳選一段期間 */
    rangeSelectable?: boolean;
    /** 選取的一段 [起, 迄]（v-model:range），值是 xField 的內容 */
    range?: [string, string] | null;
    curve?: 'monotone' | 'linear' | 'step';
    /** 隱藏的系列（v-model:hidden） */
    hidden?: string[];
    /** 強調的系列（v-model:selected） */
    selected?: string | null;
    colors?: string[] | null;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    labelFormat?: ((label: string) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function setMode(m: StackMode): void;
declare function setBase(key: string | null): void;
declare function setRange(v: [string, string] | null): void;
declare var __VLS_1: {
    tooltipData: StackedAreaTooltip | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<StackedAreaChartProps, {
    /** 目前的堆疊結果（只含顯示中的系列） */
    stack: () => import("./index.js").AreaStackResult;
    /** 切換顯示方式 */
    setMode: typeof setMode;
    /** 指定最底層的系列；null 還原 */
    setBase: typeof setBase;
    /** 指定一段期間 [起, 迄]；null 取消 */
    setRange: typeof setRange;
    /** 選取的一段與其他期的比較；沒有選時為 null */
    rangeSummary: () => import("./index.js").StackSpanSummary | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (key: string | null) => any;
    "update:range": (range: [string, string] | null) => any;
    "update:mode": (mode: StackMode) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "series-click": (key: string) => any;
    "update:baseSeries": (key: string | null) => any;
    "period-hover": (payload: StackedAreaTooltip | null) => any;
    "update:hidden": (keys: string[]) => any;
}, string, import("vue").PublicProps, Readonly<StackedAreaChartProps> & Readonly<{
    "onUpdate:selected"?: ((key: string | null) => any) | undefined;
    "onUpdate:range"?: ((range: [string, string] | null) => any) | undefined;
    "onUpdate:mode"?: ((mode: StackMode) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onSeries-click"?: ((key: string) => any) | undefined;
    "onUpdate:baseSeries"?: ((key: string | null) => any) | undefined;
    "onPeriod-hover"?: ((payload: StackedAreaTooltip | null) => any) | undefined;
    "onUpdate:hidden"?: ((keys: string[]) => any) | undefined;
}>, {
    title: string;
    unit: string;
    selected: string | null;
    hidden: string[];
    width: number;
    height: number;
    mode: StackMode;
    range: [string, string] | null;
    emptyText: string;
    rangeSelectable: boolean;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    curve: "monotone" | "linear" | "step";
    series: string[];
    xField: string;
    colors: string[] | null;
    modeSwitchable: boolean;
    baseSeries: string | null;
    rebaseable: boolean;
    labelFormat: ((label: string) => string) | null;
    seriesLabels: Record<string, string>;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
