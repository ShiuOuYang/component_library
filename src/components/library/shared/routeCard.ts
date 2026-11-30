/**
 * 製程途程卡（ChptRouteCard）：一張工單依序經過的工序與各站報工。
 *
 * 數量的流向：第一站的投入 = 工單投入數；之後每一站的投入 = 上一站的良品數。
 * 每一站：在製 = 投入 − 良品 − 不良；良率 = 良品 ÷（良品 + 不良）。
 * 整張單：累計良率（1 − 累計不良 ÷ 工單投入）與直通率 RTY（各站良率相乘）。
 */

export interface RouteOp {
  id: string
  /** 工序號（10、20、30…） */
  seq: number | string
  name: string
  /** 工作中心 / 機台 */
  workCenter?: string
  /** 已報工的良品數 */
  good?: number
  /** 已報工的不良數 */
  scrap?: number
  /** 開工時間（有值才算開工；沒報工但已開工也算進行中） */
  startedAt?: number | string | null
  operator?: string
}

export type RouteOpStatus = 'done' | 'running' | 'waiting' | 'pending'

export interface RouteOpState {
  op: RouteOp
  /** 投入（從上一站流下來的數量） */
  received: number
  good: number
  scrap: number
  /** 在製 = 投入 − 良品 − 不良（不小於 0） */
  wip: number
  /** 這一站的良率；還沒有報工時為 null */
  yield: number | null
  /** 報工超過投入的數量（資料有問題） */
  over: number
  status: RouteOpStatus
}

export interface RouteSummary {
  ops: RouteOpState[]
  orderQty: number
  /** 完成數 = 最後一站的良品 */
  completed: number
  scrap: number
  /** 所有站的在製合計 */
  wip: number
  /**
   * 累計良率 = 1 − 累計不良 ÷ 工單投入；沒有報工或投入為 0 時為 null。
   * ⚠️ 不用「完成 ÷（完成 + 不良）」：工單做到一半時完成數還是 0，那樣會顯示 0%。
   *    以投入計算，做到一半也有意義，全部完成時（沒有在製）等於完成 ÷ 投入。
   */
  cumulativeYield: number | null
  /** 直通率：各站良率相乘（只算有報工的站） */
  rty: number | null
  /** 目前在做的站（進行中，沒有就是第一個等待中的站） */
  currentIds: string[]
  /** 完成的站數 */
  doneCount: number
}

const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0)

export function summarizeRoute(ops: RouteOp[], orderQty: number): RouteSummary {
  const states: RouteOpState[] = []
  let received = n(orderQty)
  for (const op of ops) {
    const good = n(op.good)
    const scrap = n(op.scrap)
    const reported = good + scrap
    const over = Math.max(0, reported - received)
    const wip = Math.max(0, received - reported)
    let status: RouteOpStatus
    if (received > 0 && reported >= received) status = 'done'
    else if (reported > 0 || op.startedAt) status = 'running'
    else if (received > 0) status = 'waiting'
    else status = 'pending'
    states.push({ op, received, good, scrap, wip, yield: reported ? good / reported : null, over, status })
    received = good
  }
  const last = states[states.length - 1]
  const completed = last ? last.good : 0
  const scrap = states.reduce((s, x) => s + x.scrap, 0)
  const yields = states.filter((x) => x.yield !== null).map((x) => x.yield!)
  const running = states.filter((x) => x.status === 'running').map((x) => x.op.id)
  const firstWaiting = states.find((x) => x.status === 'waiting')
  return {
    ops: states,
    orderQty: n(orderQty),
    completed,
    scrap,
    wip: states.reduce((s, x) => s + x.wip, 0),
    cumulativeYield: n(orderQty) > 0 && states.some((x) => x.good + x.scrap > 0) ? Math.max(0, 1 - scrap / n(orderQty)) : null,
    rty: yields.length ? yields.reduce((p, y) => p * y, 1) : null,
    currentIds: running.length ? running : firstWaiting ? [firstWaiting.op.id] : [],
    doneCount: states.filter((x) => x.status === 'done').length,
  }
}

/**
 * 報工：在某一站加上良品與不良。超過可報工數量（在製）時不寫入，回傳 'over'；
 * 數量不合法（負數、非整數、兩者皆 0）回傳 'invalid'。成功時回傳新的工序陣列。
 */
export function reportRoute(
  ops: RouteOp[],
  orderQty: number,
  opId: string,
  good: number,
  scrap: number,
  meta: { operator?: string; at?: number } = {},
): RouteOp[] | 'over' | 'invalid' {
  const ok = (v: number) => Number.isInteger(v) && v >= 0
  if (!ok(good) || !ok(scrap) || good + scrap === 0) return 'invalid'
  const state = summarizeRoute(ops, orderQty).ops.find((s) => s.op.id === opId)
  if (!state) return 'invalid'
  if (good + scrap > state.wip) return 'over'
  return ops.map((op) =>
    op.id === opId
      ? {
          ...op,
          good: n(op.good) + good,
          scrap: n(op.scrap) + scrap,
          startedAt: op.startedAt ?? meta.at ?? Date.now(),
          ...(meta.operator ? { operator: meta.operator } : {}),
        }
      : op,
  )
}
