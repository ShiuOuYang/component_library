/**
 * 呼吸防護具定量密合度測試：每個動作量得一個密合係數（FF），
 * 整體密合係數 = 列入計算的動作數 ÷ Σ(1 ÷ FF)（調和平均），依面體類型的門檻判定（預設半面體 100、全面體 500）。
 * 預設動作採 OSHA 1910.134 附錄 A 的 8 個動作，其中「做鬼臉」不列入計算。
 */
export type FitMaskType = 'halfMask' | 'fullFace';
export interface FitExercise {
    id: string;
    label: string;
    /** 不列入整體計算 */
    excluded?: boolean;
}
export interface FitMask {
    id: string;
    name: string;
    type: FitMaskType;
    sizes?: string[];
}
export interface FitRecord {
    id: string;
    at: number;
    person: string;
    mask: string;
    maskName: string;
    maskType: FitMaskType;
    size?: string;
    factors: Record<string, number>;
    overall: number;
    pass: boolean;
    /** 下次測試期限（合格時） */
    nextDue?: number;
    by?: string;
}
export type FitRejectKind = 'noPerson' | 'noMask' | 'incomplete';
export type FitStatus = 'none' | 'valid' | 'dueSoon' | 'expired' | 'failed';
/** 預設動作 id（名稱來自語系 respiratorFit.defaultExercises）；grimace 不列入計算 */
export declare const DEFAULT_FIT_EXERCISES: readonly ["normal1", "deep", "sideToSide", "upDown", "talking", "grimace", "bending", "normal2"];
export type DefaultFitExerciseId = (typeof DEFAULT_FIT_EXERCISES)[number];
export declare const DEFAULT_FIT_PASS: Record<FitMaskType, number>;
/** 整體密合係數（取整數）；有列入計算的動作沒填時為 null */
export declare function fitOverall(exercises: readonly FitExercise[], factors: Record<string, number | null | undefined>): number | null;
/** 測試前檢查 */
export declare function checkFitTest(person: string, mask: FitMask | undefined, exercises: readonly FitExercise[], factors: Record<string, number | null | undefined>): FitRejectKind | null;
/** 加月份（月底對齊） */
export declare function fitAddMonths(at: number, months: number): number;
/** 某人目前的密合度狀態（以最新一筆為準）；dueSoon 為期限前 soonDays 天內 */
export declare function fitStatus(records: readonly FitRecord[], person: string, now: number, soonDays?: number): {
    status: FitStatus;
    latest?: FitRecord;
};
/** 下一個測試編號：FT-年月日-流水號 */
export declare function nextFitId(records: readonly FitRecord[], at?: number): string;
