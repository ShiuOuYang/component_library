/**
 * 存活分析（Kaplan–Meier）計算
 *
 * 每筆一個個體（一台設備、一顆零件、一批產品）：觀察時間與結果（故障 / 仍正常就結束觀察 = 設限）。
 * Kaplan–Meier 曲線是「撐過 t 的比例」，能正確處理還沒壞就結束觀察的個體 —— 直接平均故障時間會低估壽命。
 */
import { maxOf, minOf } from './extent'

export interface SurvivalRecord {
  time: number
  /** true：在 time 故障（事件發生）；false：在 time 結束觀察（設限） */
  event: boolean
  datum: Record<string, unknown>
}

export interface SurvivalStep {
  /** 時間；第一步為 0 */
  time: number
  /** 這個時間點之前仍在觀察的數量 */
  atRisk: number
  /** 這個時間點的故障數 */
  events: number
  /** 這個時間點的設限數 */
  censored: number
  /** 撐過這個時間點的比例（0～1） */
  survival: number
  /** 信賴區間（log-log 轉換）；第一步與 survival 為 0 / 1 時等於 survival */
  lower: number
  upper: number
}

export interface SurvivalGroup {
  key: string
  records: SurvivalRecord[]
  steps: SurvivalStep[]
  n: number
  events: number
  /** 中位壽命：存活比例第一次 ≤ 50% 的時間；沒降到 50% 時為 null */
  median: number | null
}

export interface SurvivalOptions {
  timeField: string
  /** 事件欄位：true / 1 / 'failure' 等視為故障，其餘視為設限 */
  eventField: string
  groupField?: string
  /** 組的順序；沒列到的組依出現順序接在後面 */
  groups?: string[]
  confidence?: number
}

const num = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isFinite(n) ? n : null
}

/** 事件欄位轉成 true（故障）/ false（設限） */
export function isEvent(v: unknown): boolean {
  if (typeof v === 'boolean') return v
  if (typeof v === 'number') return v !== 0
  if (typeof v === 'string') return ['1', 'true', 'yes', 'y', 'event', 'fail', 'failure', 'failed', 'dead'].includes(v.trim().toLowerCase())
  return false
}

/** 標準常態分配反函數（Acklam 近似） */
function normalQuantile(p: number): number {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239]
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572]
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783]
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416]
  const lo = 0.02425
  if (p < lo) {
    const q = Math.sqrt(-2 * Math.log(p))
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  }
  if (p > 1 - lo) return -normalQuantile(1 - p)
  const q = p - 0.5
  const r = q * q
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
}

/**
 * Kaplan–Meier 估計
 * - 同一時間點同時有故障與設限時，設限視為發生在故障之後（慣例）
 * - 信賴區間用 Greenwood 變異數加 log(−log S) 轉換，不會超出 0～1
 */
export function kaplanMeier(records: readonly SurvivalRecord[], confidence = 0.95): SurvivalStep[] {
  const list = records.filter((r) => Number.isFinite(r.time) && r.time >= 0).sort((a, b) => a.time - b.time)
  const z = normalQuantile(1 - (1 - Math.min(0.9999, Math.max(0.5, confidence))) / 2)
  const steps: SurvivalStep[] = [{ time: 0, atRisk: list.length, events: 0, censored: 0, survival: 1, lower: 1, upper: 1 }]
  let atRisk = list.length
  let s = 1
  let greenwood = 0
  let i = 0
  while (i < list.length) {
    const t = list[i].time
    let d = 0
    let c = 0
    while (i < list.length && list[i].time === t) {
      if (list[i].event) d++
      else c++
      i++
    }
    if (d > 0) {
      s *= 1 - d / atRisk
      if (atRisk > d) greenwood += d / (atRisk * (atRisk - d))
    }
    let lower = s
    let upper = s
    if (s > 0 && s < 1 && greenwood > 0) {
      const se = Math.sqrt(greenwood) / Math.abs(Math.log(s))
      const ll = Math.log(-Math.log(s))
      lower = Math.exp(-Math.exp(ll + z * se))
      upper = Math.exp(-Math.exp(ll - z * se))
    }
    if (t === 0 && steps.length === 1) {
      // 🔧 時間 0 就故障或設限：併進第一步
      steps[0] = { time: 0, atRisk, events: d, censored: c, survival: s, lower, upper }
    } else {
      steps.push({ time: t, atRisk, events: d, censored: c, survival: s, lower, upper })
    }
    atRisk -= d + c
  }
  return steps
}

