/**
 * 回應曲面（response surface）：兩個因子對反應值的二次模型。
 *
 *   ŷ = b0 + b1·x1 + b2·x2 + b11·x1² + b22·x2² + b12·x1·x2
 *
 * - 用最小平方法擬合（正規方程 + 部分選主元的高斯消去）。計算時先把兩個因子縮放到 [−1, 1]（編碼），
 *   避免原始單位（例如溫度 240、時間 60）造成矩陣病態；回傳的 predict 直接吃原始單位。
 * - 資料點不足 6 個時退回較簡單的模型：≥ 4 個用一次 + 交互作用，≥ 3 個用一次（平面）。
 * - 駐點（梯度為 0）：二次項矩陣正定 → 最小值、負定 → 最大值、不定 → 鞍點。
 * - 最佳點：在指定範圍內格點搜尋（最大、最小或最接近目標值）。
 */

export type ContourModelKind = 'quadratic' | 'interaction' | 'linear'

export interface ContourPoint {
  x: number
  y: number
  z: number
}

export interface ContourModel {
  kind: ContourModelKind
  /** 編碼單位下的係數：[b0, b1, b2, b11, b22, b12]（模型沒有的項為 0） */
  coded: [number, number, number, number, number, number]
  /** 原始單位的預測 */
  predict: (x: number, y: number) => number
  n: number
  r2: number
  /** 調整後 R²（自由度不足時為 NaN） */
  adjR2: number
  /** 殘差標準差（自由度不足時為 NaN） */
  rmse: number
  /** 編碼用的中心與半寬（x 編碼 = (x − cx) / hx） */
  center: [number, number]
  half: [number, number]
}

export type StationaryKind = 'maximum' | 'minimum' | 'saddle' | 'none'

/** 解 Ax = b（部分選主元高斯消去）；奇異時回傳 null */
export function solveLinear(A: number[][], b: number[]): number[] | null {
  const n = b.length
  const M = A.map((row, i) => [...row, b[i]])
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r
    if (Math.abs(M[p][c]) < 1e-12) return null
    ;[M[c], M[p]] = [M[p], M[c]]
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c]
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]
    }
  }
  const x = new Array<number>(n).fill(0)
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n]
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k]
    x[r] = s / M[r][r]
  }
  return x
}

const TERMS: Record<ContourModelKind, number[]> = {
  // 對應 [b0, b1, b2, b11, b22, b12] 的索引
  quadratic: [0, 1, 2, 3, 4, 5],
  interaction: [0, 1, 2, 5],
  linear: [0, 1, 2],
}
const basis = (u: number, v: number) => [1, u, v, u * u, v * v, u * v]

/** 擬合；有效點不足 3 個、或兩個因子其中一個沒有變化時回傳 null */
export function fitResponseSurface(points: ContourPoint[], prefer: ContourModelKind = 'quadratic'): ContourModel | null {
  const pts = points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z))
  if (pts.length < 3) return null
  const [x0, x1] = [Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x))]
  const [y0, y1] = [Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y))]
  if (x1 === x0 || y1 === y0) return null
  const center: [number, number] = [(x0 + x1) / 2, (y0 + y1) / 2]
  const half: [number, number] = [(x1 - x0) / 2, (y1 - y0) / 2]
  const code = (x: number, y: number): [number, number] => [(x - center[0]) / half[0], (y - center[1]) / half[1]]

  const order: ContourModelKind[] = ['quadratic', 'interaction', 'linear']
  for (const kind of order.slice(order.indexOf(prefer))) {
    const idx = TERMS[kind]
    if (pts.length < idx.length) continue
    const X = pts.map((p) => {
      const b = basis(...code(p.x, p.y))
      return idx.map((i) => b[i])
    })
    const k = idx.length
    const XtX = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => X.reduce((s, r) => s + r[i] * r[j], 0)))
    const Xty = Array.from({ length: k }, (_, i) => X.reduce((s, r, ri) => s + r[i] * pts[ri].z, 0))
    const beta = solveLinear(XtX, Xty)
    if (!beta) continue // 設計不足以估計這個模型（例如只有兩個水準估不出二次項）：退回較簡單的
    const coded = [0, 0, 0, 0, 0, 0] as ContourModel['coded']
    idx.forEach((ti, i) => (coded[ti] = beta[i]))
    const predictCoded = (u: number, v: number) => basis(u, v).reduce((s, b, i) => s + b * coded[i], 0)
    const mean = pts.reduce((s, p) => s + p.z, 0) / pts.length
    let sse = 0
    let sst = 0
    for (const p of pts) {
      sse += (p.z - predictCoded(...code(p.x, p.y))) ** 2
      sst += (p.z - mean) ** 2
    }
    const dfE = pts.length - k
    const r2 = sst > 0 ? 1 - sse / sst : 1
    return {
      kind,
      coded,
      predict: (x, y) => predictCoded(...code(x, y)),
      n: pts.length,
      r2,
      adjR2: dfE > 0 && sst > 0 ? 1 - (sse / dfE) / (sst / (pts.length - 1)) : NaN,
      rmse: dfE > 0 ? Math.sqrt(sse / dfE) : NaN,
      center,
      half,
    }
  }
  return null
}

