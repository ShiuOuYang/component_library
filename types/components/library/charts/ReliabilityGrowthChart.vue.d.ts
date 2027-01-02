import { type GrowthSegment } from './utils/reliabilityGrowth';
/**
 * ReliabilityGrowthChart —— 可靠度成長圖（Crow-AMSAA）
 *
 * log-log 座標：橫軸累積運轉時間、縱軸累積故障數，每個故障一個點，擬合線 N(t) = λt^β 的斜率就是 β（< 1 表示可靠度在成長）。
 * 標上改善點（設計變更、對策導入）後，前後分段各自估計 β。給了目標 MTBF 時，用最後一段推估還要多久才能達到。
 */
export interface ReliabilityGrowthPoint {
    /** 依時間排序後的序號（從 0 起算） */
    index: number;
    /** 第幾次故障（從 1 起算） */
    count: number;
    time: number;
    /** 到這次故障為止的累計 MTBF（time ÷ count） */
    cumMtbf: number;
    /** 所屬區段 */
    segment: number;
    /** 所屬區段擬合模型在這個時間的瞬時 MTBF；該段故障太少時為 null */
    instMtbf: number | null;
}
export interface ReliabilityGrowthChartProps {
    /** 各次故障發生時的累積運轉時間 */
    failures: number[];
    /** 觀測結束時間（定時截尾）；沒給時用最後一次故障（定數截尾） */
    endTime?: number | null;
    /** 改善點（v-model:changePoints） */
    changePoints?: number[];
    /** 目標 MTBF */
    mtbfTarget?: number | null;
    /** 時間單位（顯示用） */
    unit?: string;
    /** 不能新增或移除改善點 */
    readonly?: boolean;
    /** 選取的故障（依時間排序後的序號，從 0 起算，v-model:selected） */
    selected?: number | null;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    emptyText?: string;
}
declare const __VLS_export: import("vue").DefineComponent<ReliabilityGrowthChartProps, {
    /** 各區段與估計結果 */
    segments: () => GrowthSegment[];
    /** 最後一段的估計結果 */
    current: () => import("./index.js").CrowFit | null;
    /** 第 k 個故障（從 0 起算）的資訊 */
    point: (k: number) => ReliabilityGrowthPoint | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (index: number | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "point-hover": (detail: ReliabilityGrowthPoint | null) => any;
    "point-click": (detail: ReliabilityGrowthPoint) => any;
    "segment-click": (index: number) => any;
    "update:changePoints": (points: number[]) => any;
}, string, import("vue").PublicProps, Readonly<ReliabilityGrowthChartProps> & Readonly<{
    "onUpdate:selected"?: ((index: number | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onPoint-hover"?: ((detail: ReliabilityGrowthPoint | null) => any) | undefined;
    "onPoint-click"?: ((detail: ReliabilityGrowthPoint) => any) | undefined;
    "onSegment-click"?: ((index: number) => any) | undefined;
    "onUpdate:changePoints"?: ((points: number[]) => any) | undefined;
}>, {
    title: string;
    unit: string;
    selected: number | null;
    width: number;
    height: number;
    readonly: boolean;
    emptyText: string;
    autoResize: boolean;
    debounceDelay: number;
    endTime: number | null;
    changePoints: number[];
    mtbfTarget: number | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
