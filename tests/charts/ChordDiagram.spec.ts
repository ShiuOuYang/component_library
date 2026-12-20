import { afterEach, describe, expect, it } from 'vitest'
import { h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChordDiagram from '@/components/library/charts/ChordDiagram.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const LINKS = [
  { source: '組裝', target: '測試', value: 30 },
  { source: '測試', target: '組裝', value: 12 },
  { source: '包裝', target: '組裝', value: 8 },
  { source: '測試', target: '包裝', value: 6 },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(ChordDiagram, { props: { links: LINKS, ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const tip = () => w!.find('[data-tooltip]')
const live = () => w!.find('p[aria-live]').text()
const ribbon = (s: number, t: number) => w!.find(`path[data-ribbon="${s}|${t}"]`)

describe('ChordDiagram', () => {
  it('弧、帶子、標籤、摘要與資料表', () => {
    mountIt({ title: '支援工時', unit: 'h' })
    expect(w!.find('h3').text()).toBe('支援工時')
    expect(w!.findAll('path[data-group]')).toHaveLength(3)
    expect(w!.findAll('path[data-ribbon]')).toHaveLength(4)
    expect(w!.findAll('[data-label]').map((l) => l.text())).toEqual(['組裝組裝', '測試測試', '包裝包裝'])
    expect(plot().attributes('tabindex')).toBe('0')
    expect(plot().attributes('aria-label')).toBe('支援工時：3 個對象之間的往來，合計 56 h。可用左右鍵切換對象、上下鍵逐條查看往來，Enter 選取')
    const rows = w!.findAll('.sr-only tbody tr').map((r) => r.findAll('th, td').map((c) => c.text()))
    expect(rows[0]).toEqual(['組裝', '0', '30', '0'])
    expect(rows[1]).toEqual(['測試', '12', '0', '6'])
  })

  it('滑過弧：只亮相關帶子、tooltip 流出流入與往來對象、group-hover；離開清掉', async () => {
    mountIt({ unit: 'h' })
    await w!.find('path[data-group="2"]').trigger('mouseenter')
    expect(tip().text()).toContain('包裝')
    expect(w!.find('[data-tooltip-totals]').text()).toBe('流出 8 h · 流入 6 h')
    expect(w!.findAll('[data-tooltip-row]').map((r) => r.text().replace(/\s+/g, ''))).toEqual(['組裝→8←0', '測試→0←6'])
    expect(ribbon(2, 0).attributes('fill-opacity')).toBe('0.85')
    expect(ribbon(0, 1).attributes('fill-opacity')).toBe('0.08')
    expect(w!.emitted('group-hover')![0][0]).toMatchObject({ name: '包裝', out: 8, in: 6 })
    await plot().trigger('mouseleave')
    expect(tip().exists()).toBe(false)
    expect(ribbon(0, 1).attributes('fill-opacity')).toBe('0.62')
  })

  it('滑過帶子：兩個方向的量；點擊 link-click', async () => {
    mountIt()
    await ribbon(0, 1).trigger('mouseenter')
    expect(w!.findAll('[data-tooltip-row]').map((r) => r.text())).toEqual(['組裝 → 測試：30', '測試 → 組裝：12'])
    expect(ribbon(0, 1).attributes('fill-opacity')).toBe('0.9')
    await ribbon(0, 1).trigger('click')
    expect(w!.emitted('link-click')![0][0]).toEqual({ source: '組裝', target: '測試', value: 30, reverse: 12 })
    expect(live()).toBe('組裝 → 測試：30；測試 → 組裝：12')
  })

  it('點弧固定聚焦（v-model:selected），再點取消；外部設定', async () => {
    mountIt()
    await w!.find('path[data-group="0"]').trigger('click')
    expect(w!.emitted('update:selected')![0]).toEqual(['組裝'])
    expect(w!.emitted('group-click')![0][0]).toMatchObject({ name: '組裝' })
    await plot().trigger('mouseleave')
    // 固定聚焦：只亮組裝的帶子
    expect(ribbon(1, 2).attributes('fill-opacity')).toBe('0.08')
    expect(ribbon(0, 1).attributes('fill-opacity')).toBe('0.85')
    await w!.find('[data-label="0"]').trigger('click')
    expect(w!.emitted('update:selected')![1]).toEqual([null])
    await w!.setProps({ selected: '包裝' })
    expect(ribbon(2, 0).attributes('fill-opacity')).toBe('0.85')
    expect(ribbon(0, 1).attributes('fill-opacity')).toBe('0.08')
  })

  it('鍵盤：左右換對象、上下逐條帶子、Enter、Esc', async () => {
    mountIt()
    await plot().trigger('keydown', { key: 'ArrowRight' })
    expect(live()).toBe('組裝：流出 30，流入 20')
    await plot().trigger('keydown', { key: 'ArrowLeft' })
    expect(live()).toContain('包裝')
    await plot().trigger('keydown', { key: 'ArrowRight' })
    await plot().trigger('keydown', { key: 'ArrowDown' })
    expect(live()).toBe('組裝 → 測試：30；測試 → 組裝：12')
    await plot().trigger('keydown', { key: 'Enter' })
    expect(w!.emitted('link-click')![0][0]).toMatchObject({ source: '組裝', target: '測試' })
    await plot().trigger('keydown', { key: 'ArrowDown' })
    expect(live()).toBe('測試 → 組裝：12；組裝 → 測試：30')
    await plot().trigger('keydown', { key: 'ArrowDown' })
    expect(live()).toBe('包裝 → 組裝：8')
    await plot().trigger('keydown', { key: 'ArrowDown' })
    expect(live()).toBe('組裝：流出 30，流入 20')
    await plot().trigger('keydown', { key: 'ArrowUp' })
    expect(live()).toBe('包裝 → 組裝：8')
    await plot().trigger('keydown', { key: 'ArrowRight' })
    expect(live()).toContain('測試：流出')
    await plot().trigger('keydown', { key: 'Enter' })
    expect(w!.emitted('update:selected')![0]).toEqual(['測試'])
    await plot().trigger('keydown', { key: 'Escape' })
    expect(tip().exists()).toBe(false)
  })

  it('無方向、自訂顏色、expose、slot、空資料', async () => {
    w = mount(ChordDiagram, {
      props: { links: LINKS, directed: false, colors: { 組裝: 'red' }, enableTooltip: false },
      slots: { tooltip: `<template #tooltip="{ tooltipData, tooltipVisible }"><i data-custom>{{ tooltipVisible ? tooltipData.kind : '' }}</i></template>` },
    })
    // 無方向：每對一條帶子
    expect(w.findAll('path[data-ribbon]')).toHaveLength(3)
    expect(w.find('path[data-group="0"]').attributes('style')).toContain('red')
    await w.find('path[data-group="1"]').trigger('mouseenter')
    expect(w.find('[data-tooltip]').exists()).toBe(false)
    expect(w.find('[data-custom]').text()).toBe('group')
    const api = w.vm as unknown as { matrix: () => { names: string[] }; groupStats: (n: string) => { out: number } | null }
    expect(api.matrix().names).toEqual(['組裝', '測試', '包裝'])
    expect(api.groupStats('測試')!.out).toBe(18)
    expect(api.groupStats('無')).toBeNull()
    w.unmount()
    mountIt({ links: [], emptyText: '本月沒有支援' })
    expect(w!.text()).toContain('本月沒有支援')
  })

  it('英文', () => {
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, { default: () => h(ChordDiagram, { links: LINKS }) }) })
    expect(w.find('[data-plot]').attributes('aria-label')).toBe(
      'Chord diagram: flows among 3 items, 56 in total. Use left/right arrow keys to switch items, up/down to step through flows, Enter to select',
    )
  })
})
