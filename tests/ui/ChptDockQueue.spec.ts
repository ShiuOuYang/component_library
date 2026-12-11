import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptDockQueue from '@/components/library/ui/ChptDockQueue.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { Dock, DockKind, DockVisit } from '@/components/library/shared/dockQueue'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const M = 60_000
const START = new Date(2026, 11, 11, 8, 0).getTime()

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

const docks: Dock[] = [
  { id: 'D1', name: 'A1', kinds: ['inbound'] },
  { id: 'D2', name: 'A2' },
  { id: 'D3', name: 'A3', closed: true },
]
type Api = {
  scan: (c: string) => DockVisit | null
  checkIn: (plate: string, kind?: DockKind, ref?: string) => DockVisit | null
  callNext: (dock: string) => DockVisit | null
  arrive: (id: string) => DockVisit | null
  release: (id: string) => DockVisit | null
  requeue: (id: string) => DockVisit | null
  cancel: (id: string) => DockVisit | null
}

function mountIt(props: Record<string, unknown> = {}) {
  const visits = ref<DockVisit[]>([])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptDockQueue, {
          sound: false,
          docks,
          ...props,
          modelValue: visits.value,
          'onUpdate:modelValue': (v: DockVisit[]) => (visits.value = v),
          onCheckIn: (v: DockVisit) => events.push(['check-in', v.plate, v.kind, v.ref ?? '']),
          onCall: (v: DockVisit, d: Dock) => events.push(['call', v.plate, d.id]),
          onArrive: (v: DockVisit) => events.push(['arrive', v.plate]),
          onRelease: (v: DockVisit) => events.push(['release', v.plate]),
          onCancel: (v: DockVisit) => events.push(['cancel', v.plate, v.status]),
          onReject: (k: string, p: string) => events.push(['reject', k, p]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptDockQueue).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-dock-queue]')
  return { visits, events, api, root }
}

describe('ChptDockQueue', () => {
  it('checks trucks in, calls them to compatible docks, and runs the visit by scanning', async () => {
    const { visits, events, api, root } = mountIt()
    api.checkIn('kla-1234', 'outbound', 'SO-1')
    vi.setSystemTime(START + 2 * M)
    api.scan('ABC 5678')
    await nextTick()
    expect(root().findAll('[data-dock-waiting]').map((w) => w.attributes('data-dock-waiting'))).toEqual(['KLA-1234', 'ABC 5678'])
    vi.setSystemTime(START + 12 * M)
    await root().find('[data-dock-call="D1"]').trigger('click')
    await root().find('[data-dock-call="D2"]').trigger('click')
    await nextTick()
    expect(root().find('[data-dock="D1"]').attributes('data-state')).toBe('called')
    expect(root().find('[data-dock-plate-at="D1"]').text()).toBe('ABC 5678')
    expect(root().find('[data-dock-plate-at="D2"]').text()).toBe('KLA-1234')
    api.scan('abc5678')
    vi.setSystemTime(START + 42 * M)
    api.scan('ABC5678')
    await nextTick()
    expect(root().find('[data-dock="D1"]').attributes('data-state')).toBe('free')
    expect(visits.value[1]).toMatchObject({ status: 'done', dock: 'D1', calledAt: START + 12 * M, doneAt: START + 42 * M })
    expect(events).toEqual([
      ['check-in', 'KLA-1234', 'outbound', 'SO-1'],
      ['check-in', 'ABC 5678', 'inbound', ''],
      ['call', 'ABC 5678', 'D1'],
      ['call', 'KLA-1234', 'D2'],
      ['arrive', 'ABC 5678'],
      ['release', 'ABC 5678'],
    ])
    expect(root().find('[data-dock-avg-wait]').text()).toBe('平均等候 11 分')
    expect(root().find('[data-dock-avg-service]').text()).toBe('平均作業 30 分')
    expect(root().find('[data-dock="D3"]').attributes('data-state')).toBe('closed')
  })

  it('checks in from the form with the selected kind', async () => {
    const { events, root } = mountIt()
    await root().find('[data-dock-kind] button:nth-child(2)').trigger('click')
    await root().find('[data-dock-plate] input').setValue('XYZ-001')
    await root().find('[data-dock-ref] input').setValue('SO-9')
    await root().find('[data-dock-checkin]').trigger('submit')
    expect(events).toEqual([['check-in', 'XYZ-001', 'outbound', 'SO-9']])
    await nextTick()
    expect((root().find('[data-dock-plate] input').element as HTMLInputElement).value).toBe('')
    expect(root().find('[data-dock-message]').text()).toContain('XYZ-001 報到，排第 1 位')
  })

  it('rejects duplicates and calling with no fitting truck, and flags long waits', async () => {
    const { events, api, root } = mountIt({ longWait: 20 })
    api.checkIn('OUT-1', 'outbound')
    api.checkIn('out-1')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toBe('OUT-1 已經報到過了')
    api.callNext('D1')
    vi.setSystemTime(START + 25 * M)
    await vi.advanceTimersByTimeAsync(15_000)
    expect(root().find('[data-dock-waiting="OUT-1"]').attributes('data-long')).toBe('true')
    expect(root().find('[data-dock-wait="OUT-1"]').text()).toBe('25 分')
    api.callNext('D2')
    api.callNext('D2')
    expect(events).toEqual([
      ['check-in', 'OUT-1', 'outbound', ''],
      ['reject', 'duplicate', 'OUT-1'],
      ['reject', 'noTruck', ''],
      ['call', 'OUT-1', 'D2'],
      ['reject', 'dockBusy', 'OUT-1'],
    ])
  })

  it('requeues a no-show and cancels a waiting truck', async () => {
    const { visits, events, api, root } = mountIt()
    api.checkIn('A-1')
    api.checkIn('B-2')
    api.callNext('D2')
    await nextTick()
    await root().find('[data-dock-requeue="D2"]').trigger('click')
    expect(visits.value[0]).toMatchObject({ status: 'waiting', arrivedAt: START })
    expect(visits.value[0].dock).toBeUndefined()
    await nextTick()
    await root().find('[data-dock-cancel="B-2"]').trigger('click')
    expect(events.slice(-2)).toEqual([
      ['cancel', 'A-1', 'called'],
      ['cancel', 'B-2', 'cancelled'],
    ])
    expect(api.checkIn('B-2')).not.toBeNull()
  })

  it('does nothing when disabled', async () => {
    const { events, api, root } = mountIt({ disabled: true })
    expect(api.checkIn('A-1')).toBeNull()
    expect(api.scan('A-1')).toBeNull()
    await nextTick()
    expect(root().find('[data-dock-checkin]').exists()).toBe(false)
    expect(root().find('[data-dock-call="D1"]').exists()).toBe(false)
    expect(events).toEqual([])
  })
})
