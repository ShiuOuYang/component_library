import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptRmaReceive from '@/components/library/ui/ChptRmaReceive.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { RmaOrder, RmaReceipt } from '@/components/library/shared/rmaReceive'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 11, 10, 30, 0))
  localStorage.clear()
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

const order: RmaOrder = {
  rma: 'RMA-2612-01',
  customer: 'ACME',
  lines: [
    { serial: 'SN-001', part: 'PSU-650', shippedAt: '2026-03-01' },
    { serial: 'SN-002', part: 'PSU-650', shippedAt: '2025-06-01' },
    { part: 'FAN-80', qty: 1 },
  ],
}
const symptoms = [
  { code: 'NOPWR', label: '無法開機' },
  { code: 'NOISE', label: '異音' },
]
type Api = { scan: (c: string) => RmaReceipt | null; chooseSymptom: (c: string) => RmaReceipt | null; acceptUnexpected: () => RmaReceipt | null; cancel: () => void }

function mountRma(props: Record<string, unknown> = {}) {
  const receipts = ref<RmaReceipt[]>([])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptRmaReceive, {
          sound: false,
          order,
          operator: 'OP',
          ...props,
          modelValue: receipts.value,
          'onUpdate:modelValue': (v: RmaReceipt[]) => (receipts.value = v),
          onReceive: (r: RmaReceipt) => events.push(['receive', r.code, r.warranty, r.symptom ?? null, r.unexpected ?? false]),
          onReject: (k: string, c: string) => events.push(['reject', k, c]),
          onComplete: (rs: RmaReceipt[]) => events.push(['complete', rs.length]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptRmaReceive).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-rma-receive]')
  return { receipts, events, api, root }
}

describe('ChptRmaReceive', () => {
  it('receives each line, asking for the symptom, and completes', async () => {
    const { receipts, events, api, root } = mountRma({ symptoms })
    api.scan('sn-001')
    await nextTick()
    expect(root().attributes('data-phase')).toBe('symptom')
    expect(root().find('[data-rma-warranty]').text()).toBe('保固內')
    await root().find('[data-reason-code="NOPWR"]').trigger('click')
    expect(receipts.value[0]).toMatchObject({ code: 'sn-001', serial: 'SN-001', part: 'PSU-650', symptom: 'NOPWR', warranty: 'in', by: 'OP' })
    api.scan('SN-002')
    await nextTick()
    expect(root().find('[data-rma-warranty]').text()).toBe('已過保')
    api.chooseSymptom('NOISE')
    api.scan('FAN-80')
    api.chooseSymptom('NOISE')
    await nextTick()
    expect(events).toEqual([
      ['receive', 'sn-001', 'in', 'NOPWR', false],
      ['receive', 'SN-002', 'out', 'NOISE', false],
      ['receive', 'FAN-80', 'unknown', 'NOISE', false],
      ['complete', 3],
    ])
    expect(root().attributes('data-complete')).toBe('true')
    expect(root().find('[data-rma-count]').text()).toContain('3 / 3')
    expect(root().find('[data-rma-receipt="FAN-80"]').text()).toContain('10:30')
  })

  it('rejects duplicates and extra units without symptoms', async () => {
    const { events, api } = mountRma()
    api.scan('SN-001')
    api.scan('SN-001')
    api.scan('FAN-80')
    api.scan('FAN-80')
    expect(events).toEqual([
      ['receive', 'SN-001', 'in', null, false],
      ['reject', 'duplicate', 'SN-001'],
      ['receive', 'FAN-80', 'unknown', null, false],
      ['reject', 'over', 'FAN-80'],
    ])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('FAN-80')
  })

  it('asks before receiving an item that is not on the RMA', async () => {
    const { receipts, events, api, root } = mountRma({ symptoms })
    api.scan('SN-999')
    await nextTick()
    expect(root().attributes('data-phase')).toBe('unexpected')
    expect(root().find('[data-rma-panel]').attributes('data-tone')).toBe('warning')
    await root().find('[data-rma-cancel]').trigger('click')
    expect(receipts.value).toEqual([])
    api.scan('SN-999')
    await nextTick()
    await root().find('[data-rma-accept]').trigger('click')
    expect(events).toEqual([['receive', 'SN-999', 'unknown', null, true]])
    await nextTick()
    expect(root().find('[data-rma-unexpected-count]').exists()).toBe(true)
    expect(root().find('[data-rma-count]').text()).toContain('0 / 3')
  })

  it('rejects items not on the RMA when unexpected items are not allowed, and respects disabled', async () => {
    const { events, api } = mountRma({ allowUnexpected: false })
    api.scan('SN-999')
    expect(events).toEqual([['reject', 'notOnRma', 'SN-999']])
    wrapper!.unmount()
    const d = mountRma({ disabled: true })
    expect(d.api.scan('SN-001')).toBeNull()
    expect(d.root().find('form').exists()).toBe(false)
  })
})
