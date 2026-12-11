import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptMaterialReturn from '@/components/library/ui/ChptMaterialReturn.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { MaterialItem, MaterialReturn } from '@/components/library/shared/materialReturn'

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

type Api = {
  scan: (c: string) => Promise<void>
  submit: (i?: { qty?: number; reason?: string; note?: string }) => MaterialReturn | null
  cancel: () => void
}

function mountMr(props: Record<string, unknown> = {}, initial: MaterialReturn[] = []) {
  const records = ref<MaterialReturn[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptMaterialReturn, {
          sound: false,
          operator: 'OP',
          ...props,
          modelValue: records.value,
          'onUpdate:modelValue': (v: MaterialReturn[]) => (records.value = v),
          onReturn: (rec: MaterialReturn, it: MaterialItem) => events.push(['return', it.id, rec.returnQty, rec.destination]),
          onReject: (k: string, c: string) => events.push(['reject', k, c]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptMaterialReturn).vm as unknown as Api
  const phase = () => wrapper!.find('[data-chpt-material-return]').attributes('data-phase')
  return { records, events, api, phase }
}

async function setQty(v: string) {
  const input = wrapper!.find('[data-return-qty] input')
  await input.setValue(v)
  await input.trigger('blur')
}

describe('ChptMaterialReturn', () => {
  it('scan label → qty → reason → confirm (back to stock)', async () => {
    const { records, events, api, phase } = mountMr()
    await api.scan('RL-1|CAP-10U|L7|4000')
    await nextTick()
    expect(phase()).toBe('form')
    expect(wrapper!.find('[data-return-issued]').text()).toContain('4000')
    const confirm = () => wrapper!.find('[data-return-confirm]').element as HTMLButtonElement
    expect(confirm().disabled).toBe(true)
    await setQty('1500')
    expect(wrapper!.find('[data-return-used]').text()).toContain('2500')
    await wrapper!.find('[data-return-reason="excess"]').trigger('click')
    expect(wrapper!.find('[data-return-destination]').text()).toContain('退回庫存')
    expect(confirm().disabled).toBe(false)
    await wrapper!.find('[data-return-confirm]').trigger('click')
    expect(events).toEqual([['return', 'RL-1', 1500, 'stock']])
    expect(records.value[0]).toMatchObject({ item: 'RL-1', part: 'CAP-10U', lot: 'L7', issuedQty: 4000, returnQty: 1500, usedQty: 2500, reason: 'excess', at: T0, by: 'OP' })
    await nextTick()
    expect(phase()).toBe('done')
    expect(wrapper!.find('[data-return-done]').text()).toContain('1500')
    expect(wrapper!.findAll('[data-return-row]')).toHaveLength(1)
    expect(wrapper!.find('[data-return-summary]').text()).toContain('1')
  })

  it('defective goes to quarantine and needs a note', async () => {
    const { records, api } = mountMr()
    await api.scan('RL-2|RES-1K|L1|100')
    await nextTick()
    await wrapper!.find('[data-return-all]').trigger('click')
    await wrapper!.find('[data-return-reason="defective"]').trigger('click')
    expect(wrapper!.find('[data-return-destination]').text()).toContain('隔離')
    expect((wrapper!.find('[data-return-confirm]').element as HTMLButtonElement).disabled).toBe(true)
    await wrapper!.find('[data-return-note] input').setValue(' bent leads ')
    await wrapper!.find('[data-return-confirm]').trigger('click')
    expect(records.value[0]).toMatchObject({ returnQty: 100, usedQty: 0, destination: 'quarantine', note: 'bent leads' })
    await nextTick()
    expect(wrapper!.find('[data-return-row]').attributes('data-destination')).toBe('quarantine')
  })

  it('quantity errors: zero and over issued', async () => {
    const { api } = mountMr()
    await api.scan('RL-3|X|L|50')
    await nextTick()
    await setQty('0')
    expect(wrapper!.find('[data-return-qty-error]').text()).toContain('0')
    expect(api.submit({ reason: 'excess' })).toBeNull()
    expect(api.submit({ qty: 60, reason: 'excess' })).toBeNull()
    await nextTick()
    expect(wrapper!.find('[data-return-qty-error]').text()).toContain('50')
    expect(api.submit({ qty: 20 })?.returnQty).toBe(20)
  })

  it('rejects unknown labels and items already returned', async () => {
    const prev: MaterialReturn[] = [{ id: 'p', item: 'RL-9', part: 'X', issuedQty: 10, returnQty: 5, usedQty: 5, reason: 'excess', destination: 'stock', at: T0 - 3600_000 }]
    const { events, api, phase } = mountMr({}, prev)
    await api.scan('RL-8|X')
    await api.scan('rl-9|X|L|10')
    await nextTick()
    expect(phase()).toBe('idle')
    expect(events).toEqual([
      ['reject', 'unknown', 'RL-8|X'],
      ['reject', 'returned', 'rl-9|X|L|10'],
    ])
    expect(wrapper!.find('[data-return-message]').text()).toContain('08:00')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('RL-9')
  })

  it('custom lookup and reasons; lookup errors count as unknown', async () => {
    const lookup = vi.fn(async (code: string) => (code === 'BAG-1' ? { id: 'BAG-1', part: 'RESIN', name: 'Resin A', issuedQty: 25, unit: 'kg' } : null))
    const { records, events, api, phase } = mountMr({ lookup, reasons: [{ id: 'left', label: 'Left over' }] })
    const p = api.scan('BAG-1')
    await nextTick()
    expect(phase()).toBe('looking')
    await p
    await nextTick()
    expect(wrapper!.find('[data-return-item]').text()).toBe('Resin A')
    expect(api.submit({ qty: 2.5, reason: 'left' })).not.toBeNull()
    expect(records.value[0]).toMatchObject({ unit: 'kg', usedQty: 22.5 })
    await nextTick()
    expect(wrapper!.find('[data-return-row]').text()).toContain('Left over')
    await api.scan('BAG-2')
    expect(events.at(-1)).toEqual(['reject', 'unknown', 'BAG-2'])

    wrapper!.unmount()
    const b = mountMr({ lookup: () => Promise.reject(new Error('down')) })
    await b.api.scan('X')
    expect(b.events).toEqual([['reject', 'unknown', 'X']])
  })

  it('cancel returns to idle and drops a pending lookup', async () => {
    let resolve!: (i: MaterialItem) => void
    const { api, phase } = mountMr({ lookup: () => new Promise<MaterialItem>((r) => (resolve = r)) })
    const p = api.scan('A')
    api.cancel()
    resolve({ id: 'A', part: 'P', issuedQty: 1 })
    await p
    await nextTick()
    expect(phase()).toBe('idle')
    void api.scan('B')
    await nextTick()
    expect(phase()).toBe('looking')
  })

  it('cancel button in the form; scans are ignored while the form is open', async () => {
    const { api, phase } = mountMr()
    await api.scan('RL-1|P|L|5')
    await api.scan('RL-2|P|L|5')
    await nextTick()
    expect(wrapper!.find('[data-return-item]').text()).toBe('P')
    expect(wrapper!.text()).toContain('RL-1')
    await wrapper!.find('[data-return-cancel]').trigger('click')
    expect(phase()).toBe('idle')
  })

  it('manual entry and scan listener; disabled ignores input', async () => {
    const a = mountMr()
    await wrapper!.find('[data-return-manual] input').setValue('RL-5|P|L|5')
    await wrapper!.find('form').trigger('submit')
    await flushPromises()
    expect(a.phase()).toBe('form')
    a.api.cancel()
    for (const ch of 'RL-6|P|L|5') document.dispatchEvent(new KeyboardEvent('keydown', { key: ch }))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    await flushPromises()
    expect(a.phase()).toBe('form')
    wrapper!.unmount()
    const b = mountMr({ disabled: true })
    await b.api.scan('RL-7|P|L|5')
    expect(b.phase()).toBe('idle')
    expect(b.api.submit({ qty: 1, reason: 'excess' })).toBeNull()
    expect(wrapper!.find('[data-return-list]').text()).toContain('今天還沒有退料')
  })
})
