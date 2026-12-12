import { describe, expect, it } from 'vitest'
import {
  checkFiveSAudit,
  fiveSCategoryScores,
  fiveSGrade,
  fiveSMissingNotes,
  fiveSTotal,
  lastFiveSAudit,
  nextFiveSId,
  type FiveSAuditRecord,
  type FiveSItem,
} from '@/components/library/shared/fiveSAudit'

const items: FiveSItem[] = [
  { id: 'a', category: 'sort', label: '不要物已清除' },
  { id: 'b', category: 'sort', label: '紅牌區' },
  { id: 'c', category: 'shine', label: '地面無油污' },
]
const rec = (over: Partial<FiveSAuditRecord>): FiveSAuditRecord => ({ id: 'x', area: 'A', at: 0, scores: {}, notes: {}, score: 0, max: 12, pct: 0, grade: 'D', ...over })
const at = new Date(2026, 11, 12, 9, 0).getTime()

describe('fiveSAudit', () => {
  it('sums categories and total, and picks a grade', () => {
    const scores = { a: 4, b: 3, c: 1 }
    expect(fiveSCategoryScores(items, scores)).toEqual({ sort: { score: 7, max: 8, pct: 87.5 }, shine: { score: 1, max: 4, pct: 25 } })
    expect(fiveSTotal(items, scores)).toEqual({ score: 8, max: 12, pct: 66.7 })
    expect(fiveSTotal(items, { a: 2 }, 5)).toEqual({ score: 2, max: 15, pct: 13.3 })
    expect(fiveSGrade(90)).toBe('A')
    expect(fiveSGrade(89.9)).toBe('B')
    expect(fiveSGrade(12)).toBe('D')
    expect(fiveSGrade(55, [{ min: 50, grade: '合格' }, { min: 0, grade: '不合格' }])).toBe('合格')
  })

  it('checks area, completeness and required notes', () => {
    expect(checkFiveSAudit(' ', items, { a: 4, b: 4, c: 4 }, {})).toBe('noArea')
    expect(checkFiveSAudit('A', items, { a: 4, b: 4 }, {})).toBe('incomplete')
    expect(fiveSMissingNotes(items, { a: 1, b: 2, c: 0 }, { c: '油漬' })).toEqual(['a'])
    expect(checkFiveSAudit('A', items, { a: 1, b: 2, c: 0 }, { c: '油漬' })).toBe('noteRequired')
    expect(checkFiveSAudit('A', items, { a: 1, b: 2, c: 0 }, { a: '雜物', c: '油漬' })).toBeNull()
    expect(checkFiveSAudit('A', items, { a: 0, b: 0, c: 0 }, {}, -Infinity)).toBeNull()
  })

  it('finds the previous audit and numbers new ones per day', () => {
    const audits = [rec({ id: '1', area: 'A', at: 10 }), rec({ id: '2', area: 'B', at: 30 }), rec({ id: '3', area: 'A', at: 20 })]
    expect(lastFiveSAudit(audits, 'A')?.id).toBe('3')
    expect(lastFiveSAudit(audits, 'A', 20)?.id).toBe('1')
    expect(lastFiveSAudit(audits, 'C')).toBeNull()
    expect(nextFiveSId([], at)).toBe('5S-261212-01')
    expect(nextFiveSId([rec({ id: '5S-261212-04' }), rec({ id: '5S-261211-09' })], at)).toBe('5S-261212-05')
  })
})
