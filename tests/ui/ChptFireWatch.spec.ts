import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptFireWatch from '@/components/library/ui/ChptFireWatch.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { FwWatch } from '@/components/library/shared/fireWatch'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const T0 = new Date(2026, 11, 18, 14, 0).getTime()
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

type Api = { start: (d: { location: string; watcher: string; permit?: string }) => FwWatch | null; close: (id: string) => FwWatch | null; check: (id: string) => FwWatch | null }

function mountIt(props: Record<string, unknown> = {}, initial: FwWatch[] = []) {
  const watches = ref<FwWatch[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptFireWatch, {
          operator: 'EHS',
          ...props,
          modelValue: watches.value,
          'onUpdate:modelValue': (v: FwWatch[]) => (watches.value = v),
          onStart: (x: FwWatch) => events.push(['start', x.id]),
          onCheck: (x: FwWatch) => events.push(['check', x.checks.length]),
          onOverdue: (x: FwWatch) => events.push(['overdue', x.id]),
          onAlarm: (x: FwWatch) => events.push(['alarm', x.alarm?.note]),
          onClose: (x: FwWatch) => events.push(['close', x.id]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const w = wrapper
  const api = w.findComponent(ChptFireWatch).vm as unknown as Api
  // 綁定本測試的 wrapper，避免逾時的測試操作到下一個測試的組件
  const root = () => w.find('[data-chpt-fire-watch]')
  return { watches, events, api, root }
}
// 組件每秒更新一次；直接把系統時間跳到目標前 1 秒再推進 1 秒，不必逐秒重算畫面
async function jump(ms: number): Promise<void> {
  vi.setSystemTime(Date.now() + ms - 1000)
  await vi.advanceTimersByTimeAsync(1000)
}
const card = (root: () => ReturnType<VueWrapper['find']>) => root().find('[data-fw-watch="FW-261218-01"]')
const states = (root: () => ReturnType<VueWrapper['find']>) => card(root).findAll('[data-fw-window]').map((x) => x.attributes('data-state'))

describe('ChptFireWatch', () => {
  it('validates and starts a watch with a countdown', async () => {
    const { root, events, watches } = mountIt()
    expect(root().find('[data-fw-empty]').exists()).toBe(true)
    await root().find('[data-fw-form]').trigger('submit')
    await root().find('[data-fw-location] input').setValue('B 棟 2F 管架')
    await root().find('[data-fw-permit] input').setValue('HW-0412')
    await root().find('[data-fw-watcher] input').setValue('林志明')
    await root().find('[data-fw-form]').trigger('submit')
    expect(events).toEqual([['reject', 'noLocation'], ['start', 'FW-261218-01']])
    expect(watches.value[0]).toMatchObject({ location: 'B 棟 2F 管架', permit: 'HW-0412', watcher: '林志明', checks: [], by: 'EHS' })
    await vi.advanceTimersByTimeAsync(61_000)
    expect(card(root).find('[data-fw-remaining]').text()).toBe('剩 58:59')
    expect(card(root).find('[data-fw-due]').text()).toBe('下次巡查 14:15 前（還有 13:59）')
    expect(states(root)).toEqual(['open', 'pending', 'pending', 'pending'])
  })

  it('warns once when a check is missed and lets the watch restart', async () => {
    const { root, events, api } = mountIt()
    api.start({ location: '倉庫', watcher: '王' })
    await jump(17 * M + 1000)
    expect(card(root).attributes('data-state')).toBe('checkDue')
    expect(states(root)[0]).toBe('missed')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('倉庫 漏了巡查（監火人 王）')
    await vi.advanceTimersByTimeAsync(5000)
    expect(events.filter((e) => e[0] === 'overdue')).toHaveLength(1)
    await card(root).find('[data-fw-restart]').trigger('click')
    expect(card(root).attributes('data-state')).toBe('watching')
    expect(card(root).text()).toContain('重新計時 1 次')
    expect(card(root).find('[data-fw-remaining]').text()).toBe('剩 60:00')
  })

  // 快轉一小時、每秒重繪一次：單獨跑約 2 秒，整套同時跑時會超過預設的 5 秒
  it('closes only after the time is up with every interval checked', async () => {
    const { root, events, api, watches } = mountIt()
    api.start({ location: '鍋爐房', watcher: '陳' })
    for (const at of [5, 20, 35, 50]) {
      await jump((at === 5 ? 5 : 15) * M)
      await card(root).find('[data-fw-check]').trigger('click')
    }
    expect(states(root)).toEqual(['done', 'done', 'done', 'done'])
    expect(api.close('FW-261218-01')).toBeNull()
    await jump(10 * M + 1000)
    expect(card(root).attributes('data-state')).toBe('canClose')
    await card(root).find('[data-fw-close]').trigger('click')
    expect(events.slice(-2)).toEqual([['reject', 'notElapsed'], ['close', 'FW-261218-01']])
    expect(watches.value[0].checks).toHaveLength(4)
    await nextTick()
    expect(root().find('[data-fw-closed="FW-261218-01"]').text()).toContain('陳・巡查 4 次')
    expect(root().find('[data-fw-empty]').exists()).toBe(true)
  }, 20_000)

  it('raises an alarm, blocks closing and restarts after it is handled', async () => {
    const { root, events, api } = mountIt()
    api.start({ location: '屋頂', watcher: '張' })
    await jump(3 * M)
    await card(root).find('[data-fw-report]').trigger('click')
    await card(root).find('[data-fw-alarm-input] input').setValue('保溫棉冒煙')
    await card(root).find('[data-fw-alarm-confirm]').trigger('click')
    expect(card(root).attributes('data-state')).toBe('alarm')
    expect(card(root).find('[data-fw-alarm-note]').text()).toBe('14:03 回報異常：保溫棉冒煙')
    expect(api.close('FW-261218-01')).toBeNull()
    await jump(20 * M)
    expect(events.filter((e) => e[0] === 'overdue')).toHaveLength(0)
    await card(root).find('[data-fw-resolve]').trigger('click')
    expect(card(root).attributes('data-state')).toBe('watching')
    expect(events).toEqual([['start', 'FW-261218-01'], ['alarm', '保溫棉冒煙'], ['reject', 'alarmOpen']])
  })

  it('uses custom timing and shows watches read-only when disabled', () => {
    const initial: FwWatch[] = [{ id: 'FW-261218-01', location: 'A', watcher: 'B', startedAt: T0 - 12 * M, checks: [{ at: T0 - 6 * M }], restarts: 0 }]
    const { root, api } = mountIt({ duration: 30, interval: 10, disabled: true }, initial)
    expect(root().find('[data-fw-rule]').text()).toBe('動火結束後監視 30 分鐘，每 10 分鐘巡查一次')
    expect(states(root)).toEqual(['done', 'open', 'pending'])
    expect(root().find('[data-fw-form]').exists()).toBe(false)
    expect(card(root).find('[data-fw-check]').exists()).toBe(false)
    expect(api.start({ location: 'X', watcher: 'Y' })).toBeNull()
  })
})
