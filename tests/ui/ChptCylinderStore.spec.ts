import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptCylinderStore from '@/components/library/ui/ChptCylinderStore.vue'
import ChptSelect from '@/components/library/ui/ChptSelect.vue'
import ChptSegmented from '@/components/library/ui/ChptSegmented.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { CylinderStatus, GasCylinder, GasType, GasZone } from '@/components/library/shared/gasCylinder'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const DAY = 86_400_000
const T0 = new Date(2026, 11, 18, 9, 0).getTime()
const GASES: GasType[] = [
  { id: 'O2', name: '氧氣', gasClass: 'oxidizer' },
  { id: 'C2H2', name: '乙炔', gasClass: 'flammable' },
  { id: 'N2', name: '氮氣', gasClass: 'inert' },
]
const ZONES: GasZone[] = [
  { id: 'a', name: 'A 區', capacity: 3 },
  { id: 'b', name: 'B 區', allow: ['inert'] },
]
const base = (): GasCylinder[] => [
  { id: 'OX-1', gas: 'O2', gasClass: 'oxidizer', status: 'full', zone: 'a', secured: true, capOn: true, receivedAt: T0 - 10 * DAY },
  { id: 'N-1', gas: 'N2', gasClass: 'inert', status: 'empty', zone: 'b', secured: true, capOn: true, receivedAt: T0 - 50 * DAY, emptyAt: T0 - 40 * DAY },
]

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
  receive: (i: { id: string; gas: string; zone: string }) => GasCylinder | null
  setStatus: (id: string, s: CylinderStatus) => GasCylinder | null
  setSecured: (id: string, on: boolean) => GasCylinder | null
  setCap: (id: string, on: boolean) => GasCylinder | null
  returnCylinder: (id: string) => GasCylinder | null
}

