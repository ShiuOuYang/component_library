/**
 * wasteLog - 廢棄物登錄（ChptWasteLog 使用，也可在後端做同樣的檢查與統計）
 *
 * 現場把廢棄物分類秤重登錄：有害廢棄物必須填清運聯單編號；
 * 依月份統計每一類的重量，與每月上限比較。
 */
export interface WasteCategory {
    code: string;
    name: string;
    /** 有害廢棄物：需要聯單編號 */
    hazardous?: boolean;
    /** 每月上限（與 weight 同單位） */
    limit?: number;
}
export interface WasteEntry {
    id: string;
    category: string;
    /** 重量 */
    weight: number;
    /** 清運聯單編號（有害廢棄物必填） */
    manifest?: string;
    /** 產出單位 */
    source?: string;
    at: number;
    by?: string;
}
export interface WasteTotal {
    category: WasteCategory;
    weight: number;
    count: number;
    /** 重量 / 上限；沒有上限時為 null */
    ratio: number | null;
    over: boolean;
}
export type WasteRejectKind = 'noCategory' | 'noWeight' | 'needManifest' | 'badManifest' | 'duplicateManifest';
/** 預設的聯單編號格式：英數與連字號，至少 6 碼 */
export declare const DEFAULT_MANIFEST_PATTERN: RegExp;
/** 依代碼找分類（不分大小寫） */
export declare function findWasteCategory(categories: readonly WasteCategory[], code: string): WasteCategory | null;
/** 時間所在月份，格式 YYYY-MM（本地時間） */
export declare function wasteMonth(at: number): string;
/** 某個月份（預設全部）每一類的重量與筆數 */
export declare function wasteTotals(categories: readonly WasteCategory[], entries: readonly WasteEntry[], month?: string): WasteTotal[];
/** 登錄前的檢查 */
export declare function checkWasteEntry(category: WasteCategory | null, weight: number | null | undefined, manifest: string | undefined, entries?: readonly WasteEntry[], pattern?: RegExp): WasteRejectKind | null;
/** 合計重量（某個月份或全部） */
export declare function wasteGrandTotal(entries: readonly WasteEntry[], month?: string): number;
