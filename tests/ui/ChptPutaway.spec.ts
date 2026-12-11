import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptPutaway from '@/components/library/ui/ChptPutaway.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { PutawayTask } from '@/components/library/shared/putaway'

const polite = () => document.querySelector<HTMLElement>('[data-chpt-announcer="polite"]')?.textContent ?? ''
const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

let wrapper: VueWrapper | null = null
beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

function mountPutaway(props: Record<string, unknown> = {}, initial?: PutawayTask[]) {
  const tasks = ref<PutawayTask[]>(
    initial ?? [
      { id: '1', item: 'P-100', location: 'A-01', qty: 5, unit: 'pcs' },
      { id: '2', item: 'P-200', location: 'B-03' },
    ],
  )
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptPutaway, {
          sound: false,
          ...props,
          modelValue: tasks.value,
          'onUpdate:modelValue': (v: PutawayTask[]) => (tasks.value = v),
          onSelect: (ts: PutawayTask[]) => events.push(['select', ts.map((x) => x.id)]),
          onConfirm: (x: PutawayTask, loc: string, r: boolean) => events.push(['confirm', x.id, loc, r]),
          onReject: (c: string, reason: string, exp: string | null) => events.push(['reject', c, reason, exp]),
          onUndo: (x: PutawayTask) => events.push(['undo', x.id]),
          onComplete: () => events.push(['complete']),
        }),
    },
    { attachTo: document.body },
  )
  return { tasks, events }
}
async function scan(code: string) {
  for (const key of code) {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    await vi.advanceTimersByTimeAsync(5)
  }
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  await vi.advanceTimersByTimeAsync(0)
  await nextTick()
}
const step = () => wrapper!.get('[data-chpt-putaway]').attributes('data-step')

describe('ChptPutaway', () => {
  it('puts away: item, then the right location', async () => {
    const { tasks, events } = mountPutaway()
    expect(step()).toBe('idle')
    await scan('p-100')
    expect(step()).toBe('location')
    expect(wrapper!.get('[data-putaway-target]').text()).toBe('A-01')
    expect(wrapper!.get('[data-putaway-active]').text()).toContain('5 pcs')
    await scan('B-03')
    expect(events).toContainEqual(['reject', 'B-03', 'wrong-location', 'A-01'])
    expect(step()).toBe('location')
    vi.advanceTimersByTime(200)
    expect(assertive()).toContain('A-01')
    await scan('a-01')
    expect(events).toContainEqual(['confirm', '1', 'A-01', false])
    expect(tasks.value[0]).toMatchObject({ done: true, actualLocation: 'A-01' })
    expect(step()).toBe('idle')
    expect(wrapper!.get('[data-putaway-progress]').text()).toContain('1 / 2')
  })

  it('rejects unknown and finished items, switches items, completes the list', async () => {
    const { events } = mountPutaway()
    await scan('ZZZ')
    expect(events.at(-1)).toEqual(['reject', 'ZZZ', 'unknown', null])
    await scan('P-100')
    await scan('P-200')
    expect(wrapper!.get('[data-putaway-target]').text()).toBe('B-03')
    await scan('B-03')
    await scan('P-200')
    expect(events.at(-1)).toEqual(['reject', 'P-200', 'done', 'B-03'])
    await scan('P-100')
    await scan('A-01')
    expect(events.at(-1)).toEqual(['complete'])
    vi.advanceTimersByTime(200)
    expect(polite()).toBeTruthy()
  })

  it('redirects to another location when allowed', async () => {
    const { tasks, events } = mountPutaway({ allowRedirect: true })
    await scan('P-100')
    await wrapper!.get('[data-putaway-redirect]').trigger('click')
    await scan('C-09')
    expect(events).toContainEqual(['confirm', '1', 'C-09', true])
    expect(tasks.value[0].actualLocation).toBe('C-09')
    expect(wrapper!.get('[data-putaway-task="1"]').text()).toContain('C-09')
  })

  it('picks: location, then the items there', async () => {
    const { tasks, events } = mountPutaway({ mode: 'pick' }, [
      { id: '1', item: 'P-100', location: 'A-01' },
      { id: '2', item: 'P-150', location: 'A-01' },
      { id: '3', item: 'P-200', location: 'B-03' },
    ])
    await scan('P-100')
    expect(events.at(-1)).toEqual(['reject', 'P-100', 'empty-location', 'A-01'])
    await scan('A-01')
    expect(step()).toBe('item')
    expect(wrapper!.findAll('[data-putaway-here] li')).toHaveLength(2)
    await scan('P-200')
    expect(events.at(-1)).toEqual(['reject', 'P-200', 'wrong-item', 'B-03'])
    await scan('P-150')
    expect(events).toContainEqual(['confirm', '2', 'A-01', false])
    expect(step()).toBe('item')
    await scan('P-100')
    expect(step()).toBe('idle')
    await scan('X-99')
    expect(events.at(-1)).toEqual(['reject', 'X-99', 'empty-location', null])
    expect(tasks.value.filter((x) => x.done)).toHaveLength(2)
  })

  it('undoes a finished task and cancels the current step', async () => {
    const { tasks, events } = mountPutaway()
    await scan('P-100')
    await scan('A-01')
    await wrapper!.get('[data-putaway-task="1"] [data-putaway-undo]').trigger('click')
    expect(events.at(-1)).toEqual(['undo', '1'])
    expect(tasks.value[0].done).toBeUndefined()
    await scan('P-200')
    await wrapper!.get('[data-putaway-cancel]').trigger('click')
    expect(step()).toBe('idle')
  })

  it('ignores scans when disabled', async () => {
    const { events } = mountPutaway({ disabled: true })
    await scan('P-100')
    expect(events).toEqual([])
  })
})
