/**
 * 找最小、最大值（圖表內部使用，沒有匯出）
 *
 * 不要寫 Math.min(...陣列)：一次能傳的參數有上限（Safari 六萬多個、Chrome 約十二萬個），
 * 量測資料一多就直接出錯、整張圖不見。lint 會擋。
 */
/** 最小值；空的時候是 start（不給是 Infinity，跟 Math.min() 一樣） */
export declare function minOf(values: Iterable<number>, start?: number): number;
/** 最大值；空的時候是 start（不給是 -Infinity，跟 Math.max() 一樣） */
export declare function maxOf(values: Iterable<number>, start?: number): number;
/** [最小, 最大]；空的時候是 [Infinity, -Infinity] */
export declare function extentOf(values: Iterable<number>): [number, number];
