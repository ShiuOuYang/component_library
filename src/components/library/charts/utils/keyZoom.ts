/**
 * 用鍵盤縮放（內部用）：＋ 放大、− 縮小、0 看全部，跟地圖、瀏覽器一樣。
 *
 * - 以目前的點為中心：縮放後它還在原來的位置，不會放大了卻看不到正在看的
 * - 方向鍵走到看得到的範圍外面時，畫面只移動到剛好看得到那一點，不會整頁跳過去
 */
import { zoomBandWindow, zoomContinuousDomain } from './largeData'

type Span = [number, number]

/** 這個鍵把看到的範圍變成幾倍：0.5 放大、2 縮小、Infinity 看全部；不是縮放的鍵是 null */
export function zoomFactor(key: string): number | null {
  if (key === '+' || key === '=') return 0.5
  if (key === '-' || key === '_') return 2
  return key === '0' ? Infinity : null
}

/** 連續的軸：以 at 為中心縮放，不超出 full；null 是看全部 */
export function zoomSpan(span: Span, at: number, k: number, full: Span, minSpan = 0): Span | null {
  return Number.isFinite(k) ? zoomContinuousDomain(span, at, k, { bounds: full, minSpan }) : null
}

/** 一筆一格的軸（第幾筆到第幾筆，含頭尾）：以第 at 筆為中心縮放，至少留 min 筆；null 是看全部 */
export function zoomItems([a, z]: Span, at: number, k: number, total: number, min = 3): Span | null {
  if (!Number.isFinite(k)) return null
  const n = z - a + 1
  // 已經比 min 少（拖曳框出來的）時，放大不能反而變多
  const win = zoomBandWindow(a, n, total, (Math.min(z, Math.max(a, at)) - a + 0.5) / n, k, Math.min(min, n))
  return win && [win.start, win.start + win.length - 1]
}

/** 移到剛好看得到 lo～hi，已經看得到就不動；edge 是離邊界至少留多少，不超出 full */
export function slideTo([a, b]: Span, lo: number, hi: number, full: Span = [-Infinity, Infinity], edge = 0): Span {
  const size = b - a
  // 比畫面還長的對齊開頭
  const from = lo < a || hi - lo > size ? lo - edge : hi > b ? hi + edge - size : a
  if (from === a) return [a, b]
  const start = Math.min(Math.max(from, full[0]), full[1] - size)
  return [start, start + size]
}

const spanOf = (all: string[], shown: string[]): Span => [Math.max(0, all.indexOf(shown[0])), all.indexOf(shown[shown.length - 1])]

/** 類別軸的縮放：all 是全部的類別，shown 是看得到的那一段；at 沒有給就用正中間。null 是看全部 */
export function zoomNames(all: string[], shown: string[], at: string | null, k: number, min?: number): string[] | null {
  const span = spanOf(all, shown)
  const next = zoomItems(span, at === null ? (span[0] + span[1]) / 2 : all.indexOf(at), k, all.length, min)
  return next && all.slice(next[0], next[1] + 1)
}

/** 類別軸的平移：移到剛好看得到 name，已經看得到就原樣傳回 */
export function slideNames(all: string[], shown: string[], name: string): string[] {
  const span = spanOf(all, shown)
  const at = all.indexOf(name)
  const [a, b] = slideTo(span, at, at)
  return a === span[0] ? shown : all.slice(a, b + 1)
}
