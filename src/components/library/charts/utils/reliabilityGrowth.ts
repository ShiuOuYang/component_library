/**
 * 可靠度成長（Crow-AMSAA / NHPP 冪律模型）。
 *
 * 累積故障數 N(t) = λ t^β（t 是累積運轉時間）。在 log-log 圖上是一條直線，斜率是 β：
 * - β < 1：故障越來越少（可靠度在成長）；β > 1：越來越多；β ≈ 1：沒有變化
 * - 瞬時故障率 ρ(t) = λ β t^(β − 1)，瞬時 MTBF = 1 / ρ(t)；累積 MTBF = t / N(t)
 *
 * 分段（改善點）：在改善點之後重新估計 β、λ，模型仍用絕對時間：區間 (a, b] 內的期望故障數 = λ (b^β − a^β)。
 * β 的最大概似估計解 n/β + Σ ln tᵢ − n (b^β ln b − a^β ln a) / (b^β − a^β) = 0；a = 0 時就是 β = n / Σ ln(b / tᵢ)。
 * a > 0 時 β 可能小於 0（λ 也跟著是負的，λβ 仍為正），表示改善後故障下降得非常快。
 */

export interface CrowFit {
  /** 區段起點（第一段為 0） */
  start: number
  /** 區段終點（觀測結束時間） */
  end: number
  /** 區段內的故障數 */
  n: number
  beta: number
  lambda: number
}

/** 區段 (a, b] 的 MLE；故障數少於 2 或無法估計時回傳 null */
export function crowAmsaa(times: number[], end?: number, start = 0): CrowFit | null {
  const ts = times.filter((t) => Number.isFinite(t) && t > start).sort((x, y) => x - y)
  const n = ts.length
  const b = end ?? ts[n - 1]
  if (n < 2 || !(b > start) || ts[n - 1] > b) return null
  const sumLn = ts.reduce((s, t) => s + Math.log(t), 0)
  const lb = Math.log(b)
  let beta: number
  if (start <= 0) {
    const denom = n * lb - sumLn
    if (denom <= 0) return null
    beta = n / denom
  } else {
    const la = Math.log(start)
    // 概似方程式等於 Σ ln tᵢ = n·E_β[ln t]，E 是 [a, b] 上密度 ∝ t^(β−1) 的期望值（隨 β 遞增）。
    // 起點 a > 0 時 β 可以是負的（故障集中在區段前段，強度下降得比 1/t 還快）
    const meanLn = (bt: number) => {
      const d = bt * (la - lb)
      if (Math.abs(d) < 1e-6) return (la + lb) / 2
      const r = Math.exp(d)
      return (lb - r * la) / (1 - r) - 1 / bt
    }
    const target = sumLn / n
    let lo = -30
    let hi = 30
    // 平均 ln t 落在可達範圍外（例如全部故障都在同一點）就無法估計
    if (meanLn(lo) >= target || meanLn(hi) <= target) return null
    for (let k = 0; k < 200 && hi - lo > 1e-10; k++) {
      const mid = (lo + hi) / 2
      if (meanLn(mid) < target) lo = mid
      else hi = mid
    }
    beta = (lo + hi) / 2
    // β 剛好是 0 時 λ 沒有定義，稍微偏一點
    if (Math.abs(beta) < 1e-9) beta = 1e-9
  }
  const lambda = n / (b ** beta - (start > 0 ? start ** beta : 0))
  return { start, end: b, n, beta, lambda }
}

/** 區段內從起點到 t 的期望故障數 */
export function crowExpected(fit: CrowFit, t: number): number {
  return fit.lambda * (t ** fit.beta - (fit.start > 0 ? fit.start ** fit.beta : 0))
}

/** 瞬時 MTBF = 1 / (λ β t^(β − 1)) */
export function instantMtbf(fit: CrowFit, t: number = fit.end): number {
  return 1 / (fit.lambda * fit.beta * t ** (fit.beta - 1))
}

/** 達到目標 MTBF 的累積時間；β ≥ 1（沒有成長）或 β 太接近 1（時間大到溢位）時為 null。已經達到時回傳的時間會小於區段終點 */
export function timeToMtbf(fit: CrowFit, target: number): number | null {
  if (!(target > 0) || fit.beta >= 1) return null
  const t = (fit.lambda * fit.beta * target) ** (1 / (1 - fit.beta))
  return Number.isFinite(t) ? t : null
}

export interface GrowthSegment {
  start: number
  end: number
  /** 區段內的故障時間 */
  times: number[]
  /** 區段開始前的累積故障數 */
  offset: number
  fit: CrowFit | null
}

/** 依改善點切成區段並各自估計 */
export function growthSegments(times: number[], changePoints: number[] = [], end?: number): GrowthSegment[] {
  const ts = times.filter((t) => Number.isFinite(t) && t > 0).sort((x, y) => x - y)
  const last = end ?? (ts.length ? ts[ts.length - 1] : 0)
  const cuts = [...new Set(changePoints.filter((c) => c > 0 && c < last))].sort((x, y) => x - y)
  const bounds = [0, ...cuts, last]
  const out: GrowthSegment[] = []
  for (let i = 0; i < bounds.length - 1; i++) {
    const a = bounds[i]
    const b = bounds[i + 1]
    const seg = ts.filter((t) => t > a && t <= b)
    out.push({ start: a, end: b, times: seg, offset: ts.filter((t) => t <= a).length, fit: crowAmsaa(seg, b, a) })
  }
  return out
}
