/**
 * 屬性一致性分析（Attribute Agreement Analysis）：多位評估者對同一批零件各判定幾次（良 / 不良、等級…）。
 *
 * - 評估者內：同一位評估者對同一零件的每次判定都一樣的比例
 * - 評估者 vs 標準：同一位評估者對同一零件的每次判定都等於標準答案的比例
 * - 評估者之間：所有評估者、所有次數的判定都一樣的比例
 * - 所有評估者 vs 標準：所有判定都等於標準答案的比例
 * 每個比例附 95% 精確信賴區間（Clopper–Pearson）。
 *
 * Kappa（扣掉碰巧一致的部分；1 = 完全一致，0 = 和亂猜一樣）：
 * - 評估者內、評估者之間：Fleiss' kappa（每個零件的多次判定視為多位評分者）
 * - 評估者 vs 標準、所有評估者 vs 標準：Cohen's kappa（每一次判定與標準配對）
 */
import { incompleteBeta } from './correlation'

export interface AgreementRecord {
  part: string
  appraiser: string
  rating: string
  /** 標準答案；沒有時不做 vs 標準的分析 */
  standard?: string | null
}

export interface AgreementRate {
  matched: number
  inspected: number
  /** 0 ~ 1 */
  rate: number
  lo: number
  hi: number
}

export interface AppraiserAgreement {
  appraiser: string
  /** 評估者內（每個零件至少判定 2 次才算） */
  within: AgreementRate | null
  withinKappa: number
  /** 評估者 vs 標準 */
  vsStandard: AgreementRate | null
  vsStandardKappa: number
  /** 誤判次數：standard → rating → 次數（只記錯的） */
  misclassified: Record<string, Record<string, number>>
  /** 同一零件的判定不一致的零件數 */
  mixed: number
}

export interface PartAgreement {
  part: string
  standard: string | null
  /** 評估者 → 各次判定 */
  ratings: Record<string, string[]>
  /** 所有判定都一樣 */
  allAgree: boolean
  /** 所有判定都等於標準（沒有標準時為 null） */
  allCorrect: boolean | null
}

export interface AgreementAnalysis {
  categories: string[]
  parts: string[]
  appraisers: string[]
  hasStandard: boolean
  /** 每位評估者對每個零件最多判定幾次 */
  trials: number
  byAppraiser: AppraiserAgreement[]
  between: AgreementRate | null
  betweenKappa: number
  allVsStandard: AgreementRate | null
  allVsStandardKappa: number
  details: PartAgreement[]
}

