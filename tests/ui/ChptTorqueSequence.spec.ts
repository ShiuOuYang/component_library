import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptTorqueSequence from '@/components/library/ui/ChptTorqueSequence.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { TorqueAttempt, TorquePoint, TorqueReading } from '@/components/library/shared/torqueSequence'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

type Api = { submit: (r: TorqueReading) => TorqueAttempt | null; select: (id: string) => boolean; reset: () => void }
const points: TorquePoint[] = [
  { id: 'p1', label: 'M4-1', x: 0.2, y: 0.2 },
  { id: 'p2', label: 'M4-2', x: 0.8, y: 0.2 },
  { id: 'p3', label: 'M5', x: 0.5, y: 0.8, min: 4, max: 4.6 },
]

function mountSeq(props: Record<string, unknown> = {}) {
  const attempts = ref<TorqueAttempt[]>([])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptTorqueSequence, {
          sound: false,
          points,
          spec: { min: 2, max: 2.4 },
          ...props,
          modelValue: attempts.value,
          'onUpdate:modelValue': (v: TorqueAttempt[]) => (attempts.value = v),
          onRetry: (p: TorquePoint, a: TorqueAttempt) => events.push(['retry', p.id, a.check]),
          onPass: (list: TorqueAttempt[]) => events.push(['pass', list.length]),
          onFail: (p: TorquePoint) => events.push(['fail', p.id]),
          onReset: () => events.push(['reset']),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptTorqueSequence).vm as unknown as Api
  return { attempts, events, api }
}
const state = (id: string) => wrapper!.get(`[data-torque-point="${id}"]`).attributes('data-state')

describe('ChptTorqueSequence', () => {
  it('shows the points and the current spec', () => {
    mountSeq()
    expect(wrapper!.findAll('[data-torque-point]')).toHaveLength(3)
    expect(state('p1')).toBe('current')
    expect(wrapper!.get('[data-torque-current]').text()).toContain('1. M4-1')
    expect(wrapper!.get('[data-torque-spec]').text()).toBe('扭力 2–2.4 N·m')
    expect(wrapper!.get('[data-torque-count]').text()).toBe('已完成 0 / 3')
  })

  it('goes through the sequence, including a per-point spec, and passes', async () => {
    const { attempts, events, api } = mountSeq()
    // 同一個 tick 連續送也不會掉
    api.submit({ torque: 2.2 })
    api.submit({ torque: 2.3 })
    await nextTick()
    expect(attempts.value.map((a) => a.pointId)).toEqual(['p1', 'p2'])
    expect(state('p3')).toBe('current')
    expect(wrapper!.get('[data-torque-spec]').text()).toBe('扭力 4–4.6 N·m')
    expect(api.submit({ torque: 4.2 })?.check).toBe('ok')
    await nextTick()
    expect(events).toEqual([['pass', 3]])
    expect(wrapper!.get('[data-chpt-torque-sequence]').attributes('data-result')).toBe('pass')
    expect(wrapper!.get('[data-torque-headline]').text()).toBe('全部合格')
    expect(api.submit({ torque: 2.2 })).toBeNull()
  })

  it('asks for a retry, then fails after the max attempts', async () => {
    const { events, api } = mountSeq({ maxAttempts: 2 })
    api.submit({ torque: 1.5 })
    await nextTick()
    expect(state('p1')).toBe('retry')
    expect(events).toEqual([['retry', 'p1', 'low']])
    expect(wrapper!.get('[data-torque-last]').text()).toContain('扭力不足')
    expect(wrapper!.get('[data-torque-last]').text()).toContain('還可以重鎖 1 次')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('M4-1 扭力不足，請重鎖')
    api.submit({ torque: 3 })
    await nextTick()
    expect(events.at(-1)).toEqual(['fail', 'p1'])
    expect(state('p1')).toBe('ng')
    expect(wrapper!.get('[data-torque-headline]').text()).toContain('M4-1 重鎖次數用完')
  })

  it('lets the operator choose the point when not ordered', async () => {
    const { attempts, api } = mountSeq({ ordered: false })
    await wrapper!.get('[data-torque-point="p3"]').trigger('click')
    expect(wrapper!.get('[data-torque-current]').text()).toContain('3. M5')
    api.submit({ torque: 4.1 })
    await nextTick()
    expect(attempts.value[0].pointId).toBe('p3')
    expect(state('p1')).toBe('current')
    expect(api.select('p3')).toBe(false)
  })

  it('takes manual input with angle, and resets for the next part', async () => {
    const { attempts, events } = mountSeq({ manual: true, spec: { min: 2, max: 2.4, angleMin: 30 } })
    await wrapper!.get('[data-torque-input]').setValue('2.1')
    await wrapper!.get('[data-torque-angle]').setValue('45')
    await wrapper!.get('[data-torque-manual]').trigger('submit')
    expect(attempts.value[0]).toMatchObject({ pointId: 'p1', torque: 2.1, angle: 45, check: 'ok' })
    expect(wrapper!.get('[data-torque-row="p1"] [data-torque-value]').text()).toBe('2.1 N·m / 45°')
    await wrapper!.get('[data-torque-reset]').trigger('click')
    expect(attempts.value).toEqual([])
    expect(events.at(-1)).toEqual(['reset'])
  })

  it('auto-resets after passing', async () => {
    const { attempts, api } = mountSeq({ autoReset: 1500, points: points.slice(0, 1) })
    api.submit({ torque: 2.2 })
    await nextTick()
    expect(attempts.value).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(1600)
    expect(attempts.value).toEqual([])
  })
})
