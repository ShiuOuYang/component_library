import { describe, expect, it } from 'vitest'
import { canFirstArticle, firstArticleHistory, firstArticleState, type FirstArticleRecord } from '@/components/library/shared/firstArticle'

const r = (kind: FirstArticleRecord['kind'], at: number, attempt: number, key = 'WO-1'): FirstArticleRecord => ({ id: `${kind}${at}`, key, kind, at, attempt })

describe('firstArticle', () => {
  it('waiting with no records', () => {
    const s = firstArticleState([], 'WO-1')
    expect(s).toEqual({ status: 'waiting', attempts: 0, rejects: 0, last: null, waitMs: null })
    expect(canFirstArticle(s, 'submit')).toBe(true)
    expect(canFirstArticle(s, 'approve')).toBe(false)
  })

  it('submit → reject → submit → approve', () => {
    const list = [r('approve', 40, 2), r('submit', 10, 1), r('reject', 15, 1), r('submit', 30, 2), r('submit', 5, 1, 'WO-2')]
    expect(firstArticleState(list.slice(1, 2), 'wo-1')).toMatchObject({ status: 'submitted', attempts: 1, waitMs: null })
    expect(firstArticleState(list.slice(1, 3), 'WO-1')).toMatchObject({ status: 'rejected', rejects: 1, waitMs: 5 })
    const s = firstArticleState(list, 'WO-1')
    expect(s).toMatchObject({ status: 'approved', attempts: 2, rejects: 1, waitMs: 10 })
    expect(s.last?.kind).toBe('approve')
    expect(canFirstArticle(s, 'submit')).toBe(false)
    expect(canFirstArticle(s, 'reject')).toBe(false)
    expect(firstArticleHistory(list, 'WO-1').map((x) => x.at)).toEqual([10, 15, 30, 40])
  })

  it('judgements without a pending submit are ignored', () => {
    const s = firstArticleState([r('approve', 1, 0), r('reject', 2, 0)], 'WO-1')
    expect(s.status).toBe('waiting')
    expect(s.rejects).toBe(0)
  })
})
