/**
 * 圖表預設的數字寫法（使用者給了 valueFormat 就照使用者的）
 *
 * - numberText：提示框、標籤、摘要裡的一個數值；tidyNumber 是同一套規則，但給的是數字（輸入框、事件用）
 * - ticksFormat：座標軸、圖例的一組刻度
 * - decimalsIn：資料本身寫到小數第幾位，算出來的平均、差值只多留一位
 * - wholeTicks、countTicks：件數的刻度只留整數
 *
 * 不要直接用 toPrecision、d3 的 ~g、~r、~s：12,345 件會寫成 12,350 或 1.234e+4，0.5 會寫成 500m。
 */
import * as d3 from 'd3'
import { roundHalfUp } from './kpi'
import { minOf } from './extent'

export type NumberFormat = (v: number) => string

const FIXED: NumberFormat[] = []
/** 千分位、最多 n 位小數、去掉尾巴的 0 */
const fixed = (n: number): NumberFormat => (FIXED[n] ??= d3.format(`,.${n}~f`))

/** 整數部分有幾位；小於 1 的看小數點後有幾個 0（0.5 是 0、0.0012 是 -2） */
const places = (v: number): number => Math.floor(Math.log10(Math.abs(v))) + 1

/** 這麼寬的範圍要幾位小數才看得出差別：0.5 是 3 位、40 是 1 位、800 以上不用 */
export const spanDecimals = (span: number): number => (span > 0 && Number.isFinite(span) ? Math.min(Math.max(0, 3 - places(span)), 20) : 0)

/** 相減後的雜訊（0.3 - 0.1 - 0.2 = -2.8e-17）是 0，不是一個很小的數 */
const isNoise = (v: number, span: number): boolean => Math.abs(v) < (span > 0 ? span : 1) * 1e-9

/** 要留幾位小數。浮點數只有 15 位可靠，再多就是雜訊（0.1 + 0.2 = 0.30000000000000004）；d3 最多 20 位小數 */
function decimalsFor(v: number, digits: number, span: number, least: number): number {
  const own = places(v)
  return Math.min(Math.max(least, digits - own, spanDecimals(span)), Math.max(0, 15 - own), 20)
}

/**
 * 一個數值：整數部分一位都不少，小數留到一共 digits 位有效數字
 * @param span 這組數值的範圍（最大減最小）。範圍很窄時多留幾位小數，10,000.2 與 10,000.4 才看得出差別
 * @param least 至少留幾位小數
 */
export function numberText(v: number, digits = 6, span = 0, least = 0): string {
  if (!Number.isFinite(v)) return '—'
  if (isNoise(v, span)) return '0'
  const n = decimalsFor(v, digits, span, least)
  // 🔧 1.45 存成 1.44999…，直接取一位小數會變成 1.4
  return fixed(n)(roundHalfUp(v, n))
}

/** 照 numberText 的規則四捨五入，回傳數字 */
export function tidyNumber(v: number, digits = 6, span = 0): number {
  if (!Number.isFinite(v)) return v
  return isNoise(v, span) ? 0 : roundHalfUp(v, decimalsFor(v, digits, span, 0))
}

/** 相鄰刻度最小的間距；只有一個刻度時用它自己 */
function gapOf(ticks: readonly number[]): number {
  const gaps = ticks.slice(1).map((t, i) => Math.abs(t - ticks[i])).filter((g) => g > 0)
  return gaps.length ? minOf(gaps) : Math.abs(ticks[0] ?? 0)
}

/** 四捨五入到小數 n 位之後，跟原本差不到千分之一格 */
const holds = (t: number, n: number, gap: number): boolean => Math.abs(Math.round(t * 10 ** n) / 10 ** n - t) <= gap / 1000

const UNITS: readonly (readonly [number, string])[] = [
  [1e9, 'B'],
  [1e6, 'M'],
  [1e3, 'k'],
]
const unitOf = (v: number) => UNITS.find(([size]) => Math.abs(v) >= size)

/**
 * 一組刻度：小數位剛好分得出每一個，不會有兩個寫起來一樣
 * @param custom 使用者給的格式；有給就用它
 * @param compact 大數縮寫（1.5k、2M、3B）。縮寫後兩位小數還分不出來時不縮寫
 */
export function ticksFormat(ticks: readonly number[], custom?: NumberFormat | null, compact = false): NumberFormat {
  if (custom) return custom
  const gap = gapOf(ticks)
  let n = 0
  while (n < 20 && !ticks.every((t) => holds(t, n, gap))) n++
  const plain = fixed(n)
  if (!compact) return plain
  const short = ticks.every((t) => {
    const size = unitOf(t)?.[0]
    return !size || holds(t / size, 2, gap / size)
  })
  if (!short) return plain
  return (v) => {
    const unit = unitOf(v)
    return unit ? `${fixed(2)(v / unit[0])}${unit[1]}` : plain(v)
  }
}

/**
 * 一組資料寫到小數第幾位
 * @param max 最多算幾位；數值本來就很小時（0.0000012）自動放寬
 */
export function decimalsIn(values: readonly number[], max = 4): number {
  let top = 0
  for (const v of values) if (Number.isFinite(v)) top = Math.max(top, Math.abs(v))
  const cap = top > 0 ? Math.min(20, Math.max(max, 2 - places(top))) : max
  let most = 0
  for (const v of values) {
    if (!Number.isFinite(v) || Number.isInteger(v)) continue
    // 1.2e-7：7 位再加上小數點後的 1 位
    const [head, tail = '0'] = String(Number(v.toPrecision(12))).split('e-')
    most = Math.max(most, Number(tail) + (head.split('.')[1] ?? '').length)
    if (most >= cap) return cap
  }
  return most
}

/** 件數的刻度：資料很少時 d3 會切到 0.5、0.2，只留整數 */
export const wholeTicks = (ticks: readonly number[]): number[] => ticks.filter((t) => Number.isInteger(t))

/**
 * 資料可能是件數、也可能不是的軸：都是整數時只標整數，只有一兩件的時候才不會出現 0.5 件
 * @param whole 資料是不是都是整數。刻度有小數時才會問，大量資料不用每次都看過一遍
 * @returns 整數的刻度不到兩個時照原本的（放大到 3 與 4 之間，沒有小數就看不出位置）
 */
export function countTicks(ticks: readonly number[], whole: () => boolean): number[] {
  const own = wholeTicks(ticks)
  return own.length < 2 || own.length === ticks.length || !whole() ? [...ticks] : own
}
