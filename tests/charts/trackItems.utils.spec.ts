import { describe, expect, it } from 'vitest'
import { findItem, moveSpan, rowMark, trackItems, uniqueKeys, type ItemIdentity } from '@/components/library/charts/utils/trackItems'

interface Row {
  name?: unknown
  v?: number
}
const row: ItemIdentity<Row> = { id: (r) => r.name, mark: rowMark }
/** 沒有名稱的數列 */
const plain: ItemIdentity<number> = { id: () => null, mark: (v) => v }
const inPlace: ItemIdentity<number> = { ...plain, stay: true }
const named = (...names: string[]): Row[] => names.map((name, i) => ({ name, v: i }))
const all = <T>(before: readonly T[], after: readonly T[], by: ItemIdentity<T>) => trackItems(before, after, by)(before.map((_, i) => i))

describe('trackItems：原本第幾筆現在是第幾筆', () => {
  it('同一個物件：不管名稱與內容', () => {
    const [a, b, c] = named('同名', '同名', '同名')
    expect(all([a, b, c], [c, a, b], row)).toEqual([1, 2, 0])
    expect(all([a, b, c], [b], row)).toEqual([null, 0, null])
  })

  it('名稱相同：數值變了、換了順序都認得；不在了是 null', () => {
    expect(all(named('A', 'B', 'C'), [{ name: 'C', v: 9 }, { name: 'D', v: 1 }, { name: 'A', v: 9 }], row)).toEqual([2, null, 0])
    // 編號是數字、日期也一樣
    expect(all([{ name: 1 }, { name: 2 }], [{ name: 2 }, { name: 1 }], row)).toEqual([1, 0])
    const day = (d: number) => ({ name: new Date(2026, 0, d) })
    expect(all([day(1), day(2), day(3)], [day(2), day(3), day(4)], row)).toEqual([null, 0, 1])
  })

  it('同名的不只一個：先看內容，再看離原本位置最近的，不會兩筆認到同一筆', () => {
    const before = [{ name: 'A', v: 1 }, { name: 'B', v: 5 }, { name: 'A', v: 2 }]
    expect(all(before, [{ name: 'A', v: 2 }, { name: 'A', v: 1 }, { name: 'B', v: 5 }], row)).toEqual([1, 2, 0])
    expect(all(before, [{ name: 'A', v: 7 }, { name: 'B', v: 8 }, { name: 'A', v: 9 }], row)).toEqual([0, 1, 2])
    expect(all(before, [{ name: 'A', v: 7 }], row)).toEqual([0, null, null])
  })

  it('沒有名稱、整段往前推：重複的數值也不會認錯', () => {
    const was = [1, 1, 2, 1, 1, 2, 3, 1]
    expect(all(was, [...was.slice(3), 5, 5, 5], plain)).toEqual([null, null, null, 0, 1, 2, 3, 4])
    // 一直往後加
    expect(all(was, [...was, 1, 1], plain)).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
  })

  it('只重疊一點點的不算往前推：照內容找', () => {
    expect(all([9, 8, 7, 1], [1, 7, 8, 9], plain)).toEqual([3, 2, 1, 0])
  })

  it('stay：沒有名稱、內容也不在了，留在同一個位置；位置超出範圍才是 null', () => {
    expect(all([1, 2, 3], [4, 5, 6], plain)).toEqual([null, null, null])
    expect(all([1, 2, 3], [4, 5, 6], inPlace)).toEqual([0, 1, 2])
    expect(all([1, 2, 3], [4, 5], inPlace)).toEqual([0, 1, null])
    expect(all([1, 2, 3], [], inPlace)).toEqual([null, null, null])
  })

  it('資料裡本來就沒有的位置不動它；問兩次答案一樣', () => {
    const move = trackItems(named('A', 'B'), named('B', 'A'), row)
    expect(move([-1, 5, 0, 0])).toEqual([-1, 5, 1, 1])
    expect(move([1])).toEqual([0])
  })

  it('筆數很多時不比對整段，還是認得出內容', () => {
    const was = Array.from({ length: 12_000 }, (_, i) => i)
    const move = trackItems(was, was.slice(100), plain)
    expect(move([99, 100, 11_999])).toEqual([null, 0, 11_899])
  })
})

describe('findItem：記住的是那一筆本身', () => {
  it('同一個物件、同名的；不在了是 -1', () => {
    const list = named('A', 'B')
    expect(findItem(list[1], list, row)).toBe(1)
    expect(findItem({ name: 'B', v: 99 }, list, row)).toBe(1)
    expect(findItem({ name: 'C' }, list, row)).toBe(-1)
  })
})

describe('moveSpan：連續選取的一段', () => {
  const span = (before: string, after: string, members: number[], round = false) => {
    const [a, b] = [named(...before), named(...after)]
    return moveSpan(trackItems(a, b, row), members, a.length, b.length, round)
  }

  it('往前推、中間多了新的、少了一端', () => {
    expect(span('ABCDE', 'CDEFG', [2, 3])).toEqual([0, 1])
    expect(span('ABCDE', 'ABxCDE', [1, 2])).toEqual([1, 3])
    expect(span('ABCDE', 'CDE', [1, 2, 3])).toEqual([0, 1])
  })

  it('全部不在了，或重新排過、中間夾了原本沒選的：不是同一段了', () => {
    expect(span('ABCDE', 'DE', [0, 1])).toBeNull()
    expect(span('ABCDE', 'BADCE', [1, 2])).toBeNull()
    expect(span('ABCDE', 'CBADE', [1, 2])).toEqual([0, 1])
  })

  it('頭尾相連的圖：從最後接到第一個；全選時起點不變', () => {
    expect(span('ABCDE', 'ABCDE', [4, 0], true)).toEqual([4, 0])
    expect(span('ABCDE', 'EABCD', [4, 0], true)).toEqual([0, 1])
    expect(span('ABCDE', 'BCDEA', [0, 1], true)).toEqual([4, 0])
    expect(span('ABC', 'ABC', [1, 2, 0], true)).toEqual([1, 0])
    expect(span('ABCDE', 'EABCD', [4, 0])).toEqual([0, 1])
    expect(span('ABCDE', 'BCDEA', [0, 1])).toBeNull()
  })
})

describe('uniqueKeys、rowMark', () => {
  it('同名的加上它是第幾個；空白的也有 key', () => {
    const keys = uniqueKeys(['A', 'B', 'A', null, undefined, 'A'])
    expect(new Set(keys).size).toBe(6)
    expect(keys.slice(0, 2)).toEqual(['A', 'B'])
    // 順序換了，同名的那幾個還是同一組 key
    expect(new Set(uniqueKeys(['A', 'A', 'B', 'A', null, '']))).toEqual(new Set(keys))
  })

  it('一列的內容：巢狀的物件不看，日期看時間', () => {
    const at = new Date(2026, 0, 2)
    expect(rowMark({ a: 1, at, deep: { x: 1 } })).toBe(rowMark({ a: 1, at: new Date(at), deep: { x: 2 } }))
    expect(rowMark({ a: 1 })).not.toBe(rowMark({ a: 2 }))
    expect(rowMark(5)).toBe('5')
    expect(rowMark(null)).toBe('')
  })
})
