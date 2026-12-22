/**
 * 階層分群（樹狀分群圖）計算
 *
 * 每個項目一組數值（例如每台機台的溫度、壓力、Cycle Time、不良率），兩兩算距離，
 * 由下而上把最近的兩群合併，直到剩一群：得到一棵樹。切在某個高度就分成幾群，
 * 用來找「行為相似的機台」「參數相近的批次」。
 */

export type DendroLinkage = 'average' | 'complete' | 'single'
export type DendroMetric = 'euclidean' | 'correlation'

export interface DendroNode {
  /** 葉節點是項目的 key；合併節點是 `n0`、`n1`… */
  id: string
  /** 合併時的距離；葉節點為 0 */
  height: number
  children: DendroNode[]
  /** 底下所有葉節點的 key（依畫面順序） */
  members: string[]
  /** 葉節點在 items 裡的位置；合併節點為 -1 */
  index: number
}

export interface DendroItem {
  key: string
  values: Array<number | null>
}

const num = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isFinite(n) ? n : null
}

/** 由資料列取出項目（每列一個項目，fields 為數值欄位） */
export function dendroItems(data: readonly Record<string, unknown>[], labelField: string, fields: readonly string[]): DendroItem[] {
  return data
    .filter((d) => d && typeof d === 'object')
    .map((d, i) => ({ key: String(d[labelField] ?? i), values: fields.map((f) => num(d[f])) }))
}

/** 每個欄位標準化成平均 0、標準差 1（單位不同的參數才能一起比）；標準差為 0 的欄位全設 0 */
export function standardize(items: readonly DendroItem[]): DendroItem[] {
  const m = items[0]?.values.length ?? 0
  const stats = Array.from({ length: m }, (_, j) => {
    const xs = items.map((it) => it.values[j]).filter((v): v is number => v !== null)
    const mean = xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : 0
    const sd = xs.length > 1 ? Math.sqrt(xs.reduce((s, v) => s + (v - mean) ** 2, 0) / (xs.length - 1)) : 0
    return { mean, sd }
  })
  return items.map((it) => ({ key: it.key, values: it.values.map((v, j) => (v === null ? null : stats[j].sd > 0 ? (v - stats[j].mean) / stats[j].sd : 0)) }))
}

/** 兩個項目的距離；只用兩邊都有值的欄位（歐氏距離依欄位數比例放大）；沒有共同欄位時為 NaN */
export function itemDistance(a: readonly (number | null)[], b: readonly (number | null)[], metric: DendroMetric = 'euclidean'): number {
  const xs: number[] = []
  const ys: number[] = []
  a.forEach((v, i) => {
    const w = b[i]
    if (v !== null && w !== null && w !== undefined) {
      xs.push(v)
      ys.push(w)
    }
  })
  if (!xs.length) return NaN
  if (metric === 'correlation') {
    if (xs.length < 2) return NaN
    const mx = xs.reduce((s, v) => s + v, 0) / xs.length
    const my = ys.reduce((s, v) => s + v, 0) / ys.length
    let sxy = 0
    let sxx = 0
    let syy = 0
    xs.forEach((x, i) => {
      sxy += (x - mx) * (ys[i] - my)
      sxx += (x - mx) ** 2
      syy += (ys[i] - my) ** 2
    })
    if (sxx === 0 || syy === 0) return 1
    return 1 - sxy / Math.sqrt(sxx * syy)
  }
  const ss = xs.reduce((s, x, i) => s + (x - ys[i]) ** 2, 0)
  return Math.sqrt((ss * a.length) / xs.length)
}

/**
 * 階層分群（由下而上合併）
 * - average：兩群所有成員距離的平均；complete：最遠的一對；single：最近的一對
 * - 無法算距離（沒有共同欄位）的一對當作最遠
 * @returns 樹根；沒有項目時為 null
 */
