/**
 * 儲存格座標工具
 *
 * 純座標運算，與工作表內容無關。抽出來讓公式引擎與編輯器共用，
 * 也才測得到（原本整包埋在 ChptExcelEditor.vue 裡）。
 */
/** 欄索引（1-based）→ 欄名："A"、"Z"、"AA" */
export declare function colName(c: number): string;
/** 欄名 → 欄索引（1-based），不分大小寫："AA" → 27 */
export declare function colIndex(name: string): number;
/** (列, 欄) → "A1" */
export declare function cellRef(r: number, c: number): string;
/** 一個儲存格座標（皆為 1-based） */
export interface CellPos {
    r: number;
    c: number;
}
/** 一塊範圍：第 rs～re 列、第 cs～ce 欄 */
export interface CellRange {
    rs: number;
    re: number;
    cs: number;
    ce: number;
}
/** 這一格在不在範圍裡 */
export declare function hasCell({ rs, re, cs, ce }: CellRange, { r, c }: CellPos): boolean;
/** 兩塊範圍有沒有疊到 */
export declare function overlaps(a: CellRange, b: CellRange): boolean;
/** 一塊範圍 → "A1:B3"；只有一格的是 "A1" */
export declare function rangeRef({ rs, re, cs, ce }: CellRange): string;
/** "A1" 是否為合法的儲存格參照 */
export declare function isCellRef(ref: string): boolean;
/**
 * "A1" → { r: 1, c: 1 }
 *
 * 格式不合法時回傳左上角 —— 呼叫端在解析公式時無從中止，
 * 給一個確定的座標比拋錯更容易處理。需要區分合法性時請先用 isCellRef()。
 */
export declare function parseRef(ref: string): CellPos;
/** "A1:B3" 是否為合法的範圍 */
export declare function isRangeRef(token: string): boolean;
/**
 * 解析範圍字串 "A1:B3" 或單格 "A1"，回傳涵蓋的所有座標。
 *
 * 兩端點順序顛倒（"B3:A1"）也能正確展開。
 * 格式不合法時回傳空陣列 —— 原本會把 "A3)+SUM(B1" 這種破碎的字串
 * 硬解成 A1，靜默算出錯誤的結果。
 */
export declare function resolveRange(token: string): CellPos[];
