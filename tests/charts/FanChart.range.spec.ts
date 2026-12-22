import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import FanChart from '@/components/library/charts/FanChart.vue'
import { fanCoverage, fanPeriods, fanSpanSummary, nextFanOutside } from '@/components/library'

// 前四期窄（寬 2）、後兩期寬（寬 6）；W2 偏高、W5 偏低
const DATA = [
  { w: 'W1', lo: 9, m: 10, hi: 11, a: 10 },
  { w: 'W2', lo: 9, m: 10, hi: 11, a: 12 },
  { w: 'W3', lo: 9, m: 10, hi: 11, a: 10.5 },
  { w: 'W4', lo: 9, m: 10, hi: 11, a: 9 },
  { w: 'W5', lo: 8, m: 11, hi: 14, a: 7 },
  { w: 'W6', lo: 8, m: 11, hi: 14, a: 12 },
]
const F = { xField: 'w', bandFields: [['lo', 'hi']] as [string, string][], medianField: 'm', actualField: 'a' }
const P = fanPeriods(DATA, F)

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(FanChart, { props: { data: DATA, ...F, width: 640, height: 300, unit: 'mm', ...props }, attachTo: document.body }))
const emitted = (n: string) => (w!.emitted(n) ?? []).map((e) => e[0])
const text = () => w!.find('[data-range-text]').text()
const key = (k: string, shiftKey = false) => w!.find('[data-plot]').trigger('keydown', { key: k, shiftKey })
const ev = (type: string, clientX: number) => new MouseEvent(type, { clientX, button: 0, bubbles: true })
/** 第 i 期中央的 x */
function xOf(i: number): number {
  const t = w!.findAll('[data-x-tick]').map((e) => Number(e.attributes('x')))
  return t[0] + ((t[t.length - 1] - t[0]) / (t.length - 1)) * i
}
async function drag(a: number, b: number): Promise<void> {
  const hit = w!.find('[data-hit]').element
  hit.dispatchEvent(ev('pointerdown', a))
  window.dispatchEvent(ev('pointermove', b))
  window.dispatchEvent(ev('pointerup', b))
  hit.dispatchEvent(ev('click', b))
  await nextTick()
}

describe('FanChart 選段、覆蓋率、跳到跑出範圍的期', () => {
  it('fanSpanSummary、nextFanOutside', () => {
    expect(fanSpanSummary(P, 4, 5)).toEqual({ periods: 2, median: 11, restMedian: 10, width: 6, restWidth: 2, outside: 1 })
    expect(fanSpanSummary(P, 0, 5)).toMatchObject({ restMedian: null, restWidth: null, outside: 2 })
    expect(fanSpanSummary(P, 3, 9)).toBeNull()
    expect(nextFanOutside(P, null, 1)).toBe(1)
    expect(nextFanOutside(P, 1, 1)).toBe(4)
    expect(nextFanOutside(P, 4, 1)).toBe(1)
    expect(nextFanOutside(P, null, -1)).toBe(4)
    expect(nextFanOutside(P.slice(0, 1), null, 1)).toBe(-1)
  })

  it('fanCoverage：期數少時看不出不同；一半跑出 90% 帶是太窄；全部落在 50% 帶內是太寬', () => {
    // 邊緣上算在帶內
    expect(fanCoverage(P)[0]).toMatchObject({ p: [5, 95], n: 6, inside: 4, expected: 0.9 })
    const make = (n: number, out: number, band: [number, number]) =>
      fanCoverage(fanPeriods(Array.from({ length: n }, (_, i) => ({ w: i, lo: 0, hi: 1, a: i < out ? 2 : 0.5 })), { xField: 'w', bandFields: [['lo', 'hi']], bands: [band], actualField: 'a' }))[0]
    expect(make(20, 10, [5, 95]).verdict).toBe('narrow')
    expect(make(20, 0, [5, 95]).verdict).toBe('ok')
    expect(make(20, 0, [25, 75]).verdict).toBe('wide')
    expect(make(3, 1, [5, 95]).verdict).toBe('ok')
  })

  it('拖曳選一段：與其他期比較；不會同時選取一期；清除', async () => {
    mountIt({ rangeSelectable: true })
    expect(w!.find('[data-range-hint]').exists()).toBe(true)
    await drag(xOf(5), xOf(4))
    expect(emitted('update:range')).toEqual([['W5', 'W6']])
    expect(text()).toBe('W5～W6（2 期），中位數平均 11 mm（比其他期 +1 mm），P5–P95 平均寬 6 mm（比其他期 +200%），跑出範圍 1 期')
    expect(w!.find('[data-range-band]').exists()).toBe(true)
    expect(w!.emitted('update:selected')).toBeUndefined()
    await w!.find('[data-hit]').trigger('click', { clientX: xOf(1) })
    expect(emitted('update:selected')).toEqual(['W2'])
    await w!.find('[data-clear-range]').trigger('click')
    expect(emitted('update:range')[1]).toBeNull()
    expect(w!.find('p[aria-live]').text()).toBe('已取消選段')
  })

  it('‹ › 與 n / p 跳到跑出範圍的期；Shift + 方向鍵選段、Esc 分層；沒有跑出範圍時不顯示按鈕；覆蓋率', async () => {
    mountIt({ rangeSelectable: true, showCoverage: true })
    expect(w!.find('[data-coverage-band="5-95"]').text()).toBe('P5–P95 內 4 / 6 期（67%，應為 90%）')
    await w!.find('[data-next-outside]').trigger('click')
    expect(w!.find('[data-tooltip]').text()).toContain('W2')
    await key('n')
    expect(w!.find('[data-tooltip]').text()).toContain('W5')
    await key('p')
    await key('ArrowRight', true)
    await key('ArrowRight', true)
    expect(emitted('update:range')).toEqual([['W2', 'W3'], ['W2', 'W4']])
    await w!.setProps({ title: 'x' })
    expect(text()).toContain('W2～W4')
    await key('Escape')
    expect(w!.find('[data-range-text]').exists()).toBe(true)
    await key('Escape')
    expect(w!.find('[data-range-text]').exists()).toBe(false)
    await w!.setProps({ range: ['W1', 'W9'] })
    expect(w!.find('[data-range-text]').exists()).toBe(false)
    await w!.setProps({ data: DATA.slice(0, 1) })
    expect(w!.find('[data-next-outside]').exists()).toBe(false)
  })
})
