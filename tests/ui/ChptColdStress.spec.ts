import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptColdStress from '@/components/library/ui/ChptColdStress.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { ColdEntry } from '@/components/library/shared/coldStress'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const T0 = new Date(2026, 11, 18, 8, 0).getTime()
const M = 60_000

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

type Api = { enter: (p?: string) => ColdEntry | null; exit: (p: string) => ColdEntry | null }

function mountIt(props: Record<string, unknown> = {}, initial: ColdEntry[] = []) {
  const entries = ref<ColdEntry[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptColdStress, {
          temperature: -30,
          wind: 16,
          ...props,
          modelValue: entries.value,
          'onUpdate:modelValue': (v: ColdEntry[]) => (entries.value = v),
          onEnter: (e: ColdEntry) => events.push(['enter', e.person, e.maxWork]),
          onExit: (e: ColdEntry) => events.push(['exit', e.person]),
          onOverdue: (e: ColdEntry) => events.push(['overdue', e.person]),
          onReject: (k: string, p: string) => events.push(['reject', k, p]),
        }),
    },
    { attachTo: document.body },
  )
  const w = wrapper
  const api = w.findComponent(ChptColdStress).vm as unknown as Api
  const root = () => w.find('[data-chpt-cold-stress]')
  return { entries, events, api, root }
}

// 組件每秒更新一次；直接把系統時間跳到目標前 1 秒再推進 1 秒，不必逐秒重算畫面
async function jump(ms: number): Promise<void> {
  vi.setSystemTime(Date.now() + ms - 1000)
  await vi.advanceTimersByTimeAsync(1000)
}

describe('ChptColdStress', () => {
  it('shows wind chill, risk and the schedule', async () => {
    const { root } = mountIt()
    expect(root().find('[data-cw-wct]').text()).toBe('-41.8 °C')
    expect(root().find('[data-cw-panel]').attributes('data-risk')).toBe('veryHigh')
    expect(root().find('[data-cw-schedule]').text()).toContain('每段最長 55 分鐘；4 小時內暖身 3 次，每次 10 分鐘')
    const temp = root().find('[data-cw-temp] input')
    await temp.setValue('-15')
    await temp.trigger('blur')
    expect(root().find('[data-cw-schedule]').text()).toContain('一般休息即可')
  })

  it('logs entries with a countdown and warns once when over time', async () => {
    const { root, events } = mountIt()
    await root().find('[data-cw-person] input').setValue('E101')
    await root().find('[data-cw-form]').trigger('submit')
    await jump(5 * M)
    expect(root().find('[data-cw-entry="E101"] [data-cw-time]').text()).toBe('剩 50:00')
    await jump(50 * M + 1000)
    expect(root().find('[data-cw-entry="E101"]').attributes('data-over')).toBe('true')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('E101 超過最長作業時間，請立即出冷區暖身')
    await vi.advanceTimersByTimeAsync(3000)
    expect(events).toEqual([['enter', 'E101', 55], ['overdue', 'E101']])
  })

  it('requires a full warm-up before re-entering', async () => {
    const { root, api, events, entries } = mountIt({ operator: 'L1' })
    api.enter('E202')
    await jump(30 * M)
    await root().find('[data-cw-exit="E202"]').trigger('click')
    expect(entries.value[0]).toMatchObject({ person: 'E202', at: T0, out: T0 + 30 * M, by: 'L1' })
    await jump(4 * M)
    expect(root().find('[data-cw-warm="E202"]').text()).toBe('local_cafeE202 剩 6:00')
    expect(api.enter('E202')).toBeNull()
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('E202 還在暖身，6:00 後才能再進入')
    await jump(6 * M)
    expect(api.enter('E202')).not.toBeNull()
    expect(events.map((e) => e[0])).toEqual(['enter', 'exit', 'reject', 'enter'])
    expect(root().find('[data-cw-record]').text()).toContain('停留 30 分')
  })

  it('blocks entry when work must stop and rejects duplicates', async () => {
    const { api, root, events } = mountIt({ temperature: -40, wind: 8 })
    expect(root().find('[data-cw-schedule]').text()).toContain('停止非緊急作業')
    expect(root().find('[data-cw-enter]').attributes('disabled')).toBeDefined()
    expect(api.enter('X')).toBeNull()
    wrapper!.unmount()
    const second = mountIt({ temperature: -10, wind: 0 })
    second.api.enter('Y')
    second.api.enter('Y')
    expect(second.api.exit('Z')).toBeNull()
    expect(events).toEqual([['reject', 'cease', 'X']])
    expect(second.events).toEqual([['enter', 'Y', null], ['reject', 'inside', 'Y'], ['reject', 'notInside', 'Z']])
    await jump(2 * M)
    expect(second.root().find('[data-cw-entry="Y"] [data-cw-time]').text()).toBe('已 2:00')
  })

  it('shows people inside read-only when disabled', () => {
    const initial: ColdEntry[] = [{ id: 'CW-1', person: 'P1', at: T0 - 10 * M, maxWork: 40 }]
    const { root, api } = mountIt({ disabled: true }, initial)
    expect(root().find('[data-cw-form]').exists()).toBe(false)
    expect(root().find('[data-cw-exit="P1"]').exists()).toBe(false)
    expect(root().find('[data-cw-entry="P1"] [data-cw-time]').text()).toBe('剩 30:00')
    expect(api.exit('P1')).toBeNull()
  })
})
