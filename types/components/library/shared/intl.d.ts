/**
 * 排序與數字、時間的寫法：同樣的規則只準備一次
 *
 * `a.localeCompare(b, undefined, { numeric: true })`、`n.toLocaleString(locale, { … })`、
 * `new Intl.DateTimeFormat(locale, { … }).format(d)`，每呼叫一次瀏覽器就重新準備一份規則：
 * 五千筆的時間要兩百多毫秒，準備好重複用只要幾毫秒。表格的每一格、清單的每一列、排序時的每一次比較都用這裡的。
 *
 * 整個元件只用一種寫法時，`computed(() => new Intl.NumberFormat(…))` 也可以。
 * @internal
 */
/** 文字裡的數字照大小排：L2 在 L10 前面 */
export declare const compareNatural: (a: string, b: string) => number;
/** 數字照大小排，也不分大小寫：儲位、設備名稱 */
export declare const compareLoose: (a: string, b: string) => number;
/** 只有不分大小寫，數字一個字一個字比（跟 Excel 排序文字一樣） */
export declare const compareIgnoreCase: (a: string, b: string) => number;
/** 跟 `value.toLocaleString(locale, options)` 寫出來的一樣 */
export declare const localeNumber: (value: number, locale: string | undefined, options?: Intl.NumberFormatOptions) => string;
/** 跟 `date.toLocaleString(locale, options)` 寫出來的一樣；要哪幾項（年月日時分）都要寫在 `options` 裡 */
export declare function localeDate(value: Date | number, locale: string | undefined, options: Intl.DateTimeFormatOptions): string;
/** 年月日時分秒，24 小時制 */
export declare const FULL_TIME: Intl.DateTimeFormatOptions;
