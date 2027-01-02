import { type DivergingBarDatum, type DivergingMode, type DivergingNeutral, type DivergingRow, type DivergingSort } from './utils/divergingBar';
/**
 * DivergingBarChart —— 發散長條圖（李克特量表）
 *
 * 每一列是一題（或一個部門），負面的級往左、正面的往右，中線就是好壞的分界：
 * 哪題正面多、哪題負面多、哪題意見分歧，一眼看出來。比 100% 堆疊長條好比較，因為每一列都從同一條中線出發。
 *
 * - 級數是奇數時中間那級是中立：neutral="split" 跨在中線兩側（預設）、"side" 另外畫在右側一欄
 * - 圖例是按鈕：滑過只亮那一級；點擊依那一級的比例由高到低排序（再點一次還原），列會平移到新位置
 * - 滑過色段顯示 tooltip（該級人數、比例與該列的負面 / 中立 / 正面合計）
 * - 鍵盤 Tab 進圖後：上下鍵換列、左右鍵換級，Enter 發 segment-click
 */
export interface DivergingSegmentEvent {
    label: string;
    /** 列的原始順序 */
    index: number;
    level: number;
    levelLabel: string;
    count: number;
    share: number;
    total: number;
    negative: number;
    neutral: number;
    positive: number;
}
export interface DivergingBarChartProps {
    data: DivergingBarDatum[];
    /** 各級名稱，最負面 → 最正面（例如 非常不同意 … 非常同意） */
    levels: string[];
    /** 中立的畫法（級數是奇數時才有中立） */
    neutral?: DivergingNeutral;
    /** percent 比例（每列等長，適合比較）、count 數量（看出各列人數差異） */
    mode?: DivergingMode;
    /** 列的排序 */
    sort?: DivergingSort;
    /** 各級顏色（與 levels 同長）；沒給時負面用紅、正面用藍、中立用灰，越極端越深 */
    colors?: string[];
    /** 每列的高度（px） */
    rowHeight?: number;
    /** 列左右兩端顯示負面、正面合計 */
    showSideTotals?: boolean;
    width?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
    /** 已選的列（label；v-model:selected，最多兩列，選兩列時列出差異） */
    selected?: string[];
    /** 點列名或色段（或 Enter）時切換選取 */
    selectable?: boolean;
}
declare var __VLS_1: {
    tooltipData: DivergingSegmentEvent | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<DivergingBarChartProps, {
    /** 目前顯示順序的各列（含各段位置與比例） */
    rows: () => DivergingRow[];
    /** 依哪一級排序（null = 沒有） */
    sortLevel: () => number | null;
    /** 用程式設定選取（最多兩列，略過不存在的列） */
    select: (labels: string[]) => void;
    /** 目前選取的列（依選取順序） */
    selection: () => DivergingRow[];
    /** 選兩列時的差異（b 為後選） */
    comparison: () => import("./index.js").DivergingComparison | null;
    /** 取消圖例排序 */
    resetSort: () => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (labels: string[]) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "segment-hover": (segment: DivergingSegmentEvent | null) => any;
    "segment-click": (segment: DivergingSegmentEvent) => any;
    "sort-change": (level: number | null) => any;
}, string, import("vue").PublicProps, Readonly<DivergingBarChartProps> & Readonly<{
    "onUpdate:selected"?: ((labels: string[]) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onSegment-hover"?: ((segment: DivergingSegmentEvent | null) => any) | undefined;
    "onSegment-click"?: ((segment: DivergingSegmentEvent) => any) | undefined;
    "onSort-change"?: ((level: number | null) => any) | undefined;
}>, {
    title: string;
    unit: string;
    sort: DivergingSort;
    selected: string[];
    neutral: DivergingNeutral;
    width: number;
    mode: DivergingMode;
    emptyText: string;
    rowHeight: number;
    selectable: boolean;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    colors: string[];
    showSideTotals: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
