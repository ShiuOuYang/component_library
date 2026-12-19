/**
 * 濾網壓差：以「乾淨時的初始壓差」到「更換壓差」為 0～100% 負載，
 * 用本次換新後的讀值做最小平方法線性迴歸推估何時達到更換壓差；壓差突然大幅下降可能是濾網破損或旁通。
 */

export interface FilterUnit {
  id: string
  name: string
  location?: string
  /** 乾淨濾網的初始壓差 Pa */
  initialDp: number
  /** 建議更換壓差 Pa */
  finalDp: number
  /** 目前這組濾網的安裝時間 ms（沒有更換紀錄時使用） */
  installedAt?: number
}

export interface DpReading {
  id: string
  filterId: string
  at: number
  /** 壓差 Pa */
  dp: number
  /** 這筆是更換新濾網後的第一筆讀值 */
  replaced?: boolean
  by?: string
}

export type FilterDpState = 'none' | 'ok' | 'watch' | 'change' | 'drop'

export interface FilterDpStatus {
  filter: FilterUnit
  /** 本次換新後的讀值，依時間排序 */
  readings: DpReading[]
  latest?: DpReading
  /** 負載百分比（四捨五入到整數，可超過 100） */
  load: number | null
  state: FilterDpState
  /** 每天上升 Pa（四捨五入到 0.1） */
  slope: number | null
  /** 推估達到更換壓差的時間 */
  dueAt: number | null
  installedAt?: number
}

/** 負載百分比 */
export function filterLoadPct(f: Pick<FilterUnit, 'initialDp' | 'finalDp'>, dp: number): number {
  const span = f.finalDp - f.initialDp
  if (span <= 0) return dp >= f.finalDp ? 100 : 0
  return Math.max(0, Math.round(((dp - f.initialDp) / span) * 100))
}

/** 最小平方法：回傳 [每毫秒斜率, 截距]；少於兩點或時間相同回傳 null */
function regress(points: readonly { at: number; dp: number }[]): [number, number] | null {
  if (points.length < 2) return null
  const n = points.length
  const mx = points.reduce((s, p) => s + p.at, 0) / n
  const my = points.reduce((s, p) => s + p.dp, 0) / n
  let sxx = 0
  let sxy = 0
  for (const p of points) {
    sxx += (p.at - mx) ** 2
    sxy += (p.at - mx) * (p.dp - my)
  }
  if (sxx === 0) return null
  const m = sxy / sxx
  return [m, my - m * mx]
}

/** 推估：斜率 Pa/天與達到更換壓差的時間；不上升時 dueAt 為 null */
export function filterForecast(f: Pick<FilterUnit, 'finalDp'>, readings: readonly { at: number; dp: number }[]): { slope: number | null; dueAt: number | null } {
  const r = regress(readings)
  if (!r) return { slope: null, dueAt: null }
  const [m, b] = r
  const slope = Math.round(m * 86_400_000 * 10) / 10
  if (m <= 0) return { slope, dueAt: null }
  const last = readings[readings.length - 1]
  if (last.dp >= f.finalDp) return { slope, dueAt: last.at }
  return { slope, dueAt: Math.max(last.at, Math.round((f.finalDp - b) / m)) }
}

/** 每組濾網的狀態 */
export function filterDpStatus(
  filters: readonly FilterUnit[],
  readings: readonly DpReading[],
  opts: { watchPct?: number; dropPct?: number } = {},
): FilterDpStatus[] {
  const watchPct = opts.watchPct ?? 75
  const dropPct = opts.dropPct ?? 30
  return filters.map((f) => {
    const all = readings.filter((r) => r.filterId === f.id).sort((a, b) => a.at - b.at)
    let start = 0
    for (let i = 0; i < all.length; i++) if (all[i].replaced) start = i
    const installedAt = all[start]?.replaced ? all[start].at : f.installedAt
    const cur = all.slice(start).filter((r) => installedAt === undefined || r.at >= installedAt)
    const latest = cur[cur.length - 1]
    if (!latest) return { filter: f, readings: cur, load: null, state: 'none' as const, slope: null, dueAt: null, installedAt }
    const load = filterLoadPct(f, latest.dp)
    const { slope, dueAt } = filterForecast(f, cur)
    const prev = cur[cur.length - 2]
    const dropped = prev !== undefined && prev.dp - latest.dp > ((f.finalDp - f.initialDp) * dropPct) / 100
    const state: FilterDpState = dropped ? 'drop' : load >= 100 ? 'change' : load >= watchPct ? 'watch' : 'ok'
    return { filter: f, readings: cur, latest, load, state, slope, dueAt, installedAt }
  })
}

export type FilterDpRejectKind = 'noFilter' | 'noReading'

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個讀值編號：DP-年月日-流水號 */
export function nextDpReadingId(readings: readonly DpReading[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `DP-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const r of readings) if (r.id.startsWith(prefix)) n = Math.max(n, Number(r.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
