/**
 * 設備故障間隔：由停機紀錄算出期間內的故障次數、停機時間、MTBF、MTTR 與可用率。
 */

export interface MtbfEvent {
  id: string
  /** 設備 id */
  asset: string
  /** 停機時間 ms */
  downAt: number
  /** 復機時間 ms；未復機不給 */
  upAt?: number
  /** 故障原因 */
  cause: string
  by?: string
}

export interface MtbfStats {
  /** 期間內發生的故障次數 */
  failures: number
  /** 期間內已修復的次數 */
  repairs: number
  /** 期間內停機總時間 ms（跨期間的只算重疊部分） */
  downtime: number
  /** 期間內運轉總時間 ms */
  uptime: number
  /** 平均故障間隔 ms；沒有故障為 null */
  mtbf: number | null
  /** 平均修復時間 ms；沒有修復為 null */
  mttr: number | null
  /** 可用率 0–1 */
  availability: number
  /** 目前停機中的事件數 */
  open: number
}

/** 計算 [from, to) 期間的統計；assetCount 為納入的設備台數 */
export function mtbfStats(events: readonly MtbfEvent[], from: number, to: number, assetCount = 1): MtbfStats {
  const span = Math.max(0, to - from) * Math.max(1, assetCount)
  let failures = 0
  let repairs = 0
  let repairTime = 0
  let downtime = 0
  let open = 0
  for (const e of events) {
    const end = e.upAt ?? to
    if (e.upAt === undefined) open++
    const overlap = Math.min(end, to) - Math.max(e.downAt, from)
    if (overlap > 0) downtime += overlap
    if (e.downAt >= from && e.downAt < to) {
      failures++
      if (e.upAt !== undefined && e.upAt <= to) {
        repairs++
        repairTime += e.upAt - e.downAt
      }
    }
  }
  downtime = Math.min(downtime, span)
  const uptime = span - downtime
  return {
    failures,
    repairs,
    downtime,
    uptime,
    mtbf: failures ? uptime / failures : null,
    mttr: repairs ? repairTime / repairs : null,
    availability: span ? uptime / span : 1,
    open,
  }
}

/** 期間內最常見的故障原因，依次數再依停機時間排序 */
export function mtbfTopCauses(events: readonly MtbfEvent[], from: number, to: number, n = 3): { cause: string; count: number; downtime: number }[] {
  const map = new Map<string, { cause: string; count: number; downtime: number }>()
  for (const e of events) {
    if (e.downAt < from || e.downAt >= to) continue
    const k = e.cause.trim()
    const row = map.get(k) ?? { cause: k, count: 0, downtime: 0 }
    row.count++
    row.downtime += Math.max(0, Math.min(e.upAt ?? to, to) - e.downAt)
    map.set(k, row)
  }
  return [...map.values()].sort((a, b) => b.count - a.count || b.downtime - a.downtime).slice(0, n)
}

/** 毫秒轉小時（一位小數） */
export function mtbfHours(ms: number | null): string {
  return ms === null ? '—' : (ms / 3_600_000).toFixed(1)
}

/** 下一個故障編號 FL-YYMMDD-NNN */
export function nextFailureId(events: readonly { id: string }[], now = Date.now()): string {
  const d = new Date(now)
  const p = (n: number) => String(n).padStart(2, '0')
  const prefix = `FL-${p(d.getFullYear() % 100)}${p(d.getMonth() + 1)}${p(d.getDate())}-`
  const max = events.reduce((m, r) => (r.id.startsWith(prefix) ? Math.max(m, Number(r.id.slice(prefix.length)) || 0) : m), 0)
  return prefix + String(max + 1).padStart(3, '0')
}

export type MtbfRejectKind = 'noAsset' | 'noCause' | 'alreadyDown' | 'notDown'
