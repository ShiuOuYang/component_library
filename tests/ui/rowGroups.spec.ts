import { describe, expect, it } from 'vitest'
import { blocksOf, GroupHead, groupRows, linesOf, sizeOfGroups, type GroupOrder, type RowGroup } from '@/components/library/ui/table/rowGroups'

interface Row {
  id: number
  line: unknown
}
const rowsOf = (...lines: unknown[]): Row[] => lines.map((line, id) => ({ id, line }))
const ASC: GroupOrder = { type: 'string', direction: 'asc' }
/** 每一組寫成「名稱:第幾筆…@從第幾筆開始」 */
const show = (groups: RowGroup<Row>[]) => groups.map(({ name, rows, from }) => `${name}:${rows.map((r) => r.id).join('')}@${from}`)

describe('groupRows', () => {
  it('同一組的排在一起，組照先後排、列照原本的順序；沒有資料的自己一組，在最後', () => {
    const groups = groupRows(rowsOf('SMT-10', null, 'SMT-2', 'SMT-10', '', 'SMT-2'), (r) => r.line, ASC)
    expect(show(groups)).toEqual(['SMT-2:25@0', 'SMT-10:03@2', ':14@4'])
    expect(groups.map((g) => g.value)).toEqual(['SMT-2', 'SMT-10', null])
  })

  it('看起來一樣的是同一組：3 和字串的 3、前後多了空白；值留著第一個的寫法', () => {
    const groups = groupRows(rowsOf(3, '3', ' 3 ', 12), (r) => r.line, { type: 'number', direction: 'asc' })
    expect(show(groups)).toEqual(['3:012@0', '12:3@3'])
    expect(groups.map((g) => g.value)).toEqual([3, 12])
  })

  it('由大到小時沒有資料的還是在最後；日期、布林也可以', () => {
    const order: GroupOrder = { type: 'date', direction: 'desc' }
    expect(show(groupRows(rowsOf('2026/2/1', null, '2026/10/1', '2026/2/1'), (r) => r.line, order))).toEqual(['2026/10/1:2@0', '2026/2/1:03@1', ':1@3'])
    expect(groupRows(rowsOf(true, false), (r) => r.line, ASC).map((g) => g.value)).toEqual([false, true])
  })

  it('欄位給了選項就照它的順序，資料裡多出來的接在後面；反過來排時也跟著反', () => {
    const rows = rowsOf('done', 'other', 'hold', 'open', 'apart')
    const given = ['open', 'hold', 'done']
    expect(groupRows(rows, (r) => r.line, { ...ASC, given }).map((g) => g.name)).toEqual(['open', 'hold', 'done', 'apart', 'other'])
    expect(groupRows(rows, (r) => r.line, { type: 'string', direction: 'desc', given }).map((g) => g.name)).toEqual(['done', 'hold', 'open', 'other', 'apart'])
  })

  it('沒給順序的不重排：值一換就是新的一組，同樣的名稱可以再出現', () => {
    expect(show(groupRows(rowsOf('B', 'B', 'A', 'B'), (r) => r.line))).toEqual(['B:01@0', 'A:2@2', 'B:3@3'])
    expect(groupRows([], (r: Row) => r.line)).toEqual([])
  })
})

describe('blocksOf：第幾列到第幾列有哪幾組', () => {
  // A 0～3、B 4～6、C 7
  const groups = groupRows(rowsOf('A', 'A', 'A', 'A', 'B', 'B', 'B', 'C'), (r) => r.line, ASC)
  const page = (folded: string, start?: number, end?: number) =>
    blocksOf(groups, (g) => folded.includes(g.name), start, end).map(
      ({ group, rows, from, folded: shut, continued }) => `${continued ? '…' : ''}${group.name}${shut ? '+' : ''}${rows.map((r) => r.id).join('')}@${from}`
    )

  it('都打開時照列數切；切到一半的，下一頁再寫一次組名', () => {
    expect(sizeOfGroups(groups, () => false)).toBe(8)
    expect(page('')).toEqual(['A0123@0', 'B456@4', 'C7@7'])
    expect(page('', 0, 3)).toEqual(['A012@0'])
    expect(page('', 3, 6)).toEqual(['…A3@3', 'B45@4'])
    expect(page('', 6, 9)).toEqual(['…B6@6', 'C7@7'])
    // 剛好切在兩組中間
    expect(page('', 4, 7)).toEqual(['B456@4'])
  })

  it('收合的只佔一列，後面的往前補', () => {
    expect(sizeOfGroups(groups, (g) => g.name === 'A')).toBe(5)
    expect(page('A', 0, 3)).toEqual(['A+@0', 'B45@4'])
    expect(page('A', 3, 6)).toEqual(['…B6@6', 'C7@7'])
    expect(page('ABC', 0, 3)).toEqual(['A+@0', 'B+@4', 'C+@7'])
    expect(page('AB', 1, 2)).toEqual(['B+@4'])
  })
})

describe('linesOf：畫面上由上到下的每一列', () => {
  const show = (rows: (Row | GroupHead<Row>)[]) => rows.map((row) => (row instanceof GroupHead ? `[${row.id.replace('\u0000', '#')}]` : String(row.id)))

  it('每一組前面加上組名；記得每一列是第幾筆、它的組名在第幾列', () => {
    const groups = groupRows(rowsOf('A', 'A', 'B', 'C', 'C'), (r) => r.line, ASC)
    const lines = linesOf(blocksOf(groups, (g) => g.name === 'B', 1))
    expect(show(lines.rows)).toEqual(['[A]', '1', '[B]', '[C]', '3', '4'])
    expect(lines.at).toEqual([1, 1, 2, 3, 3, 4])
    expect(lines.head).toEqual([0, 0, 2, 3, 3, 3])
    expect(linesOf([])).toEqual({ rows: [], at: [], head: [] })
  })

  it('伺服器端：從第幾筆開始另外給；同一組出現好幾次，鍵不一樣', () => {
    const lines = linesOf(blocksOf(groupRows(rowsOf('B', 'A', 'B', 'B'), (r) => r.line), () => false), 40)
    expect(show(lines.rows)).toEqual(['[B]', '0', '[A]', '1', '[B#1]', '2', '3'])
    expect(lines.at).toEqual([40, 40, 41, 41, 42, 42, 43])
  })
})
