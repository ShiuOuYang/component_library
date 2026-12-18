import { describe, expect, it } from 'vitest'
import {
  checkGbTest,
  findGbDetector,
  gbDeviation,
  gbEvaluate,
  gbState,
  gbSummary,
  lastGbTest,
  nextGbId,
  type GbDetector,
  type GbRecord,
} from '@/components/library/shared/gasBumpTest'

const HOUR = 3_600_000
const NOW = new Date(2026, 11, 12, 8, 0).getTime()
const quad: GbDetector = {
  id: 'MX-001',
  name: '四用氣體偵測器 1',
  sensors: [
    { id: 'O2', label: 'O2', unit: '%', span: 18 },
    { id: 'H2S', label: 'H2S', unit: 'ppm', span: 25 },
  ],
  calDueAt: NOW + 30 * 24 * HOUR,
}
const rec = (detector: string, hoursAgo: number, pass: boolean, id = 'x'): GbRecord => ({ id, at: NOW - hoursAgo * HOUR, detector, readings: {}, alarm: true, pass, failed: [] })

describe('gasBumpTest', () => {
  it('evaluates readings against the span with a tolerance', () => {
    expect(gbDeviation(25, 22.5)).toBe(-0.1)
    expect(gbDeviation(18, 18.9)).toBe(0.05)
    expect(gbEvaluate(quad, { O2: 18.2, H2S: 22.5 }, true)).toEqual({ pass: true, failed: [], missing: [] })
    expect(gbEvaluate(quad, { O2: 18.2, H2S: 20 }, true)).toEqual({ pass: false, failed: ['H2S'], missing: [] })
    expect(gbEvaluate(quad, { O2: 18.2, H2S: 20 }, true, 0.25).pass).toBe(true)
    expect(gbEvaluate(quad, { O2: 18.2, H2S: 25 }, false).pass).toBe(false)
    expect(gbEvaluate(quad, { O2: 18.2 }, true)).toMatchObject({ pass: false, missing: ['H2S'] })
  })

  it('derives the detector state from tests and calibration', () => {
    expect(gbState(quad, [], NOW)).toBe('due')
    expect(gbState(quad, [rec('MX-001', 2, true)], NOW)).toBe('ok')
    expect(gbState(quad, [rec('MX-001', 25, true)], NOW)).toBe('due')
    expect(gbState(quad, [rec('MX-001', 3, true), rec('MX-001', 1, false)], NOW)).toBe('failed')
    expect(gbState({ ...quad, calDueAt: NOW - 1 }, [rec('MX-001', 1, true)], NOW)).toBe('calDue')
    expect(lastGbTest([rec('MX-001', 3, true, 'a'), rec('MX-001', 1, false, 'b')], 'MX-001')?.id).toBe('b')
    const other = { ...quad, id: 'MX-002' }
    expect(gbSummary([quad, other], [rec('MX-001', 1, true)], NOW)).toEqual({ ok: 1, due: 1, failed: 0, calDue: 0 })
  })

  it('checks before testing and numbers records', () => {
    expect(findGbDetector([quad], ' mx-001 ')?.name).toBe('四用氣體偵測器 1')
    expect(checkGbTest(null, {}, NOW)).toBe('unknownDetector')
    expect(checkGbTest({ ...quad, calDueAt: NOW - 1 }, {}, NOW)).toBe('calDue')
    expect(checkGbTest(quad, { O2: 18 }, NOW)).toBe('incomplete')
    expect(checkGbTest(quad, { O2: 18, H2S: 25 }, NOW)).toBeNull()
    expect(nextGbId([], NOW)).toBe('BT-261212-001')
    expect(nextGbId([rec('MX-001', 0, true, 'BT-261212-002')], NOW)).toBe('BT-261212-003')
  })
})
