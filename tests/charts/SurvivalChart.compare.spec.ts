import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import SurvivalChart from '@/components/library/charts/SurvivalChart.vue'
import { compareSurvival, logRank, numberAtRisk, restrictedMean, survivalGroups } from '@/components/library'

const DATA = [
  ...[2, 3, 4, 5, 6, 7, 8, 9].map((t) => ({ t, e: 1, g: 'A' })),
  ...[10, 12, 14, 15, 18, 20, 22, 25].map((t, i) => ({ t, e: i % 3 ? 1 : 0, g: 'B' })),
  ...[2, 3, 4, 6, 7, 8, 9, 10].map((t) => ({ t, e: 1, g: 'C' })),
]
const OPT = { timeField: 't', eventField: 'e', groupField: 'g' }

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(SurvivalChart, { props: { data: DATA, ...OPT, width: 640, height: 360, timeUnit: '天', ...props }, attachTo: document.body }))

describe('SurvivalChart 壽命水準、觀察中數量、兩兩比較', () => {
  it('restrictedMean 全部故障時等於平均；numberAtRisk；Holm 校正', () => {
    const gs = survivalGroups(DATA, OPT)
    expect(restrictedMean(gs[0].steps, 9)).toBeCloseTo(5.5)
    // 只算到 4：1×2 + 7/8 + 6/8
    expect(restrictedMean(gs[0].steps, 4)).toBeCloseTo(2 + 7 / 8 + 6 / 8)
    expect([0, 5, 5.1, 9, 10].map((t) => numberAtRisk(gs[0], t))).toEqual([8, 5, 4, 1, 0])
    const r = compareSurvival(gs, 'A')!
    expect(r.tau).toBe(9)
    expect(r.items.map((i) => i.key)).toEqual(['B', 'C'])
    expect(r.items[0].diff).toBeCloseTo(9 - 5.5)
    const pB = logRank([gs[0], gs[1]])!.p
    const pC = logRank([gs[0], gs[2]])!.p
    expect(pB).toBeLessThan(pC)
    expect(r.items[0].p).toBeCloseTo(pB * 2, 10)
    expect(r.items[1].p).toBeCloseTo(Math.max(pB * 2, pC), 10)
    expect(compareSurvival(gs, 'X')).toBeNull()
    expect(compareSurvival(gs.slice(0, 1), 'A')).toBeNull()
  })

  it('切換壽命水準：圖例、虛線、資料表；沒降到時說明', async () => {
    mountIt({ lifeSelectable: true })
    expect(w!.find('[data-legend="A"]').text()).toBe('A（n = 8，中位 5 天）')
    expect(w!.findAll('[data-life]').map((b) => b.text())).toEqual(['B10', 'B25', 'B50'])
    await w!.find('[data-life="0.25"]').trigger('click')
    expect(w!.emitted('update:lifeLevel')).toEqual([[0.25]])
    expect(w!.find('[data-legend="A"]').text()).toBe('A（n = 8，B25 3 天）')
    expect(w!.find('table thead tr').text()).toContain('B25')
    expect(w!.find('[data-plot]').attributes('aria-label')).toContain('3 組，B25 壽命 A 3 天')
    // 最長的一顆還沒壞：曲線停在 12.5%
    await w!.setProps({ lifeLevel: 0.95, data: DATA.map((d) => (d.g === 'A' && d.t === 9 ? { ...d, e: 0 } : d)) })
    expect(w!.find('[data-legend="A"]').text()).toBe('A（n = 8，B95 未降到 5%）')
  })

  it('showAtRisk：每組一列、對齊時間刻度', async () => {
    mountIt()
    expect(w!.find('[data-at-risk]').exists()).toBe(false)
    await w!.setProps({ showAtRisk: true })
    const cells = (k: string) => w!.find(`[data-risk-row="${k}"]`).findAll('text')
    expect(cells('A').map((t) => t.text()).slice(0, 3)).toEqual(['A', '8', '5'])
    expect(cells('A')).toHaveLength(w!.findAll('[data-x-tick]').length + 1)
    expect(cells('A')[1].attributes('x')).toBe(w!.find('[data-x-tick]').attributes('x'))
  })

  it('showComparison：強調一組後列出與其他組的差', async () => {
    mountIt({ showComparison: true })
    expect(w!.find('[data-comparison]').exists()).toBe(false)
    await w!.setProps({ selected: 'A' })
    expect(w!.find('[data-comparison]').text()).toContain('與 A 相比')
    expect(w!.find('[data-compare-item="B"]').text()).toMatch(/^B：平均壽命差 \+3\.5 天，p < 0\.001（顯著）$/)
    expect(w!.find('[data-compare-item="C"]').text()).toContain('不顯著')
  })
})
