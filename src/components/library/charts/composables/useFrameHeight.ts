import { computed, getCurrentInstance, inject, onBeforeUnmount, onMounted, onUpdated, provide, ref, watch, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import { whenSettled } from './dragHold'
import { maxOf, minOf } from '../utils/extent'

interface FrameHeight {
  body: Readonly<Ref<HTMLElement | null>>
  /** 圖表區的內高；0 表示高度由內容決定，不必配合 */
  height: Readonly<Ref<number>>
  expanded: Readonly<Ref<boolean>>
  /** 版面每變動一次就加一：圖表旁邊的東西長高了，圖表也要重新量 */
  changes: Readonly<Ref<number>>
  /** 正在配合外框的圖表 */
  charts: Set<HTMLElement>
}

const FrameHeightKey: InjectionKey<FrameHeight> = Symbol('chart-frame-height')

/** 圖再矮就看不清楚了：放不下時寧可超出、讓外框捲動 */
const MIN_HEIGHT = 120

const hasObserver = () => typeof ResizeObserver !== 'undefined'

/**
 * 等下一個畫面更新才做；還沒做之前重複叫只算一次
 * @description 在 ResizeObserver 的回呼裡直接改同一層的尺寸，瀏覽器會丟
 *   「ResizeObserver loop completed with undelivered notifications」錯誤事件，使用端的錯誤監控會被洗版
 */
function onNextFrame(fn: () => void): { request: () => void; cancel: () => void } {
  let id = 0
  return {
    request: () => {
      id ||= requestAnimationFrame(() => {
        id = 0
        fn()
      })
    },
    cancel: () => {
      cancelAnimationFrame(id)
      id = 0
    },
  }
}

/**
 * ChptChartFrame 用：量圖表區的內高，提供給裡面的圖表；內容還是放不下時要能捲動
 * @param definite 高度是外框決定的（給了 height，或正在放大）；否則高度跟著內容，只看寬度夠不夠
 * @returns 內容超出圖表區（要開捲動）
 */
export function provideFrameHeight(
  body: Readonly<Ref<HTMLElement | null>>,
  expanded: Readonly<Ref<boolean>>,
  definite: () => boolean
): Readonly<Ref<boolean>> {
  const height = ref(0)
  const changes = ref(0)
  const overflows = ref(false)
  provide(FrameHeightKey, { body, height, expanded, changes, charts: new Set<HTMLElement>() })
  let sizes: ResizeObserver | null = null
  let children: MutationObserver | null = null
  // 圖表也是下一個畫面更新才改高度：再晚一個，量到的才是配合後的結果，捲軸不會閃一下
  const check = () => {
    if (body.value) measure(body.value)
  }
  const later = onNextFrame(() => whenSettled(check))
  const settled = onNextFrame(later.request)

  function stop(): void {
    sizes?.disconnect()
    children?.disconnect()
    sizes = children = null
    settled.cancel()
    later.cancel()
  }

  /**
   * 只在版面改變時量，不是一律開 overflow:auto —— 提示框貼近邊緣時會超出一點點，
   * 一律開的話捲軸會跟著滑鼠忽隱忽現，圖也跟著變寬變窄
   */
  function measure(el: HTMLElement): void {
    const over = el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1
    // 捲軸占著寬度時不能關：關掉後變寬、等比例的圖跟著變高，又超出，會一直來回
    const bars = el.offsetWidth > el.clientWidth || el.offsetHeight > el.clientHeight
    overflows.value = over || (overflows.value && bars)
  }

  watch(
    [body, definite],
    ([el, on]) => {
      stop()
      height.value = 0
      overflows.value = false
      if (!el || !hasObserver()) return
      const observer = new ResizeObserver((entries) => {
        const own = entries.filter((e) => e.target === el).pop()
        if (own && on) height.value = Math.floor(own.contentRect.height)
        changes.value++
        settled.request()
      })
      const observeAll = () => {
        observer.disconnect()
        for (const target of [el, ...Array.from(el.children)]) observer.observe(target)
      }
      sizes = observer
      observeAll()
      // 圖表可能晚一點才掛上來（延遲載入、載入完才顯示）
      children = new MutationObserver((records) => {
        if (records.some((r) => r.target === el && r.type === 'childList')) observeAll()
        else settled.request()
      })
      children.observe(el, { childList: true })
    },
    { flush: 'post' }
  )
  // 捲動中：圖表縮回來時不一定會改變外層的大小（只有裡面的 svg 變窄），所以盯著內容，放得下就收掉捲動
  watch(overflows, (on) => {
    if (body.value) children?.observe(body.value, { childList: true, subtree: on, attributes: on })
  })
  onBeforeUnmount(stop)
  return overflows
}

export interface FrameHeightOptions<K extends string = 'height'> {
  /** 使用端用哪個 prop 指定高度，預設 height；正方形的圖用 size。給好幾個時，指定了任何一個都算 */
  prop?: K | readonly K[]
  /** 沒有配合外框時的高度，預設是那個 prop 的值（高度由內容決定的圖給算出來的高度） */
  natural?: () => number
  /** 再矮就看不清楚的高度。給 natural 一樣的值就是只會長高、不會縮短 */
  min?: () => number
  /** 再高就不好看的高度，預設不限；超過時留白 */
  max?: () => number
  /** 實際畫出來的高度，預設就是回傳的高度；等比例縮放的圖不一定用得完 */
  drawn?: () => number
  /** 只在某些模式下由列數決定高度時用：回傳 false 就不配合 */
  enabled?: () => boolean
}

const px = (value: string) => Math.max(0, parseFloat(value) || 0)

/** 上下沒有重疊：是上下排，不是並排 */
const apart = (a: DOMRect, b: DOMRect) => a.bottom <= b.top + 1 || b.bottom <= a.top + 1

/** 容器裡占著版面的子元素，上下緣含 margin（提示框、sr-only 是絕對定位，不算） */
function rowsOf(parent: Element): { el: Element; rect: DOMRect; top: number; bottom: number }[] {
  return Array.from(parent.children).flatMap((el) => {
    const style = getComputedStyle(el)
    if (style.position === 'absolute' || style.position === 'fixed' || style.display === 'none') return []
    const rect = el.getBoundingClientRect()
    return [{ el, rect, top: rect.top - px(style.marginTop), bottom: rect.bottom + px(style.marginBottom) }]
  })
}

/** 容器自己的 padding、框線與橫向捲軸 */
function edgesOf(el: HTMLElement): number {
  const style = getComputedStyle(el)
  return px(style.paddingTop) + px(style.paddingBottom) + el.offsetHeight - el.clientHeight
}

/**
 * 圖表從上到下的內容高度
 * @description 不用 offsetHeight：在 flex / grid 裡會被撐到跟隔壁一樣高，多出來的空白不能算
 */
function contentHeight(chart: HTMLElement, scale: number): number {
  const rows = rowsOf(chart)
  if (!rows.length) return edgesOf(chart)
  return (maxOf(rows.map((r) => r.bottom)) - minOf(rows.map((r) => r.top))) / scale + edgesOf(chart)
}

/** 外框裡、圖表以外占掉的高度：跟圖表上下排的說明文字、外面包的 padding（並排的不算） */
function heightAround(chart: HTMLElement, body: HTMLElement, scale: number): number {
  let total = 0
  for (let el = chart, parent = el.parentElement; el !== body && parent; el = parent, parent = el.parentElement) {
    const own = el.getBoundingClientRect()
    const rows = rowsOf(parent).filter((r) => r.el === el || apart(r.rect, own))
    if (rows.length && own.height) {
      total += (own.top - minOf(rows.map((r) => r.top)) + maxOf(rows.map((r) => r.bottom)) - own.bottom) / scale
    }
    if (parent !== body) total += edgesOf(parent)
  }
  return total
}

const hyphenate = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)

