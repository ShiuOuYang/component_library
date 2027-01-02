import { type Candle } from './utils/candlestick';
/**
 * CandlestickChart —— 高低圖
 *
 * 每期（每天、每班、每批）一根：開（第一筆）、收（最後一筆）、最高、最低。
 * 一眼看出每期的變動幅度、期內是往上還是往下走、哪一期的高低點超出管制界限：烘箱每日溫度、每班的壓力、每批的黏度。
 *
 * - 可直接給開高低收，或給原始量測（mode="series"）由元件依期別彙總
 * - 收高於開為實心、收低於開為空心；超出管制上下限的期別以紅色細線與三角形標出，標題列寫出期數
 * - 可畫收值的移動平均與目標線
 * - 滑過一期：十字線與提示框（開高低收、振幅、較前期變化、筆數）；點一期選取（v-model:selected）
 * - 超出界限的期別可用標題列的箭頭或 n / p 逐一跳過去
 * - range-selectable：拖曳（或 Shift + ← →）選一段期間看彙總（v-model:range）
 * - show-amplitude：下方加振幅（高 − 低）小圖與平均線，超過 amplitude-limit 的期別標紅
 * - 鍵盤：Tab 進入後 ← → 換期、Home / End、Enter 選取、Esc 關閉；附隱藏的完整資料表
 */
export interface CandlestickChartProps {
    /** ohlc：每期一列（開高低收）；series：原始量測（期別 + 數值） */
    data: Record<string, any>[];
    mode?: 'ohlc' | 'series';
    periodField?: string;
    openField?: string;
    highField?: string;
    lowField?: string;
    closeField?: string;
    /** series 模式的數值欄位 */
    valueField?: string;
    /** 期別順序（series 模式）；不給時依出現順序 */
    periods?: string[];
    upperLimit?: number | null;
    lowerLimit?: number | null;
    target?: number | null;
    /** 收值移動平均的期數；0 或 1 表示不畫 */
    movingAverage?: number;
    /** 收高於開的顏色；不給時用主色 */
    upColor?: string;
    /** 收低於開的外框色；不給時用主色 */
    downColor?: string;
    /** 選取的期別（v-model:selected） */
    selected?: string | null;
    /** 可拖曳選一段期間看彙總 */
    rangeSelectable?: boolean;
    /** 選取的一段 [起, 迄] 期別（v-model:range） */
    range?: [string, string] | null;
    /** 下方加每期振幅（高 − 低）的小圖 */
    showAmplitude?: boolean;
    /** 振幅上限；超過的期別在小圖標紅並計數 */
    amplitudeLimit?: number | null;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    periodFormat?: ((period: string) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function setRange(v: [string, string] | null): void;
/** 跳到上一個（−1）或下一個（1）超出界限的期別 */
declare function jumpBreach(dir: 1 | -1): void;
declare var __VLS_1: {
    tooltipData: Candle | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<CandlestickChartProps, {
    /** 整理後的每一期（開高低收、變化、是否超出界限） */
    candles: () => Candle[];
    /** 數值軸範圍 */
    domain: () => [number, number];
    /** 指定一段期間 [起, 迄]；null 取消 */
    setRange: typeof setRange;
    /** 選取的一段的彙總；沒有選時為 null */
    rangeSummary: () => import("./index.js").CandleSpanSummary | null;
    /** 跳到上一個（−1）或下一個（1）超出界限的期別 */
    jumpBreach: typeof jumpBreach;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (period: string | null) => any;
    "update:range": (range: [string, string] | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "candle-hover": (candle: Candle | null) => any;
    "candle-click": (candle: Candle) => any;
}, string, import("vue").PublicProps, Readonly<CandlestickChartProps> & Readonly<{
    "onUpdate:selected"?: ((period: string | null) => any) | undefined;
    "onUpdate:range"?: ((range: [string, string] | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onCandle-hover"?: ((candle: Candle | null) => any) | undefined;
    "onCandle-click"?: ((candle: Candle) => any) | undefined;
}>, {
    target: number | null;
    title: string;
    unit: string;
    selected: string | null;
    periods: string[];
    width: number;
    height: number;
    mode: "ohlc" | "series";
    range: [string, string] | null;
    emptyText: string;
    rangeSelectable: boolean;
    autoResize: boolean;
    debounceDelay: number;
    valueField: string;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    periodField: string;
    openField: string;
    highField: string;
    lowField: string;
    closeField: string;
    upperLimit: number | null;
    lowerLimit: number | null;
    movingAverage: number;
    upColor: string;
    downColor: string;
    showAmplitude: boolean;
    amplitudeLimit: number | null;
    periodFormat: ((period: string) => string) | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
