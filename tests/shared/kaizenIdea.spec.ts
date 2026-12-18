import { describe, expect, it } from 'vitest'
import { canKaizenMove, checkKaizenDraft, kaizenScore, kaizenSummary, kaizenTier, nextKaizenId, type KaizenDraft, type KaizenIdea } from '@/components/library/shared/kaizenIdea'

const draft = (over: Partial<KaizenDraft> = {}): KaizenDraft => ({ title: '治具定位銷', problem: '放料常放歪', idea: '加兩支定位銷', benefits: ['quality'], ...over })
const idea = (over: Partial<KaizenIdea>): KaizenIdea => ({ id: 'x', title: 't', problem: 'p', idea: 'i', benefits: ['cost'], at: 0, status: 'submitted', history: [], ...over })
const criteria = [
  { id: 'effect', label: '效益', max: 10 },
  { id: 'creativity', label: '創意', max: 5 },
]

describe('kaizenIdea', () => {
  it('checks a draft in order', () => {
    expect(checkKaizenDraft(draft({ title: ' ' }))).toBe('noTitle')
    expect(checkKaizenDraft(draft({ problem: '' }))).toBe('noProblem')
    expect(checkKaizenDraft(draft({ idea: '' }))).toBe('noIdea')
    expect(checkKaizenDraft(draft({ problem: '歪', idea: '加銷' }))).toBe('tooShort')
    expect(checkKaizenDraft(draft({ benefits: [] }))).toBe('noBenefit')
    expect(checkKaizenDraft(draft())).toBeNull()
  })

  it('scores, picks a tier and limits status moves', () => {
    expect(kaizenScore(criteria, { effect: 8, creativity: 4 })).toEqual({ score: 12, max: 15 })
    expect(kaizenScore(criteria, { effect: 8 })).toBeNull()
    expect(kaizenScore(criteria, { effect: 11, creativity: 1 })).toBeNull()
    expect(kaizenTier(12)).toEqual({ min: 12, grade: 'B', reward: 1500 })
    expect(kaizenTier(3)?.grade).toBe('D')
    expect(kaizenTier(3, [{ min: 5, grade: 'A', reward: 1 }])).toBeNull()
    expect(canKaizenMove('submitted', 'approved')).toBe(true)
    expect(canKaizenMove('submitted', 'implemented')).toBe(false)
    expect(canKaizenMove('implemented', 'closed')).toBe(true)
    expect(canKaizenMove('closed', 'declined')).toBe(false)
  })

  it('sums savings and rewards and numbers ideas per month', () => {
    const s = kaizenSummary([
      idea({ status: 'submitted', saving: 9000 }),
      idea({ status: 'approved', saving: 5000, reward: 500 }),
      idea({ status: 'implemented', saving: 20000, actualSaving: 24000, reward: 1500 }),
      idea({ status: 'closed', saving: 6000, reward: 100 }),
      idea({ status: 'declined', reward: 999 }),
    ])
    expect(s).toEqual({ total: 5, byStatus: { submitted: 1, approved: 1, implemented: 1, closed: 1, declined: 1 }, saving: 30000, reward: 2100 })
    const at = new Date(2026, 11, 12).getTime()
    expect(nextKaizenId([], at)).toBe('KZ-2612-001')
    expect(nextKaizenId([idea({ id: 'KZ-2612-041' }), idea({ id: 'KZ-2611-099' })], at)).toBe('KZ-2612-042')
  })
})
