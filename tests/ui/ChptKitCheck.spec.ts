import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptKitCheck from '@/components/library/ui/ChptKitCheck.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { KitItem, KitScan, KitUnit } from '@/components/library/shared/kitCheck'

const T0 = new Date(2026, 11, 11, 9, 0, 0).getTime()
const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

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

const items: KitItem[] = [
  { code: 'MAN-01', name: '說明書' },
  { code: 'CBL-USB', name: 'USB 線', qty: 2 },
  { code: 'ADP-65W', name: '變壓器', pattern: 'ADP65-*' },
]
type Api = { scan: (c: string) => KitScan | null; reset: () => void }

function mountKit(props: Record<string, unknown> = {}, initial: KitUnit[] = []) {
  const units = ref<KitUnit[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptKitCheck, {
          sound: false,
          items,
          operator: 'OP',
          ...props,
          modelValue: units.value,
          'onUpdate:modelValue': (v: KitUnit[]) => (units.value = v),
          onItem: (s: KitScan) => events.push(['item', s.item]),
          onReject: (k: string, c: string) => events.push(['reject', k, c]),
          onComplete: (u: KitUnit) => events.push(['complete', u.serial, u.scans.length]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptKitCheck).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-kit-check]')
  const done = (c: string) => root().find(`[data-kit-item="${c}"]`).attributes('data-done')
  return { units, events, api, root, done }
}

describe('ChptKitCheck', () => {
  it('collects every accessory and completes the unit', async () => {
    const { units, events, api, root, done } = mountKit()
    api.scan('MAN-01')
    api.scan('CBL-USB')
    await nextTick()
    expect(done('MAN-01')).toBe('true')
    expect(root().find('[data-kit-item="CBL-USB"]').text()).toContain('1 / 2')
    expect(root().find('[data-kit-message]').text()).toContain('USB 線 1 / 2')
    api.scan('CBL-USB')
    api.scan('ADP65-000777')
    await nextTick()
    expect(units.value).toHaveLength(1)
    expect(units.value[0]).toMatchObject({ serial: '', at: T0, by: 'OP' })
    expect(units.value[0]!.scans.map((s) => s.code)).toEqual(['MAN-01', 'CBL-USB', 'CBL-USB', 'ADP65-000777'])
    expect(events.at(-1)).toEqual(['complete', '', 4])
    expect(root().find('[data-kit-message]').text()).toContain('#1 配件齊套')
    expect(root().find('[data-kit-panel]').attributes('data-tone')).toBe('success')
    expect(root().find('[data-kit-count]').text()).toBe('已齊套 1 台')
    // 換下一台：進度歸零
    expect(done('MAN-01')).toBe('false')
  })

  it('rejects unknown, over quantity and duplicate serialized accessories', async () => {
    const { events, api, root } = mountKit()
    api.scan('FAN-40')
    api.scan('MAN-01')
    api.scan('MAN-01')
    await nextTick()
    expect(root().find('[data-kit-message]').text()).toContain('說明書 已經夠了')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('說明書 已經夠了')
    expect(events).toEqual([['reject', 'unknown', 'FAN-40'], ['item', 'MAN-01'], ['reject', 'over', 'MAN-01']])
  })

  it('requires the unit serial first and refuses one already kitted', async () => {
    const prev: KitUnit = { id: 'p', serial: 'NB-0001', scans: [], at: T0 - 1000 }
    const { events, api, root } = mountKit({ requireSerial: true, serialPattern: 'NB-*' }, [prev])
    expect(root().attributes('data-phase')).toBe('serial')
    api.scan('MAN-01')
    api.scan('nb-0001')
    expect(events).toEqual([['reject', 'serial', 'MAN-01'], ['reject', 'serial', 'nb-0001']])
    api.scan('NB-0002')
    await nextTick()
    expect(root().attributes('data-phase')).toBe('items')
    expect(root().find('[data-kit-serial]').text()).toBe('NB-0002')
    for (const c of ['MAN-01', 'CBL-USB', 'CBL-USB', 'ADP65-9']) api.scan(c)
    await nextTick()
    expect(events.at(-1)).toEqual(['complete', 'NB-0002', 4])
    expect(root().attributes('data-phase')).toBe('serial')
    expect(root().find('[data-kit-unit="NB-0002"]').exists()).toBe(true)
  })

  it('restarts the current unit', async () => {
    const { api, root, done } = mountKit()
    api.scan('MAN-01')
    await nextTick()
    await root().find('[data-kit-reset]').trigger('click')
    expect(done('MAN-01')).toBe('false')
  })

  it('scans from the scanner listener', async () => {
    const { root } = mountKit()
    for (const ch of 'MAN-01') document.dispatchEvent(new KeyboardEvent('keydown', { key: ch }))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    await nextTick()
    expect(root().find('[data-kit-item="MAN-01"]').attributes('data-done')).toBe('true')
  })
})
