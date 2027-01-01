import { describe, expect, it } from 'vitest'
import { compareKeys, isNothing, orderKey, orderTypeOf, type OrderDirection, type OrderType } from '@/components/library/ui/table/columnOrder'

/** 照一欄的內容排好 */
function sorted<T>(values: T[], direction: OrderDirection = 'asc', type?: OrderType): T[] {
  const kind = type ?? orderTypeOf(values)
  return values
    .map((value) => ({ value, key: orderKey(value, kind, !!type) }))
    .sort((a, b) => compareKeys(a.key, b.key, direction))
    .map(({ value }) => value)
}

describe('orderTypeOf：看整欄是什麼', () => {
  it.each<[OrderType, string, unknown[]]>([
    ['number', '數字', [3, 1, 2.5]],
    ['number', '文字寫的數字', ['3', '-1', '+2', '.5', '1e3', '2.50']],
    ['number', '千分位', ['1,234', '500', '12,000']],
    ['number', '百分比', ['12.5%', '9%', '100%']],
    ['number', '貨幣', ['NT$1,200', '$800', '-NT$5', 'NT$-3', '(1,200)']],
    ['number', '全形', ['１２', '－３', '４．５']],
    ['number', '同一個單位', ['3.5mm', '12 mm', '0.8mm']],
    ['number', '有空白、沒有資料的寫法', [null, undefined, '', ' ', '—', 'N/A', '-', 3, '12']],
    ['date', '日期', ['2026/10/1', '2026/2/1']],
    ['date', '日期加時間', ['2026-02-01 08:30', '2026-02-01T08:30:15Z', '2026/2/1']],
    ['date', '時間點', [new Date(2026, 1, 1), new Date(2026, 9, 1)]],
    ['date', '有還沒決定的日期', ['2026/10/1', '未定', '2026/2/1']],
    ['date', '月份寫英文', ['Oct 1, 2026', '1 Feb 2026']],
    ['string', '正負號寫了兩次的不是數字', ['-NT$-5', '3']],
    ['string', '線別：不是十月', ['SMT-10', 'SMT-2']],
    ['string', '料號', ['R-0402', 'C-0603']],
    ['string', '單號：日期加流水號', ['20260901-012', '20260901-003']],
    ['string', '時間', ['12:45', '8:30']],
    ['string', '單位不一樣', ['3mm', '2kg']],
    ['string', '數字和文字混著', ['5', '3', 'X1']],
    ['string', '日期和文字混著', ['2026/10/1', 'A1']],
    ['string', '條碼：位數太多算不準', ['1234567890123456', '1234567890123457']],
    ['string', '編號加括號', ['(1)', '(2)']],
    ['string', '沒有這個月', ['2026/13/1', '2026/0/1']],
    ['string', '千分位點錯地方', ['12,34', '1,2']],
    ['string', '布林', [true, false]],
    ['string', '都沒有資料', [null, '', undefined]],
    ['string', '沒有列', []],
  ])('%s：%s', (type, _, values) => {
    expect(orderTypeOf(values)).toBe(type)
  })
})

