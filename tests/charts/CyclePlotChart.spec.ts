import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import CyclePlotChart from '@/components/library/charts/CyclePlotChart.vue'
import type { CyclePanel, CyclePointEvent } from '@/components/library'

const DATA = [
  { m: 'A', y: '2024', v: 10 },
  { m: 'B', y: '2024', v: 30 },
  { m: 'A', y: '2025', v: 20 },
  { m: 'B', y: '2025', v: 40 },
  { m: 'C', y: '2025', v: 5 },
]
const BASE = { data: DATA, cycleField: 'm', orderField: 'y', valueField: 'v', width: 600, height: 260 }

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(CyclePlotChart, { props: { ...BASE, ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const tip = () => w!.find('[data-tooltip]')
const live = () => w!.find('p[aria-live]').text()
const panel = (k: string) => w!.find(`[data-panel="${k}"]`)
const dot = (k: string, o: string) => panel(k).find(`[data-dot="${o}"]`)
const key = (k: string) => plot().trigger('keydown', { key: k })
const last = <T>(name: string) => {
  const list = w!.emitted(name) ?? []
  return list[list.length - 1]?.[0] as T
}

describe('CyclePlotChart', () => {
  it('每組一個面板、點、平均線、折線；標題列寫出平均最高與最低、最新一期；資料表', () => {
    mountIt({ title: '客訴', unit: '件' })
    expect(w!.findAll('[data-panel]')).toHaveLength(3)
    expect(panel('A').findAll('[data-dot]')).toHaveLength(2)
    expect(panel('C').findAll('[data-dot]')).toHaveLength(1)
    expect(panel('A').find('[data-line]').exists()).toBe(true)
    // 只有一點的組不畫折線
    expect(panel('C').find('[data-line]').exists()).toBe(false)
    expect(w!.findAll('[data-mean]')).toHaveLength(3)
    expect(w!.findAll('[data-panel-label]').map((t) => t.text())).toEqual(['A', 'B', 'C'])
    expect(w!.find('[data-extremes]').text()).toBe('平均最高：B；最低：C')
    expect(w!.find('[data-latest-legend]').text()).toContain('實心點為 2025')
    expect(plot().attributes('aria-label')).toContain('客訴：3 組、各 2 期，平均最高的是 B、最低的是 C')
    const rows = w!.findAll('tbody tr').map((r) => r.findAll('th, td').map((c) => c.text()))
    expect(rows[0]).toEqual(['A', '10 件', '20 件', '15 件'])
    expect(rows[2][1]).toBe('—')
    expect((w!.vm as unknown as { panels: () => CyclePanel[] }).panels()).toHaveLength(3)
  })

  it('滑過一點：提示框列出數值、與平均的差、首尾變化；同一期的點一起放大；離開送出 null', async () => {
    mountIt({ unit: '件' })
    await dot('A', '2025').trigger('mouseenter')
    expect(tip().text()).toContain('A · 2025')
    expect(tip().text()).toContain('20 件')
    expect(tip().text()).toContain('平均 15 件，比平均 +5 件')
    expect(tip().text()).toContain('首尾變化 +10 件')
    expect(last<CyclePointEvent>('point-hover')).toMatchObject({ cycle: 'A', order: '2025', value: 20, mean: 15, change: 10 })
    expect(Number(dot('B', '2025').attributes('r'))).toBeGreaterThan(Number(dot('B', '2024').attributes('r')))
    await plot().trigger('mouseleave')
    expect(tip().exists()).toBe(false)
    expect(last('point-hover')).toBeNull()
  })

  it('鍵盤：左右逐點、上下跳到相鄰組的同一期、Enter 選取、Esc 關閉', async () => {
    mountIt()
    await key('ArrowRight')
    expect(live()).toBe('A · 2024：10')
    await key('ArrowDown')
    expect(live()).toBe('B · 2024：30')
    await key('ArrowRight')
    expect(live()).toBe('B · 2025：40')
    await key('ArrowDown')
    expect(live()).toBe('C · 2025：5')
    await key('Enter')
    expect(last<CyclePanel>('panel-click').key).toBe('C')
    expect(last('update:selected')).toBe('C')
    await key('Escape')
    expect(tip().exists()).toBe(false)
  })

  it('點一組選取、再點取消；selected 時其他組變淡並可清除', async () => {
    mountIt()
    await panel('B').trigger('click')
    expect(last('update:selected')).toBe('B')
    await w!.setProps({ selected: 'B' })
    expect(panel('B').attributes('data-selected')).toBe('')
    expect(panel('A').attributes('data-selected')).toBeUndefined()
    expect(w!.find('[data-selected-text]').text()).toContain('已選 B')
    await panel('B').trigger('click')
    expect(last('update:selected')).toBeNull()
    await w!.find('[data-clear-selection]').trigger('click')
    expect(last('update:selected')).toBeNull()
    expect(live()).toBe('已清除選取')
  })

  it('平均與差值只比原始資料多留一位小數', async () => {
    mountIt({
      data: [
        { m: 'A', y: '1', v: 10 },
        { m: 'A', y: '2', v: 11 },
        { m: 'A', y: '3', v: 13 },
      ],
    })
    await dot('A', '2').trigger('mouseenter')
    expect(tip().text()).toContain('平均 11.3，比平均 −0.3')
    expect(w!.findAll('tbody td').map((c) => c.text())).toEqual(['10', '11', '13', '11.3'])
  })

  it('參考線、期名格式、沒有資料', async () => {
    mountIt({ reference: 25, orderFormat: (o: string) => `${o} 年` })
    expect(w!.find('[data-reference]').exists()).toBe(true)
    await dot('B', '2024').trigger('mouseenter')
    expect(tip().text()).toContain('B · 2024 年')
    await w!.setProps({ data: [] })
    await nextTick()
    expect(w!.text()).toContain('沒有資料')
    expect(w!.findAll('[data-panel]')).toHaveLength(0)
  })
})
