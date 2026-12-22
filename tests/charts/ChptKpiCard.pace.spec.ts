import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptKpiCard from '@/components/library/charts/ChptKpiCard.vue'
import { kpiPace, kpiStatus, kpiStreak } from '@/components/library'

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.useRealTimers()
})
function mountCard(props: Record<string, unknown> = {}) {
  wrapper = mount(ChptKpiCard, { props: { title: '今日產量', value: 31250, precision: 0, suffix: 'pcs', target: 55000, ...props }, attachTo: document.body })
  return wrapper
}
const exposed = (w: VueWrapper) => w.vm as unknown as { status: string | null; delta: number | null; pace: unknown; streak: unknown }
const spark = (w: VueWrapper) => w.findComponent({ name: 'SparklineChart' })
const tidy = (s: string) => s.replace(/\s+/g, ' ').trim()

describe('ChptKpiCard 期間進度', () => {
  it('用「到現在應該有多少」判定，並推估期末', async () => {
    const w = mountCard({ elapsed: 0.6, value: 32000 })
    expect(exposed(w).pace).toMatchObject({ expected: 33000, status: 'warning', settled: false })
    expect(w.text()).toContain('略微落後')
    expect(w.find('[data-pace]').text()).toBe('目前應到 33,000 pcs，照這個速度會到 53,333 pcs')
    await w.setProps({ elapsed: 0.5 })
    expect(exposed(w).status).toBe('good')
    expect(w.text()).toContain('進度正常')
    await w.setProps({ elapsed: 0.8 })
    expect(exposed(w).status).toBe('critical')
    expect(w.text()).toContain('進度落後')
    w.unmount()
  })

  it('進度條：填到目前的數值，直線標在應該到的位置；超過目標時依數值縮放', async () => {
    const w = mountCard({ elapsed: 0.6 })
    const bar = () => [w.find('[data-pace] .h-full').attributes('style'), w.find('[data-pace-mark]').attributes('style')]
    expect(bar()[0]).toContain(`width: ${(31250 / 55000) * 100}%`)
    expect(bar()[1]).toContain('60%')
    await w.setProps({ value: 110000 })
    expect(bar()[0]).toContain('width: 100%')
    expect(bar()[1]).toContain('30%')
  })

  it('提前達標就是達標；期間結束後用原本的目標判定，不再推估', async () => {
    const w = mountCard({ elapsed: 0.8, value: 56000 })
    expect(w.text()).toContain('達標')
    expect(w.find('[data-pace]').text()).toBe('照這個速度會到 70,000 pcs')
    await w.setProps({ elapsed: 1, value: 54000 })
    expect(exposed(w).status).toBe('critical')
    expect(w.text()).toContain('未達標')
    expect(w.find('[data-pace]').text()).toBe('')
  })

  it('越低越好：上限也按比例；已經超過上限就是未達標', async () => {
    const w = mountCard({ title: '停機', value: 3, precision: 1, suffix: 'h', target: 10, higherIsBetter: false, elapsed: 0.5 })
    expect(w.text()).toContain('控制內')
    expect(w.find('[data-pace]').text()).toBe('目前應在 5.0 h 以內，照這個速度會到 6.0 h')
    await w.setProps({ value: 5.2 })
    expect(w.text()).toContain('略微偏高')
    await w.setProps({ value: 8 })
    expect(w.text()).toContain('偏高')
    await w.setProps({ value: 10.5 })
    expect(w.text()).toContain('未達標')
  })

  it('kpiPace：有門檻時門檻也乘上已過的比例；剛開始不推估；沒有目標時為 null', () => {
    expect(kpiPace(45, { target: 100, thresholds: [80, 100], elapsed: 0.5 })!.status).toBe('warning')
    expect(kpiPace(39, { target: 100, thresholds: [80, 100], elapsed: 0.5 })!.status).toBe('critical')
    expect(kpiPace(3, { target: 100, elapsed: 0.02 })!.projected).toBeNull()
    expect(kpiPace(3, { target: null, elapsed: 0.5 })).toBeNull()
    expect(kpiPace(3, { target: 0, elapsed: 0.5 })).toBeNull()
  })
})

describe('ChptKpiCard 多個比較基準', () => {
  const comparisons = [
    { key: 'day', label: '較昨日', value: 25000 },
    { key: 'week', label: '較上週', value: 31250 },
    { key: 'year', label: '較去年', value: null },
  ]
  it('全部列出來；點一個寫出當時的數字，趨勢線的虛線換成它', async () => {
    const w = mountCard({ comparisons, trend: [1, 2, 3], previous: 1 })
    const chips = w.findAll('[data-comparison]')
    expect(chips.map((c) => tidy(c.text()))).toEqual(['arrow_upward+25.0%較昨日 上升 25.0%（表現較佳）', 'remove0.0%較上週 持平', '—較去年'])
    expect(chips[2].attributes('disabled')).toBeDefined()
    expect(exposed(w).delta).toBe(25)
    expect(spark(w).props('referenceValue')).toBe(55000)

    await chips[0].trigger('click')
    expect(w.emitted('update:comparison')).toEqual([['day']])
    expect(w.find('[data-compare-detail]').text()).toBe('25,000 pcs → 31,250 pcs（+6,250）')
    expect(spark(w).props('referenceValue')).toBe(25000)
    await w.find('[data-comparison="day"]').trigger('click')
    expect(w.emitted('update:comparison')).toEqual([['day'], [null]])
    expect(w.find('[data-compare-detail]').text()).toBe('')
  })

  it('越低越好時下降是綠色；deltaMode 為差值時單位同數值', () => {
    const w = mountCard({ value: 4, precision: 1, suffix: 'h', target: null, higherIsBetter: false, deltaMode: 'absolute', comparisons: [{ key: 'a', label: '較上月', value: 5.5 }] })
    const chip = w.find('[data-comparison="a"]')
    expect(tidy(chip.text())).toContain('−1.5h較上月 下降 1.5h')
    expect(chip.find('.text-success').exists()).toBe(true)
  })

  it('可點的卡片：比較基準在覆蓋按鈕之上，點它不會觸發卡片的 click', async () => {
    const w = mountCard({ comparisons, clickable: true })
    const chip = w.find('[data-comparison="day"]')
    expect(chip.classes()).toContain('z-[2]')
    await chip.trigger('click')
    expect(w.emitted('click')).toBeUndefined()
  })
})