/** Beta 分布的反函數（二分法） */
export function betaInv(p: number, a: number, b: number): number {
  let lo = 0
  let hi = 1
  for (let i = 0; i < 64; i++) {
    const mid = (lo + hi) / 2
    if (incompleteBeta(mid, a, b) < p) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

/** x / n 的 95%（或指定信心水準）Clopper–Pearson 精確信賴區間 */
export function clopperPearson(x: number, n: number, confidence = 0.95): [number, number] {
  if (n <= 0) return [NaN, NaN]
  const alpha = 1 - confidence
  const lo = x === 0 ? 0 : betaInv(alpha / 2, x, n - x + 1)
  const hi = x === n ? 1 : betaInv(1 - alpha / 2, x + 1, n - x)
  return [lo, hi]
}

function rateOf(matched: number, inspected: number): AgreementRate | null {
  if (!inspected) return null
  const [lo, hi] = clopperPearson(matched, inspected)
  return { matched, inspected, rate: matched / inspected, lo, hi }
}

/**
 * Fleiss' kappa。counts[i][j] = 第 i 個對象被判成第 j 類的次數；每個對象的判定次數可以不同（至少 2 次才計入）。
 * 無法計算（例如全部判成同一類）時回傳 NaN。
 */
export function fleissKappa(counts: number[][]): number {
  const rows = counts.filter((r) => r.reduce((s, v) => s + v, 0) >= 2)
  if (!rows.length) return NaN
  const k = rows[0].length
  const total = rows.reduce((s, r) => s + r.reduce((a, b) => a + b, 0), 0)
  const pj = Array.from({ length: k }, (_, j) => rows.reduce((s, r) => s + r[j], 0) / total)
  const pBar =
    rows.reduce((s, r) => {
      const n = r.reduce((a, b) => a + b, 0)
      return s + (r.reduce((a, v) => a + v * v, 0) - n) / (n * (n - 1))
    }, 0) / rows.length
  const pe = pj.reduce((s, p) => s + p * p, 0)
  if (pe >= 1 - 1e-12) return NaN
  return (pBar - pe) / (1 - pe)
}

/** Cohen's kappa（成對的判定）；無法計算時回傳 NaN */
export function cohenKappa(pairs: [string, string][], categories: string[]): number {
  const n = pairs.length
  if (!n) return NaN
  const po = pairs.filter(([a, b]) => a === b).length / n
  const pe = categories.reduce((s, c) => s + (pairs.filter(([a]) => a === c).length / n) * (pairs.filter(([, b]) => b === c).length / n), 0)
  if (pe >= 1 - 1e-12) return NaN
  return (po - pe) / (1 - pe)
}

const firstOrder = <T>(list: T[]) => [...new Set(list)]

/** 分析；categories 可指定類別順序（不給時依出現順序，標準答案的類別也算進去） */
export function analyzeAgreement(records: AgreementRecord[], categories?: string[]): AgreementAnalysis {
  const recs = records.filter((r) => r.part !== '' && r.appraiser !== '' && r.rating !== '')
  const parts = firstOrder(recs.map((r) => r.part))
  const appraisers = firstOrder(recs.map((r) => r.appraiser))
  const standardOf = new Map<string, string>()
  for (const r of recs) if (r.standard !== null && r.standard !== undefined && r.standard !== '' && !standardOf.has(r.part)) standardOf.set(r.part, r.standard)
  const cats = categories?.length ? [...categories] : firstOrder([...recs.map((r) => r.rating), ...standardOf.values()])
  for (const c of [...recs.map((r) => r.rating), ...standardOf.values()]) if (!cats.includes(c)) cats.push(c)
  const hasStandard = standardOf.size > 0
  const catIndex = new Map(cats.map((c, i) => [c, i]))
  const countRow = (ratings: string[]) => {
    const row = new Array<number>(cats.length).fill(0)
    for (const r of ratings) row[catIndex.get(r)!]++
    return row
  }

  // part → appraiser → ratings
  const grid = new Map<string, Map<string, string[]>>()
  for (const r of recs) {
    if (!grid.has(r.part)) grid.set(r.part, new Map())
    const m = grid.get(r.part)!
    if (!m.has(r.appraiser)) m.set(r.appraiser, [])
    m.get(r.appraiser)!.push(r.rating)
  }
  let trials = 0
  for (const m of grid.values()) for (const list of m.values()) trials = Math.max(trials, list.length)

  const byAppraiser: AppraiserAgreement[] = appraisers.map((a) => {
    let wMatched = 0
    let wInspected = 0
    let sMatched = 0
    let sInspected = 0
    let mixed = 0
    const withinRows: number[][] = []
    const pairs: [string, string][] = []
    const misclassified: Record<string, Record<string, number>> = {}
    for (const p of parts) {
      const list = grid.get(p)?.get(a)
      if (!list?.length) continue
      const same = list.every((v) => v === list[0])
      if (list.length >= 2) {
        wInspected++
        if (same) wMatched++
        else mixed++
        withinRows.push(countRow(list))
      }
      const std = standardOf.get(p)
      if (std !== undefined) {
        sInspected++
        if (list.every((v) => v === std)) sMatched++
        for (const v of list) {
          pairs.push([v, std])
          if (v !== std) {
            misclassified[std] ??= {}
            misclassified[std][v] = (misclassified[std][v] ?? 0) + 1
          }
        }
      }
    }
    return {
      appraiser: a,
      within: rateOf(wMatched, wInspected),
      withinKappa: fleissKappa(withinRows),
      vsStandard: hasStandard ? rateOf(sMatched, sInspected) : null,
      vsStandardKappa: hasStandard ? cohenKappa(pairs, cats) : NaN,
      misclassified,
      mixed,
    }
  })

  let bMatched = 0
  let bInspected = 0
  let aMatched = 0
  let aInspected = 0
  const betweenRows: number[][] = []
  const allPairs: [string, string][] = []
  const details: PartAgreement[] = parts.map((p) => {
    const m = grid.get(p)!
    const all = appraisers.flatMap((a) => m.get(a) ?? [])
    const complete = appraisers.every((a) => m.get(a)?.length)
    const allAgree = all.every((v) => v === all[0])
    const std = standardOf.get(p) ?? null
    const allCorrect = std === null ? null : all.every((v) => v === std)
    if (complete && appraisers.length >= 2) {
      bInspected++
      if (allAgree) bMatched++
      betweenRows.push(countRow(all))
    }
    if (complete && std !== null) {
      aInspected++
      if (allCorrect) aMatched++
      for (const v of all) allPairs.push([v, std])
    }
    return { part: p, standard: std, ratings: Object.fromEntries(appraisers.map((a) => [a, m.get(a) ?? []])), allAgree, allCorrect }
  })

  return {
    categories: cats,
    parts,
    appraisers,
    hasStandard,
    trials,
    byAppraiser,
    between: rateOf(bMatched, bInspected),
    betweenKappa: fleissKappa(betweenRows),
    allVsStandard: hasStandard ? rateOf(aMatched, aInspected) : null,
    allVsStandardKappa: hasStandard ? cohenKappa(allPairs, cats) : NaN,
    details,
  }
}

export type KappaLevel = 'excellent' | 'acceptable' | 'poor'

/** 常用的 kappa 判讀：≥ 0.9 很好、≥ 0.7 可接受、其餘需要改善 */
export function kappaLevel(k: number): KappaLevel | null {
  if (!Number.isFinite(k)) return null
  return k >= 0.9 ? 'excellent' : k >= 0.7 ? 'acceptable' : 'poor'
}
