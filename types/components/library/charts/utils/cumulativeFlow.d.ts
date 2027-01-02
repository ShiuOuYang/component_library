/**
 * 累積流量圖（Cumulative Flow Diagram, CFD）的計算。
 *
 * 輸入是每天（或每個時間點）各階段「目前有幾件」的快照，階段依流程順序排列，最後一個是完成（只增不減）。
 * - 到達第 k 階段的累計件數 = 第 k 階段之後（含）所有階段的件數加總；圖上第 k 條帶狀的上緣就是它
 * - 在製（WIP）= 到達起算階段的累計 − 完成的累計（兩條線的垂直距離）
 * - 產出率（throughput）= 期間內完成件數 ÷ 天數
 * - 交期（lead time）：利特爾法則 平均 WIP ÷ 產出率；也可以直接在圖上量水平距離——
 *   某天累計到達 N 件，完成的累計要到哪一天才追上 N（以線性內插求出）
 * - 瓶頸：起算階段到完成之前，期間內件數增加最多的階段（帶狀越來越寬）
 */
export interface CfdSnapshot {
    /** 日期（ISO 格式，例如 '2026-11-02' 或完整時間） */
    date: string;
    /** 各階段目前的件數；完成階段是累計數 */
    counts: Record<string, number>;
}
export interface CfdPoint {
    date: string;
    /** 時間（毫秒） */
    t: number;
    /** 依 stages 順序的件數 */
    counts: number[];
    /** cum[k] = 到達第 k 階段的累計件數 */
    cum: number[];
    /** 到達起算階段的累計 */
    arrivals: number;
    /** 完成的累計 */
    departures: number;
    wip: number;
    /** 這天到達的件數要幾天才全部完成（水平距離，天）；之後的資料還追不上時為 null */
    leadTime: number | null;
}
export interface CfdBottleneck {
    stage: string;
    from: number;
    to: number;
}
export interface CfdSummary {
    /** 資料涵蓋的天數 */
    days: number;
    /** 平均在製 */
    avgWip: number;
    /** 每天完成件數；天數為 0 時為 null */
    throughput: number | null;
    /** 每天到達件數；天數為 0 時為 null */
    arrivalRate: number | null;
    /** 利特爾法則估算的交期（天）；產出率為 0 時為 null */
    leadTime: number | null;
    /** 圖上量到的平均交期（天）；沒有任何一天追得上時為 null */
    observedLeadTime: number | null;
    /** 期間內 WIP 增加最多的階段；沒有任何階段增加時為 null */
    bottleneck: CfdBottleneck | null;
}
/** 起算階段（承諾點）的位置：給了就用，否則三個階段以上時跳過第一個（待辦），否則第一個 */
export declare function cfdStartIndex(stages: string[], startStage?: string | null): number;
/** 每個時間點的累計、WIP 與交期（依日期排序，無法解析的日期略過） */
export declare function cfdPoints(data: CfdSnapshot[], stages: string[], startStage?: string | null): CfdPoint[];
export declare function summarizeFlow(points: CfdPoint[], stages: string[], startStage?: string | null): CfdSummary;
/** 一段期間的摘要：期間內的平均 WIP、產出率、瓶頸，加上新進、完成件數與 WIP 變化 */
export interface CfdRangeSummary extends CfdSummary {
    from: string;
    to: string;
    /** 期間內新到達起算階段的件數 */
    arrived: number;
    /** 期間內完成的件數 */
    completed: number;
    /** 期末 WIP − 期初 WIP */
    wipChange: number;
}
/** 第 i0 到 i1 個時間點（含兩端，順序不拘）的摘要；沒有資料時為 null */
export declare function summarizeCfdRange(points: CfdPoint[], stages: string[], i0: number, i1: number, startStage?: string | null): CfdRangeSummary | null;
