import { afterEach, describe, expect, it } from 'vitest'
import { h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import WaffleChart from '@/components/library/charts/WaffleChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const DATA = [
  { label: '良品', value: 92 },
  { label: '重工', value: 5 },
  { label: '報廢', value: 3 },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(WaffleChart, { props: { data: DATA, ...props } }))
const cells = (owner?: number) => w!.findAll(owner === undefined ? 'rect[data-cell]' : `rect[data-owner="${owner}"]`)
const item = (i: number) => w!.find(`[data-legend-item="${i}"]`)
const tip = () => w!.find('[data-tooltip]')

describe('WaffleChart', () => {
  it('100 格、各類格數、圖例數值與比例、隱藏表與摘要', () => {
    mountIt({ title: '今日品質', unit: '件' })
    expect(w!.find('h3').text()).toBe('今日品質')
    expect(cells()).toHaveLength(100)
    expect(cells(0)).toHaveLength(92)
    expect(cells(1)).toHaveLength(5)
    expect(cells(2)).toHaveLength(3)
    expect(item(1).text()).toContain('重工')
    expect(item(1).text()).toContain('5 件')
    expect(item(1).text()).toContain('5%')
    expect(item(0).attributes('type')).toBe('button')
    expect(w!.find('[data-plot]').attributes('aria-label')).toBe('今日品質：良品 92 件（92%）；重工 5 件（5%）；報廢 3 件（3%）')
    expect(w!.findAll('.sr-only tbody tr')).toHaveLength(3)
    // 依列排：第 0～9 格在第一列
    const c9 = w!.find('rect[data-cell="9"]')
    const c10 = w!.find('rect[data-cell="10"]')
    expect(c9.attributes('y')).toBe('0')
    expect(Number(c10.attributes('y'))).toBeGreaterThan(0)
    expect(c10.attributes('x')).toBe('0')
  })

  it('目標與剩餘、大字、超過目標的提示', () => {
    mountIt({ data: [{ label: '已完成', value: 720 }], total: 1000, showHeadline: true })
    expect(cells(1)).toHaveLength(28)
    expect(item(1).text()).toContain('其餘')
    expect(w!.find('[data-headline]').text()).toContain('72%')
    expect(w!.find('[data-headline]').text()).toContain('已完成')
    expect(w!.find('[data-overflow]').exists()).toBe(false)
    w!.unmount()
    mountIt({ data: [{ label: '已完成', value: 720 }], total: 1000, remainderLabel: '未完成' })
    expect(item(1).text()).toContain('未完成')
    w!.unmount()
    mountIt({ total: 50 })
    expect(w!.find('[data-overflow]').text()).toContain('加總 100')
  })

  it('滑過圖例：只亮那一類、念出、item-hover；點擊 item-click；離開還原', async () => {
    mountIt()
    await item(2).trigger('mouseenter')
    expect(cells(0)[0].attributes('opacity')).toBe('0.22')
    expect(cells(2)[0].attributes('opacity')).toBe('1')
    expect(w!.find('[aria-live="polite"]').text()).toBe('報廢 3（3%）')
    expect(w!.emitted('item-hover')![0][0]).toMatchObject({ label: '報廢', cells: 3 })
    // 圖例不顯示 tooltip
    expect(tip().exists()).toBe(false)
    await item(2).trigger('click')
    expect(w!.emitted('item-click')![0][0]).toMatchObject({ label: '報廢' })
    await item(2).trigger('mouseleave')
    expect(cells(0)[0].attributes('opacity')).toBe('1')
    expect(w!.emitted('item-hover')![1][0]).toBeNull()
    // 鍵盤 focus / blur 也一樣
    await item(1).trigger('focus')
    expect(cells(1)[0].attributes('opacity')).toBe('1')
    expect(cells(0)[0].attributes('opacity')).toBe('0.22')
    await item(1).trigger('blur')
    expect(cells(0)[0].attributes('opacity')).toBe('1')
  })

  it('滑過格子：tooltip、點格子 item-click、空格清掉、離開清掉', async () => {
    mountIt({ unit: '件', rows: 5, cols: 30 })
    expect(cells()).toHaveLength(150)
    expect(cells(-1)).toHaveLength(0)
    await cells(1)[0].trigger('mouseenter')
    expect(tip().text()).toContain('重工')
    expect(tip().text()).toContain('5 件')
    expect(tip().text()).toContain('8 / 150 格')
    await cells(1)[0].trigger('click')
    expect(w!.emitted('item-click')![0][0]).toMatchObject({ label: '重工' })
    await w!.find('[data-plot]').trigger('mouseleave')
    expect(tip().exists()).toBe(false)
  })

  it('依欄排、legendBelow、enableTooltip=false 與 slot、expose、空資料、資料變少', async () => {
    w = mount(WaffleChart, {
      props: { data: DATA, direction: 'column', legendBelow: true, enableTooltip: false },
      slots: { tooltip: `<template #tooltip="{ tooltipData, tooltipVisible }"><i data-custom>{{ tooltipVisible ? tooltipData.label : '' }}</i></template>` },
    })
    const c9 = w.find('rect[data-cell="9"]')
    expect(c9.attributes('x')).toBe('0')
    expect(Number(c9.attributes('y'))).toBeGreaterThan(0)
    expect(w.find('.flex-col.gap-4').exists()).toBe(true)
    await w.findAll('rect[data-owner="1"]')[0].trigger('mouseenter')
    expect(w.find('[data-tooltip]').exists()).toBe(false)
    expect(w.find('[data-custom]').text()).toBe('重工')
    const api = w.vm as unknown as { items: () => { cells: number }[]; total: () => number }
    expect(api.items().map((i) => i.cells)).toEqual([92, 5, 3])
    expect(api.total()).toBe(100)
    await w.setProps({ data: DATA.slice(0, 1) })
    expect(w.find('[data-custom]').text()).toBe('')
    w.unmount()
    mountIt({ data: [], emptyText: '今天還沒有資料' })
    expect(w!.text()).toContain('今天還沒有資料')
    expect(w!.find('[data-plot]').exists()).toBe(false)
  })

  it('英文', () => {
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, { default: () => h(WaffleChart, { data: [{ label: 'Done', value: 3 }], total: 4 }) }) })
    expect(w.find('[data-plot]').attributes('aria-label')).toBe('Waffle chart: Done 3 (75%); Remaining 1 (25%)')
  })
})
