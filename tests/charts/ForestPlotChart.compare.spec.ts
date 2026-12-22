import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import ForestPlotChart from '@/components/library/charts/ForestPlotChart.vue'
import { forestDiff, forestRequiredN, forestRows, sampleInterval, tCritical, type ForestDiff } from '@/components/library'

const A = [10.1, 9.8, 10.3, 9.9, 10.4, 10.0]
const B = [10.6, 10.9, 10.4, 10.8, 11.1]
const C = [10.2, 9.9, 10.1, 10.0]
const DATA = [
  { m: 'A', xs: A },
  { m: 'B', xs: B },
  { m: 'C', xs: C },
]
const OPT = { labelField: 'm', valueField: 'mean', lowerField: 'lower', upperField: 'upper', samplesField: 'xs' }

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) =>
  (w = mount(ForestPlotChart, { props: { data: DATA, labelField: 'm', samplesField: 'xs', reference: 10.3, width: 640, ...props }, attachTo: document.body }))
const labels = () => w!.findAll('[data-row-label]').map((e) => e.text())

describe('ForestPlotChart 比較與篩選', () => {
  it('forestDiff：與直接用樣本算的 Welch 區間一致', () => {
    const [a, b] = forestRows(DATA, OPT)
    const [sa, sb] = [sampleInterval(A)!, sampleInterval(B)!]
    const va = sa.sd ** 2 / 6
    const vb = sb.sd ** 2 / 5
    const df = Math.floor((va + vb) ** 2 / (va ** 2 / 5 + vb ** 2 / 4))
    const half = tCritical(df) * Math.sqrt(va + vb)
    const d = forestDiff(b, a)
    expect(d.diff).toBeCloseTo(sb.mean - sa.mean, 10)
    expect(d.upper - d.lower).toBeCloseTo(half * 2, 10)
    expect(d.significant).toBe(true)
    // 沒有樣本數時用常態分配：半寬 1、1 → √2
    const [x, y] = forestRows([{ m: 'x', mean: 0, lower: -1, upper: 1 }, { m: 'y', mean: 1.5, lower: 0.5, upper: 2.5 }], { ...OPT, samplesField: '' })
    const u = forestDiff(y, x)
    expect(u.upper - u.diff).toBeCloseTo(Math.SQRT2, 6)
    // 兩個區間重疊（0.5～1），平均差仍然顯著
    expect(x.upper).toBeGreaterThan(y.lower)
    expect(u.significant).toBe(true)
  })

  it('forestRequiredN：剛好讓區間不再跨過目標', () => {
    const [a] = forestRows(DATA, OPT)
    const n = forestRequiredN(a, 10.3)!
    const sd = sampleInterval(A)!.sd
    const half = (k: number) => tCritical(k - 1) * (sd / Math.sqrt(k))
    const d = 10.3 - a.mean
    expect(half(n)).toBeLessThan(d)
    expect(half(n - 1)).toBeGreaterThanOrEqual(d)
    expect(forestRequiredN(a, a.mean)).toBeNull()
    expect(forestRequiredN({ ...a, n: null }, 10.3)).toBeNull()
  })

  it('showComparison：選取後列出與其他組的差，只淡化沒有顯著差異的組', async () => {
    mountIt({ showComparison: true, unit: 'mm' })
    expect(w!.find('[data-comparison]').exists()).toBe(false)
    await w!.setProps({ selected: 'A' })
    expect(w!.find('[data-comparison-title]').text()).toBe('與 A 相比：1 組有顯著差異')
    expect(w!.findAll('[data-diff-item]').map((e) => e.attributes('data-diff-item'))).toEqual(['B', 'C'])
    expect(w!.find('[data-diff-item="B"]').attributes('data-significant')).toBe('')
    expect(w!.find('[data-diff-item="C"]').text()).toContain('不顯著')
    expect(w!.find('p[aria-live]').text()).toBe('與 A 相比：1 組有顯著差異')
    const op = (k: string) => (w!.find(`[data-row="${k}"]`).element as unknown as SVGElement).style.opacity
    expect([op('A'), op('B'), op('C')]).toEqual(['1', '1', '0.4'])
    expect((w!.vm as unknown as { comparison: () => ForestDiff[] }).comparison()).toHaveLength(2)
  })

  it('filterable：依狀態篩選，軸不變；資料變動後沒有組的條件不算', async () => {
    mountIt({ filterable: true })
    const ticks = () => w!.findAll('[data-x-tick]').map((e) => e.text())
    const before = ticks()
    expect(w!.find('[data-status-counts]').exists()).toBe(false)
    await w!.find('[data-filter-status="above"]').trigger('click')
    expect(w!.emitted('update:statusFilter')).toEqual([[['above']]])
    expect(labels()).toEqual(['B'])
    expect(ticks()).toEqual(before)
    expect(w!.find('[data-filter-info]').text()).toBe('顯示 1 / 3 組')
    await w!.setProps({ data: [DATA[0], DATA[2]] })
    expect(labels()).toEqual(['A', 'C'])
    await w!.setProps({ data: DATA })
    await w!.find('[data-clear-filter]').trigger('click')
    expect(labels()).toEqual(['A', 'B', 'C'])
  })

  it('提示框：看不出差異的組估計所需樣本數', async () => {
    mountIt()
    await w!.find('[data-row="A"] [data-row-hit]').trigger('mouseenter')
    expect(w!.find('[data-needed-n]').text()).toMatch(/^約需 n = \d+ 才看得出差異$/)
    await w!.find('[data-row="B"] [data-row-hit]').trigger('mouseenter')
    expect(w!.find('[data-needed-n]').exists()).toBe(false)
  })
})
