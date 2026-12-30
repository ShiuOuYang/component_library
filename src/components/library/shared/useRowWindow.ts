import { computed, getCurrentInstance, onBeforeUnmount, onMounted, proxyRefs, ref, shallowRef, watch, type ComputedRef, type ShallowUnwrapRef } from 'vue'
import { clipsFrom, innerBox } from './clipBox'
import { useConfig } from './config'
import { copyOf, firstKept } from './sameRow'

/**
 * useRowWindow — 清單很長時，只畫看得到的附近那幾十列
 *
 * 展開三千個節點的樹、兩千個選項的選單，每一列都畫出來的話：打開要等一秒多，之後勾一個、按一下方向鍵，
 * 每次都要把三千列重新比一遍。畫面上其實只看得到二十列。
 *
 * ```vue
 * <ul ref="list">
 *   <template v-for="{ key, gap, row, index } in shown.items" :key="key">
 *     <li v-if="gap" v-bind="gap"></li>
 *     <li v-else :data-window-row="shown.long ? index : undefined">{{ row.label }}</li>
 *   </template>
 * </ul>
 *
 * const list = useTemplateRef<HTMLElement>('list')
 * const shown = useRowWindow({ rows: () => rows.value, keyOf: (r) => r.id, box: () => list.value, estimate: () => 32 })
 * ```
 *
 * - 不超過 100 列的照樣全部畫出來，跟沒用一樣
 * - 誰在捲都可以（自己、外面的卡片、整頁）：看的是列在畫面上的位置。看得到的上下各多畫一段，捲快一點也不會露出空白
 * - 每一列不用一樣高：畫出來的量一次，沒畫過的用同一種的平均
 * - 焦點所在的那一列捲遠了也留著，前後各多留幾列，按 Tab 走得下去；`keep` 給的（停著的那一個）也留著
 * - 上面多了幾筆時，正在看的那幾列留在原位
 * - 要用到全部的時候先全部畫出來：列印、瀏覽器的搜尋（Ctrl+F）、全選（Ctrl+A）。`role="listbox"` 的選單自己有搜尋，不用
 * - 量不到高度的環境（jsdom）、外面包了 `<ChptConfigProvider render-all>` 的：一律全部畫出來
 * - 報讀器要知道總共幾項：`shown.long` 時每一列加 `aria-setsize`、`aria-posinset`
 *
 * 每一列要是 `box` 的直接子元素。一排好幾個的格狀排列（CSS grid 的卡片）也可以，一個佔一格就好；一排幾個照算出來的樣式，變寬變窄會跟著變。
 * 欄寬自動分配的表格，每一欄最寬的字要一直在標題裡撐著（見 ChptExcelEditor 的 `widest`），不然欄寬會跟著畫出來的列變。跨列合併的儲存格用 `together`。
 * @internal
 */
export interface RowWindowOptions<T> {
  /** 全部的列 */
  rows: () => readonly T[]
  keyOf: (row: T) => PropertyKey
  /** 放列的那個元素 */
  box: () => HTMLElement | null | undefined
  /** 大約多高（px）；同一種列給一樣的數字，量到之後用這一種的平均 */
  estimate: (row: T) => number
  /** 不管捲到哪裡都要畫出來的是第幾列：`aria-activedescendant` 指到的、按 Tab 要停的 */
  keep?: () => readonly number[]
  /** 現在的排法不能只畫一部分時給 false，全部畫：排不下自己換行的（`flex-wrap`），一排放得下幾個每排都不一樣 */
  when?: () => boolean
  /** 第 index 列要跟第幾列到第幾列一起畫（跨列合併的儲存格），頭尾都算。各組不能重疊；一排好幾個的不能用 */
  together?: (index: number) => readonly [first: number, last: number]
  /**
   * 畫過的就留著，不拿掉：列裡面放什麼是外面決定的（插槽），打到一半的字、展開的、載好的照片才不會捲走再回來就不見。
   * 全部捲過一遍之後就跟全部畫出來一樣多，每一列要是自己的元件，才不會越捲越慢
   */
  stay?: () => boolean
  /** 瀏覽器的搜尋（Ctrl+F）要找得到每一列。`role="listbox"` 的當作選單，自己有搜尋、不用；不是選單的給 true */
  find?: boolean
}

