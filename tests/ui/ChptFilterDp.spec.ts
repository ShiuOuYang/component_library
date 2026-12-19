import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptFilterDp from '@/components/library/ui/ChptFilterDp.vue'
import ChptSelect from '@/components/library/ui/ChptSelect.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { DpReading, FilterDpStatus, FilterUnit } from '@/components/library/shared/filterDp'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const DAY = 86_400_000
const T0 = new Date(2026, 11, 18, 9, 0).getTime()
const FILTERS: FilterUnit[] = [
  { id: 'dc1', name: '集塵機 DC-1', location: '研磨區', initialDp: 500, finalDp: 1500 },
  { id: 'ahu2', name: '空調箱 AHU-2 中效', initialDp: 100, finalDp: 300 },
]
const BASE: DpReading[] = [
  { id: 'DP-1', filterId: 'dc1', at: T0 - 20 * DAY, dp: 600, replaced: true },
  { id: 'DP-2', filterId: 'dc1', at: T0 - 10 * DAY, dp: 800 },
  { id: 'DP-3', filterId: 'dc1', at: T0, dp: 1000 },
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

type Api = { record: (id: string, dp: number | null) => DpReading | null; replace: (id: string, dp?: number | null) => DpReading | null; statuses: FilterDpStatus[] }

function mountIt(props: Record<string, unknown> = {}, start = BASE.slice()) {
  const list = ref<DpReading[]>(start)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptFilterDp, {
          filters: FILTERS,
          operator: '陳技師',
          ...props,
          modelValue: list.value,
          'onUpdate:modelValue': (v: DpReading[]) => (list.value = v),
          onRecord: (r: DpReading) => events.push(['record', r.filterId, r.dp]),
          onReplace: (r: DpReading) => events.push(['replace', r.filterId, r.dp]),
          onAlert: (s: FilterDpStatus) => events.push(['alert', s.filter.id, s.state]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const w = wrapper.findComponent(ChptFilterDp)
  return { list, events, w, api: w.vm as unknown as Api }
}

describe('ChptFilterDp', () => {
  it('shows load, forecast and trend', () => {
    const { w } = mountIt()
    const card = w.find('[data-fdp-filter="dc1"]')
    expect(card.attributes('data-state')).toBe('ok')
    expect(card.find('[data-fdp-value]').text()).toBe('1000 Pa')
    expect(card.find('[data-fdp-load]').text()).toContain('50')
    expect(card.find('[data-fdp-forecast]').text()).toContain('2027/01/12')
    expect(card.find('[data-fdp-forecast]').text()).toContain('25')
    expect(card.find('[data-fdp-spark]').exists()).toBe(true)
    expect(w.find('[data-fdp-filter="ahu2"]').attributes('data-state')).toBe('none')
    expect(w.find('[data-fdp-message]').attributes('data-tone')).toBe('ok')
  })

  it('records through the form and warns near change-out', async () => {
    const { w, list, events } = mountIt()
    w.findComponent(ChptSelect).vm.$emit('update:modelValue', 'dc1')
    const input = w.find('[data-fdp-dp] input')
    await input.setValue('1300')
    await input.trigger('blur')
    await w.find('[data-fdp-form]').trigger('submit')
    expect(events).toEqual([['record', 'dc1', 1300]])
    expect(list.value[3]).toMatchObject({ id: 'DP-261218-001', filterId: 'dc1', dp: 1300, by: '陳技師' })
    expect(w.find('[data-fdp-filter="dc1"]').attributes('data-state')).toBe('watch')
    expect(w.find('[data-fdp-message]').attributes('data-tone')).toBe('warn')
    expect((w.find('[data-fdp-dp] input').element as HTMLInputElement).value).toBe('')
  })

  it('alerts when change-out pressure is reached', async () => {
    const { api, w, events } = mountIt()
    api.record('dc1', 1550)
    await w.vm.$nextTick()
    expect(events).toEqual([['record', 'dc1', 1550], ['alert', 'dc1', 'change']])
    expect(w.find('[data-fdp-filter="dc1"] [data-fdp-forecast]').text()).toContain('更換')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('集塵機 DC-1')
  })

  it('alerts on a sudden drop', async () => {
    const { api, w, events } = mountIt()
    api.record('dc1', 500)
    await w.vm.$nextTick()
    expect(events[1]).toEqual(['alert', 'dc1', 'drop'])
    expect(w.find('[data-fdp-drop]').exists()).toBe(true)
    await vi.advanceTimersByTimeAsync(5000)
    expect(w.find('[data-fdp-message]').attributes('data-tone')).toBe('bad')
  })

  it('replaces a filter and restarts the trend', async () => {
    const { w, list, events, api } = mountIt()
    await w.find('[data-fdp-replace="dc1"]').trigger('click')
    expect(events).toEqual([['replace', 'dc1', 500]])
    expect(list.value[3]).toMatchObject({ replaced: true, dp: 500 })
    expect(w.find('[data-fdp-filter="dc1"] [data-fdp-load]').text()).toContain('0')
    expect(w.find('[data-fdp-filter="dc1"] [data-fdp-spark]').exists()).toBe(false)
    expect(api.replace('ahu2', 120)?.dp).toBe(120)
  })

  it('rejects missing filter or reading', async () => {
    const { api, events } = mountIt()
    expect(api.record('nope', 10)).toBeNull()
    expect(api.record('dc1', null)).toBeNull()
    expect(api.record('dc1', -1)).toBeNull()
    expect(api.replace('nope')).toBeNull()
    expect(events).toEqual([['reject', 'noFilter'], ['reject', 'noReading'], ['reject', 'noReading'], ['reject', 'noFilter']])
  })

  it('is read-only when disabled', () => {
    const { api, w, events } = mountIt({ disabled: true, title: '濾網巡檢' })
    expect(w.text()).toContain('濾網巡檢')
    expect(w.find('[data-fdp-form]').exists()).toBe(false)
    expect(w.find('[data-fdp-replace]').exists()).toBe(false)
    expect(api.record('dc1', 900)).toBeNull()
    expect(api.replace('dc1')).toBeNull()
    expect(events).toEqual([])
  })
})
