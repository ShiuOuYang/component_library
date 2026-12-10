import { describe, expect, it } from 'vitest'
import { filterReasons, pushRecentReason, reasonCategories, recentReasons, type ReasonCode } from '@/components/library/shared/reasonCodes'

const reasons: ReasonCode[] = [
  { code: 'DT-01', label: '換模換線', category: '計畫停機', keywords: ['setup'] },
  { code: 'DT-11', label: '設備故障', category: '設備' },
  { code: 'DT-21', label: '待料', category: '物料', keywords: ['缺料', 'shortage'] },
  { code: 'DT-22', label: '來料不良', category: '物料' },
  { code: 'X-1', label: '其他' },
  { code: 'DT-99', label: '停用', category: '設備', disabled: true },
]

describe('reasonCodes', () => {
  it('lists categories in order of appearance', () => {
    expect(reasonCategories(reasons)).toEqual(['計畫停機', '設備', '物料'])
  })

  it('filters by category and every search term, ignoring case and width', () => {
    expect(filterReasons(reasons, '', '物料').map((r) => r.code)).toEqual(['DT-21', 'DT-22'])
    expect(filterReasons(reasons, 'SETUP').map((r) => r.code)).toEqual(['DT-01'])
    expect(filterReasons(reasons, 'ｄｔ－２').map((r) => r.code)).toEqual(['DT-21', 'DT-22'])
    expect(filterReasons(reasons, '料 不良').map((r) => r.code)).toEqual(['DT-22'])
    expect(filterReasons(reasons, '缺料', '設備')).toEqual([])
    expect(filterReasons(reasons, '設備').map((r) => r.code)).toEqual(['DT-11', 'DT-99'])
  })

  it('keeps recent codes unique, newest first, and skips unknown or disabled ones', () => {
    let recent: string[] = []
    for (const c of ['DT-11', 'DT-21', 'DT-11', 'X-1', 'DT-99', 'GONE']) recent = pushRecentReason(recent, c, 4)
    expect(recent).toEqual(['GONE', 'DT-99', 'X-1', 'DT-11'])
    expect(recentReasons(reasons, recent).map((r) => r.code)).toEqual(['X-1', 'DT-11'])
  })
})
