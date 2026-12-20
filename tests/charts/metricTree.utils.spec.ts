import { describe, expect, it } from 'vitest'
import { combineMetric, metricStatus, resolveMetricTree, simulateMetricTree, visibleMetrics, worstMetric, type MetricNode } from '@/components/library/charts/utils/metricTree'

const TREE: MetricNode = {
  id: 'rev',
  label: '營收',
  op: '×',
  children: [
    {
      id: 'qty',
      label: '出貨量',
      op: '+',
      children: [
        { id: 'a', label: 'A', value: 5200, target: 5000 },
        { id: 'b', label: 'B', value: 3900, target: 4500 },
      ],
    },
    { id: 'price', label: '單價', value: 1050, target: 1000, unit: '元' },
    { id: 'cost', label: '成本', value: 90, target: 100, higherIsBetter: false },
  ],
}

describe('metricTree utils', () => {
  it('運算子組合', () => {
    expect(combineMetric('+', [1, 2, 3])).toBe(6)
    expect(combineMetric('-', [10, 2, 3])).toBe(5)
    expect(combineMetric('×', [2, 3, 4])).toBe(24)
    expect(combineMetric('÷', [12, 2, 3])).toBe(2)
    expect(combineMetric('÷', [12, 0])).toBeNull()
    expect(combineMetric('+', [1, null])).toBeNull()
    expect(combineMetric('+', [])).toBeNull()
  })

  it('狀態：容許範圍、越低越好、沒有目標', () => {
    expect(metricStatus(0.01, true, 0.02)).toBe('neutral')
    expect(metricStatus(0.05, true, 0.02)).toBe('good')
    expect(metricStatus(-0.05, true, 0.02)).toBe('bad')
    expect(metricStatus(0.05, false, 0.02)).toBe('bad')
    expect(metricStatus(-0.05, false, 0.02)).toBe('good')
    expect(metricStatus(null, true, 0.02)).toBe('none')
  })

  it('算出上層的值與目標、差異', () => {
    const r = resolveMetricTree(TREE)
    const qty = r.children[0]
    expect(qty).toMatchObject({ value: 9100, target: 9500, computedValue: true, computedTarget: true, status: 'bad', depth: 1 })
    expect(qty.variance).toBe(-400)
    expect(qty.variancePct).toBeCloseTo(-400 / 9500, 10)
    expect(r).toMatchObject({ value: 9100 * 1050 * 90, target: 9500 * 1000 * 100 })
    expect(r.children[2].status).toBe('good') // 成本低於目標
    expect(r.children[1].unit).toBe('元')
    // 有給值時不覆蓋；沒有運算子或缺值時算不出來
    const r2 = resolveMetricTree({ id: 'x', label: 'x', value: 5, op: '+', children: [{ id: 'y', label: 'y', value: 1 }] })
    expect(r2).toMatchObject({ value: 5, target: null, computedValue: false, computedTarget: false, status: 'none', variance: null })
    const r3 = resolveMetricTree({ id: 'x', label: 'x', children: [{ id: 'y', label: 'y', value: 1 }] })
    expect(r3.value).toBeNull()
    // 目標為 0：差異率為 null
    expect(resolveMetricTree({ id: 'z', label: 'z', value: 3, target: 0 }).variancePct).toBeNull()
  })

  it('看得到的節點與最不利的節點', () => {
    const r = resolveMetricTree(TREE)
    expect(visibleMetrics(r, new Set()).map((n) => n.id)).toEqual(['rev'])
    expect(visibleMetrics(r, new Set(['rev'])).map((n) => n.id)).toEqual(['rev', 'qty', 'price', 'cost'])
    expect(visibleMetrics(r, new Set(['rev', 'qty'])).map((n) => n.id)).toEqual(['rev', 'qty', 'a', 'b', 'price', 'cost'])
    expect(worstMetric(r)!.id).toBe('b')
    // 越低越好的落後項目也算
    const r2 = resolveMetricTree({ id: 'r', label: 'r', children: [{ id: 'c', label: 'c', value: 150, target: 100, higherIsBetter: false }, { id: 'd', label: 'd', value: 80, target: 100 }] })
    expect(worstMetric(r2)!.id).toBe('c')
    expect(worstMetric(resolveMetricTree({ id: 'ok', label: 'ok', value: 1, target: 1 }))).toBeNull()
  })
})

describe('simulateMetricTree', () => {
  it('乘除按比例、加減按差額、算出來的直接重算', () => {
    const mul = resolveMetricTree({ id: 'r', label: 'R', op: '×', value: 110, target: 100, children: [{ id: 'x', label: 'X', value: 10 }, { id: 'y', label: 'Y', value: 10 }] })
    const s1 = simulateMetricTree(mul, { x: 12 })
    expect(s1.value).toBeCloseTo(132)
    expect(s1.variancePct).toBeCloseTo(0.32)
    expect(s1.status).toBe('good')
    const add = resolveMetricTree({ id: 'r', label: 'R', op: '+', value: 50, children: [{ id: 'x', label: 'X', value: 20 }, { id: 'y', label: 'Y', value: 20 }] })
    expect(simulateMetricTree(add, { x: 25 }).value).toBe(55)
    const calc = resolveMetricTree({ id: 'r', label: 'R', op: '-', target: 10, children: [{ id: 'x', label: 'X', value: 20 }, { id: 'y', label: 'Y', value: 8 }] })
    const s3 = simulateMetricTree(calc, { y: 12 })
    expect(s3.value).toBe(8)
    expect(s3.status).toBe('bad')
    expect(simulateMetricTree(calc, { r: 15 }).value).toBe(15)
    expect(simulateMetricTree(calc, {})).toEqual(calc)
  })
})
