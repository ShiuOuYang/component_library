import { describe, expect, it } from 'vitest'
import { clusterTree, cutHeightForK, cutTree, dendroItems, dendroNodes, itemDistance, standardize } from '@/components/library/charts/utils/dendrogram'

/** 兩群明顯分開：a、b、c 在 0 附近，x、y 在 10 附近 */
const ITEMS = [
  { key: 'a', values: [0, 0] },
  { key: 'b', values: [1, 0] },
  { key: 'c', values: [0, 1.5] },
  { key: 'x', values: [10, 10] },
  { key: 'y', values: [11, 10] },
]

describe('dendrogram：距離與標準化', () => {
  it('歐氏距離只用兩邊都有值的欄位並依比例放大；相關距離 = 1 − r', () => {
    expect(itemDistance([0, 0], [3, 4])).toBe(5)
    // 只有第一欄共同：|1−4| = 3，放大 √2
    expect(itemDistance([1, null], [4, 7])).toBeCloseTo(3 * Math.SQRT2)
    expect(itemDistance([null], [1])).toBeNaN()
    expect(itemDistance([1, 2, 3], [2, 4, 6], 'correlation')).toBeCloseTo(0)
    expect(itemDistance([1, 2, 3], [3, 2, 1], 'correlation')).toBeCloseTo(2)
  })

  it('dendroItems 取數值欄位；standardize 後各欄平均 0、標準差 1', () => {
    const items = dendroItems([{ m: 'A', t: 10, p: '2' }, { m: 'B', t: 20, p: 'x' }, { m: 'C', t: 30, p: 4 }], 'm', ['t', 'p'])
    expect(items.map((i) => i.key)).toEqual(['A', 'B', 'C'])
    expect(items[1].values).toEqual([20, null])
    const z = standardize(items)
    expect(z.map((i) => i.values[0])).toEqual([-1, 0, 1])
    expect(z[1].values[1]).toBeNull()
    // 標準差為 0 的欄位全設 0
    expect(standardize([{ key: 'a', values: [5] }, { key: 'b', values: [5] }]).map((i) => i.values[0])).toEqual([0, 0])
  })
})

describe('dendrogram：分群', () => {
  it('由下而上合併，樹根包含全部項目；高度不會比子節點低', () => {
    const root = clusterTree(ITEMS)!
    expect(root.members).toHaveLength(5)
    expect([...root.members].sort()).toEqual(['a', 'b', 'c', 'x', 'y'])
    for (const n of dendroNodes(root)) for (const c of n.children) expect(n.height).toBeGreaterThanOrEqual(c.height)
    // 第一次合併是距離最近的 a、b（距離 1）
    const first = dendroNodes(root).find((n) => n.id === 'n0')!
    expect([...first.members].sort()).toEqual(['a', 'b'])
    expect(first.height).toBe(1)
    expect(clusterTree([])).toBeNull()
  })

  it('cutHeightForK 與 cutTree：切成兩群剛好是兩堆', () => {
    const root = clusterTree(ITEMS, { linkage: 'complete' })!
    const h = cutHeightForK(root, 2)
    const groups = cutTree(root, h).map((g) => [...g].sort())
    expect(groups).toHaveLength(2)
    expect(groups).toContainEqual(['a', 'b', 'c'])
    expect(groups).toContainEqual(['x', 'y'])
    expect(cutTree(root, cutHeightForK(root, 1))).toHaveLength(1)
    expect(cutTree(root, cutHeightForK(root, 99))).toHaveLength(5)
  })

  it('single 與 average 的合併高度不同', () => {
    const single = clusterTree(ITEMS, { linkage: 'single' })!
    const average = clusterTree(ITEMS, { linkage: 'average' })!
    expect(single.height).toBeLessThan(average.height)
  })
})
