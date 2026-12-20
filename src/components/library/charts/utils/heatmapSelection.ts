/** 熱力圖的一格（以 x、y 類別識別），給 v-model:selected 用 */
export interface HeatmapCellRef {
  x: string
  y: string
}

/** 選取格子的統計；沒有數值的格子只算進 count，不算進其他統計 */
export interface HeatmapSelectionStats {
  /** 選了幾格 */
  count: number
  /** 其中有數值的格數 */
  valued: number
  sum: number
  mean: number
  min: number
  max: number
}

/** 格子的比對鍵（與類別字串一一對應，不會因為名稱含底線而撞在一起） */
export const heatmapCellKey = (x: string, y: string): string => JSON.stringify([x, y])

/**
 * 統計選取格子的數值
 * @param values 每個選取格子的數值；null 代表那一格沒有資料
 */
export function summarizeHeatmapCells(values: Array<number | null>): HeatmapSelectionStats {
  const nums = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
  if (!nums.length) return { count: values.length, valued: 0, sum: 0, mean: Number.NaN, min: Number.NaN, max: Number.NaN }
  let sum = 0
  let min = Number.POSITIVE_INFINITY
  let max = Number.NEGATIVE_INFINITY
  for (const v of nums) {
    sum += v
    if (v < min) min = v
    if (v > max) max = v
  }
  return { count: values.length, valued: nums.length, sum, mean: sum / nums.length, min, max }
}
