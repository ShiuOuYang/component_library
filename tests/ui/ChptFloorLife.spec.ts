import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptFloorLife from '@/components/library/ui/ChptFloorLife.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { FloorLifeAction, FloorLifeItem } from '@/components/library/shared/floorLife'

const polite = () => document.querySelector<HTMLElement>('[data-chpt-announcer="polite"]')?.textContent ?? ''
const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const H = 3_600_000
const T0 = new Date('2026-03-02T08:00:00').getTime()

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

function mountLife(initial: FloorLifeItem[], props: Record<string, unknown> = {}) {
  const items = ref<FloorLifeItem[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptFloorLife, {
          sound: false,
          tickMs: 60_000,
          ...props,
          modelValue: items.value,
          'onUpdate:modelValue': (v: FloorLifeItem[]) => (items.value = v),
          onAction: (i: FloorLifeItem, a: FloorLifeAction) => events.push(['action', i.id, a]),
          onWarn: (i: FloorLifeItem) => events.push(['warn', i.id]),
          onExpire: (i: FloorLifeItem) => events.push(['expire', i.id]),
          onRemove: (i: FloorLifeItem) => events.push(['remove', i.id]),
        }),
    },
    { attachTo: document.body },
  )
  return { items, events }
}

const card = (id: string) => wrapper!.get(`[data-floor-life-item="${id}"]`)
const order = () => wrapper!.findAll('[data-floor-life-item]').map((c) => c.attributes('data-floor-life-item'))

