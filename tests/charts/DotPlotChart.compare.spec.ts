import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import DotPlotChart from '@/components/library/charts/DotPlotChart.vue'
import { dotBeyond, dotDiff, dotDiffSummary, dotPlotRows, isDotBeyond } from '@/components/library'

const DATA = [
  { line: 'L1', 早: 1, 中: 1.5, 晚: 3 },
  { line: 'L2', 早: 2.5, 中: 2.2, 晚: 2 },
  { line: 'L3', 早: 0.5, 中: null, 晚: 1 },
  { line: 'L4', 早: null, 中: 1, 晚: 1.2 },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(DotPlotChart, { props: { data: DATA, categoryField: 'line', width: 600, ...props }, attachTo: document.body }))
const texts = () => w!.findAll('[data-diff-text]').map((e) => e.text())
const order = () => w!.findAll('[data-row]').map((g) => g.attributes('data-row'))

describe('DotPlotChart 比較與參考線', () => {
  it('工具函式：差值、彙總、依差值排序（沒有值的排最後）、超出參考線', () => {
    const rows = dotPlotRows(DATA, { categoryField: 'line' })
    expect(dotDiff(rows[0], ['早', '晚'])).toEqual({ from: 1, to: 3, diff: 2 })
    expect(dotDiff(rows[3], ['早', '晚'])).toBeNull()
    expect(dotDiffSummary(rows, ['早', '晚'])).toEqual({ n: 3, up: 2, down: 1, mean: 2 / 3 })
    const by = (sort: 'diff-desc' | 'diff-asc') => dotPlotRows(DATA, { categoryField: 'line', sort, compare: ['早', '晚'] }).map((r) => r.key)
    expect(by('diff-desc')).toEqual(['L1', 'L3', 'L2', 'L4'])
    expect(by('diff-asc')).toEqual(['L2', 'L3', 'L1', 'L4'])
    expect(isDotBeyond(2, 2, 'upper')).toBe(false)
    expect(dotBeyond(rows, 2, 'upper')).toEqual({
      total: 3,
      bySeries: [
        { series: '早', label: '早', count: 1 },
        { series: '中', label: '中', count: 1 },
        { series: '晚', label: '晚', count: 1 },
      ],
    })
  })

  it('選兩個系列：差值、摘要、資料表；只選一邊時不算', async () => {
    mountIt({ comparable: true, unit: '%', valueFormat: (v: number) => v.toFixed(1) })
    await w!.find('[data-compare-from]').setValue('早')
    expect(w!.emitted('update:compare')).toBeUndefined()
    expect(texts()).toEqual([])
    await w!.find('[data-compare-to]').setValue('晚')
    expect(w!.emitted('update:compare')).toEqual([[['早', '晚']]])
    expect(texts()).toEqual(['+2.0 %', '−0.5 %', '+0.5 %', '—'])
    expect(w!.find('[data-diff-summary]').text()).toBe('早 → 晚：2 列上升、1 列下降，平均 +0.7 %')
    expect(w!.find('.sr-only thead').text()).toContain('早 → 晚')
    // 選到另一邊的系列：兩邊對調
    await w!.find('[data-compare-from]').setValue('晚')
    expect(w!.emitted('update:compare')![1]).toEqual([['晚', '早']])
    expect(texts()[0]).toBe('−2.0 %')
    await w!.find('[data-clear-compare]').trigger('click')
    expect(w!.emitted('update:compare')![2]).toEqual([null])
    expect(w!.find('[data-diff-summary]').exists()).toBe(false)
  })

  it('依差值排序；好壞的顏色；隱藏其中一個系列時暫停比較', async () => {
    mountIt({ compare: ['早', '晚'], sort: 'diff-desc', higherIsBetter: false })
    expect(order()).toEqual(['L1', 'L3', 'L2', 'L4'])
    const color = (i: number) => w!.findAll('[data-diff-text]')[i].attributes('style')
    expect(color(0)).toContain('--t-danger')
    expect(color(2)).toContain('--t-success')
    await w!.setProps({ hiddenSeries: ['晚'] })
    expect(texts()).toEqual([])
    expect(order()).toEqual(['L1', 'L2', 'L3', 'L4'])
  })

  it('limitSide：超出的點加框並統計', async () => {
    mountIt({ reference: 2, referenceLabel: '目標', limitSide: 'upper' })
    expect(w!.find('[data-beyond]').text()).toBe('超過目標 3 點，早 1，中 1，晚 1')
    expect(w!.findAll('[data-beyond-dot]')).toHaveLength(3)
    await w!.setProps({ limitSide: 'lower', reference: 0.1 })
    expect(w!.find('[data-beyond]').text()).toBe('低於目標 0 點')
    await w!.setProps({ limitSide: null })
    expect(w!.find('[data-beyond]').exists()).toBe(false)
  })
})
