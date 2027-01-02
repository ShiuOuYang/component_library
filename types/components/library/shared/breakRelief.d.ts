/**
 * 輪休頂班：作業員輪流休息，休息時要有會那一站的頂班員頂上；同一班每人休一次，逾時回崗要提醒。
 */
export interface BrStation {
    id: string;
    name: string;
}
export interface BrPerson {
    id: string;
    name: string;
    /** 固定站別；頂班員沒有 */
    station?: string;
    /** 頂班員會做的站別 */
    canCover?: string[];
}
export interface BrEntry {
    id: string;
    at: number;
    kind: 'out' | 'back';
    person: string;
    /** 休息時由誰頂班 */
    reliever?: string;
    by?: string;
}
export interface BrBreak {
    person: string;
    station: string;
    reliever: string;
    since: number;
}
export type BrStationState = 'working' | 'onBreak' | 'overdue' | 'done';
export type BrRejectKind = 'unknownPerson' | 'noStation' | 'onBreak' | 'hadBreak' | 'notOnBreak' | 'noReliever' | 'relieverBusy' | 'relieverNotQualified';
export declare function findBrPerson(people: readonly BrPerson[], code: string): BrPerson | null;
/** 目前休息中的人 */
export declare function brOnBreak(people: readonly BrPerson[], log: readonly BrEntry[], shiftStart?: number): BrBreak[];
/** 這一班已經休完的人 */
export declare function brTaken(log: readonly BrEntry[], shiftStart?: number): Set<string>;
/** 會做這一站、目前沒在頂班的頂班員（有固定站別的作業員不頂班，免得自己那一站沒人） */
export declare function brAvailableRelievers(people: readonly BrPerson[], log: readonly BrEntry[], station: string, shiftStart?: number): BrPerson[];
export declare function brStationState(person: BrPerson, people: readonly BrPerson[], log: readonly BrEntry[], now?: number, breakMinutes?: number, shiftStart?: number): BrStationState;
/** 送去休息前的檢查；reliever 不給時不檢查頂班員 */
export declare function checkBrOut(people: readonly BrPerson[], log: readonly BrEntry[], code: string, reliever: string | undefined, shiftStart?: number): BrRejectKind | null;
/** 下一個紀錄編號：BR-年月日-流水號 */
export declare function nextBrId(log: readonly BrEntry[], at?: number): string;
