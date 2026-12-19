import { afterEach, describe, expect, it } from 'vitest'
import { h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import RadarChart from '@/components/library/charts/RadarChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const axes = [
  { key: 'q', label: '品質', max: 100 },
  { key: 'otd', label: '準時交貨', max: 100, unit: '%' },
  { key: 'ppm', label: '不良率', max: 1000, unit: 'ppm', lowerIsBetter: true },
]
const series = [
  { name: '板廠 A', values: { q: 92, otd: 96, ppm: 320 } },
  { name: '板廠 B', values: { q: 78, otd: null, ppm: 900 }, color: 'purple' },
]

const mounted: VueWrapper[] = []
afterEach(() => mounted.splice(0).forEach((w) => w.unmount()))
function mountIt(props: Record<string, unknown> = {}) {
  const w = mount(RadarChart, { props: { axes, series, width: 480, height: 400, ...props } as never, attachTo: document.body })
  mounted.push(w)
  return w
}

describe('RadarChart', () => {
  it('網格、軸、系列多邊形與點（沒有值的不畫點）、越小越好標 ↓、aria-label 與資料表', () => {
    const w = mountIt({ title: '供應商' })
    expect(w.findAll('polygon')).toHaveLength(4)
    expect(w.findAll('line[data-spoke]')).toHaveLength(3)
    expect(w.findAll('path[data-series]')).toHaveLength(2)
    expect(w.findAll('path[data-axis-hit]')).toHaveLength(3)
    expect(w.findAll('circle[data-point]')).toHaveLength(5)
    expect(w.findAll('text').map((t) => t.text())).toEqual(['品質', '準時交貨', '不良率 ↓'])
    expect(w.findAll('path[data-series]')[1].attributes('style')).toContain('purple')
    expect(w.find('svg').attributes('aria-label')).toBe('供應商：比較 板廠 A、板廠 B 的 品質、準時交貨、不良率。數值見下方資料表。可用左右鍵逐項查看、上下鍵切換系列，Enter 選取')
    expect(w.find('svg').attributes('tabindex')).toBe('0')
    expect(w.find('[data-target]').exists()).toBe(false)
    const rows = w.findAll('table tbody tr').map((r) => r.findAll('th, td').map((c) => c.text()))
    expect(rows).toEqual([
      ['品質', '92', '78'],
      ['準時交貨', '96 %', '—'],
      ['不良率（越小越好）', '320 ppm', '900 ppm'],
    ])
  })

  it('滑過點顯示該系列的 tooltip 並突顯；點擊 point-click；離開恢復', async () => {
    const w = mountIt()
    await w.find('circle[data-point="板廠 B|q"]').trigger('mouseenter')
    expect(w.find('[data-tooltip]').text()).toContain('品質：78')
    const opacity = (name: string) => w.find(`[data-series-group="${name}"]`).attributes('style')
    expect(opacity('板廠 A')).toContain('opacity: 0.15')
    expect(opacity('板廠 B')).toContain('opacity: 1')
    await w.find('circle[data-point="板廠 B|q"]').trigger('click')
    expect(w.emitted('point-click')![0][0]).toMatchObject({ series: '板廠 B', value: 78, belowTarget: false, axis: { key: 'q' } })
    await w.find('svg').trigger('mouseleave')
    expect(opacity('板廠 A')).toContain('opacity: 1')
    expect(w.find('[data-tooltip]').exists()).toBe(false)
  })

  it('滑過軸（扇形或軸名稱）：所有系列的值、軸線加粗、axis-hover；點擊 axis-click', async () => {
    const w = mountIt()
    await w.find('path[data-axis-hit="ppm"]').trigger('mouseenter')
    const tip = w.find('[data-tooltip]')
    expect(tip.findAll('[data-tip-line]').map((l) => l.text())).toEqual(['不良率', '板廠 A：320 ppm', '板廠 B：900 ppm'])
    expect(w.find('line[data-spoke="ppm"]').attributes('stroke-width')).toBe('2')
    expect(w.find('circle[data-point="板廠 A|ppm"]').attributes('r')).toBe('5.5')
    expect(w.emitted('axis-hover')![0][0]).toMatchObject({ index: 2, target: null, values: [{ series: '板廠 A', value: 320 }, { series: '板廠 B', value: 900 }] })
    await w.find('text[data-axis-label="otd"]').trigger('mouseenter')
    expect(w.find('[data-tooltip]').text()).toContain('板廠 B：—')
    await w.find('text[data-axis-label="otd"]').trigger('click')
    expect(w.emitted('axis-click')![0][0]).toMatchObject({ index: 1, axis: { key: 'otd' } })
    await w.find('svg').trigger('mouseleave')
    expect(w.emitted('axis-hover')!.slice(-1)[0][0]).toBeNull()
  })

  it('目標：虛線多邊形、圖例、未達目標（越小越好的軸也對）、資料表欄位', async () => {
    const w = mountIt({ target: { q: 85, otd: 95, ppm: 500 }, targetLabel: '年度目標' })
    expect(w.find('[data-target]').exists()).toBe(true)
    expect(w.find('[data-target-legend]').text()).toBe('年度目標')
    await w.find('path[data-axis-hit="ppm"]').trigger('mouseenter')
    const lines = w.findAll('[data-tip-line]').map((l) => l.text())
    expect(lines[1]).toBe('板廠 A：320 ppm')
    expect(lines[2]).toContain('900 ppm')
    expect(lines[2]).toContain('未達目標')
    expect(lines[3]).toBe('年度目標：500 ppm')
    const rows = w.findAll('table tbody tr').map((r) => r.findAll('th, td').map((c) => c.text()))
    expect(rows[0]).toEqual(['品質', '92', '78 未達目標', '85'])
    expect(w.findAll('table thead th').map((c) => c.text()).slice(-1)).toEqual(['年度目標'])
  })

  it('鍵盤：左右逐軸（循環）、上下切換系列、Enter、Esc；念出目前的值', async () => {
    const w = mountIt({ target: { q: 85 } })
    const svg = w.find('svg')
    const live = () => w.find('p[aria-live]').text()
    await svg.trigger('keydown', { key: 'ArrowRight' })
    expect(live()).toBe('品質：板廠 A：92，板廠 B：78 未達目標，目標：85')
    await svg.trigger('keydown', { key: 'ArrowLeft' })
    expect(live()).toContain('不良率')
    await svg.trigger('keydown', { key: 'ArrowRight' })
    expect(live()).toContain('品質')
    await svg.trigger('keydown', { key: 'Enter' })
    expect(w.emitted('axis-click')![0][0]).toMatchObject({ index: 0 })
    await svg.trigger('keydown', { key: 'ArrowDown' })
    expect(live()).toBe('品質：板廠 A：92，目標：85')
    expect(w.find('[data-series-group="板廠 B"]').attributes('style')).toContain('opacity: 0.15')
    await svg.trigger('keydown', { key: 'Enter' })
    expect(w.emitted('point-click')![0][0]).toMatchObject({ series: '板廠 A', value: 92 })
    await svg.trigger('keydown', { key: 'ArrowUp' })
    expect(live()).toContain('板廠 B')
    await svg.trigger('keydown', { key: 'End' })
    expect(live()).toContain('不良率')
    await svg.trigger('keydown', { key: 'Escape' })
    expect(w.find('[data-tooltip]').exists()).toBe(false)
    expect(w.find('[data-series-group="板廠 A"]').attributes('style')).toContain('opacity: 1')
  })

  it('圖例：點了隱藏 / 顯示（aria-pressed、v-model:hidden-series）並送出 visibility-change；滑過與聚焦突顯', async () => {
    const w = mountIt()
    const btn = () => w.findAll('[role="group"] button')
    await btn()[0].trigger('click')
    expect(btn()[0].attributes('aria-pressed')).toBe('false')
    expect(w.findAll('path[data-series]')).toHaveLength(1)
    expect(w.emitted('visibility-change')![0]).toEqual([['板廠 B']])
    expect(w.emitted('update:hiddenSeries')![0]).toEqual([['板廠 A']])
    await btn()[0].trigger('click')
    expect(w.emitted('visibility-change')![1]).toEqual([['板廠 A', '板廠 B']])
    const groupA = () => w.find('[data-series-group="板廠 A"]').attributes('style')
    await btn()[1].trigger('mouseenter')
    expect(groupA()).toContain('opacity: 0.15')
    // 只突顯系列時不顯示 tooltip
    expect(w.find('[data-tooltip]').exists()).toBe(false)
    await btn()[1].trigger('mouseleave')
    await btn()[1].trigger('focus')
    expect(groupA()).toContain('opacity: 0.15')
    await btn()[1].trigger('blur')
    expect(groupA()).toContain('opacity: 1')
    await w.setProps({ hiddenSeries: ['板廠 B'] })
    expect(w.findAll('path[data-series]')).toHaveLength(1)
    expect(btn()[1].attributes('aria-pressed')).toBe('false')
  })

  it('enableTooltip=false 與 tooltip slot', async () => {
    const w = mount(RadarChart, {
      props: { axes, series, width: 480, height: 400, enableTooltip: false },
      slots: { tooltip: `<template #tooltip="{ tooltipData, tooltipVisible }"><i data-custom>{{ tooltipVisible ? tooltipData.axis.label + tooltipData.values.length : '' }}</i></template>` },
      attachTo: document.body,
    })
    mounted.push(w)
    await w.find('path[data-axis-hit="q"]').trigger('mouseenter')
    expect(w.find('[data-tooltip]').exists()).toBe(false)
    expect(w.find('[data-custom]').text()).toBe('品質2')
  })

  it('valueFormat、levels、showLegend=false、沒有資料', async () => {
    const w = mountIt({ valueFormat: (v: number) => `#${v}`, levels: 2, showLegend: false })
    expect(w.findAll('polygon')).toHaveLength(2)
    expect(w.find('[role="group"]').exists()).toBe(false)
    expect(w.find('table tbody tr').text()).toContain('#92')
    expect(mountIt({ series: [] }).text()).toContain('沒有資料')
    expect(mountIt({ axes: [], emptyText: '無' }).text()).toContain('無')
  })

  it('語系：enUS', () => {
    const w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(RadarChart, { axes, series, width: 480, height: 400 })) }, { attachTo: document.body })
    mounted.push(w)
    expect(w.find('svg').attributes('aria-label')).toContain('Radar chart: comparing 板廠 A, 板廠 B')
    expect(w.findAll('table tbody tr')[2].text()).toContain('(lower is better)')
  })
})