export function clusterTree(items: readonly DendroItem[], opts: { linkage?: DendroLinkage; metric?: DendroMetric } = {}): DendroNode | null {
  const linkage = opts.linkage ?? 'average'
  const n = items.length
  if (!n) return null
  const raw: number[][] = items.map((a) => items.map((b) => itemDistance(a.values, b.values, opts.metric)))
  let maxD = 0
  for (const row of raw) for (const d of row) if (Number.isFinite(d)) maxD = Math.max(maxD, d)
  const dist = raw.map((row) => row.map((d) => (Number.isFinite(d) ? d : maxD * 1.5 || 1)))
  // 每一群：節點與成員位置
  let clusters: Array<{ node: DendroNode; idx: number[] }> = items.map((it, i) => ({ node: { id: it.key, height: 0, children: [], members: [it.key], index: i }, idx: [i] }))
  const between = (a: number[], b: number[]): number => {
    let s = 0
    let mn = Infinity
    let mx = -Infinity
    for (const i of a) {
      for (const j of b) {
        const d = dist[i][j]
        s += d
        if (d < mn) mn = d
        if (d > mx) mx = d
      }
    }
    return linkage === 'single' ? mn : linkage === 'complete' ? mx : s / (a.length * b.length)
  }
  let seq = 0
  while (clusters.length > 1) {
    let bi = 0
    let bj = 1
    let best = Infinity
    for (let i = 0; i < clusters.length; i++) {
      for (let j = i + 1; j < clusters.length; j++) {
        const d = between(clusters[i].idx, clusters[j].idx)
        if (d < best - 1e-12) {
          best = d
          bi = i
          bj = j
        }
      }
    }
    const a = clusters[bi]
    const b = clusters[bj]
    // 🔧 高度不可低於子節點（single / average 偶爾會因數值誤差倒退）
    const height = Math.max(best, a.node.height, b.node.height)
    const node: DendroNode = { id: `n${seq++}`, height, children: [a.node, b.node], members: [...a.node.members, ...b.node.members], index: -1 }
    clusters = clusters.filter((_, k) => k !== bi && k !== bj)
    clusters.push({ node, idx: [...a.idx, ...b.idx] })
  }
  return clusters[0].node
}

/** 切在某個高度：每個高度不超過 cut 的最大子樹是一群（依畫面順序） */
export function cutTree(root: DendroNode | null, cut: number): string[][] {
  if (!root) return []
  const out: string[][] = []
  const walk = (n: DendroNode) => {
    if (n.height <= cut || !n.children.length) out.push(n.members)
    else n.children.forEach(walk)
  }
  walk(root)
  return out
}

/** 分成 k 群要切在哪個高度（剛好在第 k−1 次合併之下）；k ≤ 1 時回樹高 */
export function cutHeightForK(root: DendroNode | null, k: number): number {
  if (!root) return 0
  const hs: number[] = []
  const walk = (n: DendroNode) => {
    if (n.children.length) {
      hs.push(n.height)
      n.children.forEach(walk)
    }
  }
  walk(root)
  hs.sort((a, b) => b - a)
  const kk = Math.max(1, Math.min(Math.floor(k), hs.length + 1))
  if (kk === 1) return root.height
  const upper = hs[kk - 2]
  const lower = kk - 1 < hs.length ? hs[kk - 1] : 0
  return (upper + lower) / 2
}

/** 所有節點（先根後子） */
export function dendroNodes(root: DendroNode | null): DendroNode[] {
  const out: DendroNode[] = []
  const walk = (n: DendroNode) => {
    out.push(n)
    n.children.forEach(walk)
  }
  if (root) walk(root)
  return out
}

export interface ClusterProfile {
  /** 第幾群（1 起算） */
  cluster: number
  size: number
  /** 各欄位與全部平均差幾個標準差，依差距由大到小 */
  fields: Array<{ index: number; mean: number; z: number }>
}

