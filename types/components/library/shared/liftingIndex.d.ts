/**
 * NIOSH 修訂抬舉公式（公制）：建議重量上限 RWL = 23 kg × HM × VM × DM × AM × FM × CM，
 * 抬舉指數 LI = 負重 ÷ RWL。超出公式適用範圍的係數為 0。
 */
/** 握持：良好、普通、不良 */
export type LiftCoupling = 'good' | 'fair' | 'poor';
/** 連續作業時間：1 小時內、2 小時內、8 小時內 */
export type LiftDuration = 'short' | 'moderate' | 'long';
export type LiftRisk = 'low' | 'moderate' | 'high';
export type LiftFactor = 'hm' | 'vm' | 'dm' | 'am' | 'fm' | 'cm';
/** 手的位置：水平距離 h（cm，兩腳踝中點到手）、垂直高度 v（cm，離地）、扭轉角度 a（度） */
export interface LiftPoint {
    h: number;
    v: number;
    a: number;
}
export interface LiftTask {
    /** 負重（kg） */
    load: number;
    origin: LiftPoint;
    dest: LiftPoint;
    /** 每分鐘抬舉次數 */
    freq: number;
    duration: LiftDuration;
    coupling: LiftCoupling;
    /** 終點需要精準放置時也要評估終點 */
    destControl?: boolean;
}
export type LiftMultipliers = Record<LiftFactor, number>;
export interface LiftPointResult {
    rwl: number;
    /** RWL 為 0 時為 Infinity */
    li: number;
    multipliers: LiftMultipliers;
    /** 係數最小、最該改善的項目 */
    limiting: LiftFactor;
    /** 超出適用範圍（係數為 0）的項目 */
    outside: LiftFactor[];
}
export interface LiftResult {
    origin: LiftPointResult;
    dest: LiftPointResult | null;
    /** 起點與終點取較大的 LI */
    li: number;
    rwl: number;
    risk: LiftRisk;
}
export declare const LIFT_FACTORS: readonly LiftFactor[];
export declare const LIFT_LOAD_CONSTANT = 23;
export declare function liftHm(h: number): number;
export declare function liftVm(v: number): number;
export declare function liftDm(d: number): number;
export declare function liftAm(a: number): number;
/** 查頻率係數；介於表格之間時取較高頻率那一列（保守） */
export declare function liftFm(freq: number, duration: LiftDuration, originV: number): number;
export declare function liftCm(coupling: LiftCoupling, v: number): number;
export declare function liftRisk(li: number, limits?: {
    moderate: number;
    high: number;
}): LiftRisk;
/** 評估一項抬舉作業 */
export declare function liftingIndex(task: LiftTask, limits?: {
    moderate: number;
    high: number;
}): LiftResult;
export interface LiftAssessment {
    id: string;
    at: number;
    name: string;
    task: LiftTask;
    li: number;
    rwl: number;
    risk: LiftRisk;
    by?: string;
}
export type LiftRejectKind = 'noName' | 'noLoad' | 'noFreq';
export declare function checkLiftTask(name: string, task: LiftTask): LiftRejectKind | null;
/** 下一個評估編號：LI-年月日-流水號 */
export declare function nextLiftId(list: readonly LiftAssessment[], at?: number): string;
