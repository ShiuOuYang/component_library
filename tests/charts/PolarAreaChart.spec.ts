import { afterEach, describe, expect, it } from 'vitest'
import { h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import PolarAreaChart from '@/components/library/charts/PolarAreaChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const DAYS = ['一', '二', '三', '四', '五', '六', '日']
const SIMPLE = [
  { label: '一', value: 4 },
  { label: '二', value: 9 },
  { label: '三', value: 2 },
  { label: '五', value: 5 },
]
const GROUPED = [
  { label: '一', value: 3, group: '刮傷' },
  { label: '一', value: 1, group: '髒污' },
  { label: '二', value: 6, group: '刮傷' },
  { label: '二', value: 3, group: '髒污' },
  { label: '三', value: 2, group: '髒污' },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(PolarAreaChart, { props: { data: SIMPLE, order: DAYS, ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const tip = () => w!.find('[data-tooltip]')
const live = () => w!.find('p[aria-live]').text()

describe('PolarAreaChart', () => {
  it('依 order 畫出每個區段（含空的）、摘要、資料表、沒有分組時不顯示圖例', () => {
    mountIt({ title: '每週異常', unit: '件' })
    expect(w!.find('h3').text()).toBe('每週異常')
    expect(w!.findAll('[data-sector]')).toHaveLength(7)
    expect(w!.findAll('path[data-hit]')).toHaveLength(7)
    expect(w!.findAll('path[data-part]')).toHaveLength(4)
    expect(plot().attributes('tabindex')).toBe('0')
    expect(plot().attributes('aria-label')).toBe('每週異常：共 7 個區段，最高為 二（9 件）。可用方向鍵逐段查看，Enter 選取')
    expect(w!.find('[data-legend]').exists()).toBe(false)
    const rows = w!.findAll('.sr-only tbody tr').map((r) => r.findAll('th, td').map((c) => c.text()))
    expect(rows[1]).toEqual(['二', '9', '9 件'])
    expect(rows[3]).toEqual(['四', '0', '0 件'])
    expect(w!.findAll('[data-label]')).toHaveLength(7)
  })

  it('平方根刻度：數值 4 倍、半徑 2 倍；linear 時半徑與數值成正比', async () => {
    mountIt({ data: [{ label: 'a', value: 1 }, { label: 'b', value: 4 }], order: [], innerRadius: 0, showGrid: false })
    const api = w!.vm as unknown as { sectors: () => { total: number }[] }
    expect(api.sectors().map((s) => s.total)).toEqual([1, 4])
    const outerR = (i: number) => {
      const d = w!.findAll('path[data-part]')[i].attributes('d')!
      return Number(/A([\d.]+)/.exec(d)![1])
    }
    expect(outerR(1) / outerR(0)).toBeCloseTo(2, 1)
    await w!.setProps({ scale: 'linear' })
    expect(outerR(1) / outerR(0)).toBeCloseTo(4, 1)
  })

  it('滑過區段：tooltip、其他區段淡化、sector-hover；點擊 sector-click；離開清掉', async () => {
    mountIt({ unit: '件' })
    await w!.find('path[data-hit="1"]').trigger('mouseenter')
    expect(tip().text()).toContain('二')
    expect(tip().text()).toContain('9 件')
    expect(tip().text()).toContain('佔全部 45%')
    expect(w!.find('[data-sector="0"]').attributes('opacity')).toBe('0.35')
    expect(w!.find('[data-sector="1"]').attributes('opacity')).toBe('1')
    expect(w!.emitted('sector-hover')![0][0]).toMatchObject({ label: '二', index: 1, total: 9, share: 0.45 })
    await w!.find('path[data-hit="1"]').trigger('click')
    expect(w!.emitted('sector-click')![0][0]).toMatchObject({ label: '二', total: 9 })
    await plot().trigger('mouseleave')
    expect(tip().exists()).toBe(false)
    expect(w!.emitted('sector-hover')!.slice(-1)[0][0]).toBeNull()
  })

  it('鍵盤：方向鍵循環、Home / End、Enter、Esc；念出', async () => {
    mountIt()
    await plot().trigger('keydown', { key: 'ArrowRight' })
    expect(live()).toBe('一：4，佔全部 20%')
    await plot().trigger('keydown', { key: 'ArrowLeft' })
    expect(live()).toBe('日：0，佔全部 0%')
    await plot().trigger('keydown', { key: 'ArrowDown' })
    expect(live()).toContain('一')
    await plot().trigger('keydown', { key: 'End' })
    await plot().trigger('keydown', { key: 'Home' })
    await plot().trigger('keydown', { key: 'ArrowRight' })
    expect(tip().text()).toContain('二')
    await plot().trigger('keydown', { key: 'Enter' })
    expect(w!.emitted('sector-click')![0][0]).toMatchObject({ label: '二' })
    await plot().trigger('keydown', { key: 'Escape' })
    expect(tip().exists()).toBe(false)
  })

  it('分組堆疊、圖例切換（v-model:hidden-groups，至少留一組）、tooltip 各組', async () => {
    mountIt({ data: GROUPED, colors: { 髒污: 'orange' } })
    expect(w!.findAll('[data-legend-item]')).toHaveLength(2)
    expect(w!.find('path[data-part="1|髒污"]').attributes('style')).toContain('orange')
    await w!.find('path[data-hit="1"]').trigger('mouseenter')
    expect(w!.findAll('[data-tooltip-row]').map((r) => r.text())).toEqual(['刮傷6', '髒污3'])
    await w!.find('[data-legend-item="0"]').trigger('click')
    expect(w!.emitted('update:hiddenGroups')![0]).toEqual([['刮傷']])
    expect(w!.find('[data-legend-item="0"]').attributes('aria-pressed')).toBe('false')
    expect(w!.find('path[data-part="1|刮傷"]').exists()).toBe(false)
    expect(w!.findAll('[data-tooltip-row]').map((r) => r.text())).toEqual(['髒污3'])
    // 最後一組不能關
    await w!.find('[data-legend-item="1"]').trigger('click')
    expect(w!.emitted('update:hiddenGroups')).toHaveLength(1)
    await w!.setProps({ hiddenGroups: [] })
    expect(w!.find('path[data-part="1|刮傷"]').exists()).toBe(true)
    const api = w!.vm as unknown as { hiddenGroups: () => string[] }
    expect(api.hiddenGroups()).toEqual([])
  })

  it('平均線、enableTooltip=false 與 slot、空資料', async () => {
    w = mount(PolarAreaChart, {
      props: { data: SIMPLE, order: DAYS, showAverage: true, enableTooltip: false },
      slots: { tooltip: `<template #tooltip="{ tooltipData, tooltipVisible }"><i data-custom>{{ tooltipVisible ? tooltipData.label : '' }}</i></template>` },
    })
    expect(w.find('[data-average]').text()).toContain('平均 2.857')
    await w.find('path[data-hit="4"]').trigger('mouseenter')
    expect(w.find('[data-custom]').text()).toBe('五')
    w.unmount()
    mountIt({ data: [], emptyText: '本週沒有異常' })
    expect(w!.text()).toContain('本週沒有異常')
    expect(plot().exists()).toBe(false)
  })

  it('英文', () => {
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, { default: () => h(PolarAreaChart, { data: SIMPLE }) }) })
    expect(w.find('[data-plot]').attributes('aria-label')).toBe('Polar area chart: 4 segments, highest is 二 (9). Use arrow keys to step through segments, Enter to select')
  })
})
