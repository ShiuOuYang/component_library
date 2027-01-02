export interface EwmaOptions {
    /** 平滑係數 λ（0 < λ ≤ 1），預設 0.2；越小越能抓小偏移，但反應越慢 */
    lambda?: number;
    /** 管制界限寬度 L（σ 倍數），預設 3；λ = 0.2 時 L = 2.86 對應 ARL₀ ≈ 500 */
    L?: number;
    /** 目標值 μ0（預設資料平均） */
    target?: number | null;
    /** 製程標準差 σ（預設 MR̄ / d2） */
    sigma?: number | null;
}
export interface CusumOptions {
    /** 參考值 k（σ 倍數），預設 0.5：用來偵測 1σ 的偏移 */
    k?: number;
    /** 決策界限 h（σ 倍數），預設 5 */
    h?: number;
    target?: number | null;
    sigma?: number | null;
}
export interface EwmaPoint {
    index: number;
    x: number;
    z: number;
    ucl: number;
    lcl: number;
    /** z 超出界限 */
    signal: boolean;
}
export interface CusumPoint {
    index: number;
    x: number;
    cPlus: number;
    cMinus: number;
    /** 連續累積的點數（C 從 0 開始算起） */
    nPlus: number;
    nMinus: number;
    signal: 'up' | 'down' | null;
}
export interface ShiftEstimate {
    /** 第一個訊號點 */
    signalAt: number;
    /** 偏移開始的估計（累積和最後一次為 0 之後的那一點） */
    onset: number;
    direction: 'up' | 'down';
    /** 估計的新平均 */
    newMean: number;
}
export interface EwmaResult {
    mu0: number;
    sigma: number;
    lambda: number;
    L: number;
    points: EwmaPoint[];
    /** 第一個超出界限的點；沒有為 null */
    firstSignal: number | null;
    /** 穩態界限（點數很多時） */
    steadyUcl: number;
    steadyLcl: number;
}
export interface CusumResult {
    mu0: number;
    sigma: number;
    k: number;
    h: number;
    /** K、H 換算成量測單位 */
    K: number;
    H: number;
    points: CusumPoint[];
    shift: ShiftEstimate | null;
}
/** μ0 與 σ：有給用給的，沒給從資料估 */
export declare function baseline(values: number[], target?: number | null, sigma?: number | null): {
    mu0: number;
    sigma: number;
};
export declare function ewma(values: number[], options?: EwmaOptions): EwmaResult;
export declare function cusum(values: number[], options?: CusumOptions): CusumResult;
/** 從資料列取出數值（略過非數字），同時保留原始列的索引對應 */
export declare function extractSeries(data: (number | Record<string, any>)[], value?: string, label?: string): {
    values: number[];
    labels: string[];
    rows: number[];
};
/** EWMA 或 CUSUM 發出訊號的點（位置由小到大、不重複）；只看其中一種時傳 null */
export declare function signalPositions(ew: Pick<EwmaResult, 'points'> | null, cs: Pick<CusumResult, 'points'> | null): number[];
/** 從 from 往 dir 方向的下一個訊號點；沒有時為 null（from 為 null 時從頭 / 尾開始） */
export declare function nextSignal(signals: readonly number[], from: number | null, dir: 1 | -1): number | null;