function mountIt(props: Record<string, unknown> = {}, start = base()) {
  const list = ref<GasCylinder[]>(start)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptCylinderStore, {
          gases: GASES,
          zones: ZONES,
          ...props,
          modelValue: list.value,
          'onUpdate:modelValue': (v: GasCylinder[]) => (list.value = v),
          onReceive: (c: GasCylinder) => events.push(['receive', c.id]),
          onReturn: (c: GasCylinder) => events.push(['return', c.id]),
          onChange: (c: GasCylinder) => events.push(['change', c.id]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const w = wrapper.findComponent(ChptCylinderStore)
  return { list, events, w, api: w.vm as unknown as Api }
}

describe('ChptCylinderStore', () => {
  it('renders zones, totals and the overdue empty', () => {
    const { w } = mountIt()
    expect(w.find('[data-cyl-totals]').text()).toContain('1')
    expect(w.findAll('[data-cyl-zone-card]')).toHaveLength(2)
    expect(w.find('[data-cyl-zone-card="a"] [data-cyl-load]').text()).toContain('1')
    expect(w.find('[data-cyl="N-1"] [data-cyl-issue="returnDue"]').exists()).toBe(true)
    expect(w.find('[data-cyl-message]').attributes('data-tone')).toBe('warn')
  })

  it('receives through the form', async () => {
    const { w, list, events } = mountIt()
    await w.find('[data-cyl-id] input').setValue('AC-7')
    const selects = w.findAllComponents(ChptSelect)
    selects[0].vm.$emit('update:modelValue', 'C2H2')
    selects[1].vm.$emit('update:modelValue', 'a')
    await w.vm.$nextTick()
    await w.find('[data-cyl-form]').trigger('submit')
    expect(events).toContainEqual(['receive', 'AC-7'])
    expect(list.value.find((c) => c.id === 'AC-7')).toMatchObject({ gasClass: 'flammable', status: 'full', secured: true, capOn: true })
    expect((w.find('[data-cyl-id] input').element as HTMLInputElement).value).toBe('')
    await vi.advanceTimersByTimeAsync(5000)
    expect(w.find('[data-cyl-zone-card="a"] [data-cyl-issue="mixed"]').exists()).toBe(true)
    expect(w.find('[data-cyl-message]').attributes('data-tone')).toBe('bad')
  })

  it('rejects bad receipts', async () => {
    const { api, events } = mountIt()
    expect(api.receive({ id: ' ', gas: 'O2', zone: 'a' })).toBeNull()
    expect(api.receive({ id: 'OX-1', gas: 'O2', zone: 'a' })).toBeNull()
    expect(api.receive({ id: 'X', gas: 'H2', zone: 'a' })).toBeNull()
    expect(api.receive({ id: 'X', gas: 'O2', zone: 'zz' })).toBeNull()
    expect(api.receive({ id: 'X', gas: 'O2', zone: 'b' })).toBeNull()
    expect(events.map((e) => e[1])).toEqual(['noId', 'duplicate', 'noGas', 'noZone', 'notAllowed'])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('B')
  })

  it('tracks status, emptyAt and caps', async () => {
    const { api, list, w } = mountIt()
    expect(api.setStatus('OX-1', 'inUse')?.status).toBe('inUse')
    await w.vm.$nextTick()
    expect(w.find('[data-cyl-cap="OX-1"]').exists()).toBe(false)
    const e = api.setStatus('OX-1', 'empty')
    expect(e?.emptyAt).toBe(T0)
    vi.setSystemTime(T0 + DAY)
    expect(api.setStatus('OX-1', 'empty')?.emptyAt).toBe(T0)
    expect(api.setStatus('OX-1', 'full')?.emptyAt).toBeUndefined()
    api.setCap('OX-1', false)
    await w.vm.$nextTick()
    expect(list.value[0].capOn).toBe(false)
    expect(w.find('[data-cyl="OX-1"] [data-cyl-issue="noCap"]').exists()).toBe(true)
    expect(api.setStatus('nope', 'full')).toBeNull()
  })

  it('changes status from the segmented control', async () => {
    const { w, list } = mountIt()
    w.findAllComponents(ChptSegmented)[0].vm.$emit('update:modelValue', 'inUse')
    await w.vm.$nextTick()
    expect(list.value[0].status).toBe('inUse')
  })

  it('announces unsecured cylinders assertively', async () => {
    const { w, list } = mountIt()
    await w.find('[data-cyl-secured="OX-1"] button, [data-cyl-secured="OX-1"] input').trigger('click')
    expect(list.value[0].secured).toBe(false)
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('OX-1')
    await vi.advanceTimersByTimeAsync(5000)
    expect(w.find('[data-cyl-zone-card="a"]').classes()).toContain('border-danger')
  })

  it('returns only empty cylinders', async () => {
    const { api, w, list, events } = mountIt()
    expect(api.returnCylinder('OX-1')).toBeNull()
    expect(api.returnCylinder('zz')).toBeNull()
    await w.find('[data-cyl-return="N-1"]').trigger('click')
    expect(list.value.map((c) => c.id)).toEqual(['OX-1'])
    expect(events).toEqual([['reject', 'notEmpty'], ['reject', 'notFound'], ['return', 'N-1']])
    await vi.advanceTimersByTimeAsync(5000)
    expect(w.find('[data-cyl-message]').attributes('data-tone')).toBe('ok')
  })

  it('flags over-capacity zones', async () => {
    const extra = [1, 2, 3].map((n) => ({ ...base()[0], id: `OX-${n + 1}` }))
    const { w } = mountIt({}, [...base(), ...extra])
    expect(w.find('[data-cyl-zone-card="a"] [data-cyl-issue="overCapacity"]').text()).toContain('3')
  })

  it('is read-only when disabled', () => {
    const { w, api, events } = mountIt({ disabled: true, title: '化學品倉' })
    expect(w.text()).toContain('化學品倉')
    expect(w.find('[data-cyl-form]').exists()).toBe(false)
    expect(w.find('[data-cyl-return]').exists()).toBe(false)
    expect(api.receive({ id: 'Q', gas: 'O2', zone: 'a' })).toBeNull()
    expect(api.setCap('OX-1', false)).toBeNull()
    expect(api.returnCylinder('N-1')).toBeNull()
    expect(events).toEqual([])
  })
})
