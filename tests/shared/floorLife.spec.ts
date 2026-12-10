import { describe, expect, it } from 'vitest'
import { MSL_FLOOR_LIFE, applyFloorLifeAction, canFloorLifeAction, exposure, floorLifeState, type FloorLifeItem } from '@/components/library/shared/floorLife'

const H = 3_600_000

describe('floorLife', () => {
  it('sums open intervals and pauses while stored', () => {
    const events = [
      { type: 'open' as const, at: 0 },
      { type: 'store' as const, at: 2 * H },
      { type: 'open' as const, at: 10 * H },
    ]
    expect(exposure(events, 12 * H)).toEqual({ exposedMs: 4 * H, open: true, openedAt: 10 * H })
    expect(exposure(events, 5 * H)).toEqual({ exposedMs: 2 * H, open: false, openedAt: null })
    // 順序亂掉也能算；重複 open 不會重算
    expect(exposure([{ type: 'open', at: 3 * H }, { type: 'open', at: 0 }, { type: 'store', at: 4 * H }], 9 * H).exposedMs).toBe(4 * H)
    // 重複 store 不影響
    expect(exposure([{ type: 'store', at: 0 }, { type: 'store', at: H }], 2 * H)).toMatchObject({ exposedMs: 0, open: false })
    // reset 歸零
    expect(exposure([{ type: 'open', at: 0 }, { type: 'reset', at: 5 * H }, { type: 'open', at: 6 * H }], 7 * H).exposedMs).toBe(H)
    expect(exposure([], 0)).toEqual({ exposedMs: 0, open: false, openedAt: null })
  })

  it('reports remaining time, status and expiry', () => {
    const item = { limitHours: 10, events: [{ type: 'open' as const, at: 0 }] }
    expect(floorLifeState(item, 5 * H)).toMatchObject({ status: 'ok', remainingMs: 5 * H, ratio: 0.5, expiresAt: 10 * H, open: true })
    expect(floorLifeState(item, 8 * H).status).toBe('warning')
    expect(floorLifeState(item, 8 * H, 0.9).status).toBe('ok')
    expect(floorLifeState(item, 12 * H)).toMatchObject({ status: 'expired', remainingMs: -2 * H })
    const stored = { limitHours: 10, events: [{ type: 'open' as const, at: 0 }, { type: 'store' as const, at: 3 * H }] }
    expect(floorLifeState(stored, 100 * H)).toMatchObject({ status: 'ok', expiresAt: null, exposedMs: 3 * H, open: false })
    expect(floorLifeState({ limitHours: Infinity, events: [{ type: 'open', at: 0 }] }, 999 * H)).toMatchObject({ status: 'ok', remainingMs: Infinity, ratio: 0 })
    expect(floorLifeState({ limitHours: MSL_FLOOR_LIFE['6'], events: [] }, 0).status).toBe('expired')
    expect(MSL_FLOOR_LIFE['3']).toBe(168)
  })

  it('checks and applies actions immutably', () => {
    const item: FloorLifeItem = { id: 'R1', limitHours: 168, events: [] }
    expect(canFloorLifeAction(item, 'open', 0)).toBe(true)
    expect(canFloorLifeAction(item, 'store', 0)).toBe(false)
    expect(canFloorLifeAction(item, 'reset', 0)).toBe(true)
    const opened = applyFloorLifeAction(item, 'open', 10, 'Amy')
    expect(item.events).toHaveLength(0)
    expect(opened.events).toEqual([{ type: 'open', at: 10, by: 'Amy' }])
    expect(canFloorLifeAction(opened, 'open', 20)).toBe(false)
    expect(canFloorLifeAction(opened, 'store', 20)).toBe(true)
    expect(applyFloorLifeAction(opened, 'store', 20).events[1]).toEqual({ type: 'store', at: 20 })
  })
})
