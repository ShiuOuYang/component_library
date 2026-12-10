import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptProcessTimers from '@/components/library/ui/ChptProcessTimers.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { ProcessTimer } from '@/components/library/shared/processTimers'

const MIN = 60_000
const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(Date.UTC(2026, 11, 10, 8))
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

type Api = { start: (id: string, o?: { duration?: number; note?: string }) => boolean; stop: (id: string) => boolean; pause: (id: string) => boolean }

function mountTimers(props: Record<string, unknown> = {}, initial?: ProcessTimer[]) {
  const timers = ref<ProcessTimer[]>(
    initial ?? [
      { id: 'o1', label: 'Oven 1', duration: 10 * MIN },
      { id: 'o2', label: 'Oven 2', duration: 20 * MIN },
    ],
  )
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptProcessTimers, {
          sound: false,
          ...props,
          modelValue: timers.value,
          'onUpdate:modelValue': (v: ProcessTimer[]) => (timers.value = v),
          onStart: (x: ProcessTimer) => events.push(['start', x.id, x.target]),
          onPause: (x: ProcessTimer) => events.push(['pause', x.id]),
          onResume: (x: ProcessTimer) => events.push(['resume', x.id]),
          onStop: (x: ProcessTimer, ms: number) => events.push(['stop', x.id, ms]),
          onDue: (x: ProcessTimer) => events.push(['due', x.id]),
          onAcknowledge: (x: ProcessTimer) => events.push(['ack', x.id]),
          onTake: (x: ProcessTimer, ms: number) => events.push(['take', x.id, ms]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptProcessTimers).vm as unknown as Api
  return { timers, events, api }
}
const card = (id: string) => wrapper!.get(`[data-timer="${id}"]`)
const clock = (id: string) => card(id).get('[data-timer-clock]').text()

describe('ChptProcessTimers', () => {
  it('starts a slot and counts down to due', async () => {
    const { timers, events } = mountTimers()
    expect(card('o1').attributes('data-state')).toBe('idle')
    expect(clock('o1')).toBe('10:00')
    await card('o1').get('[data-timer-start]').trigger('click')
    expect(events).toContainEqual(['start', 'o1', 10 * MIN])
    expect(timers.value[0].startedAt).toBe(Date.now())
    await vi.advanceTimersByTimeAsync(4 * MIN)
    expect(clock('o1')).toBe('06:00')
    await vi.advanceTimersByTimeAsync(5 * MIN + 30_000)
    expect(card('o1').get('[data-timer-state]').text()).toBe('快到了')
    await vi.advanceTimersByTimeAsync(31_000)
    expect(card('o1').attributes('data-state')).toBe('done')
    expect(events.filter((e) => e[0] === 'due')).toEqual([['due', 'o1']])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('Oven 1')
    await vi.advanceTimersByTimeAsync(2 * MIN)
    expect(clock('o1')).toMatch(/^\+02:0[01]$/)
    expect(events.filter((e) => e[0] === 'due')).toHaveLength(1)
  })

  it('takes out a done slot and reports the overdue time', async () => {
    const { timers, events } = mountTimers()
    await card('o1').get('[data-timer-start]').trigger('click')
    await vi.advanceTimersByTimeAsync(13 * MIN)
    await card('o1').get('[data-timer-ack]').trigger('click')
    expect(events).toContainEqual(['ack', 'o1'])
    expect(card('o1').find('[data-timer-ack]').exists()).toBe(false)
    await card('o1').get('[data-timer-take]').trigger('click')
    const take = events.find((e) => e[0] === 'take')!
    expect(take[1]).toBe('o1')
    expect(Math.round((take[2] as number) / MIN)).toBe(3)
    expect(timers.value[0].startedAt).toBeNull()
    expect(card('o1').attributes('data-state')).toBe('idle')
  })

  it('pauses and resumes without losing time', async () => {
    const { events } = mountTimers()
    await card('o2').get('[data-timer-start]').trigger('click')
    await vi.advanceTimersByTimeAsync(5 * MIN)
    await card('o2').get('[data-timer-pause]').trigger('click')
    expect(card('o2').attributes('data-state')).toBe('paused')
    await vi.advanceTimersByTimeAsync(30 * MIN)
    expect(clock('o2')).toBe('15:00')
    await card('o2').get('[data-timer-resume]').trigger('click')
    await vi.advanceTimersByTimeAsync(MIN)
    expect(clock('o2')).toBe('14:00')
    expect(events.map((e) => e[0])).toEqual(['start', 'pause', 'resume'])
  })

  it('needs two clicks to stop', async () => {
    const { events } = mountTimers()
    await card('o1').get('[data-timer-start]').trigger('click')
    await vi.advanceTimersByTimeAsync(2 * MIN)
    await card('o1').get('[data-timer-stop]').trigger('click')
    expect(card('o1').get('[data-timer-stop]').text()).toContain('確定停止？')
    expect(card('o1').attributes('data-state')).toBe('running')
    await card('o1').get('[data-timer-stop]').trigger('click')
    expect(card('o1').attributes('data-state')).toBe('idle')
    expect(events.at(-1)).toEqual(['stop', 'o1', 2 * MIN])
    // confirmation expires
    await card('o2').get('[data-timer-start]').trigger('click')
    await card('o2').get('[data-timer-stop]').trigger('click')
    await vi.advanceTimersByTimeAsync(3100)
    expect(card('o2').get('[data-timer-stop]').text()).not.toContain('確定')
  })

  it('offers presets and supports starting several slots in one tick', async () => {
    const { timers, api } = mountTimers({ presets: [{ label: '4h', duration: 240 * MIN }, { label: '30m', duration: 30 * MIN }] })
    expect(card('o1').findAll('[data-timer-preset]')).toHaveLength(2)
    expect(api.start('o1', { duration: 240 * MIN, note: 'LOT-9' })).toBe(true)
    expect(api.start('o2')).toBe(true)
    expect(api.start('o2')).toBe(false)
    await nextTick()
    expect(timers.value.map((x) => x.target)).toEqual([240 * MIN, 20 * MIN])
    expect(card('o1').get('[data-timer-note]').text()).toBe('LOT-9')
    await card('o2').get('[data-timer-stop]').trigger('click')
    await nextTick()
    expect(api.stop('o2')).toBe(true)
    await nextTick()
    await card('o2').findAll('[data-timer-preset]')[1].trigger('click')
    expect(timers.value[1].target).toBe(30 * MIN)
  })

  it('does not re-announce slots that were already done when mounted', async () => {
    const start = Date.now() - 30 * MIN
    const { events } = mountTimers({}, [{ id: 'o1', label: 'Oven 1', duration: 10 * MIN, target: 10 * MIN, startedAt: start, pausedTotal: 0 }])
    await vi.advanceTimersByTimeAsync(2000)
    expect(card('o1').attributes('data-state')).toBe('done')
    expect(clock('o1')).toBe('+20:02')
    expect(events.filter((e) => e[0] === 'due')).toEqual([])
    expect(wrapper!.get('[data-timers-summary]').text()).toContain('1')
  })

  it('hides controls when disabled', () => {
    mountTimers({ disabled: true })
    expect(wrapper!.find('[data-timer-start]').exists()).toBe(false)
  })
})