/**
 * 高度由 prop 或內容決定的圖表用：在 ChptChartFrame 裡配合外框的高度
 *
 * - 放大檢視：撐滿整個圖表區
 * - 平常：外框有給 height、圖表自己沒有指定高度時配合外框；自己指定了就照指定的
 * - 外框裡有兩張圖上下排：分不出誰該多高，維持原本的高度（並排的各自配合）
 * - 不在外框裡，或沒有開 autoResize：就是原本的高度
 *
 * @description 圖例、摘要那幾列的高度會隨寬度換行改變，所以用量的：
 *   其他列 = 整個元件的高度 − 目前畫的高度 + 外框裡圖表上下的其他東西；圖的高度 = 可用高度 − 其他列
 */
export function useFrameHeight<K extends string = 'height'>(
  props: Readonly<{ autoResize?: boolean } & { [P in NoInfer<K>]?: number }>,
  options: FrameHeightOptions<K> = {}
): ComputedRef<number> {
  const names = ([] as string[]).concat(options.prop ?? 'height')
  const own = (name: string) => (props as Record<string, number | undefined>)[name] ?? 0
  const natural = options.natural ?? (() => own(names[0]))
  const min = options.min ?? (() => MIN_HEIGHT)
  const max = options.max ?? (() => Infinity)

  const frame = inject(FrameHeightKey, null)
  const instance = getCurrentInstance()
  if (!frame || !instance) return computed(natural)

  /** 其他列的高度；-1 為還沒量到，或不該配合（上下排了好幾張圖） */
  const others = ref(-1)
  const fit = computed(() => {
    if (options.enabled && !options.enabled()) return false
    // 沒有 autoResize 這個 prop 的圖一律跟著容器
    if ((props as { autoResize?: boolean }).autoResize === false || frame.height.value <= 0) return false
    // 讀 props 是為了在它改變時重算（vnode.props 本身不是響應式的）
    const given = names.filter((name) => own(name) > 0 && (instance.vnode.props?.[name] ?? instance.vnode.props?.[hyphenate(name)]) !== undefined)
    return frame.expanded.value || !given.length
  })
  const height = computed(() => {
    if (!fit.value || others.value < 0) return natural()
    // 使用端指定的高度比 max 還高時，放大檢視不能反而變矮
    return Math.min(Math.max(max(), natural()), Math.max(min(), frame.height.value - others.value))
  })

  // 掛載後才算：drawn 會用到圖表後面才宣告的東西。
  // 外框也可能早就量好了（圖表延遲載入），fit 一開始就是 true，要靠掛載來觸發
  const mounted = ref(false)
  onMounted(() => (mounted.value = true))

  /**
   * 有些圖的其他列會隨圖的大小換位置（圖例從旁邊移到下面），量到的高度就在兩個值之間來回、停不下來：
   * 短時間內來回兩趟時，固定用比較高的那個
   */
  let seen: { value: number; at: number }[] = []
  function settle(value: number): void {
    if (seen.length && seen[seen.length - 1].value === value) return
    const now = Date.now()
    seen = [...seen.filter((s) => now - s.at < 1500), { value, at: now }].slice(-4)
    const [a, b, c, d] = seen.map((s) => s.value)
    others.value = seen.length === 4 && a === c && b === d ? Math.max(a, b) : value
  }

  /** 畫面上現在的高度（重繪完才更新） */
  let drawn = 0
  watch(
    () => (mounted.value ? (options.drawn?.() ?? height.value) : 0),
    (h) => (drawn = h),
    { flush: 'post' }
  )
  let root: HTMLElement | null = null

  /** 現在畫面上其他列的高度 */
  function measureOthers(): number {
    const body = frame?.body.value
    if (!root || !body) return -1
    const rect = root.getBoundingClientRect()
    for (const chart of frame.charts) if (chart !== root && apart(chart.getBoundingClientRect(), rect)) return -1
    // 整個畫面縮放顯示（transform: scale）時，換算回排版的尺寸
    const scale = rect.height / root.offsetHeight || 1
    return Math.max(0, Math.ceil(contentHeight(root, scale) - drawn + heightAround(root, body, scale)))
  }

  let observer: ResizeObserver | null = null
  const remeasure = () => {
    if (root) settle(measureOthers())
  }
  // 正在圖上拖曳時等放開再量，比例尺才不會在手指底下換掉
  const update = onNextFrame(() => whenSettled(remeasure))
  function stop(): void {
    observer?.disconnect()
    observer = null
    update.cancel()
    if (root) frame?.charts.delete(root)
    root = null
    seen = []
  }
  watch(
    () => mounted.value && fit.value,
    (on) => {
      stop()
      const el = instance.proxy?.$el as HTMLElement | undefined
      if (!on || !el || !hasObserver()) {
        others.value = -1
        return
      }
      root = el
      frame.charts.add(el)
      // 第一次馬上量：畫面還沒出來，不會先看到原本的高度閃一下
      settle(measureOthers())
      observer = new ResizeObserver(update.request)
      observer.observe(el)
    },
    { flush: 'post' }
  )
  watch(frame.changes, () => root && update.request())
  // 被撐高的圖表，圖例多一行也不會改變大小：重繪之後都再量一次（一個畫面更新最多一次）
  onUpdated(() => root && update.request())
  onBeforeUnmount(stop)
  return height
}

