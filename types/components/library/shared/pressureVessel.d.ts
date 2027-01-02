/**
 * 壓力容器、鍋爐與安全閥定期檢查：依各設備的檢查週期算出下次到期日，
 * 標示即將到期與逾期；不合格的設備在複檢合格前列為停用。
 */
export declare const PRESSURE_KINDS: readonly ["vessel", "boiler", "valve", "gauge"];
export type PressureKind = (typeof PRESSURE_KINDS)[number];
export interface PressureItem {
    id: string;
    /** 設備編號／銘牌號 */
    tag: string;
    name: string;
    kind: PressureKind;
    location?: string;
    /** 檢查週期（天） */
    interval: number;
    /** 最近一次檢查時間 */
    lastAt?: number;
    lastResult?: PressureResult;
}
export type PressureResult = 'pass' | 'conditional' | 'fail';
export interface PressureInspection {
    id: string;
    item: string;
    at: number;
    result: PressureResult;
    note?: string;
    by?: string;
}
export type PressureState = 'ok' | 'soon' | 'overdue' | 'failed' | 'new';
export declare function pressureDue(item: PressureItem): number | null;
/** 剩餘天數（無條件進位；逾期為負） */
export declare function pressureDaysLeft(item: PressureItem, now?: number): number | null;
/** 不合格優先，其次從未檢查、逾期、即將到期 */
export declare function pressureState(item: PressureItem, now?: number, soonDays?: number): PressureState;
/** 依急迫程度排序：狀態，再依剩餘天數 */
export declare function sortPressureItems(items: readonly PressureItem[], now?: number, soonDays?: number): PressureItem[];
export declare function nextPressureId(records: readonly PressureInspection[], at?: number): string;
export type PressureRejectKind = 'notFound' | 'noNote';
