/**
 * 把編輯器的工作表轉成 SheetJS 的 WorkBook（純函式，不碰 DOM）。
 *
 * 檔案裡的要跟畫面上的一樣，在 Excel 裡重新計算之後（打開檔案就會）也一樣。
 * 每一格是多少、什麼格式、公式怎麼寫在 stored.ts。
 *
 * ⚠️ 原本的匯出有這些問題（都在真實的 Excel 檔案上驗證過）：
 *
 *   1. 公式全部遺失 —— 寫出的是計算後的值。=SUM(A1:A3) 在 Excel 裡
 *      打開變成寫死的 6，改了 A1 也不會重算。
 *
 *   2. 手打的 42、1,234、2026/2/1 被寫成文字 —— 在 Excel 裡是
 *      「以文字形式儲存的數字」（左上角綠色三角形），SUM 會略過它。
 *
 *   3. 條碼、00123 被寫成數字 —— 變成 1.23457E+17、123。
 *
 *   4. 整個網格都寫出去 —— 只填了 A1:A4，!ref 卻是 A1:Z25，
 *      每個空格都是一個空字串儲存格。在 Excel 裡 Ctrl+End 跳到 Z25、
 *      COUNTA 會把它們算進去。
 */
import type * as XLSX from 'xlsx-js-style';
import type { TextMeter } from '../shared/useTextMeter';
export interface ExportCellStyle {
    bold?: boolean;
    italic?: boolean;
    underline?: boolean;
    color?: string;
    bg?: string;
    align?: 'left' | 'center' | 'right';
    numFmt?: string;
}
export interface ExportSheet {
    name: string;
    cells: Record<string, {
        raw?: string | number;
        style?: ExportCellStyle;
    }>;
    colWidths: Record<number, number>;
    rowHeights: Record<number, number>;
    merges: Record<string, {
        r: number;
        c: number;
        rows: number;
        cols: number;
    }>;
}
/**
 * 多張工作表 → WorkBook。
 *
 * `enableFormula`：有沒有在算公式；`meter`：量文字多寬（見 useTextMeter），沒有給的用估的
 */
export declare function buildWorkbook(sheets: readonly ExportSheet[], enableFormula?: boolean, meter?: TextMeter): XLSX.WorkBook;
