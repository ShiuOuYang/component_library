import { describe, expect, it } from 'vitest'
import {
  checkVisitorIn,
  findVisitorByBadge,
  isOverstay,
  onSiteVisitors,
  stayMinutes,
  visitorSummary,
  type VisitorVisit,
} from '@/components/library/shared/visitorLog'

const M = 60_000
const v = (id: string, badge: string, extra: Partial<VisitorVisit> = {}): VisitorVisit => ({ id, name: id, host: 'H', badge, briefed: true, inAt: 0, ...extra })

describe('visitorLog', () => {
  it('finds on-site visitors by badge', () => {
    const list = [v('a', 'V01', { outAt: 10 * M }), v('b', 'V02')]
    expect(onSiteVisitors(list).map((x) => x.id)).toEqual(['b'])
    expect(findVisitorByBadge(list, ' v02 ')?.id).toBe('b')
    expect(findVisitorByBadge(list, 'V01')).toBeNull()
  })

  it('computes stay time and overstay', () => {
    expect(stayMinutes(v('a', 'V1', { outAt: 90 * M }), 500 * M)).toBe(90)
    expect(stayMinutes(v('a', 'V1'), 61 * M + 5)).toBe(61)
    expect(isOverstay(v('a', 'V1'), 120 * M, 120)).toBe(true)
    expect(isOverstay(v('a', 'V1'), 119 * M, 120)).toBe(false)
    expect(isOverstay(v('a', 'V1', { outAt: 200 * M }), 300 * M, 120)).toBe(false)
    expect(isOverstay(v('a', 'V1'), 999 * M, 0)).toBe(false)
  })

  it('checks the sign-in form and summarizes', () => {
    const list = [v('a', 'V01'), v('b', 'V02', { outAt: M }), v('c', 'V03', { inAt: 50 * M })]
    const form = { name: '王', host: '林', badge: 'V09', briefed: true }
    expect(checkVisitorIn(list, { ...form, name: ' ' })).toBe('noName')
    expect(checkVisitorIn(list, { ...form, host: '' })).toBe('noHost')
    expect(checkVisitorIn(list, { ...form, badge: '' })).toBe('noBadge')
    expect(checkVisitorIn(list, { ...form, badge: 'v01' })).toBe('badgeInUse')
    expect(checkVisitorIn(list, { ...form, badge: 'V02' })).toBeNull()
    expect(checkVisitorIn(list, { ...form, briefed: false })).toBe('notBriefed')
    expect(checkVisitorIn(list, { ...form, briefed: false }, false)).toBeNull()
    expect(visitorSummary(list, 100 * M, 60)).toEqual({ onSite: 2, left: 1, overstay: 1 })
  })
})
