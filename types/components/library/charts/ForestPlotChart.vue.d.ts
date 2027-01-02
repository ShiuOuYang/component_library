import { type ForestRow, type ForestSort, type ForestStatus } from './utils/forestPlot';
/**
 * ForestPlotChart —— 信賴區間圖
 *
 * 每組一列：平均值（方塊）與信賴區間（橫線），跟目標比較：各機台的平均尺寸、各班的平均 Cycle Time、各供應商的平均強度。
 * 區間整段在目標之上或之下才算「顯著」不同，跨過目標表示樣本還看不出差異 —— 比只看平均值更不容易誤判。
 *
 * - 可直接給平均與上下限，或給每組原始樣本（samplesField）由元件用 t 分配算信賴區間
 * - 方塊大小依樣本數；依「越高越好 / 越低越好」把顯著的組上色；可畫可接受範圍
 * - 標題列寫出顯著高於、低於目標的組數；滑過一列看平均、區間、半寬、樣本數與跟目標的差
 * - 點一列選取（v-model:selected）；鍵盤：Tab 進入後 ↑ ↓ 換列、Home / End、Enter 選取、Esc 關閉
 * - show-comparison：選取一組後列出它與其他各組平均差的信賴區間（兩個區間重疊不代表沒有差異，要看平均差的區間）
 * - filterable：標題列的組數改成按鈕，依與目標的比較篩選（v-model:status-filter）
 * - 看不出差異的組，提示框估計約需多少樣本才看得出來
 * - 附隱藏的完整資料表給螢幕閱讀器
 */
export interface ForestPlotChartProps {
    /** 每組一列，例如 { machine: 'M-01', mean: 10.02, lower: 9.98, upper: 10.06, n: 30 } */
    data: Record<string, any>[];
    labelField?: string;
    valueField?: string;
    lowerField?: string;
    upperField?: string;
    /** 每組原始樣本的欄位（數字陣列）；有給時平均與上下限由樣本算 */
    samplesField?: string;
    nField?: string;
    /** 信賴水準（samplesField 時用來算區間，也顯示在標題列） */
    confidence?: number;
    /** 目標值 */
    reference?: number | null;
    referenceLabel?: string;
    /** 可接受範圍（打底） */
    band?: [number, number] | null;
    /** true：越高越好；false：越低越好；null：只標出顯著與否 */
    higherIsBetter?: boolean | null;
    sort?: ForestSort;
    /** 數值軸範圍；不給時依資料 */
    domain?: [number, number] | null;
    /** 右側顯示「平均 [下限, 上限]」 */
    showValues?: boolean;
    rowHeight?: number;
    /** 選取的組（v-model:selected） */
    selected?: string | null;
    /** 選取一組後，列出與其他各組平均差的信賴區間（要綁定 v-model:selected） */
    showComparison?: boolean;
    /** 可依與目標的比較篩選（需要 reference） */
    filterable?: boolean;
    /** 只顯示這些狀態的組（v-model:status-filter）；空陣列為全部 */
    statusFilter?: ForestStatus[];
    width?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    labelFormat?: ((label: string) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function setStatusFilter(v: ForestStatus[]): void;
declare var __VLS_1: {
    tooltipData: ForestRow | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ForestPlotChartProps, {
    /** 整理後的列（含平均、上下限、樣本數、跟目標的比較） */
    rows: () => ForestRow[];
    /** 數值軸範圍 */
    domain: () => [number, number];
    /** 與選取的組比較的結果（showComparison 且有選取時才有） */
    comparison: () => import("./index.js").ForestDiff[];
    /** 指定狀態篩選；空陣列清除 */
    setStatusFilter: typeof setStatusFilter;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (label: string | null) => any;
    "row-click": (row: ForestRow) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "update:statusFilter": (status: ForestStatus[]) => any;
    "row-hover": (row: ForestRow | null) => any;
}, string, import("vue").PublicProps, Readonly<ForestPlotChartProps> & Readonly<{
    "onUpdate:selected"?: ((label: string | null) => any) | undefined;
    "onRow-click"?: ((row: ForestRow) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onUpdate:statusFilter"?: ((status: ForestStatus[]) => any) | undefined;
    "onRow-hover"?: ((row: ForestRow | null) => any) | undefined;
}>, {
    title: string;
    unit: string;
    sort: ForestSort;
    selected: string | null;
    reference: number | null;
    width: number;
    filterable: boolean;
    emptyText: string;
    rowHeight: number;
    band: [number, number] | null;
    statusFilter: ForestStatus[];
    higherIsBetter: boolean | null;
    autoResize: boolean;
    debounceDelay: number;
    valueField: string;
    labelField: string;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    domain: [number, number] | null;
    showValues: boolean;
    confidence: number;
    referenceLabel: string;
    showComparison: boolean;
    lowerField: string;
    upperField: string;
    samplesField: string;
    nField: string;
    labelFormat: ((label: string) => string) | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
