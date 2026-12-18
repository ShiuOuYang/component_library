import { describe, expect, it } from 'vitest'
import { findMusterPerson, missingByArea, musterElapsed, musterStatus, musterSummary, nextMusterId, type MusterDrill } from '@/components/library/shared/musterRoll'

const roster = [
  { id: 'E01', name: '王小明', area: '組裝區' },
  { id: 'E02', name: '王大同', area: '組裝區' },
  { id: 'E03', name: '李美玲', area: '倉庫' },
  { id: 'E10', name: 'Amy Chen' },
]
const drill = (marks: MusterDrill['marks'] = {}): MusterDrill => ({ id: 'EV-1', startedAt: 1000, roster, marks })

describe('musterRoll', () => {
  it('統計已到、不在場、未到與完成時間', () => {
    expect(musterSummary(drill())).toEqual({ total: 4, safe: 0, away: 0, missing: 4, ratio: 0, done: false, clearMs: null })
    const d = drill({ E01: { status: 'safe', at: 61_000 }, E03: { status: 'away', at: 5000 } })
    expect(musterSummary(d)).toMatchObject({ safe: 1, away: 1, missing: 2, ratio: 0.5, done: false })
    expect(musterStatus(d, 'E03')).toBe('away')
    expect(musterStatus(d, 'E02')).toBe('missing')
    const all = drill({ E01: { status: 'safe', at: 61_000 }, E02: { status: 'safe', at: 200_000 }, E03: { status: 'away', at: 5000 }, E10: { status: 'safe', at: 9000 } })
    expect(musterSummary(all)).toMatchObject({ done: true, clearMs: 199_000 })
    expect(musterSummary({ ...drill(), roster: [] }).done).toBe(false)
  })

  it('以工號完全相符優先，否則比對姓名或工號片段', () => {
    expect(findMusterPerson(roster, 'e01').map((p) => p.id)).toEqual(['E01'])
    expect(findMusterPerson(roster, '王').map((p) => p.id)).toEqual(['E01', 'E02'])
    expect(findMusterPerson(roster, 'amy').map((p) => p.id)).toEqual(['E10'])
    expect(findMusterPerson(roster, 'E0').map((p) => p.id)).toEqual(['E01', 'E02', 'E03'])
    expect(findMusterPerson(roster, '  ')).toEqual([])
  })

  it('未到人員依區域分組（人多的在前）', () => {
    const g = missingByArea(drill({ E03: { status: 'safe', at: 2000 } }), '-')
    expect(g.map((x) => [x.area, x.people.map((p) => p.id)])).toEqual([
      ['組裝區', ['E01', 'E02']],
      ['-', ['E10']],
    ])
  })

  it('經過時間與編號', () => {
    expect(musterElapsed(0)).toBe('00:00')
    expect(musterElapsed(125_400)).toBe('02:05')
    expect(musterElapsed(3_725_000)).toBe('1:02:05')
    expect(musterElapsed(-5)).toBe('00:00')
    const at = new Date(2026, 11, 18, 10).getTime()
    expect(nextMusterId([], at)).toBe('EV-261218-01')
    expect(nextMusterId([{ ...drill(), id: 'EV-261218-03' }], at)).toBe('EV-261218-04')
  })
})
