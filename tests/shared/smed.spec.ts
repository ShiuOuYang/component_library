import { describe, expect, it } from 'vitest'
import { nextSmedId, smedClock, smedSummary, smedTopInternal, type SmedStep } from '@/components/library/shared/smed'

const steps: SmedStep[] = [
  { id: 'S1', name: '找工具', seconds: 300, type: 'internal', convertible: true },
  { id: 'S2', name: '拆模', seconds: 420, type: 'internal' },
  { id: 'S3', name: '預熱新模', seconds: 900, type: 'external' },
  { id: 'S4', name: '調整', seconds: 600, type: 'internal' },
  { id: 'S5', name: '鎖模', seconds: 180, type: 'internal' },
]

describe('smed', () => {
  it('統計內部、外部、可外部化與改善後停機', () => {
    expect(smedSummary(steps)).toEqual({ total: 2400, internal: 1500, external: 900, convertible: 300, after: 1200, reduction: 0.2, count: 5 })
    expect(smedSummary([]).reduction).toBe(0)
  })

  it('最該改善的內部作業（排除已標記可外部化的）', () => {
    expect(smedTopInternal(steps, 2).map((s) => s.id)).toEqual(['S4', 'S2'])
  })

  it('時間顯示與編號', () => {
    expect(smedClock(65)).toBe('1:05')
    expect(smedClock(3725)).toBe('1:02:05')
    expect(smedClock(-3)).toBe('0:00')
    expect(nextSmedId(steps)).toBe('S6')
    expect(nextSmedId([])).toBe('S1')
  })
})
