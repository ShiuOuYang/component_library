/**
 * 墜落淨空距離：使用全身背負式安全帶時，掛點下方需要多少淨空才不會撞到下層地面或障礙物。
 * 自由落下 = 繫索長度 + D 環高度 − 掛點離作業面高度（不小於 0）；自動捲揚式（SRL）用器材標示的鎖止距離。
 * 所需淨空（從作業面往下）= 自由落下 + 緩衝伸長 + 背帶伸長 + 安全餘裕 + 擺盪下降。
 * 擺盪下降 = R − √(R² − 水平偏移²)，R 為掛點到 D 環的繩長。自由落下超過 1.8 m 即不符合。
 */
export type FallDevice = 'lanyard' | 'srl';
export interface FallInput {
    device: FallDevice;
    /** 掛點離作業面高度 m（低於腳下為負值） */
    anchorHeight: number;
    /** 繫索長度 m（lanyard） */
    lanyard?: number;
    /** 緩衝伸長 m；預設 lanyard 1.07、srl 0.6 */
    deceleration?: number;
    /** SRL 鎖止前的自由落下 m，預設 0.6 */
    srlFreeFall?: number;
    /** D 環離腳底高度 m，預設 1.5 */
    dRing?: number;
    /** 背帶伸長 m，預設 0.3 */
    stretch?: number;
    /** 安全餘裕 m，預設 1 */
    margin?: number;
    /** 與掛點的水平偏移 m */
    offset?: number;
}
export interface FallResult {
    freeFall: number;
    deceleration: number;
    stretch: number;
    margin: number;
    swing: number;
    /** 所需淨空（作業面以下）m */
    required: number;
}
export type FallIssue = 'freeFallOver' | 'insufficient' | 'anchorBelowDRing' | 'swing';
export type FallRejectKind = 'noAnchor' | 'noLanyard' | 'noAvailable';
export declare const FALL_MAX_FREE_FALL = 1.8;
/** 會讓評估不合格的問題；其餘為警示 */
export declare const FALL_BLOCKING: readonly FallIssue[];
export declare const FALL_DEFAULTS: {
    readonly dRing: 1.5;
    readonly stretch: 0.3;
    readonly margin: 1;
    readonly lanyardDecel: 1.07;
    readonly srlDecel: 0.6;
    readonly srlFreeFall: 0.6;
};
/** 計算淨空需求 */
export declare function fallClearance(input: FallInput): FallResult;
/** 問題清單；available 為作業面到下層地面或障礙物的距離 */
export declare function fallIssues(input: FallInput, result: FallResult, available?: number | null): FallIssue[];
/** 計算前檢查 */
export declare function checkFallInput(input: Partial<FallInput>, available?: number | null): FallRejectKind | null;
export interface FallRecord {
    id: string;
    at: number;
    location: string;
    worker?: string;
    input: FallInput;
    result: FallResult;
    available: number;
    issues: FallIssue[];
    pass: boolean;
    by?: string;
}
/** 下一個評估編號：FC-年月日-流水號 */
export declare function nextFallId(records: readonly FallRecord[], at?: number): string;
