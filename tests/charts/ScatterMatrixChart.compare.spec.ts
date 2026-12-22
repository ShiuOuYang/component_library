import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import ScatterMatrixChart from '@/components/library/charts/ScatterMatrixChart.vue'
import { compareSelection, matrixColumns, pairCorrelation, rankedPairs, type ScatterMatrixPair } from '@/components/library'

/** y 隨 x 單調上升但彎曲；z 與 x 相反、有一點亂 */
const DATA = [1, 2, 3, 4, 5, 6].map((x, i) => ({ label: `L${x}`, x, y: 2 ** x, z: [6, 4, 5, 3, 1, 2][i] }))
const FIELDS = [{ key: 'x', label: '溫度', unit: '°C' }, { key: 'y', label: '壓力' }, { key: 'z', label: '厚度' }]
const BASE = { data: DATA, fields: FIELDS, width: 400 }

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(ScatterMatrixChart, { props: { ...BASE, ...props }, attachTo: document.body }))
const cell = (id: string) => w!.find(`[data-cell="${id}"]`)
const BRUSH = { x: 'x', y: 'y', x0: 3.5, x1: 6, y0: 0, y1: 100 }

describe('散佈圖矩陣工具', () => {
  const cols = matrixColumns(DATA, FIELDS)
  it('pairCorrelation：等級相關不受彎曲影響；可以只算某些列', () => {
    expect(pairCorrelation(cols[0], cols[1]).r).toBeLessThan(0.95)
    expect(pairCorrelation(cols[0], cols[1], 'spearman').r).toBeCloseTo(1)
    expect(pairCorrelation(cols[0], cols[2], 'pearson', new Set([3, 4, 5])).n).toBe(3)
    expect(pairCorrelation(cols[0], cols[2], 'pearson', new Set([3, 4])).r).toBeNull()
  })
  it('rankedPairs：依 |r| 由大到小；算不出來的不列', () => {
    const l = rankedPairs(cols, 'spearman')
    expect(l).toHaveLength(3)
    expect([l[0].a, l[0].b]).toEqual(['x', 'y'])
    const flat = matrixColumns([{ a: 1, b: 2 }, { a: 1, b: 3 }, { a: 1, b: 4 }], [{ key: 'a' }, { key: 'b' }])
    expect(rankedPairs(flat)).toEqual([])
  })
  it('compareSelection：差幾個標準差；全選時為空', () => {
    const l = compareSelection(cols, new Set([3, 4, 5]))
    const x = l.find((c) => c.key === 'x')!
    expect([x.mean, x.rest]).toEqual([5, 2])
    expect(x.z).toBeCloseTo(3 / Math.sqrt(3.5))
    expect(l.find((c) => c.key === 'z')!.z).toBeLessThan(0)
    expect(compareSelection(cols, new Set([0, 1, 2, 3, 4, 5]))).toEqual([])
  })
})

describe('ScatterMatrixChart 算法、趨勢線、比較', () => {
  it('切換成等級相關：上三角、標題列、資料表一起變', async () => {
    mountIt({ methodSwitchable: true })
    expect(cell('0-1').find('[data-r]').text()).not.toBe('1.00')
    await w!.find('[data-method="spearman"]').trigger('click')
    expect(w!.emitted('update:method')).toEqual([['spearman']])
    expect(cell('0-1').find('[data-r]').text()).toBe('1.00')
    expect(w!.find('[data-strongest]').text()).toContain('r = 1.00')
    expect(w!.find('tbody td').text()).toBe('1.00')
    expect(w!.find('p[aria-live]').text()).toBe('已改用等級相關')
    await w!.setProps({ method: 'pearson' })
    await w!.setProps({ method: 'spearman' })
    expect(w!.find('[data-method="spearman"]').attributes('aria-pressed')).toBe('true')
  })

  it('show-regression 每張散佈圖一條線、不超出格子；框選後只用選到的點', async () => {
    mountIt({ showRegression: true })
    const fits = w!.findAll('[data-fit]')
    expect(fits).toHaveLength(3)
    const bg = cell('1-0').find('[data-cell-bg]')
    const top = Number(bg.attributes('y'))
    const h = Number(bg.attributes('height'))
    const line = cell('1-0').find('[data-fit]')
    for (const k of ['y1', 'y2']) {
      expect(Number(line.attributes(k))).toBeGreaterThanOrEqual(top)
      expect(Number(line.attributes(k))).toBeLessThanOrEqual(top + h)
    }
    const before = line.attributes('y2')
    const x1 = line.attributes('x1')
    await w!.setProps({ brush: BRUSH })
    expect([before, x1]).not.toEqual([cell('1-0').find('[data-fit]').attributes('y2'), cell('1-0').find('[data-fit]').attributes('x1')])
  })

  it('show-comparison：框選後列出差幾個標準差，上三角多寫框選內的相關係數', async () => {
    mountIt({ showComparison: true })
    expect(w!.find('[data-comparison]').exists()).toBe(false)
    await w!.setProps({ brush: BRUSH })
    expect(w!.find('[data-compare="x"]').text()).toBe('溫度 +1.6σ（5 °C，其他 2）')
    expect(w!.find('[data-compare="z"]').text()).toContain('−')
    expect(cell('0-2').find('[data-selected-r]').text()).toMatch(/^框選 −0\.\d\d$/)
    await w!.find('[data-clear-brush]').trigger('click')
    expect(w!.find('[data-comparison]').exists()).toBe(false)
    expect(w!.find('[data-selected-r]').exists()).toBe(false)
  })

  it('top-pairs：點一下標出兩格並送出 pair-click，再點取消；Esc 也取消', async () => {
    mountIt({ topPairs: 2 })
    const btns = w!.findAll('[data-top-pair]')
    expect(btns).toHaveLength(2)
    await btns[0].trigger('click')
    expect(btns[0].attributes('aria-pressed')).toBe('true')
    expect(w!.findAll('[data-focus]')).toHaveLength(2)
    expect((w!.emitted('pair-click')![0][0] as ScatterMatrixPair).n).toBe(6)
    await btns[0].trigger('click')
    expect(w!.findAll('[data-focus]')).toHaveLength(0)
    await btns[1].trigger('click')
    await w!.find('[data-plot]').trigger('keydown', { key: 'Escape' })
    expect(w!.findAll('[data-focus]')).toHaveLength(0)
  })
})