/** 沒畫出來的那一段：一個一樣高的空白 */
export interface WindowGap {
  role: 'presentation'
  'aria-hidden': 'true'
  'data-window-gap': ''
  style: Record<string, string>
}

export interface WindowItem<T> {
  key: PropertyKey
  /** 有這個的不是一列，是沒畫出來的那一段：`row` 沒有東西 */
  gap?: WindowGap
  row: T
  /** 第幾列 */
  index: number
}

export interface RowWindow<T> {
  /** 要畫的：列，與沒畫出來的那一段 */
  items: ComputedRef<WindowItem<T>[]>
  /** 列很多，只畫一部分（每一列要標 `data-window-row`） */
  long: ComputedRef<boolean>
}

/** 超過這麼多列才只畫一部分 */
export const WINDOW_OVER = 100
/** 還沒量之前，先畫到估起來有這麼高（px） */
const SCREEN = 1200
/** 清單在畫面外時也留幾列 */
const LEAST = 10
/** 看得到的上下各多畫至少這麼高（px） */
const PAD = 300
/** 焦點所在的那一列，前後各多留幾列 */
const NEAR = 3
/** 畫完量到的高度跟估的不一樣，要再算一次；最多連續幾次 */
const ROUNDS = 8

/** 瀏覽器有在排版；jsdom 沒有，量不到就全部畫出來。伺服器上先當作有，跟瀏覽器第一次畫的一樣 */
let laysOut = false
const canMeasure = (): boolean => (laysOut ||= typeof document === 'undefined' || document.documentElement.getClientRects().length > 0)

// ---- 整個頁面共用的事件 ----

interface Entry {
  /** 有東西動了：看要不要換一段來畫；`byScroll` 是捲動造成的 */
  check: (byScroll?: boolean) => void
  /** 全部畫出來；`now` 是等不到下一輪更新（正要列印） */
  drawAll: (now?: boolean) => void
  /** 又可以只畫一部分了 */
  settle: () => void
  /** 在這一層裡捲、已經捲到的：最上面看得到的那一列。還沒捲到、不在這一層的沒有 */
  reading: (scroller: Element | null) => Mark | null
}

/** 捲動位置以誰為準，它該在畫面上的哪裡（y） */
interface Mark {
  el: Element
  edge: 'top' | 'bottom'
  y: number
}

const entries = new Set<Entry>()
const each = (run: (entry: Entry) => void) => () => entries.forEach(run)
const checkAll = each((entry) => entry.check())
const followAll = each((entry) => entry.check(true))
const settleAll = each((entry) => entry.settle())
const printAll = each((entry) => entry.drawAll(true))

const isTyping = (target: EventTarget | null): boolean => target instanceof Element && !!target.closest('input, textarea, select, [contenteditable]')

/** 瀏覽器的搜尋、全選只認得畫出來的 */
function onKey(event: KeyboardEvent): void {
  if (event.defaultPrevented || event.altKey) return
  const key = event.key.toLowerCase()
  const mod = event.ctrlKey || event.metaKey
  const finds = key === 'f3' || (mod && (key === 'f' || key === 'g'))
  const picksAll = mod && key === 'a' && !isTyping(event.target)
  if (finds || picksAll) entries.forEach((entry) => entry.drawAll())
}

function add(entry: Entry): void {
  if (!entries.size) {
    // scroll 不會往上冒：在擷取階段聽，哪一層在捲都收得到
    document.addEventListener('scroll', followAll, { capture: true, passive: true })
    window.addEventListener('resize', checkAll)
    window.addEventListener('keydown', onKey)
    window.addEventListener('beforeprint', printAll)
    window.addEventListener('afterprint', settleAll)
  }
  entries.add(entry)
}

