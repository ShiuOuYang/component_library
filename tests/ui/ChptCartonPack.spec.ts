import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptCartonPack from '@/components/library/ui/ChptCartonPack.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { Carton } from '@/components/library/shared/cartonPack'

const polite = () => document.querySelector<HTMLElement>('[data-chpt-announcer="polite"]')?.textContent ?? ''
const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

function mountPack(props: Record<string, unknown> = {}, initial: Carton[] = []) {
  const cartons = ref<Carton[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptCartonPack, {
          capacity: 3,
          sound: false,
          ...props,
          modelValue: cartons.value,
          'onUpdate:modelValue': (v: Carton[]) => (cartons.value = v),
          onAdd: (c: string, ct: Carton) => events.push(['add', c, ct.id]),
          onReject: (c: string, r: string, ct: Carton | null) => events.push(['reject', c, r, ct?.id ?? null]),
          onClose: (ct: Carton) => events.push(['close', ct.id, ct.units.length]),
          onPrint: (ct: Carton) => events.push(['print', ct.id]),
          onReopen: (ct: Carton) => events.push(['reopen', ct.id]),
          onRemove: (c: string, ct: Carton) => events.push(['remove', c, ct.id]),
          onComplete: (cs: Carton[]) => events.push(['complete', cs.length]),
        }),
    },
    { attachTo: document.body },
  )
  return { cartons, events }
}

async function scan(code: string) {
  for (const key of code) {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    await vi.advanceTimersByTimeAsync(5)
  }
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  await vi.advanceTimersByTimeAsync(0)
  await nextTick()
}

const currentId = () => wrapper!.get('[data-carton-current-id]').text()
const currentCount = () => wrapper!.get('[data-carton-current-count]').text().replace(/\s+/g, '')

describe('ChptCartonPack', () => {
  it('packs scans into cartons and closes full ones', async () => {
    const { cartons, events } = mountPack({ orderNo: 'SO-77', idPattern: '{parent}-C{nn}' })
    expect(currentId()).toBe('SO-77-C01')
    await scan('sn-0001')
    await scan('SN-0002')
    expect(currentCount()).toBe('2/3')
    expect(cartons.value[0].units).toEqual(['SN-0001', 'SN-0002'])
    await scan('SN-0003')
    expect(cartons.value[0]).toMatchObject({ id: 'SO-77-C01', closed: true })
    expect(events).toContainEqual(['close', 'SO-77-C01', 3])
    expect(currentId()).toBe('SO-77-C02')
    expect(wrapper!.findAll('[data-carton]').map((c) => c.attributes('data-carton'))).toEqual(['SO-77-C01'])
    vi.advanceTimersByTime(200)
    expect(polite()).toContain('SO-77-C01')
    await scan('SN-0004')
    expect(cartons.value[1]).toMatchObject({ id: 'SO-77-C02', units: ['SN-0004'], closed: false })
  })

  it('rejects duplicates (naming the carton) and bad formats', async () => {
    const { events } = mountPack({ pattern: /SN-\d{4}/ }, [{ id: 'C001', units: ['SN-0001', 'SN-0002', 'SN-0003'], closed: true }])
    await scan('SN-0002')
    expect(events).toEqual([['reject', 'SN-0002', 'duplicate', 'C001']])
    expect(wrapper!.get('[data-carton-message]').text()).toContain('C001')
    vi.advanceTimersByTime(200)
    expect(assertive()).toContain('SN-0002')
    await scan('XX-1')
    expect(events.at(-1)).toEqual(['reject', 'XX-1', 'pattern', null])
  })

  it('closes a partial carton manually and completes at total', async () => {
    const { cartons, events } = mountPack({ total: 4 })
    for (const c of ['A-01', 'A-02', 'A-03', 'A-04']) await scan(c)
    expect(events).toContainEqual(['complete', 2])
    expect(cartons.value[1].closed).toBe(false)
    await wrapper!.get('[data-carton-close]').trigger('click')
    expect(cartons.value[1]).toMatchObject({ closed: true, units: ['A-04'] })
    expect(events.at(-1)).toEqual(['close', 'C002', 1])
    expect(wrapper!.get('[data-carton="C002"]').text()).toContain('尾箱')
    await scan('A-05')
    expect(events.at(-1)).toEqual(['reject', 'A-05', 'complete', null])
    expect(wrapper!.get('[data-carton-total]').text()).toContain('4 / 4')
  })

  it('removes a unit from the open carton', async () => {
    const { cartons, events } = mountPack({}, [{ id: 'C001', units: ['A', 'B'], closed: false }])
    await wrapper!.findAll('[data-carton-remove-unit]')[0].trigger('click') // 最新的在上面
    expect(cartons.value[0].units).toEqual(['A'])
    expect(events).toEqual([['remove', 'B', 'C001']])
  })

  it('reopens a closed carton only when the open one is empty, and reprints', async () => {
    const { cartons, events } = mountPack({}, [
      { id: 'C001', units: ['A', 'B', 'C'], closed: true, closedAt: 1 },
      { id: 'C002', units: ['D'], closed: false },
    ])
    expect(wrapper!.get('[data-carton-reopen]').attributes('disabled')).toBeDefined()
    await wrapper!.get('[data-carton-reprint]').trigger('click')
    expect(events).toEqual([['print', 'C001']])
    await wrapper!.findAll('[data-carton-remove-unit]')[0].trigger('click')
    await wrapper!.get('[data-carton-reopen]').trigger('click')
    expect(cartons.value.map((c) => [c.id, c.closed])).toEqual([['C001', false]])
    expect(currentId()).toBe('C001')
    expect(events.at(-1)).toEqual(['reopen', 'C001'])
  })

  it('expands closed cartons and supports manual input', async () => {
    const { cartons } = mountPack({}, [{ id: 'C001', units: ['A', 'B', 'C'], closed: true }])
    await wrapper!.get('[data-carton-toggle]').trigger('click')
    expect(wrapper!.get('[data-carton="C001"]').text()).toContain('B')
    await wrapper!.get('[data-carton-manual] input').setValue('m-1')
    await wrapper!.get('[data-carton-manual]').element.closest('form')!.dispatchEvent(new Event('submit'))
    await nextTick()
    expect(cartons.value[1]).toMatchObject({ id: 'C002', units: ['M-1'] })
  })

  it('keeps every unit when add() is called several times in the same tick', async () => {
    const { cartons, events } = mountPack()
    const vm = wrapper!.findComponent(ChptCartonPack).vm as unknown as { add: (c: string) => boolean }
    for (let i = 1; i <= 7; i++) vm.add(`SN-${i}`)
    expect(vm.add('SN-3')).toBe(false)
    await nextTick()
    expect(cartons.value.map((c) => [c.id, c.units.length, c.closed])).toEqual([
      ['C001', 3, true],
      ['C002', 3, true],
      ['C003', 1, false],
    ])
    expect(events.filter((e) => e[0] === 'close')).toHaveLength(2)
    expect(events).toContainEqual(['reject', 'SN-3', 'duplicate', 'C001'])
    // parent replaces the list (e.g. new order) → component follows it
    cartons.value = []
    await nextTick()
    expect(currentId()).toBe('C001')
  })

  it('ignores scans when disabled', async () => {
    const { events } = mountPack({ disabled: true })
    await scan('SN-1')
    expect(events).toEqual([])
    expect(wrapper!.find('[data-carton-manual]').exists()).toBe(false)
  })
})
