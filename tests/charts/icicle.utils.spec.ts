import { describe, expect, it } from 'vitest'
import { findIcicleNode, icicleLayout, icicleNodeId, icicleStep, icicleView, lerpView } from '@/components/library/charts/utils/icicle'

const DATA = {
  name: '全部',
  children: [
    { name: 'A', children: [{ name: 'a1', value: 30 }, { name: 'a2', value: 10 }] },
    { name: 'B', value: 50 },
    { name: 'C', children: [{ name: 'c1', value: 10 }, { name: 'c0', value: 0 }] },
  ],
}
const id = (...p: string[]) => icicleNodeId(p)

describe('icicle 工具', () => {
  it('icicleLayout：分層、依數值排序、比例、略過 0', () => {
    const nodes = icicleLayout(DATA)
    expect(nodes.map((n) => n.name)).toEqual(['全部', 'B', 'A', 'C', 'a1', 'a2', 'c1'])
    const byId = new Map(nodes.map((n) => [n.id, n]))
    const b = byId.get(id('B'))!
    expect([b.v0, b.v1, b.depth, b.share, b.height]).toEqual([0, 0.5, 1, 0.5, 0])
    const a2 = byId.get(id('A', 'a2'))!
    expect(a2.share).toBeCloseTo(0.25)
    expect(a2.rootShare).toBeCloseTo(0.1)
    expect(a2.top).toBe('A')
    expect(byId.get(id('A'))!.childIds).toEqual([id('A', 'a1'), id('A', 'a2')])
    expect(nodes[0].height).toBe(2)
    expect(icicleLayout(null)).toEqual([])
    expect(icicleLayout({ name: 'x', children: [{ name: 'y', value: 0 }] })).toEqual([])
  })

  it('findIcicleNode 退回祖先；icicleView / lerpView', () => {
    const nodes = icicleLayout(DATA)
    expect(findIcicleNode(nodes, ['A', '不存在'])?.id).toBe(id('A'))
    expect(findIcicleNode(nodes, [])?.depth).toBe(0)
    const a = findIcicleNode(nodes, ['A'])!
    expect(icicleView(a, 3)).toEqual({ v0: 0.5, v1: 0.9, d0: 1, cols: 2 })
    expect(icicleView(nodes[0], 2).cols).toBe(2)
    expect(lerpView({ v0: 0, v1: 1, d0: 0, cols: 3 }, { v0: 0.5, v1: 0.9, d0: 1, cols: 2 }, 0.5)).toEqual({ v0: 0.25, v1: 0.95, d0: 0.5, cols: 2.5 })
  })

  it('icicleStep：上一層、最大子節點、同欄上下（可跨父節點、受焦點限制）', () => {
    const nodes = icicleLayout(DATA)
    const get = (...p: string[]) => findIcicleNode(nodes, p)!
    expect(icicleStep(nodes, get('A', 'a2'), 'parent').id).toBe(id('A'))
    expect(icicleStep(nodes, get('A'), 'child').id).toBe(id('A', 'a1'))
    expect(icicleStep(nodes, get('B'), 'child').id).toBe(id('B'))
    expect(icicleStep(nodes, get('A', 'a2'), 'next').id).toBe(id('C', 'c1'))
    expect(icicleStep(nodes, get('B'), 'prev').id).toBe(id('B'))
    // 焦點在 A：不能跨出 A，也不能往上
    expect(icicleStep(nodes, get('A', 'a2'), 'next', get('A')).id).toBe(id('A', 'a2'))
    expect(icicleStep(nodes, get('A'), 'parent', get('A')).id).toBe(id('A'))
  })
})
