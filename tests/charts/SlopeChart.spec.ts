import { afterEach, describe, expect, it } from 'vitest'
import { h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import SlopeChart from '@/components/library/charts/SlopeChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { SlopeItem } from '@/components/library'

const DATA = [
  { name: 'L1', from: 90, to: 95 },
  { name: 'L2', from: 92, to: 88 },
  { name: 'L3', from: 91, to: 91 },
  { name: 'L4', from: 80, to: 86 },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(SlopeChart, { props: { data: DATA, width: 560, ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const tip = () => w!.find('[data-tooltip]')
const live = () => w!.find('p[aria-live]').text()
const item = (n: string) => w!.find(`[data-item="${n}"]`)
const key = (k: string) => plot().trigger('keydown', { key: k })

describe('SlopeChart', () => {
  it('畫出每條線、欄名、好壞方向、圖例數量、摘要與資料表', () => {
    mountIt({ title: '良率', fromLabel: '11 月', toLabel: '12 月', unit: '%' })
    expect(w!.findAll('[data-item]')).toHaveLength(4)
    expect(w!.find('[data-heading="from"]').text()).toBe('11 月')
    expect(item('L1').attributes('data-tone')).toBe('better')
    expect(item('L2').attributes('data-tone')).toBe('worse')
    expect(item('L3').attributes('data-direction')).toBe('flat')
    expect(w!.findAll('[data-dir]').map((b) => b.text())).toEqual(['▲上升（改善） 2', '▼下降（惡化） 1', '■持平 1'])
    expect(plot().attributes('aria-label')).toBe('良率：4 個項目，上升 2、下降 1、持平 1。可用上下鍵逐項查看，Enter 選取，Esc 關閉')
    const rows = w!.findAll('.sr-only tbody tr').map((r) => r.findAll('th, td').map((c) => c.text()))
    expect(rows[0]).toEqual(['L1', '90 %', '95 %', '+5 %（+5.6%），改善'])
    expect(rows[2][3]).toBe('持平')
    // 標籤：寬版左側「名稱 值」、右側「值 名稱」
    expect(item('L1').find('[data-label-from]').text()).toBe('L1 90')
    expect(item('L1').find('[data-label-to]').text()).toBe('95 L1')
  })

  it('越低越好時顏色反過來；deltaLabel 附上變化', () => {
    mountIt({ higherIsBetter: false, deltaLabel: 'pct' })
    expect(item('L1').attributes('data-tone')).toBe('worse')
    expect(item('L2').attributes('data-tone')).toBe('better')
    expect(item('L2').find('[data-delta]').text()).toBe('−4.3%')
  })

  it('靠很近的右側標籤會推開', () => {
    mountIt({ data: [{ name: 'A', from: 1, to: 50 }, { name: 'B', from: 100, to: 50.1 }], height: 300 })
    const ys = w!.findAll('[data-label-to]').map((t) => Number(t.attributes('y')))
    expect(Math.abs(ys[0] - ys[1])).toBeGreaterThanOrEqual(16 - 1e-6)
  })

  it('滑過顯示 tooltip 並淡化其他；點擊切換選取', async () => {
    mountIt()
    await item('L2').trigger('mouseenter')
    expect(tip().text()).toContain('L2')
    expect(tip().text()).toContain('前期 92 → 本期 88')
    expect(tip().text()).toContain('−4（−4.3%），惡化')
    expect(item('L1').attributes('style')).toContain('opacity: 0.2')
    expect(w!.emitted('item-hover')![0][0]).toMatchObject({ name: 'L2', delta: -4 })
    await item('L2').trigger('click')
    expect((w!.emitted('item-click')![0][0] as SlopeItem).name).toBe('L2')
    expect(w!.emitted('update:selected')![0][0]).toEqual(['L2'])
    expect(live()).toBe('L2，已選取')
    await w!.setProps({ selected: ['L2'] })
    await plot().trigger('mouseleave')
    expect(item('L2').attributes('data-selected')).toBe('')
    expect(item('L1').attributes('style')).toContain('opacity: 0.25')
    expect(w!.find('[data-selected-text]').text()).toContain('已選 1 項')
    await w!.find('[data-clear-selection]').trigger('click')
    expect(w!.emitted('update:selected')![1][0]).toEqual([])
  })

  it('圖例隱藏某個方向；鍵盤依右側由上到下移動、Enter 選取、Esc 關閉', async () => {
    mountIt()
    await w!.find('[data-dir="down"]').trigger('click')
    expect(item('L2').exists()).toBe(false)
    expect(w!.find('[data-dir="down"]').attributes('aria-pressed')).toBe('false')
    await w!.find('[data-dir="down"]').trigger('click')
    // 右側由上到下：L1 95、L3 91、L2 88、L4 86
    await key('ArrowDown')
    expect(tip().text()).toContain('L1')
    await key('ArrowDown')
    expect(tip().text()).toContain('L3')
    await key('End')
    expect(tip().text()).toContain('L4')
    expect(live()).toContain('L4：80 → 86')
    await key('Enter')
    expect(w!.emitted('update:selected')![0][0]).toEqual(['L4'])
    await key('Escape')
    expect(tip().exists()).toBe(false)
  })

  it('選取的不在資料裡、或被圖例收起來：其他的不變淡，Esc 也不攔；回來了照樣選著', async () => {
    mountIt({ selected: ['已經停產'] })
    const opacities = () => w!.findAll('[data-item]').map((g) => (g.element as SVGElement).style.opacity)
    const escape = () => {
      const event = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })
      plot().element.dispatchEvent(event)
      return event.defaultPrevented
    }
    expect(opacities()).toEqual(['1', '1', '1', '1'])
    expect(w!.find('[data-selected-text]').exists()).toBe(false)
    expect(escape()).toBe(false)
    await w!.setProps({ data: [...DATA, { name: '已經停產', from: 70, to: 75 }] })
    expect(opacities()).toEqual(['0.25', '0.25', '0.25', '0.25', '1'])
    expect(w!.find('[data-selected-text]').text()).toContain('已選 1 項')
    // 選的是變差的那一條，再把變差的收起來
    await w!.setProps({ data: DATA, selected: ['L2'] })
    await w!.find('[data-dir="down"]').trigger('click')
    expect(opacities()).toEqual(['1', '1', '1'])
    expect(w!.find('[data-selected-text]').text()).toContain('已選 1 項')
  })

  it('沒有資料、英文語系、窄版只放值', () => {
    mountIt({ data: [] })
    expect(w!.text()).toContain('沒有資料')
    w!.unmount()
    w = mount(() => h(ChptConfigProvider, { locale: enUS }, () => h(SlopeChart, { data: DATA, width: 320 })), { attachTo: document.body })
    expect(w!.find('[data-plot]').attributes('aria-label')).toContain('4 items, 2 up, 1 down, 1 flat')
    expect(w!.find('[data-item="L1"] [data-label-from]').text()).toBe('90')
  })
})
