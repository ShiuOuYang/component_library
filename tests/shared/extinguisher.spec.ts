import { describe, expect, it } from 'vitest'
import { extDue, extState, nextExtRecordId, sortExtinguishers, type ExtUnit } from '@/components/library/shared/extinguisher'

const DAY = 86_400_000
const T0 = new Date(2026, 11, 18, 9, 0).getTime()
const made = (y: number) => new Date(y, 11, 18, 9, 0).getTime()
const U: ExtUnit[] = [
  { id: 'A1', location: '一樓大廳', type: 'abc', madeAt: made(2023), lastMonthly: T0 - 10 * DAY, lastAnnual: T0 - 100 * DAY },
  { id: 'B2', location: '倉庫北門', type: 'co2', madeAt: made(2020), lastMonthly: T0 - 40 * DAY, lastAnnual: T0 - 200 * DAY },
  { id: 'C3', location: '鍋爐房', type: 'abc', madeAt: made(2024), lastMonthly: T0 - 27 * DAY, lastAnnual: T0 - 300 * DAY },
  { id: 'D4', location: '餐廳', type: 'water', madeAt: made(2025), outOfService: true },
]

describe('extinguisher', () => {
  it('月檢、年度保養與水壓測試到期天數；水壓依類型年限', () => {
    expect(extDue(U[0], T0)).toEqual({ monthly: 20, annual: 265, hydro: 3287 })
    expect(extDue(U[1], T0)).toEqual({ monthly: -10, annual: 165, hydro: -365 })
    expect(extDue(U[3], T0)).toMatchObject({ monthly: 0, annual: 0 })
    expect(extDue(U[1], T0, { abc: 12, co2: 10, water: 5, foam: 5 }).hydro).toBe(1461)
  })

  it('狀態與排序', () => {
    expect(U.map((u) => extState(u, T0))).toEqual(['ok', 'overdue', 'soon', 'out'])
    expect(sortExtinguishers(U, T0).map((u) => u.id)).toEqual(['D4', 'B2', 'C3', 'A1'])
    expect(extState(U[2], T0, 2)).toBe('ok')
  })

  it('紀錄編號', () => {
    expect(nextExtRecordId([{ id: 'EX-261218-009' }], T0)).toBe('EX-261218-010')
  })
})
