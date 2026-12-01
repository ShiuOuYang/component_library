import { describe, expect, it } from 'vitest'
import { mrpExplode, type MrpInput } from '@/components/library/shared/mrp'

const BASE: MrpInput = {
  periods: ['P1', 'P2', 'P3', 'P4', 'P5'],
  gross: [50, 100, 0, 120, 60],
  scheduled: [0, 40, 0, 0, 0],
  onHand: 80,
  safetyStock: 20,
  leadTime: 1,
}
const col = (r: ReturnType<typeof mrpExplode>, k: 'projected' | 'net' | 'plannedReceipt' | 'plannedRelease') => r.rows.map((x) => x[k])

describe('mrp', () => {
  it('逐批', () => {
    const r = mrpExplode(BASE)
    // P1：80−50=30；P2：30+40=70，淨需求 100+20−70=50 → 收 50，期末 20；P4：淨需求 120 → 期末 20；P5：60
    expect(col(r, 'net')).toEqual([0, 50, 0, 120, 60])
    expect(col(r, 'plannedReceipt')).toEqual([0, 50, 0, 120, 60])
    expect(col(r, 'plannedRelease')).toEqual([50, 0, 120, 60, 0])
    expect(col(r, 'projected')).toEqual([30, 20, 20, 20, 20])
    expect(r.pastDueQty).toBe(0)
    expect(r.actions[0]).toEqual({ releaseIndex: 0, receiptIndex: 1, qty: 50, pastDue: false })
  })

  it('固定批量、最小批量與倍數', () => {
    const fixed = mrpExplode({ ...BASE, lotRule: { kind: 'fixed', qty: 100 } })
    expect(col(fixed, 'plannedReceipt')).toEqual([0, 100, 0, 100, 100])
    expect(col(fixed, 'projected')).toEqual([30, 70, 70, 50, 90])
    const min = mrpExplode({ ...BASE, lotRule: { kind: 'min', min: 75, multiple: 25 } })
    expect(col(min, 'plannedReceipt')).toEqual([0, 75, 0, 100, 75]) // P4 淨需求 95 → 進位到 25 的倍數 100；P5 淨需求 55 → 最小 75
    const minNoMul = mrpExplode({ ...BASE, lotRule: { kind: 'min', min: 75 } })
    expect(minNoMul.rows[1].plannedReceipt).toBe(75)
    // 批量 0 視為逐批
    expect(mrpExplode({ ...BASE, lotRule: { kind: 'fixed', qty: 0 } }).rows[1].plannedReceipt).toBe(50)
    expect(mrpExplode({ ...BASE, lotRule: { kind: 'min', min: -1, multiple: 0 } }).rows[1].plannedReceipt).toBe(50)
  })

  it('期間訂購量：一次開足未來幾期', () => {
    const r = mrpExplode({ ...BASE, lotRule: { kind: 'poq', periods: 3 } })
    // P2：涵蓋 P2–P4 的毛需求 220 + 安全庫存 20 − 可用 70 = 170
    expect(r.rows[1].plannedReceipt).toBe(170)
    expect(col(r, 'projected')).toEqual([30, 140, 140, 20, 20])
    expect(r.rows[4].plannedReceipt).toBe(60)
    expect(mrpExplode({ ...BASE, lotRule: { kind: 'poq', periods: 0 } }).rows[1].plannedReceipt).toBe(50)
  })

  it('前置時間：逾期下單、無效輸入', () => {
    const r = mrpExplode({ ...BASE, leadTime: 2 })
    expect(r.actions.filter((a) => a.pastDue)).toEqual([{ releaseIndex: -1, receiptIndex: 1, qty: 50, pastDue: true }])
    expect(r.pastDueQty).toBe(50)
    expect(col(r, 'plannedRelease')).toEqual([0, 120, 60, 0, 0])
    const bad = mrpExplode({ periods: ['A', 'B'], gross: [Number.NaN, -5], onHand: -10, leadTime: Number.NaN })
    expect(col(bad, 'net')).toEqual([0, 0])
    expect(bad.actions).toEqual([])
    expect(mrpExplode({ ...BASE, scheduled: undefined, safetyStock: undefined }).rows[1].net).toBe(70)
  })
})
