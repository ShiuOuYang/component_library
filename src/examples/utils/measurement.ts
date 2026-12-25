/**
 * 量測記錄表（ChptMeasurementSheet）的規格與判定。
 *
 * 每個量測特性（尺寸、外觀…）有規格：
 * - 計量值：標準值 + 上下公差（nominal、tolUpper、tolLower），或直接給上下限（lower、upper）；只給一邊是單邊規格
 * - 計數值（type: 'attribute'）：判定 OK / NG
 * 多個樣品逐一量測，每一格自動判定；整張表全部填完且沒有不合格才是「合格」。
 */

export type MeasureCharType = 'variable' | 'attribute'
/** 特殊特性：CC 關鍵特性、SC 重要特性 */
export type MeasureCharClass = 'CC' | 'SC'

export interface MeasureChar {
  id: string
  label: string
  /** 圖面上的球號 */
  balloon?: string | number
  /** 預設 'variable' */
  type?: MeasureCharType
  nominal?: number
  /** 上公差（例如 +0.05） */
  tolUpper?: number
  /** 下公差（例如 −0.05，負數） */
  tolLower?: number
  /** 下限；有給時優先於 nominal + tolLower */
  lower?: number | null
  /** 上限；有給時優先於 nominal + tolUpper */
  upper?: number | null
  unit?: string
  /** 顯示的小數位數；不給時依公差推算 */
  decimals?: number
  /** 量測方法 / 量具（例如「卡尺」「CMM」） */
  method?: string
  charClass?: MeasureCharClass
}

/** 每個特性一列，每個樣品一格；計量值為數字，計數值為 'OK' / 'NG'，沒量為 null */
export type MeasureValues = Record<string, (number | string | null)[]>

export type MeasureJudgement = 'ok' | 'ng' | 'empty' | 'invalid'

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** 規格上下限（沒有的那一邊為 null） */
export function measureLimits(c: MeasureChar): { lsl: number | null; usl: number | null } {
  const lsl = isNum(c.lower) ? c.lower : isNum(c.nominal) && isNum(c.tolLower) ? c.nominal + c.tolLower : null
  const usl = isNum(c.upper) ? c.upper : isNum(c.nominal) && isNum(c.tolUpper) ? c.nominal + c.tolUpper : null
  return { lsl, usl }
}

/** 數字的顯示位數：給了就用，否則取規格各數值中最多的小數位數 */
export function measureDecimals(c: MeasureChar): number {
  if (isNum(c.decimals)) return c.decimals
  const places = (n: number | null | undefined) => (isNum(n) ? (String(n).split('.')[1] ?? '').length : 0)
  return Math.max(places(c.nominal), places(c.tolUpper), places(c.tolLower), places(c.lower), places(c.upper))
}

/** 把輸入轉成值：空白為 null；計量值無法解析時保留原字串（判定為 invalid） */
export function parseMeasure(c: MeasureChar, raw: string): number | string | null {
  const s = raw.trim()
  if (!s) return null
  if (c.type === 'attribute') {
    const u = s.toUpperCase()
    return u === 'OK' || u === 'NG' ? u : s
  }
  // 中文鍵盤打的全形數字、「12。5」也收
  const n = Number(s.normalize('NFKC').replace(/,/g, '').replace(/\u3002/g, '.').replace(/\u2212/g, '-'))
  return Number.isFinite(n) ? n : s
}

/** 判定一格 */
export function judgeMeasure(c: MeasureChar, v: number | string | null | undefined): MeasureJudgement {
  if (v === null || v === undefined || v === '') return 'empty'
  if (c.type === 'attribute') return v === 'OK' ? 'ok' : v === 'NG' ? 'ng' : 'invalid'
  if (!isNum(v)) return 'invalid'
  const { lsl, usl } = measureLimits(c)
  // 比較前四捨五入到 1e-9，避免 10.05 被浮點誤差判成超出 10.05
  const x = Math.round(v * 1e9) / 1e9
  if (lsl !== null && x < Math.round(lsl * 1e9) / 1e9) return 'ng'
  if (usl !== null && x > Math.round(usl * 1e9) / 1e9) return 'ng'
  return 'ok'
}

/**
 * 在公差帶中的位置：−1 = 下限、0 = 中心、+1 = 上限（超出時絕對值 > 1）。
 * 單邊規格或沒有規格時為 null。
 */
export function tolerancePosition(c: MeasureChar, v: number): number | null {
  const { lsl, usl } = measureLimits(c)
  if (lsl === null || usl === null || usl <= lsl) return null
  const mid = (lsl + usl) / 2
  return (v - mid) / ((usl - lsl) / 2)
}

export interface MeasureCharSummary {
  id: string
  measured: number
  ng: number
  invalid: number
  min: number | null
  max: number | null
  mean: number | null
  /** 最偏離中心的位置（|tolerancePosition| 最大的那個）；不適用時為 null */
  worst: number | null
}

export type MeasureVerdict = 'pass' | 'fail' | 'incomplete'

export interface MeasureSummary {
  chars: MeasureCharSummary[]
  /** 總格數 = 特性數 × 樣品數 */
  total: number
  filled: number
  ng: number
  invalid: number
  verdict: MeasureVerdict
  /** 有不合格的樣品（從 0 起算） */
  ngSamples: number[]
}

export function summarizeMeasure(chars: MeasureChar[], values: MeasureValues, samples: number): MeasureSummary {
  let filled = 0
  let ng = 0
  let invalid = 0
  const ngSamples = new Set<number>()
  const out: MeasureCharSummary[] = chars.map((c) => {
    const row = values[c.id] ?? []
    let measured = 0
    let cNg = 0
    let cInvalid = 0
    const nums: number[] = []
    let worst: number | null = null
    for (let i = 0; i < samples; i++) {
      const v = row[i] ?? null
      const j = judgeMeasure(c, v)
      if (j === 'empty') continue
      measured++
      if (j === 'ng') {
        cNg++
        ngSamples.add(i)
      }
      if (j === 'invalid') cInvalid++
      if (isNum(v)) {
        nums.push(v)
        const p = tolerancePosition(c, v)
        if (p !== null && (worst === null || Math.abs(p) > Math.abs(worst))) worst = p
      }
    }
    filled += measured
    ng += cNg
    invalid += cInvalid
    return {
      id: c.id,
      measured,
      ng: cNg,
      invalid: cInvalid,
      min: nums.length ? Math.min(...nums) : null,
      max: nums.length ? Math.max(...nums) : null,
      mean: nums.length ? nums.reduce((s, v) => s + v, 0) / nums.length : null,
      worst,
    }
  })
  const total = chars.length * samples
  return {
    chars: out,
    total,
    filled,
    ng,
    invalid,
    verdict: ng > 0 ? 'fail' : filled === total && invalid === 0 && total > 0 ? 'pass' : 'incomplete',
    ngSamples: [...ngSamples].sort((a, b) => a - b),
  }
}
