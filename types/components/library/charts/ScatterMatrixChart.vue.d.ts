import { type MatrixBrush, type MatrixColumn, type MatrixField } from './utils/scatterMatrix';
import type { CorrelationMethod } from './utils/correlation';
/**
 * ScatterMatrixChart —— 散佈圖矩陣
 *
 * 多個製程參數（溫度、壓力、轉速、厚度…）兩兩畫散佈圖：下三角是散佈圖、上三角是相關係數（越深越相關，藍正紅負）、
 * 對角線是各參數的分布。一次看出哪些參數彼此相關、哪幾筆在每一張圖都偏離。
 *
 * - 標題列寫出相關最強的一對
 * - 在任一張散佈圖上拖曳框選（v-model:brush）：選到的列在所有格子、對角線分布同時強調，其他變灰（連動篩選）
 * - 滑過一點：同一列在所有格子一起放大，提示框列出該列所有參數；滑過上三角看 r、n 與強弱
 * - 點上三角的格子或鍵盤 Enter 送出 pair-click（例如帶到 ScatterChart 細看）
 * - method-switchable：線性（Pearson）或等級（Spearman）相關；show-regression 在每張散佈圖畫趨勢線（框選時只用選到的點）
 * - show-comparison：框選後列出選到的與其他的在每個參數差幾個標準差，上三角另寫框選範圍內的相關係數
 * - top-pairs：列出最相關的幾對，點一下標出那兩格
 * - 鍵盤：Tab 進入後方向鍵在格子之間移動、Home / End、Enter 選這一對、Esc 清除框選；
 *   在下三角的格子按 Shift + 方向鍵框選：按哪邊就只留那一側的點，馬上往回按就放寬
 */
export interface ScatterMatrixPair {
    x: string;
    y: string;
    r: number | null;
    n: number;
}
export interface ScatterMatrixRowEvent {
    index: number;
    label: string;
    datum: Record<string, any>;
}
export interface ScatterMatrixChartProps {
    /** 每列一筆，例如 { lot: 'L01', temp: 182, pressure: 6.1, speed: 1200, thickness: 0.52 } */
    data: Record<string, any>[];
    /** 要比較的欄位（2–6 個最好讀）；不給時取數值欄位 */
    fields?: MatrixField[];
    /** 每列的名稱欄位（提示框） */
    labelField?: string;
    /** 群組欄位（依群組上色） */
    groupField?: string;
    groupColors?: Record<string, string>;
    /** 相關係數的算法（v-model:method） */
    method?: CorrelationMethod;
    /** 顯示算法的切換 */
    methodSwitchable?: boolean;
    /** 每張散佈圖畫趨勢線 */
    showRegression?: boolean;
    /** 框選後比較選到的與其他的 */
    showComparison?: boolean;
    /** 列出最相關的幾對（0 不列） */
    topPairs?: number;
    /** 對角線分布的分箱數 */
    bins?: number;
    /** 框選範圍（可 v-model:brush） */
    brush?: MatrixBrush | null;
    pointRadius?: number;
    width?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    valueFormat?: ((value: number) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function setMethod(v: CorrelationMethod): void;
type Tip = {
    type: 'point';
    index: number;
    label: string;
    x: string;
    y: string;
} | {
    type: 'pair';
    x: string;
    y: string;
    r: number | null;
    n: number;
} | {
    type: 'field';
    x: string;
    text: string;
};
declare var __VLS_1: {
    tooltipData: Tip | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ScatterMatrixChartProps, {
    /** 各欄位的值與範圍 */
    columns: () => MatrixColumn[];
    /** 目前框選到的列位置 */
    selectedIndices: () => number[];
    /** 切換相關係數的算法 */
    setMethod: typeof setMethod;
    /** 參數組合依 |r| 由大到小 */
    pairs: () => ({
        a: string;
        b: string;
        r: number | null;
        n: number;
    } & {
        r: number;
    })[];
    /** 框選到的與其他的比較（需要 showComparison） */
    comparison: () => import("./index.js").MatrixComparison[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "selection-change": (indices: number[]) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "point-hover": (row: ScatterMatrixRowEvent | null) => any;
    "update:method": (method: CorrelationMethod) => any;
    "update:brush": (brush: MatrixBrush | null) => any;
    "pair-click": (pair: ScatterMatrixPair) => any;
}, string, import("vue").PublicProps, Readonly<ScatterMatrixChartProps> & Readonly<{
    "onSelection-change"?: ((indices: number[]) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onPoint-hover"?: ((row: ScatterMatrixRowEvent | null) => any) | undefined;
    "onUpdate:method"?: ((method: CorrelationMethod) => any) | undefined;
    "onUpdate:brush"?: ((brush: MatrixBrush | null) => any) | undefined;
    "onPair-click"?: ((pair: ScatterMatrixPair) => any) | undefined;
}>, {
    title: string;
    width: number;
    emptyText: string;
    fields: MatrixField[];
    method: CorrelationMethod;
    brush: MatrixBrush | null;
    autoResize: boolean;
    debounceDelay: number;
    labelField: string;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    pointRadius: number;
    bins: number;
    groupColors: Record<string, string>;
    groupField: string;
    showRegression: boolean;
    methodSwitchable: boolean;
    showComparison: boolean;
    topPairs: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
