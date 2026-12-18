import { describe, expect, it } from 'vitest'
import { checkSoCard, DEFAULT_SO_CATEGORIES, nextSoId, soSummary, soTotals, type SoRecord } from '@/components/library/shared/safetyObservation'

const T0 = new Date(2026, 11, 18, 9, 0).getTime()
const rec = (id: string, at: number, counts: SoRecord['counts'], feedback = true): SoRecord => ({ id, at, area: 'A', task: '', counts, feedback, note: '' })

describe('safetyObservation', () => {
  it('totals counts and ignores bad numbers', () => {
    expect(soTotals({ ppe: { safe: 3, atRisk: 1 }, tools: { safe: 4 } })).toEqual({ safe: 7, atRisk: 1, pct: 0.875 })
    expect(soTotals({ ppe: { safe: -2, atRisk: Number.NaN } })).toEqual({ safe: 0, atRisk: 0, pct: null })
    expect(DEFAULT_SO_CATEGORIES).toHaveLength(5)
  })

  it('checks a card before submitting', () => {
    expect(checkSoCard('', { ppe: { safe: 1 } }, '')).toBe('noArea')
    expect(checkSoCard('A', { ppe: { safe: 0 } }, '')).toBe('noObservation')
    expect(checkSoCard('A', { ppe: { safe: 1, atRisk: 1 } }, ' ')).toBe('noNote')
    expect(checkSoCard('A', { ppe: { safe: 1, atRisk: 1 } }, 'no glasses')).toBeNull()
    expect(checkSoCard('A', { ppe: { safe: 2 } }, '')).toBeNull()
  })

  it('summarises cards by category since a time and numbers cards', () => {
    const list = [
      rec('a', T0 - 86_400_000, { ppe: { safe: 0, atRisk: 9 } }),
      rec('b', T0, { ppe: { safe: 4, atRisk: 1 }, tools: { safe: 2, atRisk: 2 } }),
      rec('c', T0 + 1000, { ppe: { safe: 5, atRisk: 0 }, tools: { safe: 1, atRisk: 1 } }, false),
    ]
    const s = soSummary(list, ['ppe', 'tools', 'procedure'], T0)
    expect(s).toMatchObject({ cards: 2, safe: 12, atRisk: 4, pct: 0.75, worst: 'tools', feedbackPct: 0.5 })
    expect(s.byCategory.ppe).toEqual({ safe: 9, atRisk: 1, pct: 0.9 })
    expect(s.byCategory.procedure.pct).toBeNull()
    expect(soSummary([], ['ppe']).worst).toBeNull()
    expect(nextSoId([], T0)).toBe('SO-261218-001')
    expect(nextSoId([rec('SO-261218-007', T0, {})], T0)).toBe('SO-261218-008')
  })
})
