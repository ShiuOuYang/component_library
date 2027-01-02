/** 整理後的一列 */
export interface RankItem {
    key: string;
    label: string;
    value: number;
    /** 原始資料；「其他」為 null */
    datum: Record<string, any> | null;
    /** 「其他」：topN 之外的項目加總 */
    isOthers: boolean;
    /** 併進「其他」的原始資料 */
    members: Record<string, any>[];
}
export interface RankOptions {
    labelField: string;
    valueField: string;
    keyField: string;
    keyFn: ((datum: Record<string, any>, index: number) => string) | null;
    sort: 'desc' | 'asc' | 'none';
    topN: number | null;
    showOthers: boolean;
    othersLabel: string;
    /** 「其他」列的完整名稱（含項數）；不給時用繁中「其他（3 項）」 */
    othersCountLabel?: (label: string, n: number) => string;
}
/**
 * 整理排行：取值、排序、取前 N 名，其餘可併成「其他」（排在最後，不參與排序）。
 * 數值不是有限數字的列略過（回傳 skipped 筆數）。
 */
export declare function prepareRanking(rows: Record<string, any>[], o: RankOptions): {
    items: RankItem[];
    skipped: number;
};
/**
 * 水平長條的路徑：資料端 4px 圓角、基線端方角（長條從同一條基線長出來）。
 * x0 是基線、x1 是資料端；x1 < x0 時（負值）圓角在左邊。
 */
export declare function barPath(x0: number, x1: number, y: number, h: number, radius?: number): string;
export { truncateText } from './chartText';
