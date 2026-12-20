import { describe, expect, it } from 'vitest'
import { evaluateContourPins, findOptimum, fitResponseSurface, predictGrid, solveLinear, stationaryPoint, type ContourPoint } from '@/components/library/charts/utils/contour'

// z = 10 + 2u − v − 3u² − 2v² + uv，u = (x − 50) / 10、v = (y − 20) / 5
const f = (x: number, y: number) => {
  const u = (x - 50) / 10
  const v = (y - 20) / 5
  return 10 + 2 * u - v - 3 * u * u - 2 * v * v + u * v
}
const grid3: ContourPoint[] = []
for (const x of [40, 50, 60]) for (const y of [15, 20, 25]) grid3.push({ x, y, z: f(x, y) })

describe('contour 回應曲面', () => {
  it('解線性方程；奇異時回傳 null', () => {
    expect(
      solveLinear(
        [
          [2, 1],
          [1, 3],
        ],
        [3, 5],
      )!.map((v) => +v.toFixed(6)),
    ).toEqual([0.8, 1.4])
    // 需要換列
    expect(
      solveLinear(
        [
          [0, 1],
          [1, 0],
        ],
        [2, 3],
      ),
    ).toEqual([3, 2])
    expect(
      solveLinear(
        [
          [1, 2],
          [2, 4],
        ],
        [1, 2],
      ),
    ).toBeNull()
  })

  it('二次模型精確還原；駐點為最大值；最佳點', () => {
    const m = fitResponseSurface(grid3)!
    expect(m.kind).toBe('quadratic')
    expect(m.coded.map((c) => +c.toFixed(6))).toEqual([10, 2, -1, -3, -2, 1])
    expect(m.predict(55, 22)).toBeCloseTo(f(55, 22), 9)
    expect(m.r2).toBeCloseTo(1, 9)
    expect(m.adjR2).toBeCloseTo(1, 9)
    expect(m.rmse).toBeCloseTo(0, 6)
    expect(m.center).toEqual([50, 20])
    expect(m.half).toEqual([10, 5])
    const s = stationaryPoint(m)
    expect(s.kind).toBe('maximum')
    // ∂/∂u: 2 − 6u + v = 0；∂/∂v: −1 − 4v + u = 0 → u = 7/23、v = −4/23
    expect(s.x).toBeCloseTo(50 + (10 * 7) / 23, 6)
    expect(s.y).toBeCloseTo(20 - (5 * 4) / 23, 6)
    expect(s.z).toBeCloseTo(f(s.x, s.y), 9)
    const opt = findOptimum(m, [40, 60], [15, 25], 'max')
    expect(opt.x).toBeCloseTo(s.x, 1)
    expect(opt.y).toBeCloseTo(s.y, 1)
    const low = findOptimum(m, [40, 60], [15, 25], 'min')
    expect(low.z).toBeCloseTo(Math.min(...[40, 60].flatMap((x) => [15, 25].map((y) => f(x, y)))), 6)
    const tgt = findOptimum(m, [40, 60], [15, 25], 'target', 5)
    expect(tgt.z).toBeCloseTo(5, 2)
  })

  it('最小值、鞍點與沒有駐點', () => {
    const neg = fitResponseSurface(grid3.map((p) => ({ ...p, z: -p.z })))!
    expect(stationaryPoint(neg).kind).toBe('minimum')
    const saddle = fitResponseSurface(
      grid3.map((p) => {
        const u = (p.x - 50) / 10
        const v = (p.y - 20) / 5
        return { ...p, z: u * u - v * v }
      }),
    )!
    const s = stationaryPoint(saddle)
    expect(s.kind).toBe('saddle')
    expect(s.x).toBeCloseTo(50, 9)
    expect(s.y).toBeCloseTo(20, 9)
    // 純一次：二次項矩陣奇異 → none
    const plane = fitResponseSurface(grid3.map((p) => ({ ...p, z: p.x + p.y })))!
    expect(plane.kind).toBe('quadratic')
    expect(stationaryPoint(plane).kind).toBe('none')
  })

  it('資料不足或只有兩個水準時退回較簡單的模型', () => {
    const corners = [
      { x: 0, y: 0, z: 1 },
      { x: 1, y: 0, z: 3 },
      { x: 0, y: 1, z: 2 },
      { x: 1, y: 1, z: 7 },
    ]
    // 2² 設計重複 3 次：估不出二次項 → 一次 + 交互作用
    const m = fitResponseSurface([...corners, ...corners.map((c) => ({ ...c, z: c.z + 0.2 })), ...corners.map((c) => ({ ...c, z: c.z - 0.2 }))])!
    expect(m.kind).toBe('interaction')
    expect(m.predict(1, 1)).toBeCloseTo(7, 9)
    expect(stationaryPoint(m).kind).toBe('none')
    const four = fitResponseSurface(corners)!
    expect(four.kind).toBe('interaction')
    expect(Number.isNaN(four.adjR2)).toBe(true)
    expect(Number.isNaN(four.rmse)).toBe(true)
    const three = fitResponseSurface(corners.slice(0, 3))!
    expect(three.kind).toBe('linear')
    expect(three.predict(1, 1)).toBeCloseTo(4, 9)
    expect(fitResponseSurface(grid3, 'linear')!.kind).toBe('linear')
    // 反應值全部相同：R² 為 1
    expect(fitResponseSurface(grid3.map((p) => ({ ...p, z: 5 })))!.r2).toBe(1)
    // 三點在同一條線上：所有模型都估不出
    expect(
      fitResponseSurface([
        { x: 0, y: 0, z: 1 },
        { x: 1, y: 1, z: 2 },
        { x: 2, y: 2, z: 3 },
      ]),
    ).toBeNull()
    expect(fitResponseSurface(corners.slice(0, 2))).toBeNull()
    // 其中一個因子沒有變化
    expect(
      fitResponseSurface([
        { x: 1, y: 0, z: 1 },
        { x: 1, y: 1, z: 2 },
        { x: 1, y: 2, z: NaN },
        { x: 1, y: 3, z: 3 },
      ]),
    ).toBeNull()
  })

  it('格點預測', () => {
    const m = fitResponseSurface(grid3)!
    const g = predictGrid(m, [40, 60], [15, 25], 3, 2)
    expect(g.xs).toEqual([40, 50, 60])
    expect(g.ys).toEqual([15, 25])
    expect(g.values[1 * 3 + 2]).toBeCloseTo(f(60, 25), 9)
    expect(g.max).toBeCloseTo(Math.max(...g.values), 9)
    expect(g.min).toBeCloseTo(Math.min(...g.values), 9)
  })
})

describe('evaluateContourPins', () => {
  it('預測值與規格判定', () => {
    const model = { predict: (x: number, y: number) => x + y }
    expect(evaluateContourPins(model, [{ x: 1, y: 2 }, { x: 5, y: 5 }], { upper: 5 })).toEqual([
      { x: 1, y: 2, z: 3, inSpec: true },
      { x: 5, y: 5, z: 10, inSpec: false },
    ])
    expect(evaluateContourPins(model, [{ x: 1, y: 2 }], null)[0].inSpec).toBeNull()
    expect(evaluateContourPins(model, [{ x: 1, y: 2 }], { lower: 4, upper: null })[0].inSpec).toBe(false)
  })
})
