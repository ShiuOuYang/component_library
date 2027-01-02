/**
 * 壓降式洩漏測試：充氣到測試壓力、穩壓後量測起始壓力 p1，經過 seconds 秒量測結束壓力 p2。
 * 洩漏率（sccm，標準狀態每分鐘毫升）= 測試容積 mL × (壓降 kPa ÷ 101.325) ÷ (秒數 ÷ 60)。
 * 有填充壓力時，起始壓力低於填充壓力 grossPct% 以上視為大漏（保不住壓）。
 */
export interface LeakConditions {
    /** 測試容積（工件內部 + 治具管路）mL */
    volume: number;
    /** 測試時間（秒） */
    seconds: number;
    /** 洩漏率上限 sccm */
    limit: number;
    /** 填充壓力 kPa（選填，用於判斷大漏） */
    fill?: number;
    /** 起始壓力低於填充壓力多少百分比視為大漏，預設 10 */
    grossPct?: number;
}
export interface LeakReadings {
    /** 起始壓力 kPa */
    p1: number;
    /** 結束壓力 kPa */
    p2: number;
}
export type LeakVerdict = 'pass' | 'fail' | 'gross';
export interface LeakResult {
    /** 壓降 kPa */
    dp: number;
    /** 洩漏率 sccm */
    rate: number;
    /** 上限對應的允許壓降 kPa */
    maxDp: number;
    verdict: LeakVerdict;
}
export interface LeakRecord {
    id: string;
    at: number;
    serial: string;
    conditions: LeakConditions;
    readings: LeakReadings;
    result: LeakResult;
    by?: string;
}
/** 洩漏率 sccm */
export declare function leakRate(volume: number, dp: number, seconds: number): number;
/** 上限對應的允許壓降 kPa */
export declare function leakMaxDrop(c: Pick<LeakConditions, 'volume' | 'seconds' | 'limit'>): number;
/** 判定結果 */
export declare function leakEvaluate(c: LeakConditions, r: LeakReadings): LeakResult;
export type LeakRejectKind = 'noSerial' | 'noConditions' | 'noReadings' | 'pressureRise';
/** 欄位檢查 */
export declare function checkLeakInput(c: Partial<LeakConditions>, r: Partial<Record<keyof LeakReadings, number | null>>): Exclude<LeakRejectKind, 'noSerial'> | null;
/** 統計良率 */
export declare function leakSummary(records: readonly LeakRecord[]): {
    total: number;
    pass: number;
    fail: number;
    gross: number;
    yieldPct: number | null;
};
/** 下一個測試編號：LK-年月日-流水號 */
export declare function nextLeakId(records: readonly LeakRecord[], at?: number): string;
