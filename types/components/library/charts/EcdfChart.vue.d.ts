import { type EcdfGroup, type KsResult } from './utils/ecdf';
/**
 * EcdfChart —— 經驗累積分布圖（ECDF）
 *
 * 每組一條階梯線：橫軸是數值，縱軸是 ≤ 該數值的比例。不用分箱（直方圖的箱寬會影響判讀），樣本少也看得清楚，
 * 也能直接讀出「幾成低於規格」「中位數是多少」。兩組比較附 Kolmogorov–Smirnov 檢定，並標出差距最大的位置。
 *
 * - quantile：畫一條分位數線，讀出各組「九成在多少以下」（v-model:quantile；quantile-selectable 顯示切換）
 * - range-selectable：左右拖曳（或 Shift + ← →）選一段數值範圍，列出各組落在裡面的比例（v-model:range）
 */
export interface EcdfTooltip {
    value: number;
    rows: {
        key: string;
        color: string;
        share: number;
        count: number;
        n: number;
    }[];
}
export interface EcdfChartProps {
    /** 每列一筆量測，例如 { line: 'A 線', torque: 4.32 } */
    data: Record<string, any>[];
    valueField?: string;
    /** 分組欄位；空字串時全部一組 */
    groupField?: string;
    /** 組的順序；沒列到的依出現順序接在後面 */
    groups?: string[];
    /** DKW 信賴帶 */
    showBand?: boolean;
    /** 信賴水準（信賴帶寬度與 KS 是否顯著） */
    confidence?: number;
    /** 規格界限：畫線並寫出各組低於、超出的實際比例 */
    specLimits?: {
        lsl?: number | null;
        usl?: number | null;
    } | null;
    /** 固定的數值線（v-model:probe） */
    probe?: number | null;
    /** 分位數線（0～1，v-model:quantile）；null 不畫 */
    quantile?: number | null;
    /** 標題列顯示分位數切換 */
    quantileSelectable?: boolean;
    /** 可切換的分位數 */
    quantiles?: number[];
    /** 可拖曳選一段數值範圍 */
    rangeSelectable?: boolean;
    /** 選取的數值範圍 [起, 迄]，含兩端（v-model:range） */
    range?: [number, number] | null;
    /** 強調的組（v-model:selected） */
    selected?: string | null;
    /** 橫軸範圍；不給時用資料與規格界限的範圍 */
    xDomain?: [number, number] | null;
    colors?: string[] | null;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function setQuantile(q: number | null): void;
declare function setRange(r: [number, number] | null): void;
declare var __VLS_1: {
    tooltipData: EcdfTooltip | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<EcdfChartProps, {
    /** 各組排序後的值 */
    groups: () => EcdfGroup[];
    /** KS 檢定結果（兩組，或強調組對其餘） */
    ks: () => KsResult | null;
    /** 各組在 x 的累積比例 */
    at: (x: number) => {
        key: string;
        share: number;
    }[];
    /** 指定分位數線（0～1）；null 清除 */
    setQuantile: typeof setQuantile;
    /** 指定數值範圍 [起, 迄]；null 取消 */
    setRange: typeof setRange;
    /** 各組落在 lo～hi（含兩端）的比例 */
    between: (lo: number, hi: number) => {
        key: string;
        share: number;
    }[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (key: string | null) => any;
    "update:range": (range: [number, number] | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "update:probe": (value: number | null) => any;
    "group-click": (group: EcdfGroup) => any;
    "value-hover": (value: number | null) => any;
    "update:quantile": (value: number | null) => any;
}, string, import("vue").PublicProps, Readonly<EcdfChartProps> & Readonly<{
    "onUpdate:selected"?: ((key: string | null) => any) | undefined;
    "onUpdate:range"?: ((range: [number, number] | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onUpdate:probe"?: ((value: number | null) => any) | undefined;
    "onGroup-click"?: ((group: EcdfGroup) => any) | undefined;
    "onValue-hover"?: ((value: number | null) => any) | undefined;
    "onUpdate:quantile"?: ((value: number | null) => any) | undefined;
}>, {
    title: string;
    unit: string;
    selected: string | null;
    width: number;
    height: number;
    range: [number, number] | null;
    emptyText: string;
    probe: number | null;
    rangeSelectable: boolean;
    groups: string[];
    autoResize: boolean;
    debounceDelay: number;
    xDomain: [number, number] | null;
    valueField: string;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    colors: string[] | null;
    showBand: boolean;
    specLimits: {
        lsl?: number | null;
        usl?: number | null;
    } | null;
    quantile: number | null;
    confidence: number;
    groupField: string;
    quantileSelectable: boolean;
    quantiles: number[];
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
