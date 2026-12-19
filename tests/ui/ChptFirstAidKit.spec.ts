import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptFirstAidKit from '@/components/library/ui/ChptFirstAidKit.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { FirstAidItem, FirstAidKit, FirstAidLog } from '@/components/library/shared/firstAidKit'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const DAY = 86_400_000
const T0 = new Date(2026, 11, 18, 9, 0).getTime()
const KIT = (): FirstAidKit => ({
  id: 'K1',
  location: '組裝線 A',
  items: [
    { id: 'gauze', name: '紗布', required: 10, qty: 10, unit: '片', expires: T0 + 200 * DAY },
    { id: 'band', name: 'OK 繃', required: 20, qty: 12, unit: '片' },
    { id: 'saline', name: '生理食鹽水', required: 2, qty: 2, unit: '瓶', expires: T0 + 10 * DAY, shelfDays: 730 },
    { id: 'burn', name: '燙傷膏', required: 1, qty: 1, unit: '條', expires: T0 - DAY, shelfDays: 365 },
  ],
})

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(T0)
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

type Api = { adjust: (id: string, n: number) => boolean; renew: (id: string) => boolean; fillAll: () => void; reset: () => void; save: (note?: string) => FirstAidLog | null }

function mountIt(props: Record<string, unknown> = {}, initial = KIT()) {
  const kit = ref<FirstAidKit>(initial)
  const logs = ref<FirstAidLog[]>([])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptFirstAidKit, {
          operator: '護理師 林',
          ...props,
          modelValue: kit.value,
          'onUpdate:modelValue': (v: FirstAidKit) => (kit.value = v),
          logs: logs.value,
          'onUpdate:logs': (v: FirstAidLog[]) => (logs.value = v),
          onSave: (l: FirstAidLog) => events.push(['save', l.id]),
          onAlert: (s: { item: FirstAidItem; qty: number }[]) => events.push(['alert', s.map((x) => `${x.item.id}:${x.qty}`)]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const fk = wrapper.findComponent(ChptFirstAidKit)
  return { kit, logs, events, fk, api: fk.vm as unknown as Api }
}

describe('ChptFirstAidKit', () => {
  it('標示各品項狀態與補充清單', () => {
    const { fk } = mountIt()
    expect(fk.find('[data-aid-checked]').text()).toBe('組裝線 A · 尚未檢查')
    expect(fk.findAll('[data-aid-item]').map((r) => r.attributes('data-state'))).toEqual(['ok', 'low', 'soon', 'expired'])
    expect(fk.find('[data-aid-count="expired"]').text()).toBe('已過期 1')
    expect(fk.find('[data-aid-status]').attributes('data-tone')).toBe('bad')
    expect(fk.find('[data-aid-message]').text()).toContain('2 項缺少或過期，請補充')
    expect(fk.find('[data-aid-item="saline"] [data-aid-expiry]').text()).toBe('效期 2026/12/28（剩 10 天）')
    expect(fk.find('[data-aid-item="burn"] [data-aid-expiry]').text()).toContain('已過期')
    expect(fk.findAll('[data-aid-buy]').map((b) => b.text())).toEqual(['OK 繃8 片', '燙傷膏1 條'])
    expect(fk.find('[data-aid-renew="band"]').exists()).toBe(false)
  })

  it('全部補齊後儲存並留下紀錄', async () => {
    const { fk, kit, logs, events } = mountIt()
    await fk.find('[data-aid-fill]').trigger('click')
    expect(fk.find('[data-aid-item="band"] [data-aid-qty]').text()).toContain('20／20 片')
    expect(fk.find('[data-aid-item="band"] [data-aid-qty]').text()).toContain('+8')
    expect(fk.find('[data-aid-item="burn"]').attributes('data-state')).toBe('ok')
    expect(fk.find('[data-aid-shopping-empty]').exists()).toBe(true)
    expect(fk.find('[data-aid-status]').attributes('data-tone')).toBe('warn')
    expect(fk.find('[data-aid-save]').text()).toContain('儲存變更')
    await fk.find('[data-aid-note] input').setValue('月檢')
    await fk.find('[data-aid-save]').trigger('click')
    expect(events).toEqual([['save', 'FA-261218-001']])
    expect(logs.value[0]).toMatchObject({ kit: 'K1', changes: { band: 8 }, renewed: ['burn'], by: '護理師 林', note: '月檢' })
    expect(kit.value.items[1].qty).toBe(20)
    expect(kit.value.items[3].expires).toBe(T0 + 365 * DAY)
    expect(kit.value).toMatchObject({ checkedAt: T0, checkedBy: '護理師 林' })
    expect(fk.find('[data-aid-checked]').text()).toBe('組裝線 A · 上次檢查 2026/12/18 09:00（護理師 林）')
    expect(fk.find('[data-aid-entry="FA-261218-001"]').text()).toContain('OK 繃 +8、燙傷膏 換新')
    expect(fk.find('[data-aid-message]').text()).toContain('已儲存檢查')
    expect(fk.find('[data-aid-save]').text()).toContain('確認檢查')
  })

  it('取用後仍不足時儲存發出 alert；數量不能小於 0', async () => {
    const { fk, api, events } = mountIt()
    await fk.find('[data-aid-minus="gauze"]').trigger('click')
    await fk.find('[data-aid-minus="gauze"]').trigger('click')
    expect(fk.find('[data-aid-item="gauze"]').attributes('data-state')).toBe('low')
    await fk.find('[data-aid-reset]').trigger('click')
    expect(fk.find('[data-aid-item="gauze"]').attributes('data-state')).toBe('ok')
    expect(api.adjust('burn', -2)).toBe(false)
    expect(api.adjust('nope', 1)).toBe(false)
    expect(api.renew('band')).toBe(false)
    api.adjust('gauze', -3)
    const log = api.save()
    expect(log?.changes).toEqual({ gauze: -3 })
    expect(events).toEqual([
      ['reject', 'badQty'],
      ['reject', 'unknownItem'],
      ['reject', 'noShelfLife'],
      ['save', 'FA-261218-001'],
      ['alert', ['gauze:3', 'band:8', 'burn:1']],
    ])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('已儲存，仍有 3 項需補充')
  })

  it('全部正常時顯示最近到期日；停用時唯讀', async () => {
    const ok = KIT()
    ok.items = ok.items.slice(0, 1)
    const { fk, api, events } = mountIt({ disabled: true }, ok)
    expect(fk.find('[data-aid-status]').attributes('data-tone')).toBe('ok')
    expect(fk.find('[data-aid-message]').text()).toContain('品項齊全，最近到期 2027/07/06')
    expect(fk.find('[data-aid-save]').exists()).toBe(false)
    expect(fk.find('[data-aid-plus="gauze"]').exists()).toBe(false)
    expect(api.adjust('gauze', 1)).toBe(false)
    expect(api.save()).toBeNull()
    expect(events).toEqual([])
  })
})