/** 第一個時間 ≥ t 的位置；都比 t 早時是長度 */
function firstFrom(steps: readonly { time: number }[], t: number): number {
  let lo = 0
  let hi = steps.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (steps[mid].time < t) lo = mid + 1
    else hi = mid
  }
  return lo
}

/** 時間 t 在哪一步（t 之前最後一步；比第一步早時是第一步） */
export function stepAt(steps: readonly SurvivalStep[], t: number): SurvivalStep | null {
  const i = firstFrom(steps, t)
  return steps[i]?.time === t ? steps[i] : (steps[Math.max(0, i - 1)] ?? null)
}

/** 時間 t 的存活比例（階梯函數：t 之前最後一步的值） */
export function survivalAt(steps: readonly SurvivalStep[], t: number): number | null {
  return stepAt(steps, t)?.survival ?? null
}

/** 存活比例第一次 ≤ p 的時間（p = 0.5 為中位壽命）；沒降到時為 null */
export function survivalQuantile(steps: readonly SurvivalStep[], p = 0.5): number | null {
  for (const st of steps) if (st.events > 0 && st.survival <= p + 1e-12) return st.time
  return null
}

/** 依組整理並計算 */
export function survivalGroups(data: readonly Record<string, unknown>[], opts: SurvivalOptions): SurvivalGroup[] {
  const byKey = new Map<string, SurvivalRecord[]>()
  for (const g of opts.groups ?? []) byKey.set(String(g), [])
  for (const d of data) {
    if (!d || typeof d !== 'object') continue
    const time = num(d[opts.timeField])
    if (time === null || time < 0) continue
    const key = opts.groupField ? String(d[opts.groupField] ?? '') : ''
    if (!byKey.has(key)) byKey.set(key, [])
    byKey.get(key)!.push({ time, event: isEvent(d[opts.eventField]), datum: d })
  }
  return [...byKey.entries()]
    .filter(([, records]) => records.length)
    .map(([key, records]) => {
      const steps = kaplanMeier(records, opts.confidence)
      return { key, records, steps, n: records.length, events: records.filter((r) => r.event).length, median: survivalQuantile(steps, 0.5) }
    })
}

/** 正規化不完全 Gamma 函數 Q(a, x)（上尾） */
function gammaQ(a: number, x: number): number {
  if (x <= 0) return 1
  const lnGammaA = lnGamma(a)
  if (x < a + 1) {
    // 級數
    let sum = 1 / a
    let term = sum
    for (let n = 1; n < 500; n++) {
      term *= x / (a + n)
      sum += term
      if (Math.abs(term) < Math.abs(sum) * 1e-14) break
    }
    return 1 - sum * Math.exp(-x + a * Math.log(x) - lnGammaA)
  }
  // 連分數（Lentz）
  let b = x + 1 - a
  let c = 1 / 1e-300
  let d = 1 / b
  let h = d
  for (let i = 1; i < 500; i++) {
    const an = -i * (i - a)
    b += 2
    d = an * d + b
    if (Math.abs(d) < 1e-300) d = 1e-300
    c = b + an / c
    if (Math.abs(c) < 1e-300) c = 1e-300
    d = 1 / d
    const del = d * c
    h *= del
    if (Math.abs(del - 1) < 1e-14) break
  }
  return Math.exp(-x + a * Math.log(x) - lnGammaA) * h
}

function lnGamma(x: number): number {
  const g = [76.18009172947146, -86.5053203294168, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]
  let y = x
  const tmp = x + 5.5 - (x + 0.5) * Math.log(x + 5.5)
  let ser = 1.000000000190015
  for (const c of g) ser += c / ++y
  return -tmp + Math.log((2.5066282746310002 * ser) / x)
}

/** 卡方分配上尾機率 */
export function chiSquareP(stat: number, df: number): number {
  if (!(stat > 0) || df <= 0) return 1
  return Math.min(1, Math.max(0, gammaQ(df / 2, stat / 2)))
}

/**
 * Log-rank 檢定：各組的存活曲線是否相同
 * @returns 卡方值、自由度、p 值；少於兩組或沒有故障時為 null
 */
