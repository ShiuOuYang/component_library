import { describe, expect, it } from 'vitest'
import { passwordStrength } from '@/components/library/shared/passwordStrength'

describe('passwordStrength', () => {
  it('空字串：0 分、不合格、沒有提醒', () => {
    const r = passwordStrength('')
    expect(r.score).toBe(0)
    expect(r.valid).toBe(false)
    expect(r.warnings).toEqual([])
    expect(r.checks.map((c) => c.key)).toEqual(['length', 'lower', 'upper', 'digit'])
    expect(r.checks.every((c) => !c.met)).toBe(true)
    expect(passwordStrength(null).score).toBe(0)
  })

  it('一般混合密碼：普通以上且合格', () => {
    const r = passwordStrength('Tr0ub4dour')
    expect(r.score).toBe(2)
    expect(r.valid).toBe(true)
    expect(r.warnings).toEqual([])
  })

  it('長的通關片語分數高', () => {
    expect(passwordStrength('correct horse battery staple', { requirements: [] }).score).toBe(4)
  })

  it('常見密碼（含結尾加數字）一律 0 分', () => {
    for (const pw of ['password', 'Password1', 'P@ssw0rd!', 'qwerty123', 'iloveyou2024']) {
      const r = passwordStrength(pw)
      expect(r.score, pw).toBe(0)
      expect(r.warnings[0], pw).toBe('common')
    }
  })

  it('連續字元與重複字元會扣分並提醒', () => {
    const seq = passwordStrength('abcd1234')
    expect(seq.warnings).toContain('sequence')
    expect(seq.score).toBe(0)
    expect(passwordStrength('Zx9!qwer').warnings).toContain('sequence')
    expect(passwordStrength('Zx9!9876').warnings).toContain('sequence')
    const rep = passwordStrength('aaaaaaaa')
    expect(rep.warnings).toContain('repeat')
    expect(rep.score).toBe(0)
    // 只有三個連續（abc）不算
    expect(passwordStrength('Kabc7!pz').warnings).not.toContain('sequence')
  })

  it('未達最短長度最多「弱」並提醒', () => {
    const r = passwordStrength('Xk9#mQ2')
    expect(r.score).toBe(1)
    expect(r.warnings).toContain('short')
    expect(r.checks[0]).toEqual({ key: 'length', met: false })
    expect(r.valid).toBe(false)
  })

  it('requirements / minScore / minLength 可調整', () => {
    const r = passwordStrength('mountainriver', { requirements: ['lower'], minLength: 12 })
    expect(r.checks.map((c) => c.key)).toEqual(['length', 'lower'])
    expect(r.valid).toBe(true)
    expect(passwordStrength('mountainriver', { requirements: ['lower'], minScore: 4 }).valid).toBe(false)
    const sym = passwordStrength('Tr0ub4dour', { requirements: ['symbol'] })
    expect(sym.checks[1]).toEqual({ key: 'symbol', met: false })
    expect(sym.valid).toBe(false)
  })

  it('blocklist 不分大小寫、包含即視為常見', () => {
    const r = passwordStrength('Chipmos2024!xyz', { blocklist: ['CHIPMOS'] })
    expect(r.score).toBe(0)
    expect(r.warnings[0]).toBe('common')
    expect(passwordStrength('Chipmos2024!xyz', { blocklist: [''] }).warnings).not.toContain('common')
  })

  it('自訂規則', () => {
    const rules = [{ key: 'noUser', label: 'no account', test: (v: string) => !v.toLowerCase().includes('johnny') }]
    const bad = passwordStrength('Johnny#Rx82kq', { rules })
    expect(bad.checks.at(-1)).toEqual({ key: 'noUser', label: 'no account', met: false })
    expect(bad.valid).toBe(false)
    expect(passwordStrength('Lm#Rx82kqTz', { rules }).valid).toBe(true)
    // 空值時自訂規則一律未符合
    expect(passwordStrength('', { rules }).checks.at(-1)?.met).toBe(false)
  })

  it('非 ASCII 字元算進字元集；長度以字元計', () => {
    const r = passwordStrength('密碼長一點更安全', { requirements: [] })
    expect(r.checks[0].met).toBe(true)
    expect(r.score).toBeGreaterThanOrEqual(2)
    expect(passwordStrength('😀😀😀😀', { minLength: 4, requirements: [] }).checks[0].met).toBe(true)
  })
})
