import { type AbcXyzItem, type AbcXyzRow, type AbcXyzThresholds } from './utils/abcXyz';
/**
 * AbcXyzChart —— ABC / XYZ 庫存分析
 *
 * 左邊 3 × 3 矩陣：列是 ABC（金額累計占比），欄是 XYZ（需求變異係數），每格顯示料號數與金額占比；點一格列出該格料號與建議策略。
 * 右邊柏拉圖：料號依金額排序的長條（依 ABC 上色）與累計占比曲線，虛線是 A / B 門檻。門檻可以直接調整（v-model:thresholds）。
 * 搜尋料號（v-model:highlight）會列出它在哪一格、在柏拉圖上標出位置；明細可依欄位排序，點料號在柏拉圖上標出它。
 */
export interface AbcXyzChartProps {
    items: AbcXyzItem[];
    /** 門檻（v-model:thresholds） */
    thresholds?: Partial<AbcXyzThresholds>;
    /** 選取的格子，例如 'AX'（v-model:selected） */
    selected?: string | null;
    /** 金額格式（預設千分位） */
    valueFormat?: (v: number) => string;
    /** 顯示搜尋框 */
    searchable?: boolean;
    /** 搜尋的文字（v-model:highlight） */
    highlight?: string;
    /** 選取格子後明細最多列幾項 */
    listLimit?: number;
    /** 不顯示門檻輸入 */
    readonly?: boolean;
    width?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    emptyText?: string;
}
declare const __VLS_export: import("vue").DefineComponent<AbcXyzChartProps, {
    /** 分類結果 */
    result: () => import(".").AbcXyzResult;
    /** 目前的門檻 */
    thresholds: () => {
        abc: [number, number];
        xyz: [number, number];
    };
    /** 搜尋料號 */
    search: (q: string) => void;
    /** 清除搜尋 */
    clearSearch: () => void;
    /** 符合搜尋的料號 */
    matches: () => AbcXyzRow[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (cell: string | null) => any;
    "item-click": (row: AbcXyzRow) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "update:highlight": (query: string) => any;
    "update:thresholds": (thresholds: AbcXyzThresholds) => any;
}, string, import("vue").PublicProps, Readonly<AbcXyzChartProps> & Readonly<{
    "onUpdate:selected"?: ((cell: string | null) => any) | undefined;
    "onItem-click"?: ((row: AbcXyzRow) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onUpdate:highlight"?: ((query: string) => any) | undefined;
    "onUpdate:thresholds"?: ((thresholds: AbcXyzThresholds) => any) | undefined;
}>, {
    title: string;
    selected: string | null;
    width: number;
    readonly: boolean;
    highlight: string;
    emptyText: string;
    searchable: boolean;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: (v: number) => string;
    thresholds: Partial<AbcXyzThresholds>;
    listLimit: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
