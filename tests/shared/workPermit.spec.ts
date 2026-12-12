import { describe, expect, it } from 'vitest'
import {
  checkPermitIssue,
  gasFailures,
  gasRangeText,
  nextPermitId,
  permitCounts,
  permitMinutesLeft,
  permitState,
  type PermitDraft,
  type PermitTemplate,
  type WorkPermit,
} from '@/components/library/shared/workPermit'

const hot: PermitTemplate = {
  id: 'hot',
  name: '動火',
  checks: [
    { id: 'ext', label: '滅火器' },
    { id: 'clear', label: '清除可燃物' },
  ],
  gases: [
    { id: 'O2', label: 'O2', unit: '%', min: 19.5, max: 23.5 },
    { id: 'LEL', label: 'LEL', unit: '%', max: 10 },
  ],
  validHours: 8,
  needWatcher: true,
}
const draft = (over: Partial<PermitDraft> = {}): PermitDraft => ({
  type: 'hot',
  location: 'A 棟',
  work: '焊接',
  checks: ['ext', 'clear'],
  gas: { O2: 20.9, LEL: 0 },
  watcher: '王小明',
  ...over,
})
const at = new Date(2026, 11, 12, 8, 0).getTime()
const permit = (over: Partial<WorkPermit> = {}): WorkPermit => ({
  id: 'PTW-261212-01',
  type: 'hot',
  location: 'A 棟',
  work: '焊接',
  checks: ['ext', 'clear'],
  gas: {},
  issuedAt: at,
  expiresAt: at + 8 * 3_600_000,
  status: 'active',
  ...over,
})

describe('workPermit', () => {
  it('checkPermitIssue 依序擋下缺漏與氣體不合格', () => {
    expect(checkPermitIssue(null, draft())).toBe('noTemplate')
    expect(checkPermitIssue(hot, draft({ location: ' ' }))).toBe('noLocation')
    expect(checkPermitIssue(hot, draft({ work: '' }))).toBe('noWork')
    expect(checkPermitIssue(hot, draft({ checks: ['ext'] }))).toBe('checksIncomplete')
    expect(checkPermitIssue(hot, draft({ gas: { O2: 20.9 } }))).toBe('noGas')
    expect(checkPermitIssue(hot, draft({ gas: { O2: 18, LEL: 0 } }))).toBe('gasOut')
    expect(checkPermitIssue(hot, draft({ watcher: '' }))).toBe('noWatcher')
    expect(checkPermitIssue(hot, draft())).toBeNull()
    expect(gasFailures(hot, { O2: 24, LEL: 12 })).toEqual(['O2', 'LEL'])
    expect(gasFailures(hot, { O2: null, LEL: 10 })).toEqual([])
    expect(gasRangeText(hot.gases![0])).toBe('19.5–23.5 %')
    expect(gasRangeText(hot.gases![1])).toBe('≤ 10 %')
  })

  it('permitState 與 permitMinutesLeft 依到期時間判斷', () => {
    const p = permit()
    expect(permitState(p, at + 60_000)).toBe('active')
    expect(permitState(p, p.expiresAt - 20 * 60_000)).toBe('expiring')
    expect(permitState(p, p.expiresAt)).toBe('expired')
    expect(permitState(permit({ status: 'closed' }), p.expiresAt + 1)).toBe('closed')
    expect(permitMinutesLeft(p, p.expiresAt - 90 * 60_000 - 30_000)).toBe(90)
    expect(permitMinutesLeft(p, p.expiresAt + 30_000)).toBe(-1)
    expect(permitCounts([p, permit({ id: 'b', expiresAt: at + 10 * 60_000 }), permit({ id: 'c', status: 'closed' })], at)).toEqual({
      active: 1,
      expiring: 1,
      expired: 0,
      closed: 1,
    })
  })

  it('nextPermitId 依當天流水號遞增', () => {
    expect(nextPermitId([], at)).toBe('PTW-261212-01')
    expect(nextPermitId([permit(), permit({ id: 'PTW-261212-07' }), permit({ id: 'PTW-261211-30' })], at)).toBe('PTW-261212-08')
  })
})
