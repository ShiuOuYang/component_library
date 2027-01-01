import { describe, expect, it } from 'vitest'
import { boundsOf, choicesOf, isFiltering, nameOf, testOf, type ColumnFilter } from '@/components/library/ui/table/columnFilters'

/** ChptTable 每一欄的篩選：哪幾列符合、清單裡列哪些值 */

const kept = (filter: ColumnFilter, values: unknown[], told?: 'number' | 'date' | 'string') => values.filter(testOf(filter, told))

describe('isFiltering：有沒有真的在篩', () => {
  it('沒有條件、空的條件都不算', () => {
    expect([undefined, [], '', '  ', {}, { from: undefined, to: '' }].map((f) => isFiltering(f as ColumnFilter))).toEqual([false, false, false, false, false, false])
  })
  it('勾了空白的、只給一邊的、從 0 開始的都算', () => {
    expect([[null], 'a', { from: 0 }, { to: '2026-02-01' }].map((f) => isFiltering(f))).toEqual([true, true, true, true])
  })
})

describe('testOf：勾選的值', () => {
  it('用看到的字比：數字和文字、前後多的空白都是同一個', () => {
    expect(kept([1, 'A'], [1, '1', 'A ', 'B', 11])).toEqual([1, '1', 'A '])
  })
  it('沒有資料的是 null：null、undefined、空字串、只有空白都算', () => {
    expect(kept([null], [null, undefined, '', '  ', 0, false, '—'])).toEqual([null, undefined, '', '  '])
  })
  it('true、false', () => {
    expect(kept([false], [true, false, 'false', null])).toEqual([false, 'false'])
  })
  it('格子裡是陣列（好幾個標籤）：有一個符合就算，空陣列是沒有資料', () => {
    expect(kept(['急件'], [['急件', '重工'], ['重工'], [], null])).toEqual([['急件', '重工']])
    expect(kept([null], [['重工'], [], null])).toEqual([[], null])
  })
})

describe('testOf：包含的字', () => {
  it('不分大小寫，前後的空白不算；數字也比得到', () => {
    expect(kept(' wo-1 ', ['WO-12', 'wo-100', 'PO-1', null])).toEqual(['WO-12', 'wo-100'])
    expect(kept('20', [120, 2001, 15])).toEqual([120, 2001])
  })
})

describe('testOf：範圍', () => {
  it('頭尾都算；千分位、貨幣、百分比看得懂；空白和不是數字的不算', () => {
    expect(kept({ from: 500, to: 1500 }, ['NT$500', '1,234', 1500, '1,501', 499, '', null, '缺貨', 'A-800'])).toEqual(['NT$500', '1,234', 1500])
  })
  it('只給一邊', () => {
    expect(kept({ from: 10 }, [9, 10, 11])).toEqual([10, 11])
    expect(kept({ to: 10 }, [9, 10, 11])).toEqual([9, 10])
    expect(kept({ from: '1,000' }, [999, 1000])).toEqual([1000])
  })
  it('日期到那一天的最後；寫了時間的到那一刻', () => {
    const times = ['2026-02-01 00:00', '2026-02-03 18:30', '2026-02-04 00:00', '2026/2/3', null]
    expect(kept({ from: '2026-02-01', to: '2026-02-03' }, times)).toEqual(['2026-02-01 00:00', '2026-02-03 18:30', '2026/2/3'])
    expect(kept({ to: '2026-02-03 12:00' }, times)).toEqual(['2026-02-01 00:00', '2026/2/3'])
  })
  it('Date 物件也比得到', () => {
    const day = new Date(2026, 1, 3, 9)
    expect(kept({ from: '2026-02-03', to: '2026-02-03' }, [day, new Date(2026, 1, 4)])).toEqual([day])
  })
  it('欄位自己指定是日期的，10/1/2026 這種寫法也比得到；沒指定的不猜', () => {
    expect(kept({ from: '2026-09-01' }, ['10/1/2026', '8/1/2026'], 'date')).toEqual(['10/1/2026'])
    expect(kept({ from: '2026-09-01' }, ['10/1/2026', '8/1/2026'])).toEqual([])
  })
  it('看不懂的條件當作沒有', () => {
    expect(kept({ from: '很多' }, [1, 'A', null])).toEqual([1, 'A', null])
  })
})

