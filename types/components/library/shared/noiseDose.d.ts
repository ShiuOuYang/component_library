/**
 * 噪音暴露劑量：依各作業段落的音壓級（dBA）與時間累計劑量，換算八小時時量平均音壓級（TWA）。
 * 預設以 90 dBA 為八小時容許值、5 dB 交換率；任何時間不得超過 ceiling（預設 115 dBA）。
 */
export interface NoiseSegment {
    /** 作業或地點 */
    label?: string;
    /** 音壓級 dBA */
    level: number;
    /** 暴露分鐘 */
    minutes: number;
}
export interface NoiseOptions {
    /** 八小時容許音壓級 */
    criterion?: number;
    /** 交換率（dB） */
    exchange?: number;
    /** 低於這個音壓級不列入劑量 */
    cutoff?: number;
    /** 任何時間不得超過的音壓級 */
    ceiling?: number;
    /** 行動值（劑量比例），達到時要實施聽力保護 */
    actionDose?: number;
}
export type NoiseLevel = 'ok' | 'action' | 'over' | 'ceiling';
export interface NoiseResult {
    /** 劑量（1 = 100%） */
    dose: number;
    /** 劑量百分比，取一位小數 */
    pct: number;
    /** 八小時時量平均音壓級；沒有列入的暴露時為 null */
    twa: number | null;
    totalMinutes: number;
    level: NoiseLevel;
    /** 各段落的劑量（與輸入順序相同） */
    segments: number[];
}
export interface NoiseRecord {
    id: string;
    at: number;
    worker: string;
    segments: NoiseSegment[];
    dose: number;
    pct: number;
    twa: number | null;
    level: NoiseLevel;
    by?: string;
}
export type NoiseRejectKind = 'noLevel' | 'noMinutes' | 'noWorker' | 'noSegments';
/** 某音壓級的容許暴露時間（小時） */
export declare function noiseAllowedHours(level: number, opts?: NoiseOptions): number;
/** 累計劑量與 TWA */
export declare function noiseDose(segments: readonly NoiseSegment[], opts?: NoiseOptions): NoiseResult;
/** 在某音壓級下還能暴露幾分鐘才到 100% 劑量（已超過時為 0；低於 cutoff 為 Infinity） */
export declare function noiseMinutesLeft(level: number, usedDose: number, opts?: NoiseOptions): number;
/** 新增段落前檢查 */
export declare function checkNoiseSegment(seg: {
    level?: number | null;
    minutes?: number | null;
}): NoiseRejectKind | null;
/** 下一個紀錄編號：ND-年月日-流水號 */
export declare function nextNoiseId(records: readonly NoiseRecord[], at?: number): string;
