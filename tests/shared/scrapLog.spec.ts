import { describe, expect, it } from 'vitest'
import {
  checkScrapEntry,
  findScrapPart,
  formatScrapMoney,
  needsScrapApproval,
  nextScrapId,
  scrapCost,
  scrapTotals,
  type ScrapEntry,
  type ScrapPart,
} from '@/components/library/shared/scrapLog'

const parts: ScrapPart[] = [
  { id: 'PCB-100', name: '主機板', unitCost: 850 },
  { id: 'SCR-M3', name: 'M3 螺絲', unitCost: 0.35 },
]
const reasons = [
  { code: 'solder', label: '焊接不良' },
  { code: 'damage', label: '撞傷' },
]
const entry = (id: string, reason: string, qty: number, cost: number): ScrapEntry => ({ id, at: 0, part: 'PCB-100', qty, reason, cost })

describe('scrapLog', () => {
  it('computes cost, approval and money format', () => {
    expect(findScrapPart(parts, ' pcb-100 ')?.name).toBe('主機板')
    expect(scrapCost(parts[1], 300)).toBe(105)
    expect(scrapCost(parts[1], 7)).toBe(2.45)
    expect(needsScrapApproval(5000, 5000)).toBe(true)
    expect(needsScrapApproval(4999, 5000)).toBe(false)
    expect(needsScrapApproval(99999)).toBe(false)
    expect(formatScrapMoney(1234567)).toBe('1,234,567')
    expect(formatScrapMoney(2.45)).toBe('2.45')
    expect(formatScrapMoney(0)).toBe('0')
  })

  it('checks an entry including approval', () => {
    const d = { part: 'PCB-100', qty: 2, reason: 'solder' }
    expect(checkScrapEntry(parts, reasons, { ...d, part: 'X' })).toBe('unknownPart')
    expect(checkScrapEntry(parts, reasons, { ...d, qty: null })).toBe('noQty')
    expect(checkScrapEntry(parts, reasons, { ...d, qty: 0 })).toBe('noQty')
    expect(checkScrapEntry(parts, reasons, { ...d, reason: 'other' })).toBe('noReason')
    expect(checkScrapEntry(parts, reasons, d)).toBeNull()
    expect(checkScrapEntry(parts, reasons, { ...d, qty: 6 }, { threshold: 5000 })).toBe('needApproval')
    expect(checkScrapEntry(parts, reasons, { ...d, qty: 6 }, { threshold: 5000, approver: 'M01', approvers: ['m02'] })).toBe('notApprover')
    expect(checkScrapEntry(parts, reasons, { ...d, qty: 6 }, { threshold: 5000, approver: 'm02', approvers: ['M02'] })).toBeNull()
    expect(checkScrapEntry(parts, reasons, { ...d, qty: 6 }, { threshold: 5000, approver: 'anyone' })).toBeNull()
  })

  it('totals by reason as a pareto and numbers entries', () => {
    const list = [entry('a', 'damage', 1, 850), entry('b', 'solder', 3, 2550), entry('c', 'damage', 1, 600)]
    const t = scrapTotals(list)
    expect(t).toMatchObject({ count: 3, qty: 5, cost: 4000 })
    expect(t.byReason).toEqual([
      { reason: 'solder', qty: 3, cost: 2550, pct: 63.8, cumPct: 63.8 },
      { reason: 'damage', qty: 2, cost: 1450, pct: 36.3, cumPct: 100 },
    ])
    expect(scrapTotals([]).byReason).toEqual([])
    const at = new Date(2026, 11, 12, 9, 0).getTime()
    expect(nextScrapId([], at)).toBe('SC-261212-001')
    expect(nextScrapId([entry('SC-261212-009', 'x', 1, 1), entry('SC-261211-050', 'x', 1, 1)], at)).toBe('SC-261212-010')
  })
})
