/**
 * 防護具發放：依崗位應配的防護具與更換週期判斷該不該發，記錄尺寸與原因。
 */
export interface PpeItem {
    id: string;
    name: string;
    /** 更換週期（天） */
    lifeDays: number;
    /** 有尺寸時發放要選尺寸 */
    sizes?: string[];
}
export interface PpeRole {
    id: string;
    name: string;
    /** 應配的防護具 id */
    items: string[];
}
export interface PpePerson {
    id: string;
    name: string;
    role: string;
    /** 各防護具的慣用尺寸 */
    sizes?: Record<string, string>;
}
/** 首次發放、到期更換、損壞、遺失 */
export type PpeReason = 'new' | 'due' | 'damaged' | 'lost';
export interface PpeIssueRecord {
    id: string;
    at: number;
    person: string;
    item: string;
    size?: string;
    reason: PpeReason;
    by?: string;
}
export type PpeState = 'missing' | 'ok' | 'dueSoon' | 'due';
export interface PpeItemStatus {
    item: string;
    state: PpeState;
    last: PpeIssueRecord | null;
    /** 下次更換日；沒領過時為 null */
    dueAt: number | null;
    /** 距離更換日的天數（過期為負）；沒領過時為 null */
    daysLeft: number | null;
}
export type PpeRejectKind = 'unknownPerson' | 'unknownItem' | 'notRequired' | 'noSize' | 'tooEarly';
export declare function findPpePerson(people: readonly PpePerson[], code: string): PpePerson | null;
/** 這個人最近一次領這項防護具 */
export declare function lastPpeIssue(records: readonly PpeIssueRecord[], person: string, item: string): PpeIssueRecord | null;
/** 這個人應配的各項防護具狀態 */
export declare function ppeStatus(person: PpePerson, roles: readonly PpeRole[], items: readonly PpeItem[], records: readonly PpeIssueRecord[], now?: number, warnDays?: number): PpeItemStatus[];
/** 依目前狀態建議的發放原因 */
export declare function suggestPpeReason(state: PpeState): PpeReason;
/** 發放前檢查；損壞與遺失可以提早換 */
export declare function checkPpeIssue(person: PpePerson | null, itemId: string, reason: PpeReason, size: string | undefined, roles: readonly PpeRole[], items: readonly PpeItem[], records: readonly PpeIssueRecord[], now?: number): PpeRejectKind | null;
/** 下一個發放編號：PPE-年月日-流水號 */
export declare function nextPpeIssueId(records: readonly PpeIssueRecord[], at?: number): string;
