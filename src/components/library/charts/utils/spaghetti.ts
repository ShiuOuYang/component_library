/**
 * 動線圖（Spaghetti diagram）：人員或物料在廠區內的移動路線。
 *
 * - 站點（工作站、料架、倉庫…）有平面座標（公尺）；路線是依序經過的站點，count 是每班走幾趟
 * - 距離：直線（euclidean）或沿走道的直角距離（manhattan）
 * - 重複路段：同一對站點之間（不分方向）被走過 2 趟以上
 * - 交叉：不共用端點的兩段路線在平面上相交（動線互相干擾、容易碰撞的地方）
 * - 改善前後比較：總距離、趟數、交叉點數的差異
 */

export interface SpaghettiStation {
  id: string
  label: string
  /** 中心座標（公尺） */
  x: number
  y: number
  /** 方框大小（公尺；預設 2 × 1.4） */
  w?: number
  h?: number
}

export interface SpaghettiRoute {
  id: string
  label: string
  /** 依序經過的站點 id */
  stops: string[]
  /** 每班走幾趟（預設 1） */
  count?: number
  color?: string
}

export type SpaghettiMetric = 'euclidean' | 'manhattan'

export interface SpaghettiSegment {
  routeId: string
  from: string
  to: string
  length: number
  /** 這段被走的趟數（= 路線的 count） */
  count: number
}

export interface SpaghettiEdge {
  /** 不分方向的站點對（字母順序） */
  a: string
  b: string
  length: number
  /** 所有路線合計走過的趟數 */
  trips: number
  routes: string[]
}

export interface SpaghettiCrossing {
  x: number
  y: number
  /** 相交的兩段：[路線, 起點, 終點] */
  segments: [[string, string, string], [string, string, string]]
}

export interface SpaghettiRouteSummary {
  id: string
  label: string
  /** 一趟的距離 */
  length: number
  count: number
  /** 距離 × 趟數 */
  total: number
  /** 站點 id 不存在而略過的站 */
  missing: string[]
}

export interface SpaghettiSummary {
  routes: SpaghettiRouteSummary[]
  /** 所有路線的距離 × 趟數 */
  totalDistance: number
  trips: number
  /** 平均每趟距離 */
  perTrip: number
  edges: SpaghettiEdge[]
  /** 重複路段（trips ≥ 2） */
  repeated: SpaghettiEdge[]
  crossings: SpaghettiCrossing[]
  segments: SpaghettiSegment[]
}

export function stationDistance(a: { x: number; y: number }, b: { x: number; y: number }, metric: SpaghettiMetric = 'euclidean'): number {
  const dx = Math.abs(a.x - b.x)
  const dy = Math.abs(a.y - b.y)
  return metric === 'manhattan' ? dx + dy : Math.hypot(dx, dy)
}

