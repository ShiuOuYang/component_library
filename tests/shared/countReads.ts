/**
 * 數每一筆的某個欄位總共被讀了幾次：確認計算量跟著筆數走，不是每一筆都從頭找一次。
 * 用次數不用時間，機器忙的時候結果也一樣。
 */
export function countReads<T extends object>(rows: readonly T[], key: keyof T): { rows: T[]; reads: () => number } {
  let reads = 0
  const watched = rows.map((row) => Object.defineProperty({ ...row }, key, { enumerable: true, get: () => (reads++, row[key]) }))
  return { rows: watched, reads: () => reads }
}
