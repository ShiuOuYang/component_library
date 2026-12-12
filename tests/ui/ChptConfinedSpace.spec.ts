import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptConfinedSpace from '@/components/library/ui/ChptConfinedSpace.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { CsEntry, CsPerson, CsSpace } from '@/components/library/shared/confinedSpace'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const MIN = 60_000
const START = new Date(2026, 11, 12, 9, 15).getTime()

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

const space: CsSpace = {
  id: 'T1',
  name: '儲槽 T-101',
  maxEntrants: 2,
  gasMinutes: 60,
  gases: [
    { id: 'O2', label: 'O2', unit: '%', min: 19.5, max: 23.5 },
    { id: 'LEL', label: 'LEL', unit: '%LEL', max: 10 },
  ],
}
const people: CsPerson[] = [
  { id: 'A1', name: '阿明', canAttend: true },
  { id: 'B1', name: '小華' },
  { id: 'C1', name: '大偉' },
  { id: 'E1', name: '小李' },
]
type Api = {
  scan: (c: string) => CsEntry | null
  enter: (c: string) => CsEntry | null
  exit: (c: string) => CsEntry | null
  setAttendant: (c: string | null) => CsEntry | null
  recordGas: (v?: Record<string, number>) => CsEntry | null
}
const ready = (): CsEntry[] => [
  { id: 'CSE-261212-001', at: START - 10 * MIN, kind: 'attendant', person: 'A1' },
  { id: 'CSE-261212-002', at: START - 5 * MIN, kind: 'gas', values: { O2: 20.9, LEL: 0 } },
]

function mountIt(initial: CsEntry[] = [], props: Record<string, unknown> = {}) {
  const log = ref<CsEntry[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptConfinedSpace, {
          space,
          people,
          operator: 'EHS1',
          sound: false,
          ...props,
          modelValue: log.value,
          'onUpdate:modelValue': (v: CsEntry[]) => (log.value = v),
          onEnter: (e: CsEntry) => events.push(['enter', e.person]),
          onExit: (e: CsEntry) => events.push(['exit', e.person]),
          onGas: (e: CsEntry) => events.push(['gas', e.values]),
          onAttendant: (e: CsEntry) => events.push(['attendant', e.person]),
          onEvacuate: (p: string[]) => events.push(['evacuate', p]),
          onReject: (k: string, c: string) => events.push(['reject', k, c]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptConfinedSpace).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-confined-space]')
  return { log, events, api, root }
}

describe('ChptConfinedSpace', () => {
  it('blocks entry until an attendant is assigned and the gas test passes', async () => {
    const { api, root, events } = mountIt()
    expect(root().find('[data-cse-attendant-name]').text()).toBe('尚未指派')
    expect(api.scan('B1')).toBeNull()
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('外面沒有監視人，不能進入')
    await root().findAll('[data-cse-mode] [role="radio"]')[1].trigger('click')
    api.scan('A1')
    await root().findAll('[data-cse-mode] [role="radio"]')[0].trigger('click')
    expect(api.scan('B1')).toBeNull()
    for (const [id, v] of [['O2', '20.9'], ['LEL', '0']]) {
      const i = root().find(`[data-cse-gas="${id}"] input`)
      await i.setValue(v)
      await i.trigger('blur')
    }
    await root().find('[data-cse-gas-record]').trigger('click')
    await nextTick()
    expect(root().find('[data-cse-gas-text]').text()).toBe('09:15 合格，有效到 10:15')
    expect(api.scan('b1')?.kind).toBe('in')
    expect(events).toEqual([
      ['reject', 'noAttendant', 'B1'],
      ['attendant', 'A1'],
      ['reject', 'noGas', 'B1'],
      ['gas', { O2: 20.9, LEL: 0 }],
      ['enter', 'B1'],
    ])
  })

  it('toggles entry and exit on scan and shows time inside', async () => {
    const { api, root, events, log } = mountIt(ready())
    api.scan('B1')
    await vi.advanceTimersByTimeAsync(12 * MIN)
    await nextTick()
    expect(root().find('[data-cse-person="B1"]').text()).toContain('09:15 進入，已 12 分')
    expect(root().find('[data-cse-count]').text()).toBe('在內 1 / 2 人')
    api.scan('B1')
    await nextTick()
    expect(root().find('[data-cse-message]').text()).toContain('小華 已離開，停留 12 分')
    expect(root().find('[data-cse-empty]').exists()).toBe(true)
    expect(events).toEqual([['enter', 'B1'], ['exit', 'B1']])
    expect(log.value[log.value.length - 1]).toMatchObject({ id: 'CSE-261212-004', by: 'EHS1' })
  })

  it('enforces the headcount and the attendant rules', async () => {
    const { api, events } = mountIt(ready())
    api.enter('B1')
    api.enter('C1')
    expect(api.enter('E1')).toBeNull()
    expect(api.enter('A1')).toBeNull()
    expect(api.setAttendant(null)).toBeNull()
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('裡面還有人，監視人不能離開')
    expect(api.setAttendant('C1')).toBeNull()
    expect(events.filter((e) => e[0] === 'reject')).toEqual([
      ['reject', 'full', 'E1'],
      ['reject', 'isAttendant', 'A1'],
      ['reject', 'peopleInside', 'A1'],
      ['reject', 'notAttendant', 'C1'],
    ])
  })

  it('requires a retest after the gas test expires', async () => {
    const { api, root, events } = mountIt(ready())
    await vi.advanceTimersByTimeAsync(50 * MIN)
    await nextTick()
    expect(root().find('[data-cse-gas-text]').text()).toBe('09:10 合格，5 分後要重測')
    await vi.advanceTimersByTimeAsync(10 * MIN)
    await nextTick()
    expect(root().attributes('data-gas')).toBe('stale')
    expect(api.enter('B1')).toBeNull()
    expect(events).toEqual([['reject', 'gasStale', 'B1']])
    expect(api.recordGas({ O2: 20.8 } as Record<string, number>)).toBeNull()
    expect(api.recordGas({ O2: 20.8, LEL: 1 })).not.toBeNull()
    expect(api.enter('B1')).not.toBeNull()
  })

  it('raises an evacuation alarm when a test fails with people inside', async () => {
    const { api, root, events } = mountIt(ready())
    api.enter('B1')
    api.enter('C1')
    api.recordGas({ O2: 18.5, LEL: 2 })
    await nextTick()
    expect(events.slice(-2)).toEqual([['gas', { O2: 18.5, LEL: 2 }], ['evacuate', ['B1', 'C1']]])
    expect(root().find('[data-cse-evacuate]').text()).toContain('氣體不合格，立即撤離：小華、大偉')
    expect(root().find('[data-cse-gas-text]').text()).toBe('09:15 測定不合格：O2')
    api.exit('B1')
    api.exit('C1')
    await nextTick()
    expect(root().find('[data-cse-evacuate]').exists()).toBe(false)
    expect(api.enter('B1')).toBeNull()
  })
})
