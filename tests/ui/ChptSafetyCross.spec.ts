import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptSafetyCross from '@/components/library/ui/ChptSafetyCross.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { SafetyDay, SafetyLevel } from '@/components/library/shared/safetyCross'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const T0 = new Date(2026, 11, 18, 9, 0).getTime()
const DAYS: SafetyDay[] = [
  { date: '2026-11-03', level: 'lostTime' },
  { date: '2026-12-02', level: 'recordable', note: '手指夾傷就醫' },
  { date: '2026-12-10', level: 'nearMiss' },
]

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

type Api = { mark: (date: string, level: SafetyLevel, note?: string) => SafetyDay | null }

function mountIt(props: Record<string, unknown> = {}) {
  const days = ref<SafetyDay[]>(DAYS.slice())
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptSafetyCross, {
          goal: 90,
          ...props,
          modelValue: days.value,
          'onUpdate:modelValue': (v: SafetyDay[]) => (days.value = v),
          'onUpdate:month': (m: string) => events.push(['month', m]),
          onMark: (d: SafetyDay) => events.push(['mark', d.date, d.level]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const w = wrapper.findComponent(ChptSafetyCross)
  return { days, events, w, api: w.vm as unknown as Api }
}

const day = (w: ReturnType<typeof mountIt>['w'], d: number) => w.find(`[data-scx-day="${d}"]`)

describe('ChptSafetyCross', () => {
  it('顯示本月十字月曆與無災害天數', () => {
    const { w } = mountIt()
    expect(w.find('[data-scx-month]').text()).toBe('2026 年 12 月')
    expect(w.findAll('[data-scx-day]')).toHaveLength(31)
    expect(w.find('[data-scx-counter="lostTime"] dd').text()).toContain('45')
    expect(w.find('[data-scx-counter="lostTime"]').text()).toContain('目標 90 天（50%）')
    expect(w.find('[data-scx-counter="recordable"] dd').text()).toContain('16')
    expect(day(w, 2).attributes('data-level')).toBe('recordable')
    expect(day(w, 5).attributes('data-level')).toBe('none')
    expect(day(w, 19).attributes('data-level')).toBe('future')
    expect(day(w, 19).attributes('disabled')).toBeDefined()
    expect(day(w, 2).attributes('aria-label')).toBe('2 日：需通報')
    expect(w.find('[data-scx-next]').attributes('disabled')).toBeDefined()
    expect(w.find('[data-scx-message]').attributes('data-tone')).toBe('warn')
    expect(w.find('[data-scx-message]').text()).toContain('本月有 1 天發生需通報事件')
    expect(w.find('[data-scx-sum="nearMiss"]').text()).toContain('虛驚 1')
  })

  it('點選某天選等級並儲存；再點會帶入既有紀錄', async () => {
    const { w, days, events } = mountIt()
    expect(w.find('[data-scx-form]').exists()).toBe(false)
    await day(w, 17).trigger('click')
    expect(w.find('[data-scx-form-title]').text()).toBe('2026-12-17 的安全狀態')
    await w.find('[data-scx-level="firstAid"]').trigger('click')
    await w.find('[data-scx-note] input').setValue('割傷貼 OK 繃')
    await w.find('[data-scx-form]').trigger('submit')
    expect(days.value.find((d) => d.date === '2026-12-17')).toEqual({ date: '2026-12-17', level: 'firstAid', note: '割傷貼 OK 繃' })
    expect(events).toEqual([['mark', '2026-12-17', 'firstAid']])
    expect(day(w, 17).attributes('data-level')).toBe('firstAid')
    await day(w, 2).trigger('click')
    expect(w.find('[data-scx-level="recordable"]').attributes('aria-checked')).toBe('true')
    expect((w.find('[data-scx-note] input').element as HTMLInputElement).value).toBe('手指夾傷就醫')
  })

  it('記錄失能傷害歸零並 assertive 播報；同一天覆蓋', async () => {
    const { w, api, days } = mountIt()
    api.mark('2026-12-18', 'nearMiss')
    api.mark('2026-12-18', 'lostTime', '墜落骨折')
    expect(days.value.filter((d) => d.date === '2026-12-18')).toEqual([{ date: '2026-12-18', level: 'lostTime', note: '墜落骨折' }])
    await w.vm.$nextTick()
    expect(w.find('[data-scx-counter="lostTime"] dd').text()).toContain('0')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('2026-12-18 已記錄：失能傷害')
    await vi.advanceTimersByTimeAsync(5000)
    expect(w.find('[data-scx-message]').text()).toContain('本月有 1 天發生失能傷害')
  })

  it('未來或錯誤日期拒絕；切換月份；停用時唯讀', async () => {
    const { w, api, events } = mountIt()
    expect(api.mark('2026-12-19', 'safe')).toBeNull()
    expect(api.mark('2026-02-30', 'safe')).toBeNull()
    await w.find('[data-scx-prev]').trigger('click')
    expect(w.find('[data-scx-month]').text()).toBe('2026 年 11 月')
    expect(w.findAll('[data-scx-day]')).toHaveLength(30)
    expect(day(w, 3).attributes('data-level')).toBe('lostTime')
    await vi.advanceTimersByTimeAsync(5000)
    expect(w.find('[data-scx-message]').text()).toContain('失能傷害')
    expect(events).toEqual([
      ['reject', 'future'],
      ['reject', 'badDate'],
      ['month', '2026-11'],
    ])
    wrapper?.unmount()
    const d = mountIt({ disabled: true, month: '2026-12' })
    await day(d.w, 5).trigger('click')
    expect(d.w.find('[data-scx-form]').exists()).toBe(false)
    expect(d.api.mark('2026-12-05', 'safe')).toBeNull()
    expect(d.events).toEqual([])
  })
})
