/**
 * lotMerge - 併批（ChptLotMerge 使用，也可在後端做同樣的檢查）
 *
 * 把同料號的幾個零星批合成一批（例如尾數合箱、散料合盤）：
 * 料號要相同、不能有凍結批、日期碼不能差太多、總量不能超過容器上限。
 * 合併後的日期與有效期限取最早的（保守，先進先出與過期管控才不會出錯），並保留來源批追溯。
 */
export interface MergeLot {
    /** 批號 */
    lot: string;
    /** 料號 */
    part: string;
    qty: number;
    /** 生產日期 / 日期碼（YYYY-MM-DD） */
    date?: string;
    /** 有效期限（YYYY-MM-DD） */
    expiry?: string;
    /** 凍結中 */
    held?: boolean;
}
export interface LotMergeRules {
    /** 指定料號；沒給時以第一批為準 */
    part?: string;
    /** 日期最多相差幾天 */
    maxSpanDays?: number | null;
    /** 合併後總量上限 */
    maxQty?: number | null;
    /** 最多幾批 */
    maxLots?: number | null;
}
export type LotMergeRejectKind = 'duplicate' | 'held' | 'part' | 'span' | 'qty' | 'count';
export interface MergedLot {
    lot: string;
    part: string;
    qty: number;
    /** 最早的日期 */
    date?: string;
    /** 最早的有效期限 */
    expiry?: string;
    /** 來源批 */
    sources: {
        lot: string;
        qty: number;
    }[];
}
/** 日期最早到最晚差幾天；少於兩個有效日期為 0 */
export declare function dateSpanDays(dates: readonly (string | undefined)[]): number;
/** 加入一批前的檢查 */
export declare function checkMergeLot(selected: readonly MergeLot[], lot: MergeLot, rules?: LotMergeRules): LotMergeRejectKind | null;
/** 總量 */
export declare function totalQty(lots: readonly MergeLot[]): number;
/** 合併結果（不檢查規則；先用 checkMergeLot 逐批加入） */
export declare function mergeLots(lots: readonly MergeLot[], id: string): MergedLot;
