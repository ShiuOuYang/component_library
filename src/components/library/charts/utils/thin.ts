import { minMaxDownsample } from './largeData'

/**
 * 資料比畫面的像素多很多時，只畫看得出差別的（圖表內部使用，沒有匯出）
 *
 * 一張圖大約九百個像素寬。二十萬筆全部交給瀏覽器，畫一次要幾秒到幾十秒，滑過時還要一直重畫；
 * 但同一個像素裡疊再多筆，看起來都一樣。
 */

/** 線上的點超過這麼多時才挑；以下的照原樣全部畫 */
const MANY_ROWS = 2000

/** 圓點超過這麼多時，不要一筆一個元素，合成路徑來畫（見 dotPath） */
export const MANY_DOTS = 1500

/** 一張圖最多畫這麼多個圓點，再多滑過時就不順了 */
export const DRAWN_DOTS = 20_000

/** 合成路徑的圓點要畫多大（半徑）：點越多越小，不然疊成一片，看不出哪裡密、哪裡疏 */
export const dotRadius = (count: number, r: number) => (count > MANY_DOTS ? Math.max(Math.min(r, 1.5), r * Math.sqrt(MANY_DOTS / count)) : r)

/**
 * 折線、面積要畫哪幾筆（遞增的索引）
 *
 * 每一欄像素只留頭、尾、最高、最低（見 minMaxDownsample），尖峰不會不見。座標不是數字的是斷點，照樣斷開。
 * 帶狀圖的上緣、下緣共用 x：一起給，兩邊要留的合在一起
 */
export function lineRows(px: ArrayLike<number>, ...edges: ArrayLike<number>[]): number[] {
  if (px.length <= MANY_ROWS) return Array.from(px, (_, i) => i)
  const [first, ...rest] = edges.map((py) => minMaxDownsample(px, py))
  return rest.length ? [...new Set(first.concat(...rest))].sort((a, b) => a - b) : first
}

export interface DotPathOptions {
  /** 要畫哪幾筆；不給是全部 */
  rows?: ArrayLike<number>
  /** 圓點的半徑（px）：幾乎疊在一起的只畫一個，錯開不超過半徑（小圓點不超過 3px） */
  r?: number
  /** 最多畫幾個；一張圖有好幾格時分著用 */
  max?: number
  /** 不是圓點、是短線時怎麼畫，例如往下 8px 是 'v8' */
  mark?: string
}

/**
 * 很多同色的圓點合成一條路徑：每一點是長度為 0 的線段，畫的時候用圓頭
 * （fill="none"、stroke-linecap="round"、stroke-width 是圓點的直徑）
 *
 * ✅ 二十萬個 <circle> 要好幾秒，合成一條路徑不到 0.1 秒。
 * 路徑上沒有各自的元素：滑過、點選改用座標找最近的點（nearestPointIndex）
 */
export function dotPath(px: ArrayLike<number>, py: ArrayLike<number>, { mark = 'h0', ...options }: DotPathOptions = {}): string {
  return pathOf(px, py, dotRows(px, py, options), mark)
}

const pathOf = (px: ArrayLike<number>, py: ArrayLike<number>, rows: number[], mark = 'h0') => rows.map((i) => `M${round(px[i])},${round(py[i])}${mark}`).join('')

/** 圓點要畫哪幾筆：超過 max 個時，幾乎疊在一起的只畫一個。座標不是數字的不畫 */
export function dotRows(px: ArrayLike<number>, py: ArrayLike<number>, { rows, r = 3, max = DRAWN_DOTS }: Omit<DotPathOptions, 'mark'> = {}): number[] {
  let list: number[] = []
  const n = rows ? rows.length : px.length
  for (let k = 0; k < n; k++) {
    const i = rows ? rows[k] : k
    if (Number.isFinite(px[i]) && Number.isFinite(py[i])) list.push(i)
  }
  // 格子從 1px 開始放大，一格只留一個
  for (let cell = 1; list.length > max && cell <= Math.max(r, 3); cell++) {
    const seen = new Set<number>()
    list = list.filter((i) => {
      const key = Math.floor(px[i] / cell) * 100_000 + Math.floor(py[i] / cell)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  }
  return list
}

const round = (v: number) => Math.round(v * 10) / 10

/** 好幾種顏色混在一起時切成幾段，照資料的順序疊上去 */
const SLICES = 10

/**
 * 依樣子（顏色、淡不淡）分批，由下往上排好；styleOf 給第 i 點的樣子，其他欄位照抄到那一批
 *
 * 淡的在最下面。🔧 其他的不能一種顏色一口氣畫完：最後一種會蓋掉前面的，看起來像中間全是同一類
 */
export function dotBatches<S extends { color: string; dim?: boolean }>(
  px: ArrayLike<number>,
  py: ArrayLike<number>,
  styleOf: (i: number) => S,
  { rows, r, max = DRAWN_DOTS }: Omit<DotPathOptions, 'mark'> = {},
): (S & { key: string; rows: number[] })[] {
  const styles = new Map<string, { style: S; rows: number[] }>()
  const n = rows ? rows.length : px.length
  for (let k = 0; k < n; k++) {
    const i = rows ? rows[k] : k
    const style = styleOf(i)
    const key = `${style.color}${style.dim ? ' dim' : ''}`
    let batch = styles.get(key)
    if (!batch) styles.set(key, (batch = { style, rows: [] }))
    batch.rows.push(i)
  }
  const mixed = [...styles.values()].filter((b) => !b.style.dim).length > 1
  const dim: (S & { key: string; rows: number[] })[] = []
  const slices: (S & { key: string; rows: number[] })[][] = Array.from({ length: SLICES }, () => [])
  for (const [key, { style, rows: own }] of styles) {
    const drawn = dotRows(px, py, { rows: own, r, max: max / styles.size })
    if (!drawn.length) continue
    if (style.dim || !mixed) {
      ;(style.dim ? dim : slices[0]).push({ ...style, key, rows: drawn })
      continue
    }
    const parts = new Map<number, number[]>()
    for (const i of drawn) {
      const at = Math.floor((i * SLICES) / px.length)
      if (!parts.has(at)) parts.set(at, [])
      parts.get(at)!.push(i)
    }
    for (const [at, part] of parts) slices[at].push({ ...style, key: `${key} ${at}`, rows: part })
  }
  return dim.concat(...slices)
}

/** 分批後每一批合成一條路徑（見 dotBatches、dotPath） */
export function dotLayers<S extends { color: string; dim?: boolean }>(
  px: ArrayLike<number>,
  py: ArrayLike<number>,
  styleOf: (i: number) => S,
  options: Pick<DotPathOptions, 'r' | 'max'> = {},
) {
  return dotBatches(px, py, styleOf, options).map((batch) => ({ ...batch, d: pathOf(px, py, batch.rows) }))
}
