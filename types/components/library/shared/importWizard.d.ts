/**
 * 匯入精靈的純邏輯（ChptImportWizard 使用，也可以單獨拿來做後端以外的檢查）
 *
 * - parseCsv：RFC 4180（雙引號、跳脫的 ""、欄位內換行、CRLF、BOM），自動判斷 , ; Tab
 * - decodeText：先試 UTF-8，失敗改用 Big5（台灣的 Excel 另存 CSV 常是 Big5）
 * - toImportTable：第一個非空白列當標題，其餘為資料列（保留原始列號，錯誤訊息才對得上 Excel 的列）
 * - autoMapColumns：依 key / label / aliases 自動對應欄位（不分大小寫、忽略空白與 _ -）
 * - validateImport：型別轉換、必填、選項、唯一、自訂檢查
 */
import { type ChptLocale } from './locale';
export type ImportFieldType = 'string' | 'number' | 'integer' | 'date' | 'boolean';
export interface ImportField {
    /** 匯入後資料的屬性名稱 */
    key: string;
    /** 顯示名稱（也是範本的標題） */
    label: string;
    required?: boolean;
    /** 預設 'string' */
    type?: ImportFieldType;
    /** 檔案標題的其他寫法（自動對應用），例如 ['Line', '線別'] */
    aliases?: readonly string[];
    /** 只能是這些值（不分大小寫，轉成這裡的寫法） */
    options?: readonly string[];
    /** 同一個檔案裡不能重複 */
    unique?: boolean;
    /** 範本裡的範例值 */
    example?: string;
    /** 自訂檢查：回傳錯誤訊息字串或 false 表示錯誤 */
    validate?: (value: unknown, row: Record<string, any>) => string | boolean | null | undefined;
}
export interface ImportTableRow {
    /** 在原始檔案的列號（1 起算，含標題列） */
    line: number;
    cells: string[];
}
export interface ImportTable {
    headers: string[];
    rows: ImportTableRow[];
}
/** 欄位 key → 檔案欄位索引（null：不匯入） */
export type ImportMapping = Record<string, number | null>;
export interface ImportRowResult {
    line: number;
    values: Record<string, any>;
    /** 欄位 key → 錯誤訊息 */
    errors: Record<string, string>;
    valid: boolean;
}
export type ImportMessages = ChptLocale['importWizard']['validation'];
/** 自動判斷分隔字元：看第一列（引號外）哪個最多 */
export declare function detectDelimiter(text: string): string;
/** 解析 CSV 成二維字串陣列 */
export declare function parseCsv(input: string, delimiter?: string): string[][];
/** 位元組轉文字：UTF-8 失敗時改用 Big5 */
export declare function decodeText(bytes: Uint8Array, encoding?: string): string;
/** 儲存格 → 文字；Excel 的日期（Date）轉成 YYYY-MM-DD（有時間才加時間） */
export declare function cellText(v: unknown): string;
/** 二維陣列 → 標題 + 資料列（略過空白列，保留原始列號；lineOffset：矩陣第一列在檔案裡的前面還有幾列） */
export declare function toImportTable(matrix: readonly (readonly unknown[])[], lineOffset?: number): ImportTable;
/** 依 key / label / aliases 自動對應；每個檔案欄位只用一次 */
export declare function autoMapColumns(headers: readonly string[], fields: readonly ImportField[]): ImportMapping;
/** 2024-01-31、2024/1/31、2024.01.31（可加時間）→ 'YYYY-MM-DD'（或 'YYYY-MM-DD HH:mm[:ss]'）；不合法回傳 null */
export declare function normalizeDate(raw: string): string | null;
/** 套用對應、轉型並檢查每一列 */
export declare function validateImport(table: ImportTable, mapping: ImportMapping, fields: readonly ImportField[], messages?: ImportMessages): ImportRowResult[];
/** CSV 欄位跳脫 */
export declare function csvCell(v: unknown): string;
/** 組 CSV 文字（含 BOM，Excel 才不會亂碼） */
export declare function toCsv(rows: readonly (readonly unknown[])[]): string;
