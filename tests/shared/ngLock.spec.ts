import { describe, expect, it } from 'vitest'
import { evaluateNgLock, ngStreak, runYield, windowStats, type NgRecord } from '@/components/library/shared/ngLock'

const seq = (s: string): NgRecord[] => [...s].map((c, i) => ({ ok: c === 'o', at: i }))

describe('ngLock', () => {
  it('counts the trailing streak and window', () => {
    expect(ngStreak(seq('ooonn'))).toBe(2)
    expect(ngStreak(seq('ooo'))).toBe(0)
    expect(ngStreak([])).toBe(0)
    expect(windowStats(seq('nooonn'), 4)).toEqual({ ng: 2, total: 4 })
    expect(windowStats(seq('nn'), 5)).toEqual({ ng: 2, total: 2 })
    expect(windowStats(seq('nn'), 0)).toEqual({ ng: 0, total: 0 })
    expect(runYield(seq('oonn'))).toBe(0.5)
    expect(runYield([])).toBeNull()
  })

  it('locks on consecutive NG and stays locked even after later OKs', () => {
    const rule = { consecutive: 3 }
    expect(evaluateNgLock(seq('onn'), rule)).toMatchObject({ locked: false, streak: 2, remaining: 1 })
    expect(evaluateNgLock(seq('onno'), rule)).toMatchObject({ locked: false, streak: 0, remaining: 3 })
    expect(evaluateNgLock(seq('onnn'), rule)).toMatchObject({ locked: true, reason: 'consecutive', remaining: 0 })
    expect(evaluateNgLock(seq('nnnoo'), rule).locked).toBe(true)
    expect(evaluateNgLock(seq('nnn'), {}).locked).toBe(false)
    expect(evaluateNgLock(seq('nnn'), {}).remaining).toBeNull()
  })

  it('locks on NG rate within the window', () => {
    const rule = { consecutive: 0, window: 5, maxNg: 3 }
    expect(evaluateNgLock(seq('nonon'), rule)).toMatchObject({ locked: true, reason: 'rate', windowNg: 3, windowSize: 5 })
    // 不良分散在超過 5 件的範圍裡不算
    expect(evaluateNgLock(seq('nooonoon'), rule)).toMatchObject({ locked: false, windowNg: 2, remaining: 1 })
    expect(evaluateNgLock(seq('noooonoon'), rule).locked).toBe(false)
    // 兩條同時成立時以連續為主
    expect(evaluateNgLock(seq('nnn'), { consecutive: 3, window: 5, maxNg: 3 }).reason).toBe('consecutive')
    expect(evaluateNgLock(seq('nonn'), { consecutive: 3, window: 5, maxNg: 3 }).reason).toBe('rate')
  })
})
