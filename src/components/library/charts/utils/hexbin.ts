/**
 * hexbin —— 六角形分格（HexbinChart 用）
 *
 * 點太多（上萬筆）時散佈圖會糊成一片、看不出哪裡最密。把平面切成大小一樣的六角形，
 * 數每一格有幾個點，用顏色深淺表示密度。六角形比正方形更接近圓，相鄰格的距離都一樣，
 * 看起來不會有方格那種橫豎條紋。
 *
 * 這裡的座標都是「畫面像素」（已經過比例尺換算），格子是尖頂朝上的排法：
 * 同一列相鄰兩格的中心距離 dx = √3·r，列與列的距離 dy = 1.5·r，奇數列往右錯開半格。
 */

export interface HexbinPixel {
  x: number
  y: number
}

export interface HexBin {
  /** `${i},${j}`：第 j 列第 i 格 */
  key: string
  i: number
  j: number
  /** 格子中心（像素） */
  cx: number
  cy: number
  /** 落在這一格的點在輸入陣列中的索引 */
  indices: number[]
  count: number
}

export type HexDirection = 'left' | 'right' | 'up' | 'down'

/** 格子的橫向、縱向間距 */
export function hexGeometry(r: number): { dx: number; dy: number } {
  return { dx: r * Math.sqrt(3), dy: r * 1.5 }
}

/** 格子中心 */
export function hexCenter(i: number, j: number, r: number): { x: number; y: number } {
  const { dx, dy } = hexGeometry(r)
  return { x: (i + (j & 1) / 2) * dx, y: j * dy }
}

/**
 * 某個像素落在哪一格
 * @description 先找最近的列與格，靠近列與列交界時再比較另一個候選格的中心距離
 */
export function hexBinOf(x: number, y: number, r: number): { i: number; j: number } {
  const { dx, dy } = hexGeometry(r)
  const py = y / dy
  let pj = Math.round(py)
  const px = x / dx - (pj & 1) / 2
  let pi = Math.round(px)
  const py1 = py - pj
  if (Math.abs(py1) * 3 > 1) {
    const px1 = px - pi
    const pi2 = pi + (px < pi ? -1 : 1) / 2
    const pj2 = pj + (py < pj ? -1 : 1)
    const px2 = px - pi2
    const py2 = py - pj2
    if (px1 * px1 + py1 * py1 > px2 * px2 + py2 * py2) {
      pi = pi2 + ((pj & 1) ? 1 : -1) / 2
      pj = pj2
    }
  }
  // 🔧 -0 與 0 用 Object.is 比較時不同（測試的 toEqual 也會分），統一成 0
  return { i: pi === 0 ? 0 : pi, j: pj === 0 ? 0 : pj }
}

/**
 * 把一群像素點分進六角格
 * @returns 有點的格子，依點數由多到少（同數依列、格排序，結果穩定）
 */
export function hexbinPixels(points: readonly HexbinPixel[], r: number): HexBin[] {
  const map = new Map<string, HexBin>()
  points.forEach((p, idx) => {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return
    const { i, j } = hexBinOf(p.x, p.y, r)
    const key = `${i},${j}`
    let b = map.get(key)
    if (!b) {
      const c = hexCenter(i, j, r)
      b = { key, i, j, cx: c.x, cy: c.y, indices: [], count: 0 }
      map.set(key, b)
    }
    b.indices.push(idx)
    b.count++
  })
  return [...map.values()].sort((a, b) => b.count - a.count || a.j - b.j || a.i - b.i)
}

/** 以 (0,0) 為中心的六角形路徑（尖頂朝上） */
export function hexPath(r: number): string {
  const pts: string[] = []
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 3) * k
    pts.push(`${(Math.sin(a) * r).toFixed(2)},${(-Math.cos(a) * r).toFixed(2)}`)
  }
  return `M${pts.join('L')}Z`
}

/** 點數範圍（沒有格子時 [0, 1]） */
export function hexCountExtent(bins: readonly HexBin[]): [number, number] {
  if (!bins.length) return [0, 1]
  let lo = Infinity
  let hi = -Infinity
  for (const b of bins) {
    if (b.count < lo) lo = b.count
    if (b.count > hi) hi = b.count
  }
  return [lo, hi]
}

