import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import EventDropChart from '@/components/library/charts/EventDropChart.vue'
import { eventBursts, eventItems, eventRate, eventsAround } from '@/components/library'

const MIN = 60000
const T0 = new Date(2026, 2, 2, 8, 0).getTime()
const at = (m: number) => T0 + m * MIN
// B 在 60～75 分連續四筆、300～310 分三筆；A 只有零星三筆
const DATA = [
  { m: 'A', k: '卡料', time: at(0) },
  { m: 'A', k: '過溫', time: at(55) },
  { m: 'B', k: '真空', time: at(60) },
  { m: 'B', k: '真空', time: at(65) },
  { m: 'B', k: '真空', time: at(70) },
  { m: 'B', k: '真空', time: at(75) },
  { m: 'B', k: '卡料', time: at(300) },
  { m: 'B', k: '卡料', time: at(305) },
  { m: 'B', k: '卡料', time: at(310) },
  { m: 'A', k: '卡料', time: at(600) },
]
const ITEMS = eventItems(DATA, { timeField: 'time', sourceField: 'm', typeField: 'k' })

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(EventDropChart, { props: { data: DATA, sourceField: 'm', typeField: 'k', width: 700, ...props }, attachTo: document.body }))
const emitted = (n: string) => (w!.emitted(n) ?? []).map((e) => e[0])
const key = (k: string) => w!.find('[data-plot]').trigger('keydown', { key: k })
const live = () => w!.find('p[aria-live]').text()

describe('EventDropChart 連續密集、前後事件、發生頻率、排列', () => {
  it('eventBursts：重疊的窗併成一段；至少兩筆；窗為 0 時沒有', () => {
    const b = eventBursts(ITEMS, 10 * MIN, 3)
    expect(b.map((x) => [x.source, x.items.length, (x.t0 - T0) / MIN, (x.t1 - T0) / MIN])).toEqual([['B', 4, 60, 75], ['B', 3, 300, 310]])
    expect(eventBursts(ITEMS, 9 * MIN, 3)).toEqual([])
    expect(eventBursts(ITEMS, 5 * MIN, 1).map((x) => x.items.length)).toEqual([4, 3])
    expect(eventBursts(ITEMS, 0, 3)).toEqual([])
  })

  it('eventsAround 不含自己，找別的來源最近的前一筆；eventRate', () => {
    const r = eventsAround(ITEMS, ITEMS[3], 10 * MIN)
    expect(r.before.map((x) => x.index)).toEqual([1, 2])
    expect(r.after.map((x) => x.index)).toEqual([4, 5])
    expect(r.previousOther!.index).toBe(1)
    expect(eventsAround(ITEMS, ITEMS[0], 10 * MIN)).toEqual({ before: [], after: [], previousOther: null })
    // 60～120 分：4 筆／1 小時；其他 9 小時 6 筆
    const rate = eventRate(ITEMS, [at(60), at(120)])!
    expect(rate.inside).toBeCloseTo(4)
    expect(rate.outside).toBeCloseTo(6 / 9)
    expect(eventRate(ITEMS, [at(-10), at(700)])).toBeNull()
    expect(eventRate([], [0, 1])).toBeNull()
  })

  it('burst：圈起來、摘要；‹ › 與 n / p 逐段放大並循環；顯示全部後重新開始', async () => {
    mountIt({ burst: { count: 3, minutes: 10 } })
    expect(w!.findAll('[data-burst]')).toHaveLength(2)
    expect(w!.find('[data-burst-text]').text()).toContain('連續密集 2 段（10 分鐘 ≥ 3），最多：B 15 分鐘內 4 筆')
    expect(w!.find('[data-burst-at]').exists()).toBe(false)
    await w!.find('[data-next-burst]').trigger('click')
    expect(w!.find('[data-burst-at]').text()).toBe('密集段 1 / 2')
    expect(emitted('update:range')[0]).toEqual([at(60) - 11.25 * MIN, at(75) + 11.25 * MIN])
    expect(live()).toBe('密集段 1 / 2，B 4 筆，2026/03/02 09:00 ～ 09:15')
    await key('n')
    expect(w!.find('[data-burst-at]').text()).toBe('密集段 2 / 2')
    await key('n')
    expect(w!.find('[data-burst-at]').text()).toBe('密集段 1 / 2')
    await key('p')
    expect(w!.find('[data-burst-at]').text()).toBe('密集段 2 / 2')
    await w!.find('[data-reset-range]').trigger('click')
    expect(w!.find('[data-burst-at]').exists()).toBe(false)
    // 隱藏卡料後只剩一段
    await w!.find('[data-legend="卡料"]').trigger('click')
    expect(w!.findAll('[data-burst]')).toHaveLength(1)
  })

  it('relatedMinutes：選取後標出前後、別的來源最近的前一筆；放大這段', async () => {
    mountIt({ relatedMinutes: 10, selected: 3 })
    expect(w!.find('[data-related-text]').text()).toContain('前後 10 分鐘：之前 2 筆、之後 2 筆，其他來源最近的前一筆是 A 過溫，早 10 分鐘')
    expect(w!.findAll('[data-related]')).toHaveLength(4)
    expect(w!.find('[data-event="0"]').attributes('fill-opacity')).toBe('0.25')
    await w!.find('[data-zoom-related]').trigger('click')
    expect(emitted('update:range')).toEqual([[at(50), at(80)]])
    await w!.setProps({ selected: null })
    expect(w!.find('[data-related-text]').exists()).toBe(false)
  })

  it('showRate 放大時才顯示；很少發生時改用每天', async () => {
    mountIt({ showRate: true })
    expect(w!.find('[data-rate-text]').exists()).toBe(false)
    await w!.setProps({ range: [at(60), at(120)] })
    expect(w!.find('[data-rate-text]').text()).toBe('這段 每小時 4 筆，其他時間 每小時 0.67 筆（6 倍）')
    await w!.setProps({ data: DATA.map((d) => ({ ...d, time: T0 + (d.time - T0) * 24 })), range: [T0 + 60 * 24 * MIN, T0 + 120 * 24 * MIN] })
    expect(w!.find('[data-rate-text]').text()).toBe('這段 每天 4 筆，其他時間 每天 0.67 筆（6 倍）')
  })

  it('依筆數排列：多的在上面，放大後跟著範圍重排；一列時不顯示切換', async () => {
    mountIt({ sortable: true })
    const order = () => w!.findAll('[data-row-count]').map((e) => e.attributes('data-row-count'))
    expect(order()).toEqual(['A', 'B'])
    await w!.find('[data-sort="count"]').trigger('click')
    expect(emitted('update:sort')).toEqual(['count'])
    expect(order()).toEqual(['B', 'A'])
    expect(live()).toBe('已依筆數排列')
    await w!.setProps({ range: [at(-1), at(56)] })
    expect(order()).toEqual(['A', 'B'])
    await w!.setProps({ data: DATA.filter((d) => d.m === 'A') })
    expect(w!.find('[data-sort-switch]').exists()).toBe(false)
  })
})
