import { afterEach, describe, expect, it } from 'vitest'
import { h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import BeeswarmChart from '@/components/library/charts/BeeswarmChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const DATA = [
  { group: '王', value: 48, label: 'S1' },
  { group: '王', value: 52, label: 'S2' },
  { group: '王', value: 61, label: 'S3' },
  { group: '李', value: 45, label: 'S4' },
  { group: '李', value: 50, label: 'S5' },
  { group: '李', value: 39, label: 'S6' },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(BeeswarmChart, { props: { data: DATA, width: 600, ...props } }))
const pts = () => w!.findAll('circle[data-point]')
const svg = () => w!.find('[data-plot]')
const tip = () => w!.find('[data-tooltip]')

describe('BeeswarmChart', () => {
  it('點、組名、中位數、規格線、超規標示與摘要', () => {
    mountIt({ title: '週期時間', unit: '秒', valueLabel: '時間', lsl: 40, usl: 60, target: 50, showMean: true })
    expect(w!.find('h3').text()).toBe('週期時間')
    expect(pts()).toHaveLength(6)
    expect(w!.find('[data-group-label="0"]').text()).toBe('王')
    expect(w!.findAll('[data-median]')).toHaveLength(2)
    expect(w!.findAll('[data-mean]')).toHaveLength(2)
    expect(w!.findAll('[data-spec]').map((g) => g.attributes('data-spec'))).toEqual(['lsl', 'usl', 'target'])
    expect(w!.find('circle[data-point="2"]').attributes('data-status')).toBe('high')
    expect(w!.find('circle[data-point="5"]').attributes('data-status')).toBe('low')
    expect(w!.find('[data-total]').text()).toBe('6 筆')
    expect(w!.find('[data-out-total]').text()).toContain('超出規格 2 筆')
    expect(svg().attributes('aria-label')).toBe('週期時間：2 組共 6 筆，超出規格 2 筆。可用方向鍵逐點查看，Enter 選取')
    expect(svg().text()).toContain('時間（秒）')
    // 隱藏統計表
    const rows = w!.findAll('.sr-only tbody tr')
    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('王')
    expect(rows[0].text()).toContain('53.6667')
    expect(rows[1].findAll('td')[5].text()).toBe('1')
  })

  it('沒有規格時不顯示超規；單一組不寫組名；空資料', () => {
    mountIt({ data: [{ value: 1 }, { value: 2 }] })
    expect(w!.find('[data-out-total]').exists()).toBe(false)
    expect(svg().attributes('aria-label')).toBe('蜂群圖：1 組共 2 筆。可用方向鍵逐點查看，Enter 選取')
    expect(w!.find('[data-group-label="0"]').text()).toBe('全部')
    w!.unmount()
    mountIt({ data: [{ value: null }], emptyText: '尚無量測' })
    expect(w!.text()).toContain('尚無量測')
    expect(w!.find('[data-plot]').exists()).toBe(false)
  })

  it('滑過點：tooltip、point-hover、放大；離開清掉；點擊 point-click', async () => {
    mountIt({ usl: 60, unit: '秒' })
    await w!.find('circle[data-point="2"]').trigger('mouseenter')
    expect(tip().text()).toContain('S3')
    expect(tip().text()).toContain('王')
    expect(tip().text()).toContain('61 秒')
    expect(tip().text()).toContain('高於上限')
    expect(w!.emitted('point-hover')![0][0]).toMatchObject({ index: 2, value: 61, status: 'high' })
    expect(Number(w!.find('circle[data-point="2"]').attributes('r'))).toBeGreaterThan(Number(w!.find('circle[data-point="0"]').attributes('r')))
    // 同一點再進來不重發
    await w!.find('circle[data-point="2"]').trigger('mouseenter')
    expect(w!.emitted('point-hover')).toHaveLength(1)
    await svg().trigger('mouseleave')
    expect(tip().exists()).toBe(false)
    expect(w!.emitted('point-hover')![1][0]).toBeNull()
    await w!.find('circle[data-point="4"]').trigger('click')
    expect(w!.emitted('point-click')![0][0]).toMatchObject({ label: 'S5', group: '李' })
  })

  it('滑過組名淡化其他組；點組名 group-click', async () => {
    mountIt()
    await w!.find('[data-group-label="1"]').trigger('mouseenter')
    expect(w!.find('[data-group="王"]').attributes('style')).toContain('opacity: 0.3')
    expect(w!.find('[data-group="李"]').attributes('style')).toContain('opacity: 1')
    await w!.find('[data-group-label="1"]').trigger('click')
    expect(w!.emitted('group-click')![0][0]).toMatchObject({ name: '李' })
    await w!.find('[data-group-label="1"]').trigger('mouseleave')
    expect(w!.find('[data-group="王"]').attributes('style')).toContain('opacity: 1')
  })

  it('鍵盤（橫式）：← → 組內依數值、↑ ↓ 換組停在最接近的值、Home End、Enter、Esc、blur', async () => {
    mountIt()
    await svg().trigger('keydown', { key: 'ArrowRight' })
    // 第一組（王）最小的 48
    expect(tip().text()).toContain('48')
    expect(w!.find('[aria-live="polite"]').text()).toBe('S1，王，48')
    await svg().trigger('keydown', { key: 'ArrowRight' })
    await svg().trigger('keydown', { key: 'ArrowRight' })
    await svg().trigger('keydown', { key: 'ArrowRight' })
    expect(tip().text()).toContain('61')
    // ↓ 換到李：離 61 最近的是 50
    await svg().trigger('keydown', { key: 'ArrowDown' })
    expect(tip().text()).toContain('50')
    // 最後一組再 ↓ 不動
    await svg().trigger('keydown', { key: 'ArrowDown' })
    expect(tip().text()).toContain('50')
    await svg().trigger('keydown', { key: 'Home' })
    expect(tip().text()).toContain('39')
    await svg().trigger('keydown', { key: 'ArrowLeft' })
    expect(tip().text()).toContain('39')
    await svg().trigger('keydown', { key: 'End' })
    expect(tip().text()).toContain('50')
    await svg().trigger('keydown', { key: 'ArrowUp' })
    expect(tip().text()).toContain('48')
    await svg().trigger('keydown', { key: 'Enter' })
    expect(w!.emitted('point-click')![0][0]).toMatchObject({ label: 'S1' })
    await svg().trigger('keydown', { key: ' ' })
    expect(w!.emitted('point-click')).toHaveLength(2)
    await svg().trigger('keydown', { key: 'x' })
    expect(tip().exists()).toBe(true)
    await svg().trigger('keydown', { key: 'Escape' })
    expect(tip().exists()).toBe(false)
    // 沒選到時 Enter、其他鍵不處理
    await svg().trigger('keydown', { key: 'Enter' })
    expect(w!.emitted('point-click')).toHaveLength(2)
    await svg().trigger('keydown', { key: 'End' })
    expect(tip().text()).toContain('48')
    await svg().trigger('blur')
    expect(tip().exists()).toBe(false)
  })

  it('直式：↑ ↓ 沿數值、← → 換組；跳過空組；資料改變時清掉失效的選取', async () => {
    mountIt({ orientation: 'vertical', groups: ['王', '空', '李'], height: 300 })
    expect(w!.find('svg').attributes('height')).toBe('300')
    await svg().trigger('keydown', { key: 'ArrowUp' })
    expect(tip().text()).toContain('48')
    await svg().trigger('keydown', { key: 'ArrowUp' })
    expect(tip().text()).toContain('52')
    await svg().trigger('keydown', { key: 'ArrowDown' })
    expect(tip().text()).toContain('48')
    await svg().trigger('keydown', { key: 'ArrowRight' })
    // 跳過「空」，到李：離 48 最近的是 50
    expect(tip().text()).toContain('50')
    await svg().trigger('keydown', { key: 'ArrowLeft' })
    expect(tip().text()).toContain('48')
    await svg().trigger('keydown', { key: 'ArrowRight' })
    await w!.setProps({ data: DATA.slice(0, 3) })
    expect(tip().exists()).toBe(false)
  })

  it('enableTooltip=false 與 tooltip slot、自訂格式、domain、expose、點太多提示', async () => {
    w = mount(BeeswarmChart, {
      props: { data: DATA, enableTooltip: false, valueFormat: (v: number) => `${v}s`, domain: [0, 100] },
      slots: { tooltip: `<template #tooltip="{ tooltipData, tooltipVisible }"><i data-custom>{{ tooltipVisible ? tooltipData.label : '' }}</i></template>` },
    })
    await w.find('circle[data-point="1"]').trigger('mouseenter')
    expect(w.find('[data-tooltip]').exists()).toBe(false)
    expect(w.find('[data-custom]').text()).toBe('S2')
    expect(w.find('[data-plot]').text()).toContain('100s')
    const api = w.vm as unknown as { groups: () => { name: string }[]; layoutInfo: () => { radius: number; overflow: boolean } }
    expect(api.groups().map((g) => g.name)).toEqual(['王', '李'])
    expect(api.layoutInfo()).toEqual({ radius: 4, overflow: false })
    w.unmount()
    const many = Array.from({ length: 400 }, (_, i) => ({ value: 50 + (i % 3) * 0.01 }))
    mountIt({ data: many, bandSize: 24 })
    expect(w!.find('[data-overflow]').exists()).toBe(true)
  })

  it('英文', () => {
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, { default: () => h(BeeswarmChart, { data: DATA, usl: 60 }) }) })
    expect(w.find('[data-plot]').attributes('aria-label')).toBe('Beeswarm chart: 6 records in 2 groups, 1 out of spec. Use arrow keys to step through points, Enter to select')
  })
})
