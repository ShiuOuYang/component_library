/**
 * 高低圖（candlestick / OHLC）計算
 *
 * 每期（每天、每班、每批）一根：開（第一筆）、收（最後一筆）、高、低。
 * 看得出每期的變動幅度、期內是往上還是往下走、有沒有哪一期的高低點超出管制界限。
 */
import { maxOf, minOf } from './extent'

export type CandleDirection = 'up' | 'down' | 'flat'
export type CandleBreach = 'upper' | 'lower' | 'both' | null

export interface Candle {
  index: number
  key: string
  open: number
  high: number
  low: number
  close: number
  /** 期內筆數（由原始資料彙總時才有） */
  count: number | null
  /** 收 − 前一期收；第一期為 null */
  change: number | null
  direction: CandleDirection
  /** 高點超出上限、低點低於下限 */
  breach: CandleBreach
  datum: Record<string, unknown> | null
}

export interface CandleFields {
  periodField: string
  openField: string
  highField: string
  lowField: string
  closeField: string
}

export interface CandleLimits {
  upper?: number | null
  lower?: number | null
}

const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isFinite(n) ? n : NaN
}
const finite = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v)

function breachOf(high: number, low: number, limits: CandleLimits): CandleBreach {
  const up = finite(limits.upper) && high > limits.upper
  const lo = finite(limits.lower) && low < limits.lower
  return up && lo ? 'both' : up ? 'upper' : lo ? 'lower' : null
}

function finish(rows: Array<Omit<Candle, 'index' | 'change' | 'direction' | 'breach'>>, limits: CandleLimits): Candle[] {
  return rows.map((r, index) => ({
    ...r,
    index,
    change: index > 0 ? r.close - rows[index - 1].close : null,
    direction: r.close > r.open ? 'up' : r.close < r.open ? 'down' : 'flat',
    breach: breachOf(r.high, r.low, limits),
  }))
}

/** 每期一列的資料（已有開高低收）；缺任一值的列略過；高低會擴到包含開收 */
export function buildCandles(data: readonly Record<string, unknown>[], fields: CandleFields, limits: CandleLimits = {}): Candle[] {
  const rows: Array<Omit<Candle, 'index' | 'change' | 'direction' | 'breach'>> = []
  for (const d of data) {
    if (!d || typeof d !== 'object') continue
    const open = num(d[fields.openField])
    const close = num(d[fields.closeField])
    let high = num(d[fields.highField])
    let low = num(d[fields.lowField])
    if (![open, close, high, low].every(Number.isFinite)) continue
    if (low > high) [low, high] = [high, low]
    high = Math.max(high, open, close)
    low = Math.min(low, open, close)
    rows.push({ key: String(d[fields.periodField] ?? rows.length), open, high, low, close, count: null, datum: d })
  }
  return finish(rows, limits)
}

/**
 * 由原始量測彙總：依期別分組（照出現順序或 periods），開 = 第一筆、收 = 最後一筆
 * @param periods 期別順序；不給時依出現順序
 */
export function candlesFromSeries(
  data: readonly Record<string, unknown>[],
  opts: { periodField: string; valueField: string; periods?: readonly string[] },
  limits: CandleLimits = {}
): Candle[] {
  const groups = new Map<string, number[]>()
  for (const d of data) {
    if (!d || typeof d !== 'object') continue
    const p = d[opts.periodField]
    const v = num(d[opts.valueField])
    if (p === undefined || p === null || !Number.isFinite(v)) continue
    const k = String(p)
    const list = groups.get(k) ?? []
    list.push(v)
    groups.set(k, list)
  }
  const keys = opts.periods?.length ? opts.periods.map(String).filter((k) => groups.has(k)) : [...groups.keys()]
  return finish(
    keys.map((key) => {
      const vs = groups.get(key) as number[]
      return { key, open: vs[0], close: vs[vs.length - 1], high: maxOf(vs), low: minOf(vs), count: vs.length, datum: null }
    }),
    limits
  )
}

/** 收盤的移動平均；前 window − 1 期為 null；window ≤ 1 時全部 null */
export function candleMovingAverage(candles: readonly Candle[], window: number): Array<number | null> {
  const w = Math.floor(window)
  if (!(w > 1)) return candles.map(() => null)
  let sum = 0
  return candles.map((c, i) => {
    sum += c.close
    if (i >= w) sum -= candles[i - w].close
    return i >= w - 1 ? sum / w : null
  })
}

/** 數值軸範圍（含管制界限、目標）；上下各留 5% */
export function candleDomain(candles: readonly Candle[], extra: ReadonlyArray<number | null | undefined> = []): [number, number] {
  const vals = candles.flatMap((c) => [c.low, c.high]).concat(extra.filter(finite))
  if (!vals.length) return [0, 1]
  const lo = minOf(vals)
  const hi = maxOf(vals)
  if (lo === hi) return lo === 0 ? [0, 1] : [lo - Math.abs(lo) * 0.1, hi + Math.abs(hi) * 0.1]
  const pad = (hi - lo) * 0.05
  return [lo - pad, hi + pad]
}

/** 超出上限、低於下限的期數 */
export function candleBreaches(candles: readonly Candle[]): { upper: number; lower: number } {
  let upper = 0
  let lower = 0
  for (const c of candles) {
    if (c.breach === 'upper' || c.breach === 'both') upper++
    if (c.breach === 'lower' || c.breach === 'both') lower++
  }
  return { upper, lower }
}

/** 振幅最大的一期 */
export function widestCandle(candles: readonly Candle[]): Candle | null {
  let best: Candle | null = null
  for (const c of candles) if (!best || c.high - c.low > best.high - best.low) best = c
  return best
}

export interface CandleSpanSummary {
  periods: number
  open: number
  close: number
  /** 最後一期收 − 第一期開 */
  change: number
  /** 最高、最低所在的期別 */
  highest: Candle
  lowest: Candle
  /** 每期振幅（高 − 低）的平均 */
  meanRange: number
  /** 超出界限的期數 */
  breaches: number
}

/** 一段期間（含頭尾的索引）的彙總；範圍不成立時為 null */
export function candleSpanSummary(candles: readonly Candle[], from: number, to: number): CandleSpanSummary | null {
  if (!(from >= 0) || !(to < candles.length) || from > to) return null
  const list = candles.slice(from, to + 1)
  const first = list[0]
  const last = list[list.length - 1]
  return {
    periods: list.length,
    open: first.open,
    close: last.close,
    change: last.close - first.open,
    highest: list.reduce((a, c) => (c.high > a.high ? c : a), first),
    lowest: list.reduce((a, c) => (c.low < a.low ? c : a), first),
    meanRange: list.reduce((s, c) => s + c.high - c.low, 0) / list.length,
    breaches: list.filter((c) => c.breach !== null).length,
  }
}

/** 從 from 往前（−1）或往後（1）找下一個超出界限的期別，到底後從另一端繼續；沒有時為 −1 */
export function nextCandleBreach(candles: readonly Candle[], from: number | null, dir: 1 | -1): number {
  const n = candles.length
  const start = from ?? (dir === 1 ? -1 : n)
  for (let k = 1; k <= n; k++) {
    const i = (((start + dir * k) % n) + n) % n
    if (candles[i].breach !== null) return i
  }
  return -1
}
