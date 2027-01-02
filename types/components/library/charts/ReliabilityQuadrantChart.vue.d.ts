import { type FailureEvent, type ReliabilityPeriod, type ReliabilityQuadrant, type ReliabilityStat } from './utils/reliability';
/**
 * ReliabilityQuadrantChart —— 設備可靠度象限圖
 *
 * 由故障紀錄算出每台設備的 MTBF（x 軸，對數）與 MTTR（y 軸），以目標值或中位數分成四個象限：
 * 左上常壞又難修（優先處理）、左下常壞但好修（可靠度問題）、右上少壞但難修（維修性問題）、右下少壞好修。
 * 點的大小是停機時間。選取一台設備時，若給了 periods，會畫出它各期間的移動軌跡。
 */
export interface ReliabilityQuadrantChartProps {
    events: FailureEvent[];
    /** 觀察期間 */
    start: string | number;
    end: string | number;
    /** 設備清單（沒有故障的也會列為「期間內未故障」） */
    equipments?: string[];
    /** 象限界線（小時）；沒給時用中位數 */
    targetMtbf?: number;
    targetMttr?: number;
    /** 分期（例如每月），選取設備時畫出軌跡 */
    periods?: ReliabilityPeriod[];
    /** 選取的設備（v-model:selected） */
    selected?: string | null;
    /** 時間單位（顯示用） */
    unit?: string;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    emptyText?: string;
    /** 只看某個象限（v-model:quadrant），其他點淡化並列出該象限的設備 */
    quadrant?: ReliabilityQuadrant | null;
    /** 可拖曳（或用方向鍵調整）象限界線，送出 update:targetMtbf / update:targetMttr */
    draggableTargets?: boolean;
}
declare const __VLS_export: import("vue").DefineComponent<ReliabilityQuadrantChartProps, {
    /** 各設備的統計 */
    stats: () => ReliabilityStat[];
    /** 象限界線 */
    targets: () => {
        mtbf: number | null;
        mttr: number | null;
    };
    /** 某台設備的象限 */
    quadrant: (equipment: string) => ReliabilityQuadrant | null;
    /** 只看某個象限；null 顯示全部 */
    filterQuadrant: (q: ReliabilityQuadrant | null) => void;
    /** 某個象限的設備（依停機時間由多到少） */
    members: (q: ReliabilityQuadrant) => ReliabilityStat[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (equipment: string | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "update:quadrant": (quadrant: ReliabilityQuadrant | null) => any;
    "update:targetMtbf": (hours: number) => any;
    "update:targetMttr": (hours: number) => any;
}, string, import("vue").PublicProps, Readonly<ReliabilityQuadrantChartProps> & Readonly<{
    "onUpdate:selected"?: ((equipment: string | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onUpdate:quadrant"?: ((quadrant: ReliabilityQuadrant | null) => any) | undefined;
    "onUpdate:targetMtbf"?: ((hours: number) => any) | undefined;
    "onUpdate:targetMttr"?: ((hours: number) => any) | undefined;
}>, {
    title: string;
    unit: string;
    selected: string | null;
    periods: ReliabilityPeriod[];
    width: number;
    height: number;
    emptyText: string;
    autoResize: boolean;
    debounceDelay: number;
    equipments: string[];
    targetMtbf: number;
    targetMttr: number;
    quadrant: ReliabilityQuadrant | null;
    draggableTargets: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
