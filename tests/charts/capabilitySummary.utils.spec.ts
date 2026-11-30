import { describe, expect, it } from 'vitest'
import { capabilityCounts, capabilityInterval, capabilityLevel, summarizeCapability, type CapabilityChar } from '@/components/library/charts/utils/capabilitySummary'

// 平均 10、標準差約 0.1 的資料（對稱、可重現）
const vals = (mean: number, spread: number, n = 40) => Array.from({ length: n }, (_, i) => mean + spread * Math.sin(i * 1.7))

describe('capabilitySummary', () => {
  it('信賴區間（Bissell）', () => {
    const ci = capabilityInterval(1.33, 50)!
    const se = Math.sqrt(1 / (9 * 50) + (1.33 * 1.33) / (2 * 49))
    expect(ci.lo).toBeCloseTo(1.33 - 1.959964 * se, 4)
    expect(ci.hi).toBeCloseTo(1.33 + 1.959964 * se, 4)
    expect(capabilityInterval(1.33, 50, 0.9)!.hi).toBeLessThan(ci.hi)
    expect(capabilityInterval(null, 50)).toBeNull()
    expect(capabilityInterval(1, 1)).toBeNull()
    expect(capabilityInterval(Infinity, 10)).toBeNull()
  })

  it('分級', () => {
    expect([0.5, 1, 1.2, 1.33, 1.5, 1.67, 2].map((v) => capabilityLevel(v))).toEqual(['incapable', 'marginal', 'marginal', 'acceptable', 'acceptable', 'capable', 'capable'])
    expect(capabilityLevel(null)).toBe('na')
    expect(capabilityLevel(1.2, [1, 1.1, 1.5])).toBe('acceptable')
  })

  it('計算多個特性：Cpk / Ppk、單邊規格、無法計算', () => {
    const chars: CapabilityChar[] = [
      { id: 'good', label: 'Good', lsl: 9, usl: 11, values: vals(10, 0.1) },
      { id: 'off', label: 'Off', lsl: 9.7, usl: 10.5, values: vals(10.3, 0.1) },
      { id: 'one', label: 'One-sided', usl: 10.5, values: vals(10, 0.1) },
      { id: 'flat', label: 'Flat', lsl: 9, usl: 11, values: [10, 10, 10] },
      { id: 'few', label: 'Few', lsl: 9, usl: 11, values: [10, NaN] },
      { id: 'nospec', label: 'No spec', values: vals(10, 0.1) },
    ]
    const rows = summarizeCapability(chars)
    const by = (id: string) => rows.find((r) => r.char.id === id)!
    expect(by('good').level).toBe('capable')
    expect(by('good').value).toBeCloseTo(by('good').result.cpk!, 9)
    expect(by('good').lo).toBeLessThan(by('good').value!)
    expect(by('off').value!).toBeLessThan(by('good').value!)
    expect(by('one').value).toBeCloseTo(by('one').result.cpu!, 9)
    expect(by('one').result.cp).toBeNull()
    expect(by('flat')).toMatchObject({ value: null, level: 'na', lo: null })
    expect(by('few')).toMatchObject({ value: null, level: 'na' })
    expect(by('nospec').level).toBe('na')
    const ppk = summarizeCapability(chars, { index: 'ppk' })
    expect(ppk[0].value).toBeCloseTo(ppk[0].result.ppk!, 9)
    const counts = capabilityCounts(rows)
    expect(counts.na).toBe(3)
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(6)
  })
})
