import { describe, expect, it } from 'vitest'
import {
  checkCheckIn,
  dockAccepts,
  dockSlots,
  dockStats,
  findActiveVisit,
  nextForDock,
  normPlate,
  waitingQueue,
  type Dock,
  type DockVisit,
} from '@/components/library/shared/dockQueue'

const M = 60_000
const docks: Dock[] = [
  { id: 'D1', name: '1 號', kinds: ['inbound'] },
  { id: 'D2', name: '2 號' },
  { id: 'D3', name: '3 號', closed: true },
]
const v = (id: string, plate: string, extra: Partial<DockVisit> = {}): DockVisit => ({ id, plate, kind: 'inbound', status: 'waiting', arrivedAt: 0, ...extra })

describe('dockQueue', () => {
  it('normalizes plates and finds active visits', () => {
    expect(normPlate(' abc 1234 ')).toBe('ABC1234')
    const list = [v('1', 'ABC-1234', { status: 'done' }), v('2', 'KLM-5678')]
    expect(findActiveVisit(list, 'abc-1234')).toBeNull()
    expect(findActiveVisit(list, 'klm-5678')?.id).toBe('2')
    expect(checkCheckIn(list, '  ')).toBe('noPlate')
    expect(checkCheckIn(list, 'KLM-5678')).toBe('duplicate')
    expect(checkCheckIn(list, 'ABC-1234')).toBeNull()
  })

  it('orders the queue and picks the next truck a dock accepts', () => {
    const list = [v('a', 'A', { kind: 'outbound', arrivedAt: 1 * M }), v('b', 'B', { arrivedAt: 2 * M }), v('c', 'C', { arrivedAt: 0, status: 'cancelled' })]
    expect(waitingQueue(list).map((x) => x.id)).toEqual(['a', 'b'])
    expect(nextForDock(docks[0], list)?.id).toBe('b')
    expect(nextForDock(docks[1], list)?.id).toBe('a')
    expect(nextForDock(docks[2], list)).toBeNull()
    expect(dockAccepts(docks[0], 'outbound')).toBe(false)
    expect(dockAccepts({ id: 'X', name: 'X', kinds: [] }, 'outbound')).toBe(true)
  })

  it('maps trucks to docks and computes wait and service times', () => {
    const list = [
      v('1', 'A', { status: 'done', dock: 'D1', arrivedAt: 0, calledAt: 10 * M, dockedAt: 12 * M, doneAt: 42 * M }),
      v('2', 'B', { status: 'docked', dock: 'D1', arrivedAt: 5 * M, calledAt: 25 * M, dockedAt: 27 * M }),
      v('3', 'C', { status: 'called', dock: 'D2', arrivedAt: 20 * M, calledAt: 30 * M }),
      v('4', 'D', { arrivedAt: 31 * M }),
    ]
    expect(dockSlots(docks, list).map((s) => s.visit?.id ?? null)).toEqual(['2', '3', null])
    expect(dockStats(list, 50 * M)).toEqual({ waiting: 1, atDock: 2, done: 1, avgWait: 13.3, avgService: 30, longestWait: 19 })
    expect(dockStats([], 0)).toEqual({ waiting: 0, atDock: 0, done: 0, avgWait: null, avgService: null, longestWait: null })
  })
})
