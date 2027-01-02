import { type OrderType } from './columnOrder';
import type { SelectOption } from '../../shared/types/ui.types';
/**
 * columnFilters — ChptTable 每一欄自己的篩選：條件長什麼樣子、哪幾列符合、清單裡列哪些值
 *
 * 看的是格子裡的內容：沒有資料的（null、空字串）算同一種；放陣列的（好幾個標籤）有一個符合就算。
 */
/** 勾選的一個值；沒有資料的是 null */
export type FilterValue = string | number | boolean | null;
/** 從哪裡到哪裡，頭尾都算，可以只給一邊。日期寫 '2026-02-01'，到那一天的最後 */
export interface FilterRange {
    from?: string | number;
    to?: string | number;
}
/** 一欄的篩選：勾了哪幾個值、包含哪些字、從哪裡到哪裡 */
export type ColumnFilter = FilterValue[] | string | FilterRange;
/** 欄位的 key 對應篩選 */
export type ColumnFilters = Record<string, ColumnFilter>;
/** 面板給什麼：勾選清單、從～到、包含哪些字 */
export type FilterKind = 'list' | 'range' | 'text';
/** 用看到的字認：1 和 '1'、後面多一個空白的，在清單裡是同一個 */
export declare const nameOf: (value: unknown) => string;
/** 有沒有真的在篩 */
export declare function isFiltering(filter: ColumnFilter | undefined): filter is ColumnFilter;
/** 一格的內容符不符合；`told` 是欄位自己指定的種類，寫法跟排序一樣盡量認 */
export declare function testOf(filter: ColumnFilter, told?: OrderType): (value: unknown) => boolean;
/** 打開面板時跟表格要的內容；開著的時候跟著資料更新 */
export interface FilterSource {
    kind: FilterKind;
    type: OrderType;
    /** 搜尋、篩選之後剩幾列 */
    total: number;
    /** 伺服器端查詢：打完才送出，不邊打邊送 */
    lazy: boolean;
    choices: () => FilterChoice[];
    /** 現有的資料從哪裡到哪裡 */
    bounds: () => {
        from: unknown;
        to: unknown;
    } | null;
    /** 沒有資料的有幾列 */
    blanks: () => number;
}
/** 清單裡的一項 */
export interface FilterChoice {
    /** 見 nameOf；沒有資料的是空字串 */
    name: string;
    value: FilterValue;
    /** 沒有資料的是空字串，由畫面決定怎麼寫 */
    label: string;
    /** 有幾列；不知道的（伺服器端）沒有 */
    count?: number;
}
export interface ChoiceSource {
    /** 符合其他條件的每一列，這一欄的內容 */
    values: Iterable<unknown>;
    type: OrderType;
    /** 欄位給的選項：照它的順序、用它的名稱 */
    given?: readonly (SelectOption<string | number | boolean> | string | number)[];
    /** 現在勾著的：篩到沒有了也留著，才取消得掉 */
    picked?: readonly FilterValue[];
    /** 算不算得出有幾列 */
    counted: boolean;
}
/** 清單裡列哪些：欄位有給選項的照它的，資料裡多出來的接在後面；沒給的照先後排，空白在最後 */
export declare function choicesOf({ values, type, given, picked, counted }: ChoiceSource): FilterChoice[];
/** 最小、最大的那兩個，照原本的寫法；沒有數字、日期時是 null */
export declare function boundsOf(values: Iterable<unknown>, type: OrderType, told?: boolean): {
    from: unknown;
    to: unknown;
} | null;
