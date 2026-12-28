import { nextTick, watch, type Ref } from 'vue'
import { copyOf, firstKept, nearest } from './sameRow'

/**
 * useRowAnchor — 虛擬捲動的清單：上面多了幾筆、少了幾筆，看到的還是同樣那幾筆
 *
 * 一般的清單瀏覽器會自己調捲動位置（overflow-anchor，Safari 27 起）；虛擬捲動的不行：列的位置是算出來的，
 * 或是一次多了很多筆、原本看的那一列根本沒畫出來。不調的話捲動位置一樣，看到的卻變成別筆。
 *
 * - 捲在最上面時不調：新的一筆就在眼前出現
 * - 最上面看得到的那一筆不見了，就讓它下面還在的那一筆留在原位；列高變了也一樣
 * - 重新載入時先清空的，停著的、正在編輯的那一列（hold）回來時回到原本的地方
 *
 * 捲動區要加上 [overflow-anchor:none]，不然跟瀏覽器自己調的重複。
 */
export interface RowAnchorOptions<T> {
  /** 捲動區 */
  scroller: () => HTMLElement | null | undefined
  /** 全部的列（不只畫出來的） */
  rows: () => readonly T[]
  keyOf: (row: T) => unknown
  /** 第 i 列的頂端在哪裡；i 是列數時是全部的高度。每次回傳的函式要能一直用（更新後還要問舊的位置） */
  offsets: () => (i: number) => number
  /** 元件用來算要畫哪幾列的捲動位置 */
  scrollTop: Ref<number>
  /** 看得到的話讓這一列留在原位（停著的、正在編輯的）；給它的 key，沒有是 undefined */
  hold?: () => unknown
  /** 這次不調：跟著最新的走、換了搜尋字 */
  skip?: () => boolean
}

export function useRowAnchor<T>({ scroller, rows, keyOf, offsets, scrollTop, hold, skip }: RowAnchorOptions<T>): void {
  /** 清空了、還沒載入回來時：hold 的那一列原本離頂端多遠 */
  let away: { key: unknown; y: number } | null = null

  watch([() => copyOf(rows()), offsets] as const, ([now, after], [before, was]) => {
    const mine = hold?.()
    const gone = away
    if (now.length) away = null
    if (skip?.()) return
    const box = scroller()
    const top = box?.scrollTop ?? scrollTop.value
    let to = top
    if (before.length) {
      const first = firstBelow(before.length, was, top)
      const at = mine === undefined ? -1 : nearest(before, first, (row) => keyOf(row) === mine)
      const inView = at >= first && was(at) < top + (box?.clientHeight ?? 0)
      if (!now.length) away = inView ? { key: mine, y: was(at) - top } : null
      if (!now.length || (top <= 0 && !inView)) return
      const kept = firstKept(before, now, inView ? at : first, keyOf)
      if (kept) to = Math.max(0, top + after(kept.is) - was(kept.was))
    } else {
      const at = gone && gone.key === mine ? now.findIndex((row) => keyOf(row) === mine) : -1
      if (!gone || at < 0) return
      to = Math.max(0, after(at) - gone.y)
    }
    // 先改這個：同一次更新就畫出對的那幾列；畫完（高度對了）才捲得過去
    scrollTop.value = to
    void nextTick(() => {
      const el = scroller()
      // 這中間被指定捲到別處（scrollToIndex）的，以它為準
      if (!el || scrollTop.value !== to) return
      if (to !== top) el.scrollTop = to
      // 捲不到那麼遠（少了很多筆）：以實際的為準
      scrollTop.value = el.scrollTop
    })
  })
}

/** 最上面看得到的是第幾列：第一個底部超過 y 的 */
function firstBelow(count: number, offset: (i: number) => number, y: number): number {
  let lo = 0
  let hi = count
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (offset(mid + 1) <= y) lo = mid + 1
    else hi = mid
  }
  return lo
}
