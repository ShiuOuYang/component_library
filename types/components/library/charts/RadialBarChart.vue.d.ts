import { type RadialBarDatum, type RadialBarItem, type RadialBarStatus } from './utils/radialBar';
/**
 * RadialBarChart —— 環形長條圖（達成率圈）
 *
 * 每個項目一圈，沿圓周畫到「數值 / 最大值」的位置，目標畫成刻度。
 * 看板上「各線今日產量達成」「各課本月訓練完成率」這種 3～8 項、要一眼看出誰達標的情境。
 * 項目多或要精確比較時請改用水平長條圖或子彈圖。
 *
 * - 有目標時依達成率上色：達標（綠）、接近（≥ warnRatio，黃）、未達（紅），並附符號與文字，不只靠顏色
 * - 預設畫 270°，名稱與數值放在左上的缺口裡；中央顯示達標項目數，滑過時換成那一圈
 * - 滑過看 tooltip（數值 / 目標、達成率），點擊選取（v-model:selected）；detail 在圖下方列出與目標的差距
 * - pace（時間進度 0～1）：班中看板用。畫出「此刻應有」的虛線刻度，狀態改成有沒有跟上進度，並估算結束時的數值
 * - filterable：依狀態篩選（v-model:status-filter），只突顯落後的圈
 * - 鍵盤：Tab 進入後 ↑ ↓ 由外而內逐圈（有篩選時只走符合的）、Home / End、Enter 選取、
 *   Esc 依序關閉提示、取消篩選、清除選取；附隱藏的資料表給螢幕閱讀器
 * - 掛載時每圈從 0 長出來（使用者設定減少動態時不播放）
 */
export type RadialBarFilterStatus = Exclude<RadialBarStatus, 'none'>;
export interface RadialBarChartProps {
    data: RadialBarDatum[];
    /** 一整圈代表的數值；不給時取數值與目標的最大值（百分比請給 100） */
    max?: number | null;
    /** 起始角度（度，0 = 12 點鐘、順時針） */
    startAngle?: number;
    /** 一整圈畫幾度；起點在 12 點鐘且小於等於 300 時，名稱放在左上的缺口裡 */
    sweep?: number;
    /** 最內圈的內半徑佔外半徑的比例（中央留給總結文字） */
    innerRatio?: number;
    /** 圈與圈之間的間隔（px） */
    ringGap?: number;
    /** desc：最大的在最外圈；none：照資料順序 */
    sort?: 'desc' | 'none';
    /** 達成率低於這個值算未達、介於這個值與 1 之間算接近 */
    warnRatio?: number;
    /** status：依達成狀態上色（有目標時）；category：每圈一個類別色 */
    colorMode?: 'status' | 'category';
    /** 選取的項目名稱（可 v-model:selected） */
    selected?: string | null;
    /** 在圖下方列出選取項目與目標的差距 */
    detail?: boolean;
    /** 時間進度（0～1，例如班次過了 60% 給 0.6）；給了就用「此刻應有的數值」判定狀態 */
    pace?: number | null;
    /** 顯示狀態篩選按鈕 */
    filterable?: boolean;
    /** 篩選的狀態（可 v-model:status-filter） */
    statusFilter?: RadialBarFilterStatus | null;
    /** 直徑上限（px） */
    size?: number;
    width?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    /** 長出來的動畫（毫秒） */
    duration?: number;
    title?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function playGrow(): void;
declare function setSelected(name: string | null): void;
declare function setStatusFilter(status: RadialBarFilterStatus | null): void;
declare var __VLS_1: {
    tooltipData: RadialBarItem | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<RadialBarChartProps, {
    /** 整理後的項目（含達成率與狀態） */
    items: () => RadialBarItem[];
    /** 重新播放長出來的動畫 */
    replay: typeof playGrow;
    /** 選取某一項（null 清除） */
    setSelected: typeof setSelected;
    /** 依狀態篩選（null 取消） */
    setStatusFilter: typeof setStatusFilter;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (name: string | null) => any;
    "item-click": (item: RadialBarItem) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "item-hover": (item: RadialBarItem | null) => any;
    "update:statusFilter": (status: RadialBarFilterStatus | null) => any;
}, string, import("vue").PublicProps, Readonly<RadialBarChartProps> & Readonly<{
    "onUpdate:selected"?: ((name: string | null) => any) | undefined;
    "onItem-click"?: ((item: RadialBarItem) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onItem-hover"?: ((item: RadialBarItem | null) => any) | undefined;
    "onUpdate:statusFilter"?: ((status: RadialBarFilterStatus | null) => any) | undefined;
}>, {
    title: string;
    max: number | null;
    unit: string;
    sort: "desc" | "none";
    selected: string | null;
    size: number;
    width: number;
    detail: boolean;
    filterable: boolean;
    emptyText: string;
    duration: number;
    statusFilter: RadialBarFilterStatus | null;
    warnRatio: number;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    pace: number | null;
    sweep: number;
    colorMode: "status" | "category";
    startAngle: number;
    innerRatio: number;
    ringGap: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
