import { describe, expect, it } from 'vitest'
import {
  LABEL_SHEET_PRESETS,
  labelPosition,
  labelSheetCapacity,
  paginateLabels,
  resolveLabelLayout,
  validateLabelSheet,
} from '@/components/library/shared/labelSheet'

const a4 = LABEL_SHEET_PRESETS['a4-3x8']

describe('labelSheet', () => {
  it('every preset fits its page', () => {
    for (const [name, layout] of Object.entries(LABEL_SHEET_PRESETS)) {
      expect([name, validateLabelSheet(layout)]).toEqual([name, []])
    }
    expect(labelSheetCapacity(a4)).toBe(24)
    expect(resolveLabelLayout('a4-2x7').columns).toBe(2)
    expect(resolveLabelLayout('nope')).toBe(a4)
  })

  it('validates invalid and overflowing layouts', () => {
    expect(validateLabelSheet({ ...a4, columns: 0 })).toEqual(['invalid'])
    expect(validateLabelSheet({ ...a4, gapX: -1 })).toEqual(['invalid'])
    expect(validateLabelSheet({ ...a4, labelWidth: 72 })).toEqual(['overflowX'])
    expect(validateLabelSheet({ ...a4, marginTop: 5, gapY: 1 })).toEqual(['overflowY'])
  })

  it('labelPosition walks rows left to right with margins and gaps', () => {
    const l = LABEL_SHEET_PRESETS['a4-2x7']
    expect(labelPosition(l, 0)).toEqual({ row: 0, column: 0, x: 4.65, y: 15.15 })
    expect(labelPosition(l, 1)).toEqual({ row: 0, column: 1, x: 106.25, y: 15.15 })
    expect(labelPosition(l, 3)).toEqual({ row: 1, column: 1, x: 106.25, y: 53.25 })
  })

  it('paginates with startAt and copies, filling every slot of each page', () => {
    const items = ['A', 'B', 'C']
    const small = { ...a4, columns: 2, rows: 2 }
    const pages = paginateLabels(items, small, { startAt: 1, copies: 2 })
    expect(pages).toHaveLength(2)
    expect(pages.map((p) => p.cells.map((c) => (c.skipped ? '-' : c.item === null ? '.' : `${c.item}${c.copy}`)))).toEqual([
      ['-', 'A0', 'A1', 'B0'],
      ['B1', 'C0', 'C1', '.'],
    ])
    expect(pages[1].cells[1]).toMatchObject({ index: 2, slot: 1, row: 0, column: 1 })
    expect(paginateLabels([], small)).toHaveLength(1)
    expect(paginateLabels(items, small, { startAt: 99 })[0].cells.filter((c) => c.skipped)).toHaveLength(3)
    expect(paginateLabels(items, { ...small, rows: 0 })).toEqual([])
  })
})
