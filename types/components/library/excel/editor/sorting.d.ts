/**
 * 排序：排哪幾列、哪幾欄，標題、合計留在原位。都是純函式。
 *
 * 🔧 原本選多少就排多少：只點一格沒有反應；點欄名的話只有那一欄自己動，跟旁邊的對不起來；標題也一起排進去
 */
import type { CellPos, CellRange } from '../formula/cellRef';
import type { MergeRange } from '../sheetOps';
export type SortDirection = 'asc' | 'desc';
/** 排序要看的；表格外面的都是沒有內容 */
export interface SortLook {
    filled: (r: number, c: number) => boolean;
    /** 算好的值；沒有內容的是 '' */
    value: (r: number, c: number) => string | number;
    /** 公式；不是公式的是 '' */
    formula: (r: number, c: number) => string;
    /** 粗體、有底色 */
    marked: (r: number, c: number) => boolean;
    merges: readonly MergeRange[];
    /** 內容到第幾列、第幾欄 */
    rows: number;
    cols: number;
    /** 凍結了幾列 */
    frozen: number;
}
/** 會動的那幾列、那幾欄 */
export interface SortArea extends CellRange {
    /** 照哪一欄排 */
    key: number;
    /** 留在原位的標題在第幾列；沒有的是 0 */
    head: number;
    /** 第幾列是不是標題，是猜的；不用猜的是 0 */
    guessed: number;
    /** 旁邊還有資料，沒有一起動 */
    partial: boolean;
}
/** 不能排：不到兩列資料、有合併的（在哪裡）、中間有小計（第幾列）、下面是另一張表（從第幾列開始） */
export type SortStop = {
    stop: 'nothing';
} | {
    stop: 'merged';
    at: CellRange;
} | {
    stop: 'subtotal' | 'apart';
    at: number;
};
/**
 * 排哪裡。
 *
 * @param picked 選到的範圍；只點了一格的是 null
 * @param at 作用中的那一格
 * @param flip 標題猜錯了：猜是標題的一起排，猜不是的留在原位
 */
export declare function sortArea(look: SortLook, picked: CellRange | null, at: CellPos, flip?: boolean): SortArea | SortStop;
/** 排好之後由上到下是原本的第幾列。一樣大的照原本的順序：先排 B 欄再排 A 欄，A 一樣的還是照 B */
export declare function sortedRows(look: SortLook, { rs, re, key }: Pick<SortArea, 'rs' | 're' | 'key'>, direction: SortDirection): number[];