describe('ChptKpiCard 趨勢選取與連續期數', () => {
  const trend = [{ w: 'W1', v: 90 }, { w: 'W2', v: 99 }, { w: 'W3', v: 99.2 }, { w: 'W4', v: 98.6 }]
  const base = { title: '良率', value: 98.6, precision: 1, suffix: '%', target: 98.5, trend, trendValueField: 'v', trendLabelField: 'w', trendFormat: (v: number) => `${v.toFixed(1)}%` }

  it('點一期：寫出那一期和現在差多少，可以取消', async () => {
    const w = mountCard({ ...base, trendSelectable: true })
    expect(spark(w).props()).toMatchObject({ selectable: true, keyboard: true })
    spark(w).vm.$emit('update:selected', 0)
    await w.vm.$nextTick()
    expect(w.emitted('update:trendIndex')).toEqual([[0]])
    expect(tidy(w.find('[data-trend-detail]').text())).toBe('W1：90.0% → 98.6%（+8.6） 取消選取')
    expect(spark(w).props('selected')).toBe(0)
    await w.setProps({ trendIndex: 3 })
    expect(tidy(w.find('[data-trend-detail]').text())).toBe('W4：98.6% 取消選取')
    await w.find('[data-clear-trend]').trigger('click')
    expect(w.emitted('update:trendIndex')).toEqual([[0], [null]])
    expect(w.find('[data-trend-detail]').exists()).toBe(false)
  })

  it('沒開 trendSelectable 時趨勢線不可選', () => {
    const w = mountCard({ ...base, trendIndex: 0 })
    expect(spark(w).props('selectable')).toBe(false)
    expect(w.find('[data-trend-detail]').exists()).toBe(false)
  })

  it('連續幾期達標；單位可換；進行中的最後一期不算', async () => {
    const w = mountCard({ ...base, showStreak: true })
    expect(w.find('[data-streak]').text()).toBe('連續 3 期達標')
    await w.setProps({ trendUnit: '週', trend: [99, 98, 97, 96], value: 96 })
    expect(w.find('[data-streak]').text()).toBe('連續 3 週未達標')
    expect(w.find('[data-streak]').classes()).toContain('text-danger')
    await w.setProps({ trend: [90, 99, 99, 40], value: 40, elapsed: 0.4 })
    expect(exposed(w).streak).toEqual({ hit: true, count: 2 })
    await w.setProps({ trend: [90, 99], value: 99, elapsed: null })
    expect(w.find('[data-streak]').exists()).toBe(false)
  })

  it('kpiStreak：缺資料就中斷；門檻的「接近」不算達標', () => {
    expect(kpiStreak([99, null, 99, 99], { target: 98 })).toEqual({ hit: true, count: 2 })
    expect(kpiStreak([99, 97, 97], { thresholds: [96, 98] })).toEqual({ hit: false, count: 2 })
    expect(kpiStreak([99, 99], {})).toBeNull()
    expect(kpiStreak([99, null], { target: 98 })).toBeNull()
    expect(kpiStatus(5, { target: 5, higherIsBetter: false })).toBe('good')
  })
})

describe('ChptKpiCard 資料新鮮度與念法', () => {
  it('多久前更新；超過 staleAfter 提醒，時間到了自己變', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-22T10:00:00'))
    const w = mountCard({ updatedAt: Date.now() - 50 * 60_000, staleAfter: 60 })
    const note = () => w.find('[data-freshness]')
    expect(note().text()).toContain('1 小時前更新')
    expect(note().attributes('data-stale')).toBeUndefined()
    await vi.advanceTimersByTimeAsync(11 * 60_000)
    expect(note().text()).toContain('資料可能過時，1 小時前更新')
    expect(note().text()).toContain('warning')
    // 伺服器時間比瀏覽器快
    await w.setProps({ updatedAt: Date.now() + 90_000 })
    expect(note().text()).toContain('剛剛更新')
    await w.setProps({ updatedAt: null })
    expect(note().exists()).toBe(false)
  })

  it('可點的卡片：名稱用畫面上的寫法，也念出變化', () => {
    const w = mountCard({ clickable: true, previous: 30000, comparisonLabel: '較昨日' })
    expect(w.find('button').attributes('aria-label')).toBe('今日產量，31,250 pcs，較昨日 上升 4.2%（表現較佳），未達標，目標 55,000 pcs')
  })

  it('載入中：進度、比較、連續期數都不顯示', () => {
    const w = mountCard({ loading: true, elapsed: 0.5, comparisons: [{ key: 'a', label: '較昨日', value: 1 }], trend: [60000, 60000], showStreak: true, updatedAt: Date.now() })
    expect(w.find('[data-pace]').exists() || w.find('[data-comparison]').exists() || w.find('[data-streak]').exists() || w.find('[data-freshness]').exists()).toBe(false)
  })
})
