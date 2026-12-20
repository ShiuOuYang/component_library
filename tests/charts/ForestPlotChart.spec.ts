import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import ForestPlotChart from '@/components/library/charts/ForestPlotChart.vue'
import type { ForestRow } from '@/components/library'

const DATA = [
  { m: 'M1', mean: 10, lower: 9, upper: 11, n: 20 },
  { m: 'M2', mean: 13, lower: 12, upper: 14, n: 5 },
  { m: 'M3', mean: 7, lower: 6.5, upper: 7.5, n: 80 },
  { m: 'M4', mean: 10.5, lower: 9.5, upper: 13 },
]
const BASE = { data: DATA, labelField: 'm', reference: 11.5, width: 640 }

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(ForestPlotChart, { props: { ...BASE, ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const tip = () => w!.find('[data-tooltip]')
const live = () => w!.find('p[aria-live]').text()
const row = (k: string) => w!.find(`[data-row="${k}"]`)
const key = (k: string) => plot().trigger('keydown', { key: k })
const last = <T>(name: string) => {
  const list = w!.emitted(name) ?? []
  return list[list.length - 1]?.[0] as T
}

describe('ForestPlotChart', () => {
  it('每組一列：區間、平均方塊（大小依樣本數）、狀態；標題列計數、信賴水準、目標線；資料表', () => {
    mountIt({ title: '外徑', unit: 'mm' })
    expect(w!.findAll('[data-row]')).toHaveLength(4)
    expect(w!.findAll('[data-row-label]').map((t) => t.text())).toEqual(['M1', 'M2', 'M3', 'M4'])
    expect(row('M2').attributes('data-status')).toBe('above')
    expect(row('M3').attributes('data-status')).toBe('below')
    expect(row('M4').attributes('data-status')).toBe('overlap')
    expect(Number(row('M3').find('[data-mean]').attributes('width'))).toBeGreaterThan(Number(row('M2').find('[data-mean]').attributes('width')))
    expect(w!.find('[data-confidence]').text()).toBe('95% 信賴區間')
    expect(w!.find('[data-status-counts]').text()).toBe('高於目標 1 組、低於目標 2 組、無顯著差異 1 組')
    expect(w!.find('[data-reference-label]').text()).toBe('11.5')
    expect(row('M1').find('[data-value-text]').text()).toBe('10 [9, 11]')
    expect(plot().attributes('aria-label')).toContain('外徑：4 組的 95% 信賴區間，目標 11.5；1 組顯著高於、2 組顯著低於目標')
    const cells = w!.findAll('tbody tr')[1].findAll('th, td').map((c) => c.text())
    expect(cells).toEqual(['M2', '13 mm', '12 mm', '14 mm', '5', '顯著高於目標'])
    expect((w!.vm as unknown as { rows: () => ForestRow[] }).rows()).toHaveLength(4)
  })

  it('越低越好：高於目標用警示色、低於用良好色、跨過目標用中性色；沒有目標時不計數', async () => {
    mountIt({ higherIsBetter: false })
    const color = (k: string) => row(k).find('[data-mean]').attributes('style')
    expect(color('M2')).not.toBe(color('M3'))
    expect(color('M4')).not.toBe(color('M2'))
    await w!.setProps({ reference: null })
    expect(w!.find('[data-status-counts]').exists()).toBe(false)
    expect(w!.find('[data-reference]').exists()).toBe(false)
    expect(row('M2').attributes('data-status')).toBe('none')
  })

  it('滑過一列：提示框列出平均、區間、半寬、樣本數與跟目標的差；離開送出 null', async () => {
    mountIt({ unit: 'mm' })
    await row('M2').find('[data-row-hit]').trigger('mouseenter')
    const text = tip().text()
    expect(text).toContain('M2')
    expect(text).toContain('平均 13 mm')
    expect(text).toContain('95% 區間 12 mm ～ 14 mm')
    expect(text).toContain('半寬 ± 1 mm，n = 5')
    expect(text).toContain('顯著高於目標，比目標 +1.5 mm')
    expect(last<ForestRow>('row-hover').key).toBe('M2')
    await plot().trigger('mouseleave')
    expect(tip().exists()).toBe(false)
    expect(last('row-hover')).toBeNull()
  })

  it('鍵盤：上下換列、Home / End、Enter 選取、Esc 關閉；點一列選取再點取消', async () => {
    mountIt()
    await key('ArrowDown')
    expect(live()).toBe('M1：平均 10，區間 9 至 11，顯著低於目標')
    await key('ArrowDown')
    expect(live()).toContain('M2')
    await key('End')
    expect(live()).toContain('M4')
    await key('Home')
    await key('Enter')
    expect(last<ForestRow>('row-click').key).toBe('M1')
    expect(last('update:selected')).toBe('M1')
    await key('Escape')
    expect(tip().exists()).toBe(false)
    await w!.setProps({ selected: 'M3' })
    expect(row('M3').attributes('data-selected')).toBe('')
    expect(w!.find('[data-selected-text]').text()).toContain('已選 M3')
    await row('M3').trigger('click')
    expect(last('update:selected')).toBeNull()
    await w!.find('[data-clear-selection]').trigger('click')
    expect(live()).toBe('已清除選取')
  })

  it('由樣本計算、可接受範圍、排序、窄寬度隱藏右側數值、沒有資料', async () => {
    mountIt({
      data: [
        { m: 'A', xs: [1, 2, 3, 4, 5] },
        { m: 'B', xs: [4, 5, 6, 7] },
        { m: 'C', xs: [9] },
      ],
      samplesField: 'xs',
      reference: 5,
      band: [4, 6],
      sort: 'mean',
    })
    expect(w!.findAll('[data-row-label]').map((t) => t.text())).toEqual(['B', 'A'])
    expect(w!.find('[data-band]').exists()).toBe(true)
    await row('A').find('[data-row-hit]').trigger('mouseenter')
    expect(tip().text()).toContain('n = 5')
    await w!.setProps({ width: 300 })
    expect(w!.find('[data-value-text]').exists()).toBe(false)
    await w!.setProps({ data: [] })
    expect(w!.text()).toContain('沒有資料')
  })
})
