import { describe, expect, it } from 'vitest'
import { firstAidDaysLeft, firstAidState, firstAidSummary, nextFirstAidLogId, type FirstAidKit } from '@/components/library/shared/firstAidKit'

const DAY = 86_400_000
const NOW = new Date(2026, 11, 18).getTime()
const kit: FirstAidKit = {
  id: 'K1',
  location: 'A',
  items: [
    { id: 'gauze', name: '紗布', required: 10, qty: 10, expires: NOW + 200 * DAY },
    { id: 'band', name: 'OK 繃', required: 20, qty: 12 },
    { id: 'saline', name: '生理食鹽水', required: 2, qty: 2, expires: NOW + 10 * DAY },
    { id: 'burn', name: '燙傷膏', required: 1, qty: 1, expires: NOW - DAY },
  ],
}

describe('firstAidKit', () => {
  it('品項狀態：過期優先、其次缺少、再其次即將到期', () => {
    expect(kit.items.map((i) => firstAidState(i, NOW))).toEqual(['ok', 'low', 'soon', 'expired'])
    expect(firstAidState(kit.items[2], NOW, 7)).toBe('ok')
    expect(firstAidState({ ...kit.items[3], qty: 0 }, NOW)).toBe('expired')
  })

  it('統計與補充清單', () => {
    const s = firstAidSummary(kit, NOW)
    expect(s).toMatchObject({ ok: 1, low: 1, soon: 1, expired: 1, nextExpiry: NOW + 10 * DAY })
    expect(s.shopping.map((x) => [x.item.id, x.qty])).toEqual([
      ['band', 8],
      ['burn', 1],
    ])
  })

  it('剩餘天數與編號', () => {
    expect(firstAidDaysLeft(kit.items[0], NOW)).toBe(200)
    expect(firstAidDaysLeft(kit.items[0], NOW + 1)).toBe(200)
    expect(firstAidDaysLeft(kit.items[1], NOW)).toBeNull()
    expect(nextFirstAidLogId([], NOW)).toBe('FA-261218-001')
  })
})
