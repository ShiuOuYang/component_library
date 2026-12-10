import { describe, expect, it } from 'vitest'
import { checkFifo, fifoQueue, isLotAvailable, isLotExpired, type FifoLot } from '@/components/library/shared/fifo'

const NOW = new Date('2026-06-15T08:00:00Z').getTime()
const lots: FifoLot[] = [
  { lotId: 'L-0603', date: '2026-06-03', expiry: '2026-12-01', qty: 100 },
  { lotId: 'L-0601', date: '2026-06-01', expiry: '2027-03-01', qty: 50 },
  { lotId: 'L-0602', date: '2026-06-02', expiry: '2026-11-01', qty: 80 },
  { lotId: 'L-0520', date: '2026-05-20', qty: 0 },
  { lotId: 'L-0510', date: '2026-05-10', qty: 30, hold: true },
  { lotId: 'L-0401', date: '2026-04-01', expiry: '2026-06-01', qty: 10 },
]

describe('fifo', () => {
  it('detects availability and expiry', () => {
    expect(isLotExpired(lots[5], NOW)).toBe(true)
    expect(isLotExpired(lots[0], NOW)).toBe(false)
    expect(isLotAvailable(lots[0], NOW)).toBe(true)
    expect(isLotAvailable(lots[3], NOW)).toBe(false)
    expect(isLotAvailable(lots[4], NOW)).toBe(false)
    expect(isLotAvailable(lots[5], NOW)).toBe(false)
  })

  it('orders available lots by date (fifo) or expiry (fefo)', () => {
    expect(fifoQueue(lots, 'fifo', NOW).map((l) => l.lotId)).toEqual(['L-0601', 'L-0602', 'L-0603'])
    expect(fifoQueue(lots, 'fefo', NOW).map((l) => l.lotId)).toEqual(['L-0602', 'L-0603', 'L-0601'])
    const noExpiry: FifoLot[] = [
      { lotId: 'A', date: '2026-01-02', qty: 1 },
      { lotId: 'B', date: '2026-01-01', qty: 1 },
      { lotId: 'C', date: '2026-03-01', expiry: '2026-09-01', qty: 1 },
    ]
    expect(fifoQueue(noExpiry, 'fefo', NOW).map((l) => l.lotId)).toEqual(['C', 'B', 'A'])
  })

  it('checks a scanned lot', () => {
    expect(checkFifo(lots, 'l-0601', { now: NOW })).toMatchObject({ status: 'ok', older: [] })
    const skip = checkFifo(lots, 'L-0603', { now: NOW })
    expect(skip.status).toBe('skip')
    expect(skip.older.map((l) => l.lotId)).toEqual(['L-0601', 'L-0602'])
    expect(skip.next?.lotId).toBe('L-0601')
    expect(checkFifo(lots, 'L-0603', { now: NOW, toleranceDays: 2 }).status).toBe('ok')
    expect(checkFifo(lots, 'L-0603', { now: NOW, toleranceDays: 1 }).older.map((l) => l.lotId)).toEqual(['L-0601'])
    expect(checkFifo(lots, 'L-0602', { now: NOW, rule: 'fefo' }).status).toBe('ok')
    expect(checkFifo(lots, 'L-0601', { now: NOW, rule: 'fefo' }).status).toBe('skip')
    expect(checkFifo(lots, 'L-0520', { now: NOW }).status).toBe('empty')
    expect(checkFifo(lots, 'L-0510', { now: NOW }).status).toBe('hold')
    expect(checkFifo(lots, 'L-0401', { now: NOW }).status).toBe('expired')
    expect(checkFifo(lots, 'NOPE', { now: NOW })).toMatchObject({ status: 'unknown', lot: null })
  })
})