function remove(entry: Entry): void {
  if (!entries.delete(entry) || entries.size) return
  document.removeEventListener('scroll', followAll, { capture: true })
  window.removeEventListener('resize', checkAll)
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('beforeprint', printAll)
  window.removeEventListener('afterprint', settleAll)
}

// ---- 量畫出來的 ----

const ROW = 'data-window-row'
const GAP = 'data-window-gap'

/** 畫出來的一排（不是格狀排列的，一排就是一列）：頂端、底部離第一排的頂端多遠（還沒縮放的 px） */
interface Spot {
  /** 這一排的第一個 */
  row: Element
  /** 第幾排 */
  line: number
  top: number
  bottom: number
}

interface Look {
  /** 第一列的頂端在畫面上的哪裡 */
  origin: number
  /** 外面整個縮放過時，自己的 1px 在畫面上是多少 */
  scale: number
  width: number
  /** 整份的底部離第一列的頂端多遠（還沒縮放的 px） */
  end: number
  /** 一排幾個 */
  across: number
  spots: Spot[]
}

/** 一排幾個：格狀排列的看算出來有幾欄（`repeat(auto-fill, …)` 這時是「200px 200px 200px」），其他的一排一個 */
function acrossOf(el: Element): number {
  const { display, gridTemplateColumns } = getComputedStyle(el)
  return display.endsWith('grid') ? gridTemplateColumns.split(' ').length : 1
}

function look(el: HTMLElement): Look | null {
  const parts = [...el.children].filter((child) => child.hasAttribute(ROW) || child.hasAttribute(GAP))
  const width = el.offsetWidth
  // 關著的選單、沒選到的分頁：沒有位置可以量
  if (!parts.length || !width) return null
  const whole = el.getBoundingClientRect()
  // offsetWidth 是四捨五入過的整數：差不到 1px 就是沒有縮放，不然兩千列會多出好幾十 px
  const scale = Math.abs(whole.width - width) < 1 ? 1 : whole.width / width
  const origin = parts[0].getBoundingClientRect().top
  const across = acrossOf(el)
  const spots: Spot[] = []
  for (const row of parts) {
    if (row.hasAttribute(GAP)) continue
    const r = row.getBoundingClientRect()
    const line = Math.floor(Number(row.getAttribute(ROW)) / across)
    const bottom = (r.bottom - origin) / scale
    const last = spots[spots.length - 1]
    if (last?.line === line) last.bottom = Math.max(last.bottom, bottom)
    else spots.push({ row, line, top: (r.top - origin) / scale, bottom })
  }
  return { origin, scale, width, end: (whole.bottom - origin) / scale, across, spots }
}

interface Seen {
  /** 看得到的那一段（畫面上的 y）：視窗，扣掉外面每一層切掉的；整個在畫面外時是離得最近的那條邊 */
  top: number
  bottom: number
  /** 在哪一層裡捲：清單自己、外面的，都沒有就是整頁 */
  scroller: Element | null
}

function seenIn(el: HTMLElement): Seen {
  const outers = clipsFrom(el)
  let seen = { top: 0, bottom: window.innerHeight }
  for (const outer of [...outers].reverse()) {
    const { top, bottom } = innerBox(outer)
    const inside = (y: number) => Math.max(top, Math.min(bottom, y))
    seen = { top: inside(seen.top), bottom: inside(seen.bottom) }
  }
  return { ...seen, scroller: outers.find(scrolls) ?? document.scrollingElement }
}

/** 真的有東西可以上下捲。只看樣式不夠：左右捲動的外框，`overflow-y` 算出來也是 auto */
const scrolls = (el: Element): boolean => el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)

/** 上面的東西變高變矮時，這一層自己會把正在看的留在原位（Safari 27 起） */
const anchors = (scroller: Element | null): boolean => !!scroller && getComputedStyle(scroller).overflowAnchor === 'auto'

