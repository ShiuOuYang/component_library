import { describe, expect, it } from 'vitest'
import { checkKitScan, kitComplete, kitProgress, matchKitItem, summarizeKits, type KitItem, type KitScan } from '@/components/library/shared/kitCheck'

const items: KitItem[] = [
  { code: 'MAN-01', name: 'Manual' },
  { code: 'CBL-USB', name: 'Cable', qty: 2 },
  { code: 'ADP-65W', name: 'Adapter', pattern: 'ADP65-*' },
]
const s = (code: string, item: string): KitScan => ({ code, item, at: 0 })

describe('kitCheck', () => {
  it('matches by code first, then by pattern', () => {
    expect(matchKitItem(items, ' man-01 ')?.code).toBe('MAN-01')
    expect(matchKitItem(items, 'adp65-000123')?.code).toBe('ADP-65W')
    expect(matchKitItem(items, 'FAN-1')).toBeNull()
  })

  it('tracks progress and completion', () => {
    const scans = [s('MAN-01', 'MAN-01'), s('CBL-USB', 'CBL-USB')]
    expect(kitProgress(items, scans).map((p) => [p.got, p.need, p.done])).toEqual([
      [1, 1, true],
      [1, 2, false],
      [0, 1, false],
    ])
    expect(kitComplete(items, scans)).toBe(false)
    expect(kitComplete(items, [...scans, s('CBL-USB', 'CBL-USB'), s('ADP65-1', 'ADP-65W')])).toBe(true)
    expect(kitComplete([], [])).toBe(false)
  })

  it('rejects unknown, over quantity and duplicate serialized items', () => {
    const scans = [s('MAN-01', 'MAN-01'), s('ADP65-1', 'ADP-65W')]
    expect(checkKitScan(items, scans, 'FAN-1')).toBe('unknown')
    expect(checkKitScan(items, scans, 'MAN-01')).toBe('over')
    expect(checkKitScan(items, scans, 'adp65-1')).toBe('duplicate')
    expect(checkKitScan(items, scans, 'ADP65-2')).toBe('over')
    expect(checkKitScan(items, scans, 'CBL-USB')).toBeNull()
  })

  it('summarizes kitted units since a time', () => {
    const units = [
      { id: 'a', serial: 'S1', scans: [s('MAN-01', 'MAN-01')], at: 5 },
      { id: 'b', serial: 'S2', scans: [s('MAN-01', 'MAN-01'), s('CBL-USB', 'CBL-USB')], at: 10 },
    ]
    expect(summarizeKits(units)).toEqual({ units: 2, scans: 3 })
    expect(summarizeKits(units, 8)).toEqual({ units: 1, scans: 2 })
  })
})
