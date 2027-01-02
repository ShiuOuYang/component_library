import { type Ref } from 'vue';
/**
 * useRowAnchor — 虛擬捲動的清單：上面多了幾筆、少了幾筆，看到的還是同樣那幾筆
 *
 * 一般的清單瀏覽器會自己調捲動位置（overflow-anchor，Safari 27 起）；虛擬捲動的不行：列的位置是算出來的，
 * 或是一次多了很多筆、原本看的那一列根本沒畫出來。不調的話捲動位置一樣，看到的卻變成別筆。
 *
 * - 捲在最上面時不調：新的一筆就在眼前出現
 * - 最上面看得到的那一筆不見了，就讓它下面還在的那一筆留在原位；列高變了也一樣
 * - 重新載入時先清空的，停著的、正在編輯的那一列（hold）回來時回到原本的地方
 *
 * 捲動區要加上 [overflow-anchor:none]，不然跟瀏覽器自己調的重複。
 */
export interface RowAnchorOptions<T> {
    /** 捲動區 */
    scroller: () => HTMLElement | null | undefined;
    /** 全部的列（不只畫出來的） */
    rows: () => readonly T[];
    keyOf: (row: T) => unknown;
    /** 第 i 列的頂端在哪裡；i 是列數時是全部的高度。每次回傳的函式要能一直用（更新後還要問舊的位置） */
    offsets: () => (i: number) => number;
    /** 元件用來算要畫哪幾列的捲動位置 */
    scrollTop: Ref<number>;
    /** 看得到的話讓這一列留在原位（停著的、正在編輯的）；給它的 key，沒有是 undefined */
    hold?: () => unknown;
    /** 這次不調：跟著最新的走、換了搜尋字 */
    skip?: () => boolean;
}
export declare function useRowAnchor<T>({ scroller, rows, keyOf, offsets, scrollTop, hold, skip }: RowAnchorOptions<T>): void;
