import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { effectScope, h, nextTick } from 'vue'
import ChptRelativeTime from '@/components/library/ui/ChptRelativeTime.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { formatRelativeTime, relativeParts, toTime, useNow, NOW_INTERVAL } from '@/components/library/shared/relativeTime'

// 2026-12-05（週六）09:00 本地時間
const NOW = new Date(2026, 11, 5, 9, 0, 0).getTime()
const MIN = 60_000
const HOUR = 60 * MIN
const at = (y: number, m: number, d: number, hh = 0, mm = 0) => new Date(y, m - 1, d, hh, mm).getTime()

describe('relativeParts', () => {
  it('45 秒內 now；分鐘、小時四捨五入', () => {
    expect(relativeParts(NOW - 30_000, NOW)).toEqual({ unit: 'now', value: 0 })
    expect(relativeParts(NOW + 44_000, NOW)).toEqual({ unit: 'now', value: 0 })
    expect(relativeParts(NOW - 50_000, NOW)).toEqual({ unit: 'minute', value: -1 })
    expect(relativeParts(NOW - 3 * MIN, NOW)).toEqual({ unit: 'minute', value: -3 })
    expect(relativeParts(NOW + 20 * MIN, NOW)).toEqual({ unit: 'minute', value: 20 })
    expect(relativeParts(NOW - 50 * MIN, NOW)).toEqual({ unit: 'hour', value: -1 })
    expect(relativeParts(NOW - 10 * HOUR, NOW)).toEqual({ unit: 'hour', value: -10 })
  })

  it('天以日曆日計算：早上 9 點看前天晚上 11 點是 -2 天', () => {
    expect(relativeParts(at(2026, 12, 4, 23), NOW)).toEqual({ unit: 'hour', value: -10 })
    expect(relativeParts(at(2026, 12, 3, 23), NOW)).toEqual({ unit: 'day', value: -2 })
    expect(relativeParts(at(2026, 12, 4, 7), NOW)).toEqual({ unit: 'day', value: -1 })
    expect(relativeParts(at(2026, 12, 7, 10), NOW)).toEqual({ unit: 'day', value: 2 })
  })

  it('22–24 小時但同一天：仍用小時', () => {
    const now = at(2026, 12, 5, 23, 30)
    expect(relativeParts(at(2026, 12, 5, 0, 30), now)).toEqual({ unit: 'hour', value: -23 })
  })

  it('週、月、年', () => {
    expect(relativeParts(at(2026, 11, 25, 9), NOW)).toEqual({ unit: 'week', value: -1 })
    expect(relativeParts(at(2026, 12, 19, 9), NOW)).toEqual({ unit: 'week', value: 2 })
    expect(relativeParts(at(2026, 9, 1), NOW)).toEqual({ unit: 'month', value: -3 })
    expect(relativeParts(at(2025, 6, 1), NOW)).toEqual({ unit: 'year', value: -1 })
    expect(relativeParts(at(2029, 1, 1), NOW)).toEqual({ unit: 'year', value: 2 })
  })

  it('toTime：Date、數字、ISO 字串；空值為 NaN', () => {
    expect(toTime(new Date(NOW))).toBe(NOW)
    expect(toTime(NOW)).toBe(NOW)
    expect(toTime('2026-12-05T01:00:00Z')).toBe(Date.UTC(2026, 11, 5, 1))
    expect(toTime(null)).toBeNaN()
    expect(toTime('')).toBeNaN()
  })
})

describe('formatRelativeTime', () => {
  const opts = { now: NOW, maxRelative: 0 }
  it('繁中：剛剛、3 分鐘前、2 小時後、昨天、前天', () => {
    expect(formatRelativeTime(NOW - 10_000, { ...opts, justNow: '剛剛' })).toBe('剛剛')
    expect(formatRelativeTime(NOW - 3 * MIN, opts)).toBe('3 分鐘前')
    expect(formatRelativeTime(NOW + 2 * HOUR, opts)).toBe('2 小時後')
    expect(formatRelativeTime(at(2026, 12, 4, 7), opts)).toBe('昨天')
    expect(formatRelativeTime(at(2026, 12, 3, 7), opts)).toBe('前天')
    expect(formatRelativeTime(at(2026, 12, 4, 7), { ...opts, numeric: 'always' })).toBe('1 天前')
  })

  it('英文', () => {
    expect(formatRelativeTime(NOW - 3 * MIN, { ...opts, locale: 'en' })).toBe('3 minutes ago')
    expect(formatRelativeTime(at(2026, 12, 6, 9), { ...opts, locale: 'en' })).toBe('tomorrow')
  })

  it('超過 maxRelative 改顯示日期；無效時間回傳空字串', () => {
    expect(formatRelativeTime(at(2026, 11, 1), { now: NOW })).toBe('2026年11月1日')
    expect(formatRelativeTime(at(2026, 12, 1), { now: NOW })).toBe('4 天前')
    expect(formatRelativeTime(at(2026, 11, 1), { now: NOW, locale: 'en', dateFormat: { month: 'short', day: 'numeric' } })).toBe('Nov 1')
    expect(formatRelativeTime('not a date', { now: NOW })).toBe('')
  })
})

