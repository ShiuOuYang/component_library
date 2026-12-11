import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptPalletBuild from '@/components/library/ui/ChptPalletBuild.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { PalletCarton, PalletSummary } from '@/components/library/shared/palletBuild'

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

const db: Record<string, PalletCarton> = {}
for (let i = 1; i <= 6; i++) db[`C${i}`] = { carton: `C${i}`, order: 'SO-1', dest: 'TPE', part: 'P-A', qty: 10, weight: 10 }
db.X1 = { carton: 'X1', order: 'SO-2', dest: 'TPE', part: 'P-A', qty: 10, weight: 10 }
db.H1 = { carton: 'H1', order: 'SO-1', dest: 'TPE', part: 'P-A', qty: 10, weight: 40 }

type Api = { scan: (c: string) => Promise<PalletCarton | null>; close: () => { palletId: string; summary: PalletSummary } | null; remove: (c: string) => PalletCarton | null }

function mountPallet(props: Record<string, unknown> = {}) {
  const cartons = ref<PalletCarton[]>([])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptPalletBuild, {
          sound: false,
          perLayer: 2,
          layers: 2,
          palletId: 'PL-001',
          lookup: (code: string) => Promise.resolve(db[code] ?? null),
          ...props,
          modelValue: cartons.value,
          'onUpdate:modelValue': (v: PalletCarton[]) => (cartons.value = v),
          onAdd: (x: PalletCarton) => events.push(['add', x.carton]),
          onRemove: (x: PalletCarton) => events.push(['remove', x.carton]),
          onLayer: (n: number) => events.push(['layer', n]),
          onReject: (k: string, code: string) => events.push(['reject', k, code]),
          onClose: (r: { palletId: string; cartons: PalletCarton[] }) => events.push(['close', r.palletId, r.cartons.length]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptPalletBuild).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-pallet-build]')
  return { cartons, events, api, root }
}

describe('ChptPalletBuild', () => {
  it('stacks cartons layer by layer until full, then closes', async () => {
    const { cartons, events, api, root } = mountPallet()
    await api.scan('C1')
    await api.scan('C2')
    await nextTick()
    expect(events).toEqual([['add', 'C1'], ['add', 'C2'], ['layer', 1]])
    expect(root().find('[data-pallet-row="2"]').attributes('data-current')).toBe('true')
    expect(root().find('[data-pallet-cell="C2"]').exists()).toBe(true)
    await api.scan('C3')
    await api.scan('C4')
    await nextTick()
    expect(root().attributes('data-full')).toBe('true')
    expect(root().find('[data-pallet-message]').text()).toContain('4')
    await api.scan('C5')
    expect(events[events.length - 1]).toEqual(['reject', 'full', 'C5'])
    await root().find('[data-pallet-close]').trigger('click')
    expect(events[events.length - 1]).toEqual(['close', 'PL-001', 4])
    expect(cartons.value).toEqual([])
  })

  it('rejects unknown, duplicate, other-order and overweight cartons', async () => {
    const { events, api, root } = mountPallet({ maxWeight: 50, tare: 15 })
    await api.scan('NOPE')
    await api.scan('C1')
    await api.scan('C1')
    await api.scan('X1')
    await api.scan('H1')
    expect(events).toEqual([
      ['reject', 'notFound', 'NOPE'],
      ['add', 'C1'],
      ['reject', 'duplicate', 'C1'],
      ['reject', 'order', 'X1'],
      ['reject', 'weight', 'H1'],
    ])
    await nextTick()
    expect(root().find('[data-pallet-weight]').text()).toContain('25')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('H1')
  })

  it('removes cartons and blocks a partial close when not allowed', async () => {
    const { cartons, events, api, root } = mountPallet({ allowPartial: false })
    await api.scan('C1')
    await api.scan('C2')
    await nextTick()
    expect(api.close()).toBeNull()
    expect(root().find('[data-pallet-close]').attributes('disabled')).toBeDefined()
    await root().find('[data-pallet-undo]').trigger('click')
    expect(cartons.value.map((c) => c.carton)).toEqual(['C1'])
    await root().find('[data-pallet-remove="C1"]').trigger('click')
    expect(cartons.value).toEqual([])
    expect(events.slice(-2)).toEqual([['remove', 'C2'], ['remove', 'C1']])
  })

  it('ignores a stale lookup and works from the manual input', async () => {
    let resolveSlow: (v: PalletCarton | null) => void = () => {}
    const lookup = (code: string) => (code === 'SLOW' ? new Promise<PalletCarton | null>((r) => (resolveSlow = r)) : Promise.resolve(db[code] ?? null))
    const { cartons, api, root } = mountPallet({ lookup })
    const slow = api.scan('SLOW')
    await nextTick()
    expect(root().find('[data-pallet-busy]').exists()).toBe(true)
    await root().find('[data-pallet-manual] input').setValue('C1')
    await root().find('form').trigger('submit')
    await flushPromises()
    resolveSlow(db.C2!)
    expect(await slow).toBeNull()
    expect(cartons.value.map((c) => c.carton)).toEqual(['C1'])
  })
})
