/**
 * 設備可靠度：由故障紀錄算出 MTBF、MTTR、可用度，並依目標值分成四個象限。
 *
 * - 觀察期間 T（小時）內，與期間重疊的故障停機時間合併後加總為停機時間（重疊的紀錄不重複計算）
 * - 故障次數 = 期間內開始的故障筆數
 * - MTBF（平均故障間隔）= 運轉時間 ÷ 故障次數；MTTR（平均修復時間）= 停機時間 ÷ 故障次數
 * - 可用度 = 運轉時間 ÷ T（也等於 MTBF ÷ (MTBF + MTTR)）
 * - 象限（以目標值或中位數為界）：
 *     good           少壞、好修
 *     reliability    常壞但好修 → 可靠度問題（預防保養、根因分析）
 *     maintainability 少壞但難修 → 維修性問題（備品、技能、維修手冊）
 *     critical       常壞又難修 → 優先處理
 */
export interface FailureEvent {
    equipment: string;
    /** 故障開始（ISO 字串或毫秒） */
    start: string | number;
    /** 修復完成（ISO 字串或毫秒） */
    end: string | number;
}
export interface ReliabilityStat {
    equipment: string;
    failures: number;
    /** 停機小時 */
    downtime: number;
    /** 運轉小時 */
    uptime: number;
    /** 小時；沒有故障時為 null */
    mtbf: number | null;
    mttr: number | null;
    /** 0–1；觀察期間為 0 時為 null */
    availability: number | null;
}
export type ReliabilityQuadrant = 'good' | 'reliability' | 'maintainability' | 'critical';
/**
 * 各設備在 [start, end) 期間的可靠度統計。
 * equipments 給了時，沒有故障的設備也列出來（mtbf / mttr 為 null）；順序依 equipments，其餘依第一次出現。
 */
export declare function reliabilityStats(events: FailureEvent[], start: string | number, end: string | number, equipments?: string[]): ReliabilityStat[];
export declare function median(values: number[]): number | null;
/** 象限界線：有給目標值就用，否則用有故障設備的中位數 */
export declare function quadrantTargets(stats: ReliabilityStat[], targets?: {
    mtbf?: number;
    mttr?: number;
}): {
    mtbf: number | null;
    mttr: number | null;
};
/** MTBF 低於界線算常壞、MTTR 高於界線算難修（剛好等於界線算好） */
export declare function reliabilityQuadrant(stat: ReliabilityStat, targets: {
    mtbf: number | null;
    mttr: number | null;
}): ReliabilityQuadrant | null;
export interface ReliabilityPeriod {
    label: string;
    start: string | number;
    end: string | number;
}
/** 某台設備在各期間的統計（看改善軌跡） */
export declare function reliabilityTrail(events: FailureEvent[], equipment: string, periods: ReliabilityPeriod[]): (ReliabilityStat & {
    label: string;
})[];
/** 某個象限的設備，依停機時間由多到少 */
export declare function quadrantMembers(stats: readonly ReliabilityStat[], targets: {
    mtbf: number | null;
    mttr: number | null;
}, quadrant: ReliabilityQuadrant): ReliabilityStat[];
/** 拖曳界線時取兩位有效數字（非正數或非有限值為 0） */
export declare function niceTarget(v: number): number;
