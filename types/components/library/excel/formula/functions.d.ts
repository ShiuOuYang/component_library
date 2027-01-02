/**
 * 公式函式庫
 *
 * ⚠️ 原本只有 SUM / AVERAGE / MIN / MAX / COUNT / IF 六個。
 *    業務試算表最常用的 VLOOKUP、SUMIF、COUNTIF、IFERROR、ROUND、LEFT… 都會顯示公式原文。
 *
 * 每個函式拿到的是「還沒求值的引數語法樹」，自己決定要不要求值 ——
 * IF / IFERROR / AND 這類函式因此可以只算需要的那一支（與 Excel 相同），
 * 也不會因為沒走到的分支裡有錯誤就整條出錯。
 *
 * 型別規則照 Excel（見 value.ts）：
 *   - 彙總函式（SUM、AVERAGE…）對「範圍」只取數字，略過文字、布林與空白；
 *     直接寫在引數裡的值則會轉型："3" 算 3、TRUE 算 1、"abc" 是 #VALUE!
 *   - 範圍裡有錯誤值時，彙總結果就是那個錯誤
 *
 * 日期、時間算出來還是日期、時間（最晚的交期、總共幾小時），連格式一起傳回去，見 value.ts 的 Looked。
 */
import type { CellPos } from './cellRef';
import type { Node } from './parser';
import { type Scalar, type Value } from './value';
export interface FunctionContext {
    evaluate: (node: Node) => Value;
    scalar: (node: Node) => Scalar;
    /** NOW、TODAY 是什麼時候；沒給是現在 */
    now?: Date;
    /** 公式在哪一格；不在格子裡的沒有 */
    at?: CellPos;
}
export interface FunctionDef {
    min: number;
    max?: number;
    call: (args: Node[], ctx: FunctionContext) => Value;
}
export declare const FUNCTIONS: Record<string, FunctionDef>;
