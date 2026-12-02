/**
 * 保養計畫（ChptPmSchedule）的到期計算與達成率。
 *
 * 每個保養項目可以依時間（每 N 天）、依用量（每 N 次 / 小時 / 片），或兩者都設（先到者為準）。
 * 下一次到期從「最近一次完成」起算；還沒有紀錄時從 start / startUsage 起算。
 * 達成率：每一筆完成紀錄都對照它當時的到期日 / 到期用量，準時（含寬限天數）才算達成；
 * 目前已逾期還沒做的也算一次未達成。
 */
import { toTime } from '@/components/library/shared/time'

type Time = number | string | Date

export interface PmPlan {
  id: string
  /** 設備（依設備分組時的群組名稱） */
  equipment: string
  title: string
  /** 每幾天保養一次 */
  everyDays?: number
  /** 每多少用量保養一次（次數、運轉小時…） */
  everyUsage?: number
  /** 用量單位（顯示用） */
  usageUnit?: string
  /** 目前用量（計數器讀值） */
  currentUsage?: number
  /** 平均每天用量；有給時，只依用量的項目也能推估到期日顯示在月曆上 */
  usagePerDay?: number
  /** 沒有任何紀錄時的起算日 */
  start?: Time | null
  /** 沒有任何紀錄時的起算用量（預設 0） */
  startUsage?: number
  owner?: string
}

export type PmResult = 'ok' | 'issue'

export interface PmRecord {
  id: string
  planId: string
  /** 完成日期 */
  date: Time
  /** 完成時的用量讀值 */
  usage?: number | null
  by?: string
  note?: string
  /** 結果：正常 / 發現異常 */
  result?: PmResult
}

export type PmStatus = 'overdue' | 'due' | 'ok' | 'unscheduled'

export interface PmPlanState {
  plan: PmPlan
  /** 這個項目的紀錄（舊 → 新） */
  records: PmRecord[]
  last: PmRecord | null
  /** 下次到期日（依時間）；沒設定時間間隔或沒有起算日時為 null */
  nextDate: number | null
  /** 下次到期用量；沒設定用量間隔時為 null */
  nextUsage: number | null
  /** 距到期還有幾天（負數為逾期天數） */
  daysLeft: number | null
  /** 距到期還剩多少用量（負數為超過） */
  usageLeft: number | null
  /** 這個週期已用掉的比例（用量）；0 ~ 1 以上 */
  usageRatio: number | null
  status: PmStatus
}

export interface PmOptions {
  /** 幾天內到期算「即將到期」（預設 7） */
  dueSoonDays?: number
  /** 用量用掉多少比例算「即將到期」（預設 0.9） */
  dueSoonRatio?: number
}

export const DAY = 86_400_000

/** 'YYYY-MM-DD' 視為當地午夜（Date.parse 會當成 UTC） */
export function pmTime(v: Time | null | undefined): number | null {
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const [y, m, d] = v.split('-').map(Number)
    return new Date(y, m - 1, d).getTime()
  }
  return toTime(v ?? null)
}

export function startOfDay(ms: number): number {
  const d = new Date(ms)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

/** a 比 b 晚幾天（以當地日期計，不看時分） */
export function dayDiff(a: number, b: number): number {
  return Math.round((startOfDay(a) - startOfDay(b)) / DAY)
}

function addDays(ms: number, days: number): number {
  const d = new Date(ms)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, d.getHours(), d.getMinutes()).getTime()
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

export function recordsOf(plan: PmPlan, records: PmRecord[]): PmRecord[] {
  return records
    .filter((r) => r.planId === plan.id && pmTime(r.date) !== null)
    .sort((a, b) => pmTime(a.date)! - pmTime(b.date)!)
}

export function planState(plan: PmPlan, records: PmRecord[], now: number, opts: PmOptions = {}): PmPlanState {
  const dueSoonDays = opts.dueSoonDays ?? 7
  const dueSoonRatio = opts.dueSoonRatio ?? 0.9
  const recs = recordsOf(plan, records)
  const last = recs[recs.length - 1] ?? null
  const baseDate = last ? pmTime(last.date) : pmTime(plan.start)
  const baseUsage = last ? (isNum(last.usage) ? last.usage : null) : (plan.startUsage ?? 0)
  const nextDate = isNum(plan.everyDays) && plan.everyDays > 0 && baseDate !== null ? addDays(baseDate, plan.everyDays) : null
  const nextUsage = isNum(plan.everyUsage) && plan.everyUsage > 0 && baseUsage !== null ? baseUsage + plan.everyUsage : null
  const daysLeft = nextDate !== null ? dayDiff(nextDate, now) : null
  const usageLeft = nextUsage !== null && isNum(plan.currentUsage) ? nextUsage - plan.currentUsage : null
  const usageRatio = usageLeft !== null ? (plan.everyUsage! - usageLeft) / plan.everyUsage! : null

  let status: PmStatus = 'unscheduled'
  if (daysLeft !== null || usageLeft !== null) {
    if ((daysLeft !== null && daysLeft < 0) || (usageLeft !== null && usageLeft < 0)) status = 'overdue'
    else if ((daysLeft !== null && daysLeft <= dueSoonDays) || (usageRatio !== null && usageRatio >= dueSoonRatio)) status = 'due'
    else status = 'ok'
  }
  return { plan, records: recs, last, nextDate, nextUsage, daysLeft, usageLeft, usageRatio, status }
}

const STATUS_ORDER: Record<PmStatus, number> = { overdue: 0, due: 1, ok: 2, unscheduled: 3 }

/** 所有項目的狀態，依設備分組（設備依出現順序），組內逾期 → 即將到期 → 正常，再依剩餘天數 */
export function groupByEquipment(states: PmPlanState[]): { equipment: string; states: PmPlanState[] }[] {
  const map = new Map<string, PmPlanState[]>()
  for (const s of states) {
    if (!map.has(s.plan.equipment)) map.set(s.plan.equipment, [])
    map.get(s.plan.equipment)!.push(s)
  }
  const key = (s: PmPlanState) => Math.min(s.daysLeft ?? Infinity, s.usageRatio !== null ? (1 - s.usageRatio) * 100 : Infinity)
  return [...map].map(([equipment, list]) => ({
    equipment,
    states: [...list].sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || key(a) - key(b)),
  }))
}

