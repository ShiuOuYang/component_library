/**
 * Σ 自動加總：算哪幾格、寫在哪裡。都是純函式。
 */
import type { CellPos, CellRange } from '../formula/cellRef';
/**
 * 一格是什麼：
 * - `blank` 沒有內容，可以寫
 * - `empty` 看起來是空的，但不能寫：算出來是空字串的公式、被合併蓋住的
 * - `number` 數字。錯誤值也算：跳過的話，少加了前面那幾格也看不出來
 */
type Kind = 'blank' | 'empty' | 'number' | 'text';
export interface Look {
    kind: (r: number, c: number) => Kind;
    /** 打的內容 */
    raw: (r: number, c: number) => string | number;
}
/** 結果寫在哪一格、算哪幾塊 */
export interface Total extends CellPos {
    parts: CellRange[];
}
/** 一格旁邊的數字：緊鄰的先，上面再來左邊；都沒有緊鄰的，中間隔著空格也算。adds 是要加起來的 */
export declare function nearby(look: Look, at: CellPos, adds?: boolean): CellRange[];
/**
 * 選了一塊：結果寫在哪幾格。
 *
 * 最後一列（欄）空著的寫在那裡，兩邊都空著就都寫；都有內容的寫在下面第一個空的那一列，只有一列的寫在右邊。
 * 選的那幾格都沒有數字：各找上面、左邊的
 */
export declare function totalsIn(look: Look, { rs, re, cs, ce }: CellRange, adds?: boolean): Total[];
export {};