/** 這一層裡正在看的：還看得到的那份清單的；都捲過去了，就是最後一份的底部。好幾份一起變高時大家都對準它，誰先誰後都一樣 */
function readingIn(scroller: Element | null): Mark | null {
  let found: Mark | null = null
  for (const entry of entries) {
    const mark = entry.reading(scroller)
    if (mark && (!found || isCloser(mark, found))) found = mark
  }
  return found
}
/** a 比 b 更像是正在看的 */
const isCloser = (a: Mark, b: Mark): boolean =>
  a.edge === b.edge ? !!(b.el.compareDocumentPosition(a.el) & Node.DOCUMENT_POSITION_FOLLOWING) : a.edge === 'top'

const gapOf = (height: number): WindowGap => ({
  role: 'presentation',
  'aria-hidden': 'true',
  [GAP]: '',
  // 瀏覽器要留在原位的是列，不是這塊空白
  style: { height: `${Math.max(0, height)}px`, 'flex-shrink': '0', 'grid-column': '1 / -1', 'overflow-anchor': 'none' },
})

export function useRowWindow<T>({ rows, keyOf, box, estimate, keep, when = () => true, together = (index) => [index, index], stay, find }: RowWindowOptions<T>): ShallowUnwrapRef<RowWindow<T>> {
  const config = useConfig()
  const instance = getCurrentInstance()
  /** 要用到全部的時候 */
  const full = ref(false)
  const long = computed(() => rows().length > WINDOW_OVER && when() && !config.value.renderAll && canMeasure())
  const on = computed(() => long.value && !full.value)

  // 下面算的都是「第幾排」。一排一個的，第幾排就是第幾列
  /** 一排幾個 */
  const across = ref(1)
  const lineOf = (index: number): number => Math.floor(index / across.value)
  const linesIn = (count: number): number => Math.ceil(count / across.value)
  /** 這一排估起來多高：最高的那一個 */
  function kindOf(list: readonly T[], line: number): number {
    const per = across.value
    let most = 0
    for (let i = line * per; i < Math.min(list.length, (line + 1) * per); i++) most = Math.max(most, estimate(list[i]))
    return most
  }

  /** 還沒量之前：從頭開始，估起來一個畫面高 */
  function firstScreen(): number {
    const list = rows()
    const count = linesIn(list.length)
    let end = 0
    for (let height = 0; end < count && (end < linesIn(LEAST) || height < SCREEN); end++) height += kindOf(list, end)
    return end
  }
  const chosen = shallowRef<{ start: number; end: number }>()
  /** 畫第幾排到第幾排（不含） */
  const range = computed(() => chosen.value ?? { start: 0, end: firstScreen() })
  /** 焦點所在的那一列 */
  const held = shallowRef<PropertyKey>()

  // ---- 每一列多高 ----

  /** 跟平均不一樣高的才記 */
  const sizes = new Map<PropertyKey, number>()
  /** 同一種列（`estimate` 一樣的）的平均 */
  const usual = new Map<number, number>()
  /** 列與列的間隔 */
  let spacing = 0
  /** 量的時候多寬；還沒量過是 0 */
  let width = 0
  const measured = ref(0)

  const usualOf = (kind: number): number => usual.get(kind) ?? kind
  /** 這一排多高：量過的裡面最高的；都跟平均一樣、或還沒量過的，是同一種的平均 */
  function heightOf(list: readonly T[], line: number): number {
    const per = across.value
    let known: number | undefined
    for (let i = line * per; i < Math.min(list.length, (line + 1) * per); i++) {
      const size = sizes.get(keyOf(list[i]))
      if (size !== undefined) known = Math.max(known ?? 0, size)
    }
    return known ?? usualOf(kindOf(list, line))
  }
  /** 每一排的頂端在哪裡；最後一個是全部的高度 */
  const tops = computed(() => {
    void measured.value
    const list = rows()
    const out = new Float64Array(linesIn(list.length) + 1)
    for (let line = 0; line < out.length - 1; line++) out[line + 1] = out[line] + heightOf(list, line)
    return out
  })

  function measure(at: Look, list: readonly T[]): void {
    let changed = false
    const found = at.spots.flatMap(({ line, top, bottom }, i) => {
      const next = at.spots[i + 1]
      const beside = next?.line === line + 1
      if (beside) spacing = next.top - bottom
      return line < linesIn(list.length) ? [{ line, kind: kindOf(list, line), size: beside ? next.top - top : bottom - top + spacing }] : []
    })
    const kinds = new Map<number, number[]>()
    for (const { kind, size } of found) {
      const same = kinds.get(kind)
      if (same) same.push(size)
      else kinds.set(kind, [size])
    }
    for (const [kind, all] of kinds) {
      const mean = all.reduce((sum, size) => sum + size, 0) / all.length
      const was = usual.get(kind)
      const off = Math.abs(mean - (was ?? kind))
      // 量過了就不再變，捲動軸才不會一直跳；都一樣高、只差一點點的（開關動畫中量的）換成準的
      if (was !== undefined && (off > 0.5 || off <= 0.01 || all.some((size) => Math.abs(size - mean) > 0.1))) continue
      usual.set(kind, mean)
      changed ||= off > 0.01
    }
    const per = across.value
    for (const { line, kind, size } of found) {
      const normal = usualOf(kind)
      if (Math.abs(size - heightOf(list, line)) <= 0.5) continue
      changed = true
      for (const row of list.slice(line * per, (line + 1) * per)) {
        if (Math.abs(size - normal) > 0.5) sizes.set(keyOf(row), size)
        else sizes.delete(keyOf(row))
      }
    }
    if (changed) measured.value++
  }

  /** 這個高度是第幾排 */
  function indexAt(y: number): number {
    let lo = 0
    let hi = tops.value.length - 2
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (tops.value[mid + 1] <= y) lo = mid + 1
      else hi = mid
    }
    return lo
  }

  // ---- 要畫哪一段 ----

  /** 畫在畫面上的是哪一份；資料剛換、還沒重畫時跟 `rows()` 不同，量了也不準 */
  let drawn: readonly T[] = []
  /** 上一次畫了哪幾列；`stay` 的要留著 */
  let made: ReadonlySet<PropertyKey> = new Set()
  /** 最上面看得到的是第幾排；清單的開頭還沒捲走時是 -1 */
  let first = -1
  /** 整份都捲過去了 */
  let passed = false
  /** 那一排的頂端離看得到的範圍多遠（px，捲走了一部分的是負的）；整份都捲過去的是清單的底部 */
  let inset = 0
  /** 在哪一層裡捲、那時候捲到哪裡 */
  let scroller: Element | null = null
  let scrolled = 0
  let rounds = 0

  /** 焦點在第幾列；不在清單裡是 -1 */
  function focused(): number {
    const el = box()
    const active = el && (el.getRootNode() as Document | ShadowRoot).activeElement
    if (!active || active === el || !el.contains(active)) return -1
    // 不用 closest()：列裡面又有一個很長的清單時，會認成裡面那個的列
    let row = active
    while (row.parentElement && row.parentElement !== el) row = row.parentElement
    return Number(row.getAttribute(ROW) ?? -1)
  }
  /** 要重畫了：記住焦點在哪一列，那一列不能拿掉 */
  function hold(): void {
    const at = on.value ? focused() : -1
    held.value = at < 0 || at >= drawn.length ? undefined : keyOf(drawn[at])
  }

  /** 正在選字：已經選到的那幾列不能拿掉 */
  function isSelecting(el: HTMLElement): boolean {
    const selection = document.getSelection()
    return !!selection && !selection.isCollapsed && el.contains(selection.anchorNode)
  }

  function check(byScroll = false): void {
    const el = box()
    if (!on.value || !el || drawn !== rows()) return
    if (stay?.() && !gaps.length) {
      // ✅ 都畫過、都留著：跟短的清單一樣，不用再看要畫哪一段
      first = -1
      return
    }
    const at = look(el)
    if (at) aim(el, at, byScroll)
  }

  /** 變寬、變窄了：換行不一樣，一排放得下的個數也可能不一樣。以前量的不算，重畫之後再量。`now` 是要留住現在看得到的這一段 */
  function reflow(at: Look, now?: { top: number; bottom: number }): void {
    const { start, end } = range.value
    const was = across.value
    if (now) remember(at)
    else {
      // 版面已經照新的寬度排過了，現在在最上面的不是剛剛在看的：用之前記的
      const kept = passed ? below(scroller) : entryOf.reading(scroller)
      mark = kept && { ...kept, scale: at.scale, scroller }
    }
    across.value = at.across
    first = first < 0 ? -1 : lineOf(first * was)
    width = at.width
    sizes.clear()
    usual.clear()
    measured.value++
    const near = now ? at.spots.filter((spot) => spot.bottom > now.top - PAD && spot.top < now.bottom + PAD) : []
    chosen.value = near.length
      ? { start: near[0].line, end: near[near.length - 1].line + 1 }
      : { start: lineOf(start * was), end: linesIn(end * was) }
  }

  /** 內容變短、放不下才退回底部的，不算是有人捲了 */
  function hasScrolled(): boolean {
    return !!scroller && Math.abs(scroller.scrollTop - scrolled) > 1 && scroller.scrollTop < scroller.scrollHeight - scroller.clientHeight - 1
  }

  function aim(el: HTMLElement, at: Look, byScroll = false, again = false): void {
    const seen = seenIn(el)
    const top = (seen.top - at.origin) / at.scale
    const bottom = (seen.bottom - at.origin) / at.scale
    if (at.across !== across.value || (width && at.width !== width)) {
      // 變寬變窄的同時又捲了（打開旁邊的面板，順便捲到選取的那一筆）：不能拉回去
      return reflow(at, again || (byScroll && hasScrolled()) ? { top, bottom } : undefined)
    }
    width = at.width
    const was = measured.value
    measure(at, drawn)
    /** 總共幾排 */
    const n = linesIn(drawn.length)
    // 剛量到的跟畫的時候估的不一樣：以最上面看得到的那一列為準換算
    const near = at.spots.find((spot) => spot.bottom > top) ?? at.spots[at.spots.length - 1]
    const shift = near ? tops.value[near.line] - near.top : 0
    first = top > 0.5 ? indexAt(top + shift) : -1
    passed = top >= at.end
    inset = first < 0 ? 0 : (passed ? at.end - top : tops.value[first] - top - shift) * at.scale
    scroller = seen.scroller
    scrolled = scroller?.scrollTop ?? 0
    const pad = Math.max(PAD, (bottom - top) / 2)
    const reach = (more: number) => {
      const start = Math.min(indexAt(top + shift - more), Math.max(0, n - linesIn(LEAST)))
      return { start, end: Math.min(n, Math.max(indexAt(bottom + shift + more) + 1, start + linesIn(LEAST))) }
    }
    const now = range.value
    const need = reach(pad / 2)
    const want = reach(pad)
    // ✅ 還有一半以上的餘裕就不換：不用每捲一格就重畫
    if (again || now.start > need.start || now.end < need.end || now.end - now.start > (want.end - want.start) * 3) {
      chosen.value = isSelecting(el) ? { start: Math.min(now.start, want.start), end: Math.max(now.end, want.end) } : want
    }
    if (measured.value !== was || range.value !== now) remember(at)
  }

  const items = computed<WindowItem<T>[]>(() => {
    const list = rows()
    if (!on.value) return list.map((row, index) => ({ key: keyOf(row), row, index }))
    const n = linesIn(list.length)
    const per = across.value
    const { start, end } = range.value
    const out: WindowItem<T>[] = []
    let gaps = 0
    /** 還沒處理到的第一排 */
    let next = 0
    const skipTo = (to: number) => {
      const height = tops.value[to] - tops.value[next] - spacing
      if (to > next) out.push({ key: `window-gap-${gaps++}`, gap: gapOf(height), row: undefined as T, index: -1 })
      next = to
    }
    const put = (from: number, to: number) => {
      if (from > next) skipTo(from)
      for (let i = next * per; i < Math.min(list.length, to * per); i++) out.push({ key: keyOf(list[i]), row: list[i], index: i })
      next = Math.max(next, to)
    }
    const alone = new Set((keep?.() ?? []).map(lineOf))
    if (stay?.()) {
      list.forEach((row, i) => {
        if (made.has(keyOf(row))) alone.add(lineOf(i))
      })
    }
    const at = held.value === undefined ? -1 : lineOf(list.findIndex((row) => keyOf(row) === held.value))
    if (at >= 0) for (let i = at - linesIn(NEAR); i <= at + linesIn(NEAR); i++) alone.add(i)
    /** 第 line 排、跟它一起畫的 */
    const blockOf = (line: number): readonly [number, number] => (per === 1 ? together(line) : [line, line])
    const spare = [...alone].filter((i) => i >= 0 && i < n).sort((a, b) => a - b)
    const parts = spare.map(blockOf)
    if (start < Math.min(end, n)) parts.push([blockOf(start)[0], blockOf(Math.min(end, n) - 1)[1]])
    for (const [from, to] of parts.sort((a, b) => a[0] - b[0])) put(from, to + 1)
    skipTo(n)
    return out
  })

  // ---- 資料、範圍要變了 ----

  watch([() => keep?.(), chosen, on] as const, hold)

  watch(
    () => (long.value ? copyOf(rows()) : null),
    (now, before) => {
      if (!now) return
      rounds = 0
      hold()
      if (!before) {
        // 本來沒這麼多、全部都畫著：先都留著，畫完再收
        chosen.value = { start: 0, end: Math.max(firstScreen(), linesIn(drawn.length)) }
        return
      }
      remember()
      const kept = firstKept(before, now, Math.max(0, first) * across.value, keyOf)
      if (!kept) {
        // 整份換掉了：以前量的跟現在的無關
        sizes.clear()
        usual.clear()
      } else if (sizes.size > now.length) {
        const there = new Set(now.map(keyOf))
        for (const key of sizes.keys()) if (!there.has(key)) sizes.delete(key)
      }
      // 上面多了幾筆、少了幾筆：跟著正在看的那一列走，它要還在畫面上才留得住
      const { start, end } = range.value
      const by = kept && first >= 0 ? lineOf(kept.is) - lineOf(kept.was) : 0
      const last = Math.max(0, linesIn(now.length) - (end - start))
      const from = Math.min(Math.max(0, start + by), last)
      if (from !== start) chosen.value = { start: from, end: from + end - start }
    }
  )

  // ---- 畫完之後 ----

  let mounted = false
  let watched: HTMLElement | null = null
  let gaps: Element[] = []
  let frame = 0
  let boxWidth = 0
  // 從沒顯示變成顯示、變寬變窄；下一格再看，這一格改了瀏覽器會當成錯誤
  const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(([entry]) => {
    if (entry.contentRect.width === boxWidth) return
    boxWidth = entry.contentRect.width
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => entryOf.check())
  })
  // 不是捲動造成的（抽屜滑進來、上面的東西收起來）：空白露出來時補上
  const reveal = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((seen) => {
    if (seen.some((entry) => entry.isIntersecting)) entryOf.check()
  })

  /**
   * 🔧 換一段來畫、上面多了幾筆之後，把正在看的那一列放回原位
   *
   * 瀏覽器自己會做（Safari 27 起），但一下捲很遠、停下來之後的那一次不會。它做了的話，這裡量到的是沒有移動
   */
  let mark: (Mark & Pick<Look, 'scale'> & Pick<Seen, 'scroller'>) | null = null
  function remember(at = box() && look(box()!)): void {
    const el = box()
    if (!el || !at) return
    const { top, scroller } = seenIn(el)
    const isPast = (y: number) => at.origin + y * at.scale <= top
    // 清單的開頭還沒捲走：上面沒有會變高變矮的
    if (!isPast(0.5)) return
    const row = at.spots.find((spot) => !isPast(spot.bottom))?.row
    const kept = isPast(at.end) ? below(scroller) : row && { el: row, edge: 'top' as const }
    mark = kept ? { el: kept.el, edge: kept.edge, y: kept.el.getBoundingClientRect()[kept.edge], scale: at.scale, scroller } : null
  }
  /** 整份都捲過去了，正在看的在下面。瀏覽器自己會留住的不要插手，兩邊一起調會越調越遠 */
  function below(within: Element | null): Mark | null {
    return anchors(within) ? null : readingIn(within)
  }
  function putBack({ el, edge, y, scale, scroller }: NonNullable<typeof mark>): void {
    const moved = el.isConnected ? (el.getBoundingClientRect()[edge] - y) / scale : 0
    if (scroller && Math.abs(moved) >= 1) scroller.scrollTop += moved
  }

  const entryOf: Entry = {
    check(byScroll) {
      rounds = 0
      check(byScroll)
    },
    drawAll(now) {
      if (!on.value || (!find && box()?.getAttribute('role') === 'listbox')) return
      remember()
      full.value = true
      if (now) instance?.update()
    },
    settle() {
      if (!full.value) return
      const el = box()
      const at = el && drawn === rows() ? look(el) : null
      if (el && at) aim(el, at, false, true)
      full.value = false
    },
    reading(within) {
      const el = box()
      // 沒有顯示的（別的分頁裡）沒有位置
      if (!el?.offsetWidth || !on.value || first < 0 || scroller !== within) return null
      const kept = passed ? el : el.querySelector(`:scope > [${ROW}="${first * across.value}"]`)
      return kept && { el: kept, edge: passed ? 'bottom' : 'top', y: seenIn(el).top + inset }
    },
  }

  /** 用瀏覽器搜尋完，回來操作清單 */
  function back(event: Event): void {
    if (full.value && !(event instanceof KeyboardEvent && (event.ctrlKey || event.metaKey || event.key === 'F3'))) entryOf.settle()
  }
  /** 焦點走到畫出來的邊上：前後要有下一列，按 Tab 才走得下去 */
  function onFocus(): void {
    const at = on.value ? lineOf(focused()) : -1
    if (at >= 0 && (at < range.value.start + linesIn(NEAR) || at >= range.value.end - linesIn(NEAR))) hold()
  }

  function attach(el: HTMLElement | null): void {
    if (el === watched) return
    if (watched) {
      resize?.unobserve(watched)
      watched.removeEventListener('pointerdown', back)
      watched.removeEventListener('keydown', back)
      watched.removeEventListener('focusin', onFocus)
    }
    watched = el
    if (!el) return remove(entryOf)
    add(entryOf)
    resize?.observe(el)
    el.addEventListener('pointerdown', back)
    el.addEventListener('keydown', back)
    el.addEventListener('focusin', onFocus)
  }

  function after(): void {
    if (!mounted) return
    drawn = rows()
    if (stay?.()) made = new Set(items.value.flatMap(({ key, gap }) => (gap ? [] : [key])))
    const el = (long.value && box()) || null
    attach(el)
    if (mark) putBack(mark)
    mark = null
    const now = el ? [...el.children].filter((child) => child.hasAttribute(GAP)) : []
    if (now.length !== gaps.length || now.some((gap, i) => gap !== gaps[i])) {
      reveal?.disconnect()
      gaps = now
      gaps.forEach((gap) => reveal?.observe(gap))
    }
    // 🔧 高度一直變的列（邊畫邊長高）：不能無止盡地重算，畫面會卡死
    if (rounds++ < ROUNDS) check()
  }

  onMounted(() => {
    mounted = true
    after()
  })
  watch([items, box] as const, after, { flush: 'post' })
  onBeforeUnmount(() => {
    mounted = false
    cancelAnimationFrame(frame)
    attach(null)
    resize?.disconnect()
    reveal?.disconnect()
  })

  return proxyRefs({ items, long })
}
