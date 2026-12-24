/**
 * 找最小、最大值（圖表內部使用，沒有匯出）
 *
 * 不要寫 Math.min(...陣列)：一次能傳的參數有上限（Safari 六萬多個、Chrome 約十二萬個），
 * 量測資料一多就直接出錯、整張圖不見。lint 會擋。
 */

/** 最小值；空的時候是 start（不給是 Infinity，跟 Math.min() 一樣） */
export function minOf(values: Iterable<number>, start = Infinity): number {
  let min = start
  for (const v of values) if (v < min) min = v
  return min
}

/** 最大值；空的時候是 start（不給是 -Infinity，跟 Math.max() 一樣） */
export function maxOf(values: Iterable<number>, start = -Infinity): number {
  let max = start
  for (const v of values) if (v > max) max = v
  return max
}

/** [最小, 最大]；空的時候是 [Infinity, -Infinity] */
export function extentOf(values: Iterable<number>): [number, number] {
  let min = Infinity
  let max = -Infinity
  for (const v of values) {
    if (v < min) min = v
    if (v > max) max = v
  }
  return [min, max]
}
