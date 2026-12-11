import { describe, expect, it } from 'vitest'
import { canConfirmArea, clearanceAreas, openFindings, summarizeClearance, type ClearanceArea, type ClearanceEntry } from '@/components/library/shared/lineClearance'

const areas: ClearanceArea[] = [
  { id: 'rack', name: 'Rack' },
  { id: 'bench', name: 'Bench' },
]
const confirm = (area: string, at: number): ClearanceEntry => ({ id: `c-${area}-${at}`, type: 'confirm', area, at })
const found = (code: string, area: string | null, at: number, removedAt?: number): ClearanceEntry => ({ id: `f-${code}`, type: 'found', code, area, at, ...(removedAt !== undefined ? { removedAt } : {}) })

describe('lineClearance', () => {
  it('derives area status from confirmations and findings', () => {
    const entries = [confirm('rack', 10), found('L1', 'bench', 5)]
    expect(clearanceAreas(areas, entries).map((s) => s.status)).toEqual(['clear', 'leftover'])
    expect(canConfirmArea(entries, 'bench')).toBe(false)
    expect(canConfirmArea(entries, 'rack')).toBe(true)
    expect(summarizeClearance(areas, entries)).toEqual({ areas: 2, clearAreas: 1, openFindings: 1, findings: 1, done: false })
  })

  it('invalidates a confirmation when a leftover is found afterwards', () => {
    const entries = [confirm('rack', 10), found('L2', 'rack', 20, 25)]
    const [rack] = clearanceAreas(areas, entries)
    expect(rack!.status).toBe('pending')
    expect(rack!.confirm).toBeNull()
    expect(clearanceAreas(areas, [...entries, confirm('rack', 30)])[0]!.status).toBe('clear')
  })

  it('is done only when every area is clear and nothing is left open', () => {
    const base = [confirm('rack', 10), confirm('bench', 11)]
    expect(summarizeClearance(areas, base).done).toBe(true)
    const stray = [...base, found('L3', null, 12)]
    expect(summarizeClearance(areas, stray).done).toBe(false)
    expect(openFindings(stray).map((f) => f.code)).toEqual(['L3'])
    expect(summarizeClearance(areas, [...base, found('L3', null, 12, 13)]).done).toBe(true)
    expect(summarizeClearance([], []).done).toBe(false)
  })
})
