import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptCarrierBind from '@/components/library/ui/ChptCarrierBind.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { Carrier, CarrierBinding } from '@/components/library/shared/carrierBind'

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

const carriers: Carrier[] = [
  { id: 'FX-01', label: 'Fixture 1', capacity: 2 },
  { id: 'FX-02', capacity: 3 },
]
type Api = { scan: (c: string) => void; close: () => void; unbindSerial: (s: string) => CarrierBinding | null; unbindCarrier: (c: string) => CarrierBinding[] }

function mountCb(props: Record<string, unknown> = {}, initial: CarrierBinding[] = []) {
  const bindings = ref<CarrierBinding[]>(initial)
  const mode = ref((props.mode as string) ?? 'bind')
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptCarrierBind, {
          sound: false,
          carriers,
          operator: 'OP',
          ...props,
          mode: mode.value,
          modelValue: bindings.value,
          'onUpdate:modelValue': (v: CarrierBinding[]) => (bindings.value = v),
          onCarrier: (c: string) => events.push(['carrier', c]),
          onBind: (b: CarrierBinding, c: string) => events.push(['bind', c, b.serial]),
          onUnbind: (r: CarrierBinding[], c: string | null) => events.push(['unbind', c, r.map((x) => x.serial)]),
          onFull: (c: string) => events.push(['full', c]),
          onReject: (k: string, s: string, c: string) => events.push(['reject', k, s, c]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptCarrierBind).vm as unknown as Api
  const cur = () => wrapper!.find('[data-chpt-carrier-bind]').attributes('data-carrier')
  return { bindings, events, api, cur, mode }
}

const bound: CarrierBinding[] = [
  { id: 'a', carrier: 'FX-02', serial: 'S1', at: T0 - 2000 },
  { id: 'b', carrier: 'FX-02', serial: 'S2', at: T0 - 1000 },
]

describe('ChptCarrierBind', () => {
  it('scan carrier then serials; announces full', async () => {
    const { bindings, events, api, cur } = mountCb()
    api.scan('fx-01')
    await nextTick()
    expect(cur()).toBe('FX-01')
    expect(wrapper!.find('[data-carrier-name]').text()).toBe('Fixture 1')
    api.scan('S1')
    api.scan('S2')
    await nextTick()
    expect(events).toEqual([
      ['carrier', 'FX-01'],
      ['bind', 'FX-01', 'S1'],
      ['bind', 'FX-01', 'S2'],
      ['full', 'FX-01'],
    ])
    expect(bindings.value[0]).toMatchObject({ carrier: 'FX-01', serial: 'S1', at: T0, by: 'OP' })
    expect(wrapper!.find('[data-carrier-count]').text()).toBe('2 / 2')
    expect(wrapper!.find('[data-carrier-message]').text()).toContain('Fixture 1')
    api.scan('S3')
    expect(events.at(-1)).toEqual(['reject', 'full', 'S3', 'FX-01'])
    expect(wrapper!.find('[data-carrier-summary]').text()).toContain('2')
  })

  it('rejects duplicates and serials bound elsewhere', async () => {
    const { events, api } = mountCb({}, bound)
    api.scan('FX-01')
    api.scan('S1')
    api.scan('S9')
    api.scan('S9')
    expect(events.slice(1)).toEqual([
      ['reject', 'elsewhere', 'S1', 'FX-01'],
      ['bind', 'FX-01', 'S9'],
      ['reject', 'duplicate', 'S9', 'FX-01'],
    ])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('S9')
  })

  it('allowMove moves a serial from its old carrier', async () => {
    const { bindings, events, api } = mountCb({ allowMove: true }, bound)
    api.scan('FX-01')
    api.scan('S1')
    expect(events.slice(1)).toEqual([
      ['unbind', 'FX-02', ['S1']],
      ['bind', 'FX-01', 'S1'],
    ])
    expect(bindings.value.filter((b) => b.unboundAt === undefined).map((b) => `${b.carrier}:${b.serial}`)).toEqual(['FX-02:S2', 'FX-01:S1'])
  })

  it('allowMove still respects capacity', async () => {
    const full: CarrierBinding[] = [...bound, { id: 'c', carrier: 'FX-01', serial: 'X1', at: 1 }, { id: 'd', carrier: 'FX-01', serial: 'X2', at: 2 }]
    const { events, api } = mountCb({ allowMove: true }, full)
    api.scan('FX-01')
    api.scan('S1')
    expect(events.at(-1)).toEqual(['reject', 'full', 'S1', 'FX-01'])
  })

  it('remove button unbinds one serial; done closes the carrier', async () => {
    const { events, api, cur } = mountCb({}, bound)
    api.scan('FX-02')
    await nextTick()
    await wrapper!.find('[data-carrier-remove="S1"]').trigger('click')
    expect(events.at(-1)).toEqual(['unbind', 'FX-02', ['S1']])
    expect(wrapper!.findAll('[data-carrier-serial]')).toHaveLength(1)
    await wrapper!.find('[data-carrier-close]').trigger('click')
    expect(cur()).toBe('')
  })

  it('serial before carrier asks for a carrier', async () => {
    const { events, api } = mountCb()
    api.scan('S1')
    await nextTick()
    expect(events).toEqual([])
    expect(wrapper!.find('[data-carrier-message]').exists()).toBe(true)
  })

  it('unbind mode: carrier → confirm → unbind all; serial → unbind one', async () => {
    const { events, api, cur } = mountCb({ mode: 'unbind' }, [...bound, { id: 'c', carrier: 'FX-01', serial: 'S5', at: 1 }])
    api.scan('FX-02')
    await nextTick()
    expect(wrapper!.find('[data-carrier-confirm]').text()).toContain('2')
    await wrapper!.find('[data-carrier-unbind-all]').trigger('click')
    expect(events.at(-1)).toEqual(['unbind', 'FX-02', ['S1', 'S2']])
    expect(cur()).toBe('')
    api.scan('S5')
    expect(events.at(-1)).toEqual(['unbind', 'FX-01', ['S5']])
    api.scan('S5')
    await nextTick()
    expect(wrapper!.find('[data-carrier-message]').text()).toContain('S5')
    api.scan('FX-01')
    await nextTick()
    expect((wrapper!.find('[data-carrier-unbind-all]').element as HTMLButtonElement).disabled).toBe(true)
    expect(api.unbindCarrier('FX-01')).toEqual([])
  })

  it('switching mode closes the current carrier', async () => {
    const { api, cur, mode } = mountCb()
    api.scan('FX-01')
    await nextTick()
    expect(cur()).toBe('FX-01')
    mode.value = 'unbind'
    await nextTick()
    await nextTick()
    expect(cur()).toBe('')
    expect(wrapper!.find('[data-carrier-mode]').text()).toContain('解綁')
  })

  it('carrierPattern decides carriers; unlimited capacity shows a count', async () => {
    const { events, api, cur } = mountCb({ carriers: [], carrierPattern: 'TOTE-*' })
    api.scan('TOTE-7')
    api.scan('A1')
    api.scan('TOTE-8')
    await nextTick()
    expect(cur()).toBe('TOTE-8')
    api.scan('A2')
    await nextTick()
    expect(wrapper!.find('[data-carrier-count]').text()).toBe('1')
    expect(events.filter((e) => e[0] === 'bind')).toEqual([
      ['bind', 'TOTE-7', 'A1'],
      ['bind', 'TOTE-8', 'A2'],
    ])
  })

  it('with no carriers or pattern, the first scan is the carrier', async () => {
    const { events, api } = mountCb({ carriers: [], capacity: 5 })
    api.scan('ANY-1')
    api.scan('ANY-2')
    expect(events).toEqual([
      ['carrier', 'ANY-1'],
      ['bind', 'ANY-1', 'ANY-2'],
    ])
    await nextTick()
    expect(wrapper!.find('[data-carrier-count]').text()).toBe('1 / 5')
  })

  it('manual entry and the scan listener feed scan(); disabled ignores input', async () => {
    const a = mountCb()
    await wrapper!.find('[data-carrier-manual] input').setValue('FX-01')
    await wrapper!.find('form').trigger('submit')
    for (const ch of 'S-777') document.dispatchEvent(new KeyboardEvent('keydown', { key: ch }))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    await flushPromises()
    expect(a.events).toEqual([
      ['carrier', 'FX-01'],
      ['bind', 'FX-01', 'S-777'],
    ])
    wrapper!.unmount()
    const b = mountCb({ disabled: true }, bound)
    b.api.scan('FX-01')
    expect(b.api.unbindSerial('S1')).toBeNull()
    expect(b.api.unbindCarrier('FX-02')).toEqual([])
    expect(b.events).toEqual([])
    expect(wrapper!.find('form').exists()).toBe(false)
  })
})
