/**
 * 序號區間管理：配發給工單的序號區間（前綴 + 起訖號），對照已使用的序號，找出重疊、跳號、重複與超出區間。
 *
 * - 序號拆成「前綴 + 結尾的數字」：A0099 → 前綴 A、號碼 99（前綴含數字時依配發區間的前綴判斷）。號碼一律以數值比較，
 *   所以 A0099 與 A00100 會正確判斷為 99 與 100（不是字串比較）
 * - 重疊：同前綴的兩個區間有交集
 * - 跳號：區間內、小於已用的最大號碼，卻沒有使用的號碼（中間漏掉的）；最大號碼之後的是剩餘，不算跳號
 * - 重複：同一個序號用了兩次以上
 * - 超出區間：用了不在任何配發區間內的序號
 */

export interface SerialAllocation {
  id: string
  prefix: string
  start: number
  end: number
  /** 數字部分補零的位數（顯示用；沒給時不補） */
  width?: number
  workOrder?: string
}

export interface ParsedSerial {
  prefix: string
  num: number
  width: number
}

/**
 * 拆成前綴與結尾數字。前綴本身可能含數字（例如 MB26），所以有已知前綴時先比對它們（最長的優先）；
 * 都不符合時才把結尾連續的數字當成號碼。
 */
export function parseSerial(sn: string, prefixes: string[] = []): ParsedSerial | null {
  const s = sn.trim()
  const known = [...prefixes].sort((a, b) => b.length - a.length)
  for (const pre of known) {
    const rest = s.slice(pre.length)
    if (s.startsWith(pre) && /^\d+$/.test(rest)) return { prefix: pre, num: Number(rest), width: rest.length }
  }
  const m = /^(.*?)(\d+)$/.exec(s)
  if (!m) return null
  return { prefix: m[1], num: Number(m[2]), width: m[2].length }
}

export function formatSerial(prefix: string, num: number, width = 0): string {
  return `${prefix}${String(num).padStart(width, '0')}`
}

export interface RangeStat {
  id: string
  allocated: number
  used: number
  /** 跳號（小於已用最大號碼卻沒有使用的號碼），依號碼排序 */
  gaps: number[]
  /** 已用的最大號碼；沒有使用時為 null */
  maxUsed: number | null
  /** 最大號碼之後還沒用的數量 */
  remaining: number
}

export interface SerialOverlap {
  a: string
  b: string
  from: number
  to: number
}

export interface SerialCheck {
  ranges: RangeStat[]
  overlaps: SerialOverlap[]
  /** 起號大於訖號的區間 */
  invalid: string[]
  duplicates: string[]
  outOfRange: string[]
  /** 無法解析的序號 */
  unparsable: string[]
}

const valid = (a: SerialAllocation) => Number.isInteger(a.start) && Number.isInteger(a.end) && a.start >= 0 && a.start <= a.end

/** 跳號清單最多列幾個（區間很大時避免陣列爆掉） */
const GAP_LIMIT = 10000

export function checkRanges(allocations: SerialAllocation[], used: string[]): SerialCheck {
  const invalid = allocations.filter((a) => !valid(a)).map((a) => a.id)
  const good = allocations.filter(valid)
  const overlaps: SerialOverlap[] = []
  for (let i = 0; i < good.length; i++) {
    for (let j = i + 1; j < good.length; j++) {
      const a = good[i]
      const b = good[j]
      if (a.prefix !== b.prefix) continue
      const from = Math.max(a.start, b.start)
      const to = Math.min(a.end, b.end)
      if (from <= to) overlaps.push({ a: a.id, b: b.id, from, to })
    }
  }
  // 使用紀錄：依「前綴 + 數值」去重，記下重複
  const seen = new Map<string, number>()
  const original = new Map<string, string>()
  const unparsable: string[] = []
  const parsed: ParsedSerial[] = []
  const prefixes = [...new Set(good.map((a) => a.prefix))]
  for (const sn of used) {
    const p = parseSerial(sn, prefixes)
    if (!p) {
      unparsable.push(sn)
      continue
    }
    const key = `${p.prefix}\u0000${p.num}`
    seen.set(key, (seen.get(key) ?? 0) + 1)
    if (seen.get(key) === 1) {
      parsed.push(p)
      original.set(key, sn.trim())
    }
  }
  const duplicates = [...seen.entries()].filter(([, n]) => n > 1).map(([k]) => original.get(k)!)
  const inRange = (p: ParsedSerial) => good.some((a) => a.prefix === p.prefix && p.num >= a.start && p.num <= a.end)
  const outOfRange = parsed.filter((p) => !inRange(p)).map((p) => formatSerial(p.prefix, p.num, p.width))
  const ranges: RangeStat[] = allocations.map((a) => {
    if (!valid(a)) return { id: a.id, allocated: 0, used: 0, gaps: [], maxUsed: null, remaining: 0 }
    const nums = new Set(parsed.filter((p) => p.prefix === a.prefix && p.num >= a.start && p.num <= a.end).map((p) => p.num))
    const maxUsed = nums.size ? Math.max(...nums) : null
    const gaps: number[] = []
    if (maxUsed !== null) {
      for (let n = a.start; n < maxUsed && gaps.length < GAP_LIMIT; n++) if (!nums.has(n)) gaps.push(n)
    }
    return {
      id: a.id,
      allocated: a.end - a.start + 1,
      used: nums.size,
      gaps,
      maxUsed,
      remaining: maxUsed === null ? a.end - a.start + 1 : a.end - maxUsed,
    }
  })
  return { ranges, overlaps, invalid, duplicates, outOfRange, unparsable }
}

/** 同前綴下一段可配發的區間（接在目前最大的訖號之後） */
export function nextFreeRange(allocations: SerialAllocation[], prefix: string, size: number): { start: number; end: number } {
  const ends = allocations.filter((a) => a.prefix === prefix && valid(a)).map((a) => a.end)
  const start = ends.length ? Math.max(...ends) + 1 : 1
  return { start, end: start + Math.max(1, Math.floor(size)) - 1 }
}
