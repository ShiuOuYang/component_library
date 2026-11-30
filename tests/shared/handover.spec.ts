import { describe, expect, it } from 'vitest'
import { handoverAge, handoverId, handoverView, openByCategory, type HandoverItem, type HandoverShift } from '@/components/library/shared/handover'

const SHIFTS: HandoverShift[] = [
  { id: 's1', label: '1' },
  { id: 's2', label: '2' },
  { id: 's3', label: '3' },
  { id: 's4', label: '4' },
]
const ITEMS: HandoverItem[] = [
  { id: 'a', category: 'equipment', title: 'A', shiftId: 's1' }, // 一直沒結
  { id: 'b', category: 'safety', title: 'B', shiftId: 's1', priority: 'high', closedShiftId: 's3' },
  { id: 'c', category: 'quality', title: 'C', shiftId: 's2', closedShiftId: 's2' }, // 當班結
  { id: 'd', category: 'material', title: 'D', shiftId: 's3', priority: 'high' },
  { id: 'x', category: 'other', title: 'X', shiftId: 'nope' }, // 班次不存在
]
const ids = (list: HandoverItem[]) => list.map((i) => i.id)

describe('handover', () => {
  it('每一班的帶入 / 新增 / 結案', () => {
    const v1 = handoverView(ITEMS, SHIFTS, 's1')!
    expect(ids(v1.carried)).toEqual([])
    expect(ids(v1.added)).toEqual(['b', 'a']) // 重要在前
    expect(v1.openAtEnd).toBe(2)
    expect(ids(v1.openHigh)).toEqual(['b'])
    const v2 = handoverView(ITEMS, SHIFTS, 's2')!
    expect(ids(v2.carried)).toEqual(['b', 'a'])
    expect(ids(v2.added)).toEqual(['c'])
    expect(ids(v2.closed)).toEqual(['c'])
    expect(v2.openAtEnd).toBe(2)
    const v3 = handoverView(ITEMS, SHIFTS, 's3')!
    expect(ids(v3.carried)).toEqual(['b', 'a']) // b 在本班結案，開始時仍開著
    expect(ids(v3.closed)).toEqual(['b'])
    expect(ids(v3.added)).toEqual(['d'])
    expect(v3.openAtEnd).toBe(2)
    expect(ids(v3.openHigh)).toEqual(['d'])
    const v4 = handoverView(ITEMS, SHIFTS, 's4')!
    expect(ids(v4.carried)).toEqual(['d', 'a'])
    expect(v4.index).toBe(3)
    expect(handoverView(ITEMS, SHIFTS, 'nope')).toBeNull()
  })

  it('跨了幾班、各分類未結數', () => {
    expect(handoverAge(ITEMS[0], SHIFTS, 's4')).toBe(3)
    expect(handoverAge(ITEMS[1], SHIFTS, 's4')).toBe(2) // 在 s3 結案
    expect(handoverAge(ITEMS[1], SHIFTS, 's2')).toBe(1)
    expect(handoverAge(ITEMS[2], SHIFTS, 's4')).toBe(0)
    expect(handoverAge(ITEMS[4], SHIFTS, 's4')).toBe(0)
    expect(openByCategory(ITEMS, SHIFTS, 's3')).toEqual({ safety: 0, quality: 0, equipment: 1, material: 1, other: 0 })
    expect(openByCategory(ITEMS, SHIFTS, 'nope').equipment).toBe(0)
    expect(handoverId()).not.toBe(handoverId())
  })
})
