import { type FanPeriod } from './utils/fanChart';
export interface FanChartProps {
    /** 每期一列，例如 { week: 'W01', samples: [...] } 或 { week: 'W01', p5: 9.8, p25: 9.9, p50: 10, p75: 10.1, p95: 10.2 } */
    data: Record<string, any>[];
    xField?: string;
    /** 每期原始樣本的欄位（數字陣列） */
    samplesField?: string;
    /** 分位數層（百分位）；樣本模式下由這裡算，欄位模式下是 bandFields 的對應標籤 */
    bands?: Array<[number, number]>;
    /** 已算好的分位數欄位：每層 [下限欄位, 上限欄位]，順序同 bands */
    bandFields?: Array<[string, string]>;
    medianField?: string;
    /** 實際值欄位 */
    actualField?: string;
    /** 從這一期起標成預測 */
    forecastStart?: string | null;
    reference?: number | null;
    referenceLabel?: string;
    /** 數值軸範圍；不給時依資料 */
    domain?: [number, number] | null;
    /** 選取的期（v-model:selected） */
    selected?: string | null;
    /** 列出實際值落在每一層的比例與理論值（需要 actualField） */
    showCoverage?: boolean;
    /** 可拖曳選一段期間與其他期比較 */
    rangeSelectable?: boolean;
    /** 選取的一段 [起, 迄] 期別（v-model:range） */
    range?: [string, string] | null;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    labelFormat?: ((label: string) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function setRange(v: [string, string] | null): void;
/** 跳到上一個（−1）或下一個（1）跑出範圍的期 */
declare function jumpOutside(dir: 1 | -1): void;
declare var __VLS_1: {
    tooltipData: FanPeriod | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<FanChartProps, {
    /** 整理後的每一期（中位數、各層分位數、樣本數、實際值） */
    periods: () => FanPeriod[];
    /** 實際值跑出最外層帶的期 */
    outside: () => {
        period: FanPeriod;
        side: "above" | "below";
    }[];
    /** 實際值落在每一層的比例與理論值 */
    coverage: () => import("./index.js").FanCoverage[];
    /** 指定一段期間 [起, 迄]；null 取消 */
    setRange: typeof setRange;
    /** 選取的一段與其他期的比較；沒有選時為 null */
    rangeSummary: () => import("./index.js").FanSpanSummary | null;
    /** 跳到下一個（1）或上一個（−1）跑出範圍的期 */
    jumpOutside: typeof jumpOutside;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (key: string | null) => any;
    "update:range": (range: [string, string] | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "period-hover": (period: FanPeriod | null) => any;
    "period-click": (period: FanPeriod) => any;
}, string, import("vue").PublicProps, Readonly<FanChartProps> & Readonly<{
    "onUpdate:selected"?: ((key: string | null) => any) | undefined;
    "onUpdate:range"?: ((range: [string, string] | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onPeriod-hover"?: ((period: FanPeriod | null) => any) | undefined;
    "onPeriod-click"?: ((period: FanPeriod) => any) | undefined;
}>, {
    title: string;
    unit: string;
    selected: string | null;
    reference: number | null;
    width: number;
    height: number;
    range: [string, string] | null;
    emptyText: string;
    rangeSelectable: boolean;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    domain: [number, number] | null;
    xField: string;
    bands: Array<[number, number]>;
    referenceLabel: string;
    samplesField: string;
    labelFormat: ((label: string) => string) | null;
    bandFields: Array<[string, string]>;
    medianField: string;
    actualField: string;
    forecastStart: string | null;
    showCoverage: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
