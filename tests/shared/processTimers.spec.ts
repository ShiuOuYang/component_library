import { describe, expect, it } from 'vitest'
import {
  acknowledgeTimer,
  formatTimerClock,
  pauseTimer,
  resetTimer,
  resumeTimer,
  startTimer,
  timerElapsed,
  timerRemaining,
  timerState,
} from '@/components/library/shared/processTimers'

const MIN = 60_000
const slot = { id: 'o1', label: 'Oven 1', duration: 30 * MIN }

describe('processTimers', () => {
  it('runs, pauses, resumes and finishes', () => {
    expect(timerState(slot, 0)).toBe('idle')
    const a = startTimer(slot, { now: 1000, note: 'LOT-1' })
    expect(a).toMatchObject({ target: 30 * MIN, startedAt: 1000, note: 'LOT-1', acknowledged: false })
    expect(slot).not.toHaveProperty('startedAt')
    expect(timerState(a, 1000 + 10 * MIN)).toBe('running')
    expect(timerRemaining(a, 1000 + 10 * MIN)).toBe(20 * MIN)
    const p = pauseTimer(a, 1000 + 10 * MIN)
    expect(timerState(p, 1000 + 50 * MIN)).toBe('paused')
    expect(timerElapsed(p, 1000 + 50 * MIN)).toBe(10 * MIN)
    expect(pauseTimer(p, 0)).toBe(p)
    const r = resumeTimer(p, 1000 + 15 * MIN)
    expect(r.pausedTotal).toBe(5 * MIN)
    expect(timerRemaining(r, 1000 + 35 * MIN)).toBe(0)
    expect(timerState(r, 1000 + 35 * MIN)).toBe('done')
    expect(timerRemaining(r, 1000 + 40 * MIN)).toBe(-5 * MIN)
    expect(resumeTimer(r, 0)).toBe(r)
    expect(acknowledgeTimer(r).acknowledged).toBe(true)
    expect(timerState(resetTimer(r), 0)).toBe('idle')
  })

  it('uses a per-start duration', () => {
    const a = startTimer(slot, { now: 0, duration: 4 * 60 * MIN })
    expect(timerRemaining(a, 0)).toBe(240 * MIN)
  })

  it('formats clocks', () => {
    expect(formatTimerClock(0)).toBe('00:00')
    expect(formatTimerClock(65_000)).toBe('01:05')
    expect(formatTimerClock(64_200)).toBe('01:05')
    expect(formatTimerClock(-65_000)).toBe('01:05')
    expect(formatTimerClock(3_909_000)).toBe('1:05:09')
  })
})
