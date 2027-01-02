import { type StackedBarMode, type StackedDiff, type StackedSeries } from './utils/stackedBar';
/**
 * StackedBarChart —— 堆疊長條圖（直立）
 *
 * 一個類別一根長條，系列往上疊：每天各不良類別的件數、各線各班的產量、各月各成本項目。
 * 同一份資料可切換三種模式：stacked（看合計與組成）、percent（看組成比例）、grouped（並排比較各系列）。
 *
 * - 圖例點擊隱藏 / 顯示系列（v-model:hidden-series），滑過圖例強調該系列
 * - 滑過任一段：整欄打底，tooltip 列出該類別所有系列（滑到的那段加粗）與合計
 * - 點一段選取（v-model:selected）；鍵盤：Tab 進入後 ← → 換類別、↑ ↓ 換系列、Home / End、Enter 選取、Esc 關閉
 * - 類別太多時 x 軸標籤隔幾個寫一個；合計標籤放得下才畫
 * - mode-switchable：標題列切換三種模式（v-model:mode）
 * - rebaseable：選取一段後可把那個系列移到最底層（v-model:base-series），各類別都從 0 開始才好比較
 * - 比較兩個類別（v-model:compare、comparable）：列出各系列增減多少，看合計的變化來自哪裡
 * - 附隱藏的完整資料表給螢幕閱讀器
 */
export interface StackedBarSelection {
    category: string;
    series: string;
}
export interface StackedBarSegmentEvent extends StackedBarSelection {
    label: string;
    value: number;
    /** 占該類別（可見系列）正值合計的比例 */
    share: number;
    total: number;
    datum: Record<string, any>;
}
export interface StackedBarChartProps {
    /** 一列一個類別，例如 { day: '12/1', 空焊: 12, 短路: 4 } */
    data: Record<string, any>[];
    /** 類別欄位 */
    categoryField?: string;
    /** 系列（欄位、名稱、顏色）；不給時取類別欄位以外的數值欄位 */
    series?: StackedSeries[];
    /** 顯示方式（v-model:mode） */
    mode?: StackedBarMode;
    /** 標題列顯示模式切換 */
    modeSwitchable?: boolean;
    /** 排在最底層的系列 key（v-model:base-series） */
    baseSeries?: string | null;
    /** 選取一段後，可把那個系列移到最底層 */
    rebaseable?: boolean;
    /** 比較的兩個類別 [起點, 終點]（v-model:compare） */
    compare?: [string, string] | null;
    /** 顯示選擇比較類別的選單 */
    comparable?: boolean;
    /** 隱藏的系列（可 v-model:hidden-series） */
    hiddenSeries?: string[];
    sort?: 'none' | 'total-desc';
    /** stacked 模式在長條上方標合計 */
    showTotals?: boolean;
    /** 選取的一段（可 v-model:selected） */
    selected?: StackedBarSelection | null;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    /** 類別的名稱（資料表表頭用） */
    categoryLabel?: string;
    /** 數值軸名稱（畫在左上角） */
    yLabel?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    categoryFormat?: ((category: string) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function setMode(m: StackedBarMode): void;
declare function setBase(key: string | null): void;
declare function setCompare(v: [string, string] | null): void;
declare var __VLS_1: {
    tooltipData: StackedBarSegmentEvent | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<StackedBarChartProps, {
    /** 整理後的類別與每一段的起訖 */
    layout: () => import("./index.js").StackedCategory[];
    /** 數值軸範圍 */
    domain: () => [number, number];
    /** 切換顯示方式 */
    setMode: typeof setMode;
    /** 指定最底層的系列；null 還原 */
    setBase: typeof setBase;
    /** 比較兩個類別 [起點, 終點]；null 取消 */
    setCompare: typeof setCompare;
    /** 比較的結果；沒有比較時為 null */
    comparison: () => {
        total: number;
        items: StackedDiff[];
    } | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (sel: StackedBarSelection | null) => any;
    "update:mode": (mode: StackedBarMode) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "update:hiddenSeries": (keys: string[]) => any;
    "update:compare": (compare: [string, string] | null) => any;
    "segment-hover": (seg: StackedBarSegmentEvent | null) => any;
    "segment-click": (seg: StackedBarSegmentEvent) => any;
    "update:baseSeries": (series: string | null) => any;
}, string, import("vue").PublicProps, Readonly<StackedBarChartProps> & Readonly<{
    "onUpdate:selected"?: ((sel: StackedBarSelection | null) => any) | undefined;
    "onUpdate:mode"?: ((mode: StackedBarMode) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onUpdate:hiddenSeries"?: ((keys: string[]) => any) | undefined;
    "onUpdate:compare"?: ((compare: [string, string] | null) => any) | undefined;
    "onSegment-hover"?: ((seg: StackedBarSegmentEvent | null) => any) | undefined;
    "onSegment-click"?: ((seg: StackedBarSegmentEvent) => any) | undefined;
    "onUpdate:baseSeries"?: ((series: string | null) => any) | undefined;
}>, {
    title: string;
    unit: string;
    sort: "none" | "total-desc";
    selected: StackedBarSelection | null;
    width: number;
    height: number;
    mode: StackedBarMode;
    emptyText: string;
    compare: [string, string] | null;
    showTotals: boolean;
    categoryLabel: string;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    series: StackedSeries[];
    categoryField: string;
    hiddenSeries: string[];
    yLabel: string;
    comparable: boolean;
    modeSwitchable: boolean;
    baseSeries: string | null;
    rebaseable: boolean;
    categoryFormat: ((category: string) => string) | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
