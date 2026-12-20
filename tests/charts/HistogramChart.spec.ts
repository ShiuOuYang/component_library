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
    // 原生 <title> 已改成整欄 tooltip
    expect(bars()[0].find('title').exists()).toBe(false)
    expect(w!.find('[data-stat-row="0"]').text()).toContain('6')
    expect(w!.find('[data-legend]').exists()).toBe(false)
    expect(w!.find('[data-plot]').text()).toContain('時間（秒）')
    expect(w!.find('[data-plot]').attributes('aria-label')).toContain('甲 6 筆，平均')
    expect(w!.find('[data-plot]').attributes('aria-label')).toContain('可用左右鍵逐組查看')
    expect(w!.find('[data-plot]').attributes('tabindex')).toBe('0')
  })

  it('滑過一欄：底色、其他欄淡化、tooltip、bin-hover；離開清掉', async () => {
    mountIt({ series: [{ name: '甲', values: A }, { name: '乙', values: B }], unit: '秒' })
    expect(w!.find('[data-hover-band]').exists()).toBe(false)
    await w!.find('[data-hit="1"]').trigger('mouseenter', { clientX: 50, clientY: 40 })
    expect(w!.find('[data-hover-band]').exists()).toBe(true)
    const tip = w!.find('[data-tooltip]')
    expect(tip.text()).toContain('2 到 4 秒')
    const rows = w!.findAll('[data-tooltip-row]')
    expect(rows).toHaveLength(2)
    // 甲 [2,4) 有 2、3 → 2 筆 / 6；乙 有 3 → 1 筆 / 4
    expect(rows[0].text()).toContain('甲')
    expect(rows[0].text()).toContain('2 筆')
    expect(rows[0].text()).toContain('33.3%')
    expect(rows[1].text()).toContain('25.0%')
    // 其他欄淡化、這一欄不淡化
    expect(w!.find('rect[data-bin="0"]').attributes('opacity')).toBe('0.45')
    expect(w!.find('rect[data-bin="1"]').attributes('opacity')).toBe('1')
    const hov = w!.emitted('bin-hover')!
    expect(hov[0][0]).toMatchObject({ index: 1, x0: 2, x1: 4 })
    // 同一欄移動不重發
    await w!.find('[data-hit="1"]').trigger('mousemove', { clientX: 55, clientY: 42 })
    expect(w!.emitted('bin-hover')).toHaveLength(1)
    await w!.find('[data-plot]').trigger('mouseleave')
    expect(w!.find('[data-tooltip]').exists()).toBe(false)
    const hv = w!.emitted('bin-hover')!
    expect(hv[hv.length - 1][0]).toBeNull()
    expect(w!.find('rect[data-bin="0"]').attributes('opacity')).toBe('1')
  })

  it('點擊一欄發 bin-click；enableTooltip=false 不畫內建 tooltip、slot 照樣拿到資料', async () => {
    w = mount(HistogramChart, {
      props: { series: [{ name: '甲', values: A }], binWidth: 2, enableTooltip: false },
      slots: { tooltip: `<template #tooltip="{ tooltipData, tooltipVisible }"><i data-custom>{{ tooltipVisible ? tooltipData.series[0].count : '' }}</i></template>` },
    })
    await w.find('[data-hit="0"]').trigger('click')
    const ev = w.emitted('bin-click')![0][0] as { index: number; series: { name: string; count: number; share: number }[] }
    expect(ev.index).toBe(0)
    expect(ev.series).toEqual([{ name: '甲', color: expect.any(String), count: 2, share: 2 / 6 }])
    await w.find('[data-hit="0"]').trigger('mouseenter', { clientX: 10, clientY: 10 })
    expect(w.find('[data-tooltip]').exists()).toBe(false)
    expect(w.find('[data-custom]').text()).toBe('2')
  })

  it('鍵盤：→ ← Home End 移動、Enter 點擊、Esc 關閉、blur 清掉、aria-live 念出', async () => {
    mountIt()
    const svg = w!.find('[data-plot]')
    await svg.trigger('keydown', { key: 'ArrowRight' })
    expect(w!.find('[data-tooltip]').text()).toContain('0 到 2')
    expect(w!.find('[aria-live="polite"]').text()).toBe('甲：0 ~ 2，2 筆（33.3%）')
    await svg.trigger('keydown', { key: 'ArrowRight' })
    expect(w!.find('[data-tooltip]').text()).toContain('2 到 4')
    await svg.trigger('keydown', { key: 'End' })
    expect(w!.find('[data-tooltip]').text()).toContain('8 到 10')
    await svg.trigger('keydown', { key: 'ArrowRight' })
    expect(w!.find('[data-tooltip]').text()).toContain('8 到 10')
    await svg.trigger('keydown', { key: 'Home' })
    await svg.trigger('keydown', { key: 'ArrowLeft' })
    expect(w!.find('[data-tooltip]').text()).toContain('0 到 2')
    await svg.trigger('keydown', { key: 'Enter' })
    expect(w!.emitted('bin-click')![0][0]).toMatchObject({ index: 0 })
    await svg.trigger('keydown', { key: 'Escape' })
    expect(w!.find('[data-tooltip]').exists()).toBe(false)
    // 沒選到時 ← 從最後一欄開始；其他鍵不處理
    await svg.trigger('keydown', { key: 'ArrowLeft' })
    expect(w!.find('[data-tooltip]').text()).toContain('8 到 10')
    await svg.trigger('keydown', { key: 'a' })
    expect(w!.find('[data-tooltip]').exists()).toBe(true)
    await svg.trigger('blur')
    expect(w!.find('[data-tooltip]').exists()).toBe(false)
    // Enter 沒選到時不發
    await svg.trigger('keydown', { key: 'Enter' })
    expect(w!.emitted('bin-click')).toHaveLength(1)
  })

  it('圖例切換：隱藏一組、至少留一組、v-model、外部改、tooltip 跟著更新', async () => {
    mountIt({ series: [{ name: '甲', values: A }, { name: '乙', values: B }], showMean: true, showDensity: true })
    const item = (i: number) => w!.find(`[data-legend-item="${i}"]`)
    expect(item(0).attributes('aria-pressed')).toBe('true')
    expect(item(0).attributes('type')).toBe('button')
    expect(w!.findAll('[data-mean]')).toHaveLength(2)
    await w!.find('[data-hit="1"]').trigger('mouseenter', { clientX: 10, clientY: 10 })
    expect(w!.findAll('[data-tooltip-row]')).toHaveLength(2)
    await item(0).trigger('click')
    expect(w!.emitted('update:hiddenSeries')![0]).toEqual([['甲']])
    expect(item(0).attributes('aria-pressed')).toBe('false')
    expect(bars(0)).toHaveLength(0)
    expect(bars(1).length).toBeGreaterThan(0)
    expect(w!.findAll('[data-mean]')).toHaveLength(1)
    expect(w!.findAll('[data-density]').map((p) => p.attributes('d'))[0]).toBe('')
    expect(w!.findAll('[data-tooltip-row]')).toHaveLength(1)
    expect(w!.find('[data-stat-row="0"]').classes()).toContain('opacity-50')
    // 只剩一組時不能再隱藏
    await item(1).trigger('click')
    expect(w!.emitted('update:hiddenSeries')).toHaveLength(1)
    expect(item(1).attributes('aria-pressed')).toBe('true')
    // 再點甲：顯示回來
    await item(0).trigger('click')
    expect(w!.emitted('update:hiddenSeries')![1]).toEqual([[]])
    // 外部改
    await w!.setProps({ hiddenSeries: ['乙'] })
    expect(bars(1)).toHaveLength(0)
    const api = w!.vm as unknown as { hiddenSeries: () => string[] }
    expect(api.hiddenSeries()).toEqual(['乙'])
    // 資料變了：開著的 tooltip 跟著更新；那一格不見了就關掉
    expect(w!.find('[data-tooltip]').text()).toContain('2 到 4')
    await w!.setProps({ series: [{ name: '甲', values: [0, 1, 3] }, { name: '乙', values: B }] })
    await w!.vm.$nextTick()
    expect(w!.find('[data-tooltip-row]').text()).toContain('1 筆')
    await w!.setProps({ series: [{ name: '甲', values: [0, 1] }, { name: '乙', values: [0.5] }] })
    await w!.vm.$nextTick()
    expect(w!.find('[data-tooltip]').exists()).toBe(false)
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
