/**
 * radialBar —— 環形長條圖（RadialBarChart）的計算
 *
 * 每個項目一圈，從起始角度沿圓周畫到「數值 / 最大值」的位置；可再標一個目標刻度。
 * 適合看板上「各線今日達成率」這種少量（3～8 項）、要一眼看完成度的情境。
 */

export interface RadialBarDatum {
  name: string
  value: number | null | undefined
  /** 目標值（畫成刻度、並決定狀態色） */
  target?: number | null
  color?: string
}

export type RadialBarStatus = 'good' | 'warning' | 'critical' | 'none'

export interface RadialBarItem {
  /** 在原始資料中的位置 */
  index: number
  name: string
  value: number
  target: number | null
  /** value / target（沒有目標時為 null） */
  ratio: number | null
  status: RadialBarStatus
  color?: string
}

export interface RadialBarOptions {
  /** 達成率（value / target）低於這個值算 critical，介於這個值與 1 之間算 warning */
  warnRatio?: number
  /** 排序：desc 由大到小（最大的在最外圈）、none 照資料順序 */
  sort?: 'desc' | 'none'
}

/** 達成狀態：沒有目標時為 none */
export function radialStatus(value: number, target: number | null, warnRatio = 0.9): RadialBarStatus {
  if (target === null || !(target > 0)) return 'none'
  const r = value / target
  if (r >= 1) return 'good'
  return r >= warnRatio ? 'warning' : 'critical'
}

/** 整理資料：略過非數值；負值當 0 */
export function radialItems(data: readonly RadialBarDatum[], o: RadialBarOptions = {}): RadialBarItem[] {
  const warn = o.warnRatio ?? 0.9
  const out: RadialBarItem[] = []
  data.forEach((d, index) => {
    if (d.value === null || d.value === undefined) return
    const v = Number(d.value)
    if (!Number.isFinite(v)) return
    const value = Math.max(0, v)
    const t = d.target === null || d.target === undefined ? null : Number(d.target)
    const target = t !== null && Number.isFinite(t) && t > 0 ? t : null
    out.push({
      index,
      name: String(d.name ?? ''),
      value,
      target,
      ratio: target === null ? null : value / target,
      status: radialStatus(value, target, warn),
      color: d.color,
    })
  })
  if (o.sort === 'desc') out.sort((a, b) => b.value - a.value || a.index - b.index)
  return out
}

/** 刻度最大值：指定時用指定；否則取數值與目標的最大值（全部 ≤ 100 且有百分比語意時呼叫端可傳 100） */
export function radialMax(items: readonly RadialBarItem[], max?: number | null): number {
  if (max !== null && max !== undefined && max > 0) return max
  let m = 0
  for (const it of items) m = Math.max(m, it.value, it.target ?? 0)
  return m > 0 ? m : 1
}

export interface RingGeometry {
  inner: number
  outer: number
}

/**
 * 每一圈的內外半徑：第 0 項在最外圈
 * @param radius 外半徑
 * @param innerRatio 最內圈的內半徑佔外半徑的比例（中央留給總結文字）
 * @param gap 圈與圈之間的間隔（px）
 */
export function ringLayout(count: number, radius: number, innerRatio = 0.35, gap = 4): RingGeometry[] {
  if (count <= 0 || radius <= 0) return []
  const inner0 = radius * Math.min(0.9, Math.max(0, innerRatio))
  const band = Math.max(1, (radius - inner0 - gap * (count - 1)) / count)
  return Array.from({ length: count }, (_, i) => {
    const outer = radius - i * (band + gap)
    return { inner: Math.max(0, outer - band), outer }
  })
}

/** 數值 → 角度（弧度，0 在 12 點鐘、順時針為正） */
export function valueAngle(value: number, max: number, start: number, sweep: number): number {
  const f = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0
  return start + f * sweep
}

/** 達成摘要：有目標的項目中達標幾個、平均達成率 */
export function radialSummary(items: readonly RadialBarItem[]): { withTarget: number; met: number; meanRatio: number | null } {
  const t = items.filter((it) => it.ratio !== null)
  const met = t.filter((it) => (it.ratio ?? 0) >= 1).length
  return { withTarget: t.length, met, meanRatio: t.length ? t.reduce((a, it) => a + (it.ratio ?? 0), 0) / t.length : null }
}