describe('ChptFloorLife', () => {
  it('shows remaining time, exposure and expiry for open and stored items', () => {
    mountLife([
      { id: 'REEL-1', label: 'MCU', msl: '3', limitHours: 168, events: [{ type: 'open', at: T0 - 24 * H }] },
      { id: 'REEL-2', msl: '4', limitHours: 72, events: [{ type: 'open', at: T0 - 50 * H }, { type: 'store', at: T0 - 40 * H }] },
      { id: 'JAR-1', label: 'Glue', limitHours: Infinity, events: [] },
    ])
    expect(card('REEL-1').attributes('data-open')).toBe('true')
    expect(card('REEL-1').get('[data-floor-life-remaining]').text()).toBe('剩 6d')
    expect(card('REEL-1').get('[data-floor-life-exposed]').text()).toBe('1d / 7d')
    expect(card('REEL-1').find('[data-floor-life-expires]').exists()).toBe(true)
    expect(card('REEL-2').get('[data-floor-life-state]').text()).toContain('存放中')
    expect(card('REEL-2').get('[data-floor-life-remaining]').text()).toBe('剩 2d 14h')
    expect(card('REEL-2').find('[data-floor-life-expires]').exists()).toBe(false)
    expect(card('JAR-1').get('[data-floor-life-remaining]').text()).toBe('不限時間')
    expect(wrapper!.get('[data-floor-life-summary]').text()).toContain('開封中 1')
  })

  it('takes out and returns items, recording the operator', async () => {
    const { items, events } = mountLife([{ id: 'R1', limitHours: 168, events: [] }], { operator: 'Amy' })
    await card('R1').get('[data-floor-life-open]').trigger('click')
    expect(items.value[0].events).toEqual([{ type: 'open', at: T0, by: 'Amy' }])
    expect(card('R1').attributes('data-open')).toBe('true')
    vi.advanceTimersByTime(200)
    expect(polite()).toContain('R1')
    vi.setSystemTime(T0 + 2 * H)
    await card('R1').get('[data-floor-life-store]').trigger('click')
    expect(items.value[0].events[1]).toEqual({ type: 'store', at: T0 + 2 * H, by: 'Amy' })
    expect(card('R1').get('[data-floor-life-exposed]').text()).toContain('2h')
    expect(events).toEqual([
      ['action', 'R1', 'open'],
      ['action', 'R1', 'store'],
    ])
  })

  it('warns and expires as time passes, but not for items already late on mount', async () => {
    const { events } = mountLife([
      { id: 'A', limitHours: 10, events: [{ type: 'open', at: T0 - 7 * H }] },
      { id: 'LATE', limitHours: 1, events: [{ type: 'open', at: T0 - 5 * H }] },
    ])
    expect(card('LATE').attributes('data-status')).toBe('expired')
    expect(events).toEqual([])
    await vi.advanceTimersByTimeAsync(H + 60_000)
    expect(card('A').attributes('data-status')).toBe('warning')
    expect(events).toEqual([['warn', 'A']])
    // 剛好到期的那次更新（T0 + 3h）後一點點
    await vi.advanceTimersByTimeAsync(2 * H - 60_000 + 200)
    expect(card('A').attributes('data-status')).toBe('expired')
    expect(events).toEqual([['warn', 'A'], ['expire', 'A']])
    expect(assertive()).toContain('A')
    await vi.advanceTimersByTimeAsync(H)
    expect(card('A').get('[data-floor-life-remaining]').text()).toMatch(/^已超過/)
    expect(events).toHaveLength(2)
  })

  it('sorts by urgency', () => {
    mountLife([
      { id: 'STORED', limitHours: 168, events: [] },
      { id: 'OPEN-LONG', limitHours: 168, events: [{ type: 'open', at: T0 - H }] },
      { id: 'OPEN-SHORT', limitHours: 10, events: [{ type: 'open', at: T0 - H }] },
      { id: 'EXPIRED', limitHours: 1, events: [{ type: 'open', at: T0 - 2 * H }] },
      { id: 'WARN', limitHours: 10, events: [{ type: 'open', at: T0 - 9 * H }, { type: 'store', at: T0 - H }] },
    ])
    expect(order()).toEqual(['EXPIRED', 'WARN', 'OPEN-SHORT', 'OPEN-LONG', 'STORED'])
  })

  it('blocks taking out expired items until baked (double tap to reset)', async () => {
    const { items, events } = mountLife([{ id: 'X', limitHours: 1, events: [{ type: 'open', at: T0 - 3 * H }, { type: 'store', at: T0 - H }] }])
    expect(card('X').get('[data-floor-life-open]').attributes('disabled')).toBeDefined()
    const vm = wrapper!.findComponent(ChptFloorLife).vm as unknown as { act: (id: string, a: FloorLifeAction) => boolean }
    expect(vm.act('X', 'open')).toBe(false)
    vi.advanceTimersByTime(200)
    expect(assertive()).toContain('X')
    await card('X').get('[data-floor-life-reset]').trigger('click')
    expect(card('X').get('[data-floor-life-reset]').text()).toContain('再按一次')
    expect(events).toEqual([])
    await card('X').get('[data-floor-life-reset]').trigger('click')
    expect(items.value[0].events.at(-1)?.type).toBe('reset')
    expect(card('X').attributes('data-status')).toBe('ok')
    expect(events).toEqual([['action', 'X', 'reset']])
    // 確認逾時
    await card('X').get('[data-floor-life-reset]').trigger('click')
    vi.advanceTimersByTime(3100)
    await nextTick()
    expect(card('X').get('[data-floor-life-reset]').text()).not.toContain('再按一次')
  })

  it('removes items and supports disabled', async () => {
    const { items, events } = mountLife([{ id: 'R1', limitHours: 168, events: [] }, { id: 'R2', limitHours: 168, events: [] }], { removable: true })
    await card('R1').get('[data-floor-life-remove]').trigger('click')
    expect(items.value.map((i) => i.id)).toEqual(['R2'])
    expect(events).toEqual([['remove', 'R1']])
    wrapper!.unmount()
    mountLife([{ id: 'R1', limitHours: 168, events: [] }], { disabled: true })
    expect(wrapper!.find('[data-floor-life-open]').exists()).toBe(false)
    const vm = wrapper!.findComponent(ChptFloorLife).vm as unknown as { act: (id: string, a: FloorLifeAction) => boolean }
    expect(vm.act('R1', 'open')).toBe(false)
  })

  it('shows an empty state', () => {
    mountLife([])
    expect(wrapper!.text()).toContain('沒有需要管控')
    expect(wrapper!.find('[data-floor-life-summary]').exists()).toBe(false)
  })
})
