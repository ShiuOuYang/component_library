import { type PunchBlockSummary, type PunchCardDatum, type PunchSizeBy } from './utils/punchCard';
/**
 * PunchCardChart —— 打卡圖（類別 × 類別的氣泡矩陣）
 *
 * 兩個類別軸交叉成格子，每格一個圓、面積和數值成正比：星期 × 小時的停機次數、產線 × 班別的不良數、
 * 機台 × 不良類別的件數。大小比熱力圖的顏色深淺好比較；右側與下方附每列、每欄的合計長條。
 *
 * - 欄是數字時自動由小到大排（0～23 時）；欄名太密時隔幾個寫一個，滑到的那一欄一定寫出來
 * - 滑過格子時整列、整欄打底，合計長條也跟著強調；tooltip 顯示數值、佔該列與佔全部的比例
 * - 點格子選取（v-model:selected）；鍵盤：Tab 進入後方向鍵移動、Home / End 到列首列尾、Enter 選取、Esc 關閉
 * - 圓點大小可改以該列或該欄的最大值為準（v-model:size-by、show-size-by），量小的列也看得出自己集中在哪
 * - range-selectable：拖曳（或 Shift + 方向鍵）圈選一塊格子，顯示合計、佔比與集中倍數（v-model:range）
 * - 附隱藏的完整資料表給螢幕閱讀器
 */
/** 圈選的一塊：頭尾的列名與欄名（含） */
export interface PunchCardRange {
    rows: [string, string];
    cols: [string, string];
}
export interface PunchCardSelection {
    row: string;
    col: string;
}
export interface PunchCardCellEvent extends PunchCardSelection {
    value: number;
    rowTotal: number;
    colTotal: number;
    /** 佔該列合計的比例 */
    rowShare: number;
    /** 佔全部的比例 */
    share: number;
}
export interface PunchCardChartProps {
    data: PunchCardDatum[];
    /** 列的順序（例如 ['一', '二', …]）；不給時依資料第一次出現 */
    rows?: string[];
    /** 欄的順序；不給時依資料第一次出現（全是數字時由小到大） */
    cols?: (string | number)[];
    /** 欄名的顯示格式（例如小時 → '14 時'） */
    colFormat?: ((col: string) => string) | null;
    /** 每列高度（px） */
    rowHeight?: number;
    /** 顯示每列、每欄的合計長條 */
    showTotals?: boolean;
    /** 圓的顏色；不給時用圖表主色 */
    color?: string | null;
    /** 選取的格子（可 v-model:selected） */
    selected?: PunchCardSelection | null;
    /** 圓點大小以誰的最大值為準（可 v-model:size-by） */
    sizeBy?: PunchSizeBy;
    /** 顯示「全部 / 各列 / 各欄」切換 */
    showSizeBy?: boolean;
    /** 可拖曳圈選一塊格子 */
    rangeSelectable?: boolean;
    /** 圈選的一塊（可 v-model:range） */
    range?: PunchCardRange | null;
    width?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    /** 列的名稱（資料表表頭用） */
    rowLabel?: string;
    /** 欄的名稱（畫在左上角） */
    colLabel?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function setRange(v: PunchCardRange | null): void;
declare var __VLS_1: {
    tooltipData: PunchCardCellEvent | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<PunchCardChartProps, {
    /** 格子、每列 / 每欄合計 */
    grid: () => import("./index.js").PunchCardGrid;
    /** 最大的一格 */
    peak: () => import("./index.js").PunchCardCell | null;
    /** 圈選一塊格子；null 清除 */
    setRange: typeof setRange;
    /** 圈選範圍的合計、佔比與集中倍數；沒有圈選時為 null */
    rangeSummary: () => PunchBlockSummary | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (cell: PunchCardSelection | null) => any;
    "cell-click": (cell: PunchCardCellEvent) => any;
    "update:range": (range: PunchCardRange | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "cell-hover": (cell: PunchCardCellEvent | null) => any;
    "update:sizeBy": (sizeBy: PunchSizeBy) => any;
}, string, import("vue").PublicProps, Readonly<PunchCardChartProps> & Readonly<{
    "onUpdate:selected"?: ((cell: PunchCardSelection | null) => any) | undefined;
    "onCell-click"?: ((cell: PunchCardCellEvent) => any) | undefined;
    "onUpdate:range"?: ((range: PunchCardRange | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onCell-hover"?: ((cell: PunchCardCellEvent | null) => any) | undefined;
    "onUpdate:sizeBy"?: ((sizeBy: PunchSizeBy) => any) | undefined;
}>, {
    title: string;
    rows: string[];
    cols: (string | number)[];
    unit: string;
    selected: PunchCardSelection | null;
    color: string | null;
    width: number;
    range: PunchCardRange | null;
    emptyText: string;
    rowHeight: number;
    showTotals: boolean;
    rangeSelectable: boolean;
    rowLabel: string;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    sizeBy: PunchSizeBy;
    colFormat: ((col: string) => string) | null;
    showSizeBy: boolean;
    colLabel: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
