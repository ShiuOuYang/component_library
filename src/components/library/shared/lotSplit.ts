/**
 * lotSplit — 拆批數量計算
 *
 * 一批（或一個棧板、一卷料）要拆成幾個子批：依包裝量、依批數平均、手動調整。
 * 所有計算先換成整數（依 decimals 放大）再算，避免 0.1 + 0.2 這種浮點誤差。
 */

export type LotSplitMode = 'remainder-last' | 'remainder-first' | 'even'

const scaleOf = (decimals: number): number => 10 ** Math.max(0, Math.min(6, Math.floor(decimals || 0)))
const toInt = (n: number, scale: number): number => Math.round(n * scale)

/** 依小數位數四捨五入 */
export function roundQty(n: number, decimals = 0): number {
  const scale = scaleOf(decimals)
  return Math.round(n * scale) / scale
}

/** 把整數總量平均分成 count 份（前面幾份多 1） */
function evenInts(total: number, count: number): number[] {
  const base = Math.floor(total / count)
  const extra = total - base * count
  return Array.from({ length: count }, (_, i) => base + (i < extra ? 1 : 0))
}

/**
 * 依包裝量拆：remainder-last 餘數放最後一批（預設）、remainder-first 放第一批、
 * even 批數不變（總量 ÷ 包裝量無條件進位），但每批盡量平均。
 * maxLots 上限，超過時回傳空陣列。
 */
export function splitByPack(total: number, packSize: number, options: { mode?: LotSplitMode; decimals?: number; maxLots?: number } = {}): number[] {
  const scale = scaleOf(options.decimals ?? 0)
  const t = toInt(total, scale)
  const p = toInt(packSize, scale)
  if (!(t > 0) || !(p > 0)) return []
  const count = Math.ceil(t / p)
  if (count > (options.maxLots ?? 999)) return []
  let ints: number[]
  if (options.mode === 'even') ints = evenInts(t, count)
  else {
    ints = Array.from({ length: count }, () => p)
    const rest = t - p * (count - 1)
    if (options.mode === 'remainder-first') ints[0] = rest
    else ints[count - 1] = rest
  }
  return ints.map((n) => n / scale)
}

/** 平均分成 count 批（除不盡時前面幾批多一個最小單位） */
export function splitByCount(total: number, count: number, options: { decimals?: number } = {}): number[] {
  const scale = scaleOf(options.decimals ?? 0)
  const t = toInt(total, scale)
  const c = Math.floor(count)
  if (!(t > 0) || !(c > 0) || c > t) return []
  return evenInts(t, c).map((n) => n / scale)
}

/**
 * 子批號：pattern 裡 {parent} 母批號、{n} 序號、{nn} 兩位數、{nnn} 三位數、{a} 字母（A、B…Z、AA）。
 * 預設 `{parent}-{nn}` → L2412-001-01
 */
export function childLotId(parent: string, index: number, pattern = '{parent}-{nn}'): string {
  const n = Math.max(1, Math.floor(index))
  let letters = ''
  for (let k = n; k > 0; k = Math.floor((k - 1) / 26)) letters = String.fromCharCode(65 + ((k - 1) % 26)) + letters
  return pattern
    .replace(/\{parent\}/g, parent)
    .replace(/\{nnn\}/g, String(n).padStart(3, '0'))
    .replace(/\{nn\}/g, String(n).padStart(2, '0'))
    .replace(/\{n\}/g, String(n))
    .replace(/\{a\}/g, letters)
}

export interface LotSplitCheck {
  /** 子批合計 */
  sum: number
  /** 還沒分配的數量（負數為分超過） */
  remaining: number
  /** 數量不是正數的子批（索引） */
  invalid: number[]
  /** 超過 maxQty 的子批（索引） */
  overMax: number[]
  /** 全部合法且合計等於總量（allowPartial 時可小於） */
  ok: boolean
}

/** 檢查拆批結果 */
export function checkLotSplit(
  total: number,
  qtys: ReadonlyArray<number | null | undefined>,
  options: { decimals?: number; allowPartial?: boolean; maxQty?: number } = {},
): LotSplitCheck {
  const scale = scaleOf(options.decimals ?? 0)
  const invalid: number[] = []
  const overMax: number[] = []
  let sumInt = 0
  qtys.forEach((q, i) => {
    if (typeof q !== 'number' || !Number.isFinite(q) || toInt(q, scale) <= 0) {
      invalid.push(i)
      return
    }
    if (options.maxQty !== undefined && toInt(q, scale) > toInt(options.maxQty, scale)) overMax.push(i)
    sumInt += toInt(q, scale)
  })
  const remainingInt = toInt(total, scale) - sumInt
  const sumOk = options.allowPartial ? remainingInt >= 0 : remainingInt === 0
  return {
    sum: sumInt / scale,
    remaining: remainingInt / scale,
    invalid,
    overMax,
    ok: qtys.length > 0 && invalid.length === 0 && overMax.length === 0 && sumOk,
  }
}
