import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptKanbanReplenish from '@/components/library/ui/ChptKanbanReplenish.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { KanbanCard, ReplenishRequest } from '@/components/library/shared/kanbanReplenish'

const T0 = new Date(2026, 11, 11, 9, 0, 0).getTime()
const M = 60_000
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

const cards: KanbanCard[] = [
  { id: 'KB-01', part: 'SCR-M3', name: 'Screw M3', qty: 500, location: 'A-01' },
  { id: 'KB-02', part: 'CAP-10', name: 'Cap 10uF', qty: 2000, location: 'A-02' },
]
type Api = { scan: (c: string) => ReplenishRequest | null; deliver: (id: string) => ReplenishRequest | null }

function mountKr(props: Record<string, unknown> = {}, initial: ReplenishRequest[] = []) {
  const reqs = ref<ReplenishRequest[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptKanbanReplenish, {
          sound: false,
          cards,
          operator: 'L1',
          ...props,
          modelValue: reqs.value,
          'onUpdate:modelValue': (v: ReplenishRequest[]) => (reqs.value = v),
          onRequest: (r: ReplenishRequest) => events.push(['request', r.cardId]),
          onDuplicate: (r: ReplenishRequest) => events.push(['duplicate', r.cardId]),
          onDeliver: (r: ReplenishRequest) => events.push(['deliver', r.cardId, r.deliveredAt! - r.at]),
          onCancel: (r: ReplenishRequest) => events.push(['cancel', r.cardId]),
          onUnknown: (c: string) => events.push(['unknown', c]),
          onLate: (r: ReplenishRequest) => events.push(['late', r.cardId]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptKanbanReplenish).vm as unknown as Api
  return { reqs, events, api }
}

describe('ChptKanbanReplenish', () => {
  it('request mode: scan creates a request, a second scan is a duplicate', async () => {
    const { reqs, events, api } = mountKr()
    expect(wrapper!.get('[data-replenish-list]').text()).toContain('目前沒有')
    const r = api.scan('kb-01')
    await nextTick()
    expect(r).toMatchObject({ cardId: 'KB-01', at: T0, status: 'open', by: 'L1' })
    expect(events).toContainEqual(['request', 'KB-01'])
    expect(wrapper!.get('[data-replenish-message]').text()).toContain('Screw M3')
    expect(wrapper!.get('[data-replenish-card]').text()).toContain('500')
    expect(wrapper!.get('[data-replenish-row="KB-01"]').attributes('data-state')).toBe('waiting')
    await vi.advanceTimersByTimeAsync(5 * M)
    api.scan('KB-01')
    await nextTick()
    expect(events).toContainEqual(['duplicate', 'KB-01'])
    expect(wrapper!.get('[data-replenish-message]').text()).toContain('5 分鐘前')
    expect(reqs.value).toHaveLength(1)
  })

  it('becomes late after leadTime and emits once; deliver from the list', async () => {
    const { events, reqs } = mountKr({ leadTime: 20 * M, allowDeliver: true }, [{ id: 'x', cardId: 'KB-02', at: T0 - 10 * M, status: 'open' }])
    expect(wrapper!.get('[data-replenish-row="KB-02"]').attributes('data-state')).toBe('waiting')
    await vi.advanceTimersByTimeAsync(11 * M)
    expect(wrapper!.get('[data-replenish-row="KB-02"]').attributes('data-state')).toBe('late')
    expect(wrapper!.get('[data-replenish-late]').text()).toContain('1')
    await vi.advanceTimersByTimeAsync(5 * M)
    expect(events.filter((e) => e[0] === 'late')).toEqual([['late', 'KB-02']])
    await wrapper!.get('[data-replenish-deliver="KB-02"]').trigger('click')
    expect(reqs.value[0]).toMatchObject({ status: 'delivered', deliveredBy: 'L1' })
    expect(events.at(-1)).toEqual(['deliver', 'KB-02', 26 * M])
    expect(wrapper!.get('[data-replenish-avg]').text()).toContain('26')
  })

  it('deliver mode: scanning closes the request; no request or unknown card is an error', async () => {
    const { events, api } = mountKr({ mode: 'deliver' }, [{ id: 'y', cardId: 'KB-01', at: T0 - 8 * M, status: 'open' }])
    api.scan('KB-02')
    await nextTick()
    expect(events).toContainEqual(['unknown', 'KB-02'])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('Cap 10uF')
    api.scan('KB-99')
    expect(events).toContainEqual(['unknown', 'KB-99'])
    expect(api.scan('KB-01')).toMatchObject({ status: 'delivered' })
    expect(events).toContainEqual(['deliver', 'KB-01', 8 * M + 200])
  })

  it('cancel, scanner, manual input, disabled', async () => {
    const { events, reqs } = mountKr()
    for (const key of [...'KB-02', 'Enter']) {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      vi.advanceTimersByTime(5)
    }
    await nextTick()
    expect(events).toContainEqual(['request', 'KB-02'])
    await wrapper!.get('[data-replenish-cancel="KB-02"]').trigger('click')
    expect(reqs.value[0].status).toBe('cancelled')
    await wrapper!.get('[data-replenish-manual] input').setValue('KB-02')
    await wrapper!.get('form').trigger('submit')
    expect(events.filter((e) => e[0] === 'request')).toHaveLength(2)
    wrapper!.unmount()
    const d = mountKr({ disabled: true })
    expect(d.api.scan('KB-01')).toBeNull()
    expect(wrapper!.find('[data-replenish-manual]').exists()).toBe(false)
  })
})
