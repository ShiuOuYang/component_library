import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import MarginalScatterChart from '@/components/library/charts/MarginalScatterChart.vue'
import { compareBrush, marginalGroupStats, marginalOut, marginalPoints } from '@/components/library'

// A 組往上、B 組往下；合在一起幾乎沒有相關
const DATA = [
  ...[1, 2, 3, 4].map((x) => ({ id: `A${x}`, g: 'A', x, y: x * 2 })),
  ...[1, 2, 3, 4].map((x) => ({ id: `B${x}`, g: 'B', x, y: 10 - x * 2 })),
]
const F = { xField: 'x', yField: 'y', labelField: 'id', groupField: 'g' }
const P = marginalPoints(DATA, F)

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(MarginalScatterChart, { props: { data: DATA, ...F, xLabel: '溫度', yLabel: '厚度', width: 640, height: 480, ...props }, attachTo: document.body }))
const key = (k: string) => w!.find('[data-plot]').trigger('keydown', { key: k })
const tip = () => w!.find('[data-tooltip]').text()

describe('MarginalScatterChart 規格界限、框內外比較、分組迴歸', () => {
  it('marginalOut 剛好等於界限不算；marginalGroupStats 各組分開；compareBrush 任一邊沒有點時為 null', () => {
    expect(marginalOut({ x: 1, y: 8 }, { x: [1, null], y: [null, 7] })).toEqual({ x: false, y: true })
    expect(marginalOut({ x: 1, y: 8 }, null)).toEqual({ x: false, y: false })
    const g = marginalGroupStats(P)
    expect(g.map((s) => [s.group, s.n, Math.round(s.r!), s.fit!.slope])).toEqual([['A', 4, 1, 2], ['B', 4, -1, -2]])
    const brush = { x: [3, 4] as [number, number], y: [0, 10] as [number, number] }
    expect(compareBrush(P, brush)).toEqual({ n: 4, rest: 4, dx: 2, dy: 0, outInside: null, outRest: null })
    expect(compareBrush(P, brush, { y: [null, 7] })).toMatchObject({ outInside: 0.25, outRest: 0.25 })
    expect(compareBrush(P, { x: [0, 9], y: [0, 9] })).toBeNull()
    expect(compareBrush(P, null)).toBeNull()
  })

  it('limits：界限線、計數、紅框；n / p 與按鈕依 x 循環跳過去，提示寫出哪一軸', async () => {
    mountIt({ limits: { x: [null, 3], y: [null, 7] } })
    expect(w!.findAll('[data-limit]')).toHaveLength(2)
    // x > 3：A4、B4；y > 7：A4、B1
    expect(w!.find('[data-out-text]').text()).toBe('規格外 3 點（38%）：溫度 2，厚度 2')
    expect(w!.findAll('[data-out]')).toHaveLength(3)
    await key('n')
    expect(tip()).toContain('B1')
    expect(tip()).toContain('厚度 超出規格')
    await key('n')
    expect(tip()).toContain('B4')
    await key('n')
    expect(tip()).toContain('溫度 + 厚度 超出規格')
    expect(w!.find('p[aria-live]').text()).toContain('超出規格')
    await key('n')
    expect(tip()).toContain('B1')
    await w!.find('[data-prev-out]').trigger('click')
    expect(tip()).toContain('A4')
    await w!.setProps({ limits: { y: [0, 100] } })
    expect(w!.find('[data-out-text]').text()).toBe('都在規格內')
    expect(w!.find('[data-next-out]').exists()).toBe(false)
  })

  it('showComparison：框選後列出與框外的差、規格外比例；沒有框選時不顯示', async () => {
    mountIt({ showComparison: true, limits: { x: [null, 3] }, xUnit: '°C' })
    expect(w!.find('[data-compare-text]').exists()).toBe(false)
    await w!.setProps({ brush: { x: [3, 4], y: [0, 10] } })
    expect(w!.find('[data-compare-text]').text()).toBe('與框外相比：X +2 °C、Y 0，規格外 50%，框外 0%')
    await w!.setProps({ limits: null })
    expect(w!.find('[data-compare-text]').text()).toBe('與框外相比：X +2 °C、Y 0')
  })

  it('showGroupStats：每組一條線與統計，只畫到該組的範圍；點圖例時其他組變淡；一組時不顯示', async () => {
    mountIt({ showGroupStats: true })
    expect(w!.findAll('[data-group-stat]').map((e) => e.text())).toEqual(['A（n 4）r = 1.00、斜率 2', 'B（n 4）r = −1.00、斜率 −2'])
    const line = w!.find('[data-group-regression="A"]')
    expect(line.attributes('x1')).toBe(w!.find('[data-point="0"]').attributes('cx'))
    expect(line.attributes('y1')).toBe(w!.find('[data-point="0"]').attributes('cy'))
    await w!.find('[data-legend="A"]').trigger('click')
    expect(w!.find('[data-group-regression="B"]').attributes('opacity')).toBe('0.2')
    await w!.setProps({ data: DATA.slice(0, 4) })
    expect(w!.find('[data-group-stats]').exists()).toBe(false)
  })
})
