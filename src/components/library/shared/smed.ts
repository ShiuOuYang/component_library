/**
 * 快速換模（SMED）分析：把換模步驟分成內部作業（必須停機）與外部作業（可在運轉中做），
 * 標記可改為外部作業的內部步驟，算出改善後的停機時間與是否達到單分鐘換模目標。
 */

export type SmedType = 'internal' | 'external'

export interface SmedStep {
  id: string
  name: string
  /** 秒 */
  seconds: number
  type: SmedType
  /** 內部作業可改為外部作業 */
  convertible?: boolean
}

export interface SmedSummary {
  total: number
  internal: number
  external: number
  /** 可外部化的內部作業秒數 */
  convertible: number
  /** 改善後停機秒數 */
  after: number
  /** 停機時間縮減比例 0–1 */
  reduction: number
  count: number
}

export function smedSummary(steps: readonly SmedStep[]): SmedSummary {
  let internal = 0
  let external = 0
  let convertible = 0
  for (const s of steps) {
    if (s.type === 'internal') {
      internal += s.seconds
      if (s.convertible) convertible += s.seconds
    } else external += s.seconds
  }
  const after = internal - convertible
  return { total: internal + external, internal, external, convertible, after, reduction: internal ? convertible / internal : 0, count: steps.length }
}

/** 內部作業依時間由長到短，找出最值得改善的步驟 */
export function smedTopInternal(steps: readonly SmedStep[], n = 3): SmedStep[] {
  return steps
    .filter((s) => s.type === 'internal' && !s.convertible)
    .slice()
    .sort((a, b) => b.seconds - a.seconds)
    .slice(0, n)
}

/** 秒數顯示 m:ss（超過一小時 h:mm:ss） */
export function smedClock(sec: number): string {
  const s = Math.max(0, Math.round(sec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const pad = (n: number) => String(n).padStart(2, '0')
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`
}

export function nextSmedId(steps: readonly SmedStep[]): string {
  let n = 0
  for (const s of steps) {
    const m = /^S(\d+)$/.exec(s.id)
    if (m) n = Math.max(n, Number(m[1]))
  }
  return `S${n + 1}`
}

export type SmedRejectKind = 'noName' | 'badTime' | 'notFound'
