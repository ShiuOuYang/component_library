import { compareKeys, isNothing, orderKey, readDate, readNumber, type OrderType } from './columnOrder'
import type { SelectOption } from '../../shared/types/ui.types'

/**
 * columnFilters — ChptTable 每一欄自己的篩選：條件長什麼樣子、哪幾列符合、清單裡列哪些值
 *
 * 看的是格子裡的內容：沒有資料的（null、空字串）算同一種；放陣列的（好幾個標籤）有一個符合就算。
 */

/** 勾選的一個值；沒有資料的是 null */
export type FilterValue = string | number | boolean | null

/** 從哪裡到哪裡，頭尾都算，可以只給一邊。日期寫 '2026-02-01'，到那一天的最後 */
export interface FilterRange {
  from?: string | number
  to?: string | number
}

/** 一欄的篩選：勾了哪幾個值、包含哪些字、從哪裡到哪裡 */
export type ColumnFilter = FilterValue[] | string | FilterRange

/** 欄位的 key 對應篩選 */
export type ColumnFilters = Record<string, ColumnFilter>

/** 面板給什麼：勾選清單、從～到、包含哪些字 */
export type FilterKind = 'list' | 'range' | 'text'

/** 一格裡的每一個值 */
const partsOf = (value: unknown): readonly unknown[] => (!Array.isArray(value) ? [value] : value.length ? value : [null])

/** 用看到的字認：1 和 '1'、後面多一個空白的，在清單裡是同一個 */
export const nameOf = (value: unknown): string => (isNothing(value) ? '' : String(value).trim())

/** 有沒有真的在篩 */
export function isFiltering(filter: ColumnFilter | undefined): filter is ColumnFilter {
  if (!filter) return false
  if (Array.isArray(filter)) return filter.length > 0
  return typeof filter === 'string' ? filter.trim() !== '' : !isNothing(filter.from) || !isNothing(filter.to)
}

/** 這一頭是日期還是數字，在哪裡；日期沒寫時間的，`end` 算到那一天的最後 */
function edgeOf(value: string | number | undefined, end: boolean): { type: OrderType; at: number } | null {
  if (isNothing(value)) return null
  const day = readDate(value)
  if (day === null) {
    const n = readNumber(value)?.n
    return n === undefined ? null : { type: 'number', at: n }
  }
  if (!end || String(value).includes(':')) return { type: 'date', at: day }
  const last = new Date(day)
  return { type: 'date', at: new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1).getTime() - 1 }
}

/** 一格的內容符不符合；`told` 是欄位自己指定的種類，寫法跟排序一樣盡量認 */
export function testOf(filter: ColumnFilter, told?: OrderType): (value: unknown) => boolean {
  if (Array.isArray(filter)) {
    const wanted = new Set(filter.map(nameOf))
    return (value) => partsOf(value).some((part) => wanted.has(nameOf(part)))
  }
  if (typeof filter === 'string') {
    const text = filter.trim().toLowerCase()
    return (value) => partsOf(value).some((part) => nameOf(part).toLowerCase().includes(text))
  }
  const [from, to] = [edgeOf(filter.from, false), edgeOf(filter.to, true)]
  // 看不懂的條件：當作沒有
  const type = (from ?? to)?.type
  if (!type) return () => true
  return (value) =>
    partsOf(value).some((part) => {
      const [group, at] = orderKey(part, type, type === told)
      return group === 0 && typeof at === 'number' && (!from || at >= from.at) && (!to || at <= to.at)
    })
}

/** 打開面板時跟表格要的內容；開著的時候跟著資料更新 */
export interface FilterSource {
  kind: FilterKind
  type: OrderType
  /** 搜尋、篩選之後剩幾列 */
  total: number
  /** 伺服器端查詢：打完才送出，不邊打邊送 */
  lazy: boolean
  choices: () => FilterChoice[]
  /** 現有的資料從哪裡到哪裡 */
  bounds: () => { from: unknown; to: unknown } | null
  /** 沒有資料的有幾列 */
  blanks: () => number
}

/** 清單裡的一項 */
export interface FilterChoice {
  /** 見 nameOf；沒有資料的是空字串 */
  name: string
  value: FilterValue
  /** 沒有資料的是空字串，由畫面決定怎麼寫 */
  label: string
  /** 有幾列；不知道的（伺服器端）沒有 */
  count?: number
}

/** 條件裡記的值：沒有資料的是 null，日期這類物件換成文字 */
export const plain = (value: unknown): FilterValue =>
  isNothing(value) ? null : typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? value : String(value)

export interface ChoiceSource {
  /** 符合其他條件的每一列，這一欄的內容 */
  values: Iterable<unknown>
  type: OrderType
  /** 欄位給的選項：照它的順序、用它的名稱 */
  given?: readonly (SelectOption<string | number | boolean> | string | number)[]
  /** 現在勾著的：篩到沒有了也留著，才取消得掉 */
  picked?: readonly FilterValue[]
  /** 算不算得出有幾列 */
  counted: boolean
}

/** 清單裡列哪些：欄位有給選項的照它的，資料裡多出來的接在後面；沒給的照先後排，空白在最後 */
export function choicesOf({ values, type, given = [], picked = [], counted }: ChoiceSource): FilterChoice[] {
  const found = new Map<string, FilterChoice>()
  const add = (value: unknown, label: string): FilterChoice => {
    const name = nameOf(value)
    let one = found.get(name)
    if (!one) found.set(name, (one = { name, value: plain(value), label, ...(counted ? { count: 0 } : {}) }))
    return one
  }
  for (const option of given) {
    if (typeof option === 'object') add(option.value, option.label)
    else add(option, nameOf(option))
  }
  const own = found.size
  for (const value of values) {
    const parts = partsOf(value)
    for (const part of parts.length > 1 ? new Map(parts.map((p) => [nameOf(p), p])).values() : parts) {
      const one = add(part, nameOf(part))
      if (one.count !== undefined) one.count++
    }
  }
  for (const value of picked) add(value, nameOf(value))
  const all = [...found.values()]
  const rest = all.slice(own).map((one) => ({ one, key: orderKey(one.value, type) }))
  return [...all.slice(0, own), ...rest.sort((a, b) => compareKeys(a.key, b.key, 'asc')).map(({ one }) => one)]
}

/** 最小、最大的那兩個，照原本的寫法；沒有數字、日期時是 null */
export function boundsOf(values: Iterable<unknown>, type: OrderType, told = false): { from: unknown; to: unknown } | null {
  let low: { at: number; value: unknown } | null = null
  let high: { at: number; value: unknown } | null = null
  for (const value of values) {
    for (const part of partsOf(value)) {
      const [group, at] = orderKey(part, type, told)
      if (group !== 0 || typeof at !== 'number') continue
      if (!low || at < low.at) low = { at, value: part }
      if (!high || at > high.at) high = { at, value: part }
    }
  }
  return low && high && { from: low.value, to: high.value }
}
