/**
 * 重工次數管控（ChptReworkLimit）：同一個序號重工太多次，可靠度會出問題（焊點反覆加熱、板材分層），
 * 所以每個序號有重工上限；超過就不能再重工，要判報廢或由主管放行。
 * 所有函式都是純函式，不改動傳入的資料。
 */
export interface ReworkEntry {
    /** 序號 */
    serial: string;
    /** 時間（epoch 毫秒） */
    at: number;
    /** 重工原因 */
    reason?: string;
    /** 站別 */
    station?: string;
    /** 作業員 */
    operator?: string;
    /** 超過上限由主管放行 */
    override?: boolean;
    /** 放行的主管 */
    approver?: string;
}
/** ok 還可以重工、last 這次是最後一次、exceeded 已達上限不能再重工 */
export type ReworkState = 'ok' | 'last' | 'exceeded';
export interface ReworkCheck {
    serial: string;
    /** 已經重工幾次 */
    count: number;
    /** 還可以重工幾次（含這一次）；max 為 0 時為 Infinity */
    remaining: number;
    state: ReworkState;
    /** 這個序號的紀錄（舊到新） */
    entries: ReworkEntry[];
}
/** 序號比對：去掉前後空白、不分大小寫 */
export declare function sameSerial(a: string, b: string): boolean;
export declare function reworkEntries(history: readonly ReworkEntry[], serial: string): ReworkEntry[];
/** max 為每個序號最多重工幾次；0 不限 */
export declare function checkRework(history: readonly ReworkEntry[], serial: string, max: number): ReworkCheck;
/** 依原因統計次數（多到少），看哪一種重工最常發生 */
export declare function reworkByReason(history: readonly ReworkEntry[]): {
    reason: string;
    count: number;
}[];
