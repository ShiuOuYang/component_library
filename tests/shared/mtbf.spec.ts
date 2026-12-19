import { describe, expect, it } from 'vitest'
import { mtbfHours, mtbfStats, mtbfTopCauses, nextFailureId, type MtbfEvent } from '@/components/library/shared/mtbf'

const H = 3_600_000
const D = 24 * H
const T0 = new Date(2026, 11, 18, 9, 0).getTime()
const events: MtbfEvent[] = [
  { id: 'e1', asset: 'A', downAt: T0 - 10 * D, upAt: T0 - 10 * D + 2 * H, cause: '卡料' },
  { id: 'e2', asset: 'A', downAt: T0 - 5 * D, upAt: T0 - 5 * D + 4 * H, cause: '馬達過熱' },
  { id: 'e3', asset: 'B', downAt: T0 - 40 * D, upAt: T0 - 40 * D + H, cause: '卡料' },
]

describe('mtbf', () => {
  it('期間內的 MTBF、MTTR 與可用率（多台設備）', () => {
    const s = mtbfStats(events, T0 - 30 * D, T0, 2)
    expect(s).toMatchObject({ failures: 2, repairs: 2, downtime: 6 * H, uptime: 1434 * H, mtbf: 717 * H, mttr: 3 * H, open: 0 })
    expect(s.availability).toBeCloseTo(1434 / 1440, 6)
  })

  it('跨期間的停機只算重疊部分；停機中算到期間結束', () => {
    const from = T0 - 30 * D
    const s = mtbfStats(
      [
        { id: 'x', asset: 'A', downAt: from - H, upAt: from + H, cause: 'a' },
        { id: 'y', asset: 'A', downAt: T0 - 2 * H, cause: 'b' },
      ],
      from,
      T0,
    )
    expect(s).toMatchObject({ failures: 1, repairs: 0, downtime: 3 * H, open: 1, mttr: null })
    expect(mtbfStats([], from, T0)).toMatchObject({ failures: 0, mtbf: null, availability: 1 })
  })

  it('主要故障原因、小時格式與編號', () => {
    const all = [...events, { id: 'e4', asset: 'B', downAt: T0 - D, upAt: T0 - D + H, cause: '卡料 ' }]
    expect(mtbfTopCauses(all, T0 - 30 * D, T0)).toEqual([
      { cause: '卡料', count: 2, downtime: 3 * H },
      { cause: '馬達過熱', count: 1, downtime: 4 * H },
    ])
    expect(mtbfHours(5400_000)).toBe('1.5')
    expect(mtbfHours(null)).toBe('—')
    expect(nextFailureId([{ id: 'FL-261218-002' }], T0)).toBe('FL-261218-003')
  })
})
