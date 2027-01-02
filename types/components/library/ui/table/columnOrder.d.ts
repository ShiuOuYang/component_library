/**
 * columnOrder — 表格的一欄怎麼排先後，照看到的內容
 *
 * API 給的多半是文字：'2026/2/1'、'1,234'、'12.5%'、'20260901-003'。先看整欄是什麼，再決定怎麼比：
 *   - 數字：看得懂千分位、百分比、貨幣和後面的單位（3.5mm）
 *   - 日期：看得懂 2026/2/1、2026-02-01 08:30、ISO 的寫法
 *   - 其他的是文字：裡面的數字照大小，SMT-2 在 SMT-10 前面，同一天的單號照流水號
 * 沒有資料的（空白、—、N/A）不管哪個方向都排最後。
 *
 * ⚠️ 原本拿 `parseFloat` 判斷是不是數字，'2026/2/1' 和 '2026/10/1' 都是 2026：日期欄按了排序跟沒按一樣，
 *    '1,234' 是 1，同一天的單號也分不出先後。
 */
export type OrderType = 'number' | 'date' | 'string';
export type OrderDirection = 'asc' | 'desc';
/** 有沒有資料 */
export declare function isNothing(value: unknown): boolean;
/** 是數字的話：多少、後面的單位 */
export declare function readNumber(value: unknown): {
    n: number;
    unit: string;
} | null;
/** 是日期的話：時間點 */
export declare function readDate(value: unknown): number | null;
/** 這一欄是什麼 */
export declare function orderTypeOf(values: Iterable<unknown>): OrderType;
/** 一個值排在哪裡：先比第幾類（有資料的、看不懂的、空白的），再比大小 */
export type OrderKey = readonly [group: 0 | 1 | 2, by: number | string];
/** `told`：種類是欄位自己指定的 */
export declare function orderKey(value: unknown, type: OrderType, told?: boolean): OrderKey;
/** 沒有資料的、看不懂的不管哪個方向都在後面 */
export declare function compareKeys(a: OrderKey, b: OrderKey, direction: OrderDirection): number;
