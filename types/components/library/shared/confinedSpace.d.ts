/**
 * 局限空間進出管制：進入前要有監視人、氣體測定合格且未逾時、人數未滿；記錄進出、監視人交接與氣體測定。
 */
import { type GasLimit } from './workPermit';
export interface CsSpace {
    id: string;
    name: string;
    /** 同時在內人數上限 */
    maxEntrants: number;
    /** 氣體測定有效分鐘數，逾時要重測 */
    gasMinutes: number;
    gases: GasLimit[];
}
export interface CsPerson {
    id: string;
    name: string;
    /** 受過進入訓練（預設 true） */
    canEnter?: boolean;
    /** 可擔任監視人 */
    canAttend?: boolean;
}
/** 進入、離開、氣體測定、監視人交接（person 為空字串表示監視人離開） */
export type CsEntryKind = 'in' | 'out' | 'gas' | 'attendant';
export interface CsEntry {
    id: string;
    at: number;
    kind: CsEntryKind;
    person?: string;
    values?: Record<string, number>;
    by?: string;
}
export type CsGasState = 'none' | 'ok' | 'stale' | 'bad';
export type CsRejectKind = 'unknownPerson' | 'notQualified' | 'alreadyInside' | 'notInside' | 'noAttendant' | 'isAttendant' | 'notAttendant' | 'full' | 'noGas' | 'gasStale' | 'gasBad' | 'gasIncomplete' | 'peopleInside';
export declare function findCsPerson(people: readonly CsPerson[], code: string): CsPerson | null;
/** 目前在內的人與進入時間（依進入先後） */
export declare function csInside(log: readonly CsEntry[]): {
    person: string;
    since: number;
}[];
/** 目前的監視人 */
export declare function csAttendant(log: readonly CsEntry[]): string | null;
export declare function csLastGas(log: readonly CsEntry[]): CsEntry | null;
/** 超出範圍或沒填的氣體 id */
export declare function csGasFailures(gases: readonly GasLimit[], values?: Record<string, number>): string[];
export declare function csGasState(space: CsSpace, log: readonly CsEntry[], now?: number): CsGasState;
/** 進入前檢查 */
export declare function checkCsEntry(space: CsSpace, people: readonly CsPerson[], log: readonly CsEntry[], code: string, now?: number): CsRejectKind | null;
/** 指派或交接監視人；傳 null 表示監視人離開 */
export declare function checkCsAttendant(people: readonly CsPerson[], log: readonly CsEntry[], code: string | null): CsRejectKind | null;
/** 下一個紀錄編號：CSE-年月日-流水號 */
export declare function nextCsEntryId(log: readonly CsEntry[], at?: number): string;
