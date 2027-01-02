import { type BumpRow, type BumpSeriesInput } from './utils/bump';
/**
 * BumpChart —— 排名變化圖
 *
 * 用途：排名怎麼隨時間變 —— 各線每月良率排名、供應商評分排名、各站停機時間排名。
 * 每期依數值排名（order：越大越前或越小越前，同分同名次），名次 1 在最上面；每個點裡寫名次，右側標出首末期的名次變化（▲ 進步、▼ 退步）。
 *
 * - display：顯示名次（等距）或實際值（看差距多大）
 * - 點一條線高亮（v-model:selected），滑過也會高亮；缺期的地方斷開
 * - 鍵盤：Tab 進入後 ↑↓ 換序列、←→ 換期、Enter 高亮、Esc 取消；附隱藏的名次表
 */
interface BumpChartProps {
    series: BumpSeriesInput[];
    /** 期別（x 軸標籤），長度決定期數 */
    periods: string[];
    /** desc：數值大的排第 1；asc：數值小的排第 1 */
    order?: 'desc' | 'asc';
    /** values 是數值（自動排名）或已經是名次 */
    valueType?: 'value' | 'rank';
    /** y 軸：名次或實際值 */
    display?: 'rank' | 'value';
    /** 高亮的序列（v-model:selected） */
    selected?: string | null;
    curve?: 'bump' | 'linear';
    /** 顯示「比較兩期」的選單 */
    comparable?: boolean;
    /** 比較的兩期（期別索引，v-model:compare）；右側變化改成這兩期之間，下方列出進步、退步最多的 */
    compare?: [number, number] | null;
    width?: number;
    /** 高度；0 = 依名次數自動 */
    height?: number;
    /** 每個名次的間距（px） */
    rowGap?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    emptyText?: string;
}
declare function setCompare(c: [number, number] | null): void;
declare const __VLS_export: import("vue").DefineComponent<BumpChartProps, {
    /** 各序列的名次與變化 */
    rows: () => BumpRow[];
    /** 比較兩期（同 v-model:compare；null 清除） */
    setCompare: typeof setCompare;
    /** 目前比較期間的名次變化（進步多到退步多） */
    movers: () => import("./index.js").BumpMover[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (name: string | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "series-click": (row: BumpRow) => any;
    "update:compare": (range: [number, number] | null) => any;
}, string, import("vue").PublicProps, Readonly<BumpChartProps> & Readonly<{
    "onUpdate:selected"?: ((name: string | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onSeries-click"?: ((row: BumpRow) => any) | undefined;
    "onUpdate:compare"?: ((range: [number, number] | null) => any) | undefined;
}>, {
    title: string;
    unit: string;
    selected: string | null;
    width: number;
    height: number;
    order: "desc" | "asc";
    display: "rank" | "value";
    emptyText: string;
    compare: [number, number] | null;
    valueType: "value" | "rank";
    rowGap: number;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
    curve: "bump" | "linear";
    comparable: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
