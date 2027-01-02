/**
 * BulletChart / YieldFunnel 的純計算
 */
import type { GaugeBand } from '../GaugeChart.vue';
export interface BandSegment {
    band: GaugeBand;
    /** 0～1，相對整條軌道 */
    from: number;
    to: number;
}
/** 數值在 [min, max] 之間的比例（夾在 0～1；min = max 時為 0） */
export declare function ratioOf(value: number, min: number, max: number): number;
/** 由小到大的區間 → 軌道上的區段（第一段從 min 開始；超出範圍的部分截掉） */
export declare function bandSegments(bands: GaugeBand[] | null | undefined, min: number, max: number): BandSegment[];
/** 數值落在哪個區間（超過最後一個時算最後一個；沒有區間時為 null） */
export declare function bandOf(bands: GaugeBand[] | null | undefined, value: number | null | undefined): GaugeBand | null;
/** 軌道上限：沒指定時取數值、目標、最後一個區間的最大值，再取「好看」的整數 */
export declare function niceMax(values: Array<number | null | undefined>): number;
export interface FunnelStep {
    /** 站別 / 製程名稱 */
    label: string;
    /** 通過這一站後剩下的數量（第一站是投入數） */
    count: number;
    key?: string | number;
}
export interface FunnelRow {
    key: string;
    label: string;
    count: number;
    /** 這一站的良率（本站 / 上一站）；第一站為 null */
    stepYield: number | null;
    /** 累計良率（本站 / 投入） */
    cumulative: number | null;
    /** 這一站損失的數量（上一站 − 本站，不小於 0） */
    loss: number;
    /** 佔總損失的比例 */
    lossShare: number;
}
export interface FunnelResult {
    rows: FunnelRow[];
    /** 直通率（最後一站 / 投入） */
    rty: number | null;
    totalLoss: number;
    /** 損失最多的那一站（同數量時取良率較低的）；沒有損失時為 -1 */
    worstIndex: number;
}
export declare function computeFunnel(steps: FunnelStep[]): FunnelResult;
/**
 * 假設指定的站良率改善到 100%，重新計算直通率
 * @description 其他站維持原良率；投入為 0 時回傳 null，結果不超過 1
 */
export declare function funnelWhatIf(result: FunnelResult, indices: number[]): number | null;
