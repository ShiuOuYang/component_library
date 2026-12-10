/**
 * weigh - 秤重站的計算（ChptWeighStation 使用）
 *
 * - 穩定判斷：電子秤有送 ST / US 就用秤的判斷；沒有的話看最近 windowMs 內讀值的變動是否都在 delta 以內
 * - 淨重 = 毛重 − 扣重，依小數位數四捨五入（避免 0.1 + 0.2 這種浮點誤差顯示出來）
 */

export interface WeightSample {
  /** 時間（epoch 毫秒） */
  at: number
  value: number
}

export interface StableOptions {
  /** 要穩定多久（毫秒），預設 800 */
  windowMs?: number
  /** 容許的變動（最大 − 最小），預設 0 */
  delta?: number
  /** 現在時間，預設最後一筆的時間 */
  now?: number
}

/** 讀值是否穩定：最近 windowMs 都有讀值，而且變動在 delta 以內 */
export function isStableSeries(samples: readonly WeightSample[], options: StableOptions = {}): boolean {
  if (!samples.length) return false
  const windowMs = options.windowMs ?? 800
  const delta = Math.max(0, options.delta ?? 0)
  const now = options.now ?? samples[samples.length - 1].at
  const from = now - windowMs
  // 要有一筆在視窗開始之前（或剛好），才算「整段時間都看過」
  let start = -1
  for (let i = samples.length - 1; i >= 0; i--) {
    if (samples[i].at <= from) {
      start = i
      break
    }
  }
  if (start < 0) return false
  let min = Infinity
  let max = -Infinity
  for (let i = start; i < samples.length; i++) {
    min = Math.min(min, samples[i].value)
    max = Math.max(max, samples[i].value)
  }
  return max - min <= delta + 1e-12
}

/** 只留判斷穩定需要的讀值（最近 keepMs，至少留一筆在視窗前） */
export function pushWeightSample(samples: readonly WeightSample[], sample: WeightSample, keepMs = 5000): WeightSample[] {
  const next = [...samples, sample]
  const cutoff = sample.at - keepMs
  let first = 0
  while (first < next.length - 1 && next[first + 1].at <= cutoff) first++
  return next.slice(first)
}

/** 依小數位數四捨五入 */
export function roundWeight(value: number, decimals: number): number {
  const f = 10 ** Math.max(0, Math.min(6, Math.round(decimals)))
  const r = Math.round((value + Number.EPSILON * Math.sign(value)) * f) / f
  return Object.is(r, -0) ? 0 : r
}

/** 淨重 */
export function netWeight(gross: number, tare: number, decimals = 3): number {
  return roundWeight(gross - (tare || 0), decimals)
}
