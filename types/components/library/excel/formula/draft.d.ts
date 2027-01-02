/**
 * 打到一半的公式：哪裡放得下一個位址、用到哪些格子、F4、收下時補正。都是純函式。
 *
 * 打到一半的多半還不合語法，parser.ts 讀不了；這裡只認得出參照、字串、工作表名稱。
 */
import type { CellRange } from './cellRef';
/** 打的是公式。全形的等號也算 */
export declare const isFormula: (text: string) => boolean;
/**
 * 第 start 到 end 個字（選起來的那一段；沒有選的話是游標）放不放得下一個格子的位址：
 * 前面是等號、左括號、逗號、運算子，後面沒有緊接著別的字。
 */
export declare function takesRef(text: string, start: number, end?: number): boolean;
/** 公式用到的一塊 */
export interface UsedRef {
    /** 哪一張工作表；沒有寫的是 null */
    sheet: string | null;
    /** 整欄、整列的另一頭是 Infinity */
    range: CellRange;
    /** 第幾個（從 0 起算）；同一塊用了好幾次的算同一個 */
    nth: number;
}
/** 公式用到哪些格子，照出現的順序 */
export declare function refsIn(text: string): UsedRef[];
/** 整段文字就是一個位址時，是哪一塊：B200、$B$2、A1:C20、B:B、2:5、'Q1 Data'!A1。不是的話是 null */
export declare function refOf(text: string): UsedRef | null;
/**
 * F4：切換游標碰到的參照有沒有 $。範圍只換碰到的那一端；整欄、整列，或整段都選起來的，兩端一起換。
 * 傳回換好的公式，和接下來選起來的那一段（原本是游標的話，還是游標，在換掉的後面）。
 */
export declare function cycleAbsolute(text: string, start: number, end?: number): {
    text: string;
    start: number;
    end: number;
} | null;
/**
 * 收下公式之前補正（Excel 也會）：少打的右括號補上，全形的括號、逗號、英數字換成半形。
 * 本來就看得懂的不動；補了還是看不懂的，照打的留著。
 */
export declare function tidyFormula(text: string): string;
