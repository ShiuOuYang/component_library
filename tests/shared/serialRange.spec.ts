import { describe, expect, it } from 'vitest'
import { checkRanges, formatSerial, nextFreeRange, parseSerial, type SerialAllocation } from '@/components/library/shared/serialRange'

describe('serialRange', () => {
  it('解析與格式化：數值比較、前綴含數字', () => {
    expect(parseSerial('A0099')).toEqual({ prefix: 'A', num: 99, width: 4 })
    expect(parseSerial(' A00100 ')).toEqual({ prefix: 'A', num: 100, width: 5 })
    expect(parseSerial('12345')).toEqual({ prefix: '', num: 12345, width: 5 })
    expect(parseSerial('ABC')).toBeNull()
    // 前綴含數字：沒給已知前綴時會被吃掉，給了就正確
    expect(parseSerial('MB2600001')).toMatchObject({ prefix: 'MB', num: 2600001 })
    expect(parseSerial('MB2600001', ['M', 'MB26'])).toEqual({ prefix: 'MB26', num: 1, width: 5 })
    expect(parseSerial('MB26-01', ['MB26'])).toEqual({ prefix: 'MB26-', num: 1, width: 2 })
    expect(formatSerial('A', 7, 4)).toBe('A0007')
    expect(formatSerial('A', 7)).toBe('A7')
  })

  it('重疊、無效、重複、超出區間、無法解析、跳號', () => {
    const allocs: SerialAllocation[] = [
      { id: 'r1', prefix: 'A', start: 1, end: 10 },
      { id: 'r2', prefix: 'A', start: 8, end: 20 },
      { id: 'r3', prefix: 'B', start: 1, end: 5 },
      { id: 'bad', prefix: 'C', start: 9, end: 2 },
    ]
    const used = ['A1', 'A2', 'A0004', 'A04', 'A6', 'A30', 'B5', '??']
    const c = checkRanges(allocs, used)
    expect(c.overlaps).toEqual([{ a: 'r1', b: 'r2', from: 8, to: 10 }])
    expect(c.invalid).toEqual(['bad'])
    expect(c.duplicates).toEqual(['A0004']) // A0004 與 A04 是同一個號碼
    expect(c.outOfRange).toEqual(['A30'])
    expect(c.unparsable).toEqual(['??'])
    const r1 = c.ranges[0]
    expect(r1).toMatchObject({ allocated: 10, used: 4, maxUsed: 6, remaining: 4 })
    expect(r1.gaps).toEqual([3, 5])
    expect(c.ranges[1]).toMatchObject({ used: 0, maxUsed: null, remaining: 13, gaps: [] })
    expect(c.ranges[2]).toMatchObject({ used: 1, gaps: [1, 2, 3, 4] })
    expect(c.ranges[3]).toMatchObject({ allocated: 0 })
  })

  it('下一段區間', () => {
    const allocs: SerialAllocation[] = [
      { id: 'a', prefix: 'A', start: 1, end: 100 },
      { id: 'b', prefix: 'A', start: 101, end: 300 },
      { id: 'x', prefix: 'A', start: 900, end: 1 },
    ]
    expect(nextFreeRange(allocs, 'A', 50)).toEqual({ start: 301, end: 350 })
    expect(nextFreeRange(allocs, 'Z', 10)).toEqual({ start: 1, end: 10 })
    expect(nextFreeRange(allocs, 'A', 0)).toEqual({ start: 301, end: 301 })
  })
})
