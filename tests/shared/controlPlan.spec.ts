import { describe, expect, it } from 'vitest'
import { fmeaCoverage, groupByProcess, isHighRisk, moveRow, rowFromFmea, validateControlPlan, type ControlPlanRow } from '@/components/library/shared/controlPlan'
import type { FmeaRow } from '@/components/library/shared/fmea'

const row = (id: string, process: string, extra: Partial<ControlPlanRow> = {}): ControlPlanRow => ({
  id,
  process,
  characteristic: `特性${id}`,
  kind: 'product',
  spec: 'x',
  method: 'm',
  frequency: 'f',
  ...extra,
})
const fmea = (id: string, s: number, o: number, d: number, extra: Partial<FmeaRow> = {}): FmeaRow => ({ id, item: '迴焊', failureMode: `模式${id}`, severity: s, occurrence: o, detection: d, ...extra })

describe('controlPlan', () => {
  it('檢查必填欄位', () => {
    const issues = validateControlPlan([
      row('a', 'P1'),
      row('b', 'P1', { characteristic: ' ', spec: '', method: '', frequency: '' }),
      row('c', 'P2', { kind: 'process', spec: '' }), // 製程特性不需要規格
      row('d', 'P2', { special: 'CC', reaction: '' }),
      row('e', 'P2', { special: 'SC', reaction: '停線' }),
    ])
    expect(issues).toEqual([
      { rowId: 'b', code: 'noCharacteristic' },
      { rowId: 'b', code: 'noSpec' },
      { rowId: 'b', code: 'noMethod' },
      { rowId: 'b', code: 'noFrequency' },
      { rowId: 'd', code: 'noReaction' },
    ])
  })

  it('FMEA 高風險判斷與涵蓋', () => {
    expect(isHighRisk(fmea('x', 9, 4, 2))).toBe(true) // AP = H、RPN 只有 72
    expect(isHighRisk(fmea('x', 5, 5, 5))).toBe(true) // RPN 125
    expect(isHighRisk(fmea('x', 4, 3, 3))).toBe(false)
    expect(isHighRisk(fmea('x', 4, 3, 3, { special: 'SC' }))).toBe(true)
    expect(isHighRisk(fmea('x', 4, 3, 3), 30)).toBe(true)
    const f = [fmea('f1', 5, 5, 5), fmea('f2', 2, 2, 2), fmea('f3', 9, 4, 2)]
    const c = fmeaCoverage([row('a', 'P', { fmeaId: 'f1' }), row('b', 'P')], f)
    expect(c).toMatchObject({ highRisk: 2, covered: 1 })
    expect(c.uncovered.map((x) => x.id)).toEqual(['f3'])
    expect(fmeaCoverage([], []).highRisk).toBe(0)
  })

  it('由 FMEA 帶入、分組、移動', () => {
    expect(rowFromFmea(fmea('f9', 5, 5, 5, { special: 'CC', detectionControl: 'AOI' }), 'n1')).toEqual({
      id: 'n1',
      process: '迴焊',
      characteristic: '模式f9',
      kind: 'process',
      special: 'CC',
      control: 'AOI',
      fmeaId: 'f9',
    })
    expect(rowFromFmea(fmea('f8', 1, 1, 1), 'n2')).toMatchObject({ special: null, control: '' })
    const rows = [row('a', 'P1'), row('b', 'P2'), row('c', 'P1 '), row('d', 'P2')]
    expect(groupByProcess(rows).map((g) => [g.process, g.rows.map((r) => r.id)])).toEqual([
      ['P1', ['a', 'c']],
      ['P2', ['b', 'd']],
    ])
    expect(moveRow(rows, 'c', -1).map((r) => r.id)).toEqual(['c', 'b', 'a', 'd']) // 跳過不同工序的列
    expect(moveRow(rows, 'a', -1)).toBe(rows)
    expect(moveRow(rows, 'd', 1)).toBe(rows)
    expect(moveRow(rows, 'zz', 1)).toBe(rows)
  })
})
