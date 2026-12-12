/**
 * forkliftCheck - 堆高機班前點檢（ChptForkliftCheck 使用，也可在後端做同樣的檢查）
 *
 * 每班開車前掃車號、抄小時表、逐項點檢。關鍵項目（煞車、喇叭、貨叉鏈條等）
 * 不合格就停用這台車，直到維修放行；一般項目不合格可以使用，但要回報待修。
 */

export interface Forklift {
  id: string
  name: string
  /** 車型，例如 電動 2.5 噸 */
  model?: string
  /** 上次小時表 */
  hours?: number
  /** 小時表到這個數字要保養 */
  serviceAt?: number
  /** 停用中 */
  lockedOut?: boolean
  /** 停用原因 */
  lockReason?: string
}

export interface ForkliftCheckItem {
  id: string
  label: string
  /** 不合格就停用 */
  critical?: boolean
  /** 怎麼檢查 */
  hint?: string
}

export type ForkliftAnswer = 'ok' | 'ng'

export interface ForkliftInspection {
  forklift: string
  at: number
  hours: number
  answers: Record<string, ForkliftAnswer>
  /** 不合格的項目 */
  failed: string[]
  /** 不合格的關鍵項目 */
  critical: string[]
  /** 沒有關鍵項目不合格，可以使用 */
  pass: boolean
  remark?: string
  by?: string
}

export interface ForkliftVerdict {
  answered: number
  total: number
  failed: string[]
  critical: string[]
  complete: boolean
  pass: boolean
}

export type ForkliftRejectKind = 'unknown' | 'lockedOut' | 'noHours' | 'hoursBackward' | 'incomplete' | 'needRemark'

const norm = (s: string): string => s.trim().toUpperCase()

/** 依車號找堆高機（不分大小寫） */
export function findForklift(fleet: readonly Forklift[], code: string): Forklift | null {
  const key = norm(code)
  return fleet.find((f) => norm(f.id) === key) ?? null
}

/** 點檢結果：答了幾項、哪些不合格、能不能用 */
export function forkliftVerdict(items: readonly ForkliftCheckItem[], answers: Readonly<Record<string, ForkliftAnswer>>): ForkliftVerdict {
  const failed = items.filter((i) => answers[i.id] === 'ng').map((i) => i.id)
  const critical = items.filter((i) => i.critical && answers[i.id] === 'ng').map((i) => i.id)
  const answered = items.filter((i) => answers[i.id] !== undefined).length
  const complete = items.length > 0 && answered === items.length
  return { answered, total: items.length, failed, critical, complete, pass: complete && critical.length === 0 }
}

/** 小時表到了保養點 */
export function forkliftServiceDue(forklift: Forklift, hours: number): boolean {
  return forklift.serviceAt !== undefined && hours >= forklift.serviceAt
}

/** 開始點檢前的檢查 */
export function checkForkliftStart(fleet: readonly Forklift[], code: string): ForkliftRejectKind | null {
  const f = findForklift(fleet, code)
  if (!f) return 'unknown'
  if (f.lockedOut) return 'lockedOut'
  return null
}

/** 送出前的檢查：小時表、全部項目都答了、有不合格要寫說明 */
export function checkForkliftSubmit(
  forklift: Forklift,
  items: readonly ForkliftCheckItem[],
  answers: Readonly<Record<string, ForkliftAnswer>>,
  hours: number | null | undefined,
  remark = '',
): ForkliftRejectKind | null {
  if (hours === null || hours === undefined || !Number.isFinite(hours) || hours < 0) return 'noHours'
  if (forklift.hours !== undefined && hours < forklift.hours) return 'hoursBackward'
  const v = forkliftVerdict(items, answers)
  if (!v.complete) return 'incomplete'
  if (v.failed.length && !remark.trim()) return 'needRemark'
  return null
}

/** 今天（同一天）這台車最後一次點檢 */
export function lastForkliftInspection(log: readonly ForkliftInspection[], forklift: Forklift, now = Date.now()): ForkliftInspection | null {
  const d = new Date(now)
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  let last: ForkliftInspection | null = null
  for (const x of log) {
    if (norm(x.forklift) !== norm(forklift.id) || x.at < start || x.at > now) continue
    if (!last || x.at >= last.at) last = x
  }
  return last
}