export interface FrameRowsOptions<K extends string = 'rowHeight'> {
  /** 使用端用哪個 prop 指定每列的高度，預設 rowHeight（沒有這個 prop 的圖一律配合） */
  prop?: K
  /** 原本每列的高度 */
  rowHeight: () => number
  /** 每列最矮縮到多少，預設七成；列高由文字決定的圖給 rowHeight 一樣的值（長條變細也省不了空間） */
  minRow?: () => number
  rows: () => number
  /** 同一張 svg 裡、列以外的高度（座標軸、上下留白）；一列一個 HTML 元素時不用給 */
  extra?: () => number
  enabled?: () => boolean
}

/** 每列最矮：字是 11～12px，再矮上下兩列的字就貼在一起 */
const MIN_ROW = 16

/**
 * 高度由列數決定的圖表用：在 ChptChartFrame 裡把每列加高或縮一點，配合外框的高度
 *
 * - 外框有剩：每列最多加高到兩倍。再高長條就太粗，寧可留白
 * - 差一點放不下：每列最多縮到七成，還放不下才在外框裡捲動
 * - 使用端自己指定了每列高度就照指定的，放大檢視時才加高
 *
 * @returns 每列的高度；加高、縮短時取整數，格線才清楚
 */
export function useFrameRows<K extends string = 'rowHeight'>(
  props: Readonly<{ autoResize?: boolean } & { [P in NoInfer<K>]?: number }>,
  options: FrameRowsOptions<K>
): ComputedRef<number> {
  const base = options.rowHeight
  const rows = () => Math.max(1, options.rows())
  const minRow = options.minRow ?? (() => Math.min(base(), Math.max(MIN_ROW, Math.ceil(base() * 0.7))))
  const extra = options.extra ?? (() => 0)
  const total = (rowHeight: number) => extra() + rows() * rowHeight
  const height = useFrameHeight<K>(props, {
    prop: options.prop ?? ('rowHeight' as K),
    natural: () => total(base()),
    min: () => total(minRow()),
    max: () => total(base() * 2),
    drawn: (): number => total(rowHeight.value),
    enabled: options.enabled,
  })
  const rowHeight = computed((): number => (height.value === total(base()) ? base() : Math.floor((height.value - extra()) / rows())))
  return rowHeight
}
