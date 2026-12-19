/**
 * 化學品洩漏應變：依危害類別與洩漏量判斷規模，給出隔離距離、防護等級、吸附材與應變步驟。
 * 數值為現場第一線的保守預設，實際以廠內緊急應變計畫與安全資料表（SDS）為準。
 */
import type { ChemClass } from './chemStorage'

export type SpillSize = 'small' | 'large'
export type SpillPpe = 'basic' | 'chemical' | 'scba'
export type SpillKit = 'universal' | 'acid' | 'base' | 'solvent' | 'dry'
export type SpillStepKey =
  | 'alert'
  | 'evacuate'
  | 'isolate'
  | 'ignition'
  | 'notify'
  | 'ppe'
  | 'contain'
  | 'neutralize'
  | 'absorb'
  | 'collect'
  | 'decon'
  | 'handover'
  | 'report'

/** 各類別可由現場人員自行處理的最大洩漏量（公升）；取所含類別中最小者 */
export const SPILL_SMALL_LIMITS: Readonly<Record<ChemClass, number>> = {
  toxic: 1,
  waterReactive: 1,
  flammable: 5,
  oxidizer: 5,
  acid: 10,
  base: 10,
  general: 20,
}

export interface SpillInput {
  classes: readonly ChemClass[]
  /** 洩漏量（公升） */
  volume: number
  /** 是否在室內 */
  indoor?: boolean
}

export interface SpillPlan {
  size: SpillSize
  /** 自行處理上限（公升） */
  limit: number
  /** 建議隔離半徑（公尺） */
  isolation: number
  ppe: SpillPpe
  kit: SpillKit
  /** 禁止用水 */
  noWater: boolean
  /** 需要撤離區域 */
  evacuate: boolean
  steps: SpillStepKey[]
}

const has = (c: readonly ChemClass[], k: ChemClass) => c.includes(k)

/** 依類別與洩漏量算出應變計畫 */
export function spillPlan(input: SpillInput, limits: Readonly<Record<ChemClass, number>> = SPILL_SMALL_LIMITS): SpillPlan {
  const c = input.classes.length ? input.classes : (['general'] as const)
  const limit = Math.min(...c.map((k) => limits[k]))
  const size: SpillSize = input.volume > limit ? 'large' : 'small'
  const hot = has(c, 'toxic') || has(c, 'flammable')
  const isolation = (size === 'large' ? 25 : 5) * (hot ? 2 : 1)
  const ppe: SpillPpe = has(c, 'toxic') && size === 'large' ? 'scba' : size === 'large' || c.some((k) => k !== 'general' && k !== 'flammable') ? 'chemical' : 'basic'
  const kit: SpillKit = has(c, 'waterReactive') ? 'dry' : has(c, 'acid') ? 'acid' : has(c, 'base') ? 'base' : has(c, 'flammable') ? 'solvent' : 'universal'
  const noWater = has(c, 'waterReactive')
  const evacuate = size === 'large' && (input.indoor !== false || has(c, 'toxic'))
  const ignition: SpillStepKey[] = has(c, 'flammable') ? ['ignition'] : []
  const steps: SpillStepKey[] =
    size === 'large'
      ? ['alert', ...(evacuate ? (['evacuate'] as const) : []), 'isolate', ...ignition, 'notify', 'handover', 'report']
      : ['alert', 'isolate', ...ignition, 'ppe', 'contain', kit === 'acid' || kit === 'base' ? 'neutralize' : 'absorb', 'collect', 'decon', 'report']
  return { size, limit, isolation, ppe, kit, noWater, evacuate, steps }
}

export interface SpillRecord {
  id: string
  /** 化學品 id */
  chemical: string
  name: string
  classes: ChemClass[]
  volume: number
  indoor: boolean
  size: SpillSize
  /** 開始應變時間 ms */
  startedAt: number
  /** 已完成步驟與時間 */
  steps: { key: SpillStepKey; at: number }[]
  doneAt?: number
  by?: string
}

/** 下一個應變編號 SP-YYMMDD-NNN */
export function nextSpillId(records: readonly { id: string }[], now = Date.now()): string {
  const d = new Date(now)
  const p = (n: number) => String(n).padStart(2, '0')
  const prefix = `SP-${p(d.getFullYear() % 100)}${p(d.getMonth() + 1)}${p(d.getDate())}-`
  const max = records.reduce((m, r) => (r.id.startsWith(prefix) ? Math.max(m, Number(r.id.slice(prefix.length)) || 0) : m), 0)
  return prefix + String(max + 1).padStart(3, '0')
}

export type SpillRejectKind = 'noChemical' | 'badVolume' | 'notStarted' | 'order'
