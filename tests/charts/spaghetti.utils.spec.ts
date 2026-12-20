import { describe, expect, it } from 'vitest'
import { compareSpaghetti, obstaclesFor, segmentIntersection, segmentPath, stationDistance, stationFlows, summarizeSpaghetti, type SpaghettiStation } from '@/components/library/charts/utils/spaghetti'

// 正方形四角 + 中心：A(0,0) B(10,0) C(10,10) D(0,10) E(5,5)
const S: SpaghettiStation[] = [
  { id: 'A', label: 'A', x: 0, y: 0 },
  { id: 'B', label: 'B', x: 10, y: 0 },
  { id: 'C', label: 'C', x: 10, y: 10 },
  { id: 'D', label: 'D', x: 0, y: 10 },
  { id: 'E', label: 'E', x: 5, y: 5 },
]

describe('spaghetti 動線', () => {
  it('距離與線段相交', () => {
    expect(stationDistance(S[0], S[2])).toBeCloseTo(Math.SQRT2 * 10, 9)
    expect(stationDistance(S[0], S[2], 'manhattan')).toBe(20)
    expect(segmentIntersection(S[0], S[2], S[1], S[3])).toEqual({ x: 5, y: 5 })
    expect(segmentIntersection(S[0], S[1], S[3], S[2])).toBeNull() // 平行
    expect(segmentIntersection(S[0], S[2], S[2], S[1])).toBeNull() // 端點相接
    expect(segmentIntersection(S[0], S[4], S[1], S[2])).toBeNull() // 延長線才相交
  })

  it('直角路徑：選穿過較少站點的轉角', () => {
    expect(segmentPath(S[0], S[1], 'manhattan')).toEqual([S[0], S[1]]) // 同一水平
    expect(segmentPath(S[0], S[2], 'euclidean')).toEqual([S[0], S[2]])
    // 預設先橫後直
    expect(segmentPath(S[0], S[2], 'manhattan')[1]).toEqual({ x: 10, y: 0 })
    const obs = obstaclesFor(S, 'A', 'C') // B、D、E
    // 只有 B 擋在先橫後直的轉角上 → 改先直後橫
    expect(segmentPath(S[0], S[2], 'manhattan', obs.filter((b) => b.x === 9))[1]).toEqual({ x: 0, y: 10 })
    // B、D 各擋一邊：平手時維持先橫後直
    expect(segmentPath(S[0], S[2], 'manhattan', obs)[1]).toEqual({ x: 10, y: 0 })
    expect(obstaclesFor(S, 'A', 'C').map((b) => [b.x, b.y, b.w, b.h])).toEqual([
      [9, -0.7, 2, 1.4],
      [-1, 9.3, 2, 1.4],
      [4, 4.3, 2, 1.4],
    ])
  })

  it('距離、趟數、重複路段與交叉', () => {
    const s = summarizeSpaghetti(S, [
      { id: 'r1', label: 'R1', stops: ['A', 'C', 'A'], count: 3 },
      { id: 'r2', label: 'R2', stops: ['B', 'D', 'X', 'D'], count: 2 },
      { id: 'r3', label: 'R3', stops: ['A', 'B'] },
      { id: 'r4', label: 'R4', stops: ['C'], count: -1 },
    ])
    const diag = Math.SQRT2 * 10
    expect(s.routes.map((r) => [r.id, +r.length.toFixed(6), r.count, +r.total.toFixed(6), r.missing])).toEqual([
      ['r1', +(2 * diag).toFixed(6), 3, +(6 * diag).toFixed(6), []],
      ['r2', +diag.toFixed(6), 2, +(2 * diag).toFixed(6), ['X']],
      ['r3', 10, 1, 10, []],
      ['r4', 0, 1, 0, []],
    ])
    expect(s.trips).toBe(6) // 沒有移動的 r4 不算
    expect(s.totalDistance).toBeCloseTo(8 * diag + 10, 9)
    expect(s.perTrip).toBeCloseTo((8 * diag + 10) / 6, 9)
    // A–C 走了 6 趟（去 3 + 回 3）
    expect(s.edges[0]).toMatchObject({ a: 'A', b: 'C', trips: 6, routes: ['r1'] })
    expect(s.repeated.map((e) => `${e.a}${e.b}`)).toEqual(['AC', 'BD'])
    expect(s.crossings).toHaveLength(1)
    expect(s.crossings[0]).toMatchObject({ x: 5, y: 5, segments: [['r1', 'A', 'C'], ['r2', 'B', 'D']] })
    // 同一點重複（D → D）不算一段
    expect(summarizeSpaghetti(S, [{ id: 'z', label: 'z', stops: ['D', 'D'] }]).segments).toHaveLength(0)
    expect(summarizeSpaghetti(S, []).perTrip).toBe(0)
  })

  it('直角距離的交叉用轉角後的兩小段判斷', () => {
    // A → C 先橫後直（經過 (10,0)），E → (0,5) 的水平線不會碰到
    const st: SpaghettiStation[] = [...S, { id: 'F', label: 'F', x: 12, y: 5 }, { id: 'G', label: 'G', x: 8, y: 5 }]
    const s = summarizeSpaghetti(st, [
      { id: 'p', label: 'p', stops: ['A', 'C'] },
      { id: 'q', label: 'q', stops: ['G', 'F'] },
    ], 'manhattan')
    expect(s.crossings).toHaveLength(1)
    expect(s.crossings[0]).toMatchObject({ x: 10, y: 5 })
  })

  it('改善前後比較', () => {
    const before = [{ id: 'r', label: 'R', stops: ['A', 'C', 'A'], count: 2 }]
    const after = [{ id: 'r', label: 'R', stops: ['A', 'E', 'A'], count: 2 }]
    const c = compareSpaghetti(S, before, after)
    expect(c.distanceReduction).toBeCloseTo(0.5, 9)
    expect(c.distanceSaved).toBeCloseTo(c.before.totalDistance / 2, 9)
    expect(c.tripsDelta).toBe(0)
    expect(c.crossingsDelta).toBe(0)
    // 布置改變：改善後的站點不同
    const moved = S.map((s) => (s.id === 'C' ? { ...s, x: 3, y: 4 } : s))
    expect(compareSpaghetti(S, before, before, 'euclidean', moved).distanceSaved).toBeGreaterThan(0)
    expect(compareSpaghetti(S, [], after).distanceReduction).toBeNull()
  })
})

describe('stationFlows 站點進出', () => {
  it('列出相連路段（趟數多到少）、合計趟數與經過的路線', () => {
    const sum = summarizeSpaghetti(S, [
      { id: 'r1', label: 'r1', stops: ['A', 'B', 'A'], count: 3 },
      { id: 'r2', label: 'r2', stops: ['E', 'A'], count: 2 },
      { id: 'r3', label: 'r3', stops: ['A', 'B'], count: 1 },
    ])
    const f = stationFlows(sum, 'A')
    expect(f.visits).toBe(9)
    expect(f.edges.map((e) => [e.other, e.trips])).toEqual([['B', 7], ['E', 2]])
    expect(f.edges[0].routes.sort()).toEqual(['r1', 'r3'])
    expect(f.routes).toHaveLength(3)
  })

  it('沒有路線經過：空清單', () => {
    const f = stationFlows(summarizeSpaghetti(S, []), 'C')
    expect(f).toEqual({ station: 'C', visits: 0, edges: [], routes: [] })
  })
})