describe('choicesOf：清單裡列哪些', () => {
  const list = (source: Partial<Parameters<typeof choicesOf>[0]>) => choicesOf({ values: [], type: 'string', counted: true, ...source })

  it('照先後排、附筆數，沒有資料的合成一項放最後', () => {
    expect(list({ values: ['SMT-10', null, 'SMT-2', 'SMT-2', '', 'DIP-1'] })).toEqual([
      { name: 'DIP-1', value: 'DIP-1', label: 'DIP-1', count: 1 },
      { name: 'SMT-2', value: 'SMT-2', label: 'SMT-2', count: 2 },
      { name: 'SMT-10', value: 'SMT-10', label: 'SMT-10', count: 1 },
      { name: '', value: null, label: '', count: 2 },
    ])
  })
  it('數字照大小，值保留原本的型別', () => {
    expect(list({ values: [10, 9, 100], type: 'number' }).map((c) => c.value)).toEqual([9, 10, 100])
  })
  it('欄位給的選項照它的順序和名稱，0 筆也列；資料裡多出來的接在後面', () => {
    const given = [{ value: 'run', label: '運轉' }, { value: 'idle', label: '待機' }, { value: 'down', label: '停機' }]
    expect(list({ values: ['idle', 'pm', 'idle', null], given }).map((c) => [c.label, c.count])).toEqual([['運轉', 0], ['待機', 2], ['停機', 0], ['pm', 1], ['', 1]])
  })
  it('選項可以只寫值', () => {
    expect(list({ given: ['甲', 2] }).map((c) => [c.label, c.value])).toEqual([['甲', '甲'], ['2', 2]])
  })
  it('現在勾著、資料裡已經沒有的也列：才取消得掉', () => {
    expect(list({ values: ['A'], picked: ['B', null] }).map((c) => [c.name, c.count])).toEqual([['A', 1], ['B', 0], ['', 0]])
  })
  it('陣列的每一個值各算一次，同一格重複的不多算', () => {
    expect(list({ values: [['急件', '重工'], ['急件', '急件'], []] }).map((c) => [c.name, c.count])).toEqual([['急件', 2], ['重工', 1], ['', 1]])
  })
  it('不知道有幾列的（伺服器端）不寫筆數', () => {
    expect(list({ given: ['甲'], picked: ['乙'], counted: false })).toEqual([{ name: '甲', value: '甲', label: '甲' }, { name: '乙', value: '乙', label: '乙' }])
  })
  it('物件之類的用看到的字', () => {
    const day = new Date(2026, 1, 3)
    expect(list({ values: [day] })[0]).toEqual({ name: nameOf(day), value: String(day), label: String(day), count: 1 })
  })
})

describe('boundsOf：現有資料從哪裡到哪裡', () => {
  it('照原本的寫法', () => {
    expect(boundsOf(['NT$1,200', 'NT$800', null, '缺貨'], 'number')).toEqual({ from: 'NT$800', to: 'NT$1,200' })
    expect(boundsOf(['2026/10/1', '2026/2/1'], 'date')).toEqual({ from: '2026/2/1', to: '2026/10/1' })
  })
  it('沒有數字、日期時是 null', () => {
    expect(boundsOf([null, '缺貨'], 'number')).toBeNull()
    expect(boundsOf([], 'date')).toBeNull()
  })
  it('欄位自己指定的寫法也算', () => {
    expect(boundsOf(['10/1/2026', '2/1/2026'], 'date', true)).toEqual({ from: '2/1/2026', to: '10/1/2026' })
    expect(boundsOf(['10/1/2026'], 'date')).toBeNull()
  })
})
