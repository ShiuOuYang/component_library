import { describe, expect, it } from 'vitest'
import { loneClock, loneNextDue, loneRemaining, loneState, nextLoneId, type LoneSession } from '@/components/library/shared/loneWorker'

const M = 60_000
const s = (over: Partial<LoneSession> = {}): LoneSession => ({ id: 'L', name: 'A', location: 'X', startedAt: 0, interval: 30, checks: [], alarms: [], ...over })

describe('loneWorker', () => {
  it('下次回報時間以最後一次回報為準', () => {
    expect(loneNextDue(s())).toBe(30 * M)
    expect(loneNextDue(s({ checks: [10 * M, 25 * M] }))).toBe(55 * M)
    expect(loneRemaining(s(), 40 * M)).toBe(-10 * M)
  })

  it('狀態：正常、寬限期、逾時、求救、結束', () => {
    expect(loneState(s(), 29 * M)).toBe('ok')
    expect(loneState(s(), 30 * M)).toBe('due')
    expect(loneState(s(), 35 * M)).toBe('due')
    expect(loneState(s(), 35 * M + 1)).toBe('overdue')
    expect(loneState(s(), 35 * M + 1, 10)).toBe('due')
    expect(loneState(s({ alarms: [{ kind: 'panic', at: 5 * M }] }), 6 * M)).toBe('panic')
    expect(loneState(s({ alarms: [{ kind: 'panic', at: 5 * M }], checks: [7 * M] }), 8 * M)).toBe('ok')
    expect(loneState(s({ endedAt: 1 }), 99 * M)).toBe('ended')
  })

  it('倒數顯示與編號', () => {
    expect(loneClock(5 * M + 7000)).toBe('5:07')
    expect(loneClock(-65_000)).toBe('+1:05')
    expect(loneClock(3_725_000)).toBe('1:02:05')
    expect(nextLoneId([s({ id: 'LW-261218-002' })], new Date(2026, 11, 18).getTime())).toBe('LW-261218-003')
  })
})
