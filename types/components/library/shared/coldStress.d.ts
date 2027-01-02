/**
 * 寒冷作業：以加拿大環境部公式算風寒溫度，依 ACGIH 寒冷作業作息表（4 小時班）決定每段最長作業時間與暖身休息次數。
 * 作息表的規律是溫度每冷一級、風速每強一級，就往嚴格方向移一級：
 * 一般休息 → 75 分 / 2 次 → 55 分 / 3 次 → 40 分 / 4 次 → 30 分 / 5 次 → 停止非緊急作業。
 */
export type ColdRisk = 'low' | 'moderate' | 'high' | 'veryHigh' | 'severe' | 'extreme';
export interface ColdSchedule {
    /** 嚴格程度：-1 為一般休息，0–4 為各級作息，5 為停止非緊急作業 */
    step: number;
    /** 每段最長作業分鐘數；一般休息或停止作業時為 null */
    maxWork: number | null;
    /** 4 小時內的暖身休息次數；停止作業時為 0 */
    breaks: number;
    cease: boolean;
}
export interface ColdEntry {
    id: string;
    person: string;
    /** 進入冷區時間 */
    at: number;
    /** 離開冷區時間 */
    out?: number;
    /** 進入時的每段最長作業分鐘數 */
    maxWork: number | null;
    by?: string;
}
export type ColdRejectKind = 'noPerson' | 'cease' | 'inside' | 'warmingUp' | 'notInside';
/** 風寒溫度（°C，取一位小數）；氣溫高於 10°C 或風速低於 4.8 km/h 時回傳氣溫 */
export declare function windChill(temp: number, windKmh: number): number;
/** 凍傷風險（依風寒溫度） */
export declare function coldRisk(wct: number): ColdRisk;
/** 作息（4 小時班）；氣溫往冷的方向取整、風速往強的方向歸級 */
export declare function coldSchedule(temp: number, windKmh: number): ColdSchedule;
/** 目前在冷區裡的人 */
export declare function coldInside(entries: readonly ColdEntry[]): ColdEntry[];
/** 最近一次離開冷區的紀錄 */
export declare function coldLastExit(entries: readonly ColdEntry[], person: string): ColdEntry | undefined;
/** 暖身還要幾毫秒（不需要時為 0） */
export declare function coldWarmupLeft(entries: readonly ColdEntry[], person: string, now: number, warmupMinutes?: number): number;
/** 進入冷區前檢查 */
export declare function checkColdEnter(entries: readonly ColdEntry[], person: string, now: number, schedule: ColdSchedule, warmupMinutes?: number): ColdRejectKind | null;
/** 下一個紀錄編號：CW-年月日-流水號 */
export declare function nextColdId(entries: readonly ColdEntry[], at?: number): string;
