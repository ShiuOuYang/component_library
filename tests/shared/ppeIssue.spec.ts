import { describe, expect, it } from 'vitest'
import {
  checkPpeIssue,
  findPpePerson,
  lastPpeIssue,
  nextPpeIssueId,
  ppeStatus,
  suggestPpeReason,
  type PpeIssueRecord,
  type PpeItem,
  type PpePerson,
  type PpeRole,
} from '@/components/library/shared/ppeIssue'

const DAY = 86_400_000
const NOW = new Date(2026, 11, 12, 9, 0).getTime()
const items: PpeItem[] = [
  { id: 'HELMET', name: '安全帽', lifeDays: 365 },
  { id: 'GLOVE', name: '防切手套', lifeDays: 30, sizes: ['S', 'M', 'L'] },
  { id: 'PLUG', name: '耳塞', lifeDays: 7 },
]
const roles: PpeRole[] = [
  { id: 'OP', name: '操作員', items: ['HELMET', 'GLOVE', 'PLUG'] },
  { id: 'QC', name: '品檢', items: ['GLOVE'] },
]
const amy: PpePerson = { id: 'E1001', name: '王小美', role: 'OP', sizes: { GLOVE: 'M' } }
const rec = (item: string, daysAgo: number, id = 'x', person = 'E1001'): PpeIssueRecord => ({ id, at: NOW - daysAgo * DAY, person, item, reason: 'new' })

describe('ppeIssue', () => {
  it('reports missing, ok, due soon and due items', () => {
    const records = [rec('HELMET', 10), rec('GLOVE', 40), rec('GLOVE', 25), rec('PLUG', 9)]
    const st = ppeStatus(amy, roles, items, records, NOW, 7)
    expect(st.map((s) => [s.item, s.state, s.daysLeft])).toEqual([
      ['HELMET', 'ok', 355],
      ['GLOVE', 'dueSoon', 5],
      ['PLUG', 'due', -2],
    ])
    expect(lastPpeIssue(records, 'E1001', 'GLOVE')?.at).toBe(NOW - 25 * DAY)
    expect(ppeStatus({ ...amy, role: 'QC' }, roles, items, [], NOW)[0]).toMatchObject({ item: 'GLOVE', state: 'missing', dueAt: null })
    expect(findPpePerson([amy], ' e1001 ')?.name).toBe('王小美')
    expect(findPpePerson([amy], 'E9')).toBeNull()
  })

  it('blocks early, unsized and unrequired issues but lets damaged or lost through', () => {
    const records = [rec('GLOVE', 5)]
    expect(checkPpeIssue(null, 'GLOVE', 'new', 'M', roles, items, records, NOW)).toBe('unknownPerson')
    expect(checkPpeIssue(amy, 'BOOT', 'new', undefined, roles, items, records, NOW)).toBe('unknownItem')
    expect(checkPpeIssue({ ...amy, role: 'QC' }, 'HELMET', 'new', undefined, roles, items, records, NOW)).toBe('notRequired')
    expect(checkPpeIssue(amy, 'GLOVE', 'damaged', undefined, roles, items, records, NOW)).toBe('noSize')
    expect(checkPpeIssue(amy, 'GLOVE', 'damaged', 'XL', roles, items, records, NOW)).toBe('noSize')
    expect(checkPpeIssue(amy, 'GLOVE', 'due', 'M', roles, items, records, NOW)).toBe('tooEarly')
    expect(checkPpeIssue(amy, 'GLOVE', 'lost', 'M', roles, items, records, NOW)).toBeNull()
    expect(checkPpeIssue(amy, 'HELMET', 'new', undefined, roles, items, records, NOW)).toBeNull()
    expect(suggestPpeReason('missing')).toBe('new')
    expect(suggestPpeReason('dueSoon')).toBe('due')
    expect(suggestPpeReason('ok')).toBe('damaged')
  })

  it('numbers issues per day', () => {
    expect(nextPpeIssueId([], NOW)).toBe('PPE-261212-001')
    const records = [rec('GLOVE', 0, 'PPE-261212-004'), rec('GLOVE', 1, 'PPE-261211-009')]
    expect(nextPpeIssueId(records, NOW)).toBe('PPE-261212-005')
  })
})
