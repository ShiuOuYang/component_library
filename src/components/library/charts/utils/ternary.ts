/**
 * 三元圖（ternary plot）計算
 *
 * 三個成分加起來是 100%（運轉 / 待機 / 停機、合金三元素、三種不良原因的佔比），
 * 每筆資料畫成等邊三角形裡的一點：越靠近某個頂點，該成分佔比越高。
 * 頂點 A 在上、B 在左下、C 在右下。
 */

export type TernaryAxis = 'a' | 'b' | 'c'

export interface TernaryShares {
  a: number
  b: number
  c: number
}

export interface TernaryPoint extends TernaryShares {
  /** 原始資料位置 */
  index: number
  key: string
  label: string
  group: string
  /** 原始數值（未換算成比例） */
  raw: TernaryShares
  total: number
  datum: Record<string, unknown>
}

export interface TernaryOptions {
  aField: string
  bField: string
  cField: string
  labelField?: string
  groupField?: string
  keyField?: string
  /** 隱藏的群組 */
  hidden?: readonly string[]
}

const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isFinite(n) ? n : NaN
}

/** 換算成佔比；有負數、非數字或合計為 0 時回傳 null */
export function ternaryNormalize(a: number, b: number, c: number): TernaryShares | null {
  if (![a, b, c].every((v) => Number.isFinite(v) && v >= 0)) return null
  const sum = a + b + c
  if (sum <= 0) return null
  return { a: a / sum, b: b / sum, c: c / sum }
}

/** 整理資料：無法換算的列略過；隱藏群組的點也略過 */
export function ternaryPoints(data: readonly Record<string, unknown>[], opts: TernaryOptions): TernaryPoint[] {
  const hidden = new Set(opts.hidden ?? [])
  const out: TernaryPoint[] = []
  data.forEach((d, index) => {
    const raw = { a: num(d[opts.aField]), b: num(d[opts.bField]), c: num(d[opts.cField]) }
    const s = ternaryNormalize(raw.a, raw.b, raw.c)
    if (!s) return
    const group = opts.groupField ? String(d[opts.groupField] ?? '') : ''
    if (hidden.has(group)) return
    const label = opts.labelField && d[opts.labelField] !== undefined && d[opts.labelField] !== null ? String(d[opts.labelField]) : String(index + 1)
    const key = opts.keyField && d[opts.keyField] !== undefined && d[opts.keyField] !== null ? String(d[opts.keyField]) : label
    out.push({ ...s, index, key, label, group, raw, total: raw.a + raw.b + raw.c, datum: d })
  })
  return out
}

/** 資料裡出現的群組（依出現順序） */
export function ternaryGroups(data: readonly Record<string, unknown>[], groupField: string | undefined): string[] {
  if (!groupField) return []
  const seen = new Set<string>()
  for (const d of data) seen.add(String(d[groupField] ?? ''))
  return [...seen]
}

/**
 * 佔比換算成座標（邊長 side 的等邊三角形，左上角為原點）
 * A = (side/2, 0)、B = (0, h)、C = (side, h)
 */
export function ternaryXY(s: TernaryShares, side: number): { x: number; y: number } {
  const h = (side * Math.sqrt(3)) / 2
  return { x: s.a * (side / 2) + s.c * side, y: (s.b + s.c) * h }
}

/**
 * 某個成分固定為 v 的格線，兩端點的佔比
 * 端點順序：第一個端點就是刻度所在的那條邊
 * a 的刻度在左邊（c = 0）、b 在底邊（a = 0）、c 在右邊（b = 0）
 */
export function ternaryGridLine(axis: TernaryAxis, v: number): [TernaryShares, TernaryShares] {
  const r = 1 - v
  if (axis === 'a') return [{ a: v, b: r, c: 0 }, { a: v, b: 0, c: r }]
  if (axis === 'b') return [{ a: 0, b: v, c: r }, { a: r, b: v, c: 0 }]
  return [{ a: r, b: 0, c: v }, { a: 0, b: r, c: v }]
}

/** 通過某點、沿著該成分的格線走到刻度邊的端點 */
export function ternaryGuideEnd(p: TernaryShares, axis: TernaryAxis): TernaryShares {
  return ternaryGridLine(axis, p[axis])[0]
}

/** 格線的值：0 與 1 之間、間距 step（不含 0 與 1） */
export function ternaryTicks(step: number): number[] {
  const s = Number.isFinite(step) && step > 0 && step < 1 ? step : 0.2
  const n = Math.round(1 / s)
  const out: number[] = []
  for (let i = 1; i < n; i++) out.push(Number((i * s).toFixed(6)))
  return out
}

/**
 * 區域：某個成分 ≥ min 的小三角形（靠近該成分的頂點）
 * 例如「運轉 ≥ 85%」就是靠近 A 頂點的小三角形
 */
export function ternaryZone(axis: TernaryAxis, min: number): TernaryShares[] {
  const m = Math.min(1, Math.max(0, min))
  const r = 1 - m
  if (axis === 'a') return [{ a: 1, b: 0, c: 0 }, { a: m, b: r, c: 0 }, { a: m, b: 0, c: r }]
  if (axis === 'b') return [{ a: 0, b: 1, c: 0 }, { a: 0, b: m, c: r }, { a: r, b: m, c: 0 }]
  return [{ a: 0, b: 0, c: 1 }, { a: r, b: 0, c: m }, { a: 0, b: r, c: m }]
}

/** 各群組的平均組成（各點佔比的平均）；沒有群組時算全部 */
export function ternaryMeans(points: readonly TernaryPoint[]): Array<TernaryShares & { group: string; count: number }> {
  const acc = new Map<string, { a: number; b: number; c: number; count: number }>()
  for (const p of points) {
    const m = acc.get(p.group) ?? { a: 0, b: 0, c: 0, count: 0 }
    m.a += p.a
    m.b += p.b
    m.c += p.c
    m.count++
    acc.set(p.group, m)
  }
  return [...acc].map(([group, m]) => ({ group, count: m.count, a: m.a / m.count, b: m.b / m.count, c: m.c / m.count }))
}

export type TernaryMove = 'up' | 'down' | 'left' | 'right' | 'first' | 'last'

/**
 * 鍵盤移動：方向鍵往該方向找最近的點（先找 45° 扇形內，偏離方向的距離加倍計分），找不到就留在原地
 * Home / End 跳到第一個 / 最後一個點
 */
export function ternaryStep(xy: ReadonlyArray<{ x: number; y: number }>, from: number, move: TernaryMove): number {
  const n = xy.length
  if (!n) return 0
  if (move === 'first') return 0
  if (move === 'last') return n - 1
  const o = xy[from]
  if (!o) return 0
  const dir = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[move]
  // 🔧 先找 45° 扇形內的點；扇形內沒有才放寬到整個半平面（避免按 ↓ 卻跳到幾乎同高的點）
  const pick = (cone: boolean): number => {
    let best = -1
    let bestScore = Infinity
    xy.forEach((p, i) => {
      if (i === from) return
      const dx = p.x - o.x
      const dy = p.y - o.y
      const along = dx * dir[0] + dy * dir[1]
      if (along <= 0.5) return
      const perp = Math.abs(dx * dir[1] - dy * dir[0])
      if (cone && perp > along) return
      const score = along + perp * 2
      if (score < bestScore) {
        bestScore = score
        best = i
      }
    })
    return best
  }
  const inCone = pick(true)
  if (inCone >= 0) return inCone
  const any = pick(false)
  return any >= 0 ? any : from
}
