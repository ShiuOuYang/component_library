/**
 * patrolRoute - 巡邏打點（ChptPatrolRoute 使用，也可在後端做同樣的檢查）
 *
 * 巡邏路線上的檢查點各貼一張標籤（條碼或 NFC）。巡邏時依序掃描，
 * 每一點記錄正常或異常（異常要寫說明），最後列出漏掉的點與異常。
 */

export interface PatrolCheckpoint {
  id: string
  name: string
  /** 區域 */
  area?: string
  /** 這一點要看什麼 */
  hint?: string
}

export interface PatrolHit {
  checkpoint: string
  at: number
  ok: boolean
  /** 異常說明 */
  remark?: string
  by?: string
}

export type PatrolPointState = 'done' | 'abnormal' | 'next' | 'pending' | 'skipped'

export interface PatrolProgress {
  done: number
  total: number
  abnormal: number
  /** 下一個要掃的點（依序模式：路線順序上第一個還沒掃的點） */
  next: PatrolCheckpoint | null
  /** 在已掃的點之前、卻沒有掃到的點 */
  skipped: PatrolCheckpoint[]
  complete: boolean
}

export interface PatrolResult {
  hits: PatrolHit[]
  missing: PatrolCheckpoint[]
  abnormal: PatrolHit[]
  /** 第一點到最後一點的分鐘數 */
  minutes: number
}

export type PatrolRejectKind = 'unknown' | 'duplicate' | 'outOfOrder'

const norm = (s: string): string => s.trim().toUpperCase()

/** 依代碼找檢查點（不分大小寫） */
export function findCheckpoint(points: readonly PatrolCheckpoint[], code: string): PatrolCheckpoint | null {
  const key = norm(code)
  return points.find((p) => norm(p.id) === key) ?? null
}

function hitOf(hits: readonly PatrolHit[], point: PatrolCheckpoint): PatrolHit | undefined {
  return hits.find((h) => norm(h.checkpoint) === norm(point.id))
}

/** 每一點的狀態 */
export function patrolPointStates(points: readonly PatrolCheckpoint[], hits: readonly PatrolHit[]): PatrolPointState[] {
  const lastIndex = points.reduce((n, p, i) => (hitOf(hits, p) ? i : n), -1)
  let nextGiven = false
  return points.map((p, i) => {
    const h = hitOf(hits, p)
    if (h) return h.ok ? 'done' : 'abnormal'
    if (i < lastIndex) return 'skipped'
    if (!nextGiven) {
      nextGiven = true
      return 'next'
    }
    return 'pending'
  })
}

/** 巡邏進度 */
export function patrolProgress(points: readonly PatrolCheckpoint[], hits: readonly PatrolHit[]): PatrolProgress {
  const states = patrolPointStates(points, hits)
  const done = states.filter((s) => s === 'done' || s === 'abnormal').length
  const nextIndex = states.indexOf('next')
  return {
    done,
    total: points.length,
    abnormal: states.filter((s) => s === 'abnormal').length,
    next: nextIndex >= 0 ? points[nextIndex] : null,
    skipped: points.filter((_, i) => states[i] === 'skipped'),
    complete: points.length > 0 && done === points.length,
  }
}

/** 掃描前的檢查；ordered 時只能掃下一點 */
export function checkPatrolHit(points: readonly PatrolCheckpoint[], hits: readonly PatrolHit[], code: string, ordered = true): PatrolRejectKind | null {
  const point = findCheckpoint(points, code)
  if (!point) return 'unknown'
  if (hitOf(hits, point)) return 'duplicate'
  if (ordered && patrolProgress(points, hits).next !== point) return 'outOfOrder'
  return null
}

/** 巡邏結果：漏掉的點、異常、花了幾分鐘 */
export function patrolResult(points: readonly PatrolCheckpoint[], hits: readonly PatrolHit[]): PatrolResult {
  const times = hits.map((h) => h.at)
  return {
    hits: [...hits],
    missing: points.filter((p) => !hitOf(hits, p)),
    abnormal: hits.filter((h) => !h.ok),
    minutes: times.length > 1 ? Math.round((Math.max(...times) - Math.min(...times)) / 60_000) : 0,
  }
}
