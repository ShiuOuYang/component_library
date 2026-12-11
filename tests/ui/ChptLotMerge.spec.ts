import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptLotMerge from '@/components/library/ui/ChptLotMerge.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { MergedLot, MergeLot } from '@/components/library/shared/lotMerge'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

let wrapper: VueWrapper | null = null
beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

const db: Record<string, MergeLot> = {
  L1: { lot: 'L1', part: 'P-1', qty: 120, date: '2026-12-01', expiry: '2027-06-01' },
  L2: { lot: 'L2', part: 'P-1', qty: 80, date: '2026-12-05', expiry: '2027-05-20' },
  L3: { lot: 'L3', part: 'P-1', qty: 50, date: '2026-12-20' },
  L4: { lot: 'L4', part: 'P-2', qty: 10 },
  L5: { lot: 'L5', part: 'P-1', qty: 10, held: true },
}
type Api = { scan: (c: string) => Promise<MergeLot | null>; remove: (l: string) => MergeLot | null; merge: () => MergedLot | null; clear: () => void }

function mountLm(props: Record<string, unknown> = {}) {
  const lots = ref<MergeLot[]>([])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptLotMerge, {
          sound: false,
          lookup: (c: string) => db[c.toUpperCase()] ?? null,
          unit: 'pcs',
          ...props,
          modelValue: lots.value,
          'onUpdate:modelValue': (v: MergeLot[]) => (lots.value = v),
          onAdd: (l: MergeLot) => events.push(['add', l.lot]),
          onRemove: (l: MergeLot) => events.push(['remove', l.lot]),
          onReject: (k: string, c: string) => events.push(['reject', k, c]),
          onMerge: (r: MergedLot) => events.push(['merge', r]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptLotMerge).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-lot-merge]')
  return { lots, events, api, root }
}

describe('ChptLotMerge', () => {
  it('adds lots, previews the merge and merges with sources', async () => {
    const { lots, events, api, root } = mountLm()
    await api.scan('L1')
    await nextTick()
    expect(root().find('[data-merge-result]').exists()).toBe(false)
    await api.scan('l2')
    await nextTick()
    expect(root().find('[data-merge-total]').text()).toBe('2 批，共 200 pcs')
    expect(root().find('[data-merge-span]').text()).toContain('日期相差 4 天')
    expect(root().find('[data-merge-new-lot]').text()).toBe('L1-M')
    expect(root().find('[data-merge-date]').text()).toBe('2026-12-01')
    expect(root().find('[data-merge-expiry]').text()).toBe('2027-05-20')
    await root().find('[data-merge-confirm]').trigger('click')
    expect(lots.value).toEqual([])
    expect(events.at(-1)).toEqual(['merge', { lot: 'L1-M', part: 'P-1', qty: 200, date: '2026-12-01', expiry: '2027-05-20', sources: [{ lot: 'L1', qty: 120 }, { lot: 'L2', qty: 80 }] }])
    expect(root().find('[data-merge-message]').text()).toContain('已合併 2 批為 L1-M')
  })

  it('rejects unknown, duplicate, held, wrong part, date span and over quantity', async () => {
    const { events, api, root } = mountLm({ maxSpanDays: 7, maxQty: 180 })
    await api.scan('NOPE')
    await api.scan('L1')
    await api.scan('L1')
    await api.scan('L5')
    await api.scan('L4')
    await api.scan('L3')
    await api.scan('L2')
    await nextTick()
    expect(root().find('[data-merge-message]').text()).toContain('超過總量上限（還可加 60）')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('超過總量上限')
    expect(events.filter((e) => e[0] === 'reject').map((e) => e[1])).toEqual(['notFound', 'duplicate', 'held', 'part', 'span', 'qty'])
  })

  it('uses a custom merge id and removes a source', async () => {
    const { lots, events, api, root } = mountLm({ mergeId: (ls: MergeLot[]) => `MG-${ls.length}` })
    await api.scan('L1')
    await api.scan('L2')
    await nextTick()
    expect(root().find('[data-merge-new-lot]').text()).toBe('MG-2')
    await root().find('[data-merge-remove="L1"]').trigger('click')
    expect(lots.value.map((l) => l.lot)).toEqual(['L2'])
    expect(events).toContainEqual(['remove', 'L1'])
    expect(api.merge()).toBeNull()
  })

  it('waits for an async lookup and ignores a stale answer after clear', async () => {
    let resolve!: (l: MergeLot | null) => void
    const { lots, api, root } = mountLm({ lookup: () => new Promise<MergeLot | null>((r) => (resolve = r)) })
    const p = api.scan('L1')
    await nextTick()
    expect(root().find('[data-merge-busy]').exists()).toBe(true)
    resolve(db.L1!)
    await p
    await flushPromises()
    expect(lots.value.map((l) => l.lot)).toEqual(['L1'])
    const p2 = api.scan('L2')
    await nextTick()
    api.clear()
    resolve(db.L2!)
    expect(await p2).toBeNull()
    expect(lots.value).toEqual([])
    expect(root().find('[data-merge-busy]').exists()).toBe(false)
  })
})
