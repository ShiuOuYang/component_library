/** 編輯器的一張工作表 */
interface SourceSheet {
    name: string;
    cells: Record<string, {
        raw?: string | number;
        style?: {
            numFmt?: string;
        };
    }>;
}
/** 檔案裡的一格 */
export interface StoredCell {
    /** 是多少；公式是算好的結果 */
    raw: string | number;
    /** 是文字。沒有的話，TRUE 是布林、#N/A 是錯誤值 */
    text?: boolean;
    /** 空的是沒有指定格式 */
    style: {
        numFmt: string;
    };
    /** 檔案裡的公式，不含前面的 = */
    formula?: string;
    /** 畫面上看到的字 */
    shown: string;
}
export interface StoredSheet {
    cells: Record<string, StoredCell>;
}
/** 每張工作表的每一格在檔案裡是什麼。`formulas`：有沒有在算公式 */
export declare function storeCells(sheets: readonly SourceSheet[], formulas: boolean): StoredSheet[];
export {};
