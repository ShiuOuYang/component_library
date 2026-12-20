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

describe('BeeswarmChart：選取點、框選數值範圍', () => {
  function pointerAt(el: Element, type: string, x: number) {
    const e = new Event(type, { bubbles: true })
    Object.defineProperties(e, { clientX: { value: x }, clientY: { value: 30 } })
    el.dispatchEvent(e)
  }
  const cx = (i: number) => Number(w!.find(`circle[data-point="${i}"]`).attributes('cx'))

  it('點擊切換選取（v-model:selected）：統計、其他點淡化；清除', async () => {
    mountIt({ lsl: 40, usl: 60 })
    await w!.find('circle[data-point="4"]').trigger('click')
    await w!.find('circle[data-point="2"]').trigger('click')
    expect(w!.emitted('update:selected')!.at(-1)).toEqual([[4, 2]])
    expect(w!.find('circle[data-point="4"]').attributes('data-selected')).toBe('true')
    expect(w!.find('circle[data-point="0"]').attributes('opacity')).toBe('0.2')
    expect(w!.find('circle[data-point="4"]').attributes('opacity')).toBe('1')
    const s = w!.find('[data-selection-summary]')
    expect(s.find('[data-selection-count]').text()).toBe('已選 2 筆')
    expect(s.find('[data-selection-mean]').text()).toBe('平均 55.5')
    expect(s.find('[data-selection-span]').text()).toBe('50 – 61')
    expect(s.find('[data-selection-out]').text()).toBe('超出規格 1 筆')
    await w!.find('circle[data-point="2"]').trigger('click')
    expect(w!.emitted('update:selected')!.at(-1)).toEqual([[4]])
    expect(w!.find('[data-selection-span]').exists()).toBe(false)
    await w!.find('[data-clear-selection]').trigger('click')
    expect(w!.emitted('update:selected')!.at(-1)).toEqual([[]])
    expect(w!.find('[data-selection-summary]').exists()).toBe(false)
  })

  it('受控 valueRange：範圍內筆數、各組筆數、範圍外淡化；清除', async () => {
    mountIt({ valueRange: [52, 45], unit: '秒' })
    const s = w!.find('[data-range-summary]')
    expect(s.find('[data-range-title]').text()).toBe('範圍 45 秒 – 52 秒')
    expect(s.find('[data-range-count]').text()).toBe('4 / 6 筆（66.7%）')
    expect(s.findAll('[data-range-group]').map((g) => g.text())).toEqual(['王 2', '李 2'])
    expect(w!.find('circle[data-point="0"]').attributes('data-in-range')).toBe('true')
    expect(w!.find('circle[data-point="2"]').attributes('opacity')).toBe('0.2')
    expect(w!.find('[data-range-band]').exists()).toBe(true)
    await s.find('[data-clear-range]').trigger('click')
    expect(w!.emitted('update:valueRange')!.at(-1)).toEqual([null])
    expect(w!.find('[data-range-band]').exists()).toBe(false)
  })

  it('沿數值軸拖曳框選：update:valueRange、range-select；放開後的 click 不算點選', async () => {
    mountIt()
    const el = svg().element
    pointerAt(el, 'pointerdown', cx(5) - 1)
    pointerAt(el, 'pointermove', cx(1) + 1)
    await w!.vm.$nextTick()
    expect(w!.find('[data-range-band]').classes()).toContain('is-dragging')
    window.dispatchEvent(new Event('pointerup'))
    await w!.vm.$nextTick()
    const r = w!.emitted('update:valueRange')!.at(-1)![0] as [number, number]
    expect(r[0]).toBeLessThanOrEqual(39)
    expect(r[1]).toBeGreaterThanOrEqual(52)
    // 對齊到刻度間距的 1/10
    expect(Number.isInteger(Math.round(r[0] * 1e6) / 1e5)).toBe(true)
    expect(w!.emitted('range-select')!.at(-1)![0]).toMatchObject({ count: 5, total: 6 })
    await w!.find('circle[data-point="0"]').trigger('click')
    expect(w!.emitted('point-click')).toBeUndefined()
    await w!.find('circle[data-point="0"]').trigger('click')
    expect(w!.emitted('point-click')).toHaveLength(1)
    // 移動不到 4px：不算框選
    pointerAt(el, 'pointerdown', cx(5))
    pointerAt(el, 'pointermove', cx(5) + 2)
    window.dispatchEvent(new Event('pointerup'))
    expect(w!.emitted('update:valueRange')).toHaveLength(1)
  })

  it('Esc 分層：tooltip → 選取 → 範圍；Enter 切換選取', async () => {
    mountIt({ selected: [0], valueRange: [40, 50] })
    await w!.find('circle[data-point="4"]').trigger('mouseenter')
    expect(tip().exists()).toBe(true)
    await svg().trigger('keydown', { key: 'Escape' })
    expect(tip().exists()).toBe(false)
    expect(w!.emitted('update:selected')).toBeUndefined()
    await svg().trigger('keydown', { key: 'Escape' })
    expect(w!.emitted('update:selected')!.at(-1)).toEqual([[]])
    await svg().trigger('keydown', { key: 'Escape' })
    expect(w!.emitted('update:valueRange')!.at(-1)).toEqual([null])
    expect(w!.find('[aria-live="polite"]').text()).toBe('已清除範圍')
    await svg().trigger('keydown', { key: 'ArrowRight' })
    await svg().trigger('keydown', { key: 'Enter' })
    expect(w!.emitted('update:selected')!.at(-1)).toEqual([[0]])
  })

  it('expose select / selection / range / selectRange；selectable=false、enableRangeSelect=false', async () => {
    mountIt({ selectable: false, enableRangeSelect: false })
    const vm = w!.vm as unknown as {
      select: (i: number[]) => void
      selection: () => { index: number }[]
      range: () => { count: number } | null
      selectRange: (lo: number | null, hi?: number) => void
    }
    await w!.find('circle[data-point="1"]').trigger('click')
    expect(w!.emitted('point-click')).toHaveLength(1)
    expect(w!.emitted('update:selected')).toBeUndefined()
    pointerAt(svg().element, 'pointerdown', cx(5) - 1)
    pointerAt(svg().element, 'pointermove', cx(1) + 1)
    window.dispatchEvent(new Event('pointerup'))
    expect(vm.range()).toBeNull()
    vm.select([3, 99, 1])
    await w!.vm.$nextTick()
    expect(vm.selection().map((p) => p.index)).toEqual([1, 3])
    vm.selectRange(50, 61)
    expect(vm.range()).toMatchObject({ count: 3 })
    vm.selectRange(null)
    expect(vm.range()).toBeNull()
  })
})
