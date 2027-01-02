/**
 * 動火後火警監視：動火作業結束後指派監火人留守一段時間（預設 60 分鐘），
 * 期間每個巡查間隔（預設 15 分鐘）內都要巡查一次；時間到且每個間隔都有巡查才能結案。
 * 漏掉的間隔無法補，只能重新計時；發現異常處理後也要重新計時。
 */
export interface FwCheck {
    at: number;
    by?: string;
}
export interface FwAlarm {
    at: number;
    note: string;
    resolvedAt?: number;
}
export interface FwWatch {
    id: string;
    location: string;
    /** 作業許可編號 */
    permit?: string;
    watcher: string;
    /** 開始監視（動火結束）的時間 */
    startedAt: number;
    checks: FwCheck[];
    /** 重新計時次數 */
    restarts: number;
    alarm?: FwAlarm;
    closedAt?: number;
    by?: string;
}
export interface FwOptions {
    /** 監視分鐘數 */
    duration?: number;
    /** 巡查間隔分鐘數 */
    interval?: number;
    /** 每個間隔結束後的寬限分鐘數 */
    grace?: number;
}
export type FwState = 'watching' | 'checkDue' | 'canClose' | 'alarm' | 'closed';
export type FwWindowState = 'done' | 'open' | 'missed' | 'pending';
export type FwRejectKind = 'noLocation' | 'noWatcher' | 'alarmOpen' | 'notElapsed' | 'checksMissing' | 'closed';
/** 巡查窗口數 */
export declare function fwWindowCount(o?: FwOptions): number;
/** 各窗口狀態：done 已巡查、open 進行中、missed 已過寬限仍未巡查、pending 還沒到 */
export declare function fwWindows(watch: Pick<FwWatch, 'startedAt' | 'checks'>, now: number, o?: FwOptions): FwWindowState[];
/** 下一次巡查的截止時間（窗口結束）；都巡查過時為 null */
export declare function fwNextDue(watch: Pick<FwWatch, 'startedAt' | 'checks'>, now: number, o?: FwOptions): number | null;
/** 結案前檢查 */
export declare function checkFwClose(watch: FwWatch, now: number, o?: FwOptions): FwRejectKind | null;
/** 監視狀態 */
export declare function fwState(watch: FwWatch, now: number, o?: FwOptions): FwState;
/** 開始監視前檢查 */
export declare function checkFwStart(draft: {
    location: string;
    watcher: string;
}): FwRejectKind | null;
/** 下一個監視編號：FW-年月日-流水號 */
export declare function nextFwId(watches: readonly FwWatch[], at?: number): string;
