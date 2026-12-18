/**
 * 紙箱堆疊強度：以 McKee 簡化公式估算抗壓強度 BCT = 5.87 × ECT × √(厚度 × 周長)（N；ECT 單位 N/mm = kN/m，厚度與周長 mm），
 * 再乘上存放天數、相對溼度、堆疊方式、懸空等環境係數得有效強度，與上方紙箱重量 × 安全係數比較，求最多可堆幾層。
 * 環境係數為常用經驗值，實際以試驗為準；有實測 BCT 時可直接輸入。
 */

export type StackPattern = 'column' | 'interlock'

export interface StackInput {
  /** 箱長、箱寬 mm */
  length: number
  width: number
  /** 紙板厚度 mm */
  caliper: number
  /** 邊壓強度 kN/m */
  ect: number
  /** 實測抗壓強度 N（有值時不用公式） */
  measuredBct?: number
  /** 每箱毛重 kg */
  weight: number
  /** 預計堆疊層數（含最底層） */
  layers: number
  /** 存放天數 */
  days?: number
  /** 相對溼度 % */
  humidity?: number
  pattern?: StackPattern
  /** 箱子懸空超出棧板 */
  overhang?: boolean
  /** 安全係數 */
  safety?: number
}

export interface StackFactors {
  days: number
  humidity: number
  pattern: number
  overhang: number
}

export interface StackResult {
  /** 抗壓強度 N */
  bct: number
  factors: StackFactors
  /** 有效強度 N */
  effective: number
  /** 最底層承受的重量 N（上方 layers − 1 箱） */
  load: number
  /** 有效強度 ÷ 承重；只有一層時為 Infinity */
  ratio: number
  /** 最多可堆層數 */
  maxLayers: number
  pass: boolean
}

export type StackRejectKind = 'noBox' | 'noBoard' | 'noWeight' | 'noLayers'

const G = 9.81
const DAY_STEPS: [number, number][] = [
  [1, 1],
  [10, 0.65],
  [30, 0.6],
  [90, 0.55],
  [180, 0.5],
]
const RH_STEPS: [number, number][] = [
  [50, 1],
  [60, 0.9],
  [70, 0.8],
  [80, 0.7],
  [90, 0.6],
]

/** 依門檻表取係數：不超過第一欄門檻的最小一列 */
function step(table: [number, number][], v: number): number {
  for (const [limit, f] of table) if (v <= limit) return f
  return table[table.length - 1][1]
}

/** 環境係數 */
export function stackFactors(input: Pick<StackInput, 'days' | 'humidity' | 'pattern' | 'overhang'>): StackFactors {
  return {
    days: step(DAY_STEPS, input.days ?? 0),
    humidity: step(RH_STEPS, input.humidity ?? 50),
    pattern: input.pattern === 'interlock' ? 0.6 : 1,
    overhang: input.overhang ? 0.75 : 1,
  }
}

/** McKee 抗壓強度 N */
export function mckeeBct(ect: number, caliper: number, length: number, width: number): number {
  return 5.87 * ect * Math.sqrt(caliper * 2 * (length + width))
}

/** 計算堆疊結果 */
export function stackStrength(input: StackInput): StackResult {
  const bct = Math.round(input.measuredBct ?? mckeeBct(input.ect, input.caliper, input.length, input.width))
  const factors = stackFactors(input)
  const effective = Math.round(bct * factors.days * factors.humidity * factors.pattern * factors.overhang)
  const safety = input.safety ?? 1
  const boxN = input.weight * G
  const load = Math.round(boxN * Math.max(0, input.layers - 1))
  const ratio = load > 0 ? effective / load : Infinity
  const maxLayers = boxN > 0 ? Math.floor(effective / (boxN * safety)) + 1 : Infinity
  return { bct, factors, effective, load, ratio, maxLayers, pass: input.layers <= maxLayers }
}

/** 計算前檢查 */
export function checkStackInput(input: Partial<StackInput>): StackRejectKind | null {
  const pos = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n > 0
  if (!pos(input.measuredBct)) {
    if (!pos(input.length) || !pos(input.width)) return 'noBox'
    if (!pos(input.caliper) || !pos(input.ect)) return 'noBoard'
  }
  if (!pos(input.weight)) return 'noWeight'
  if (!pos(input.layers)) return 'noLayers'
  return null
}

export interface StackRecord {
  id: string
  at: number
  sku: string
  input: StackInput
  result: StackResult
  by?: string
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個評估編號：SS-年月日-流水號 */
export function nextStackId(records: readonly StackRecord[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `SS-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const r of records) if (r.id.startsWith(prefix)) n = Math.max(n, Number(r.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
