import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptShipmentCheck from '@/components/library/ui/ChptShipmentCheck.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { ShipmentLine, ShipmentScan } from '@/components/library/shared/shipmentCheck'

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

const lines: ShipmentLine[] = [
  { part: 'A-100', name: 'Bracket', qty: 100, unit: 'pcs' },
  { part: 'B-200', qty: 50 },
]
type Api = { scan: (c: string) => ShipmentScan | null; remove: (id: string) => ShipmentScan | null }

function mountSc(props: Record<string, unknown> = {}, initial: ShipmentScan[] = []) {
  const scans = ref<ShipmentScan[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptShipmentCheck, {
          sound: false,
          lines,
          operator: 'OP',
          ...props,
          modelValue: scans.value,
          'onUpdate:modelValue': (v: ShipmentScan[]) => (scans.value = v),
          onScan: (s: ShipmentScan) => events.push(['scan', s.carton, s.qty]),
          onReject: (k: string, c: string) => events.push(['reject', k, c]),
          onRemove: (s: ShipmentScan) => events.push(['remove', s.carton]),
          onComplete: () => events.push(['complete']),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptShipmentCheck).vm as unknown as Api
  const status = (p: string) => wrapper!.find(`[data-ship-line="${p}"]`).attributes('data-status')
  return { scans, events, api, status }
}

describe('ChptShipmentCheck', () => {
  it('accumulates cartons per line and completes once', async () => {
    const { scans, events, api, status } = mountSc()
    api.scan('C1|a-100|60')
    await nextTick()
    expect(status('A-100')).toBe('partial')
    expect(scans.value[0]).toMatchObject({ carton: 'C1', part: 'A-100', qty: 60, at: T0, by: 'OP' })
    expect(wrapper!.find('[data-ship-message]').text()).toContain('60 / 100')
    api.scan('C2|A-100|40')
    api.scan('C3|B-200|50')
    await nextTick()
    expect(status('A-100')).toBe('done')
    expect(events).toEqual([['scan', 'C1', 60], ['scan', 'C2', 40], ['scan', 'C3', 50], ['complete']])
    expect(wrapper!.find('[data-chpt-shipment-check]').attributes('data-complete')).toBe('true')
    expect(wrapper!.find('[data-ship-summary]').text()).toContain('可以出貨')
    expect(wrapper!.find('[data-ship-total]').text()).toBe('150 / 150')
    expect(wrapper!.find('[data-ship-line="A-100"]').text()).toContain('2 箱')
    expect(wrapper!.findAll('[data-ship-carton]')).toHaveLength(3)
  })

  it('rejects unreadable, wrong part, duplicate carton and over quantity', async () => {
    const { events, api } = mountSc({}, [{ id: 'x', carton: 'C1', part: 'A-100', qty: 90, at: T0 - 1000 }])
    api.scan('junk')
    api.scan('C9|Z-999|5')
    api.scan('c1|B-200|5')
    api.scan('C2|A-100|20')
    await nextTick()
    expect(events).toEqual([
      ['reject', 'unreadable', 'junk'],
      ['reject', 'part', 'C9|Z-999|5'],
      ['reject', 'duplicate', 'c1|B-200|5'],
      ['reject', 'over', 'C2|A-100|20'],
    ])
    expect(wrapper!.find('[data-ship-message]').text()).toContain('10')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('A-100')
  })

  it('allowOver lets a line go over and shows it', async () => {
    const { events, api, status } = mountSc({ allowOver: true })
    api.scan('C1|B-200|60')
    await nextTick()
    expect(events).toEqual([['scan', 'C1', 60]])
    expect(status('B-200')).toBe('over')
  })

  it('remove undoes a carton; flash fades', async () => {
    const { scans, events, api } = mountSc()
    api.scan('C1|A-100|10')
    await nextTick()
    await wrapper!.find('[data-ship-remove="C1"]').trigger('click')
    expect(events.at(-1)).toEqual(['remove', 'C1'])
    expect(scans.value).toEqual([])
    expect(api.remove('nope')).toBeNull()
    await nextTick()
    expect(wrapper!.find('[data-ship-cartons]').exists()).toBe(false)
    await vi.advanceTimersByTimeAsync(5000)
    expect(wrapper!.find('[data-ship-message]').exists()).toBe(false)
  })

  it('custom parse', async () => {
    const parse = (c: string) => {
      const m = /^(\w+):(\S+)x(\d+)$/.exec(c)
      return m ? { carton: m[1]!, part: m[2]!, qty: Number(m[3]) } : null
    }
    const { events, api } = mountSc({ parse })
    api.scan('K7:B-200x5')
    expect(events).toEqual([['scan', 'K7', 5]])
  })

  it('manual entry and scan listener; disabled ignores input', async () => {
    const a = mountSc()
    await wrapper!.find('[data-ship-manual] input').setValue('C1|A-100|1')
    await wrapper!.find('form').trigger('submit')
    for (const ch of 'C2|A-100|2') document.dispatchEvent(new KeyboardEvent('keydown', { key: ch }))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    await flushPromises()
    expect(a.events).toEqual([
      ['scan', 'C1', 1],
      ['scan', 'C2', 2],
    ])
    wrapper!.unmount()
    const b = mountSc({ disabled: true }, [{ id: 'x', carton: 'C1', part: 'A-100', qty: 1, at: T0 }])
    expect(b.api.scan('C2|A-100|1')).toBeNull()
    expect(b.api.remove('x')).toBeNull()
    expect(wrapper!.find('form').exists()).toBe(false)
    expect(wrapper!.find('[data-ship-remove]').exists()).toBe(false)
  })
})
