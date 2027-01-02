export { rowMark, uniqueKeys } from '../charts/utils/trackItems';
/**
 * 資料定時更新之後，原本那一筆現在在哪裡（清單、選單、虛擬捲動共用）
 *
 * 用 key 認：編號、值；沒有編號的用內容。同樣的不只一筆時，取離原本位置最近的。
 */
/** 離第 at 筆最近、符合的那一筆；沒有就是 -1 */
export declare function nearest<T>(rows: readonly T[], at: number, is: (row: T) => boolean): number;
/** 從第 at 筆往後（都不在了就往前）找第一筆還在的：原本是第 was 筆，現在是第 is 筆；全部換掉了是 null */
export declare function firstKept<T>(before: readonly T[], now: readonly T[], at: number, keyOf: (row: T) => unknown): {
    was: number;
    is: number;
} | null;
/** 原本插在第 index 個，現在是第幾個：接在它前面那一個的後面；那一個也不見了，再往前找。兩份都是 key */
export declare function keepIndex(before: readonly unknown[], now: readonly unknown[], index: number): number;
/**
 * 內容一樣：每次抓回來都是新的物件、陣列，不能只看是不是同一個
 *
 * 給「外面換了就重來」的用：一樣的資料又來一次不算換了。函式、元件只看是不是同一個。
 */
export declare function sameContent(a: unknown, b: unknown): boolean;
/** 留一份更新前的：直接在原本的陣列上增減（push、splice）時，前後是同一個陣列，比不出差別 */
export declare const copyOf: <T>(rows: readonly T[]) => readonly T[];
