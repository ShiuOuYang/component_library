/**
 * 可靠度成長（Crow-AMSAA / NHPP 冪律模型）。
 *
 * 累積故障數 N(t) = λ t^β（t 是累積運轉時間）。在 log-log 圖上是一條直線，斜率是 β：
 * - β < 1：故障越來越少（可靠度在成長）；β > 1：越來越多；β ≈ 1：沒有變化
 * - 瞬時故障率 ρ(t) = λ β t^(β − 1)，瞬時 MTBF = 1 / ρ(t)；累積 MTBF = t / N(t)
 *
 * 分段（改善點）：在改善點之後重新估計 β、λ，模型仍用絕對時間：區間 (a, b] 內的期望故障數 = λ (b^β − a^β)。
 * β 的最大概似估計解 n/β + Σ ln tᵢ − n (b^β ln b − a^β ln a) / (b^β − a^β) = 0；a = 0 時就是 β = n / Σ ln(b / tᵢ)。
 * a > 0 時 β 可能小於 0（λ 也跟著是負的，λβ 仍為正），表示改善後故障下降得非常快。
 */
export interface CrowFit {
    /** 區段起點（第一段為 0） */
    start: number;
    /** 區段終點（觀測結束時間） */
    end: number;
    /** 區段內的故障數 */
    n: number;
    beta: number;
    lambda: number;
}
/** 區段 (a, b] 的 MLE；故障數少於 2 或無法估計時回傳 null */
export declare function crowAmsaa(times: number[], end?: number, start?: number): CrowFit | null;
/** 區段內從起點到 t 的期望故障數 */
export declare function crowExpected(fit: CrowFit, t: number): number;
/** 瞬時 MTBF = 1 / (λ β t^(β − 1)) */
export declare function instantMtbf(fit: CrowFit, t?: number): number;
/** 達到目標 MTBF 的累積時間；β ≥ 1（沒有成長）或 β 太接近 1（時間大到溢位）時為 null。已經達到時回傳的時間會小於區段終點 */
export declare function timeToMtbf(fit: CrowFit, target: number): number | null;
export interface GrowthSegment {
    start: number;
    end: number;
    /** 區段內的故障時間 */
    times: number[];
    /** 區段開始前的累積故障數 */
    offset: number;
    fit: CrowFit | null;
}
/** 依改善點切成區段並各自估計 */
export declare function growthSegments(times: number[], changePoints?: number[], end?: number): GrowthSegment[];
