/**
 * forkliftCheck - 堆高機班前點檢（ChptForkliftCheck 使用，也可在後端做同樣的檢查）
 *
 * 每班開車前掃車號、抄小時表、逐項點檢。關鍵項目（煞車、喇叭、貨叉鏈條等）
 * 不合格就停用這台車，直到維修放行；一般項目不合格可以使用，但要回報待修。
 */
export interface Forklift {
    id: string;
    name: string;
    /** 車型，例如 電動 2.5 噸 */
    model?: string;
    /** 上次小時表 */
    hours?: number;
    /** 小時表到這個數字要保養 */
    serviceAt?: number;
    /** 停用中 */
    lockedOut?: boolean;
    /** 停用原因 */
    lockReason?: string;
}
export interface ForkliftCheckItem {
    id: string;
    label: string;
    /** 不合格就停用 */
    critical?: boolean;
    /** 怎麼檢查 */
    hint?: string;
}
export type ForkliftAnswer = 'ok' | 'ng';
export interface ForkliftInspection {
    forklift: string;
    at: number;
    hours: number;
    answers: Record<string, ForkliftAnswer>;
    /** 不合格的項目 */
    failed: string[];
    /** 不合格的關鍵項目 */
    critical: string[];
    /** 沒有關鍵項目不合格，可以使用 */
    pass: boolean;
    remark?: string;
    by?: string;
}
export interface ForkliftVerdict {
    answered: number;
    total: number;
    failed: string[];
    critical: string[];
    complete: boolean;
    pass: boolean;
}
export type ForkliftRejectKind = 'unknown' | 'lockedOut' | 'noHours' | 'hoursBackward' | 'incomplete' | 'needRemark';
/** 依車號找堆高機（不分大小寫） */
export declare function findForklift(fleet: readonly Forklift[], code: string): Forklift | null;
/** 點檢結果：答了幾項、哪些不合格、能不能用 */
export declare function forkliftVerdict(items: readonly ForkliftCheckItem[], answers: Readonly<Record<string, ForkliftAnswer>>): ForkliftVerdict;
/** 小時表到了保養點 */
export declare function forkliftServiceDue(forklift: Forklift, hours: number): boolean;
/** 開始點檢前的檢查 */
export declare function checkForkliftStart(fleet: readonly Forklift[], code: string): ForkliftRejectKind | null;
/** 送出前的檢查：小時表、全部項目都答了、有不合格要寫說明 */
export declare function checkForkliftSubmit(forklift: Forklift, items: readonly ForkliftCheckItem[], answers: Readonly<Record<string, ForkliftAnswer>>, hours: number | null | undefined, remark?: string): ForkliftRejectKind | null;
/** 今天（同一天）這台車最後一次點檢 */
export declare function lastForkliftInspection(log: readonly ForkliftInspection[], forklift: Forklift, now?: number): ForkliftInspection | null;