/**
 * 鍵盤移動：從第 from 格往某個方向，找最近的格子
 * @description 只看該方向的格子；分數 = 主方向距離 + 2 × 側向偏移，偏得越多越不優先
 * @returns 新的索引；那個方向沒有格子時回傳 from
 */
export function hexStep(bins: readonly HexBin[], from: number, dir: HexDirection): number {
  const a = bins[from]
  if (!a) return bins.length ? 0 : -1
  let best = from
  let bestScore = Infinity
  bins.forEach((b, k) => {
    if (k === from) return
    const ddx = b.cx - a.cx
    const ddy = b.cy - a.cy
    const main = dir === 'right' ? ddx : dir === 'left' ? -ddx : dir === 'down' ? ddy : -ddy
    const side = dir === 'left' || dir === 'right' ? Math.abs(ddy) : Math.abs(ddx)
    if (main <= 0.5) return
    const score = main + 2 * side
    if (score < bestScore) {
      bestScore = score
      best = k
    }
  })
  return best
}

/** 一格裡的點在資料單位下的範圍與平均 */
export function hexbinSummary(values: readonly { x: number; y: number }[], indices: readonly number[]): { xRange: [number, number]; yRange: [number, number]; xMean: number; yMean: number } {
  let x0 = Infinity
  let x1 = -Infinity
  let y0 = Infinity
  let y1 = -Infinity
  let sx = 0
  let sy = 0
  let n = 0
  for (const k of indices) {
    const v = values[k]
    if (!v) continue
    if (v.x < x0) x0 = v.x
    if (v.x > x1) x1 = v.x
    if (v.y < y0) y0 = v.y
    if (v.y > y1) y1 = v.y
    sx += v.x
    sy += v.y
    n++
  }
  if (!n) return { xRange: [0, 0], yRange: [0, 0], xMean: 0, yMean: 0 }
  return { xRange: [x0, x1], yRange: [y0, y1], xMean: sx / n, yMean: sy / n }
}

export interface HexCore {
  bins: HexBin[]
  /** 這些格子裡的點數 */
  count: number
  /** 佔全部格子裡的點的比例（0～1），至少是要求的比例 */
  share: number
}

/**
 * 涵蓋指定比例的點，最少需要哪些格子
 * @description 從最密的格子開始加，加到超過 share 為止；圈出來的就是資料集中的地方（可能不只一塊）
 * @param bins 依點數由多到少（hexbinPixels 的結果）
 */
export function hexCore(bins: readonly HexBin[], share: number): HexCore | null {
  const total = bins.reduce((n, b) => n + b.count, 0)
  if (!total || !(share > 0)) return null
  const need = Math.min(1, share) * total
  const out: HexBin[] = []
  let count = 0
  for (const b of bins) {
    // 🔧 浮點誤差：0.55 × 20 會變成 11.000000000000002
    if (count >= need - 1e-9) break
    out.push(b)
    count += b.count
  }
  return { bins: out, count, share: count / total }
}

/** 一群格子的外框路徑：只畫隔壁不在這群裡的邊 */
export function hexOutline(bins: readonly HexBin[], r: number): string {
  const has = new Set(bins.map((b) => b.key))
  const corner = (b: HexBin, k: number) => {
    const a = (Math.PI / 3) * k
    return `${(b.cx + Math.sin(a) * r).toFixed(2)},${(b.cy - Math.cos(a) * r).toFixed(2)}`
  }
  let d = ''
  for (const b of bins) {
    // 奇數列往右錯開半格
    const o = b.j & 1
    const around = [
      [b.i + o, b.j - 1],
      [b.i + 1, b.j],
      [b.i + o, b.j + 1],
      [b.i + o - 1, b.j + 1],
      [b.i - 1, b.j],
      [b.i + o - 1, b.j - 1],
    ]
    around.forEach(([i, j], k) => {
      if (!has.has(`${i},${j}`)) d += `M${corner(b, k)}L${corner(b, k + 1)}`
    })
  }
  return d
}
