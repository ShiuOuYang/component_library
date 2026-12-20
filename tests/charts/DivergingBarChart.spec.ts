import { afterEach, describe, expect, it } from 'vitest'
import { h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import DivergingBarChart from '@/components/library/charts/DivergingBarChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const LEVELS = ['非常不同意', '不同意', '普通', '同意', '非常同意']
const DATA = [
  { label: '工作環境安全', counts: [2, 8, 10, 50, 30] },
  { label: '教育訓練足夠', counts: [10, 30, 20, 30, 10] },
  { label: '主管願意聽意見', counts: [5, 15, 20, 40, 20] },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(DivergingBarChart, { props: { data: DATA, levels: LEVELS, width: 640, ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const tip = () => w!.find('[data-tooltip]')
const seg = (row: number, level: number) => w!.find(`rect[data-seg="${row}|${level}"]`)
const order = () => w!.findAll('g[data-row]').map((g) => g.attributes('data-row'))
const live = () => w!.find('p[aria-live]').text()

describe('DivergingBarChart', () => {
  it('每列各級色段、中立跨中線、兩端合計、摘要與資料表', () => {
    mountIt({ title: '員工滿意度' })
    expect(w!.findAll('rect[data-seg]')).toHaveLength(15)
    const center = Number(w!.find('[data-center]').attributes('x1'))
    const n = seg(0, 2)
    const nx = Number(n.attributes('x'))
    const nw = Number(n.attributes('width'))
    expect(nx + nw / 2).toBeCloseTo(center, 3)
    expect(Number(seg(0, 1).attributes('x')) + Number(seg(0, 1).attributes('width'))).toBeCloseTo(nx, 3)
    expect(Number(seg(0, 3).attributes('x'))).toBeCloseTo(nx + nw, 3)
    expect(w!.findAll('[data-neg-total]').map((t) => t.text())).toEqual(['10%', '40%', '20%'])
    expect(w!.findAll('[data-pos-total]').map((t) => t.text())).toEqual(['80%', '40%', '60%'])
    expect(plot().attributes('tabindex')).toBe('0')
    expect(plot().attributes('aria-label')).toBe(
      '員工滿意度：左側為非常不同意、右側為非常同意。工作環境安全 負面 10%、正面 80%；教育訓練足夠 負面 40%、正面 40%；主管願意聽意見 負面 20%、正面 60%。可用上下鍵換列、左右鍵換級，Enter 選取',
    )
    const rows = w!.findAll('.sr-only tbody tr').map((r) => r.findAll('th, td').map((c) => c.text()))
    expect(rows[0]).toEqual(['工作環境安全', '2 · 2%', '8 · 8%', '10 · 10%', '50 · 50%', '30 · 30%', '10%', '80%'])
    // 負面越極端越深：預設顏色不同
    expect(seg(0, 0).attributes('style')).not.toBe(seg(0, 1).attributes('style'))
    expect(w!.findAll('[data-legend-item]')).toHaveLength(5)
  })

  it('滑過色段：tooltip（該級與整列合計）、其他列淡化、segment-hover；點擊 segment-click；離開', async () => {
    mountIt({ unit: '人' })
    await seg(1, 1).trigger('mouseenter')
    expect(tip().text()).toContain('教育訓練足夠')
    expect(tip().text()).toContain('不同意')
    expect(tip().text()).toContain('30 人')
    expect(w!.find('[data-tooltip-summary]').text()).toBe('負面 40% · 中立 20% · 正面 40%')
    expect(tip().text()).toContain('共 100')
    expect(w!.find('g[data-row="0"]').attributes('opacity')).toBe('0.4')
    expect(w!.find('g[data-row="1"]').attributes('opacity')).toBe('1')
    expect(w!.emitted('segment-hover')![0][0]).toMatchObject({ label: '教育訓練足夠', index: 1, level: 1, levelLabel: '不同意', count: 30, share: 0.3 })
    await seg(1, 1).trigger('click')
    expect(w!.emitted('segment-click')![0][0]).toMatchObject({ index: 1, level: 1 })
    await plot().trigger('mouseleave')
    expect(tip().exists()).toBe(false)
    expect(w!.emitted('segment-hover')!.slice(-1)[0][0]).toBeNull()
  })

  it('圖例：滑過只亮那一級；點擊依該級排序（再點還原）、sort-change、resetSort', async () => {
    mountIt()
    await w!.find('[data-legend-item="4"]').trigger('mouseenter')
    expect(seg(0, 0).attributes('opacity')).toBe('0.25')
    expect(seg(0, 4).attributes('opacity')).toBe('1')
    await w!.find('[data-legend-item="4"]').trigger('mouseleave')
    expect(seg(0, 0).attributes('opacity')).toBe('1')
    expect(order()).toEqual(['0', '1', '2'])
    await w!.find('[data-legend-item="1"]').trigger('click')
    expect(w!.emitted('sort-change')![0]).toEqual([1])
    expect(w!.find('[data-legend-item="1"]').attributes('aria-pressed')).toBe('true')
    expect(w!.findAll('g[data-row]')[0].attributes('data-row')).toBe('1')
    expect(order()).toEqual(['1', '2', '0'])
    await w!.find('[data-legend-item="1"]').trigger('click')
    expect(w!.emitted('sort-change')![1]).toEqual([null])
    expect(order()).toEqual(['0', '1', '2'])
    await w!.find('[data-legend-item="0"]').trigger('click')
    const api = w!.vm as unknown as { sortLevel: () => number | null; resetSort: () => void; rows: () => { label: string }[] }
    expect(api.sortLevel()).toBe(0)
    api.resetSort()
    await w!.vm.$nextTick()
    expect(api.sortLevel()).toBeNull()
    expect(api.rows().map((r) => r.label)).toEqual(DATA.map((d) => d.label))
  })

  it('sort prop、neutral=side、count 模式、偶數級', async () => {
    mountIt({ sort: 'negative' })
    expect(order()).toEqual(['1', '2', '0'])
    await w!.setProps({ sort: 'positive' })
    expect(order()).toEqual(['0', '2', '1'])
    await w!.setProps({ sort: 'none', neutral: 'side' })
    const center = Number(w!.find('[data-center]').attributes('x1'))
    expect(Number(seg(0, 3).attributes('x'))).toBeCloseTo(center, 3)
    expect(Number(seg(0, 2).attributes('x'))).toBeGreaterThan(Number(seg(0, 4).attributes('x')) + Number(seg(0, 4).attributes('width')))
    await w!.setProps({ neutral: 'split', mode: 'count', data: [{ label: 'A', counts: [1, 1, 0, 1, 1] }, { label: 'B', counts: [5, 5, 0, 5, 5] }] })
    expect(Number(seg(1, 4).attributes('width'))).toBeCloseTo(Number(seg(0, 4).attributes('width')) * 5, 3)
    await w!.setProps({ levels: ['差', '尚可', '好', '很好'], data: [{ label: 'A', counts: [1, 2, 3, 4] }] })
    expect(w!.findAll('rect[data-seg]')).toHaveLength(4)
    expect(Number(seg(0, 2).attributes('x'))).toBeCloseTo(Number(w!.find('[data-center]').attributes('x1')), 3)
  })

  it('鍵盤：上下換列（停在同一級）、左右換級、Home / End、Enter、Esc', async () => {
    mountIt()
    await plot().trigger('keydown', { key: 'ArrowDown' })
    expect(live()).toBe('工作環境安全，非常不同意：2（2%）')
    await plot().trigger('keydown', { key: 'ArrowRight' })
    await plot().trigger('keydown', { key: 'ArrowRight' })
    expect(live()).toBe('工作環境安全，普通：10（10%）')
    await plot().trigger('keydown', { key: 'ArrowDown' })
    expect(live()).toBe('教育訓練足夠，普通：20（20%）')
    await plot().trigger('keydown', { key: 'Enter' })
    expect(w!.emitted('segment-click')![0][0]).toMatchObject({ index: 1, level: 2 })
    await plot().trigger('keydown', { key: 'End' })
    expect(live()).toContain('主管願意聽意見')
    await plot().trigger('keydown', { key: 'ArrowLeft' })
    expect(live()).toContain('不同意：15')
    await plot().trigger('keydown', { key: 'Escape' })
    expect(tip().exists()).toBe(false)
  })

  it('enableTooltip=false 與 slot、自訂顏色、空資料', async () => {
    w = mount(DivergingBarChart, {
      props: { data: DATA, levels: LEVELS, enableTooltip: false, colors: ['red', 'pink', 'gray', 'skyblue', 'blue'] },
      slots: { tooltip: `<template #tooltip="{ tooltipData, tooltipVisible }"><i data-custom>{{ tooltipVisible ? tooltipData.levelLabel : '' }}</i></template>` },
    })
    expect(w.find('rect[data-seg="0|0"]').attributes('style')).toContain('red')
    await w.find('rect[data-seg="0|4"]').trigger('mouseenter')
    expect(w.find('[data-custom]').text()).toBe('非常同意')
    w.unmount()
    mountIt({ data: [{ label: 'x', counts: [0, 0, 0, 0, 0] }], emptyText: '還沒有回覆' })
    expect(w!.text()).toContain('還沒有回覆')
    expect(plot().exists()).toBe(false)
  })

  it('英文', () => {
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, { default: () => h(DivergingBarChart, { data: [{ label: 'Q', counts: [1, 3] }], levels: ['No', 'Yes'] }) }) })
    expect(w.find('[data-plot]').attributes('aria-label')).toBe(
      'Diverging bar chart: left side is No, right side is Yes. Q negative 25%, positive 75%. Use up/down arrow keys to change rows, left/right to change levels, Enter to select',
    )
  })

  it('選取比較：點列名或色段切換選取、淡化未選、兩列出現差異（百分點）、第三列換掉最早選的、清除', async () => {
    mountIt()
    const labels = () => w!.findAll('[data-row-label]')
    const lastSel = () => w!.emitted('update:selected')!.slice(-1)[0][0]
    await labels()[0].trigger('click')
    expect(lastSel()).toEqual(['工作環境安全'])
    expect(live()).toBe('已選 工作環境安全')
    expect(w!.find('g[data-row="0"]').attributes('data-selected')).toBe('true')
    expect(w!.findAll('[data-selected-mark]')).toHaveLength(1)
    expect(w!.findAll('g[data-row]').map((g) => g.attributes('opacity'))).toEqual(['1', '0.4', '0.4'])
    expect(w!.find('[data-compare-hint]').text()).toContain('已選 工作環境安全（淨分 +70%），再選一列就能比較')
    await seg(1, 3).trigger('click')
    expect(w!.emitted('segment-click')).toHaveLength(1)
    expect(lastSel()).toEqual(['工作環境安全', '教育訓練足夠'])
    expect(w!.find('[data-compare-title]').text()).toBe('教育訓練足夠 相對 工作環境安全')
    expect(w!.find('[data-compare-positive]').text()).toBe('正面合計 \u221240.0 個百分點')
    expect(w!.find('[data-compare-negative]').text()).toBe('負面合計 +30.0 個百分點')
    expect(w!.find('[data-compare-net]').text()).toBe('淨分 \u221270.0 個百分點')
    await seg(1, 3).trigger('mouseenter')
    expect(w!.find('[data-tooltip-net]').text()).toBe('淨分 0%')
    await labels()[2].trigger('click')
    expect(lastSel()).toEqual(['教育訓練足夠', '主管願意聽意見'])
    expect(w!.find('[data-compare-net]').text()).toBe('淨分 +40.0 個百分點')
    await labels()[2].trigger('click')
    expect(live()).toBe('取消選取 主管願意聽意見')
    await w!.find('[data-clear-selection]').trigger('click')
    expect(lastSel()).toEqual([])
    expect(live()).toBe('已清除選取')
    expect(w!.find('[data-compare-hint]').exists()).toBe(false)
  })

  it('v-model:selected、Esc 分層（tooltip → 選取）、Enter 選取、對外方法、selectable=false', async () => {
    mountIt({ selected: ['主管願意聽意見', '工作環境安全'] })
    expect(w!.find('[data-compare-title]').text()).toBe('工作環境安全 相對 主管願意聽意見')
    await w!.setProps({ selected: ['教育訓練足夠'] })
    expect(w!.find('[data-compare]').exists()).toBe(false)
    expect(w!.find('[data-compare-hint]').exists()).toBe(true)
    await plot().trigger('keydown', { key: 'ArrowDown' })
    await plot().trigger('keydown', { key: 'Enter' })
    expect(w!.emitted('update:selected')!.slice(-1)[0][0]).toEqual(['教育訓練足夠', '工作環境安全'])
    expect(tip().exists()).toBe(true)
    await plot().trigger('keydown', { key: 'Escape' })
    expect(tip().exists()).toBe(false)
    expect(w!.find('[data-compare]').exists()).toBe(true)
    await plot().trigger('keydown', { key: 'Escape' })
    expect(w!.find('[data-compare]').exists()).toBe(false)
    expect(live()).toBe('已清除選取')
    const vm = w!.vm as unknown as {
      select: (l: string[]) => void
      selection: () => { label: string }[]
      comparison: () => { netDiff: number } | null
    }
    vm.select(['工作環境安全', '不存在', '主管願意聽意見'])
    await w!.vm.$nextTick()
    expect(vm.selection().map((r) => r.label)).toEqual(['工作環境安全', '主管願意聽意見'])
    expect(vm.comparison()!.netDiff).toBeCloseTo(-0.3, 6)
    w!.unmount()
    mountIt({ selectable: false })
    await w!.findAll('[data-row-label]')[0].trigger('click')
    await seg(0, 0).trigger('click')
    expect(w!.emitted('update:selected')).toBeUndefined()
    expect(w!.emitted('segment-click')).toHaveLength(1)
  })
})
