/**
 * 和弦圖的資料整理。
 *
 * 一組對象（部門、工站、倉庫）彼此之間的流量：A → B 多少、B → A 多少。
 * 每個對象是外圈的一段弧，長度是它的總量；兩段弧之間的帶子是它們之間的流量。
 * 跟流向圖（Sankey）不同：和弦圖沒有「左到右」的階段，適合「互相往來」的關係，例如部門之間的支援工時、
 * 「發現站 → 責任站」的不良轉嫁、倉庫之間的調撥。
 */

export interface ChordLink {
  source: string
  target: string
  value: number | null | undefined
}

export interface ChordData {
  names: string[]
  /** matrix[i][j] = i → j 的量 */
  matrix: number[][]
}

export interface ChordPartner {
  name: string
  index: number
  /** 自己 → 對方 */
  out: number
  /** 對方 → 自己 */
  in: number
}

export interface ChordGroupStats {
  name: string
  index: number
  /** 流出（不含自己到自己） */
  out: number
  /** 流入（不含自己到自己） */
  in: number
  /** 自己到自己 */
  self: number
  /** 往來對象，依往來總量由大到小 */
  partners: ChordPartner[]
}

const clean = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0)

/**
 * 連結清單 → 矩陣（同一對的多筆會相加）
 * @param order 對象順序；資料裡沒出現的也會列出（量為 0），沒列到的依出現順序接在後面
 * @param includeSelf 是否保留自己到自己的量
 */
export function chordMatrix(links: readonly ChordLink[], o: { order?: readonly string[]; includeSelf?: boolean } = {}): ChordData {
  const names = [...(o.order ?? [])]
  for (const l of links) {
    if (!names.includes(l.source)) names.push(l.source)
    if (!names.includes(l.target)) names.push(l.target)
  }
  const idx = new Map(names.map((n, i) => [n, i]))
  const matrix = names.map(() => names.map(() => 0))
  for (const l of links) {
    const i = idx.get(l.source)!
    const j = idx.get(l.target)!
    if (i === j && !o.includeSelf) continue
    matrix[i][j] += clean(l.value)
  }
  return { names, matrix }
}

/** 一個對象的流入、流出與往來對象 */
export function chordGroupStats(data: ChordData, i: number): ChordGroupStats {
  const { names, matrix } = data
  let out = 0
  let inn = 0
  const partners: ChordPartner[] = []
  names.forEach((name, j) => {
    if (j === i) return
    const o = matrix[i]?.[j] ?? 0
    const n = matrix[j]?.[i] ?? 0
    out += o
    inn += n
    if (o || n) partners.push({ name, index: j, out: o, in: n })
  })
  partners.sort((a, b) => b.out + b.in - (a.out + a.in) || a.index - b.index)
  return { name: names[i] ?? '', index: i, out, in: inn, self: matrix[i]?.[i] ?? 0, partners }
}

/** 全部流量（含自己到自己） */
export function chordTotal(data: ChordData): number {
  return data.matrix.reduce((a, row) => a + row.reduce((b, v) => b + v, 0), 0)
}

/** 淨流量：流入 − 流出（正的代表「接收的比送出的多」） */
export function chordNet(stats: ChordGroupStats): number {
  return stats.in - stats.out
}

/** 門檻隱藏的往來：條數與合計量 */
export interface ChordHiddenLinks {
  count: number
  value: number
}

/**
 * 小於門檻的往來（跟畫面上的帶子一致）
 * - directed：每個方向各算一條，量小於 minValue 的隱藏
 * - 沒方向：每一對算一條，兩個方向都小於 minValue 才隱藏
 */
export function chordLinksBelow(data: ChordData, minValue: number, directed = true): ChordHiddenLinks {
  const out = { count: 0, value: 0 }
  if (!(minValue > 0)) return out
  const m = data.matrix
  const n = data.names.length
  for (let i = 0; i < n; i++) {
    for (let j = directed ? 0 : i; j < n; j++) {
      const a = m[i][j]
      const b = i === j ? 0 : m[j][i]
      const v = directed ? a : a + b
      if (v > 0 && (directed ? a : Math.max(a, b)) < minValue) {
        out.count++
        out.value += v
      }
    }
  }
  return out
}

/** 最大的一條往來（門檻滑桿的上限） */
export function chordMaxLink(data: ChordData, directed = true): number {
  let max = 0
  const m = data.matrix
  for (let i = 0; i < m.length; i++) for (let j = 0; j < m.length; j++) max = Math.max(max, directed || i === j ? m[i][j] : Math.max(m[i][j], m[j][i]))
  return max
}