export interface PmOccurrence {
  plan: PmPlan
  /** 當時的到期日 / 到期用量 */
  dueDate: number | null
  dueUsage: number | null
  /** 完成紀錄；目前逾期未做時為 null */
  record: PmRecord | null
  onTime: boolean
  /** 晚了幾天（準時為 0） */
  lateDays: number
}

export interface PmCompliance {
  total: number
  onTime: number
  late: number
  missed: number
  /** 達成率 0 ~ 1；沒有可評估的次數時為 null */
  rate: number | null
  occurrences: PmOccurrence[]
}

/**
 * 每一次保養對照當時的到期條件：完成日 ≤ 到期日 + 寬限天數，且（有用量讀值時）用量 ≤ 到期用量，才算準時。
 * 第一筆紀錄之前沒有起算日 / 起算用量時不評估。window 只看完成日（未做的看 now）落在範圍內的次數。
 */
export function pmCompliance(
  plans: PmPlan[],
  records: PmRecord[],
  now: number,
  window: { from?: Time | null; to?: Time | null } = {},
  toleranceDays = 0,
): PmCompliance {
  const from = pmTime(window.from) ?? -Infinity
  const to = pmTime(window.to) ?? Infinity
  const occurrences: PmOccurrence[] = []
  for (const plan of plans) {
    const hasDays = isNum(plan.everyDays) && plan.everyDays > 0
    const hasUsage = isNum(plan.everyUsage) && plan.everyUsage > 0
    if (!hasDays && !hasUsage) continue
    let prevDate = pmTime(plan.start)
    let prevUsage: number | null = plan.startUsage ?? 0
    for (const rec of recordsOf(plan, records)) {
      const d = pmTime(rec.date)!
      const dueDate = hasDays && prevDate !== null ? addDays(prevDate, plan.everyDays!) : null
      const dueUsage = hasUsage && prevUsage !== null ? prevUsage + plan.everyUsage! : null
      if (dueDate !== null || (dueUsage !== null && isNum(rec.usage))) {
        const lateDays = dueDate !== null ? Math.max(0, dayDiff(d, dueDate)) : 0
        const usageOk = dueUsage === null || !isNum(rec.usage) || rec.usage <= dueUsage
        occurrences.push({ plan, dueDate, dueUsage, record: rec, onTime: lateDays <= toleranceDays && usageOk, lateDays })
      }
      prevDate = d
      prevUsage = isNum(rec.usage) ? rec.usage : null
    }
    const st = planState(plan, records, now)
    if (st.status === 'overdue') {
      occurrences.push({ plan, dueDate: st.nextDate, dueUsage: st.nextUsage, record: null, onTime: false, lateDays: Math.max(0, -(st.daysLeft ?? 0)) })
    }
  }
  const inWin = occurrences.filter((o) => {
    const at = o.record ? pmTime(o.record.date)! : now
    return at >= from && at <= to
  })
  const onTime = inWin.filter((o) => o.onTime).length
  const missed = inWin.filter((o) => !o.record).length
  return {
    total: inWin.length,
    onTime,
    late: inWin.length - onTime - missed,
    missed,
    rate: inWin.length ? onTime / inWin.length : null,
    occurrences: inWin,
  }
}

export interface PmDue {
  plan: PmPlan
  date: number
  /** 由用量推估（usagePerDay）而非固定間隔 */
  estimated: boolean
}

/**
 * [from, to] 期間內預計的保養日：依時間的項目從下次到期日起每 everyDays 天一次；
 * 只依用量、且有 usagePerDay 的項目推估下一次（之後每 everyUsage / usagePerDay 天）。
 * 已逾期的下次到期日落在範圍內時也列出。
 */
export function projectDues(plans: PmPlan[], records: PmRecord[], now: number, from: number, to: number): PmDue[] {
  const out: PmDue[] = []
  for (const plan of plans) {
    const st = planState(plan, records, now)
    let first: number | null = st.nextDate
    let step = plan.everyDays ?? 0
    let estimated = false
    const est =
      st.usageLeft !== null && isNum(plan.usagePerDay) && plan.usagePerDay > 0
        ? addDays(startOfDay(now), Math.max(0, Math.ceil(st.usageLeft / plan.usagePerDay)))
        : null
    if (est !== null && (first === null || est < first)) {
      // 用量會比時間先到：以推估日為準；之後的週期取兩者較短的
      first = est
      estimated = true
      const usageStep = Math.ceil(plan.everyUsage! / plan.usagePerDay!)
      step = step > 0 ? Math.min(step, usageStep) : usageStep
    }
    if (first === null || !(step > 0)) continue
    let d = first
    for (let i = 0; d <= to && i < 500; i++) {
      if (d >= from) out.push({ plan, date: d, estimated })
      d = addDays(d, step)
    }
  }
  return out.sort((a, b) => a.date - b.date)
}

let seq = 0
export function pmRecordId(): string {
  seq += 1
  return `pm${Date.now().toString(36)}${seq.toString(36)}`
}

/** 'YYYY-MM-DD'（當地） */
export function dayKey(ms: number): string {
  const d = new Date(ms)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
