/**
 * 設備可靠度：由故障紀錄算出 MTBF、MTTR、可用度，並依目標值分成四個象限。
 *
 * - 觀察期間 T（小時）內，與期間重疊的故障停機時間合併後加總為停機時間（重疊的紀錄不重複計算）
 * - 故障次數 = 期間內開始的故障筆數
 * - MTBF（平均故障間隔）= 運轉時間 ÷ 故障次數；MTTR（平均修復時間）= 停機時間 ÷ 故障次數
 * - 可用度 = 運轉時間 ÷ T（也等於 MTBF ÷ (MTBF + MTTR)）
 * - 象限（以目標值或中位數為界）：
 *     good           少壞、好修
 *     reliability    常壞但好修 → 可靠度問題（預防保養、根因分析）
 *     maintainability 少壞但難修 → 維修性問題（備品、技能、維修手冊）
 *     critical       常壞又難修 → 優先處理
 */

export interface FailureEvent {
  equipment: string
  /** 故障開始（ISO 字串或毫秒） */
  start: string | number
  /** 修復完成（ISO 字串或毫秒） */
  end: string | number
}

export interface ReliabilityStat {
  equipment: string
  failures: number
  /** 停機小時 */
  downtime: number
  /** 運轉小時 */
  uptime: number
  /** 小時；沒有故障時為 null */
  mtbf: number | null
  mttr: number | null
  /** 0–1；觀察期間為 0 時為 null */
  availability: number | null
}

export type ReliabilityQuadrant = 'good' | 'reliability' | 'maintainability' | 'critical'

const HOUR = 3_600_000
const toMs = (v: string | number) => (typeof v === 'number' ? v : Date.parse(v))

/** 合併重疊區間後的總長度 */
function unionLength(ranges: [number, number][]): number {
  const sorted = ranges.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0])
  let total = 0
  let cur: [number, number] | null = null
  for (const r of sorted) {
    if (!cur || r[0] > cur[1]) {
      if (cur) total += cur[1] - cur[0]
      cur = [r[0], r[1]]
    } else cur[1] = Math.max(cur[1], r[1])
  }
  if (cur) total += cur[1] - cur[0]
  return total
}

/**
 * 各設備在 [start, end) 期間的可靠度統計。
 * equipments 給了時，沒有故障的設備也列出來（mtbf / mttr 為 null）；順序依 equipments，其餘依第一次出現。
 */
export function reliabilityStats(events: FailureEvent[], start: string | number, end: string | number, equipments: string[] = []): ReliabilityStat[] {
  const s = toMs(start)
  const e = toMs(end)
  const T = Number.isFinite(s) && Number.isFinite(e) && e > s ? (e - s) / HOUR : 0
  const valid = events
    .map((ev) => ({ equipment: ev.equipment, a: toMs(ev.start), b: toMs(ev.end) }))
    .filter((ev) => Number.isFinite(ev.a) && Number.isFinite(ev.b) && ev.b >= ev.a)
  const names = [...equipments]
  for (const ev of valid) if (!names.includes(ev.equipment)) names.push(ev.equipment)
  return names.map((name) => {
    const mine = valid.filter((ev) => ev.equipment === name)
    const failures = T > 0 ? mine.filter((ev) => ev.a >= s && ev.a < e).length : 0
    const downtime = T > 0 ? unionLength(mine.map((ev) => [Math.max(ev.a, s), Math.min(ev.b, e)])) / HOUR : 0
    const uptime = Math.max(0, T - downtime)
    return {
      equipment: name,
      failures,
      downtime,
      uptime,
      mtbf: failures ? uptime / failures : null,
      mttr: failures ? downtime / failures : null,
      availability: T > 0 ? uptime / T : null,
    }
  })
}

export function median(values: number[]): number | null {
  const v = values.filter((x) => Number.isFinite(x)).sort((a, b) => a - b)
  if (!v.length) return null
  const m = Math.floor(v.length / 2)
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2
}

/** 象限界線：有給目標值就用，否則用有故障設備的中位數 */
export function quadrantTargets(stats: ReliabilityStat[], targets: { mtbf?: number; mttr?: number } = {}): { mtbf: number | null; mttr: number | null } {
  const failed = stats.filter((s) => s.mtbf !== null)
  return {
    mtbf: targets.mtbf ?? median(failed.map((s) => s.mtbf as number)),
    mttr: targets.mttr ?? median(failed.map((s) => s.mttr as number)),
  }
}

/** MTBF 低於界線算常壞、MTTR 高於界線算難修（剛好等於界線算好） */
export function reliabilityQuadrant(stat: ReliabilityStat, targets: { mtbf: number | null; mttr: number | null }): ReliabilityQuadrant | null {
  if (stat.mtbf === null || stat.mttr === null || targets.mtbf === null || targets.mttr === null) return null
  const often = stat.mtbf < targets.mtbf
  const slow = stat.mttr > targets.mttr
  if (often && slow) return 'critical'
  if (often) return 'reliability'
  if (slow) return 'maintainability'
  return 'good'
}

export interface ReliabilityPeriod {
  label: string
  start: string | number
  end: string | number
}

/** 某台設備在各期間的統計（看改善軌跡） */
export function reliabilityTrail(events: FailureEvent[], equipment: string, periods: ReliabilityPeriod[]): (ReliabilityStat & { label: string })[] {
  return periods.map((p) => ({ ...reliabilityStats(events, p.start, p.end, [equipment]).find((s) => s.equipment === equipment)!, label: p.label }))
}

/** 某個象限的設備，依停機時間由多到少 */
export function quadrantMembers(stats: readonly ReliabilityStat[], targets: { mtbf: number | null; mttr: number | null }, quadrant: ReliabilityQuadrant): ReliabilityStat[] {
  return stats.filter((s) => reliabilityQuadrant(s, targets) === quadrant).sort((a, b) => b.downtime - a.downtime)
}

/** 拖曳界線時取兩位有效數字（非正數或非有限值為 0） */
export function niceTarget(v: number): number {
  if (!Number.isFinite(v) || v <= 0) return 0
  return Number(v.toPrecision(2))
}
