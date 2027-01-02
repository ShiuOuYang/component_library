/**
 * 滅火器檢查：每月目視檢查、年度保養與定期水壓測試（年限依類型，預設參考 NFPA 10，可依法規調整）。
 */
export type ExtType = 'abc' | 'co2' | 'water' | 'foam';
export declare const EXT_TYPES: readonly ExtType[];
/** 各類型水壓測試間隔（年） */
export declare const EXT_HYDRO_YEARS: Readonly<Record<ExtType, number>>;
/** 每月檢查項目；CO2 沒有壓力錶，改為秤重 */
export type ExtCheckItem = 'gauge' | 'pin' | 'hose' | 'access' | 'label' | 'body';
export declare const EXT_CHECK_ITEMS: readonly ExtCheckItem[];
export interface ExtUnit {
    id: string;
    /** 設置位置 */
    location: string;
    type: ExtType;
    /** 容量標示，例如 10P、5 kg */
    size?: string;
    /** 製造日期 ms */
    madeAt: number;
    lastMonthly?: number;
    lastAnnual?: number;
    /** 上次水壓測試；沒做過以製造日期起算 */
    lastHydro?: number;
    /** 不合格停用中 */
    outOfService?: boolean;
}
export interface ExtDue {
    monthly: number;
    annual: number;
    hydro: number;
}
/** 各項目距到期的天數（負數為逾期）；從未做過月檢或年度保養視為已到期 */
export declare function extDue(unit: ExtUnit, now?: number, hydroYears?: Readonly<Record<ExtType, number>>): ExtDue;
export type ExtState = 'out' | 'overdue' | 'soon' | 'ok';
/** 狀態：停用、任一項逾期、任一項在 soonDays 內到期、正常 */
export declare function extState(unit: ExtUnit, now?: number, soonDays?: number, hydroYears?: Readonly<Record<ExtType, number>>): ExtState;
/** 依急迫程度排序，同狀態依位置 */
export declare function sortExtinguishers(units: readonly ExtUnit[], now?: number, soonDays?: number, hydroYears?: Readonly<Record<ExtType, number>>): ExtUnit[];
export interface ExtRecord {
    id: string;
    unit: string;
    at: number;
    kind: 'monthly' | 'annual' | 'hydro' | 'replace';
    /** 月檢各項結果 */
    items?: Partial<Record<ExtCheckItem, boolean>>;
    pass: boolean;
    note?: string;
    by?: string;
}
/** 下一個紀錄編號 EX-YYMMDD-NNN */
export declare function nextExtRecordId(records: readonly {
    id: string;
}[], now?: number): string;
export type ExtRejectKind = 'notFound' | 'outOfService' | 'noNote';
