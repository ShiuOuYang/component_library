import { type CorrelationMethod, type CorrelationPair } from './utils/correlation';
/**
 * CorrelationMatrix —— 相關矩陣
 *
 * 用途：找出哪些參數彼此相關、哪些跟良率有關 —— 先看全貌，再點一格看兩個參數的散佈圖。
 *   - Pearson（線性）或 Spearman（等級，對離群值較穩）；成對完整（只用兩個值都有的資料）
 *   - 發散色階：負相關一色、正相關一色，越深越強；不顯著（p ≥ alpha）的格子淡化
 *   - 依相關性排序（聚類）：相關的參數排在一起，區塊一目了然
 *   - 點一格（或 Enter）在下方畫這兩個參數的散佈圖與迴歸線
 *   - 點參數名稱（或在對角線的格子按 Enter）聚焦一個參數：其他格子淡化，下方由強到弱列出與它相關的參數，
 *     直接回答「哪些參數跟良率有關」
 *   - 鍵盤：方向鍵在格子間移動、Home / End 到列頭尾、Esc 先關散佈圖再取消聚焦
 */
interface CorrelationField {
    key: string;
    label: string;
}
interface CorrelationMatrixProps {
    data: Record<string, any>[];
    fields: CorrelationField[];
    title?: string;
    /** v-model:method */
    method?: CorrelationMethod;
    /** v-model:clustered：依相關性排序 */
    clustered?: boolean;
    /** 只畫下三角（不重複） */
    triangle?: 'full' | 'lower';
    /** 顯著水準；p ≥ alpha 的格子淡化（0 為不淡化） */
    alpha?: number;
    showValues?: boolean;
    showControls?: boolean;
    /** 點一格時在下方畫散佈圖 */
    showScatter?: boolean;
    scatterHeight?: number;
    /** v-model:focus-field：聚焦的參數（key） */
    focusField?: string | null;
    /** 沒有聚焦時也列出相關性最強的配對 */
    showRanking?: boolean;
    /** 排行最多列幾對 */
    rankingCount?: number;
    /** 負 / 正相關的顏色（任何 CSS 顏色） */
    colors?: {
        negative?: string;
        positive?: string;
    };
    /** 格子的最大 / 最小邊長（px） */
    maxCell?: number;
    minCell?: number;
    emptyText?: string;
}
declare function setFocusField(key: string | null): void;
declare const __VLS_export: import("vue").DefineComponent<CorrelationMatrixProps, {
    /** 相關矩陣（依 fields 原本的順序）：[i][j] = { r, n, p } */
    matrix: import("vue").ComputedRef<import("./index.js").CorrelationCell[][]>;
    /** 聚焦一個參數（key；null 取消） */
    setFocusField: typeof setFocusField;
    /** 目前排行列出的配對 */
    ranking: () => CorrelationPair[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "cell-click": (payload: {
        x: string;
        y: string;
        r: number | null;
        n: number;
        p: number | null;
    }) => any;
    "update:method": (value: CorrelationMethod) => any;
    "update:clustered": (value: boolean) => any;
    "update:focusField": (key: string | null) => any;
}, string, import("vue").PublicProps, Readonly<CorrelationMatrixProps> & Readonly<{
    "onCell-click"?: ((payload: {
        x: string;
        y: string;
        r: number | null;
        n: number;
        p: number | null;
    }) => any) | undefined;
    "onUpdate:method"?: ((value: CorrelationMethod) => any) | undefined;
    "onUpdate:clustered"?: ((value: boolean) => any) | undefined;
    "onUpdate:focusField"?: ((key: string | null) => any) | undefined;
}>, {
    title: string;
    triangle: "full" | "lower";
    emptyText: string;
    method: CorrelationMethod;
    showControls: boolean;
    alpha: number;
    colors: {
        negative?: string;
        positive?: string;
    };
    clustered: boolean;
    showValues: boolean;
    showScatter: boolean;
    scatterHeight: number;
    focusField: string | null;
    showRanking: boolean;
    rankingCount: number;
    maxCell: number;
    minCell: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
