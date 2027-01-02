export interface Typed {
    n: number;
    /** 照這個格式顯示，跟打的一樣；沒有特別樣子的（42、1.50）是空的 */
    format: string;
}
/** 全形的換成半形、彎引號換成直的：開著中文輸入法打的括號、逗號、等號。一個字換一個字，位置不變 */
export declare function half(text: string): string;
/** 超過 15 位的數字：電腦存不下最後幾位，條碼會變成別的 */
export declare const isLongCode: (text: string) => boolean;
/** 打的是多少；不是數字、日期的是 null */
export declare function readTyped(raw: string): Readonly<Typed> | null;
/** 硬要拿去算的時候是多少：條碼、批號也算得出來，只是條碼的最後幾位不準（跟 Excel 一樣）。不是數字的是 null */
export declare function amountOf(raw: string): number | null;
/**
 * 在 Excel 裡要用什麼格式，看起來才跟打的一樣；不用指定的（42、3.14）是空的。
 * 跟 `Typed.format` 不同：那是算出來的結果用的，這裡還有只屬於那一格的：1.50 的 0、+0.05 的正號、(1,234) 的括號
 */
export declare function typedFormat(raw: string, { n, format }: Typed): string;
/** 數字（不是打的，是資料裡的、公式算出來的）在 Excel 裡要用什麼格式：13 位的條碼不要變成 4.71009E+12 */
export declare const plainFormat: (n: number) => string;
