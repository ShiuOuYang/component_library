export interface SurvivalRecord {
    time: number;
    /** true：在 time 故障（事件發生）；false：在 time 結束觀察（設限） */
    event: boolean;
    datum: Record<string, any>;
}
export interface SurvivalStep {
    /** 時間；第一步為 0 */
    time: number;
    /** 這個時間點之前仍在觀察的數量 */
    atRisk: number;
    /** 這個時間點的故障數 */
    events: number;
    /** 這個時間點的設限數 */
    censored: number;
    /** 撐過這個時間點的比例（0～1） */
    survival: number;
    /** 信賴區間（log-log 轉換）；第一步與 survival 為 0 / 1 時等於 survival */
    lower: number;
    upper: number;
}
export interface SurvivalGroup {
    key: string;
    records: SurvivalRecord[];
    steps: SurvivalStep[];
    n: number;
    events: number;
    /** 中位壽命：存活比例第一次 ≤ 50% 的時間；沒降到 50% 時為 null */
    median: number | null;
}
export interface SurvivalOptions {
    timeField: string;
    /** 事件欄位：true / 1 / 'failure' 等視為故障，其餘視為設限 */
    eventField: string;
    groupField?: string;
    /** 組的順序；沒列到的組依出現順序接在後面 */
    groups?: string[];
    confidence?: number;
}
/** 事件欄位轉成 true（故障）/ false（設限） */
export declare function isEvent(v: unknown): boolean;
/**
 * Kaplan–Meier 估計
 * - 同一時間點同時有故障與設限時，設限視為發生在故障之後（慣例）
 * - 信賴區間用 Greenwood 變異數加 log(−log S) 轉換，不會超出 0～1
 */
export declare function kaplanMeier(records: readonly SurvivalRecord[], confidence?: number): SurvivalStep[];
/** 時間 t 在哪一步（t 之前最後一步；比第一步早時是第一步） */
export declare function stepAt(steps: readonly SurvivalStep[], t: number): SurvivalStep | null;
/** 時間 t 的存活比例（階梯函數：t 之前最後一步的值） */
export declare function survivalAt(steps: readonly SurvivalStep[], t: number): number | null;
/** 存活比例第一次 ≤ p 的時間（p = 0.5 為中位壽命）；沒降到時為 null */
export declare function survivalQuantile(steps: readonly SurvivalStep[], p?: number): number | null;
/** 依組整理並計算 */
export declare function survivalGroups(data: readonly Record<string, any>[], opts: SurvivalOptions): SurvivalGroup[];
/** 卡方分配上尾機率 */
export declare function chiSquareP(stat: number, df: number): number;
/**
 * Log-rank 檢定：各組的存活曲線是否相同
 * @returns 卡方值、自由度、p 值；少於兩組或沒有故障時為 null
 */
export declare function logRank(groups: readonly SurvivalGroup[]): {
    chi2: number;
    df: number;
    p: number;
} | null;
/** 仍在觀察的數量（時間 t 當下還沒故障也還沒結束觀察） */
export declare function numberAtRisk(group: SurvivalGroup, t: number): number;
/**
 * 限制平均壽命：0 到 tau 之間存活曲線下的面積。
 * 有設限時整體平均算不出來（最長的還沒壞），只比較到共同的時間 tau 才公平。
 */
export declare function restrictedMean(steps: readonly SurvivalStep[], tau: number): number;
export interface SurvivalComparison {
    key: string;
    /** 限制平均壽命的差（這一組 − 基準組） */
    diff: number;
    /** 兩兩 log-rank 檢定的 p 值，已做 Holm 校正；算不出來時為 null */
    p: number | null;
}
/** 基準組與其他各組兩兩比較；tau 是各組最後觀察時間中最早的一個 */
export declare function compareSurvival(groups: readonly SurvivalGroup[], baseKey: string): {
    tau: number;
    items: SurvivalComparison[];
} | null;
