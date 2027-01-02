import { type InjectionKey } from 'vue';
import type { CellPos, CellRange } from '../formula/cellRef';
/**
 * Excel 編輯器的尋找與取代：比對文字、找到哪些格、走到第幾格。畫面在 FindBar.vue，走過每一格在 sheets.ts
 */
export interface FindOptions {
    /** 一個字都不能差。沒有的話不分大小寫、全形半形（跟中文版 Excel 一樣） */
    exact?: boolean;
    /** 整格都是這個，前後不能有別的字 */
    whole?: boolean;
}
export interface TextFinder {
    /** 裡面有沒有 */
    has: (text: string) => boolean;
    /** 換掉每一處 */
    swap: (text: string, to: string) => string;
}
/** 照打的字找：* 和 ? 就是星號和問號（尺寸寫成 10*20 的很多）。沒有打字是 null */
export declare function textFinder(text: string, { exact, whole }?: FindOptions): TextFinder | null;
/** 找到的一格 */
export interface Found extends CellPos {
    /** 打的內容裡就有，換得掉。公式算出來的、套了格式才有的（1,234）換不掉 */
    typed: boolean;
}
/** 表格交給它用的 */
export interface FindTable {
    /** 作用中的那一格 */
    active: () => CellPos;
    /** 選了好幾格 */
    many: () => boolean;
    range: () => CellRange;
    search: (finder: TextFinder, formulas: boolean, within?: CellRange) => Found[];
    /** 走過去；stay：選取範圍不變，只在裡面走 */
    go: (to: CellPos, stay: boolean) => void;
    /** 換掉這幾格打的內容，傳回換了幾格 */
    change: (cells: Found[], next: (typed: string) => string) => number;
    /** 最近做的那一步 */
    step: () => unknown;
}
export declare function useFind(table: FindTable): {
    open: import("vue").Ref<boolean, boolean>;
    replacing: import("vue").Ref<boolean, boolean>;
    text: import("vue").Ref<string, string>;
    to: import("vue").Ref<string, string>;
    options: {
        exact: boolean;
        whole: boolean;
        formulas: boolean;
        within: boolean;
    };
    found: import("vue").ComputedRef<Found[]>;
    at: import("vue").ComputedRef<number>;
    hits: import("vue").ComputedRef<Map<number, string>>;
    result: import("vue").ComputedRef<{
        count: number;
        left: number;
        step: unknown;
    } | null>;
    show: () => void;
    step: (dir: 1 | -1) => void;
    replace: () => void;
    replaceAll: () => void;
};
/** 尋找列用的 */
export declare const EXCEL_FIND: InjectionKey<ReturnType<typeof useFind> & Pick<FindTable, 'many' | 'range'>>;
