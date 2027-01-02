/**
 * 聽力閾值偏移（Standard Threshold Shift）：比較年度聽力檢查與基準聽力圖，
 * 任一耳在 2000、3000、4000 Hz 的平均閾值比基準升高達 sts dB（預設 10）即為閾值偏移；
 * 偏移且該耳目前平均達 recordable dB（預設 25）時列為需記錄的聽力損失。
 */
export declare const HEARING_FREQS: readonly [500, 1000, 2000, 3000, 4000, 6000, 8000];
export type HearingFreq = (typeof HEARING_FREQS)[number];
/** 判斷閾值偏移用的頻率 */
export declare const STS_FREQS: readonly HearingFreq[];
export type Ear = 'left' | 'right';
export declare const EARS: readonly Ear[];
/** 聽力圖：各耳各頻率的聽閾 dB HL */
export type Audiogram = Record<Ear, Partial<Record<HearingFreq, number>>>;
export interface HearingTest {
    id: string;
    person: string;
    at: number;
    audiogram: Audiogram;
    /** 是否作為（新的）基準 */
    baseline?: boolean;
    /** 記錄當下與基準比較的結果（作為基準的那筆沒有） */
    shift?: HearingShiftResult;
    by?: string;
}
export interface EarShift {
    /** 基準在 2k/3k/4k 的平均 */
    base: number | null;
    /** 本次在 2k/3k/4k 的平均 */
    avg: number | null;
    /** 平均升高 dB */
    shift: number | null;
    sts: boolean;
    recordable: boolean;
}
export type HearingShiftResult = Record<Ear, EarShift> & {
    sts: boolean;
    recordable: boolean;
};
/** 2k/3k/4k 平均；任一頻率缺值時為 null */
export declare function stsAverage(levels: Partial<Record<HearingFreq, number>>): number | null;
/** 比較本次與基準 */
export declare function hearingShift(baseline: Audiogram, current: Audiogram, opts?: {
    sts?: number;
    recordable?: number;
}): HearingShiftResult;
/** 某人目前的基準：最近一筆標記 baseline 的紀錄，沒有則用最早一筆 */
export declare function hearingBaseline(tests: readonly HearingTest[], person: string): HearingTest | undefined;
export type HearingRejectKind = 'noPerson' | 'incomplete' | 'outOfRange';
/** 檢查聽力圖：兩耳的 2k/3k/4k 必填，數值需在 -10 ~ 120 dB */
export declare function checkAudiogram(a: Audiogram): 'incomplete' | 'outOfRange' | null;
/** 下一個檢查編號：HR-年月日-流水號 */
export declare function nextHearingId(tests: readonly HearingTest[], at?: number): string;
