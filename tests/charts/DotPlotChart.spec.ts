import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import DotPlotChart from '@/components/library/charts/DotPlotChart.vue'
import type { DotPlotDotEvent, DotPlotRow } from '@/components/library'

const DATA = [
  { line: 'L1', 早: 1, 中: 1.5, 晚: 3 },
  { line: 'L2', 早: 2, 中: 2.2, 晚: 2.1 },
  { line: 'L3', 早: 0.5, 中: null, 晚: 1 },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(DotPlotChart, { props: { data: DATA, categoryField: 'line', width: 600, ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const tip = () => w!.find('[data-tooltip]')
const live = () => w!.find('p[aria-live]').text()
const row = (k: string) => w!.find(`[data-row="${k}"]`)
const dot = (k: string, s: string) => row(k).find(`[data-dot="${s}"]`)
const key = (k: string) => plot().trigger('keydown', { key: k })
const cx = (k: string, s: string) => Number(dot(k, s).attributes('cx'))

describe('DotPlotChart', () => {
  it('每列一組點、依數值排在軸上、差距線、差距最大、摘要與資料表', () => {
    mountIt({ title: '不良率', unit: '%' })
    expect(w!.findAll('[data-row]')).toHaveLength(3)
    expect(row('L1').findAll('[data-dot]')).toHaveLength(3)
    expect(row('L3').findAll('[data-dot]')).toHaveLength(2)
    expect(cx('L1', '晚')).toBeGreaterThan(cx('L1', '中'))
    expect(cx('L1', '中')).toBeGreaterThan(cx('L1', '早'))
    expect(w!.findAll('[data-range]')).toHaveLength(3)
    expect(w!.find('[data-widest]').text()).toContain('L1')
    expect(w!.findAll('[data-row-label]').map((t) => t.text())).toEqual(['L1', 'L2', 'L3'])
    expect(plot().attributes('aria-label')).toBe('不良率：3 列、3 個系列，差距最大的是 L1（2 %）。可用上下鍵換列、左右鍵在點之間移動，Enter 選取，Esc 關閉')
    const rows = w!.findAll('.sr-only tbody tr').map((r) => r.findAll('th, td').map((c) => c.text()))
    expect(rows[2]).toEqual(['L3', '0.5 %', '—', '1 %', '0.5 %'])
  })

  it('排序、參考線、showRange=false', () => {
    mountIt({ sort: 'range-desc', reference: 2.5, referenceLabel: '目標', showRange: false })
    expect(w!.findAll('[data-row]').map((g) => g.attributes('data-row'))).toEqual(['L1', 'L3', 'L2'])
    expect(w!.find('[data-reference]').text()).toBe('目標 2.5')
    expect(w!.findAll('[data-range]')).toHaveLength(0)
  })

  it('圖例隱藏系列；滑過圖例淡化其他系列', async () => {
    mountIt()
    await w!.find('[data-series="晚"]').trigger('click')
    expect(w!.emitted('update:hiddenSeries')!.at(-1)).toEqual([['晚']])
    await w!.setProps({ hiddenSeries: ['晚'] })
    expect(dot('L1', '晚').exists()).toBe(false)
    expect(w!.find('[data-widest]').text()).toContain('L1')
    await w!.find('[data-series="早"]').trigger('mouseenter')
    expect((dot('L1', '中').element as SVGElement).style.opacity).toBe('0.2')
  })

  it('滑過點：tooltip 由大到小與差距；點一列切換選取', async () => {
    mountIt({ unit: '%' })
    await dot('L1', '中').trigger('mouseenter')
    expect(tip().text()).toContain('L1')
    expect(tip().text().indexOf('晚')).toBeLessThan(tip().text().indexOf('早'))
    expect(tip().text()).toContain('差距 2 %')
    expect((w!.emitted('dot-hover')!.at(-1)![0] as DotPlotDotEvent).value).toBe(1.5)
    await row('L2').trigger('click')
    expect(w!.emitted('update:selected')!.at(-1)).toEqual(['L2'])
    expect((w!.emitted('row-click')![0][0] as DotPlotRow).key).toBe('L2')
    await w!.setProps({ selected: 'L2' })
    expect(row('L2').attributes('data-selected')).toBe('')
    await w!.find('[data-clear-selection]').trigger('click')
    expect(w!.emitted('update:selected')!.at(-1)).toEqual([null])
    await plot().trigger('mouseleave')
    expect(tip().exists()).toBe(false)
  })

  it('鍵盤：第一下到第一列最大的點，↑ ↓ 換列、← → 移動、Enter 選取', async () => {
    mountIt()
    await key('ArrowDown')
    expect(live()).toContain('L1 · 晚')
    await key('ArrowLeft')
    expect(live()).toContain('L1 · 中')
    await key('ArrowDown')
    expect(live()).toContain('L2 · 中')
    await key('End')
    expect(live()).toContain('L3')
    await key('Enter')
    expect(w!.emitted('update:selected')!.at(-1)).toEqual(['L3'])
    await key('Escape')
    expect(tip().exists()).toBe(false)
  })

  it('沒有資料時顯示空狀態；rows()、domain()', () => {
    mountIt({ data: [{ line: 'x', a: null }] })
    expect(w!.text()).toContain('沒有資料')
    w!.unmount()
    mountIt({ domain: [0, 4] })
    const vm = w!.vm as unknown as { rows: () => DotPlotRow[]; domain: () => [number, number] }
    expect(vm.rows()).toHaveLength(3)
    expect(vm.domain()).toEqual([0, 4])
  })
})
