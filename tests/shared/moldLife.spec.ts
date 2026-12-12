import { describe, expect, it } from 'vitest'
import { addMoldShots, checkMoldMount, completeMoldPm, findMold, moldOutput, moldStatus, type Mold } from '@/components/library/shared/moldLife'

const mold = (extra: Partial<Mold> = {}): Mold => ({ id: 'M-01', name: '外殼上蓋', shots: 0, sincePm: 0, pmInterval: 1000, life: 10000, ...extra })

describe('moldLife', () => {
  it('finds molds and classifies their state', () => {
    expect(findMold([mold()], ' m-01 ')?.name).toBe('外殼上蓋')
    expect(findMold([mold()], 'X')).toBeNull()
    expect(moldStatus(mold({ shots: 100, sincePm: 100 }))).toEqual({ state: 'ok', pmLeft: 900, lifeLeft: 9900, pmRatio: 0.1, lifeRatio: 0.01 })
    expect(moldStatus(mold({ shots: 950, sincePm: 950 })).state).toBe('pmSoon')
    expect(moldStatus(mold({ shots: 9500, sincePm: 950 })).state).toBe('nearEnd')
    expect(moldStatus(mold({ shots: 1000, sincePm: 1000 })).state).toBe('pmDue')
    expect(moldStatus(mold({ shots: 10000, sincePm: 1000 })).state).toBe('endOfLife')
    expect(moldStatus(mold({ shots: 1200, sincePm: 1200 })).pmLeft).toBe(0)
    expect(moldStatus(mold({ shots: 800, sincePm: 800 }), 0.8).state).toBe('pmSoon')
    expect(moldStatus(mold({ pmInterval: 0, life: 0, shots: 5e6, sincePm: 5e6 }))).toEqual({ state: 'ok', pmLeft: null, lifeLeft: null, pmRatio: null, lifeRatio: null })
  })

  it('blocks mounting molds due for maintenance or at end of life', () => {
    expect(checkMoldMount(null)).toBe('unknown')
    expect(checkMoldMount(mold({ shots: 999, sincePm: 999 }))).toBeNull()
    expect(checkMoldMount(mold({ shots: 1000, sincePm: 1000 }))).toBe('pmDue')
    expect(checkMoldMount(mold({ shots: 10000, sincePm: 0 }))).toBe('endOfLife')
  })

  it('adds shots, completes maintenance and converts to output', () => {
    const m = addMoldShots(mold({ shots: 10, sincePm: 5, cavities: 4 }), 2.7)
    expect(m).toMatchObject({ shots: 12, sincePm: 7 })
    expect(addMoldShots(m, -3).shots).toBe(12)
    expect(completeMoldPm(m, 123)).toMatchObject({ shots: 12, sincePm: 0, lastPmAt: 123 })
    expect(moldOutput(m)).toBe(48)
    expect(moldOutput(mold(), 5)).toBe(5)
  })
})
