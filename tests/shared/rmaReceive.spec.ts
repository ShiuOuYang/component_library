import { describe, expect, it } from 'vitest'
import { checkRmaReceive, matchRmaLine, rmaProgress, warrantyStatus, type RmaOrder, type RmaReceipt } from '@/components/library/shared/rmaReceive'

const order: RmaOrder = {
  rma: 'RMA-1',
  lines: [
    { serial: 'SN-001', part: 'PSU-650', shippedAt: '2026-01-10' },
    { serial: 'SN-002', part: 'PSU-650', shippedAt: '2025-01-10' },
    { part: 'FAN-80', qty: 2 },
  ],
}
const rec = (code: string, extra: Partial<RmaReceipt> = {}): RmaReceipt => ({ id: code, code, part: '', at: 0, warranty: 'unknown', ...extra })

describe('rmaReceive', () => {
  it('matches serials first, then part lines', () => {
    expect(matchRmaLine(order, 'sn-002')).toMatchObject({ index: 1, by: 'serial' })
    expect(matchRmaLine(order, 'FAN-80')).toMatchObject({ index: 2, by: 'part' })
    expect(matchRmaLine(order, 'PSU-650')).toBeNull()
    expect(matchRmaLine(order, 'X')).toBeNull()
  })

  it('judges warranty from the ship date', () => {
    expect(warrantyStatus('2026-01-10', '2026-12-11', 365)).toBe('in')
    expect(warrantyStatus('2025-12-11', '2026-12-11', 365)).toBe('in')
    expect(warrantyStatus('2025-12-10', '2026-12-11', 365)).toBe('out')
    expect(warrantyStatus(undefined, '2026-12-11', 365)).toBe('unknown')
    expect(warrantyStatus('bad', '2026-12-11', 365)).toBe('unknown')
  })

  it('rejects duplicates, extra units and items not on the RMA', () => {
    const got = [rec('SN-001', { serial: 'SN-001', part: 'PSU-650' }), rec('FAN-80', { part: 'FAN-80' })]
    expect(checkRmaReceive(order, got, 'sn-001')).toBe('duplicate')
    expect(checkRmaReceive(order, got, 'SN-002')).toBeNull()
    expect(checkRmaReceive(order, got, 'FAN-80')).toBeNull()
    expect(checkRmaReceive(order, [...got, rec('FAN-80b', { part: 'FAN-80' })], 'fan-80')).toBe('over')
    expect(checkRmaReceive(order, got, 'ZZZ')).toBe('notOnRma')
    expect(checkRmaReceive(order, [rec('ZZZ', { serial: 'ZZZ', unexpected: true })], 'zzz')).toBe('duplicate')
  })

  it('reports progress per line and ignores unexpected items', () => {
    const got = [rec('SN-002', { serial: 'SN-002', part: 'PSU-650' }), rec('FAN-80', { part: 'FAN-80' }), rec('ZZZ', { serial: 'ZZZ', unexpected: true })]
    const p = rmaProgress(order, got)
    expect(p).toMatchObject({ expected: 4, received: 2, unexpected: 1, complete: false })
    expect(p.lines.map((l) => [l.received, l.done])).toEqual([
      [0, false],
      [1, true],
      [1, false],
    ])
    const all = [...got, rec('SN-001', { serial: 'SN-001', part: 'PSU-650' }), rec('F2', { part: 'fan-80' })]
    expect(rmaProgress(order, all).complete).toBe(true)
    expect(rmaProgress({ rma: 'E', lines: [] }, []).complete).toBe(false)
  })
})
