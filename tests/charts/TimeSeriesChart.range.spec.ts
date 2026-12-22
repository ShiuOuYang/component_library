import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import TimeSeriesChart from '@/components/library/charts/TimeSeriesChart.vue'
import { limitBreaches, movingAverage, spanStats } from '@/components/library'

/** 選一段比較、移動平均、上下限 */
const day = (d: number) => `2026-03-${String(d).padStart(2, '0')}`
const utc = (d: number) => Date.UTC(2026, 2, d)
const SERIES = [
  { name: 'SMT 1', data: [1, 2, 3, 4, 5, 6].map((d, i) => ({ x: day(d), y: [100, 120, 90, 130, 110, 140][i] })) },
  { name: 'SMT 2', data: [1, 2, 3, 4, 5, 6].map((d, i) => ({ x: day(d), y: [80, null, 70, 60, 90, 85][i] })) },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(TimeSeriesChart, { props: { series: SERIES, width: 640, height: 320, unit: '片', ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const live = () => w!.find('p[aria-live]').text()
const key = (k: string, init: Record<string, unknown> = {}) => plot().trigger('keydown', { key: k, ...init })

async function pointer(type: string, x: number, y = 100) {
  const e = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperties(e, { clientX: { value: x }, clientY: { value: y }, pointerId: { value: 1 }, button: { value: 0 }, pointerType: { value: 'mouse' } })
  w!.find('[data-overlay]').element.dispatchEvent(e)
  await nextTick()
}
/** 有單位時左邊多留 24px：繪圖區 640 − 68 − 16 = 556 寬，6 個點 */
const px = (k: number) => (556 / 5) * k
async function drag(a: number, b: number) {
  await pointer('pointerdown', a)
  await pointer('pointermove', b)
  await pointer('pointerup', b)
}

describe('TimeSeriesChart：選一段', () => {
  it('拖曳選一段（不放大），列出每條線和其他時間的平均；可再放大、取消', async () => {
    mountIt({ rangeSelectable: true })
    expect(w!.find('[data-range-hint]').exists()).toBe(true)
    await drag(px(1) - 8, px(3) + 8)
    expect(w!.emitted('update:range')![0]).toEqual([[utc(2), utc(4)]])
    expect(w!.emitted('zoom-change')).toBeUndefined()
    expect(w!.find('[data-range-text]').text()).toBe('2026-03-02～2026-03-04（3 點）')
    expect(w!.findAll('[data-range-series]').map((r) => r.text())).toEqual([
      'SMT 1 平均 113.3 片（其他時間 116.7，−3.4）',
      'SMT 2 平均 65 片（其他時間 85，−20）',
    ])
    expect(live()).toContain('SMT 2 平均 65 片')
    const band = w!.find('[data-range-band]')
    expect(Number(band.attributes('x'))).toBeCloseTo(px(1))
    expect(Number(band.attributes('width'))).toBeCloseTo(px(2))

    await w!.find('[data-zoom-range]').trigger('click')
    expect(w!.emitted('zoom-change')![0]).toEqual([[utc(2), utc(4)]])
    // 已經放大到這段，不必再給連結、也不必畫底色
    expect(w!.find('[data-zoom-range]').exists()).toBe(false)
    expect(w!.find('[data-range-band]').exists()).toBe(false)
    await w!.find('[data-zoom-reset]').trigger('click')
    expect(w!.find('[data-range-band]').exists()).toBe(true)

    await w!.find('[data-clear-range]').trigger('click')
    expect(w!.emitted('update:range')![1]).toEqual([null])
    expect(live()).toBe('已取消選段')
    expect(w!.find('[data-range-band]').exists()).toBe(false)
  })

  it('Shift + ← → 選一段；Esc 先收起讀數、再取消選段', async () => {
    mountIt({ rangeSelectable: true })
    expect(plot().attributes('aria-label')).toContain('Shift 加左右鍵選一段')
    await key('ArrowRight', { shiftKey: true })
    await key('ArrowRight', { shiftKey: true })
    expect(w!.emitted('update:range')!.map((e) => e[0])).toEqual([
      [utc(1), utc(2)],
      [utc(1), utc(3)],
    ])
    await key('Escape')
    expect(w!.find('[data-tooltip]').exists()).toBe(false)
    expect(w!.find('[data-range-band]').exists()).toBe(true)
    await key('Escape')
    expect(w!.emitted('update:range')![2]).toEqual([null])
    // 離開後重新開始，不接續上次的起點
    await key('ArrowLeft', { shiftKey: true })
    expect(w!.emitted('update:range')![3]).toEqual([[utc(5), utc(6)]])
  })

  it('range 屬性比內容：同樣的內容不蓋掉使用者選的；隱藏的線不列；沒開 rangeSelectable 時不顯示', async () => {
    mountIt({ rangeSelectable: true, range: [day(1), day(2)] })
    expect(w!.find('[data-range-text]').text()).toContain('2 點')
    await drag(px(3), px(5))
    await w!.setProps({ range: [day(1), day(2)] })
    expect(w!.find('[data-range-text]').text()).toBe('2026-03-04～2026-03-06（3 點）')
    await w!.setProps({ range: [day(2), day(2)] })
    expect(w!.find('[data-range-text]').text()).toContain('1 點')
    // 這一天 SMT 2 沒有值
    expect(w!.findAll('[data-range-series]').map((r) => r.attributes('data-range-series'))).toEqual(['SMT 1'])
    await w!.setProps({ range: [day(1), day(6)] })
    expect(w!.find('[data-range-series="SMT 1"]').text()).toBe('SMT 1 平均 115 片')
    await w!.setProps({ hiddenSeries: ['SMT 1'] })
    expect(w!.findAll('[data-range-series]')).toHaveLength(1)
    const api = w!.vm as unknown as { rangeSummary: () => { series: string; mean: number }[] }
    expect(api.rangeSummary()).toMatchObject([{ series: 'SMT 2', mean: 77 }])
    await w!.setProps({ rangeSelectable: false })
    expect(w!.find('[data-range]').exists()).toBe(false)
    expect(w!.find('[data-range-band]').exists()).toBe(false)
  })
})

describe('TimeSeriesChart：移動平均與上下限', () => {
  it('移動平均：原始線變細，另畫平均線；tooltip 列出平均；切換 v-model:smooth', async () => {
    mountIt({ smooth: 3, smoothOptions: [0, 3] })
    expect(w!.findAll('path[data-smooth]')).toHaveLength(2)
    expect(w!.find('path[data-line="SMT 1"]').attributes('stroke-width')).toBe('1')
    await pointer('pointermove', px(2))
    expect(w!.findAll('[data-tooltip-smooth]').map((s) => s.text())).toEqual(['平均 103.3 片', '平均 75 片'])
    expect(w!.find('[data-smooth-option="3"]').attributes('aria-pressed')).toBe('true')
    expect(w!.find('[data-smooth-option="0"]').text()).toBe('關')
    await w!.find('[data-smooth-option="0"]').trigger('click')
    expect(w!.emitted('update:smooth')![0]).toEqual([0])
    expect(live()).toBe('已關閉移動平均')
    expect(w!.findAll('path[data-smooth]')).toHaveLength(0)
    expect(w!.find('path[data-line="SMT 1"]').attributes('stroke-width')).toBe('2')
    // 堆疊後的線不是原值，不能平均
    await w!.setProps({ mode: 'stack', smooth: 3 })
    expect(w!.findAll('path[data-smooth]')).toHaveLength(0)
    expect(w!.find('[data-smooth-switch]').exists()).toBe(false)
  })

  it('上下限：圈出超出的點、計數，‹ › 與 n / p 逐一跳過去', async () => {
    mountIt({ limits: { lower: 75, upper: 125 } })
    expect(w!.find('[data-breaches]').text()).toContain('超出界限 4 點')
    expect(w!.findAll('[data-limit]').map((l) => l.text())).toEqual(['上限 125 片', '下限 75 片'])
    expect(w!.findAll('[data-out]')).toHaveLength(4)
    expect(plot().attributes('aria-label')).toContain('n / p 跳到超出界限的點')
    await w!.find('[data-next-out]').trigger('click')
    expect(live()).toBe('2026-03-03：SMT 2 70 片')
    await w!.find('[data-next-out]').trigger('click')
    expect(live()).toBe('2026-03-04：SMT 1 130 片')
    await key('n')
    expect(live()).toBe('2026-03-04：SMT 2 60 片')
    await key('n')
    expect(live()).toBe('2026-03-06：SMT 1 140 片')
    await key('n')
    expect(live()).toBe('2026-03-03：SMT 2 70 片')
    await key('p')
    expect(live()).toBe('2026-03-06：SMT 1 140 片')
    const api = w!.vm as unknown as { outOfLimits: () => unknown[]; jumpOut: (d: 1 | -1) => void }
    expect(api.outOfLimits()[0]).toEqual({ series: 'SMT 2', x: utc(3), y: 70, index: 2 })
    await w!.setProps({ hiddenSeries: ['SMT 2'] })
    expect(w!.findAll('[data-out]')).toHaveLength(2)
  })

  it('沒有超出時寫 0、沒有按鈕；自訂 y 範圍沒涵蓋的界限不畫；堆疊模式不套用', async () => {
    mountIt({ limits: { upper: 200 }, yDomain: [50, 150] })
    expect(w!.find('[data-breaches]').text()).toBe('超出界限 0 點')
    expect(w!.find('[data-next-out]').exists()).toBe(false)
    expect(w!.findAll('[data-limit]')).toHaveLength(0)
    // 超出 y 範圍的點貼在邊緣，不會畫到圖外
    await w!.setProps({ limits: { upper: 125 }, yDomain: [50, 120] })
    expect(w!.findAll('[data-out]').map((c) => c.attributes('cy'))).toEqual(['0', '0'])
    await w!.setProps({ mode: 'percent' })
    expect(w!.find('[data-breaches]').exists()).toBe(false)
  })
})

describe('計算', () => {
  it('movingAverage：往回取、缺值照樣缺、開頭不到半個視窗不算', () => {
    expect(movingAverage([1, 2, 3, 4], 2)).toEqual([1, 1.5, 2.5, 3.5])
    expect(movingAverage([4, 6, 8, null, 2], 4)).toEqual([null, 5, 6, null, 16 / 3])
    expect(movingAverage([1, null], 1)).toEqual([1, null])
  })
  it('spanStats：範圍內外的平均、最小最大；範圍內沒有值的不列', () => {
    const xs = [0, 1, 2, 3]
    expect(spanStats(xs, [{ name: 'a', raw: [1, 3, null, 9] }, { name: 'b', raw: [1, null, null, null] }], [2, 1])).toEqual([
      { series: 'a', n: 1, mean: 3, min: 3, max: 3, rest: 5 },
    ])
    expect(spanStats(xs, [{ name: 'a', raw: [1, 3, null, 8] }], [0, 3])[0]).toMatchObject({ mean: 4, rest: null })
  })
  it('limitBreaches：依時間、再依線排；等於界限不算；沒給的一側不限', () => {
    const s = [{ raw: [5, 9, null] }, { raw: [1, 10, 2] }]
    expect(limitBreaches(s, { lower: 2, upper: 9 })).toEqual([{ series: 1, index: 0 }, { series: 1, index: 1 }])
    expect(limitBreaches(s, { upper: 8 })).toEqual([{ series: 0, index: 1 }, { series: 1, index: 1 }])
    expect(limitBreaches(s, null)).toEqual([])
  })
})
