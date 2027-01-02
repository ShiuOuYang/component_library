import { nameOf, plain, type FilterValue } from './columnFilters'
import { compareKeys, orderKey, type OrderDirection, type OrderType } from './columnOrder'

/**
 * rowGroups — 表格分組：同一組的排在一起，前面一列寫組名、幾筆、小計
 *
 * 怎樣算同一組，跟欄位篩選的清單一樣（nameOf）：3 和 '3' 是同一組，前後的空白不算，沒有資料的自己一組。
 */
export interface RowGroup<T> {
  /** 認這一組用的，見 nameOf；沒有資料的是空字串 */
  name: string
  /** 這一組的值；沒有資料的是 null */
  value: FilterValue
  /** 照目前的排序 */
  rows: T[]
  /** 第一列在排好的資料裡是第幾筆 */
  from: number
}

export interface GroupOrder {
  type: OrderType
  /** 種類是欄位自己指定的 */
  told?: boolean
  direction: OrderDirection
  /** 欄位給的選項：先照它的順序，資料裡多出來的接在後面 */
  given?: readonly unknown[]
}

/** 分組並排好先後。沒給 order 的不重排，值一換就是新的一組（伺服器端手上只有這一頁，順序由它決定） */
export function groupRows<T>(rows: readonly T[], read: (row: T) => unknown, order?: GroupOrder): RowGroup<T>[] {
  const groups: RowGroup<T>[] = []
  const found = new Map<string, RowGroup<T>>()
  for (const row of rows) {
    const value = read(row)
    const name = nameOf(value)
    let group = order ? found.get(name) : groups[groups.length - 1]
    if (!group || group.name !== name) {
      group = { name, value: plain(value), rows: [], from: 0 }
      groups.push(group)
      found.set(name, group)
    }
    group.rows.push(row)
  }
  if (order) {
    const given = new Map((order.given ?? []).map((value, i) => [nameOf(value), i]))
    const keys = new Map(groups.map((group) => [group, orderKey(group.value, order.type, order.told)]))
    groups.sort((a, b) => {
      const [i, j] = [given.get(a.name), given.get(b.name)]
      if (i !== undefined && j !== undefined) return order.direction === 'desc' ? j - i : i - j
      if (i !== undefined || j !== undefined) return i === undefined ? 1 : -1
      return compareKeys(keys.get(a)!, keys.get(b)!, order.direction)
    })
  }
  let from = 0
  for (const group of groups) {
    group.from = from
    from += group.rows.length
  }
  return groups
}

/** 一組在畫面上的那一段 */
export interface GroupBlock<T> {
  group: RowGroup<T>
  folded: boolean
  /** 從上一頁接下來的 */
  continued: boolean
  /** 要畫的列；收合的沒有 */
  rows: T[]
  /** 第一列在排好的資料裡是第幾筆 */
  from: number
}

type Folded<T> = (group: RowGroup<T>) => boolean

/**
 * 分頁時佔幾列：收合的組是一列，打開的有幾筆算幾列。
 * 打開的組名不算：接到下一頁時會再寫一次，算進去的話，總頁數會跟著怎麼切而變
 */
const sizeOf = <T>(group: RowGroup<T>, isFolded: Folded<T>): number => (isFolded(group) ? 1 : group.rows.length)

/** 全部佔幾列 */
export const sizeOfGroups = <T>(groups: readonly RowGroup<T>[], isFolded: Folded<T>): number =>
  groups.reduce((total, group) => total + sizeOf(group, isFolded), 0)

/** 第 start 到 end 列（不含 end）有哪幾組、每一組的哪幾列 */
export function blocksOf<T>(groups: readonly RowGroup<T>[], isFolded: Folded<T>, start = 0, end = Infinity): GroupBlock<T>[] {
  const blocks: GroupBlock<T>[] = []
  let at = 0
  for (const group of groups) {
    if (at >= end) break
    const folded = isFolded(group)
    const size = sizeOf(group, isFolded)
    const [first, last] = [Math.max(start - at, 0), Math.min(end - at, size)]
    if (first < last) {
      blocks.push({ group, folded, continued: first > 0, rows: folded ? [] : group.rows.slice(first, last), from: group.from + first })
    }
    at += size
  }
  return blocks
}

/** 組名那一列：跟資料列排在一起畫，照這個類別認 */
export class GroupHead<T = unknown> {
  [key: string]: unknown
  constructor(
    readonly block: GroupBlock<T>,
    /** 伺服器端沒照組排好的，同一組會出現好幾次，鍵不能一樣 */
    readonly id: string
  ) {}
}

/** 畫面上由上到下的每一列 */
export interface GroupLines<T> {
  rows: (T | GroupHead<T>)[]
  /** 每一列是資料的第幾筆；組名是它下面那一筆 */
  at: number[]
  /** 每一列的組名在第幾列 */
  head: number[]
}

/** 每一組前面加上組名。first：第一組的第一筆是第幾筆（伺服器端手上只有這一頁） */
export function linesOf<T>(blocks: readonly GroupBlock<T>[], first = 0): GroupLines<T> {
  const lines: GroupLines<T> = { rows: [], at: [], head: [] }
  const times = new Map<string, number>()
  for (const block of blocks) {
    const { name } = block.group
    const time = times.get(name) ?? 0
    times.set(name, time + 1)
    const head = lines.rows.length
    const from = first + block.from
    const add = (row: T | GroupHead<T>, at: number) => {
      lines.rows.push(row)
      lines.at.push(at)
      lines.head.push(head)
    }
    add(new GroupHead(block, time ? `${name}\u0000${time}` : name), from)
    block.rows.forEach((row, i) => add(row, from + i))
  }
  return lines
}
