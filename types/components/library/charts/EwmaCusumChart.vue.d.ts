import { type CusumPoint, type EwmaPoint } from './utils/ewmaCusum';
/**
 * EwmaCusumChart —— 小偏移管制圖
 *
 * 一般的個別值管制圖對 1.5σ 以下的偏移反應很慢；EWMA（指數加權移動平均）與 CUSUM（累積和）
 * 會累積過去的資訊，0.5～1σ 的偏移也能在十幾點內發出訊號。上半部是 EWMA 與隨點數展開的管制界限，
 * 下半部是表格式 CUSUM 的上下累積和（C⁻ 畫在 0 下方）與決策界限 ±H；訊號時估計偏移開始的位置與新平均。
 */
export interface EwmaCusumChartProps {
    /** 數值陣列，或資料列（用 value 指定欄位） */
    data: (number | Record<string, any>)[];
    /** 量測值欄位 */
    value?: string;
    /** x 軸標籤欄位（預設序號） */
    label?: string;
    /** 顯示哪些圖 */
    mode?: 'both' | 'ewma' | 'cusum';
    /** EWMA 平滑係數 λ */
    lambda?: number;
    /** EWMA 管制界限寬度 L（σ 倍數） */
    limitWidth?: number;
    /** CUSUM 參考值 k（σ 倍數） */
    k?: number;
    /** CUSUM 決策界限 h（σ 倍數） */
    h?: number;
    /** 目標值 μ0（預設資料平均；有歷史基準時建議指定） */
    target?: number | null;
    /** 製程標準差 σ（預設移動全距估計） */
    sigma?: number | null;
    /** EWMA 圖上畫出原始量測值 */
    showData?: boolean;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    unit?: string;
    valueFormat?: ((v: number) => string) | null;
    emptyText?: string;
    /** 選取的樣本位置（第幾點，從 0 起；v-model:selected）；點擊或 Enter 切換 */
    selected?: number | null;
    /** 標出估計的偏移區間（偏移開始點到第一個 CUSUM 訊號） */
    showShiftRegion?: boolean;
}
export interface EwmaCusumPointEvent {
    index: number;
    label: string;
    value: number;
    ewma: EwmaPoint | null;
    cusum: CusumPoint | null;
}
declare const __VLS_export: import("vue").DefineComponent<EwmaCusumChartProps, {
    /** EWMA 計算結果 */
    ewma: () => import("./index.js").EwmaResult;
    /** CUSUM 計算結果（含偏移估計） */
    cusum: () => import("./index.js").CusumResult;
    /** 訊號點的位置（由小到大） */
    signals: () => number[];
    /** 跳到下一個（dir = 1）或上一個（dir = −1）訊號並選取 */
    jumpSignal: (dir?: 1 | -1) => void;
    /** 用程式選取第幾點；null 取消 */
    select: (i: number | null) => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (position: number | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "point-click": (point: EwmaCusumPointEvent) => any;
}, string, import("vue").PublicProps, Readonly<EwmaCusumChartProps> & Readonly<{
    "onUpdate:selected"?: ((position: number | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onPoint-click"?: ((point: EwmaCusumPointEvent) => any) | undefined;
}>, {
    value: string;
    target: number | null;
    label: string;
    title: string;
    h: number;
    unit: string;
    selected: number | null;
    k: number;
    width: number;
    height: number;
    mode: "both" | "ewma" | "cusum";
    emptyText: string;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((v: number) => string) | null;
    sigma: number | null;
    lambda: number;
    limitWidth: number;
    showData: boolean;
    showShiftRegion: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