export function logRank(groups: readonly SurvivalGroup[]): { chi2: number; df: number; p: number } | null {
  const gs = groups.filter((g) => g.records.length)
  if (gs.length < 2) return null
  const k = gs.length
  const times = [...new Set(gs.flatMap((g) => g.records.filter((r) => r.event).map((r) => r.time)))].sort((a, b) => a - b)
  if (!times.length) return null
  const O = new Array(k).fill(0)
  const E = new Array(k).fill(0)
  // 變異數矩陣（k−1 維）
  const V: number[][] = Array.from({ length: k }, () => new Array(k).fill(0))
  // ✅ 每組先依時間排好，隨著時間往後走就知道還剩幾個；不要每個時間點都從頭數一遍（五萬筆要十幾秒）
  const sorted = gs.map((g) => g.records.filter((r) => Number.isFinite(r.time)).sort((a, b) => a.time - b.time))
  const at = sorted.map(() => 0)
  for (const t of times) {
    const n = sorted.map((list, i) => {
      while (at[i] < list.length && list[at[i]].time < t) at[i]++
      return list.length - at[i]
    })
    const d = sorted.map((list, i) => {
      let events = 0
      for (let j = at[i]; j < list.length && list[j].time === t; j++) if (list[j].event) events++
      return events
    })
    const N = n.reduce((s, v) => s + v, 0)
    const D = d.reduce((s, v) => s + v, 0)
    if (N < 1) continue
    for (let i = 0; i < k; i++) {
      O[i] += d[i]
      E[i] += (D * n[i]) / N
      if (N > 1) {
        for (let j = 0; j < k; j++) {
          const f = (D * (N - D)) / (N * N * (N - 1))
          V[i][j] += i === j ? f * n[i] * (N - n[i]) : -f * n[i] * n[j]
        }
      }
    }
  }
  // 取前 k−1 組解 (O−E)ᵀ V⁻¹ (O−E)
  const m = k - 1
  const u = O.slice(0, m).map((o, i) => o - E[i])
  const A = V.slice(0, m).map((row) => row.slice(0, m))
  const x = solve(A, u)
  if (!x) return null
  const chi2 = u.reduce((s, v, i) => s + v * x[i], 0)
  return { chi2, df: m, p: chiSquareP(chi2, m) }
}

/** 高斯消去法解 Ax = b；奇異時為 null */
function solve(A: number[][], b: number[]): number[] | null {
  const n = b.length
  const M = A.map((row, i) => [...row, b[i]])
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r
    if (Math.abs(M[p][c]) < 1e-12) return null
    ;[M[c], M[p]] = [M[p], M[c]]
    for (let r = 0; r < n; r++) {
      if (r === c) continue
      const f = M[r][c] / M[c][c]
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]
    }
  }
  return M.map((row, i) => row[n] / row[i])
}

/** 仍在觀察的數量（時間 t 當下還沒故障也還沒結束觀察） */
export function numberAtRisk(group: SurvivalGroup, t: number): number {
  // 每個出現過的時間都有一步，atRisk 就是那時還在觀察的數量
  return group.steps[firstFrom(group.steps, t)]?.atRisk ?? 0
}

/**
 * 限制平均壽命：0 到 tau 之間存活曲線下的面積。
 * 有設限時整體平均算不出來（最長的還沒壞），只比較到共同的時間 tau 才公平。
 */
export function restrictedMean(steps: readonly SurvivalStep[], tau: number): number {
  let area = 0
  steps.forEach((s, i) => {
    const from = Math.min(tau, s.time)
    const to = Math.min(tau, i + 1 < steps.length ? steps[i + 1].time : tau)
    area += s.survival * Math.max(0, to - from)
  })
  return area
}

export interface SurvivalComparison {
  key: string
  /** 限制平均壽命的差（這一組 − 基準組） */
  diff: number
  /** 兩兩 log-rank 檢定的 p 值，已做 Holm 校正；算不出來時為 null */
  p: number | null
}

/** 基準組與其他各組兩兩比較；tau 是各組最後觀察時間中最早的一個 */
export function compareSurvival(groups: readonly SurvivalGroup[], baseKey: string): { tau: number; items: SurvivalComparison[] } | null {
  const base = groups.find((g) => g.key === baseKey)
  if (!base || groups.length < 2) return null
  const tau = minOf(groups.map((g) => maxOf(g.records.map((r) => r.time))))
  const mean = restrictedMean(base.steps, tau)
  const items = groups
    .filter((g) => g !== base)
    .map((g) => ({ key: g.key, diff: restrictedMean(g.steps, tau) - mean, p: logRank([base, g])?.p ?? null }))
  // Holm：由小到大乘上剩餘的檢定數，且不能比前一個小
  const tested = items.filter((i): i is typeof i & { p: number } => i.p !== null).sort((a, b) => a.p - b.p)
  let prev = 0
  tested.forEach((it, i) => {
    prev = Math.min(1, Math.max(prev, it.p * (tested.length - i)))
    it.p = prev
  })
  return { tau, items }
}
