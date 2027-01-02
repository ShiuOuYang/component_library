/**
 * 右鍵選單裡有哪些項目：格子、整欄、整列，和工作表的分頁。都是純函式，選了要做什麼在 ChptExcelEditor
 */
import { type CellPos, type CellRange } from '../formula/cellRef';
import type { ChptLocale } from '../../shared/locale';
import type { ContextMenuItem } from '../../ui/ChptContextMenu.vue';
type Texts = ChptLocale['excelEditor']['menu'];
export type GridAction = 'cut' | 'copy' | 'paste' | 'pasteValues' | 'insertClip' | 'insertRows' | 'insertRowsBelow' | 'insertColumns' | 'insertColumnsRight' | 'deleteRows' | 'deleteColumns' | 'clear' | 'clearFormats' | 'sortAsc' | 'sortDesc' | 'sortHead' | 'merge' | 'unmerge' | 'fit' | 'freeze' | 'unfreeze';
export type SheetAction = 'rename' | 'duplicate' | 'left' | 'right' | 'remove';
/** 選單的一項；key 是要做的事 */
export interface MenuItem<Action> extends ContextMenuItem {
    key: Action & string;
}
/** 打開的時候選了什麼 */
export interface GridState {
    range: CellRange;
    active: CellPos;
    /** 整張表幾列、幾欄 */
    rows: number;
    cols: number;
    /** 凍結了幾列、幾欄 */
    frozen: {
        rows: number;
        cols: number;
    };
    /** 作用中的是合併的 */
    merged: boolean;
    /** 選到的欄（列）調過寬度（高度） */
    sized: boolean;
    /** 複製、剪下的是整列（整欄），幾列。off：不能插在這裡 */
    clip?: {
        axis: 'row' | 'col';
        count: number;
        cut: boolean;
        off: boolean;
    };
    /** 剛排好序，標題是猜的：猜錯了換過來 */
    headFix?: string;
    editable: boolean;
}
/** 按鍵。Mac 用符號，不用加號 */
export declare const keysText: (hotkey: string) => string;
/** 凍結到哪裡：按在標題上的，包括選到的那幾欄（列），另一邊不動；按在格子上的，是它的上面、左邊（Excel 也是） */
export declare function freezeTo(state: Pick<GridState, 'range' | 'rows' | 'cols' | 'active' | 'frozen'>): {
    rows: number;
    cols: number;
};
/** 格子、標題上的。選了整欄的只有欄的，選了整列的只有列的 */
export declare function gridMenu(t: Texts, state: GridState): MenuItem<GridAction>[];
/** 分頁上的。第 at 張，總共 count 張 */
export declare function sheetMenu(t: Texts, at: number, count: number): MenuItem<SheetAction>[];
export {};
