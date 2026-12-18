import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptBreakRelief from '@/components/library/ui/ChptBreakRelief.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { BrBreak, BrEntry, BrPerson, BrStation } from '@/components/library/shared/breakRelief'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const MIN = 60_000
const START = new Date(2026, 11, 18, 10, 0).getTime()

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

const stations: BrStation[] = [
  { id: 'S1', name: '組裝 1' },
  { id: 'S2', name: '組裝 2' },
  { id: 'S3', name: '測試' },
]
const people: BrPerson[] = [
  { id: 'A', name: '阿明', station: 'S1' },
  { id: 'B', name: '小華', station: 'S2' },
  { id: 'C', name: '大偉', station: 'S3' },
  { id: 'R1', name: '頂班一', canCover: ['S1', 'S2'] },
  { id: 'R2', name: '頂班二', canCover: ['S1', 'S3'] },
]
type Api = { scan: (c: string) => BrEntry | null; sendBreak: (p: string, r?: string) => BrEntry | null; back: (p: string) => BrEntry | null; onBreak: BrBreak[] }

function mountIt(initial: BrEntry[] = [], props: Record<string, unknown> = {}) {
  const log = ref<BrEntry[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptBreakRelief, {
          stations,
          people,
          operator: 'LD1',
          sound: false,
          ...props,
          modelValue: log.value,
          'onUpdate:modelValue': (v: BrEntry[]) => (log.value = v),
          onBreak: (e: BrEntry) => events.push(['break', e.person, e.reliever]),
          onBack: (e: BrEntry) => events.push(['back', e.person]),
          onOverdue: (p: string) => events.push(['overdue', p]),
          onReject: (k: string, c: string) => events.push(['reject', k, c]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptBreakRelief).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-break-relief]')
  return { log, events, api, root }
}

describe('ChptBreakRelief', () => {
  it('sends an operator on break with the picked reliever', async () => {
    const { root, events, log } = mountIt()
    await root().find('[data-br-out="B"]').trigger('click')
    expect(root().find('[data-br-pick="S2"]').exists()).toBe(true)
    await root().find('[data-br-confirm="S2"]').trigger('click')
    expect(events).toEqual([['break', 'B', 'R1']])
    expect(log.value[0]).toMatchObject({ id: 'BR-261218-001', kind: 'out', by: 'LD1' })
    await nextTick()
    expect(root().find('[data-br-station="S2"]').attributes('data-state')).toBe('onBreak')
    expect(root().find('[data-br-cover="S2"]').text()).toBe('頂班一 頂班中，剩 30 分')
    expect(root().find('[data-br-reliever-chip="R1"]').text()).toContain('頂班一：頂 組裝 2')
    expect(root().find('[data-br-summary]').text()).toBe('休息中 1 人，已休 0 / 3')
  })

  it('toggles break and return on scan and warns once when overdue', async () => {
    const { api, root, events } = mountIt()
    api.scan('a')
    await vi.advanceTimersByTimeAsync(30 * MIN + 29_000)
    expect(root().find('[data-br-station="S1"]').attributes('data-state')).toBe('onBreak')
    await vi.advanceTimersByTimeAsync(1200)
    expect(root().find('[data-br-station="S1"]').attributes('data-state')).toBe('overdue')
    expect(root().find('[data-br-cover="S1"]').text()).toBe('頂班一 頂班中，已逾時 1 分')
    expect(assertive()).toContain('阿明 休息逾時，組裝 1 請確認')
    await vi.advanceTimersByTimeAsync(5 * MIN)
    api.scan('A')
    await nextTick()
    expect(events).toEqual([['break', 'A', 'R1'], ['overdue', 'A'], ['back', 'A']])
    expect(root().find('[data-br-station="S1"]').attributes('data-state')).toBe('done')
    expect(root().find('[data-br-message]').text()).toContain('阿明 已回崗，休息 36 分')
  })

  it('rejects a second break, busy relievers and stations nobody can cover', async () => {
    const { api, events } = mountIt([
      { id: 'x1', at: START - 60 * MIN, kind: 'out', person: 'C', reliever: 'R2' },
      { id: 'x2', at: START - 30 * MIN, kind: 'back', person: 'C' },
    ])
    expect(api.sendBreak('C')).toBeNull()
    api.sendBreak('B')
    expect(api.sendBreak('A', 'R1')).toBeNull()
    expect(api.sendBreak('A', 'B')).toBeNull()
    expect(api.sendBreak('R2')).toBeNull()
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('頂班二 是頂班員，沒有固定站別')
    expect(events).toEqual([
      ['reject', 'hadBreak', 'C'],
      ['break', 'B', 'R1'],
      ['reject', 'relieverBusy', 'R1'],
      ['reject', 'relieverBusy', 'B'],
      ['reject', 'noStation', 'R2'],
    ])
  })

  it('offers only free qualified relievers and blocks when there are none', async () => {
    const { api, root, events } = mountIt()
    api.sendBreak('A', 'R2')
    await nextTick()
    await root().find('[data-br-out="C"]').trigger('click')
    expect(events[1]).toEqual(['reject', 'noReliever', 'C'])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('沒有可以頂 測試 的人')
    expect(root().find('[data-br-pick="S3"]').exists()).toBe(false)
  })

  it('ignores entries before the shift start', async () => {
    const { root } = mountIt([{ id: 'x1', at: START - 9 * 60 * MIN, kind: 'out', person: 'A', reliever: 'R1' }], { shiftStart: START - 60 * MIN })
    await nextTick()
    expect(root().find('[data-br-station="S1"]').attributes('data-state')).toBe('working')
    expect(root().find('[data-br-summary]').text()).toBe('休息中 0 人，已休 0 / 3')
  })
})