/** 每一群的特徵：哪些欄位偏高或偏低（items 用原始數值；沒有變異的欄位 z 為 0） */
export function clusterProfiles(items: readonly DendroItem[], clusters: readonly (readonly string[])[]): ClusterProfile[] {
  const m = items[0]?.values.length ?? 0
  const byKey = new Map(items.map((it) => [it.key, it]))
  const mean = (xs: readonly number[]) => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : 0)
  const all = Array.from({ length: m }, (_, j) => {
    const xs = items.map((it) => it.values[j]).filter((v): v is number => v !== null)
    const mu = mean(xs)
    return { mu, sd: xs.length > 1 ? Math.sqrt(xs.reduce((s, v) => s + (v - mu) ** 2, 0) / (xs.length - 1)) : 0 }
  })
  return clusters.map((members, c) => {
    const fields: ClusterProfile['fields'] = []
    for (let j = 0; j < m; j++) {
      const xs = members.map((k) => byKey.get(k)?.values[j]).filter((v): v is number => typeof v === 'number')
      if (!xs.length) continue
      const mu = mean(xs)
      fields.push({ index: j, mean: mu, z: all[j].sd > 0 ? (mu - all[j].mu) / all[j].sd : 0 })
    }
    return { cluster: c + 1, size: members.length, fields: fields.sort((a, b) => Math.abs(b.z) - Math.abs(a.z)) }
  })
}

export interface ClusterQuality {
  /** 平均輪廓係數（−1～1）：越接近 1，群內越像、群間越不像 */
  score: number
  /** 每個項目的輪廓係數；小於 0 表示比較像別群 */
  byItem: Map<string, number>
}

/**
 * 分群清楚度（輪廓係數）
 * @description 每個項目比較「與同群的平均距離 a」和「與最近的別群的平均距離 b」：(b − a) / max(a, b)；只有自己一個的群算 0
 * @returns 少於兩群或每個項目自成一群時為 null
 */
export function clusterQuality(items: readonly DendroItem[], clusters: readonly (readonly string[])[], metric: DendroMetric = 'euclidean'): ClusterQuality | null {
  if (clusters.length < 2 || clusters.length >= items.length) return null
  const byKey = new Map(items.map((it) => [it.key, it]))
  const avg = (key: string, others: readonly string[]): number | null => {
    const a = byKey.get(key)
    if (!a) return null
    let sum = 0
    let n = 0
    for (const o of others) {
      const b = byKey.get(o)
      if (o === key || !b) continue
      const d = itemDistance(a.values, b.values, metric)
      if (!Number.isFinite(d)) continue
      sum += d
      n++
    }
    return n ? sum / n : null
  }
  const byItem = new Map<string, number>()
  clusters.forEach((members, c) => {
    for (const key of members) {
      const a = avg(key, members)
      let b: number | null = null
      clusters.forEach((other, o) => {
        if (o === c) return
        const d = avg(key, other)
        if (d !== null && (b === null || d < b)) b = d
      })
      const hi = a === null || b === null ? 0 : Math.max(a, b)
      byItem.set(key, a === null || b === null || hi === 0 ? 0 : (b - a) / hi)
    }
  })
  const vals = [...byItem.values()]
  return { score: vals.reduce((s, v) => s + v, 0) / vals.length, byItem }
}

/** 試 2～maxK 群，找清楚度最高的群數；一樣高時取群數少的 */
export function bestClusterCount(root: DendroNode | null, items: readonly DendroItem[], metric: DendroMetric = 'euclidean', maxK = 8): { k: number; score: number } | null {
  let best: { k: number; score: number } | null = null
  for (let k = 2; k <= Math.min(maxK, items.length - 1); k++) {
    const clusters = cutTree(root, cutHeightForK(root, k))
    // 合併距離一樣時切不出剛好 k 群
    if (clusters.length !== k) continue
    const q = clusterQuality(items, clusters, metric)
    if (q && (!best || q.score > best.score + 1e-9)) best = { k, score: q.score }
  }
  return best
}