describe('useNow', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
    vi.setSystemTime(NOW)
  })
  afterEach(() => vi.useRealTimers())

  it('共用一個計時器；最後一個退訂時停止', () => {
    const spy = vi.spyOn(globalThis, 'setInterval')
    const a = effectScope()
    const b = effectScope()
    const nowA = a.run(() => useNow())!
    const nowB = b.run(() => useNow())!
    expect(spy).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(NOW_INTERVAL)
    expect(nowA.value).toBe(NOW + NOW_INTERVAL)
    expect(nowB.value).toBe(NOW + NOW_INTERVAL)
    a.stop()
    vi.advanceTimersByTime(NOW_INTERVAL)
    expect(nowB.value).toBe(NOW + 2 * NOW_INTERVAL)
    const clear = vi.spyOn(globalThis, 'clearInterval')
    b.stop()
    expect(clear).toHaveBeenCalledTimes(1)
  })

  it('分頁在背景時不更新，切回來立刻更新', () => {
    const scope = effectScope()
    const now = scope.run(() => useNow())!
    const vis = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    vi.advanceTimersByTime(NOW_INTERVAL * 2)
    expect(now.value).toBe(NOW)
    vis.mockReturnValue('visible')
    document.dispatchEvent(new Event('visibilitychange'))
    expect(now.value).toBe(NOW + NOW_INTERVAL * 2)
    scope.stop()
    vis.mockRestore()
  })
})

describe('ChptRelativeTime', () => {
  const mounted: VueWrapper[] = []
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
    vi.setSystemTime(NOW)
  })
  afterEach(() => {
    mounted.splice(0).forEach((w) => w.unmount())
    vi.useRealTimers()
  })

  it('<time datetime> + 完整時間 title；自己隨時間更新', async () => {
    const w = mount(ChptRelativeTime, { props: { value: NOW - 2 * MIN } })
    mounted.push(w)
    expect(w.element.tagName).toBe('TIME')
    expect(w.attributes('datetime')).toBe(new Date(NOW - 2 * MIN).toISOString())
    expect(w.attributes('title')).toContain('2026年12月5日')
    expect(w.text()).toBe('2 分鐘前')
    expect(w.attributes('aria-live')).toBeUndefined()
    vi.advanceTimersByTime(NOW_INTERVAL * 6)
    await nextTick()
    expect(w.text()).toBe('5 分鐘前')
  })

  it('45 秒內「剛剛」；固定 now；showTitle=false；無效時間顯示 fallback', () => {
    const w = mount(ChptRelativeTime, { props: { value: NOW - 5000, showTitle: false } })
    mounted.push(w)
    expect(w.text()).toBe('剛剛')
    expect(w.attributes('title')).toBeUndefined()
    const fixed = mount(ChptRelativeTime, { props: { value: at(2026, 1, 1), now: at(2026, 1, 1, 3) } })
    mounted.push(fixed)
    expect(fixed.text()).toBe('3 小時前')
    const bad = mount(ChptRelativeTime, { props: { value: null } })
    mounted.push(bad)
    expect(bad.element.tagName).toBe('SPAN')
    expect(bad.text()).toBe('—')
  })

  it('超過 7 天顯示日期；maxRelative=0 一律相對時間', () => {
    const w = mount(ChptRelativeTime, { props: { value: at(2026, 10, 1) } })
    mounted.push(w)
    expect(w.text()).toBe('2026年10月1日')
    const always = mount(ChptRelativeTime, { props: { value: at(2026, 10, 1), maxRelative: 0 } })
    mounted.push(always)
    expect(always.text()).toBe('2 個月前')
  })

  it('英文語系', () => {
    const w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => [h(ChptRelativeTime, { value: NOW - 10_000 }), h(ChptRelativeTime, { value: NOW - 3 * HOUR })]) })
    mounted.push(w)
    expect(w.findAll('[data-relative-time]').map((e) => e.text())).toEqual(['just now', '3 hours ago'])
  })
})
