/**
 * 新增一張。結尾是數字的接著往下編：Sheet1 → Sheet2。
 * ⚠️ 原本直接在後面接數字：預設名稱是 Sheet1，第二張就變成「Sheet12」、第三張「Sheet13」。
 */
export declare function nextName(base: string, taken: readonly string[]): string;
/** 改名。有別張在用的，後面加 _2；什麼都沒打、沒有一個字能用的是空字串 */
export declare function givenName(text: string, taken: readonly string[]): string;
/** 複製一張：Data → Data (2)，再複製哪一張都是 Data (3) */
export declare function copyName(name: string, taken: readonly string[]): string;
