/**
 * 輻射工作人員劑量累積：以人員劑量計每月讀值（深部劑量 Hp(10)、淺部劑量 Hp(0.07)）
 * 累計當年與連續五年劑量，對照年限值、五年限值與皮膚限值，單月超過調查基準時需調查。
 */
export interface DoseReading {
    id: string;
    person: string;
    /** 'YYYY-MM' */
    period: string;
    /** 深部等效劑量 Hp(10)，mSv */
    hp10: number;
    /** 淺部等效劑量 Hp(0.07)，mSv（選填） */
    hp007?: number;
    at: number;
    by?: string;
}
export interface DoseLimits {
    /** 單一年有效劑量上限 */
    annual: number;
    /** 連續五年有效劑量上限 */
    fiveYear: number;
    /** 皮膚（淺部）年劑量上限 */
    skin: number;
    /** 年累計達此值開始警示（五年平均值） */
    annualWarn: number;
    /** 單月深部劑量調查基準 */
    investigate: number;
}
export declare const DOSE_LIMITS: DoseLimits;
export type DoseStatus = 'ok' | 'investigate' | 'warn' | 'over';
export interface DoseTotals {
    person: string;
    year: number;
    /** 當年深部劑量累計 */
    ytd: number;
    /** 連續五年（含當年）累計 */
    fiveYear: number;
    /** 當年淺部劑量累計 */
    skin: number;
    /** 當年 1–12 月深部劑量（無讀值為 null） */
    months: (number | null)[];
    /** 當年超過調查基準的月份（1–12） */
    flagged: number[];
}
export declare function parsePeriod(p: string): {
    year: number;
    month: number;
} | null;
export declare function doseTotals(readings: readonly DoseReading[], person: string, year: number, limits?: DoseLimits): DoseTotals;
/** 超限 > 警示 > 調查 > 正常 */
export declare function doseStatus(t: DoseTotals, limits?: DoseLimits): DoseStatus;
/** 今年剩餘可接受劑量（取年限值與五年限值剩餘中較小者） */
export declare function doseHeadroom(t: DoseTotals, limits?: DoseLimits): number;
export type DoseRejectKind = 'noPerson' | 'badPeriod' | 'badValue' | 'duplicate';
export declare function checkDoseReading(readings: readonly DoseReading[], r: Pick<DoseReading, 'person' | 'period' | 'hp10' | 'hp007'>): DoseRejectKind | null;
export declare function nextDoseId(readings: readonly DoseReading[], period: string): string;
