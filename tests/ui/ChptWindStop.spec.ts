import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptWindStop from '@/components/library/ui/ChptWindStop.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { WindReading, WindStatus } from '@/components/library/shared/windStop'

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

type Api = { add: (speed?: number | null, gust?: number | null) => WindReading | null }

function mountIt(props: Record<string, unknown> = {}, initial: WindReading[] = []) {
  const readings = ref<WindReading[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptWindStop, {
          operator: '吊掛 林',
          ...props,
          modelValue: readings.value,
          'onUpdate:modelValue': (v: WindReading[]) => (readings.value = v),
          onAdd: (r: WindReading) => events.push(['add', r.id, r.speed, r.gust]),
          onStop: (s: WindStatus) => events.push(['stop', s.trigger]),
          onResume: (s: WindStatus) => events.push(['resume', s.state]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const wd = wrapper.findComponent(ChptWindStop)
  return { readings, events, wd, api: wd.vm as unknown as Api }
}

describe('ChptWindStop', () => {
  it('從表單記錄風速並判定可作業', async () => {
    const { wd, readings, events } = mountIt()
    expect(wd.find('[data-wd-status]').attributes('data-state')).toBe('noData')
    expect(wd.find('[data-wd-message]').text()).toContain('量測並記錄目前風速')
    expect(wd.find('[data-wd-limits]').text()).toContain('10 分鐘平均 7 m/s 注意、10 m/s 停工；瞬間 15 m/s 停工')
    const [speed, gust] = wd.findAll('[data-wd-form] input')
    await speed.setValue('4.2')
    await speed.trigger('blur')
    await gust.setValue('6')
    await gust.trigger('blur')
    await wd.find('[data-wd-add]').trigger('click')
    expect(events).toEqual([['add', 'WD-261218-001', 4.2, 6]])
    expect(readings.value[0]).toMatchObject({ speed: 4.2, gust: 6, by: '吊掛 林' })
    expect(wd.find('[data-wd-status]').attributes('data-state')).toBe('normal')
    expect(wd.find('[data-wd-avg]').text()).toBe('4.2 m/s')
    expect(wd.find('[data-wd-message]').text()).toContain('已記錄 4.2 m/s')
    expect(wd.findAll('[data-wd-entry]')).toHaveLength(1)
  })

  it('沒有風速或陣風小於平均時拒絕', async () => {
    const { wd, api, events } = mountIt()
    expect(api.add()).toBeNull()
    expect(api.add(8, 5)).toBeNull()
    expect(events).toEqual([
      ['reject', 'noSpeed'],
      ['reject', 'gustBelowSpeed'],
    ])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('瞬間風速不可小於平均風速')
    expect(wd.findAll('[data-wd-entry]')).toHaveLength(0)
  })

  it('平均達注意值時提醒', async () => {
    const { wd } = mountIt({}, [{ id: 'A', at: T0 - 4 * M, speed: 7.5 }])
    await vi.advanceTimersByTimeAsync(6000)
    expect(wd.find('[data-wd-status]').attributes('data-state')).toBe('caution')
    expect(wd.find('[data-wd-message]').text()).toContain('平均風速達注意值')
  })

  it('陣風達停工值時發出 stop，連續 10 分鐘未觸發後發出 resume', async () => {
    const { wd, api, events } = mountIt({}, [{ id: 'A', at: T0 - 2 * M, speed: 6 }])
    api.add(9, 16)
    await wd.vm.$nextTick()
    expect(events).toContainEqual(['stop', 'gust'])
    expect(wd.find('[data-wd-status]').attributes('data-state')).toBe('stop')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('瞬間風速達停工值，停止吊掛及高處作業，最快 09:10 可復工')
    expect(wd.find('[data-wd-entry="WD-261218-001"]').text()).toContain('陣風 16')
    await vi.advanceTimersByTimeAsync(10 * M)
    expect(events).toContainEqual(['resume', 'normal'])
    expect(wd.find('[data-wd-message]').text()).toContain('已連續 10 分鐘未達停工值')
  })

  it('圖表畫出讀值與管制線，可覆寫管制值', async () => {
    const list: WindReading[] = [
      { id: 'A', at: T0 - 50 * M, speed: 3 },
      { id: 'B', at: T0 - 30 * M, speed: 5, gust: 8 },
      { id: 'C', at: T0 - 90 * M, speed: 4 },
    ]
    const { wd } = mountIt({ limits: { stop: 9, gust: 13 } }, list)
    expect(wd.find('[data-wd-chart]').attributes('aria-label')).toBe('最近 60 分鐘風速，共 2 筆')
    expect(wd.find('[data-wd-chart] polyline').exists()).toBe(true)
    expect(wd.find('[data-wd-line="stop"] text').text()).toBe('9')
    expect(wd.find('[data-wd-line="gust"] text').text()).toBe('13')
    expect(wd.find('[data-wd-status]').attributes('data-state')).toBe('noData')
    expect(wd.find('[data-wd-message]').text()).toContain('超過 15 分鐘沒有讀值')
    expect(wd.findAll('[data-wd-entry]').map((e) => e.attributes('data-wd-entry'))).toEqual(['B', 'A', 'C'])
  })

  it('停用時隱藏表單且不能新增', () => {
    const { wd, api, events } = mountIt({ disabled: true })
    expect(wd.find('[data-wd-form]').exists()).toBe(false)
    expect(api.add(3)).toBeNull()
    expect(events).toEqual([])
  })
})
