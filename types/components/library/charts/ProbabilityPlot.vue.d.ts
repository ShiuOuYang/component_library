import { type ProbabilityDistribution, type ProbabilityPoint } from './utils/probability';
/**
 * ProbabilityPlot —— 機率圖（常態 / 對數常態 / Weibull）
 *
 * 用途：做製程能力（Cpk）或管制圖之前，先確認資料是否符合假設的分配。點落在直線附近 = 符合；
 * 彎曲、S 形、尾巴翹起 = 不符合（偏態、雙峰、離群）。附 Anderson-Darling 檢定的 p 值（p < α 判定不符合）。
 *
 * - 縱軸是累積機率（%），依分配換算座標；對數常態與 Weibull 的橫軸是對數
 * - 實線是配適的分配，虛線是 95% 信賴帶；落在帶外的點標紅
 * - series 可以同時比較多組（例如兩條線、兩個模具）
 * - 統計表：N、平均 / 標準差（Weibull 為形狀 / 尺度）、AD、p 值、判定
 */
export interface ProbabilitySeries {
    name: string;
    values: unknown[];
    color?: string;
}
/** 哪一組的第幾個量測值 */
interface PointRef {
    series: string;
    index: number;
}
interface ProbabilityPlotProps {
    /** 單一組資料（與 series 二擇一） */
    values?: unknown[];
    /** 多組資料 */
    series?: ProbabilitySeries[] | null;
    /** v-model:distribution */
    distribution?: ProbabilityDistribution;
    /** 顯示分配切換 */
    showPicker?: boolean;
    /** 95% 信賴帶 */
    showBand?: boolean;
    /** 統計表 */
    showStats?: boolean;
    /** 顯著水準：p < alpha 判定不符合 */
    alpha?: number;
    title?: string;
    unit?: string;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    valueFormat?: ((value: number) => string) | null;
    emptyText?: string;
    /** 選取的點（v-model:selected）：{ series, index }，index 是原始資料的位置 */
    selected?: PointRef | null;
    /** 百分位線的累積機率（0～1，v-model:probe），例如 0.1 = B10 壽命 */
    probe?: number | null;
    /** 規格界限：畫成直線，並依配適的分配估計超出的比例 */
    specLimits?: {
        lsl?: number | null;
        usl?: number | null;
    } | null;
}
declare const __VLS_export: import("vue").DefineComponent<ProbabilityPlotProps, {
    /** 各組的配適結果 */
    fits: import("vue").ComputedRef<{
        dist: ProbabilityDistribution;
        n: number;
        params: {
            location?: number;
            scale: number;
            shape?: number;
        };
        mean: number;
        sd: number;
        ad: number;
        pValue: number;
        pBound: "gt" | "lt" | null;
        points: ProbabilityPoint[];
        excluded: number;
        name: string;
    }[]>;
    /** 各組配適分配在累積機率 p 的值（例如 p = 0.1 為 B10 壽命） */
    quantile: (p: number) => {
        name: string;
        value: number;
    }[];
    /** 各組依配適分配估計低於 LSL、高於 USL 的比例 */
    beyond: () => {
        name: string;
        belowLsl: number | null;
        aboveUsl: number | null;
    }[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (value: {
        series: string;
        index: number;
    } | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "point-hover": (detail: {
        series: string;
        value: number;
        index: number;
        rank: number;
        p: number;
    } | null) => any;
    "point-click": (detail: {
        series: string;
        value: number;
        index: number;
        rank: number;
        p: number;
    }) => any;
    "update:distribution": (d: ProbabilityDistribution) => any;
    "update:probe": (p: number | null) => any;
}, string, import("vue").PublicProps, Readonly<ProbabilityPlotProps> & Readonly<{
    "onUpdate:selected"?: ((value: {
        series: string;
        index: number;
    } | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onPoint-hover"?: ((detail: {
        series: string;
        value: number;
        index: number;
        rank: number;
        p: number;
    } | null) => any) | undefined;
    "onPoint-click"?: ((detail: {
        series: string;
        value: number;
        index: number;
        rank: number;
        p: number;
    }) => any) | undefined;
    "onUpdate:distribution"?: ((d: ProbabilityDistribution) => any) | undefined;
    "onUpdate:probe"?: ((p: number | null) => any) | undefined;
}>, {
    title: string;
    values: unknown[];
    unit: string;
    selected: PointRef | null;
    distribution: ProbabilityDistribution;
    width: number;
    height: number;
    emptyText: string;
    probe: number | null;
    alpha: number;
    showPicker: boolean;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
    series: ProbabilitySeries[] | null;
    showBand: boolean;
    showStats: boolean;
    specLimits: {
        lsl?: number | null;
        usl?: number | null;
    } | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
