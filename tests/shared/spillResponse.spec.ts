import { describe, expect, it } from 'vitest'
import { nextSpillId, spillPlan } from '@/components/library/shared/spillResponse'

describe('spillResponse', () => {
  it('小量酸液：現場處理、中和劑、化學防護', () => {
    const p = spillPlan({ classes: ['acid'], volume: 4 })
    expect(p).toMatchObject({ size: 'small', limit: 10, isolation: 5, ppe: 'chemical', kit: 'acid', noWater: false, evacuate: false })
    expect(p.steps).toEqual(['alert', 'isolate', 'ppe', 'contain', 'neutralize', 'collect', 'decon', 'report'])
  })

  it('易燃溶劑：多一步移除火源、隔離加倍、溶劑吸附棉', () => {
    const p = spillPlan({ classes: ['flammable'], volume: 3 })
    expect(p).toMatchObject({ size: 'small', isolation: 10, ppe: 'basic', kit: 'solvent' })
    expect(p.steps).toContain('ignition')
    expect(p.steps).toContain('absorb')
  })

  it('大量毒性：撤離、自攜式呼吸器、通報移交；室外非毒性大量不需撤離', () => {
    const p = spillPlan({ classes: ['toxic'], volume: 2, indoor: false })
    expect(p).toMatchObject({ size: 'large', isolation: 50, ppe: 'scba', evacuate: true })
    expect(p.steps).toEqual(['alert', 'evacuate', 'isolate', 'notify', 'handover', 'report'])
    const q = spillPlan({ classes: ['general'], volume: 30, indoor: false })
    expect(q).toMatchObject({ size: 'large', isolation: 25, ppe: 'chemical', evacuate: false })
    expect(q.steps[1]).toBe('isolate')
  })

  it('禁水性與多重類別取最嚴格上限；沒有類別視為一般', () => {
    expect(spillPlan({ classes: ['waterReactive', 'base'], volume: 0.5 })).toMatchObject({ size: 'small', limit: 1, kit: 'dry', noWater: true })
    expect(spillPlan({ classes: [], volume: 15 })).toMatchObject({ size: 'small', limit: 20, kit: 'universal', ppe: 'basic' })
    expect(spillPlan({ classes: ['acid'], volume: 4 }, { toxic: 1, waterReactive: 1, flammable: 5, oxidizer: 5, acid: 2, base: 10, general: 20 }).size).toBe('large')
  })

  it('應變編號', () => {
    const now = new Date(2026, 11, 18, 10).getTime()
    expect(nextSpillId([], now)).toBe('SP-261218-001')
    expect(nextSpillId([{ id: 'SP-261218-004' }, { id: 'SP-261217-009' }], now)).toBe('SP-261218-005')
  })
})
