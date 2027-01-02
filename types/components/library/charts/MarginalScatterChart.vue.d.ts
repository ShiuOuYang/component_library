import { type BrushRange, type MarginalBin, type MarginalLimits, type MarginalPoint } from './utils/marginalScatter';
/**
 * MarginalScatterChart —— 邊際分布散佈圖
 *
 * 中間是兩個變數的散佈圖，上方與右側是各自的直方圖。在散佈圖上拖曳框選一塊範圍，兩側直方圖會標出框選的點落在哪裡，
 * 圖下方寫出框選點數、平均與相關係數；滑過直方圖的一箱會強調那一箱的點，點一下就把那一箱設成框選範圍。
 * 鍵盤：停在一點上按 Shift + 方向鍵，框往那個方向撐大，馬上往回按就縮回來。
 * 常用來看兩個製程參數的關係，以及「某一區的不良是不是集中在另一個參數的某個範圍」。
 *
 * - limits：兩軸的規格界限，超出的點加紅框並計數；標題列 ‹ › 或 n / p 逐一跳過去
 * - show-comparison：框選後列出框內外的平均差與規格外比例；show-group-stats：每組自己的迴歸線、相關係數與斜率
 */
export type MarginalTooltip = {
    kind: 'point';
    point: MarginalPoint;
} | {
    kind: 'bin';
    axis: 'x' | 'y';
    bin: MarginalBin;
};
export interface MarginalScatterChartProps {
    /** 每列一個樣品，例如 { lot: 'L01', temp: 182, thickness: 1.24 } */
    data: Record<string, any>[];
    xField?: string;
    yField?: string;
    labelField?: string;
    /** 分組上色；兩組以上時顯示圖例 */
    groupField?: string;
    /** 直方圖的箱數 */
    bins?: number;
    xLabel?: string;
    yLabel?: string;
    xUnit?: string;
    yUnit?: string;
    /** 最小平方迴歸線 */
    showRegression?: boolean;
    /** 規格界限：{ x: [下限, 上限], y: [下限, 上限] }，沒有的一側給 null */
    limits?: MarginalLimits | null;
    /** 框選後與框外比較（平均差、規格外比例） */
    showComparison?: boolean;
    /** 每組自己的迴歸線、相關係數與斜率（需要 groupField） */
    showGroupStats?: boolean;
    /** 框選範圍（v-model:brush） */
    brush?: BrushRange | null;
    /** 選取的點（資料列索引，v-model:selected） */
    selected?: number | null;
    colors?: string[] | null;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    xFormat?: ((value: number) => string) | null;
    yFormat?: ((value: number) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
/** 跳到下一個（1）或上一個（−1）超出規格的點，到底後從另一端繼續 */
declare function jumpOut(dir: 1 | -1): void;
declare var __VLS_1: {
    tooltipData: MarginalTooltip | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<MarginalScatterChartProps, {
    /** 整理後的點 */
    points: () => MarginalPoint[];
    /** 相關係數與迴歸線 */
    stats: () => {
        n: number;
        r: number | null;
        fit: {
            slope: number;
            intercept: number;
        } | null;
    };
    /** 框選範圍內的點 */
    brushed: () => MarginalPoint[];
    /** 超出規格的點 */
    outOfLimits: () => MarginalPoint[];
    /** 跳到下一個（1）或上一個（−1）超出規格的點 */
    jumpOut: typeof jumpOut;
    /** 框內與框外的比較；沒有框選或任一邊沒有點時為 null */
    comparison: () => import("./index.js").MarginalBrushComparison | null;
    /** 每組自己的相關與迴歸 */
    groupStats: () => import("./index.js").MarginalGroupStat[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (index: number | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "point-hover": (point: MarginalPoint | null) => any;
    "point-click": (point: MarginalPoint) => any;
    "group-click": (group: string) => any;
    "update:brush": (range: BrushRange | null) => any;
}, string, import("vue").PublicProps, Readonly<MarginalScatterChartProps> & Readonly<{
    "onUpdate:selected"?: ((index: number | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onPoint-hover"?: ((point: MarginalPoint | null) => any) | undefined;
    "onPoint-click"?: ((point: MarginalPoint) => any) | undefined;
    "onGroup-click"?: ((group: string) => any) | undefined;
    "onUpdate:brush"?: ((range: BrushRange | null) => any) | undefined;
}>, {
    title: string;
    selected: number | null;
    width: number;
    height: number;
    emptyText: string;
    limits: MarginalLimits | null;
    brush: BrushRange | null;
    autoResize: boolean;
    debounceDelay: number;
    labelField: string;
    enableTooltip: boolean;
    xField: string;
    yField: string;
    bins: number;
    colors: string[] | null;
    xLabel: string;
    yLabel: string;
    xUnit: string;
    yUnit: string;
    groupField: string;
    xFormat: ((value: number) => string) | null;
    showRegression: boolean;
    showComparison: boolean;
    showGroupStats: boolean;
    yFormat: ((value: number) => string) | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
