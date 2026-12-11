import { describe, expect, it } from 'vitest'
import { checkSplice, currentReel, parseReelLabel, reelUsed, splicesOf, type FeedPoint, type SpliceRecord } from '@/components/library/shared/reelSplice'

const points: FeedPoint[] = [
  { id: 'S01', part: 'CAP-10U', reel: 'R-100' },
  { id: 'S02', part: 'RES-1K' },
]
const records: SpliceRecord[] = [
  { id: 'b', point: 'S01', fromReel: 'R-101', toReel: 'R-102', part: 'CAP-10U', at: 20 },
  { id: 'a', point: 'S01', fromReel: 'R-100', toReel: 'R-101', part: 'CAP-10U', at: 10 },
]

describe('reelSplice', () => {
  it('parseReelLabel reads reel|part|lot|qty with several separators', () => {
    expect(parseReelLabel('R-1|CAP-10U|L01|4000')).toEqual({ reel: 'R-1', part: 'CAP-10U', lot: 'L01', qty: 4000 })
    expect(parseReelLabel('R-1;CAP-10U')).toEqual({ reel: 'R-1', part: 'CAP-10U' })
    expect(parseReelLabel('R-1, CAP-10U, , x')).toEqual({ reel: 'R-1', part: 'CAP-10U' })
    expect(parseReelLabel('R-1')).toBeNull()
    expect(parseReelLabel('|CAP')).toBeNull()
  })

  it('currentReel uses the latest record, else the point reel', () => {
    expect(currentReel(records, points[0]!)).toBe('R-102')
    expect(currentReel([], points[0]!)).toBe('R-100')
    expect(currentReel(records, points[1]!)).toBe('')
  })

  it('reelUsed checks records and loaded reels', () => {
    expect(reelUsed(records, 'r-101')).toBe(true)
    expect(reelUsed(records, 'R-100')).toBe(true)
    expect(reelUsed([], 'R-100', points)).toBe(true)
    expect(reelUsed(records, 'R-999', points)).toBe(false)
  })

  it('checkSplice: unreadable, part, same, used, expired, ok', () => {
    const p = points[0]!
    expect(checkSplice(records, points, p, null, 0)).toBe('unreadable')
    expect(checkSplice(records, points, p, { reel: 'R-200', part: 'RES-1K' }, 0)).toBe('part')
    expect(checkSplice(records, points, p, { reel: 'r-102', part: 'cap-10u' }, 0)).toBe('same')
    expect(checkSplice(records, points, p, { reel: 'R-101', part: 'CAP-10U' }, 0)).toBe('used')
    expect(checkSplice(records, points, p, { reel: 'R-200', part: 'CAP-10U', expiresAt: 5 }, 10)).toBe('expired')
    expect(checkSplice(records, points, p, { reel: 'R-200', part: 'CAP-10U', expiresAt: 50 }, 10)).toBeNull()
  })

  it('splicesOf lists newest first', () => {
    expect(splicesOf(records, 's01').map((r) => r.id)).toEqual(['b', 'a'])
    expect(splicesOf(records, 'S02')).toEqual([])
  })
})
