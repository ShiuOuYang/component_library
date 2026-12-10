/**
 * productionRate - 工單進度的計算（ChptOrderProgress 使用，也可單獨用在看板、報表）
 *
 * - 速率：用「累計完成數」的取樣點（時間、數量）算最近一段時間的每小時產出，
 *   比「總數 / 開工到現在」更能反映現在的速度（中間停過機也不會被平均掉）
 * - 預計完成：剩餘數量 / 速率
 * - 狀態：已完成、會超過交期、比計畫速率慢、正常
 */

export interface RateSample {
  /** 時間（epoch 毫秒） */
  at: number
  /** 到這個時間為止的累計完成數 */
  done: number
}

export type OrderStatus = 'done' | 'late' | 'behind' | 'onTrack' | 'unknown'

export interface OrderProgressInput {
  target: number
  good: number
  ng?: number
}

export interface OrderProgressSummary {
  /** 良品 + 不良 */
  done: number
  /** 還差幾個良品 */
  remaining: number
  /** 良品 / 目標（0 ~ 1，可超過 1） */
  ratio: number
  /** 良率（0 ~ 1）；還沒有產出時為 null */
  yield: number | null
}

const HOUR = 3600_000

/** 數量摘要 */
export function orderProgress(input: OrderProgressInput): OrderProgressSummary {
  const target = Math.max(0, input.target)
  const good = Math.max(0, input.good)
  const ng = Math.max(0, input.ng ?? 0)
  const done = good + ng
  return {
    done,
    remaining: Math.max(0, target - good),
    ratio: target > 0 ? good / target : 0,
    yield: done > 0 ? good / done : null,
  }
}

/**
 * 每小時產出：以最後一個取樣點為準往前 windowMs，取「視窗開始時（或之前最近）」的取樣點與最後一點計算。
 * 數量只在變化時才記點，所以視窗內可能沒有點，要用視窗開始前最近的一點當基準。
 * 取樣點不足兩個、時間差太短（< minSpanMs）時回傳 null。
 */
export function productionRate(samples: readonly RateSample[], windowMs = 15 * 60_000, minSpanMs = 60_000): number | null {
  if (samples.length < 2) return null
  const sorted = [...samples].sort((a, b) => a.at - b.at)
  const last = sorted[sorted.length - 1]
  const from = last.at - windowMs
  let first = sorted[0]
  for (const s of sorted) {
    if (s.at > from) break
    first = s
  }
  const span = last.at - first.at
  if (span < minSpanMs) return null
  return Math.max(0, ((last.done - first.done) / span) * HOUR)
}

/** 預計完成時間；速率為 0 / null 時為 null，已完成時為 now */
export function estimateFinish(remaining: number, ratePerHour: number | null, now: number = Date.now()): number | null {
  if (remaining <= 0) return now
  if (!ratePerHour || ratePerHour <= 0) return null
  return now + (remaining / ratePerHour) * HOUR
}

/**
 * 狀態：
 * - done：良品達到目標
 * - late：有交期，預計完成時間超過交期（或已過交期還沒完成）
 * - behind：有計畫速率，目前速率低於計畫的 tolerance（預設 90%）
 * - onTrack：有速率，以上都沒有
 * - unknown：還算不出速率
 */
export function orderStatus(options: {
  remaining: number
  rate: number | null
  eta: number | null
  dueAt?: number | null
  planRate?: number | null
  now?: number
  tolerance?: number
}): OrderStatus {
  const now = options.now ?? Date.now()
  if (options.remaining <= 0) return 'done'
  if (options.dueAt != null && (now > options.dueAt || (options.eta != null && options.eta > options.dueAt))) return 'late'
  if (options.rate == null) return 'unknown'
  if (options.planRate && options.rate < options.planRate * (options.tolerance ?? 0.9)) return 'behind'
  return 'onTrack'
}

/** 加入一個取樣點：數量沒變時不加點、數量變少時重新開始；超過 keepMs 的舊點丟掉（至少留最後兩點） */
export function pushRateSample(samples: readonly RateSample[], sample: RateSample, keepMs = 2 * HOUR): RateSample[] {
  const last = samples[samples.length - 1]
  if (last && sample.done < last.done) return [sample] // 數量變少（換工單、重設）：重新開始
  const next = last && last.done === sample.done ? samples.slice() : [...samples, sample]
  const cutoff = sample.at - keepMs
  const kept = next.filter((s) => s.at >= cutoff)
  return kept.length >= 2 ? kept : next.slice(-2)
}
