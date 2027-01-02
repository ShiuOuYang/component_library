/**
 * Excellon 鑽孔檔解析器
 *
 * 支援 METRIC / INCH、顯式小數點座標與 G85 槽孔。
 * 與 parseGerber 一樣是純函式，不碰 DOM。
 */
import type { ParsedExcellon } from './gerber.types';
/**
 * 是否為 Excellon 鑽孔檔。
 *
 * M48 是標頭起始；有些工具不寫 M48，但一定有 Tnn C<直徑> 的鑽頭定義。
 */
export declare function isExcellon(text: string): boolean;
export declare function parseExcellon(text: string): ParsedExcellon;