/** 駐點（原始單位）與型態；沒有二次項或矩陣奇異時為 none */
export function stationaryPoint(model: ContourModel): { kind: StationaryKind; x: number; y: number; z: number } {
  const [, b1, b2, b11, b22, b12] = model.coded
  const none = { kind: 'none' as const, x: NaN, y: NaN, z: NaN }
  if (model.kind !== 'quadratic') return none
  const sol = solveLinear(
    [
      [2 * b11, b12],
      [b12, 2 * b22],
    ],
    [-b1, -b2],
  )
  if (!sol) return none
  const det = 4 * b11 * b22 - b12 * b12
  const kind: StationaryKind = det > 0 ? (b11 < 0 ? 'maximum' : 'minimum') : 'saddle'
  const x = model.center[0] + sol[0] * model.half[0]
  const y = model.center[1] + sol[1] * model.half[1]
  return { kind, x, y, z: model.predict(x, y) }
}

export type ContourGoal = 'max' | 'min' | 'target'

export interface ContourGrid {
  nx: number
  ny: number
  /** 列優先：values[j * nx + i] 是 (xs[i], ys[j]) 的預測值 */
  values: number[]
  xs: number[]
  ys: number[]
  min: number
  max: number
}

/** 在 [x0, x1] × [y0, y1] 上取 nx × ny 個格點的預測值 */
export function predictGrid(model: ContourModel, xDomain: [number, number], yDomain: [number, number], nx = 60, ny = 60): ContourGrid {
  const xs = Array.from({ length: nx }, (_, i) => xDomain[0] + ((xDomain[1] - xDomain[0]) * i) / (nx - 1))
  const ys = Array.from({ length: ny }, (_, j) => yDomain[0] + ((yDomain[1] - yDomain[0]) * j) / (ny - 1))
  const values = new Array<number>(nx * ny)
  let min = Infinity
  let max = -Infinity
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const v = model.predict(xs[i], ys[j])
      values[j * nx + i] = v
      if (v < min) min = v
      if (v > max) max = v
    }
  return { nx, ny, values, xs, ys, min, max }
}

/** 範圍內的最佳點（格點搜尋後在最佳格點附近再細搜一次） */
export function findOptimum(
  model: ContourModel,
  xDomain: [number, number],
  yDomain: [number, number],
  goal: ContourGoal = 'max',
  target = 0,
): { x: number; y: number; z: number } {
  const score = (z: number) => (goal === 'max' ? z : goal === 'min' ? -z : -Math.abs(z - target))
  const search = (xd: [number, number], yd: [number, number], n: number) => {
    let best = { x: xd[0], y: yd[0], z: model.predict(xd[0], yd[0]) }
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const x = xd[0] + ((xd[1] - xd[0]) * i) / (n - 1)
        const y = yd[0] + ((yd[1] - yd[0]) * j) / (n - 1)
        const z = model.predict(x, y)
        if (score(z) > score(best.z)) best = { x, y, z }
      }
    return best
  }
  const coarse = search(xDomain, yDomain, 61)
  const dx = (xDomain[1] - xDomain[0]) / 60
  const dy = (yDomain[1] - yDomain[0]) / 60
  const clampD = (v: number, d: [number, number]): number => Math.min(d[1], Math.max(d[0], v))
  return search([clampD(coarse.x - dx, xDomain), clampD(coarse.x + dx, xDomain)], [clampD(coarse.y - dy, yDomain), clampD(coarse.y + dy, yDomain)], 21)
}

/** 釘選點的預測值 */
export interface ContourPinRow {
  x: number
  y: number
  /** 預測值 */
  z: number
  /** 是否在規格內；沒有規格時為 null */
  inSpec: boolean | null
}

/** 算出各釘選點的預測值與是否在規格內 */
export function evaluateContourPins(
  model: { predict: (x: number, y: number) => number },
  pins: readonly { x: number; y: number }[],
  spec?: { lower?: number | null; upper?: number | null } | null,
): ContourPinRow[] {
  const lo = spec?.lower
  const hi = spec?.upper
  const hasLo = lo !== null && lo !== undefined && Number.isFinite(lo)
  const hasHi = hi !== null && hi !== undefined && Number.isFinite(hi)
  return pins.map((p) => {
    const z = model.predict(p.x, p.y)
    const inSpec = (hasLo || hasHi) && Number.isFinite(z) ? !(hasLo && z < (lo as number)) && !(hasHi && z > (hi as number)) : null
    return { x: p.x, y: p.y, z, inSpec }
  })
}
