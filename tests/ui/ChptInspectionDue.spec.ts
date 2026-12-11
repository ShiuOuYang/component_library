import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptInspectionDue from '@/components/library/ui/ChptInspectionDue.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { InspectionAnchor, InspectionStatus } from '@/components/library/shared/inspectionDue'

const MIN = 60_000
const T0 = new Date(2026, 11, 10, 8, 0, 0).getTime()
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

function mountDue(props: Record<string, unknown> = {}, start: InspectionAnchor = { at: T0, qty: 0 }) {
  const anchor = ref<InspectionAnchor>(start)
  const qty = ref(0)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptInspectionDue, {
          sound: false,
          everyQty: 50,
          everyMs: 120 * MIN,
          ...props,
          qty: qty.value,
          modelValue: anchor.value,
          'onUpdate:modelValue': (v: InspectionAnchor) => (anchor.value = v),
          onDue: (s: InspectionStatus) => events.push(['due', s.trigger]),
          onOverdue: (s: InspectionStatus) => events.push(['overdue', s.trigger]),
          onInspect: (r: string, s: InspectionStatus) => events.push(['inspect', r, s.state]),
        }),
    },
    { attachTo: document.body },
  )
  return { anchor, qty, events }
}
const root = () => wrapper!.get('[data-chpt-inspection-due]')

describe('ChptInspectionDue', () => {
  it('shows how far it is to the next inspection', async () => {
    const { qty } = mountDue({ label: 'IPQC' })
    qty.value = 20
    await nextTick()
    expect(root().attributes('data-state')).toBe('ok')
    expect(wrapper!.get('[data-inspection-headline]').text()).toBe('下次檢驗：再 30 件或 2:00:00 後（先到者）')
    expect(wrapper!.get('[data-inspection-qty]').text()).toContain('20 / 50')
    expect(wrapper!.get('[data-inspection-qty]').text()).toContain('還剩 30 件')
    expect(wrapper!.get('[data-inspection-last]').text()).toBe('上次檢驗 08:00')
  })

  it('warns when soon, then fires due once when the quantity is reached', async () => {
    const { qty, events } = mountDue({ sampleSize: 5 })
    qty.value = 42
    await nextTick()
    expect(root().attributes('data-state')).toBe('soon')
    qty.value = 50
    await nextTick()
    expect(root().attributes('data-state')).toBe('due')
    expect(wrapper!.get('[data-inspection-headline]').text()).toBe('該巡檢了：抽 5 件')
    expect(events).toEqual([['due', 'qty']])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('抽 5 件')
    qty.value = 51
    await nextTick()
    expect(events.at(-1)).toEqual(['overdue', 'qty'])
    expect(root().attributes('data-state')).toBe('overdue')
  })

  it('becomes due by time as the clock runs', async () => {
    const { events } = mountDue({ everyQty: 0, everyMs: 10 * MIN, graceMs: 5 * MIN })
    expect(wrapper!.find('[data-inspection-qty]').exists()).toBe(false)
    await vi.advanceTimersByTimeAsync(10 * MIN)
    expect(root().attributes('data-state')).toBe('due')
    await vi.advanceTimersByTimeAsync(5 * MIN + 1000)
    expect(root().attributes('data-state')).toBe('overdue')
    expect(events).toEqual([
      ['due', 'time'],
      ['overdue', 'time'],
    ])
    expect(wrapper!.get('[data-inspection-time]').text()).toContain('已超過 05:01')
  })

  it('restarts counting after an inspection is recorded', async () => {
    const { qty, anchor, events } = mountDue()
    qty.value = 55
    await nextTick()
    vi.advanceTimersByTime(3 * MIN)
    await wrapper!.get('[data-inspection-pass]').trigger('click')
    expect(anchor.value).toEqual({ at: T0 + 3 * MIN, qty: 55 })
    expect(events.at(-1)).toEqual(['inspect', 'pass', 'overdue'])
    await nextTick()
    expect(root().attributes('data-state')).toBe('ok')
    await wrapper!.get('[data-inspection-fail]').trigger('click')
    expect(events.at(-1)).toEqual(['inspect', 'fail', 'ok'])
  })

  it('alarms immediately when mounted already overdue (after a reload)', async () => {
    const { events } = mountDue({}, { at: T0 - 200 * MIN, qty: 0 })
    expect(root().attributes('data-state')).toBe('overdue')
    expect(events).toEqual([['overdue', 'time']])
  })
})
