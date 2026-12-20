import { describe, expect, it } from 'vitest'
import { cylinderIssues, DEFAULT_GAS_INCOMPATIBLE, GAS_CLASSES, type GasCylinder, type GasZone } from '@/components/library/shared/gasCylinder'

const DAY = 86_400_000
const NOW = 100 * DAY
const cyl = (over: Partial<GasCylinder>): GasCylinder => ({ id: 'A1', gas: 'O2', gasClass: 'oxidizer', status: 'full', zone: 'z1', secured: true, capOn: true, receivedAt: 0, ...over })

describe('gasCylinder', () => {
  it('exports classes and defaults', () => {
    expect(GAS_CLASSES).toHaveLength(5)
    expect(DEFAULT_GAS_INCOMPATIBLE).toContainEqual(['flammable', 'oxidizer'])
  })

  it('returns nothing for a tidy zone', () => {
    expect(cylinderIssues([cyl({})], [{ id: 'z1', name: 'Z' }], NOW)).toEqual([])
  })

  it('flags unsecured and missing caps but not caps on cylinders in use', () => {
    const out = cylinderIssues(
      [cyl({ id: 'A', secured: false }), cyl({ id: 'B', capOn: false }), cyl({ id: 'C', status: 'inUse', capOn: false })],
      [{ id: 'z1', name: 'Z' }],
      NOW,
    )
    expect(out.map((i) => `${i.kind}:${i.cylinder}`)).toEqual(['unsecured:A', 'noCap:B'])
  })

  it('flags empties past the return window', () => {
    const zones: GasZone[] = [{ id: 'z1', name: 'Z' }]
    const list = [cyl({ id: 'old', status: 'empty', emptyAt: NOW - 31 * DAY }), cyl({ id: 'new', status: 'empty', emptyAt: NOW - 5 * DAY })]
    expect(cylinderIssues(list, zones, NOW).map((i) => i.cylinder)).toEqual(['old'])
    expect(cylinderIssues(list, zones, NOW, { returnDays: 3 }).map((i) => i.cylinder)).toEqual(['old', 'new'])
  })

  it('flags incompatible classes unless the zone is separated', () => {
    const list = [cyl({ id: 'O' }), cyl({ id: 'H', gas: 'C2H2', gasClass: 'flammable' })]
    expect(cylinderIssues(list, [{ id: 'z1', name: 'Z' }], NOW)).toEqual([{ kind: 'mixed', zone: 'z1', classes: ['flammable', 'oxidizer'] }])
    expect(cylinderIssues(list, [{ id: 'z1', name: 'Z', separated: true }], NOW)).toEqual([])
    expect(cylinderIssues(list, [{ id: 'z1', name: 'Z' }], NOW, { incompatible: [] })).toEqual([])
  })

  it('flags capacity and allowed classes per zone', () => {
    const list = [cyl({ id: 'a' }), cyl({ id: 'b' }), cyl({ id: 'c', zone: 'z2' })]
    const out = cylinderIssues(list, [{ id: 'z1', name: 'Z1', capacity: 1 }, { id: 'z2', name: 'Z2', allow: ['inert'] }], NOW)
    expect(out).toEqual([
      { kind: 'overCapacity', zone: 'z1' },
      { kind: 'notAllowed', zone: 'z2', cylinder: 'c' },
    ])
  })

  it('ignores cylinders in unknown zones', () => {
    expect(cylinderIssues([cyl({ zone: 'nowhere', secured: false })], [{ id: 'z1', name: 'Z' }], NOW)).toEqual([])
  })
})
