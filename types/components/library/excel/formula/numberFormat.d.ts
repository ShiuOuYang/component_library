/** 照格式寫出來；看不懂的格式是 null */
export declare function formatNumber(n: number, fmt: string): string | null;
/**
 * 沒有格式的數字，跟別的放在一起看的時候算什麼（給 commonFormat）。
 * 一千以下的本來就不會打逗號：一欄是 1,200 和 800 的，加起來要是 2,000。後面是小數幾位：56.5 → `?.0`
 */
export declare function plainLook(n: number): string;
/**
 * 幾種格式其實是同一種的話，算出來的照哪一個顯示；不同種的是空的。沒有格式的用 plainLook。
 *   - 小數位數不一樣的照多的（12% 和 12.5%）
 *   - 日期、時間寫法不一樣的照第一個，有秒的照有秒的；有沒有補 0 照看得出來的那一個
 */
export declare function commonFormat(formats: Iterable<string>): string;
/** Excel 的四捨五入：遠離零（-2.5 → -3），並避開 1.005 這種二進位誤差 */
export declare function roundHalfAway(n: number, digits: number): number;
