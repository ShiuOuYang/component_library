import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import ChptStatistic from '@/components/library/ui/ChptStatistic.vue'

let reduced = false
const mounted: VueWrapper[] = []
beforeEach(() => {
  reduced = false
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'Date', 'setTimeout'] })
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') && reduced, addEventListener() {}, removeEventListener() {} }))
})
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function mountIt(props: Record<string, unknown>) {
  const w = mount(ChptStatistic, { props: { title: '產出', ...props } })
  mounted.push(w)
  return w
}
const shownText = (w: VueWrapper) => w.find('[data-statistic-value] [aria-hidden="true"]').text()
const srText = (w: VueWrapper) => w.find('[data-statistic-value] .sr-only').text()
async function advance(ms: number) {
  vi.advanceTimersByTime(ms)
  await nextTick()
}

describe('ChptStatistic animate', () => {
  it('預設不動：數值直接換，沒有拆成兩份', async () => {
    const w = mountIt({ value: 100 })
    await w.setProps({ value: 200 })
    expect(w.find('[data-statistic-value]').text()).toBe('200')
    expect(w.find('[data-statistic-value] .sr-only').exists()).toBe(false)
  })

  it('animate：從舊值滾到新值（先快後慢），結束時剛好是新值', async () => {
    const w = mountIt({ value: 1000, animate: true, duration: 800 })
    expect(shownText(w)).toBe('1,000')
    await w.setProps({ value: 2000 })
    expect(shownText(w)).toBe('1,000') // 還沒到第一格
    await advance(400) // p = 0.5 → eased = 0.875
    const mid = Number(shownText(w).replace(/,/g, ''))
    expect(mid).toBeGreaterThan(1800)
    expect(mid).toBeLessThan(2000)
    await advance(500)
    expect(shownText(w)).toBe('2,000')
  })

  it('螢幕閱讀器只拿到最終值：滾動中 sr-only 已是新值，滾動的數字 aria-hidden', async () => {
    const w = mountIt({ value: 10, animate: true })
    await w.setProps({ value: 90 })
    await advance(200)
    expect(srText(w)).toBe('90')
    expect(shownText(w)).not.toBe('90')
    expect(w.find('[data-statistic-value] [aria-hidden="true"]').exists()).toBe(true)
  })

  it('沒給 precision 時用目標值的小數位數，滾動中不會出現一長串小數', async () => {
    const w = mountIt({ value: 95.5, animate: true, suffix: '%' })
    await w.setProps({ value: 98.7 })
    await advance(300)
    expect(shownText(w)).toMatch(/^\d{2}\.\d$/)
    await advance(600)
    expect(shownText(w)).toBe('98.7')
  })

  it('連續更新從畫面上目前的值接著滾，不跳回舊值', async () => {
    const w = mountIt({ value: 0, animate: true, duration: 1000 })
    await w.setProps({ value: 100 })
    await advance(500)
    const mid = Number(shownText(w))
    await w.setProps({ value: 200 })
    await advance(16)
    expect(Number(shownText(w))).toBeGreaterThanOrEqual(mid)
    await advance(1100)
    expect(shownText(w)).toBe('200')
  })

  it('prefers-reduced-motion：直接跳到新值', async () => {
    reduced = true
    const w = mountIt({ value: 1, animate: true })
    await w.setProps({ value: 500 })
    expect(shownText(w)).toBe('500')
  })

  it('字串或空值不滾動；之後再給數字時直接顯示', async () => {
    const w = mountIt({ value: 'N/A', animate: true })
    expect(shownText(w)).toBe('N/A')
    await w.setProps({ value: 42 })
    expect(shownText(w)).toBe('42')
    await w.setProps({ value: null })
    expect(shownText(w)).toBe('—')
  })

  it('卸載時取消動畫', async () => {
    const cancel = vi.spyOn(globalThis, 'cancelAnimationFrame')
    const w = mountIt({ value: 0, animate: true })
    await w.setProps({ value: 100 })
    w.unmount()
    mounted.splice(mounted.indexOf(w), 1)
    expect(cancel).toHaveBeenCalled()
  })
})
