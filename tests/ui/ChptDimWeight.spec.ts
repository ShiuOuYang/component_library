import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptDimWeight from '@/components/library/ui/ChptDimWeight.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { DimCarrier, DimPackage, DimSize } from '@/components/library/shared/dimWeight'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const START = new Date(2026, 11, 12, 15, 40).getTime()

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

const carriers: DimCarrier[] = [
  { id: 'ex', name: '快遞', divisor: 5000, maxLength: 150, maxWeight: 30 },
  { id: 'air', name: '空運', divisor: 6000, roundTo: 1 },
]
type Api = { scan: (c: string) => string | null; record: (d?: DimSize, w?: number) => DimPackage | null; cancel: () => void; undo: () => DimPackage | null; useMeasured: () => void }

function mountIt(props: Record<string, unknown> = {}) {
  const packages = ref<DimPackage[]>([])
  const carrier = ref('ex')
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptDimWeight, {
          sound: false,
          carriers,
          operator: 'S02',
          ...props,
          modelValue: packages.value,
          'onUpdate:modelValue': (v: DimPackage[]) => (packages.value = v),
          carrier: carrier.value,
          'onUpdate:carrier': (v: string) => (carrier.value = v),
          onMeasure: (p: DimPackage) => events.push(['measure', p.id, p.chargeable]),
          onOversize: (p: DimPackage, f: string[]) => events.push(['oversize', p.id, f]),
          onUndo: (p: DimPackage) => events.push(['undo', p.id]),
          onReject: (k: string, c: string) => events.push(['reject', k, c]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptDimWeight).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-dim-weight]')
  return { packages, carrier, events, api, root }
}

async function typeNumber(root: () => ReturnType<VueWrapper['find']>, sel: string, v: number) {
  const input = root().find(`${sel} input`)
  await input.setValue(String(v))
  await input.trigger('blur')
}

describe('ChptDimWeight', () => {
  it('measures a box using the dimensioner and scale readings', async () => {
    const { packages, events, api, root } = mountIt({ reading: 8.2, measured: { length: 60, width: 40, height: 30 } })
    api.scan('ctn-001')
    await nextTick()
    expect(root().attributes('data-phase')).toBe('measure')
    await root().find('[data-dim-use-measured]').trigger('click')
    await root().find('[data-dim-use-reading]').trigger('click')
    expect(root().find('[data-dim-preview-volumetric]').text()).toBe('14.4 kg')
    expect(root().find('[data-dim-preview-chargeable]').text()).toBe('14.5 kg')
    expect(root().find('[data-dim-preview]').attributes('data-by-volume')).toBe('true')
    await root().find('[data-dim-record]').trigger('click')
    expect(packages.value[0]).toMatchObject({ id: 'ctn-001', carrier: 'ex', length: 60, weight: 8.2, volumetric: 14.4, chargeable: 14.5, by: 'S02', at: START })
    expect(root().find('[data-dim-chargeable-of="ctn-001"]').text()).toContain('14.5 kg')
    expect(root().find('[data-dim-summary]').text()).toBe('1 箱 · 計費重 14.5 kg')
    expect(events).toEqual([['measure', 'ctn-001', 14.5]])
  })

  it('switches carrier and types the size by hand', async () => {
    const { carrier, events, api, root } = mountIt()
    await root().findAll('[data-dim-carrier] button')[1].trigger('click')
    expect(carrier.value).toBe('air')
    await nextTick()
    expect(root().find('[data-dim-divisor]').text()).toBe('材積除數 6000')
    api.scan('CTN-002')
    await nextTick()
    await typeNumber(root, '[data-dim-length]', 60)
    await typeNumber(root, '[data-dim-width]', 40)
    await typeNumber(root, '[data-dim-height]', 30)
    await typeNumber(root, '[data-dim-weight]', 8.2)
    await root().find('form').trigger('submit')
    expect(events).toEqual([['measure', 'CTN-002', 12]])
  })

  it('flags oversize boxes', async () => {
    const { events, api, root } = mountIt()
    api.scan('CTN-003')
    api.record({ length: 160, width: 50, height: 40 }, 32)
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('CTN-003 已記錄，超規：超過最長邊、超過重量上限')
    expect(root().find('[data-dim-package="CTN-003"]').attributes('data-oversize')).toBe('true')
    expect(root().find('[data-dim-oversize-count]').text()).toBe('超規 1')
    expect(events).toEqual([
      ['measure', 'CTN-003', 64],
      ['oversize', 'CTN-003', ['overLength', 'overWeight']],
    ])
  })

  it('rejects repeats and missing size or weight, cancels and undoes', async () => {
    const { packages, events, api, root } = mountIt()
    api.scan('A1')
    api.record({ length: 10, width: 10, height: 10 }, 1)
    api.scan('a1')
    api.scan('A2')
    api.record()
    api.record({ length: 10, width: 10, height: 10 })
    api.cancel()
    await nextTick()
    expect(root().attributes('data-phase')).toBe('scan')
    await root().find('[data-dim-undo]').trigger('click')
    expect(packages.value).toEqual([])
    expect(events).toEqual([
      ['measure', 'A1', 1],
      ['reject', 'duplicate', 'a1'],
      ['reject', 'noDims', 'A2'],
      ['reject', 'noWeight', 'A2'],
      ['undo', 'A1'],
    ])
  })

  it('does nothing when disabled', async () => {
    const { events, api, root } = mountIt({ disabled: true })
    expect(api.scan('A1')).toBeNull()
    await nextTick()
    expect(root().find('[data-dim-manual]').exists()).toBe(false)
    expect(events).toEqual([])
  })
})
