import { describe, expect, it } from 'vitest'
import { findStockItem, stockVariance, summarizeStockCount, type StockItem } from '@/components/library/shared/stockCount'

const items: StockItem[] = [
  { code: 'A-1', systemQty: 100, barcodes: ['4710001'] },
  { code: 'B-2', systemQty: 50 },
  { code: 'C-3', systemQty: 0 },
  { code: 'D-4', systemQty: 10 },
]

describe('stockCount', () => {
  it('computes variance with and without tolerance', () => {
    expect(stockVariance(100, null)).toEqual({ status: 'pending', diff: null, percent: null })
    expect(stockVariance(100, undefined).status).toBe('pending')
    expect(stockVariance(100, Number.NaN).status).toBe('pending')
    expect(stockVariance(100, 100)).toEqual({ status: 'match', diff: 0, percent: 0 })
    expect(stockVariance(100, 103)).toMatchObject({ status: 'over', diff: 3, percent: 3 })
    expect(stockVariance(100, 98)).toMatchObject({ status: 'short', diff: -2, percent: -2 })
    expect(stockVariance(100, 103, { abs: 3 }).status).toBe('within')
    expect(stockVariance(100, 104, { abs: 3 }).status).toBe('over')
    expect(stockVariance(100, 95, { percent: 5 }).status).toBe('within')
    expect(stockVariance(100, 94, { abs: 1, percent: 5 }).status).toBe('short')
    expect(stockVariance(0, 2)).toMatchObject({ status: 'over', percent: Infinity })
    expect(stockVariance(0, 2, { percent: 50 }).status).toBe('over')
    expect(stockVariance(0.3, 0.1 + 0.2).status).toBe('match')
  })

  it('summarizes a count', () => {
    const s = summarizeStockCount(items, { 'A-1': 100, 'B-2': 48, 'C-3': 1, 'X-9': 5 }, { abs: 2 })
    expect(s).toEqual({ total: 4, counted: 3, exceptions: 0, pending: 1, match: 1, within: 2, over: 0, short: 0 })
    const s2 = summarizeStockCount(items, { 'A-1': 90, 'B-2': 60, 'C-3': 0, 'D-4': 10 })
    expect(s2).toMatchObject({ counted: 4, pending: 0, match: 2, over: 1, short: 1, exceptions: 2 })
  })

  it('finds items by code or other barcodes', () => {
    expect(findStockItem(items, ' a-1 ')?.code).toBe('A-1')
    expect(findStockItem(items, '4710001')?.code).toBe('A-1')
    expect(findStockItem(items, 'nope')).toBeUndefined()
    expect(findStockItem(items, '')).toBeUndefined()
  })
})
