import { afterEach, describe, expect, it } from 'vitest'
import { h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import HistogramChart from '@/components/library/charts/HistogramChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const A = [0, 1, 2, 3, 4, 10]
const B = [1, 1, 3, 9]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) =>
  (w = mount(HistogramChart, { props: { series: [{ name: '甲', values: A }], binWidth: 2, ...props } }))
const bars = (si = 0) => w!.findAll(`rect[data-series="${si}"]`)
const h0 = (el: { attributes: (k: string) => string | undefined }) => Number(el.attributes('height'))

describe('HistogramChart', () => {
  it('長條、組資訊、統計表、tooltip', () => {
    mountIt({ title: '週期', unit: '秒', xLabel: '時間' })
    expect(w!.find('h3').text()).toBe('週期')
    expect(w!.find('[data-bin-info]').text()).toBe('5 組，組寬 2 秒')
    // 空的格子不畫
    expect(bars()).toHaveLength(4)
    expect(bars()[0].find('title').text()).toBe('甲：0 ~ 2，2 筆（33.3%）')
    expect(w!.find('[data-stat-row="0"]').text()).toContain('6')
    expect(w!.find('[data-legend]').exists()).toBe(false)
    expect(w!.find('[data-plot]').text()).toContain('時間（秒）')
    expect(w!.find('[data-plot]').attributes('aria-label')).toContain('甲 6 筆，平均')
  })

  it('切換 y 軸與排法、堆疊高度、圖例與自訂顏色', async () => {
    mountIt({ series: [{ name: '甲', values: A }, { name: '乙', values: B, color: 'rgb(1, 2, 3)' }] })
    expect(w!.find('[data-legend]').text()).toContain('乙')
    expect(bars(1)[0].attributes('style')).toContain('rgb(1, 2, 3)')
    expect(bars(0)[0].attributes('fill-opacity')).toBe('0.45')
    // 疊加：兩組在同一格都從 0 開始（底邊一樣）
    const bottom = (el: ReturnType<typeof bars>[number]) => Number(el.attributes('y')) + h0(el)
    expect(bottom(bars(0)[0])).toBeCloseTo(bottom(bars(1)[0]), 5)
    await w!.find('[data-layout="stack"]').trigger('click')
    expect(w!.emitted('update:layout')![0]).toEqual(['stack'])
    // 堆疊：乙疊在甲上面
    expect(bottom(bars(1)[0])).toBeCloseTo(Number(bars(0)[0].attributes('y')), 5)
    expect(bars(0)[0].attributes('fill-opacity')).toBe('0.85')
    await w!.find('[data-normalize="percent"]').trigger('click')
    expect(w!.emitted('update:normalize')![0]).toEqual(['percent'])
    expect(w!.find('[data-plot]').text()).toContain('%')
    await w!.find('[data-normalize="density"]').trigger('click')
    expect(w!.find('[data-plot]').text()).toContain('密度')
    // 外部改
    await w!.setProps({ normalize: 'percent', layout: 'stack' })
    expect(w!.find('[data-normalize="percent"]').attributes('aria-pressed')).toBe('true')
    expect(w!.find('[data-layout="stack"]').attributes('aria-pressed')).toBe('true')
  })

  it('密度曲線、平均線、參考線（範圍外不畫）、範圍外筆數', () => {
    mountIt({ showDensity: true, showMean: true, refLines: [{ value: 5, label: '上限' }, { value: 99 }, { value: 7, color: 'red' }], range: [0, 8] })
    expect(w!.find('[data-density]').attributes('d')).toMatch(/^M/)
    expect(w!.findAll('[data-mean]')).toHaveLength(1)
    expect(w!.findAll('[data-ref]')).toHaveLength(2)
    expect(w!.find('[data-plot]').text()).toContain('上限')
    expect(w!.find('[data-outside]').text()).toBe('另有 1 筆不在顯示範圍內')
    w!.unmount()
    // 全部相同的一組沒有密度曲線（頻寬 0）
    mountIt({ showDensity: true, series: [{ name: '甲', values: A }, { name: '乙', values: [3, 3, 3] }] })
    expect(w!.findAll('[data-density]').map((p) => p.attributes('d'))[1]).toBe('')
  })

  it('不顯示控制與統計、空資料、組數與規則、expose、英文', () => {
    mountIt({ controls: false, showStats: false, binWidth: undefined, binCount: 2 })
    expect(w!.find('[data-normalize]').exists()).toBe(false)
    expect(w!.find('[data-stats]').exists()).toBe(false)
    const api = w!.vm as unknown as { bins: () => { width: number }; stats: () => unknown[] }
    expect(api.bins().width).toBe(5)
    expect(api.stats()).toHaveLength(1)
    w!.unmount()
    mountIt({ binWidth: undefined, binMethod: 'sturges', autoResize: true, height: 200 })
    expect(bars().length).toBeGreaterThan(0)
    w!.unmount()
    mountIt({ series: [{ name: '空', values: [] }] })
    expect(w!.text()).toContain('沒有資料')
    expect(w!.find('[data-plot]').exists()).toBe(false)
    w!.unmount()
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, { default: () => h(HistogramChart, { series: [{ name: 'A', values: A }], binWidth: 2 }) }) })
    expect(w.find('[data-bin-info]').text()).toBe('5 bins, width 2')
  })
})
