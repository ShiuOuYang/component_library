import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptLoneWorker from '@/components/library/ui/ChptLoneWorker.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { LoneSession } from '@/components/library/shared/loneWorker'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const T0 = new Date(2026, 11, 18, 9, 0).getTime()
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

/** 長時間快轉：直接跳到目標前 1 秒再推進一個 tick，避免逐秒執行 */
async function jump(ms: number) {
  vi.setSystemTime(Date.now() + ms - 1000)
  await vi.advanceTimersByTimeAsync(1000)
}

type Api = {
  start: (i?: { name: string; location: string; interval?: number }) => LoneSession | null
  checkIn: (id: string) => LoneSession | null
  panic: (id: string) => LoneSession | null
  end: (id: string) => LoneSession | null
}

function mountIt(props: Record<string, unknown> = {}, initial: LoneSession[] = []) {
  const sessions = ref<LoneSession[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptLoneWorker, {
          operator: '中控 張',
          ...props,
          modelValue: sessions.value,
          'onUpdate:modelValue': (v: LoneSession[]) => (sessions.value = v),
          onStart: (s: LoneSession) => events.push(['start', s.id, s.interval]),
          onCheckIn: (s: LoneSession) => events.push(['check-in', s.id]),
          onOverdue: (s: LoneSession) => events.push(['overdue', s.id]),
          onPanic: (s: LoneSession) => events.push(['panic', s.id]),
          onEnd: (s: LoneSession) => events.push(['end', s.id]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const lw = wrapper.findComponent(ChptLoneWorker)
  return { sessions, events, lw, api: lw.vm as unknown as Api }
}

describe('ChptLoneWorker', () => {
  it('開始作業後倒數，報平安重新計時', async () => {
    const { lw, sessions, events } = mountIt()
    expect(lw.find('[data-lw-empty]').exists()).toBe(true)
    await lw.find('[data-lw-name] input').setValue('陳師傅')
    await lw.find('[data-lw-location] input').setValue('屋頂水塔')
    lw.findComponent({ name: 'ChptSelect' }).vm.$emit('update:modelValue', 15)
    await lw.find('[data-lw-form]').trigger('submit')
    expect(events).toEqual([['start', 'LW-261218-001', 15]])
    expect(sessions.value[0]).toMatchObject({ name: '陳師傅', location: '屋頂水塔', startedAt: T0, by: '中控 張' })
    const card = () => lw.find('[data-lw-session="LW-261218-001"]')
    expect(card().find('[data-lw-clock]').text()).toBe('15:00')
    await jump(10 * M)
    expect(card().find('[data-lw-clock]').text()).toBe('5:00')
    expect(card().attributes('data-state')).toBe('ok')
    await card().find('[data-lw-check="LW-261218-001"]').trigger('click')
    expect(events[1]).toEqual(['check-in', 'LW-261218-001'])
    expect(card().find('[data-lw-clock]').text()).toBe('15:00')
    expect(card().text()).toContain('已回報 1 次')
    expect(lw.find('[data-lw-message]').text()).toContain('陳師傅 已報平安')
  })

  it('逾時進入寬限期，寬限期後發出一次 overdue', async () => {
    const { lw, api, events } = mountIt({ graceMinutes: 5 })
    api.start({ name: 'A', location: 'B2 機房', interval: 30 })
    await jump(31 * M)
    const card = () => lw.find('[data-lw-session="LW-261218-001"]')
    expect(card().attributes('data-state')).toBe('due')
    expect(card().find('[data-lw-clock]').text()).toBe('+1:00')
    await jump(5 * M)
    expect(card().attributes('data-state')).toBe('overdue')
    await vi.advanceTimersByTimeAsync(3000)
    expect(events.filter((e) => e[0] === 'overdue')).toEqual([['overdue', 'LW-261218-001']])
    expect(lw.find('[data-lw-message]').attributes('data-tone')).toBe('bad')
    expect(lw.find('[data-lw-summary]').text()).toBe('1 人作業中，1 人需處理')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('A（B2 機房）逾時未回報')
    api.checkIn('LW-261218-001')
    await jump(36 * M)
    expect(events.filter((e) => e[0] === 'overdue')).toHaveLength(2)
  })

  it('求救排在最前面；結束後移到紀錄', async () => {
    const { lw, api, events, sessions } = mountIt()
    api.start({ name: 'A', location: 'X' })
    api.start({ name: 'B', location: 'Y' })
    await lw.vm.$nextTick()
    await lw.find('[data-lw-panic="LW-261218-002"]').trigger('click')
    expect(lw.findAll('[data-lw-session]').map((c) => c.attributes('data-lw-session'))).toEqual(['LW-261218-002', 'LW-261218-001'])
    expect(lw.find('[data-lw-session="LW-261218-002"]').attributes('data-state')).toBe('panic')
    expect(lw.find('[data-lw-message]').text()).toContain('B 在 Y 求救')
    await jump(10 * M)
    expect(lw.find('[data-lw-message]').exists()).toBe(true)
    await lw.find('[data-lw-end="LW-261218-002"]').trigger('click')
    expect(sessions.value[1].endedAt).toBe(Date.now())
    expect(lw.find('[data-lw-entry="LW-261218-002"]').text()).toContain('警報 1 次')
    expect(api.checkIn('LW-261218-002')).toBeNull()
    expect(events.slice(2)).toEqual([
      ['panic', 'LW-261218-002'],
      ['end', 'LW-261218-002'],
      ['reject', 'ended'],
    ])
  })

  it('缺欄位、重複或找不到時拒絕；停用時唯讀', () => {
    const { api, events } = mountIt()
    expect(api.start({ name: '', location: 'X' })).toBeNull()
    expect(api.start({ name: 'A', location: ' ' })).toBeNull()
    api.start({ name: 'A', location: 'X' })
    expect(api.start({ name: 'A', location: 'Z' })).toBeNull()
    expect(api.panic('nope')).toBeNull()
    expect(events.filter((e) => e[0] === 'reject')).toEqual([
      ['reject', 'noName'],
      ['reject', 'noLocation'],
      ['reject', 'duplicate'],
      ['reject', 'notFound'],
    ])
    wrapper?.unmount()
    const m = mountIt({ disabled: true }, [{ id: 'L1', name: 'A', location: 'X', startedAt: T0, interval: 30, checks: [], alarms: [] }])
    expect(m.lw.find('[data-lw-form]').exists()).toBe(false)
    expect(m.lw.find('[data-lw-check="L1"]').exists()).toBe(false)
    expect(m.api.checkIn('L1')).toBeNull()
    expect(m.events).toEqual([])
  })
})
