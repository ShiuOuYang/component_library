import { type ChangeScope, type StructuralChange } from './formula/refRewrite';
export interface MergeRange {
    r: number;
    c: number;
    rows: number;
    cols: number;
}
/** 結構操作需要的工作表形狀 */
export interface StructuralSheet<Cell extends {
    raw?: string | number;
}> {
    cells: Record<string, Cell>;
    colWidths: Record<number, number>;
    rowHeights: Record<number, number>;
    merges: Record<string, MergeRange>;
    freezeRows: number;
    freezeCols: number;
}
/** 前 count 列（欄）變成幾列：凍結的、放過內容的。在裡面插入就變多，刪掉裡面的就變少 */
export declare function countAfter(count: number, change: StructuralChange): number;
/**
 * 對工作表套用一次插入 / 刪除。
 * 回傳新物件；呼叫端負責把它寫回響應式狀態。
 */
export declare function applyStructuralChange<Cell extends {
    raw?: string | number;
}>(sheet: StructuralSheet<Cell>, change: StructuralChange, scope?: ChangeScope): StructuralSheet<Cell>;
/**
 * 對一張表的每條公式套用改寫；沒有任何一格變動時回傳原本的 cells（呼叫端用 === 判斷要不要寫回）。
 */
export declare function rewriteFormulas<Cell extends {
    raw?: string | number;
}>(cells: Record<string, Cell>, rewrite: (formula: string) => string): Record<string, Cell>;
/**
 * 別張表的公式裡，指向 changedSheet 的參照跟著插入 / 刪除移動。
 * ⚠️ 原本只改寫發生變動的那張表：Sheet2 的 =SUM(Sheet1!B2:B10) 在 Sheet1 插入一列後
 *    沒有撐大，最後一列默默不算進去。
 */
export declare function adjustOtherSheetFormulas<Cell extends {
    raw?: string | number;
}>(cells: Record<string, Cell>, change: StructuralChange, scope: ChangeScope): Record<string, Cell>;
/** 工作表改名：所有 =舊名!A1 → =新名!A1 */
export declare function renameSheetFormulas<Cell extends {
    raw?: string | number;
}>(cells: Record<string, Cell>, oldName: string, newName: string): Record<string, Cell>;
/** 刪除工作表：指向它的參照變成 #REF! */
export declare function removeSheetFormulas<Cell extends {
    raw?: string | number;
}>(cells: Record<string, Cell>, removedName: string): Record<string, Cell>;
