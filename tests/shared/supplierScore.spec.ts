import { describe, expect, it } from 'vitest'
import { DEFAULT_SCORE_CONFIG, gradeCounts, gradeOf, periodScore, rankSuppliers, type ScoreConfig, type SupplierRecord } from '@/components/library/shared/supplierScore'

describe('supplierScore', () => {
  it('各項換算與加權總分', () => {
    const s = periodScore({ period: 'P', ppm: 1000, onTime: 0.95, cost: 80, service: 90 })
    expect(s.scores.quality).toBeCloseTo(80, 9) // (5000 − 1000) / 5000
    expect(s.scores.delivery).toBeCloseTo(75, 9) // (0.95 − 0.8) / 0.2
    expect(s.total).toBeCloseTo((80 * 40 + 75 * 30 + 80 * 20 + 90 * 10) / 100, 9)
    // 超出範圍夾在 0–100
    expect(periodScore({ period: 'P', ppm: 9000, onTime: 0.5, cost: 120, service: -5 }).scores).toEqual({ quality: 0, delivery: 0, cost: 100, service: 0 })
    // 沒有 PPM 用批退率
    expect(periodScore({ period: 'P', lotReject: 0.01 }).scores.quality).toBeCloseTo(80, 9)
    // 缺項：其餘權重重新分配
    const partial = periodScore({ period: 'P', ppm: 0, onTime: 0.9 })
    expect(partial.scores.cost).toBeNull()
    expect(partial.total).toBeCloseTo((100 * 40 + 50 * 30) / 70, 9)
    expect(periodScore({ period: 'P' }).total).toBeNull()
  })

  it('換算範圍為 0 的邊界、權重為 0', () => {
    const cfg: ScoreConfig = { ...DEFAULT_SCORE_CONFIG, ppmBest: 100, ppmWorst: 100, rejectWorst: 0, weights: { quality: 0, delivery: 100, cost: 0, service: 0 } }
    expect(periodScore({ period: 'P', ppm: 50 }, cfg).scores.quality).toBe(100)
    expect(periodScore({ period: 'P', ppm: 200 }, cfg).scores.quality).toBe(0)
    expect(periodScore({ period: 'P', lotReject: 0 }, cfg).scores.quality).toBe(100)
    expect(periodScore({ period: 'P', lotReject: 0.01 }, cfg).scores.quality).toBe(0)
    expect(periodScore({ period: 'P', ppm: 0, onTime: 1 }, cfg).total).toBe(100) // 品質權重 0：只算交期
  })

  it('分級、排名、需要改善', () => {
    expect([95, 85, 75, 60, null].map((v) => gradeOf(v))).toEqual(['A', 'B', 'C', 'D', null])
    expect(gradeOf(85, { A: 85, B: 70, C: 50 })).toBe('A')
    const recs: SupplierRecord[] = [
      { id: 'bad', name: '乙', periods: [{ period: '1', ppm: 4000, onTime: 0.85 }, { period: '2', ppm: 4500, onTime: 0.84 }] },
      { id: 'good', name: '甲', periods: [{ period: '1', ppm: 100, onTime: 0.99 }, { period: '2', ppm: 50, onTime: 1 }] },
      { id: 'once', name: '丙', periods: [{ period: '1', ppm: 100, onTime: 1 }, { period: '2', ppm: 4000, onTime: 0.82 }] },
      { id: 'none', name: '丁', periods: [] },
    ]
    const r = rankSuppliers(recs)
    expect(r.map((x) => [x.id, x.rank, x.grade])).toEqual([
      ['good', 1, 'A'],
      ['once', 2, 'D'],
      ['bad', 3, 'D'],
      ['none', 4, null],
    ])
    expect(r.find((x) => x.id === 'bad')!.needsImprovement).toBe(true)
    expect(r.find((x) => x.id === 'once')!.needsImprovement).toBe(false) // 只有一期差
    expect(r[0].delta).toBeGreaterThan(0)
    expect(r[3].delta).toBeNull()
    expect(gradeCounts(r)).toEqual({ A: 1, B: 0, C: 0, D: 2 })
  })
})
