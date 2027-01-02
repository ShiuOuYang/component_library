import { type CyclePanel } from './utils/cyclePlot';
/**
 * CyclePlotChart —— 週期子序列圖
 *
 * 時間序列依「週期內的位置」分組：一月～十二月、週一～週日、0～23 時，每組一小段折線（跨年、跨週的變化）加一條平均線。
 * 同時看得出季節性（哪個月平均最高）與每個月自己的趨勢（三月逐年變差），比一條長長的折線好讀。
 *
 * - 標題列寫出平均最高與最低的組；最新一期（例如今年）的點實心強調
 * - 滑過一點：同一期在所有組的點一起放大，看出那一期的季節形狀；提示框列出數值、與該組平均的差、該組首尾變化
 * - 點一組選取（v-model:selected）；鍵盤：Tab 進入後 ← → 逐點、↑ ↓ 跳到相鄰組的同一期、Home / End、Enter 選取、Esc 關閉
 * - show-trend：每組一條趨勢線，標題列寫出上升、下降最多的組；show-index：組名下方寫季節指數
 * - 比較兩期（v-model:compare、comparable）：每組上方寫出變化，標題列寫出平均變化與變化最大的組
 * - 可畫參考線；附隱藏的完整資料表給螢幕閱讀器
 */
export interface CyclePointEvent {
    cycle: string;
    order: string;
    value: number;
    /** 該組平均 */
    mean: number | null;
    /** 該組首尾變化 */
    change: number | null;
    datum: Record<string, any>;
}
export interface CyclePlotChartProps {
    /** 每筆一個值，例如 { month: '1月', year: '2024', defects: 120 } */
    data: Record<string, any>[];
    /** 週期內位置欄位（月份、星期、時段） */
    cycleField?: string;
    /** 週期序欄位（年份、週次） */
    orderField?: string;
    valueField?: string;
    /** 週期內位置的順序；不給時依出現順序 */
    cycleOrder?: string[];
    /** 週期序的順序；不給時依出現順序 */
    orders?: string[];
    /** 畫每組的平均線 */
    showMean?: boolean;
    /** 強調最新一期的點 */
    highlightLatest?: boolean;
    reference?: number | null;
    /** 選取的組（可 v-model:selected） */
    selected?: string | null;
    /** 每組畫直線趨勢 */
    showTrend?: boolean;
    /** 組名下方寫季節指數（該組平均相對於全部組的平均，100 是一般水準） */
    showIndex?: boolean;
    /** 比較的兩期 [起點, 終點]（v-model:compare） */
    compare?: [string, string] | null;
    /** 顯示選擇比較期別的選單 */
    comparable?: boolean;
    /** 比較時增加是好（true）還是壞（false）；null 不分好壞 */
    higherIsBetter?: boolean | null;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    valueLabel?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    cycleFormat?: ((cycle: string) => string) | null;
    orderFormat?: ((order: string) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function setCompare(v: [string, string] | null): void;
declare var __VLS_1: {
    tooltipData: CyclePointEvent | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<CyclePlotChartProps, {
    /** 分組後的面板（含平均、最小、最大、首尾變化） */
    panels: () => CyclePanel[];
    /** 數值軸範圍 */
    domain: () => [number, number];
    /** 每組的直線趨勢（showTrend 時才有） */
    trends: () => import("./index.js").CycleTrend[];
    /** 比較兩期 [起點, 終點]；null 取消 */
    setCompare: typeof setCompare;
    /** 比較的結果；沒有比較時為 null */
    comparison: () => import("./index.js").CycleComparison | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (cycle: string | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "point-hover": (point: CyclePointEvent | null) => any;
    "update:compare": (compare: [string, string] | null) => any;
    "panel-click": (panel: CyclePanel) => any;
}, string, import("vue").PublicProps, Readonly<CyclePlotChartProps> & Readonly<{
    "onUpdate:selected"?: ((cycle: string | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onPoint-hover"?: ((point: CyclePointEvent | null) => any) | undefined;
    "onUpdate:compare"?: ((compare: [string, string] | null) => any) | undefined;
    "onPanel-click"?: ((panel: CyclePanel) => any) | undefined;
}>, {
    title: string;
    unit: string;
    selected: string | null;
    reference: number | null;
    width: number;
    height: number;
    emptyText: string;
    compare: [string, string] | null;
    valueLabel: string;
    showTrend: boolean;
    higherIsBetter: boolean | null;
    showIndex: boolean;
    autoResize: boolean;
    debounceDelay: number;
    valueField: string;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    comparable: boolean;
    showMean: boolean;
    cycleField: string;
    orderField: string;
    cycleOrder: string[];
    orders: string[];
    highlightLatest: boolean;
    cycleFormat: ((cycle: string) => string) | null;
    orderFormat: ((order: string) => string) | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
