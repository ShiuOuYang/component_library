import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptChemStorage from '@/components/library/ui/ChptChemStorage.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { ChemCabinet, ChemStock, Chemical } from '@/components/library/shared/chemStorage'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const START = new Date(2026, 11, 12, 9, 15).getTime()

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(START)
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

const catalog: Chemical[] = [
  { id: 'IPA', name: '異丙醇', classes: ['flammable'], volume: 4 },
  { id: 'H2O2', name: '過氧化氫', classes: ['oxidizer'], volume: 1 },
  { id: 'HCL', name: '鹽酸', classes: ['acid'], volume: 2.5 },
  { id: 'NAOH', name: '氫氧化鈉', classes: ['base'], volume: 2 },
]
const cabinets: ChemCabinet[] = [
  { id: 'F1', name: '易燃品櫃', allow: ['flammable'], capacity: 20 },
  { id: 'C1', name: '酸鹼櫃 A', capacity: 10 },
  { id: 'C2', name: '酸鹼櫃 B', capacity: 10 },
]
type Api = { scan: (c: string) => Chemical | null; confirm: (v?: { cabinet?: string; qty?: number; mode?: 'store' | 'take' }) => ChemStock | null; cancel: () => void }

function mountIt(props: Record<string, unknown> = {}, initial: ChemStock[] = []) {
  const stock = ref<ChemStock[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptChemStorage, {
          catalog,
          cabinets,
          operator: 'EHS1',
          sound: false,
          ...props,
          modelValue: stock.value,
          'onUpdate:modelValue': (v: ChemStock[]) => (stock.value = v),
          onStore: (e: ChemStock) => events.push(['store', e.chemical, e.cabinet, e.qty]),
          onTake: (e: ChemStock) => events.push(['take', e.chemical, e.cabinet, e.qty]),
          onReject: (k: string, c: string) => events.push(['reject', k, c]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptChemStorage).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-chem-storage]')
  return { stock, events, api, root }
}

const naoh: ChemStock = { id: 'CS-261211-001', chemical: 'NAOH', cabinet: 'C1', qty: 2, at: START - 86_400_000 }

describe('ChptChemStorage', () => {
  it('stores a chemical in a suggested cabinet', async () => {
    const { stock, events, root } = mountIt({}, [naoh])
    await root().find('[data-cs-manual] input').setValue('hcl')
    await root().find('[data-cs-manual]').element.closest('form')!.dispatchEvent(new Event('submit'))
    await nextTick()
    expect(root().find('[data-cs-message]').text()).toContain('鹽酸（HCL）：選擇儲櫃與數量')
    const suggested = root().findAll('[data-cs-suggest-id]').map((b) => b.attributes('data-cs-suggest-id'))
    expect(suggested).toEqual(['C2'])
    expect((root().find('[data-cs-cabinet] select').element as HTMLSelectElement).value).toBe('C2')
    await root().find('[data-cs-cabinet] select').setValue('C1')
    expect(root().find('[data-cs-live-issue]').text()).toBe('不可放入 酸鹼櫃 A：酸與氫氧化鈉（鹼）不相容')
    await root().find('[data-cs-suggest-id="C2"]').trigger('click')
    expect(root().find('[data-cs-live-issue]').exists()).toBe(false)
    await root().find('[data-cs-confirm]').trigger('click')
    expect(stock.value[1]).toEqual({ id: 'CS-261212-001', chemical: 'HCL', cabinet: 'C2', qty: 1, at: START, by: 'EHS1' })
    expect(root().find('[data-cs-item="C2:HCL"]').text()).toContain('鹽酸')
    expect(root().find('[data-cs-load="C2"]').text()).toBe('2.5 / 10 L')
    expect(root().attributes('data-phase')).toBe('scan')
    expect(events).toEqual([['store', 'HCL', 'C2', 1]])
  })

  it('blocks incompatible, not-allowed and over-capacity placements', async () => {
    const { stock, events, api } = mountIt({}, [naoh])
    api.scan('HCL')
    expect(api.confirm({ cabinet: 'C1' })).toBeNull()
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('不可放入 酸鹼櫃 A：酸與氫氧化鈉（鹼）不相容')
    expect(api.confirm({ cabinet: 'F1' })).toBeNull()
    expect(api.confirm({ cabinet: 'C2', qty: 5 })).toBeNull()
    expect(api.confirm({ cabinet: '' , qty: 1 })).toBeNull()
    expect(stock.value).toHaveLength(1)
    expect(events).toEqual([
      ['reject', 'incompatible', 'HCL'],
      ['reject', 'notAllowed', 'HCL'],
      ['reject', 'overCapacity', 'HCL'],
      ['reject', 'noCabinet', 'HCL'],
    ])
  })

  it('takes chemicals out and frees the cabinet', async () => {
    const { stock, events, api, root } = mountIt({}, [naoh])
    api.scan('NAOH')
    expect(api.confirm({ mode: 'take', cabinet: 'C1', qty: 3 })).toBeNull()
    api.confirm({ qty: 2 })
    await nextTick()
    expect(stock.value[1].qty).toBe(-2)
    expect(root().find('[data-cs-item="C1:NAOH"]').exists()).toBe(false)
    expect(root().find('[data-cs-load="C1"]').text()).toBe('0 / 10 L')
    api.scan('HCL')
    expect(api.confirm({ cabinet: 'C1' })?.cabinet).toBe('C1')
    expect(events).toEqual([
      ['reject', 'notStored', 'NAOH'],
      ['take', 'NAOH', 'C1', -2],
      ['store', 'HCL', 'C1', 1],
    ])
  })

  it('rejects unknown codes and cancels', async () => {
    const { events, api, root } = mountIt()
    expect(api.scan('ZZZ')).toBeNull()
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('ZZZ 不是已登記的化學品')
    api.scan('IPA')
    await nextTick()
    expect(root().attributes('data-phase')).toBe('place')
    await root().find('[data-cs-cancel]').trigger('click')
    expect(root().attributes('data-phase')).toBe('scan')
    expect(events).toEqual([['reject', 'unknownChem', 'ZZZ']])
  })

  it('does nothing when disabled', async () => {
    const { events, api, root } = mountIt({ disabled: true }, [naoh])
    expect(api.scan('HCL')).toBeNull()
    expect(root().find('[data-cs-manual]').exists()).toBe(false)
    expect(root().find('[data-cs-item="C1:NAOH"]').exists()).toBe(true)
    expect(events).toEqual([])
  })
})
