import { type VariwideBar, type VariwideSort } from './utils/variwide';
/**
 * VariwideChart —— 寬度可變長條圖
 *
 * 高度是比率（不良率、單位成本、停機率），寬度是量（產量、工時、台數），面積就是實際影響（不良數、總成本）。
 * 一張圖同時看出「誰的比率高」與「誰的量大」：又高又寬的那條才是最該先處理的。
 *
 * - 可畫參考線（目標），高於目標的長條改用警示色，標題列顯示超標項目數與佔總量的比例
 * - 可畫加權平均線（整體比率）；可依比率、量或面積排序
 * - 滑過一欄：打底並顯示提示框（比率、量與佔比、面積與佔比、與目標的差距）
 * - 點一下選取（v-model:selected）；鍵盤：Tab 進入後 ← → 移動、Home / End、Enter 選取、Esc 關閉
 * - show-excess：列出超標項目降到目標可減少多少面積，點選項目試算改善後的加權平均（v-model:improved）
 * - sortable：標題列顯示排序切換（v-model:sort）
 * - 附隱藏的完整資料表給螢幕閱讀器
 */
export interface VariwideChartProps {
    /** 每筆一條，例如 { product: 'A', rate: 1.8, output: 12000 } */
    data: Record<string, any>[];
    categoryField?: string;
    /** 高度欄位（比率） */
    valueField?: string;
    /** 寬度欄位（量；必須是正數） */
    weightField?: string;
    /** 排序（可 v-model:sort） */
    sort?: VariwideSort;
    /** 顯示排序切換 */
    sortable?: boolean;
    /** 列出超標項目降到目標可減少多少，並可點選試算（需要 reference） */
    showExcess?: boolean;
    /** 試算降到目標的類別（可 v-model:improved） */
    improved?: string[];
    /** 參考線（目標）；高於目標的長條改用警示色 */
    reference?: number | null;
    referenceLabel?: string;
    /** 畫加權平均線 */
    showMean?: boolean;
    /** 在長條上方寫數值（放得下時） */
    showValues?: boolean;
    /** 長條顏色（未超標時） */
    color?: string;
    /** 長條間隔（px） */
    gap?: number;
    /** 選取的類別（可 v-model:selected） */
    selected?: string | null;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    categoryLabel?: string;
    /** 高度的名稱（例如「不良率」） */
    valueLabel?: string;
    /** 寬度的名稱（例如「產量」） */
    weightLabel?: string;
    /** 面積的名稱（例如「不良數」） */
    areaLabel?: string;
    unit?: string;
    weightUnit?: string;
    valueFormat?: ((value: number) => string) | null;
    weightFormat?: ((value: number) => string) | null;
    /** 面積的格式；不給時用千分位整數 */
    areaFormat?: ((value: number) => string) | null;
    categoryFormat?: ((category: string) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function setImproved(keys: string[]): void;
declare var __VLS_1: {
    tooltipData: VariwideBar | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<VariwideChartProps, {
    /** 版面（含寬度起訖、面積與佔比） */
    bars: () => VariwideBar[];
    /** 加權平均 */
    weightedMean: () => number | null;
    /** 超標項目降到目標可減少的面積（showExcess 時才有） */
    excess: () => import("./index.js").VariwideExcess[];
    /** 目前試算的結果；沒有勾選時為 null */
    improvement: () => import("./index.js").VariwideImprovement | null;
    /** 指定試算降到目標的類別 */
    setImproved: typeof setImproved;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (category: string | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "bar-click": (bar: VariwideBar) => any;
    "bar-hover": (bar: VariwideBar | null) => any;
    "update:sort": (sort: VariwideSort) => any;
    "update:improved": (categories: string[]) => any;
}, string, import("vue").PublicProps, Readonly<VariwideChartProps> & Readonly<{
    "onUpdate:selected"?: ((category: string | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onBar-click"?: ((bar: VariwideBar) => any) | undefined;
    "onBar-hover"?: ((bar: VariwideBar | null) => any) | undefined;
    "onUpdate:sort"?: ((sort: VariwideSort) => any) | undefined;
    "onUpdate:improved"?: ((categories: string[]) => any) | undefined;
}>, {
    title: string;
    unit: string;
    sort: VariwideSort;
    selected: string | null;
    improved: string[];
    reference: number | null;
    sortable: boolean;
    color: string;
    width: number;
    height: number;
    gap: number;
    emptyText: string;
    valueLabel: string;
    categoryLabel: string;
    autoResize: boolean;
    debounceDelay: number;
    valueField: string;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    categoryField: string;
    showValues: boolean;
    referenceLabel: string;
    showMean: boolean;
    categoryFormat: ((category: string) => string) | null;
    weightField: string;
    showExcess: boolean;
    weightLabel: string;
    areaLabel: string;
    weightUnit: string;
    weightFormat: ((value: number) => string) | null;
    areaFormat: ((value: number) => string) | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
