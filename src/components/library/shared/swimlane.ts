/**
 * 泳道流程圖（ChptSwimlane）的版面計算與時間統計。
 *
 * - 每個節點屬於一條泳道（部門 / 角色），欄位（col）由流程先後決定：
 *   從起點做深度優先找出回頭的連線（重工、退回），其餘連線構成 DAG，欄位 = 最長路徑的層數；
 *   也可以用 node.col 指定最小欄位。同一泳道同一欄重疊時往後推，並讓後續節點跟著後移。
 * - 時間：每個節點可以有作業時間（分鐘），統計總時間、各泳道時間與最長路徑（關鍵路徑）。
 */

export type SwimNodeType = 'start' | 'step' | 'decision' | 'document' | 'end'

export interface SwimLane {
  id: string
  label: string
}

export interface SwimNode {
  id: string
  /** 所屬泳道 id */
  lane: string
  label: string
  /** 預設 'step' */
  type?: SwimNodeType
  /** 負責人 */
  owner?: string
  /** 作業時間（分鐘） */
  minutes?: number
  /** 最小欄位（從 0 起算）；用來對齊或留空 */
  col?: number
  description?: string
}

export interface SwimEdge {
  from: string
  to: string
  /** 連線文字（例如判斷的「是 / 否」） */
  label?: string
}

export interface SwimPlaced {
  node: SwimNode
  col: number
  /** 泳道索引 */
  row: number
}

export interface SwimLayout {
  placed: Map<string, SwimPlaced>
  /** 欄數 */
  cols: number
  /** 有效的連線（兩端都存在），back 表示回頭的連線（重工、退回） */
  edges: { edge: SwimEdge; index: number; back: boolean }[]
  /** 泳道不存在而略過的節點 id */
  orphans: string[]
}

export function layoutSwimlane(lanes: SwimLane[], nodes: SwimNode[], edges: SwimEdge[]): SwimLayout {
  const laneIndex = new Map(lanes.map((l, i) => [l.id, i]))
  const valid = nodes.filter((n) => laneIndex.has(n.lane))
  const orphans = nodes.filter((n) => !laneIndex.has(n.lane)).map((n) => n.id)
  const byId = new Map(valid.map((n) => [n.id, n]))
  const list = edges.map((edge, index) => ({ edge, index, back: false })).filter((e) => byId.has(e.edge.from) && byId.has(e.edge.to) && e.edge.from !== e.edge.to)

  const out = new Map<string, typeof list>()
  const indeg = new Map(valid.map((n) => [n.id, 0]))
  for (const e of list) {
    if (!out.has(e.edge.from)) out.set(e.edge.from, [])
    out.get(e.edge.from)!.push(e)
    indeg.set(e.edge.to, indeg.get(e.edge.to)! + 1)
  }

  // 回頭的連線：從起點（type start，其次沒有入邊的節點，最後其他）深度優先，指向堆疊中節點的就是回頭
  const state = new Map<string, 1 | 2>()
  const visit = (id: string) => {
    state.set(id, 1)
    for (const e of out.get(id) ?? []) {
      const s = state.get(e.edge.to)
      if (s === 1) e.back = true
      else if (!s) visit(e.edge.to)
    }
    state.set(id, 2)
  }
  const roots = [...valid.filter((n) => n.type === 'start'), ...valid.filter((n) => n.type !== 'start' && indeg.get(n.id) === 0), ...valid]
  for (const n of roots) if (!state.has(n.id)) visit(n.id)

  const forward = list.filter((e) => !e.back)
  const col = new Map(valid.map((n) => [n.id, Math.max(0, Math.floor(n.col ?? 0))]))
  // 交替做「後繼至少在前一欄之後」與「同泳道不重疊」直到穩定（有上限，避免異常資料無限迴圈）
  const order = new Map(valid.map((n, i) => [n.id, i]))
  for (let iter = 0; iter < valid.length * 4 + 8; iter++) {
    let changed = false
    for (let pass = 0; pass < valid.length; pass++) {
      let moved = false
      for (const e of forward) {
        const need = col.get(e.edge.from)! + 1
        if (col.get(e.edge.to)! < need) {
          col.set(e.edge.to, need)
          moved = true
        }
      }
      if (!moved) break
      changed = true
    }
    const taken = new Map<number, Set<number>>()
    const sorted = [...valid].sort((a, b) => col.get(a.id)! - col.get(b.id)! || order.get(a.id)! - order.get(b.id)!)
    for (const n of sorted) {
      const row = laneIndex.get(n.lane)!
      if (!taken.has(row)) taken.set(row, new Set())
      const set = taken.get(row)!
      let c = col.get(n.id)!
      while (set.has(c)) c++
      if (c !== col.get(n.id)) {
        col.set(n.id, c)
        changed = true
      }
      set.add(c)
    }
    if (!changed) break
  }

  const placed = new Map<string, SwimPlaced>()
  let cols = 0
  for (const n of valid) {
    const c = col.get(n.id)!
    placed.set(n.id, { node: n, col: c, row: laneIndex.get(n.lane)! })
    cols = Math.max(cols, c + 1)
  }
  return { placed, cols, edges: list, orphans }
}

const minutesOf = (n: SwimNode) => (typeof n.minutes === 'number' && Number.isFinite(n.minutes) && n.minutes > 0 ? n.minutes : 0)

/** 總時間與各泳道時間（分鐘） */
export function swimTotals(lanes: SwimLane[], nodes: SwimNode[]): { total: number; byLane: Record<string, number> } {
  const byLane: Record<string, number> = Object.fromEntries(lanes.map((l) => [l.id, 0]))
  let total = 0
  for (const n of nodes) {
    if (!(n.lane in byLane)) continue
    byLane[n.lane] += minutesOf(n)
    total += minutesOf(n)
  }
  return { total, byLane }
}

/** 最長路徑（關鍵路徑）：不含回頭連線，作業時間加總最大的一條 */
export function swimLongestPath(layout: SwimLayout): { minutes: number; path: string[] } {
  const ids = [...layout.placed.keys()].sort((a, b) => layout.placed.get(a)!.col - layout.placed.get(b)!.col)
  const best = new Map<string, { minutes: number; prev: string | null }>()
  const incoming = new Map<string, string[]>()
  for (const e of layout.edges) {
    if (e.back) continue
    if (!incoming.has(e.edge.to)) incoming.set(e.edge.to, [])
    incoming.get(e.edge.to)!.push(e.edge.from)
  }
  let end: string | null = null
  for (const id of ids) {
    let prev: string | null = null
    let base = 0
    for (const p of incoming.get(id) ?? []) {
      const b = best.get(p)
      if (b && b.minutes > base) {
        base = b.minutes
        prev = p
      } else if (b && prev === null) prev = p
    }
    const m = base + minutesOf(layout.placed.get(id)!.node)
    best.set(id, { minutes: m, prev })
    // 同分時取後面的節點，讓路徑走到結束（結束節點通常是 0 分鐘）
    if (end === null || m >= best.get(end)!.minutes) end = id
  }
  const path: string[] = []
  for (let cur = end; cur !== null; cur = best.get(cur)!.prev) path.unshift(cur)
  return { minutes: end === null ? 0 : best.get(end)!.minutes, path }
}