const pairKey = (a: string, b: string) => (a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`)

/** 兩線段的交點（不含端點相接、平行或重疊）；沒有相交時回傳 null */
export function segmentIntersection(
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  p3: { x: number; y: number },
  p4: { x: number; y: number },
): { x: number; y: number } | null {
  const d = (p2.x - p1.x) * (p4.y - p3.y) - (p2.y - p1.y) * (p4.x - p3.x)
  if (Math.abs(d) < 1e-12) return null
  const t = ((p3.x - p1.x) * (p4.y - p3.y) - (p3.y - p1.y) * (p4.x - p3.x)) / d
  const u = ((p3.x - p1.x) * (p2.y - p1.y) - (p3.y - p1.y) * (p2.x - p1.x)) / d
  const eps = 1e-9
  if (t <= eps || t >= 1 - eps || u <= eps || u >= 1 - eps) return null
  return { x: p1.x + t * (p2.x - p1.x), y: p1.y + t * (p2.y - p1.y) }
}

interface Box {
  x: number
  y: number
  w: number
  h: number
}
const boxOf = (s: SpaghettiStation): Box => ({ x: s.x - (s.w ?? 2) / 2, y: s.y - (s.h ?? 1.4) / 2, w: s.w ?? 2, h: s.h ?? 1.4 })

/** 水平或垂直的線段是否穿過方框（只碰到邊不算） */
function legHitsBox(p: { x: number; y: number }, q: { x: number; y: number }, b: Box): boolean {
  const [x0, x1] = [Math.min(p.x, q.x), Math.max(p.x, q.x)]
  const [y0, y1] = [Math.min(p.y, q.y), Math.max(p.y, q.y)]
  return x1 > b.x && x0 < b.x + b.w && y1 > b.y && y0 < b.y + b.h
}

/**
 * 路段的畫法（交叉判斷也用同一條）。直線距離是一段直線；直角距離是一個轉角的兩小段，
 * 轉角在「先橫後直」或「先直後橫」中選穿過其他站點較少的（一樣時先橫後直）。
 */
export function segmentPath(
  a: { x: number; y: number },
  b: { x: number; y: number },
  metric: SpaghettiMetric,
  obstacles: Box[] = [],
): { x: number; y: number }[] {
  if (metric !== 'manhattan' || a.x === b.x || a.y === b.y) return [a, b]
  const hits = (corner: { x: number; y: number }) => obstacles.filter((o) => legHitsBox(a, corner, o) || legHitsBox(corner, b, o)).length
  const xFirst = { x: b.x, y: a.y }
  const yFirst = { x: a.x, y: b.y }
  return [a, hits(yFirst) < hits(xFirst) ? yFirst : xFirst, b]
}

/** 某個路段要避開的站點（兩端點以外的所有站點） */
export function obstaclesFor(stations: SpaghettiStation[], from: string, to: string): Box[] {
  return stations.filter((s) => s.id !== from && s.id !== to).map(boxOf)
}

export function summarizeSpaghetti(stations: SpaghettiStation[], routes: SpaghettiRoute[], metric: SpaghettiMetric = 'euclidean'): SpaghettiSummary {
  // ✅ 每一段都要比對所有的站，先抄成一般物件：站點放在 ref 裡時，每讀一個欄位都要經過響應式代理，慢十幾倍
  const flat = stations.map((s) => ({ ...s }))
  const byId = new Map(flat.map((s) => [s.id, s]))
  const segments: SpaghettiSegment[] = []
  const summaries: SpaghettiRouteSummary[] = []
  for (const r of routes) {
    const count = typeof r.count === 'number' && Number.isFinite(r.count) && r.count > 0 ? r.count : 1
    const stops = r.stops.filter((s) => byId.has(s))
    const missing = r.stops.filter((s) => !byId.has(s))
    let length = 0
    for (let i = 1; i < stops.length; i++) {
      if (stops[i] === stops[i - 1]) continue
      const len = stationDistance(byId.get(stops[i - 1])!, byId.get(stops[i])!, metric)
      length += len
      segments.push({ routeId: r.id, from: stops[i - 1], to: stops[i], length: len, count })
    }
    summaries.push({ id: r.id, label: r.label, length, count, total: length * count, missing })
  }

  const edgeMap = new Map<string, SpaghettiEdge>()
  for (const s of segments) {
    const key = pairKey(s.from, s.to)
    const [a, b] = s.from < s.to ? [s.from, s.to] : [s.to, s.from]
    const e = edgeMap.get(key) ?? { a, b, length: s.length, trips: 0, routes: [] }
    e.trips += s.count
    if (!e.routes.includes(s.routeId)) e.routes.push(s.routeId)
    edgeMap.set(key, e)
  }
  const edges = [...edgeMap.values()].sort((x, y) => y.trips - x.trips || y.length - x.length)

  // 交叉：以不分方向的路段為單位比對（同一路段走很多趟只算一次）
  const crossings: SpaghettiCrossing[] = []
  const firstSeg = new Map<string, SpaghettiSegment>()
  for (const s of segments) if (!firstSeg.has(pairKey(s.from, s.to))) firstSeg.set(pairKey(s.from, s.to), s)
  const uniq = [...firstSeg.values()]
  // ✅ 每一段的畫法先算好：50 條路線就有六萬對要比，不要每比一對都重看一次所有的站
  const paths = uniq.map((s) => segmentPath(byId.get(s.from)!, byId.get(s.to)!, metric, obstaclesFor(flat, s.from, s.to)))
  for (let i = 0; i < uniq.length; i++)
    for (let j = i + 1; j < uniq.length; j++) {
      const s = uniq[i]
      const o = uniq[j]
      if (s.from === o.from || s.from === o.to || s.to === o.from || s.to === o.to) continue
      const [ps, po] = [paths[i], paths[j]]
      let hit: { x: number; y: number } | null = null
      for (let a = 1; a < ps.length && !hit; a++) for (let b = 1; b < po.length && !hit; b++) hit = segmentIntersection(ps[a - 1], ps[a], po[b - 1], po[b])
      if (hit) crossings.push({ ...hit, segments: [[s.routeId, s.from, s.to], [o.routeId, o.from, o.to]] })
    }

  const totalDistance = summaries.reduce((sum, r) => sum + r.total, 0)
  const trips = summaries.filter((r) => r.length > 0).reduce((sum, r) => sum + r.count, 0)
  return {
    routes: summaries,
    totalDistance,
    trips,
    perTrip: trips ? totalDistance / trips : 0,
    edges,
    repeated: edges.filter((e) => e.trips >= 2),
    crossings,
    segments,
  }
}

export interface SpaghettiComparison {
  before: SpaghettiSummary
  after: SpaghettiSummary
  /** 距離減少（正值為減少，0 ~ 1）；改善前為 0 時為 null */
  distanceReduction: number | null
  distanceSaved: number
  crossingsDelta: number
  tripsDelta: number
}

export function compareSpaghetti(
  stations: SpaghettiStation[],
  before: SpaghettiRoute[],
  after: SpaghettiRoute[],
  metric: SpaghettiMetric = 'euclidean',
  afterStations: SpaghettiStation[] = stations,
): SpaghettiComparison {
  const b = summarizeSpaghetti(stations, before, metric)
  const a = summarizeSpaghetti(afterStations, after, metric)
  return {
    before: b,
    after: a,
    distanceReduction: b.totalDistance > 0 ? (b.totalDistance - a.totalDistance) / b.totalDistance : null,
    distanceSaved: b.totalDistance - a.totalDistance,
    crossingsDelta: a.crossings.length - b.crossings.length,
    tripsDelta: a.trips - b.trips,
  }
}

/** 一個站點的進出：與它相連的每一段（依趟數多到少）、合計趟數與經過的路線 */
export interface SpaghettiStationFlows {
  station: string
  /** 進出合計趟數（相連各段趟數的和） */
  visits: number
  edges: { other: string; trips: number; length: number; routes: string[] }[]
  routes: string[]
}

export function stationFlows(summary: SpaghettiSummary, station: string): SpaghettiStationFlows {
  const edges = summary.edges
    .filter((e) => e.a === station || e.b === station)
    .map((e) => ({ other: e.a === station ? e.b : e.a, trips: e.trips, length: e.length, routes: [...e.routes] }))
    .sort((x, y) => y.trips - x.trips || x.other.localeCompare(y.other))
  const routes: string[] = []
  for (const e of edges) for (const r of e.routes) if (!routes.includes(r)) routes.push(r)
  return { station, visits: edges.reduce((sum, e) => sum + e.trips, 0), edges, routes }
}