describe('排先後', () => {
  it('日期照先後，不是照第一個數字', () => {
    expect(sorted(['2026/10/1', '2026/2/1', '2025/12/31', '2026/9/28'])).toEqual(['2025/12/31', '2026/2/1', '2026/9/28', '2026/10/1'])
    expect(sorted(['2026/10/1', '2026/2/1', '2025/12/31'], 'desc')).toEqual(['2026/10/1', '2026/2/1', '2025/12/31'])
  })

  it('同一天的照時間，有時區的換成同一個時間點', () => {
    expect(sorted(['2026-02-01 12:05', '2026-02-01 8:30', '2026-02-01'])).toEqual(['2026-02-01', '2026-02-01 8:30', '2026-02-01 12:05'])
    expect(sorted(['2026-02-01T09:00:00+08:00', '2026-02-01T00:30:00Z', '2026-02-01T00:30:00.500Z', '2026-01-31T19:00:00-0500'])).toEqual([
      '2026-01-31T19:00:00-0500',
      '2026-02-01T00:30:00Z',
      '2026-02-01T00:30:00.500Z',
      '2026-02-01T09:00:00+08:00',
    ])
    // 照寫的時間比會是 1:00、8:30、21:00
    expect(sorted(['2026-02-01T01:00:00Z', '2026-02-01T08:30:00+08:00', '2026-01-31T21:00:00-05:00'])).toEqual([
      '2026-02-01T08:30:00+08:00',
      '2026-02-01T01:00:00Z',
      '2026-01-31T21:00:00-05:00',
    ])
  })

  it('數字照大小：千分位、貨幣、百分比、負數、指數', () => {
    expect(sorted(['1,234', '500', '12,000', '3'])).toEqual(['3', '500', '1,234', '12,000'])
    expect(sorted(['NT$1,200', 'NT$800', '(1,200)', '-NT$5', 'NT$15,000'])).toEqual(['(1,200)', '-NT$5', 'NT$800', 'NT$1,200', 'NT$15,000'])
    expect(sorted(['12.5%', '9%', '100%'])).toEqual(['9%', '12.5%', '100%'])
    expect(sorted(['1e3', '20', '5e-1'])).toEqual(['5e-1', '20', '1e3'])
  })

  it('文字裡的數字照大小，同一天的單號照流水號', () => {
    expect(sorted(['SMT-10', 'SMT-2', 'smt-1'])).toEqual(['smt-1', 'SMT-2', 'SMT-10'])
    expect(sorted(['20260902-001', '20260901-012', '20260901-003'])).toEqual(['20260901-003', '20260901-012', '20260902-001'])
    expect(sorted(['12:45', '8:30', '12:05'])).toEqual(['8:30', '12:05', '12:45'])
  })

  it('沒有資料的不管哪個方向都在最後面，看不懂的在它前面', () => {
    expect(sorted([3, null, 1, '待補', '—', 2, ''])).toEqual([1, 2, 3, '待補', null, '—', ''])
    expect(sorted([3, null, 1, '待補', '—', 2, ''], 'desc')).toEqual([3, 2, 1, '待補', null, '—', ''])
    expect(sorted([2, '待補B', 1, '待補A'], 'desc')).toEqual([2, 1, '待補A', '待補B'])
    expect(sorted(['B', '-', 'A', '', 'n/a', 'NA-1'])).toEqual(['A', 'B', 'NA-1', '-', '', 'n/a'])
    expect(sorted(['B', '-', 'A', '', 'n/a', 'NA-1'], 'desc')).toEqual(['NA-1', 'B', 'A', '-', '', 'n/a'])
  })

  it('月份寫英文的照先後，看不懂的寫法也不會壞掉', () => {
    expect(sorted(['Oct 1, 2026', '1 Feb 2026', 'Dec 31, 2025'])).toEqual(['Dec 31, 2025', '1 Feb 2026', 'Oct 1, 2026'])
    expect(orderTypeOf(['mar 99 2026 ???'])).toBe('string')
  })

  it('一樣大的維持原本的先後', () => {
    const rows = [{ v: '2', at: 0 }, { v: '1', at: 1 }, { v: '2.0', at: 2 }, { v: 2, at: 3 }]
    const keyed = rows.map((row) => ({ row, key: orderKey(row.v, 'number') }))
    for (const direction of ['asc', 'desc'] as const) {
      const twos = [...keyed].sort((a, b) => compareKeys(a.key, b.key, direction)).map(({ row }) => row.at).filter((at) => at !== 1)
      expect(twos).toEqual([0, 2, 3])
    }
  })

  it('欄位自己指定的種類：看不懂的排後面，日期交給瀏覽器認', () => {
    expect(sorted(['10/1/2026', '2/1/2026', '未定'], 'asc', 'date')).toEqual(['2/1/2026', '10/1/2026', '未定'])
    expect(sorted(['2/1/2026', '12/31/2025', '10/1/2025'], 'asc', 'date')).toEqual(['10/1/2025', '12/31/2025', '2/1/2026'])
    expect(sorted([1767225600000, '2025/1/1'], 'asc', 'date')).toEqual(['2025/1/1', 1767225600000])
    expect(sorted(['5', 'X', '3'], 'desc', 'number')).toEqual(['5', '3', 'X'])
    expect(sorted(['12/20', '5/20', '100/200', true], 'asc', 'number')).toEqual(['5/20', '12/20', '100/200', true])
    expect(sorted(['10', '9', '1'], 'asc', 'string')).toEqual(['1', '9', '10'])
  })
})

it('isNothing：空白都算沒有資料，0 和 false 不算', () => {
  expect([null, undefined, '', '  ', NaN].map(isNothing)).toEqual([true, true, true, true, true])
  expect([0, false, '0', '—', []].map(isNothing)).toEqual([false, false, false, false, false])
})
