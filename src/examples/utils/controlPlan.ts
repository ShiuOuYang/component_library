import { actionPriority, rpnOf, type FmeaRow } from '@/components/library/shared/fmea'

/**
 * 控制計畫（Control Plan）：每個工序的每個產品 / 製程特性，要怎麼量、多久量一次、量了怎麼管、不合格時怎麼反應。
 *
 * - 檢查：特殊特性（CC / SC）一定要有反應計畫；每一列都要有量測方法與頻率
 * - 與 FMEA 的連結：高風險的失效模式（AP = H、RPN 達門檻，或標了特殊特性）應該在控制計畫裡有對應的管制列（以 fmeaId 對應），
 *   沒有的列為「未涵蓋」，可以一鍵帶成新的管制列
 */

export interface ControlPlanRow {
  id: string
  /** 工序（例如「20 SMT 貼片」）；同一工序的列合併顯示 */
  process: string
  /** 特性 */
  characteristic: string
  /** 產品特性或製程特性 */
  kind?: 'product' | 'process'
  /** 特殊特性：CC 關鍵、SC 重要 */
  special?: 'CC' | 'SC' | null
  /** 規格 / 公差 */
  spec?: string
  /** 量測方法 / 量具 */
  method?: string
  /** 抽樣數量 */
  sampleSize?: string
  /** 頻率 */
  frequency?: string
  /** 管制方法（SPC、首件、防錯…） */
  control?: string
  /** 反應計畫 */
  reaction?: string
  /** 對應的 FMEA 列 */
  fmeaId?: string
}

export type ControlPlanIssueCode = 'noCharacteristic' | 'noMethod' | 'noFrequency' | 'noReaction' | 'noSpec'

export interface ControlPlanIssue {
  rowId: string
  code: ControlPlanIssueCode
}

const blank = (v: string | undefined) => !v || !v.trim()

export function validateControlPlan(rows: ControlPlanRow[]): ControlPlanIssue[] {
  const out: ControlPlanIssue[] = []
  for (const r of rows) {
    if (blank(r.characteristic)) out.push({ rowId: r.id, code: 'noCharacteristic' })
    if (r.kind !== 'process' && blank(r.spec)) out.push({ rowId: r.id, code: 'noSpec' })
    if (blank(r.method)) out.push({ rowId: r.id, code: 'noMethod' })
    if (blank(r.frequency)) out.push({ rowId: r.id, code: 'noFrequency' })
    if (r.special && blank(r.reaction)) out.push({ rowId: r.id, code: 'noReaction' })
  }
  return out
}

export interface FmeaCoverage {
  /** 高風險且沒有對應管制列的 FMEA 列 */
  uncovered: FmeaRow[]
  /** 高風險的 FMEA 列數 */
  highRisk: number
  /** 已涵蓋的高風險列數 */
  covered: number
}

/** 高風險：AP = H、RPN ≥ 門檻，或標了特殊特性 */
export function isHighRisk(row: FmeaRow, rpnThreshold = 100): boolean {
  return actionPriority(row) === 'H' || rpnOf(row) >= rpnThreshold || !!row.special
}

export function fmeaCoverage(rows: ControlPlanRow[], fmea: FmeaRow[], rpnThreshold = 100): FmeaCoverage {
  const linked = new Set(rows.map((r) => r.fmeaId).filter(Boolean))
  const high = fmea.filter((f) => isHighRisk(f, rpnThreshold))
  const uncovered = high.filter((f) => !linked.has(f.id))
  return { uncovered, highRisk: high.length, covered: high.length - uncovered.length }
}

/** 由 FMEA 列帶出一列控制計畫（工序、特性、特殊特性、現行偵測管制） */
export function rowFromFmea(f: FmeaRow, id: string): ControlPlanRow {
  return {
    id,
    process: f.item,
    characteristic: f.failureMode,
    kind: 'process',
    special: f.special ?? null,
    control: f.detectionControl ?? '',
    fmeaId: f.id,
  }
}

export interface ProcessGroup {
  process: string
  rows: ControlPlanRow[]
}

/** 依工序分組（依工序第一次出現的順序，組內維持原順序） */
export function groupByProcess(rows: ControlPlanRow[]): ProcessGroup[] {
  const map = new Map<string, ControlPlanRow[]>()
  for (const r of rows) {
    const k = r.process.trim()
    if (!map.has(k)) map.set(k, [])
    map.get(k)!.push(r)
  }
  return [...map.entries()].map(([process, list]) => ({ process, rows: list }))
}

/** 在同一工序內上下移動一列（跨工序不移動；不改原陣列） */
export function moveRow(rows: ControlPlanRow[], id: string, dir: -1 | 1): ControlPlanRow[] {
  const i = rows.findIndex((r) => r.id === id)
  if (i < 0) return rows
  const proc = rows[i].process.trim()
  let j = i + dir
  while (j >= 0 && j < rows.length && rows[j].process.trim() !== proc) j += dir
  if (j < 0 || j >= rows.length) return rows
  const next = [...rows]
  ;[next[i], next[j]] = [next[j], next[i]]
  return next
}
