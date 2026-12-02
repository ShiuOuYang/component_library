/**
 * 量具校驗：到期狀態、下次到期日，以及校驗超差時的影響評估。
 *
 * - 下次到期 = 上次校驗日 + 校驗週期（天）
 * - 狀態：停用；從未校驗；逾期（已過到期日）；即將到期（到期日在 dueSoonDays 天內）；正常
 * - 影響評估：某次校驗的 as-found（校驗前的狀態）超差，代表從「上一次合格的校驗」到這一次之間，
 *   用這支量具量過的東西都可能量錯，要列出來重新評估
 *
 * 日期一律是 'YYYY-MM-DD' 字串（以 UTC 日計算天數，避免時區造成差一天）。
 */

export type CalVerdict = 'pass' | 'fail'

export interface CalResult {
  /** 校驗日 YYYY-MM-DD */
  date: string
  /** 校驗前的狀態（as-found） */
  asFound: CalVerdict
  /** 調整後的狀態（as-left）；沒有調整時同 asFound */
  asLeft?: CalVerdict
  certNo?: string
  by?: string
  note?: string
}

export interface Gauge {
  id: string
  name: string
  type?: string
  /** 保管單位 */
  owner?: string
  /** 校驗週期（天） */
  interval: number
  /** 上次校驗日；沒給時用 results 最新一筆 */
  lastCal?: string
  /** 校驗紀錄（最新的在前面） */
  results?: CalResult[]
  /** 停用（報廢、送修中） */
  retired?: boolean
}

export interface GaugeUsage {
  gaugeId: string
  /** 批號 / 工單 */
  lot: string
  /** 使用日 YYYY-MM-DD */
  date: string
  part?: string
  station?: string
}

export type CalStatus = 'overdue' | 'due' | 'ok' | 'never' | 'retired'

const DAY = 86_400_000
const ISO = /^\d{4}-\d{2}-\d{2}$/

/** 'YYYY-MM-DD' → UTC 毫秒；格式不對時 NaN */
export function dayValue(date: string | undefined): number {
  if (!date || !ISO.test(date)) return Number.NaN
  return Date.parse(`${date}T00:00:00Z`)
}

export function addDays(date: string, days: number): string {
  return new Date(dayValue(date) + days * DAY).toISOString().slice(0, 10)
}

export function lastCalDate(g: Gauge): string | null {
  const d = g.lastCal ?? g.results?.[0]?.date
  return d && ISO.test(d) ? d : null
}

export function nextDue(g: Gauge): string | null {
  const last = lastCalDate(g)
  if (!last || !(g.interval > 0)) return null
  return addDays(last, g.interval)
}

/** 距離到期還有幾天（負數是逾期幾天）；沒有到期日時為 null */
export function daysUntilDue(g: Gauge, today: string): number | null {
  const due = nextDue(g)
  const t = dayValue(today)
  if (!due || Number.isNaN(t)) return null
  return Math.round((dayValue(due) - t) / DAY)
}

export function calibrationStatus(g: Gauge, today: string, dueSoonDays = 30): CalStatus {
  if (g.retired) return 'retired'
  const d = daysUntilDue(g, today)
  if (d === null) return 'never'
  if (d < 0) return 'overdue'
  if (d <= dueSoonDays) return 'due'
  return 'ok'
}

const STATUS_ORDER: Record<CalStatus, number> = { overdue: 0, never: 1, due: 2, ok: 3, retired: 4 }

/** 依急迫程度排序：逾期、從未校驗、即將到期、正常、停用；同狀態依剩餘天數、編號 */
export function sortGauges(gauges: Gauge[], today: string, dueSoonDays = 30): Gauge[] {
  const collator = new Intl.Collator(undefined, { numeric: true })
  return [...gauges].sort((a, b) => {
    const s = STATUS_ORDER[calibrationStatus(a, today, dueSoonDays)] - STATUS_ORDER[calibrationStatus(b, today, dueSoonDays)]
    if (s) return s
    const da = daysUntilDue(a, today) ?? 0
    const db = daysUntilDue(b, today) ?? 0
    return da - db || collator.compare(a.id, b.id)
  })
}

export function calibrationSummary(gauges: Gauge[], today: string, dueSoonDays = 30): Record<CalStatus, number> {
  const out: Record<CalStatus, number> = { overdue: 0, due: 0, ok: 0, never: 0, retired: 0 }
  for (const g of gauges) out[calibrationStatus(g, today, dueSoonDays)]++
  return out
}

export interface CalImpact {
  /** 超差的那一次校驗 */
  result: CalResult
  /** 影響期間的起點（上一次合格校驗日，不含）；沒有合格紀錄時為 null（之前全部） */
  since: string | null
  /** 影響期間的終點（這次校驗日，含） */
  until: string
  /** 期間內用這支量具的紀錄（依日期排序） */
  usage: GaugeUsage[]
}

/**
 * 每一筆 as-found 超差的校驗，列出影響期間與期間內的使用紀錄。
 * 期間 = (上一次 as-left 合格的校驗日, 這次校驗日]。
 */
export function impactedLots(g: Gauge, usage: GaugeUsage[]): CalImpact[] {
  const results = [...(g.results ?? [])].filter((r) => ISO.test(r.date)).sort((a, b) => dayValue(b.date) - dayValue(a.date))
  const mine = usage.filter((u) => u.gaugeId === g.id && ISO.test(u.date))
  const out: CalImpact[] = []
  results.forEach((r, i) => {
    if (r.asFound !== 'fail') return
    const prevGood = results.slice(i + 1).find((p) => (p.asLeft ?? p.asFound) === 'pass')
    const from = prevGood ? dayValue(prevGood.date) : Number.NEGATIVE_INFINITY
    const to = dayValue(r.date)
    out.push({
      result: r,
      since: prevGood?.date ?? null,
      until: r.date,
      usage: mine.filter((u) => dayValue(u.date) > from && dayValue(u.date) <= to).sort((a, b) => dayValue(a.date) - dayValue(b.date)),
    })
  })
  return out
}

/** 登錄一筆校驗結果（最新的在前面），更新上次校驗日（不改原物件） */
export function recordCalibration(g: Gauge, result: CalResult): Gauge {
  return { ...g, lastCal: result.date, results: [result, ...(g.results ?? [])] }
}
