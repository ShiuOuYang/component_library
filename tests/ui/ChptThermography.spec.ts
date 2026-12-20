import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptThermography from '@/components/library/ui/ChptThermography.vue'
import ChptSelect from '@/components/library/ui/ChptSelect.vue'
import ChptSegmented from '@/components/library/ui/ChptSegmented.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { ThermoEvaluation, ThermoFinding, ThermoPoint, ThermoRefKind } from '@/components/library/shared/thermography'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const DAY = 86_400_000
const T0 = new Date(2026, 11, 18, 9, 0).getTime()
const POINTS: ThermoPoint[] = [
  { id: 'mcc1', name: 'MCC-1 進線斷路器', component: 'breaker', location: '一樓電氣室', maxTemp: 90 },
  { id: 'bus2', name: '低壓盤 B 匯流排', component: 'busbar' },
]
const OLD: ThermoFinding = {
  id: 'TH-261201-001',
  pointId: 'bus2',
  at: T0 - 40 * DAY,
  reading: { hot: 52, ref: 40, refKind: 'similar' },
  delta: 12,
  corrected: 12,
  priority: 3,
  overMax: false,
  lowLoad: false,
  dueAt: T0 - 10 * DAY,
}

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
  record: () => ThermoFinding | null
  resolve: (id: string) => ThermoFinding | null
  select: (id: string) => void
  setReading: (r: { hot?: number | null; ref?: number | null; refKind?: ThermoRefKind; load?: number | null; note?: string }) => void
  evaluation: ThermoEvaluation | null
}

function mountIt(props: Record<string, unknown> = {}) {
  const list = ref<ThermoFinding[]>([OLD])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptThermography, {
          points: POINTS,
          operator: '林工程師',
          ...props,
          modelValue: list.value,
          'onUpdate:modelValue': (v: ThermoFinding[]) => (list.value = v),
          onRecord: (f: ThermoFinding) => events.push(['record', f.priority]),
          onCritical: (f: ThermoFinding) => events.push(['critical', f.pointId]),
          onResolve: (f: ThermoFinding) => events.push(['resolve', f.id]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const w = wrapper.findComponent(ChptThermography)
  return { list, events, w, api: w.vm as unknown as Api }
}

describe('ChptThermography', () => {
  it('shows open findings with overdue state and point history', () => {
    const { w } = mountIt()
    const f = w.find('[data-thg-finding="TH-261201-001"]')
    expect(f.attributes('data-overdue')).toBe('true')
    expect(w.find('[data-thg-point="bus2"]').attributes('data-priority')).toBe('3')
    expect(w.find('[data-thg-point="mcc1"]').attributes('data-priority')).toBe('never')
    expect(w.find('[data-thg-result]').attributes('data-tone')).toBe('idle')
  })

  it('records a typed reading against ambient', async () => {
    const { w, list, events } = mountIt()
    w.findComponent(ChptSelect).vm.$emit('update:modelValue', 'mcc1')
    await w.vm.$nextTick()
    expect(w.find('[data-thg-spec]').text()).toContain('90')
    w.findComponent(ChptSegmented).vm.$emit('update:modelValue', 'ambient')
    for (const [sel, v] of [['[data-thg-hot] input', '58'], ['[data-thg-ref] input', '30']] as const) {
      const input = w.find(sel)
      await input.setValue(v)
      await input.trigger('blur')
    }
    await w.find('[data-thg-note] input').setValue('R 相端子變色')
    expect(w.find('[data-thg-delta]').text()).toBe('28°C')
    expect(w.find('[data-thg-priority]').attributes('data-priority')).toBe('2')
    expect(w.find('[data-thg-result]').attributes('data-tone')).toBe('bad')
    await w.find('[data-thg-record]').trigger('click')
    expect(events).toEqual([['record', 2]])
    expect(list.value[1]).toMatchObject({ id: 'TH-261218-001', pointId: 'mcc1', priority: 2, dueAt: T0 + 7 * DAY, note: 'R 相端子變色', by: '林工程師' })
    expect((w.find('[data-thg-note] input').element as HTMLInputElement).value).toBe('')
    expect((w.find('[data-thg-hot] input').element as HTMLInputElement).value).toBe('')
    expect(w.find('[data-thg-delta]').exists()).toBe(false)
    expect(w.findAll('[data-thg-finding]').map((x) => x.attributes('data-thg-finding'))).toEqual(['TH-261218-001', 'TH-261201-001'])
  })

  it('applies load correction and flags critical findings', async () => {
    const { api, w, events } = mountIt()
    api.select('bus2')
    await w.vm.$nextTick()
    api.setReading({ hot: 46, ref: 40, load: 50 })
    await w.vm.$nextTick()
    expect(w.find('[data-thg-corrected]').text()).toBe('24°C')
    expect(api.evaluation?.priority).toBe(1)
    const f = api.record()
    expect(f?.dueAt).toBe(T0)
    expect(events).toEqual([['record', 1], ['critical', 'bus2']])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('低壓盤 B 匯流排')
  })

  it('notes max temperature and low load', async () => {
    const { api, w } = mountIt()
    api.select('mcc1')
    await w.vm.$nextTick()
    api.setReading({ hot: 91, ref: 90, load: 30 })
    await w.vm.$nextTick()
    expect(w.find('[data-thg-overmax]').exists()).toBe(true)
    expect(w.find('[data-thg-lowload]').text()).toContain('40')
    api.setReading({ hot: 40, ref: 40, load: null })
    await w.vm.$nextTick()
    expect(w.find('[data-thg-result]').attributes('data-tone')).toBe('ok')
  })

  it('resolves findings', async () => {
    const { w, list, events, api } = mountIt()
    await w.find('[data-thg-resolve="TH-261201-001"]').trigger('click')
    expect(list.value[0].resolvedAt).toBe(T0)
    expect(events).toEqual([['resolve', 'TH-261201-001']])
    expect(w.find('[data-thg-open-empty]').exists()).toBe(true)
    expect(api.resolve('TH-261201-001')).toBeNull()
    expect(api.resolve('nope')).toBeNull()
    expect(events.slice(1)).toEqual([['reject', 'resolved'], ['reject', 'notFound']])
  })

  it('rejects missing point or readings', async () => {
    const { api, w, events } = mountIt()
    expect(api.record()).toBeNull()
    api.select('mcc1')
    await w.vm.$nextTick()
    api.setReading({ hot: 50 })
    expect(api.record()).toBeNull()
    expect(events).toEqual([['reject', 'noPoint'], ['reject', 'noReadings']])
  })

  it('is read-only when disabled', () => {
    const { api, w, events } = mountIt({ disabled: true, title: '電氣室熱像' })
    expect(w.text()).toContain('電氣室熱像')
    expect(w.find('[data-thg-form]').exists()).toBe(false)
    expect(w.find('[data-thg-resolve]').exists()).toBe(false)
    expect(api.record()).toBeNull()
    expect(api.resolve('TH-261201-001')).toBeNull()
    expect(events).toEqual([])
  })
})
