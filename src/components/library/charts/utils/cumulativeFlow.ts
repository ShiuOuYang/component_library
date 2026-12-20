/**
 * 累積流量圖（Cumulative Flow Diagram, CFD）的計算。
 *
 * 輸入是每天（或每個時間點）各階段「目前有幾件」的快照，階段依流程順序排列，最後一個是完成（只增不減）。
 * - 到達第 k 階段的累計件數 = 第 k 階段之後（含）所有階段的件數加總；圖上第 k 條帶狀的上緣就是它
 * - 在製（WIP）= 到達起算階段的累計 − 完成的累計（兩條線的垂直距離）
 * - 產出率（throughput）= 期間內完成件數 ÷ 天數
 * - 交期（lead time）：利特爾法則 平均 WIP ÷ 產出率；也可以直接在圖上量水平距離——
 *   某天累計到達 N 件，完成的累計要到哪一天才追上 N（以線性內插求出）
 * - 瓶頸：起算階段到完成之前，期間內件數增加最多的階段（帶狀越來越寬）
 */

export interface CfdSnapshot {
  /** 日期（ISO 格式，例如 '2026-11-02' 或完整時間） */
  date: string
  /** 各階段目前的件數；完成階段是累計數 */
  counts: Record<string, number>
}

export interface CfdPoint {
  date: string
  /** 時間（毫秒） */
  t: number
  /** 依 stages 順序的件數 */
  counts: number[]
  /** cum[k] = 到達第 k 階段的累計件數 */
  cum: number[]
  /** 到達起算階段的累計 */
  arrivals: number
  /** 完成的累計 */
  departures: number
  wip: number
  /** 這天到達的件數要幾天才全部完成（水平距離，天）；之後的資料還追不上時為 null */
  leadTime: number | null
}

export interface CfdBottleneck {
  stage: string
  from: number
  to: number
}

export interface CfdSummary {
  /** 資料涵蓋的天數 */
  days: number
  /** 平均在製 */
  avgWip: number
  /** 每天完成件數；天數為 0 時為 null */
  throughput: number | null
  /** 每天到達件數；天數為 0 時為 null */
  arrivalRate: number | null
  /** 利特爾法則估算的交期（天）；產出率為 0 時為 null */
  leadTime: number | null
  /** 圖上量到的平均交期（天）；沒有任何一天追得上時為 null */
  observedLeadTime: number | null
  /** 期間內 WIP 增加最多的階段；沒有任何階段增加時為 null */
  bottleneck: CfdBottleneck | null
}

const DAY = 86_400_000
const countOf = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0)

/** 起算階段（承諾點）的位置：給了就用，否則三個階段以上時跳過第一個（待辦），否則第一個 */
export function cfdStartIndex(stages: string[], startStage?: string | null): number {
  if (startStage) {
    const i = stages.indexOf(startStage)
    if (i >= 0) return i
  }
  return stages.length > 2 ? 1 : 0
}

/** 每個時間點的累計、WIP 與交期（依日期排序，無法解析的日期略過） */
export function cfdPoints(data: CfdSnapshot[], stages: string[], startStage?: string | null): CfdPoint[] {
  if (!stages.length) return []
  const s0 = cfdStartIndex(stages, startStage)
  const last = stages.length - 1
  const pts = data
    .map((d) => ({ d, t: Date.parse(d.date) }))
    .filter((x) => Number.isFinite(x.t))
    .sort((a, b) => a.t - b.t)
    .map(({ d, t }) => {
      const counts = stages.map((s) => countOf(d.counts?.[s]))
      const cum: number[] = new Array(stages.length)
      let acc = 0
      for (let k = last; k >= 0; k--) {
        acc += counts[k]
        cum[k] = acc
      }
      return { date: d.date, t, counts, cum, arrivals: cum[s0], departures: cum[last], wip: cum[s0] - cum[last], leadTime: null as number | null }
    })
  for (let i = 0; i < pts.length; i++) {
    const target = pts[i].arrivals
    if (pts[i].departures >= target) {
      pts[i].leadTime = 0
      continue
    }
    for (let j = i + 1; j < pts.length; j++) {
      if (pts[j].departures >= target) {
        const a = pts[j - 1]
        const b = pts[j]
        // a 還沒追上、b 追上了，所以 b.departures > a.departures，f 落在 (0, 1]
        const f = (target - a.departures) / (b.departures - a.departures)
        const t = a.t + f * (b.t - a.t)
        pts[i].leadTime = (t - pts[i].t) / DAY
        break
      }
    }
  }
  return pts
}

export function summarizeFlow(points: CfdPoint[], stages: string[], startStage?: string | null): CfdSummary {
  if (!points.length) return { days: 0, avgWip: 0, throughput: null, arrivalRate: null, leadTime: null, observedLeadTime: null, bottleneck: null }
  const first = points[0]
  const end = points[points.length - 1]
  const days = (end.t - first.t) / DAY
  const avgWip = points.reduce((s, p) => s + p.wip, 0) / points.length
  const throughput = days > 0 ? (end.departures - first.departures) / days : null
  const arrivalRate = days > 0 ? (end.arrivals - first.arrivals) / days : null
  const leadTime = throughput !== null && throughput > 0 ? avgWip / throughput : null
  const observed = points.map((p) => p.leadTime).filter((v): v is number => v !== null)
  const s0 = cfdStartIndex(stages, startStage)
  let bottleneck: CfdBottleneck | null = null
  for (let k = s0; k < stages.length - 1; k++) {
    const grow = end.counts[k] - first.counts[k]
    if (grow > 0 && (!bottleneck || grow > bottleneck.to - bottleneck.from)) bottleneck = { stage: stages[k], from: first.counts[k], to: end.counts[k] }
  }
  return {
    days,
    avgWip,
    throughput,
    arrivalRate,
    leadTime,
    observedLeadTime: observed.length ? observed.reduce((s, v) => s + v, 0) / observed.length : null,
    bottleneck,
  }
}

/** 一段期間的摘要：期間內的平均 WIP、產出率、瓶頸，加上新進、完成件數與 WIP 變化 */
export interface CfdRangeSummary extends CfdSummary {
  from: string
  to: string
  /** 期間內新到達起算階段的件數 */
  arrived: number
  /** 期間內完成的件數 */
  completed: number
  /** 期末 WIP − 期初 WIP */
  wipChange: number
}

/** 第 i0 到 i1 個時間點（含兩端，順序不拘）的摘要；沒有資料時為 null */
export function summarizeCfdRange(points: CfdPoint[], stages: string[], i0: number, i1: number, startStage?: string | null): CfdRangeSummary | null {
  if (!points.length) return null
  const clamp = (i: number) => Math.max(0, Math.min(points.length - 1, Math.round(i)))
  const a = clamp(Math.min(i0, i1))
  const b = clamp(Math.max(i0, i1))
  const first = points[a]
  const end = points[b]
  return {
    ...summarizeFlow(points.slice(a, b + 1), stages, startStage),
    from: first.date,
    to: end.date,
    arrived: end.arrivals - first.arrivals,
    completed: end.departures - first.departures,
    wipChange: end.wip - first.wip,
  }
}
