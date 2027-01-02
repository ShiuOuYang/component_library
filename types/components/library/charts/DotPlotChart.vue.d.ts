import { type DotLimitSide, type DotPlotCompare, type DotPlotRow, type DotPlotSort, type DotSeries } from './utils/dotPlot';
/**
 * DotPlotChart —— 點圖（Cleveland dot plot）
 *
 * 一列一個類別，每個系列一個點畫在同一條數值軸上，點之間連線表示差距：各線三班的不良率、
 * 各機台早中晚的 Cycle Time、各廠今年與去年的能耗。比並排長條省空間，系列多也不擠，差距一眼看得出來。
 *
 * - 可依差距、最大值、最小值或某個系列排序；可畫參考線（目標、規格上限）
 * - 圖例點擊隱藏 / 顯示系列（v-model:hidden-series），滑過圖例強調該系列
 * - 滑過一列：整列打底，tooltip 列出所有系列（由大到小）與差距；點一列選取（v-model:selected）
 * - 鍵盤：Tab 進入後 ↑ ↓ 換列、← → 在點之間移動、Home / End、Enter 選取、Esc 關閉
 * - 比較兩個系列（v-model:compare、comparable）：每列畫箭頭並寫出差值，可用 diff-desc / diff-asc 排序
 * - limit-side：把超過（或低於）參考線的點加紅框，並統計各系列有幾點
 * - 附隱藏的完整資料表給螢幕閱讀器
 */
export interface DotPlotDotEvent {
    category: string;
    series: string;
    label: string;
    value: number;
    /** 該列的差距（max − min） */
    range: number;
    datum: Record<string, any>;
}
export interface DotPlotChartProps {
    /** 一列一個類別，例如 { line: 'SMT-1', 早班: 1.2, 中班: 1.5, 晚班: 2.1 } */
    data: Record<string, any>[];
    categoryField?: string;
    /** 系列（欄位、名稱、顏色）；不給時取類別欄位以外的數值欄位 */
    series?: DotSeries[];
    /** 隱藏的系列（可 v-model:hidden-series） */
    hiddenSeries?: string[];
    sort?: DotPlotSort;
    /** 參考線（目標、規格） */
    reference?: number | null;
    referenceLabel?: string;
    /** 參考線是上限或下限；設定後超出的點加紅框並統計 */
    limitSide?: DotLimitSide | null;
    /** 比較的兩個系列 [起點, 終點]（可 v-model:compare） */
    compare?: DotPlotCompare | null;
    /** 顯示選擇比較系列的選單 */
    comparable?: boolean;
    /** 數值越高越好；決定差值的顏色，null 表示不分好壞 */
    higherIsBetter?: boolean | null;
    /** 數值軸範圍；不給時依資料 */
    domain?: [number, number] | null;
    /** 點之間畫線表示差距 */
    showRange?: boolean;
    /** 每列高度（px） */
    rowHeight?: number;
    /** 選取的類別（可 v-model:selected） */
    selected?: string | null;
    width?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    categoryLabel?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    categoryFormat?: ((category: string) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function setCompare(v: DotPlotCompare | null): void;
declare var __VLS_1: {
    tooltipData: DotPlotDotEvent | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<DotPlotChartProps, {
    /** 整理後的列（含最小、最大、差距） */
    rows: () => DotPlotRow[];
    /** 數值軸範圍 */
    domain: () => [number, number];
    /** 比較兩個系列 [起點, 終點]；null 取消 */
    setCompare: typeof setCompare;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (category: string | null) => any;
    "row-click": (row: DotPlotRow) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "update:hiddenSeries": (keys: string[]) => any;
    "update:compare": (compare: DotPlotCompare | null) => any;
    "dot-hover": (dot: DotPlotDotEvent | null) => any;
}, string, import("vue").PublicProps, Readonly<DotPlotChartProps> & Readonly<{
    "onUpdate:selected"?: ((category: string | null) => any) | undefined;
    "onRow-click"?: ((row: DotPlotRow) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onUpdate:hiddenSeries"?: ((keys: string[]) => any) | undefined;
    "onUpdate:compare"?: ((compare: DotPlotCompare | null) => any) | undefined;
    "onDot-hover"?: ((dot: DotPlotDotEvent | null) => any) | undefined;
}>, {
    title: string;
    unit: string;
    sort: DotPlotSort;
    selected: string | null;
    reference: number | null;
    width: number;
    emptyText: string;
    rowHeight: number;
    compare: DotPlotCompare | null;
    categoryLabel: string;
    higherIsBetter: boolean | null;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    domain: [number, number] | null;
    series: DotSeries[];
    categoryField: string;
    hiddenSeries: string[];
    comparable: boolean;
    referenceLabel: string;
    categoryFormat: ((category: string) => string) | null;
    limitSide: DotLimitSide | null;
    showRange: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
