import type { ChartMargin } from './types/chart.types';
import { type CapabilityResult } from './utils/spc';
/**
 * CapabilityHistogram —— 直方圖 + 製程能力（Cp、Cpk、Pp、Ppk）
 *
 * - 量測值的分布，標出規格上下限（LSL／USL）、目標與平均；疊上常態曲線
 * - Cp、Cpk 用組內標準差（移動全距或子組全距），Pp、Ppk 用整體標準差
 * - Cpk 依門檻顯示「達標／尚可／不足」（圖示 + 文字）
 * - 完全落在規格外的組畫成紅色；規格外的 PPM（實際與常態預估）
 */
type Row = Record<string, any>;
/** 一個組（長條）的事件 payload */
export interface HistogramBin {
    index: number;
    /** 組的下界（含） */
    x0: number;
    /** 組的上界（不含；最後一組含） */
    x1: number;
    count: number;
    /** 佔全部的比例（0～1） */
    share: number;
    /** 整組都在規格外 */
    outOfSpec: boolean;
    /** 這一組的數值 */
    values: number[];
}
export interface HistogramTooltip extends HistogramBin {
    position: {
        containerX: number;
        containerY: number;
    };
}
interface CapabilityHistogramProps {
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    /** 四周留白；左邊沒給時照最長的筆數留 */
    margin?: Partial<ChartMargin>;
    /** 量測值：數字陣列，或物件陣列（valueField） */
    data: Array<number | Row>;
    valueField?: string;
    lsl?: number | null;
    usl?: number | null;
    target?: number | null;
    /** 組內標準差的子組大小：1 用移動全距、2～10 用全距、更大用標準差（資料要依生產順序排列） */
    subgroupSize?: number;
    /** 組數；未指定時依 Freedman–Diaconis 自動決定（5～60 組） */
    binCount?: number | null;
    /** Cpk 的門檻：[尚可, 達標]，預設 [1.0, 1.33] */
    cpkThresholds?: [number, number];
    title?: string;
    valueFormat?: ((value: number) => string) | null;
    /** 疊上整體常態曲線 */
    showCurve?: boolean;
    /** 疊上組內常態曲線（虛線） */
    showWithinCurve?: boolean;
    showStats?: boolean;
    statsPosition?: 'right' | 'bottom';
    statsWidth?: number;
    emptyText?: string;
    enableTooltip?: boolean;
    /** 選取的數值範圍（v-model:range）；點長條選一組、Shift 點擊延伸 */
    range?: [number, number] | null;
    /** 點長條可選取範圍 */
    rangeSelectable?: boolean;
    /** 規格線可拖曳（或用方向鍵調整），送出 update:lsl / update:usl，指標即時重算 */
    draggableSpecs?: boolean;
    customRenderers?: {
        /** 自訂長條顏色（回傳 null 用預設） */
        barColor?: (bin: HistogramBin) => string | null | undefined;
        /** 自訂提示框內容（每行一個字串，筆數與範圍之下） */
        tooltip?: (bin: HistogramBin) => string[];
    };
}
/** 目前的製程能力指標 */
declare function getCapability(): CapabilityResult;
declare var __VLS_1: {
    tooltipData: {
        position: {
            containerX: number;
            containerY: number;
        };
        index: number;
        x0: number;
        x1: number;
        count: number;
        share: number;
        outOfSpec: boolean;
        values: number[];
    } | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<CapabilityHistogramProps, {
    getCapability: typeof getCapability;
    containerRef: import("vue").Ref<HTMLDivElement | null, HTMLDivElement | null>;
    /** 目前選取的數值範圍 */
    range: () => [number, number] | null;
    /** 用程式選取範圍；null 清除 */
    selectRange: (r: [number, number] | null) => void;
    /** 選取範圍內的筆數、平均與規格外筆數 */
    rangeStats: () => import(".").CapabilityRangeStats | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    "update:range": (range: [number, number] | null) => any;
    "chart-resize": (payload: {
        width: number;
        height: number;
    }) => any;
    "chart-ready": (payload: {
        width: number;
        height: number;
    }) => any;
    "tooltip-show": (payload: HistogramTooltip) => any;
    "tooltip-hide": () => any;
    "bin-hover": (payload: HistogramBin) => any;
    "bin-click": (payload: HistogramBin) => any;
    "capability-change": (payload: CapabilityResult) => any;
    "update:lsl": (value: number) => any;
    "update:usl": (value: number) => any;
}, string, import("vue").PublicProps, Readonly<CapabilityHistogramProps> & Readonly<{
    "onUpdate:range"?: ((range: [number, number] | null) => any) | undefined;
    "onChart-resize"?: ((payload: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onChart-ready"?: ((payload: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onTooltip-show"?: ((payload: HistogramTooltip) => any) | undefined;
    "onTooltip-hide"?: (() => any) | undefined;
    "onBin-hover"?: ((payload: HistogramBin) => any) | undefined;
    "onBin-click"?: ((payload: HistogramBin) => any) | undefined;
    "onCapability-change"?: ((payload: CapabilityResult) => any) | undefined;
    "onUpdate:lsl"?: ((value: number) => any) | undefined;
    "onUpdate:usl"?: ((value: number) => any) | undefined;
}>, {
    target: number | null;
    title: string;
    margin: Partial<ChartMargin>;
    width: number;
    height: number;
    range: [number, number] | null;
    emptyText: string;
    rangeSelectable: boolean;
    lsl: number | null;
    usl: number | null;
    autoResize: boolean;
    debounceDelay: number;
    valueField: string;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    customRenderers: {
        /** 自訂長條顏色（回傳 null 用預設） */
        barColor?: (bin: HistogramBin) => string | null | undefined;
        /** 自訂提示框內容（每行一個字串，筆數與範圍之下） */
        tooltip?: (bin: HistogramBin) => string[];
    };
    showStats: boolean;
    subgroupSize: number;
    binCount: number | null;
    cpkThresholds: [number, number];
    showCurve: boolean;
    showWithinCurve: boolean;
    statsPosition: "right" | "bottom";
    statsWidth: number;
    draggableSpecs: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
