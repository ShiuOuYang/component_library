/**
 * 接地電阻量測（三點電位降法）：輔助電流極打在遠處，電位極分別放在 52%、62%、72% 距離量測。
 * 三個讀值彼此接近（52% 與 72% 都在 62% 讀值的 ±tolerance% 內）才代表電極距離足夠、量測有效，
 * 有效時以 62% 讀值為接地電阻並與接地種類的上限比較。
 */
export type GroundKind = 'special' | 'type1' | 'type2' | 'type3' | 'lightning';
/** 各接地種類的電阻上限（Ω） */
export declare const GROUND_LIMITS: Record<GroundKind, number>;
export interface GroundPoint {
    id: string;
    name: string;
    kind: GroundKind;
    /** 覆寫上限 Ω */
    limit?: number;
}
export interface GroundReadings {
    /** 電位極在 52% 距離的讀值 Ω */
    r52: number;
    r62: number;
    r72: number;
}
export interface GroundEvaluation {
    /** 接地電阻（62% 讀值）Ω */
    resistance: number;
    /** 52% 與 72% 讀值偏離 62% 讀值的最大百分比 */
    spread: number;
    /** 讀值穩定、量測有效 */
    valid: boolean;
    /** 有效且不超過上限 */
    pass: boolean;
}
export interface GroundTest extends GroundEvaluation {
    id: string;
    pointId: string;
    at: number;
    readings: GroundReadings;
    limit: number;
    by?: string;
}
/** 接地點的上限 */
export declare function groundLimit(point: Pick<GroundPoint, 'kind' | 'limit'>): number;
/** 52% / 72% 讀值偏離 62% 讀值的最大百分比，四捨五入到 0.1 */
export declare function groundSpread(r: GroundReadings): number;
/** 判定量測結果 */
export declare function groundEvaluate(r: GroundReadings, limit: number, tolerance?: number): GroundEvaluation;
export type GroundRejectKind = 'noPoint' | 'noReadings' | 'unstable';
/** 讀值是否齊全 */
export declare function checkGroundReadings(r: Partial<Record<keyof GroundReadings, number | null>>): 'noReadings' | null;
export type GroundDueState = 'never' | 'ok' | 'soon' | 'overdue';
export interface GroundDue {
    state: GroundDueState;
    /** 下次應量測時間 */
    dueAt?: number;
    /** 距到期天數（負數為逾期） */
    daysLeft?: number;
}
/** 依最後一次量測推算到期狀態 */
export declare function groundDue(lastAt: number | undefined, now: number, intervalDays?: number, soonDays?: number): GroundDue;
/** 每個接地點最近一次有效量測 */
export declare function latestGroundTests(tests: readonly GroundTest[]): Map<string, GroundTest>;
/** 下一個量測編號：GR-年月日-流水號 */
export declare function nextGroundTestId(tests: readonly GroundTest[], at?: number): string;
