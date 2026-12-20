import { describe, expect, it } from 'vitest'
import { allocateCells, waffleCellOwners, waffleCellPosition, waffleItems } from '@/components/library/charts/utils/waffle'

describe('waffle utils', () => {
  it('allocateCells：最大餘數法，總和剛好等於格數', () => {
    expect(allocateCells([1, 1, 1], 100)).toEqual([34, 33, 33])
    expect(allocateCells([50, 30, 20], 100)).toEqual([50, 30, 20])
    const a = allocateCells([2, 3, 7, 11, 13], 100)
    expect(a.reduce((x, y) => x + y, 0)).toBe(100)
    // 非數值、負數視為 0；全部 0 → 全 0；格數 0
    expect(allocateCells([Number.NaN, -3, 5], 10)).toEqual([0, 0, 10])
    expect(allocateCells([0, 0], 10)).toEqual([0, 0])
    expect(allocateCells([1, 2], 0)).toEqual([0, 0])
  })

  it('allocateCells：有值卻不到半格的類別至少 1 格（向最多的借）；關掉 minOne 時不借', () => {
    expect(allocateCells([996, 3, 1], 100)).toEqual([98, 1, 1])
    expect(allocateCells([996, 3, 1], 100, false)).toEqual([100, 0, 0])
    // 沒有可以借的（每類都只有 1 格）時保持原樣
    expect(allocateCells([10, 10, 0.01], 2)).toEqual([1, 1, 0])
  })

  it('waffleItems：比例、剩餘、超過目標', () => {
    const r = waffleItems([{ label: '良品', value: 92 }, { label: '重工', value: 5, color: 'red' }, { label: '報廢', value: 3 }])
    expect(r.total).toBe(100)
    expect(r.overflow).toBe(false)
    expect(r.items.map((i) => i.cells)).toEqual([92, 5, 3])
    expect(r.items[1]).toMatchObject({ index: 1, share: 0.05, color: 'red', remainder: false })

    const p = waffleItems([{ label: '已完成', value: 720 }], { total: 1000, remainderLabel: '未完成' })
    expect(p.items).toHaveLength(2)
    expect(p.items[1]).toMatchObject({ index: -1, label: '未完成', value: 280, cells: 28, remainder: true })
    expect(p.items[0].share).toBe(0.72)

    const o = waffleItems([{ label: 'A', value: 60 }, { label: 'B', value: 60 }], { total: 100 })
    expect(o.overflow).toBe(true)
    expect(o.total).toBe(120)
    expect(o.items).toHaveLength(2)

    // 無效 total、空資料、自訂格數
    expect(waffleItems([{ label: 'A', value: 1 }], { total: -5 }).total).toBe(1)
    expect(waffleItems([]).total).toBe(0)
    expect(waffleItems([{ label: 'A', value: null }]).items[0]).toMatchObject({ value: 0, share: 0, cells: 0 })
    expect(waffleItems([{ label: 'A', value: 1 }, { label: 'B', value: 1 }], { cells: 50 }).items.map((i) => i.cells)).toEqual([25, 25])
  })

  it('waffleCellPosition 與 waffleCellOwners', () => {
    expect(waffleCellPosition(13, 10, 10)).toEqual({ row: 1, col: 3 })
    expect(waffleCellPosition(13, 10, 10, 'column')).toEqual({ row: 3, col: 1 })
    expect(waffleCellPosition(7, 5, 4, 'column')).toEqual({ row: 2, col: 1 })
    const items = waffleItems([{ label: 'A', value: 1 }, { label: 'B', value: 2 }], { cells: 3 }).items
    expect(waffleCellOwners(items, 3)).toEqual([0, 1, 1])
    expect(waffleCellOwners(items, 5)).toEqual([0, 1, 1, -1, -1])
    expect(waffleCellOwners(items, 2)).toEqual([0, 1])
  })
})
