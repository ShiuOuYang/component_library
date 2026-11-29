import { describe, expect, it } from 'vitest'
import { layoutSwimlane, swimLongestPath, swimTotals, type SwimEdge, type SwimLane, type SwimNode } from '@/components/library/shared/swimlane'

const LANES: SwimLane[] = [
  { id: 'a', label: 'A' },
  { id: 'b', label: 'B' },
]
const NODES: SwimNode[] = [
  { id: 's', lane: 'a', type: 'start', label: 'S' },
  { id: 'x', lane: 'a', label: 'X', minutes: 10 },
  { id: 'y', lane: 'b', label: 'Y', minutes: 30 },
  { id: 'z', lane: 'a', label: 'Z', minutes: 5 },
  { id: 'e', lane: 'b', type: 'end', label: 'E' },
]
const EDGES: SwimEdge[] = [
  { from: 's', to: 'x' },
  { from: 's', to: 'y' },
  { from: 'x', to: 'z' },
  { from: 'y', to: 'z' },
  { from: 'z', to: 'e' },
  { from: 'z', to: 'x', label: 'redo' }, // 回頭
  { from: 'z', to: 'missing' },
  { from: 'x', to: 'x' },
]
const cols = (l: ReturnType<typeof layoutSwimlane>) => Object.fromEntries([...l.placed].map(([id, p]) => [id, [p.col, p.row]]))

describe('swimlane 版面', () => {
  it('欄位依最長路徑；回頭連線另外標示；無效的連線略過', () => {
    const l = layoutSwimlane(LANES, NODES, EDGES)
    expect(cols(l)).toEqual({ s: [0, 0], x: [1, 0], y: [1, 1], z: [2, 0], e: [3, 1] })
    expect(l.cols).toBe(4)
    expect(l.edges).toHaveLength(6)
    expect(l.edges.filter((e) => e.back).map((e) => e.edge.label)).toEqual(['redo'])
    expect(l.orphans).toEqual([])
  })

  it('同泳道同欄往後推，後續節點跟著移；指定 col；泳道不存在的略過', () => {
    const nodes: SwimNode[] = [
      { id: 's', lane: 'a', type: 'start', label: 'S' },
      { id: 'p', lane: 'a', label: 'P' },
      { id: 'q', lane: 'a', label: 'Q' },
      { id: 'r', lane: 'b', label: 'R' },
      { id: 'w', lane: 'b', label: 'W', col: 5 },
      { id: 'o', lane: 'nope', label: 'O' },
    ]
    const edges: SwimEdge[] = [
      { from: 's', to: 'p' },
      { from: 's', to: 'q' },
      { from: 'q', to: 'r' },
    ]
    const l = layoutSwimlane(LANES, nodes, edges)
    // p、q 都在 A 泳道第 1 欄 → q 推到第 2 欄，r 跟著到第 3 欄
    expect(cols(l)).toEqual({ s: [0, 0], p: [1, 0], q: [2, 0], r: [3, 1], w: [5, 1] })
    expect(l.orphans).toEqual(['o'])
    // 沒有 start 時從沒有入邊的節點開始判斷回頭
    const loop = layoutSwimlane(LANES, [{ id: 'm', lane: 'a', label: 'M' }, { id: 'n', lane: 'a', label: 'N' }], [{ from: 'm', to: 'n' }, { from: 'n', to: 'm' }])
    expect(loop.edges.map((e) => e.back)).toEqual([false, true])
    // 完全是環：從第一個節點開始
    const ring = layoutSwimlane(LANES, [{ id: 'm', lane: 'a', label: 'M' }, { id: 'n', lane: 'b', label: 'N' }], [{ from: 'n', to: 'm' }, { from: 'm', to: 'n' }])
    expect(ring.edges.filter((e) => e.back)).toHaveLength(1)
  })

  it('時間統計與最長路徑', () => {
    const t = swimTotals(LANES, [...NODES, { id: 'o', lane: 'zz', label: 'O', minutes: 99 }, { id: 'n', lane: 'a', label: 'N', minutes: -5 }])
    expect(t).toEqual({ total: 45, byLane: { a: 15, b: 30 } })
    const lp = swimLongestPath(layoutSwimlane(LANES, NODES, EDGES))
    expect(lp).toEqual({ minutes: 35, path: ['s', 'y', 'z', 'e'] })
    // 全部 0 分鐘時仍回傳一條連續的路徑
    const zero = swimLongestPath(layoutSwimlane(LANES, NODES.map((n) => ({ ...n, minutes: 0 })), EDGES))
    expect(zero.minutes).toBe(0)
    expect(zero.path[0]).toBe('s')
    expect(swimLongestPath(layoutSwimlane(LANES, [], []))).toEqual({ minutes: 0, path: [] })
  })
})
