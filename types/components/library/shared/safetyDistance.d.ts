/**
 * 光柵（電敏防護設備）最小安全距離，依 ISO 13855：S = K × T + C。
 * T = 光柵反應時間 + 機台停止時間（含控制系統）；量測的停止時間可乘上餘裕係數。
 * 垂直進入：解析度 d ≤ 40 mm 時 C = 8 × (d − 14)（不小於 0），先以 K = 2000 mm/s 計算，
 *   結果 < 100 取 100；> 500 時改用 K = 1600 重算，但不小於 500。
 *   d > 40 mm 時只能偵測手臂或身體，K = 1600，C = 850。
 * 水平進入（偵測區與地面平行）：K = 1600，C = 1200 − 0.4 × H（不小於 850），H 為偵測區離地高度；d ≤ (H ÷ 15) + 50。
 */
export type SdApproach = 'normal' | 'parallel';
export interface SdInput {
    approach: SdApproach;
    /** 光柵反應時間 ms */
    lightCurtainMs: number;
    /** 機台停止時間 ms（含控制系統） */
    stopMs: number;
    /** 停止時間餘裕係數（如 1.2 表示加 20%） */
    stopFactor?: number;
    /** 偵測能力（解析度）mm */
    resolution: number;
    /** 偵測區離地高度 mm（水平進入用） */
    height?: number;
}
export interface SdResult {
    /** 總反應時間 ms */
    totalMs: number;
    /** 採用的接近速度 mm/s */
    k: number;
    /** 侵入距離 mm */
    c: number;
    /** 最小安全距離 mm（向上取整） */
    distance: number;
    /** 水平進入時，此高度允許的最大解析度 */
    maxResolution?: number;
    /** 是否以下限或上限調整 */
    clamped?: 'min100' | 'min500' | 'min850';
}
export type SdIssue = 'tooClose' | 'resolutionTooCoarse' | 'heightOutOfRange';
export type SdRejectKind = 'noTime' | 'noResolution' | 'noHeight';
/** 計算前檢查 */
export declare function checkSdInput(input: Partial<SdInput>): SdRejectKind | null;
/** 最小安全距離 */
export declare function safetyDistance(input: SdInput): SdResult;
/** 實際安裝距離與條件的問題 */
export declare function sdIssues(input: SdInput, result: SdResult, actual?: number | null): SdIssue[];
/** 給定安裝距離時，機台停止時間（量測值，乘係數前）最多能多長；連 0 都放不下時為 null */
export declare function sdMaxStopMs(input: SdInput, actual: number): number | null;
export interface SdRecord {
    id: string;
    at: number;
    machine: string;
    input: SdInput;
    result: SdResult;
    /** 實際安裝距離 mm */
    actual: number;
    issues: SdIssue[];
    pass: boolean;
    by?: string;
}
/** 下一個確認編號：SD-年月日-流水號 */
export declare function nextSdId(records: readonly SdRecord[], at?: number): string;
