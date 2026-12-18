import { describe, expect, it } from 'vitest'
import { checkWindReading, nextWindId, windAverage, windStatus, type WindReading } from '@/components/library/shared/windStop'

const T0 = new Date(2026, 11, 18, 9, 0).getTime()
const M = 60_000
let seq = 0
const r = (min: number, speed: number, gust?: number): WindReading => ({ id: `R${++seq}`, at: T0 + min * M, speed, ...(gust !== undefined ? { gust } : {}) })

describe('windStop', () => {
  it('時間窗平均只算最近 10 分鐘', () => {
    const list = [r(-10, 20), r(-9, 6), r(-5, 8), r(0, 10)]
    expect(windAverage(list, T0)).toBe(8)
    expect(windAverage(list, T0 - 30 * M)).toBeNull()
  })

  it('沒有讀值或讀值過期為 noData，低風速為 normal', () => {
    expect(windStatus([], T0).state).toBe('noData')
    expect(windStatus([r(-20, 3)], T0).state).toBe('noData')
    expect(windStatus([r(-2, 4)], T0)).toMatchObject({ state: 'normal', avg: 4, peak: 4 })
  })

  it('平均達注意值為 caution', () => {
    expect(windStatus([r(-6, 7), r(-1, 8, 12)], T0)).toMatchObject({ state: 'caution', avg: 7.5, peak: 12 })
  })

  it('陣風或平均達停工值即停工，並算出復工時間', () => {
    expect(windStatus([r(-3, 6, 16)], T0)).toMatchObject({ state: 'stop', trigger: 'gust', resumeAt: T0 + 7 * M })
    expect(windStatus([r(-4, 10), r(-2, 11)], T0)).toMatchObject({ state: 'stop', trigger: 'average', avg: 10.5, resumeAt: T0 + 8 * M })
  })

  it('停工後連續 hold 分鐘未觸發才解除，管制值可覆寫', () => {
    expect(windStatus([r(-12, 6, 16), r(-1, 5)], T0)).toMatchObject({ state: 'normal', lastTrigger: T0 - 12 * M })
    expect(windStatus([r(-9, 6, 16), r(-1, 5)], T0).state).toBe('stop')
    expect(windStatus([r(-1, 8.5)], T0, { stop: 8 }).state).toBe('stop')
  })

  it('輸入檢查與編號', () => {
    expect(checkWindReading(null)).toBe('noSpeed')
    expect(checkWindReading(-1)).toBe('noSpeed')
    expect(checkWindReading(5, 4)).toBe('gustBelowSpeed')
    expect(checkWindReading(5)).toBeNull()
    expect(checkWindReading(5, 6)).toBeNull()
    expect(nextWindId([{ id: 'WD-261218-002', at: T0, speed: 1 }], T0)).toBe('WD-261218-003')
    expect(nextWindId([], T0)).toBe('WD-261218-001')
  })
})
