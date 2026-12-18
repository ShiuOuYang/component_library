/**
 * 紅外線熱影像巡檢：依 NETA MTS 溫差表把熱點分成 4 個優先等級。
 * 參考溫度可取「相同負載的同類元件」或「環境溫度」，兩者的級距不同；可依負載率以 I² 換算到滿載溫升。
 */

export type ThermoComponent = 'breaker' | 'busbar' | 'cable' | 'connection' | 'motor' | 'transformer' | 'other'
export const THERMO_COMPONENTS: readonly ThermoComponent[] = ['breaker', 'busbar', 'cable', 'connection', 'motor', 'transformer', 'other']

/** similar：與同類元件比較；ambient：與環境溫度比較 */
export type ThermoRefKind = 'similar' | 'ambient'

/** 0 表示正常；1 最嚴重（立即處理） */
export type ThermoPriority = 0 | 1 | 2 | 3 | 4

export interface ThermoPoint {
  id: string
  name: string
  component: ThermoComponent
  /** 位置，例如盤名 */
  location?: string
  /** 最高容許溫度 °C，量到超過即列為 1 級 */
  maxTemp?: number
}

export interface ThermoReading {
  /** 熱點溫度 °C */
  hot: number
  /** 參考溫度 °C */
  ref: number
  refKind: ThermoRefKind
  /** 負載率 %（實際電流／額定電流），不給表示不修正 */
  load?: number | null
}

export interface ThermoEvaluation {
  /** 溫差 °C（四捨五入到 0.1） */
  delta: number
  /** 換算到滿載的溫差 °C */
  corrected: number
  priority: ThermoPriority
  /** 超過最高容許溫度 */
  overMax: boolean
  /** 負載低於 lowLoad%，換算不可靠 */
  lowLoad: boolean
}

export interface ThermoFinding extends ThermoEvaluation {
  id: string
  pointId: string
  at: number
  reading: ThermoReading
  /** 應完成修復的時間；正常為 undefined */
  dueAt?: number
  resolvedAt?: number
  note?: string
  by?: string
}

/** NETA 級距：溫差「大於」這些值依序為 4、3、2、1 級（similar 沒有 2 級） */
export const THERMO_BANDS: Record<ThermoRefKind, readonly [number, number, number | null, number]> = {
  similar: [0, 3, null, 15],
  ambient: [0, 10, 20, 40],
}

/** 各等級的修復期限（天）；0 為立即 */
export const THERMO_DUE_DAYS: Record<1 | 2 | 3 | 4, number> = { 1: 0, 2: 7, 3: 30, 4: 90 }

const r1 = (v: number) => Math.round(v * 10) / 10

/** 依負載率以 I² 換算到滿載溫升 */
export function thermoLoadCorrect(delta: number, load?: number | null): number {
  if (load == null || load <= 0 || load >= 100) return delta
  return r1(delta * (100 / load) ** 2)
}

/** 依溫差分級 */
export function thermoClassify(delta: number, refKind: ThermoRefKind): ThermoPriority {
  const [p4, p3, p2, p1] = THERMO_BANDS[refKind]
  if (delta > p1) return 1
  if (p2 !== null && delta > p2) return 2
  if (delta > p3) return 3
  if (delta >= 1 && delta > p4) return 4
  return 0
}

export function thermoEvaluate(r: ThermoReading, point?: Pick<ThermoPoint, 'maxTemp'>, opts: { lowLoad?: number } = {}): ThermoEvaluation {
  const delta = r1(Math.max(0, r.hot - r.ref))
  const corrected = thermoLoadCorrect(delta, r.load)
  const overMax = point?.maxTemp !== undefined && r.hot >= point.maxTemp
  const lowLoad = r.load != null && r.load < (opts.lowLoad ?? 40)
  return { delta, corrected, priority: overMax ? 1 : thermoClassify(corrected, r.refKind), overMax, lowLoad }
}

export type ThermoRejectKind = 'noPoint' | 'noReadings' | 'notFound' | 'resolved'

/** 讀值是否齊全 */
export function checkThermoReading(r: { hot?: number | null; ref?: number | null; load?: number | null }): 'noReadings' | null {
  const num = (v: number | null | undefined) => typeof v === 'number' && Number.isFinite(v)
  if (!num(r.hot) || !num(r.ref)) return 'noReadings'
  if (r.load != null && (!num(r.load) || r.load <= 0)) return 'noReadings'
  return null
}

/** 未修復且有問題的發現，依等級再依期限排序 */
export function thermoOpenFindings(findings: readonly ThermoFinding[]): ThermoFinding[] {
  return findings
    .filter((f) => f.priority > 0 && f.resolvedAt === undefined)
    .sort((a, b) => a.priority - b.priority || (a.dueAt ?? 0) - (b.dueAt ?? 0))
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個發現編號：TH-年月日-流水號 */
export function nextThermoId(findings: readonly ThermoFinding[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `TH-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const f of findings) if (f.id.startsWith(prefix)) n = Math.max(n, Number(f.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
