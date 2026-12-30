/**
 * signInSheet - 訓練／會議簽到（ChptSignInSheet 使用，也可在後端做同樣的計算）
 *
 * 依應到名單刷卡簽到：開始時間加寬限分鐘之後才到的算遲到；
 * 不在名單上的人可以列為名單外（臨時參加），出席率只算名單內的人。
 */

export interface Attendee {
  /** 工號 / 卡號 */
  id: string
  name: string
  /** 部門 */
  dept?: string
}

export interface SignInRecord {
  id: string
  name: string
  /** 簽到時間（epoch 毫秒） */
  at: number
  late?: boolean
  /** 不在應到名單上 */
  walkIn?: boolean
  /** 代簽（由主持人手動點選） */
  manual?: boolean
}

export type SignInRejectKind = 'duplicate' | 'notOnRoster'

export interface SignInStatus {
  /** 名單內已到 */
  present: number
  late: number
  /** 名單外 */
  walkIns: number
  absent: Attendee[]
  /** 應到人數 */
  expected: number
  /** 出席率（0 ~ 1） */
  rate: number
}

const norm = (s: string): string => s.trim().toUpperCase()

/** 依工號找人（不分大小寫） */
export function findAttendee(roster: readonly Attendee[], id: string): Attendee | null {
  const key = norm(id)
  return roster.find((a) => norm(a.id) === key) ?? null
}

/** 是否遲到：超過開始時間加寬限分鐘 */
export function isLate(at: number, startAt: number, graceMinutes = 0): boolean {
  return at > startAt + graceMinutes * 60_000
}

/** 簽到前的檢查 */
export function checkSignIn(roster: readonly Attendee[], records: readonly SignInRecord[], id: string, allowWalkIn = true): SignInRejectKind | null {
  const key = norm(id)
  if (records.some((r) => norm(r.id) === key)) return 'duplicate'
  if (!allowWalkIn && !findAttendee(roster, id)) return 'notOnRoster'
  return null
}

/** 出席統計 */
export function signInStatus(roster: readonly Attendee[], records: readonly SignInRecord[]): SignInStatus {
  // ✅ 先各排好一份：每一筆都從頭找一次名單的話，兩千人要比幾百萬次
  const signed = new Set(records.map((r) => norm(r.id)))
  const expected = new Set(roster.map((a) => norm(a.id)))
  const onRoster = records.filter((r) => expected.has(norm(r.id)))
  const absent = roster.filter((a) => !signed.has(norm(a.id)))
  const present = roster.length - absent.length
  return {
    present,
    late: onRoster.filter((r) => r.late).length,
    walkIns: records.length - onRoster.length,
    absent,
    expected: roster.length,
    rate: roster.length ? present / roster.length : 0,
  }
}
