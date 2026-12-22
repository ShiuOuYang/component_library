import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import CyclePlotChart from '@/components/library/charts/CyclePlotChart.vue'
import { cycleCompare, cycleIndexes, cyclePanels, cycleTrends } from '@/components/library'

const ROWS: [string, string, number][] = [
  ['A', '1', 10], ['A', '2', 12], ['A', '3', 14],
  ['B', '1', 30], ['B', '2', 25], ['B', '3', 20],
  ['C', '1', 9], ['C', '3', 9],
  ['D', '2', 24],
]
const DATA = ROWS.map(([m, y, v]) => ({ m, y, v }))
const F = { cycleField: 'm', orderField: 'y', valueField: 'v' }
const PANELS = cyclePanels(DATA, F)

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(CyclePlotChart, { props: { data: DATA, ...F, width: 600, height: 260, unit: '件', ...props }, attachTo: document.body }))
const emitted = (n: string) => (w!.emitted(n) ?? []).map((e) => e[0])
const live = () => w!.find('p[aria-live]').text()
const pick = (side: 'from' | 'to', v: string) => w!.find(`[data-compare-${side}]`).setValue(v)

describe('CyclePlotChart 趨勢、季節指數、比較兩期', () => {
  it('cycleTrends 缺期照位置算、cycleIndexes 以各組平均為 100、cycleCompare 只比兩期都有的組', () => {
    const tr = cycleTrends(PANELS, ['1', '2', '3'])
    expect(tr.map((x) => [x.key, x.slope])).toEqual([['A', 2], ['B', -5], ['C', 0]])
    expect(tr[0]).toMatchObject({ start: 10, end: 14 })
    // 平均 12、25、9、24 → 基準 17.5
    expect(cycleIndexes(PANELS).map((v) => Math.round(v!))).toEqual([69, 143, 51, 137])
    expect(cycleIndexes(cyclePanels([{ m: 'A', y: '1', v: -3 }], F))).toEqual([null])
    const c = cycleCompare(PANELS, '1', '3')!
    expect(c).toMatchObject({ mean: -2, up: 1, down: 1, largest: { key: 'B', diff: -10 } })
    expect(c.items.map((i) => i.key)).toEqual(['A', 'B', 'C'])
    expect(cycleCompare(PANELS, '1', '1')).toBeNull()
    expect(cycleCompare(PANELS, '1', '9')).toBeNull()
  })

  it('預設都不顯示；showTrend 畫線並寫出升降最多的組；showIndex 寫在組名下方與資料表', () => {
    mountIt()
    for (const s of ['[data-trend]', '[data-index]', '[data-compare]', '[data-diff]']) expect(w!.find(s).exists()).toBe(false)
    w!.unmount()
    mountIt({ showTrend: true, showIndex: true })
    expect(w!.findAll('[data-trend]')).toHaveLength(3)
    expect(w!.find('[data-trend-legend]').text()).toContain('上升最多：A（每期 +2 件）、下降最多：B（每期 −5 件）')
    expect(w!.findAll('[data-index]').map((e) => e.text())).toEqual(['69', '143', '51', '137'])
    expect(w!.findAll('tbody tr')[1].findAll('td').map((c) => c.text())).toEqual(['30 件', '25 件', '20 件', '25 件', '143'])
  })

  it('選兩期比較：只選一邊不發出事件；每組寫出變化；選到同一期時兩邊對調；清除', async () => {
    mountIt({ comparable: true, higherIsBetter: false })
    await pick('from', '1')
    expect(w!.emitted('update:compare')).toBeUndefined()
    await pick('to', '3')
    expect(emitted('update:compare')).toEqual([['1', '3']])
    expect(w!.find('[data-compare-text]').text()).toBe('1 → 3：每組平均 −2 件，1 組增加、1 組減少，變化最大的是 B −10 件')
    expect(live()).toContain('每組平均 −2 件')
    expect(w!.findAll('[data-diff]').map((e) => e.text())).toEqual(['+4', '−10', '0'])
    const style = (i: number) => w!.findAll('[data-diff]')[i].attributes('style')
    expect(style(0)).not.toBe(style(1))
    await w!.find('[data-panel="B"] [data-dot="3"]').trigger('mouseenter')
    expect(w!.find('[data-tooltip-extra]').text()).toBe('1 → 3 −10 件')
    await pick('from', '3')
    expect(emitted('update:compare')[1]).toEqual(['3', '1'])
    await w!.find('[data-clear-compare]').trigger('click')
    expect(emitted('update:compare')[2]).toBeNull()
    expect(live()).toBe('已取消比較')
    expect(w!.find('[data-diff]').exists()).toBe(false)
  })

  it('compare 內容沒變時不蓋掉使用者選的；Esc 先關提示再取消比較；setCompare、comparison、trends', async () => {
    mountIt({ comparable: true, compare: ['1', '2'], showTrend: true })
    const vm = w!.vm as unknown as { setCompare: (v: [string, string] | null) => void; comparison: () => unknown; trends: () => unknown[] }
    await pick('to', '3')
    await w!.setProps({ compare: ['1', '2'], title: 'x' })
    expect(w!.find('[data-compare-text]').text()).toContain('1 → 3')
    await w!.setProps({ compare: ['2', '3'] })
    expect(w!.find('[data-compare-text]').text()).toContain('2 → 3')
    const plot = w!.find('[data-plot]')
    await plot.trigger('keydown', { key: 'ArrowRight' })
    await plot.trigger('keydown', { key: 'Escape' })
    expect(vm.comparison()).not.toBeNull()
    await plot.trigger('keydown', { key: 'Escape' })
    expect(vm.comparison()).toBeNull()
    vm.setCompare(['1', '3'])
    expect(vm.comparison()).toMatchObject({ mean: -2 })
    expect(vm.trends()).toHaveLength(3)
  })
})
