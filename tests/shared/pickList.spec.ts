import { describe, expect, it } from 'vitest'
import { applyPickScan, compareLocation, parsePickScan, pickLineStatus, remaining, summarizePick, type PickLine } from '@/components/library/shared/pickList'

const LINES: PickLine[] = [
  { id: 'a', partNo: 'C-104', required: 10, picked: 4, location: 'A-10', substitutes: ['C-104B'] },
  { id: 'b', partNo: 'R-1K', required: 5, location: 'A-2' },
  { id: 'c', partNo: 'U-01', required: 2, picked: 2 },
  { id: 'd', partNo: 'J-USB', required: 8, onHand: 3, location: 'B-1' },
]

describe('pickList', () => {
  it('解析掃碼', () => {
    expect(parsePickScan('C-104')).toEqual({ partNo: 'C-104', qty: 1 })
    expect(parsePickScan(' C-104*3 ')).toEqual({ partNo: 'C-104', qty: 3 })
    expect(parsePickScan('C-104|3|L01')).toEqual({ partNo: 'C-104', qty: 3, lot: 'L01' })
    expect(parsePickScan('C-104,,L01')).toEqual({ partNo: 'C-104', qty: 1, lot: 'L01' })
    expect(parsePickScan('')).toBeNull()
    expect(parsePickScan('C-104*0')).toBeNull()
    expect(parsePickScan('C-104*abc')).toBeNull()
  })

  it('狀態、剩餘、儲位排序', () => {
    expect(LINES.map(pickLineStatus)).toEqual(['partial', 'pending', 'done', 'short'])
    expect(remaining(LINES[0])).toBe(6)
    expect(remaining({ ...LINES[2], picked: 5 })).toBe(0)
    expect(['A-10', undefined, 'A-2', 'a-3', undefined].sort(compareLocation)).toEqual(['A-2', 'a-3', 'A-10', undefined, undefined])
  })

  it('套用掃碼：成功、超揀、已完成、不在單上、替代料', () => {
    const ok = applyPickScan(LINES, 'c-104*2*L9')
    expect(ok.status).toBe('ok')
    if (ok.status === 'ok') {
      expect(ok.line).toMatchObject({ picked: 6, lots: [{ lot: 'L9', qty: 2 }] })
      expect(ok.lines[1]).toBe(LINES[1])
    }
    const over = applyPickScan(LINES, 'C-104*7')
    expect(over).toMatchObject({ status: 'over', remaining: 6 })
    expect(applyPickScan(LINES, 'C-104*7', { allowOver: true }).status).toBe('ok')
    expect(applyPickScan(LINES, 'U-01').status).toBe('done')
    expect(applyPickScan(LINES, 'NOPE')).toMatchObject({ status: 'unknown', scan: { partNo: 'NOPE' } })
    expect(applyPickScan(LINES, '*3').status).toBe('invalid')
    const sub = applyPickScan(LINES, 'C-104B*2')
    expect(sub.status).toBe('substitute')
    const subOk = applyPickScan(LINES, 'C-104B*2', { confirmSubstitute: true })
    expect(subOk.status).toBe('ok')
    if (subOk.status === 'ok') expect(subOk.line.lots).toEqual([{ lot: '', qty: 2, partNo: 'C-104B' }])
    // 同料號分兩行：先填還沒揀完的那一行
    const split: PickLine[] = [
      { id: 'x', partNo: 'P', required: 1, picked: 1 },
      { id: 'y', partNo: 'P', required: 2 },
    ]
    const r = applyPickScan(split, 'P')
    expect(r.status === 'ok' && r.line.id).toBe('y')
  })

  it('統計', () => {
    const s = summarizePick(LINES)
    expect(s).toMatchObject({ total: 4, done: 1, short: 1, requiredQty: 25, pickedQty: 6, complete: false })
    expect(s.progress).toBeCloseTo(6 / 25, 9)
    const over = summarizePick([{ id: 'a', partNo: 'A', required: 2, picked: 5 }])
    expect(over).toMatchObject({ pickedQty: 2, progress: 1, complete: true })
    expect(summarizePick([])).toMatchObject({ progress: 0, complete: false })
  })
})
