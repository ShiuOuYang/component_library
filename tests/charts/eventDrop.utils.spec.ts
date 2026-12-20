import { describe, expect, it } from 'vitest'
import { busiestBucket, eventBuckets, eventDomain, eventItems, eventsInRange, lowerBound, nearestEvent, orderedKeys, toTime } from '@/components/library/charts/utils/eventDrop'

const H = 3600000
const data = [
  { t: 3 * H, m: 'M2', k: '過溫' },
  { t: 1 * H, m: 'M1', k: '卡料' },
  { t: '1970-01-01T05:00:00Z', m: 'M1', k: '過溫' },
  { t: new Date(2 * H), m: 'M3', k: '卡料' },
  { t: 'not a time', m: 'M1', k: '卡料' },
  { t: 2 * H, m: 'M1', k: '過溫' },
]

describe('eventDrop utils', () => {
  it('時間解析、排序（同時間依原始順序）、略過無法解析的列', () => {
    expect(toTime('1970-01-01T01:00:00Z')).toBe(H)
    expect(toTime(null)).toBeNaN()
    const items = eventItems(data, { timeField: 't', sourceField: 'm', typeField: 'k' })
    expect(items.map((it) => it.index)).toEqual([1, 3, 5, 0, 2])
    expect(items[0]).toMatchObject({ time: H, source: 'M1', type: '卡料', label: '' })
    expect(orderedKeys(items, 'source', ['M3'])).toEqual(['M3', 'M1', 'M2'])
    expect(orderedKeys(items, 'type')).toEqual(['卡料', '過溫'])
  })

  it('範圍、分箱、最密集、最近事件、時間範圍', () => {
    const items = eventItems(data, { timeField: 't', sourceField: 'm' })
    expect(lowerBound(items, 2 * H)).toBe(1)
    expect(eventsInRange(items, [2 * H, 3 * H]).map((it) => it.index)).toEqual([3, 5, 0])
    expect(eventsInRange(items, [3 * H, 2 * H])).toHaveLength(3)
    const b = eventBuckets(items, [H, 5 * H], 4)
    expect(b.map((x) => x.count)).toEqual([1, 2, 1, 1])
    expect(busiestBucket(b)).toMatchObject({ t0: 2 * H, count: 2 })
    expect(busiestBucket(eventBuckets([], [0, 1], 3))).toBeNull()
    expect(nearestEvent(items, 2.9 * H)?.index).toBe(0)
    expect(nearestEvent(items, 4 * H, 0.5 * H)).toBeNull()
    expect(eventDomain(items)).toEqual([H - 0.08 * H, 5 * H + 0.08 * H])
    expect(eventDomain(items.slice(0, 1))).toEqual([H - 1800000, H + 1800000])
    expect(eventDomain([])).toBeNull()
  })
})
