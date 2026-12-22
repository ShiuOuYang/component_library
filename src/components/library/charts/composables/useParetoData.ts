/**
 * 柏拉圖（Pareto）資料計算
 *
 * 純函式：排序 → 累積 → 把尾巴歸為「其他」。EnterprisePareto 與
 * ParetoChart 原本各自實作同一套邏輯（連 thresholdIndex 的寫法都一樣），
 * 收斂到這裡共用，也才測得到。
 */
import * as d3 from 'd3'
import type { ChartDatum } from '../types/chart.types'

/** 排序方式；none 表示照傳入順序 */
export type ParetoSortOrder = 'desc' | 'asc' | 'none'

export interface ParetoOptions {
  /** 類別欄位名稱 */
  categoryField: string
  /** 數值欄位名稱 */
  valueField: string
  /** 排序方式 */
  sortOrder?: ParetoSortOrder
  /**
   * 是否把累積超過門檻的尾巴合併為一筆「其他」。
   * 柏拉圖的重點是前幾項，長尾攤開只會讓 X 軸塞不下。
   */
  enableThresholdFilter?: boolean
  /** 門檻百分比（通常是 80） */
  thresholdPercent?: number
  /** 「其他」那一筆的類別名稱；資料裡本來就叫這個名稱的，也一起併進去放在最後 */
  otherLabel?: string
}

/** 計算後的一筆資料：原資料加上累積值 */
export interface ParetoDatum extends ChartDatum {
  /** 累積數值 */
  cumulative: number
  /** 累積百分比（0–100） */
  cumulativePercent: number
  /** 是否為合併出來的「其他」 */
  isOther?: boolean
  /** 被合併進「其他」的原始項目，供 tooltip 展開 */
  originalItems?: ChartDatum[]
}

/** 把欄位值讀成數值；空值、非數字與負數都視為 0（負數會讓累積百分比超過 100% 再掉回來） */
function readValue(datum: ChartDatum, field: string): number {
  const raw = datum[field]
  if (raw === null || raw === undefined || raw === '') return 0
  const numeric = typeof raw === 'number' ? raw : Number(raw)
  return Number.isFinite(numeric) ? Math.max(0, numeric) : 0
}

const readCategory = (datum: ChartDatum, field: string): string => String(datum[field] ?? '')

/** 同一個類別有好幾列時合成一列、數值加總：軸上只有一個位置，分開畫後面的會不見，但合計又算了它 */
function mergeCategories(rows: ChartDatum[], categoryField: string, valueField: string): ChartDatum[] {
  const merged = new Map<string, ChartDatum>()
  for (const row of rows) {
    const key = readCategory(row, categoryField)
    const seen = merged.get(key)
    merged.set(key, seen ? { ...seen, [valueField]: readValue(seen, valueField) + readValue(row, valueField) } : row)
  }
  return merged.size === rows.length ? rows : [...merged.values()]
}

/** 依 sortOrder 排序（不動原陣列） */
export function sortParetoData(
  data: ChartDatum[],
  valueField: string,
  sortOrder: ParetoSortOrder
): ChartDatum[] {
  if (sortOrder === 'none') return [...data]

  return [...data].sort((a, b) => {
    const valueA = readValue(a, valueField)
    const valueB = readValue(b, valueField)
    return sortOrder === 'desc' ? valueB - valueA : valueA - valueB
  })
}

/**
 * 算出柏拉圖要畫的資料。
 *
 * 總和為 0 時回傳空陣列 —— 百分比算不出來，畫出來也沒有意義，
 * 而且可以避免除以零產生 NaN 座標。
 */
export function buildParetoData(
  data: ChartDatum[] | null | undefined,
  options: ParetoOptions
): ParetoDatum[] {
  const {
    categoryField,
    valueField,
    sortOrder = 'desc',
    enableThresholdFilter = true,
    thresholdPercent = 80,
    otherLabel = 'Other',
  } = options

  if (!data || data.length === 0) return []

  const sorted = sortParetoData(mergeCategories(data, categoryField, valueField), valueField, sortOrder)
  const total = d3.sum(sorted, (d) => readValue(d, valueField))
  if (total === 0) return []

  /** 依序累積，把累積值與百分比掛回每一筆 */
  const accumulate = (items: ChartDatum[], startFrom = 0): ParetoDatum[] => {
    let cumulative = startFrom
    return items.map((d) => {
      cumulative += readValue(d, valueField)
      return { ...d, cumulative, cumulativePercent: (cumulative / total) * 100 }
    })
  }

  if (!enableThresholdFilter) return accumulate(sorted)

  // 資料裡本來就叫「其他」的不參加排名；不然和併出來的那一筆同名，兩根長條疊在一起
  const isOther = (d: ChartDatum) => readCategory(d, categoryField) === otherLabel
  const named = sorted.filter((d) => !isOther(d))

  // 找到累積百分比首次達到門檻的位置，之後的項目全部併成「其他」
  let cumulative = 0
  let thresholdIndex = named.length
  for (let i = 0; i < named.length; i++) {
    cumulative += readValue(named[i], valueField)
    if ((cumulative / total) * 100 >= thresholdPercent) {
      thresholdIndex = i + 1
      break
    }
  }

  const mainItems = named.slice(0, thresholdIndex)
  const otherItems = [...named.slice(thresholdIndex), ...sorted.filter(isOther)]
  // 只剩一項就不併：名稱換成「其他」反而看不出是什麼
  if (otherItems.length === 1) return accumulate([...mainItems, ...otherItems])
  const result = accumulate(mainItems)

  if (otherItems.length > 0) {
    const otherValue = d3.sum(otherItems, (d) => readValue(d, valueField))
    const lastCumulative = result.length > 0 ? result[result.length - 1].cumulative : 0
    const mergedCumulative = lastCumulative + otherValue

    result.push({
      [categoryField]: otherLabel,
      [valueField]: otherValue,
      cumulative: mergedCumulative,
      cumulativePercent: (mergedCumulative / total) * 100,
      isOther: true,
      originalItems: otherItems,
    })
  }

  return result
}

/** 選取項目的合計 */
export interface ParetoSelectionSummary {
  /** 選取的項目數（只算資料裡有的） */
  count: number
  /** 選取項目的數值合計 */
  total: number
  /** 占全部的比例（0～1） */
  share: number
  /** 選取的項目，依柏拉圖順序 */
  categories: string[]
}

/** 算出選取項目的合計與占比 */
export function summarizeParetoSelection(rows: readonly { category: string; value: number }[], selected: readonly string[]): ParetoSelectionSummary {
  const set = new Set(selected)
  const all = rows.reduce((a, r) => a + r.value, 0)
  const picked = rows.filter((r) => set.has(r.category))
  const total = picked.reduce((a, r) => a + r.value, 0)
  return { count: picked.length, total, share: all ? total / all : 0, categories: picked.map((r) => r.category) }
}
