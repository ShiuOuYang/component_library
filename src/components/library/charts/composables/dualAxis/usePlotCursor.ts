/**
 * 同一個 X 上各系列的值：內建提示框、鍵盤游標、axis 模式的滑鼠共用
 *
 * 滑鼠指到哪一筆由 useTooltip 記錄（tooltipData）；鍵盤與 axis 模式指的是「某個 X」，
 * 記在這裡的 cursor。兩者最後都整理成同一種內容（hovered），提示框、標記與導引線都從它算出來。
 * @internal
 */
import { computed, inject, shallowRef, toRaw, watch, type Ref } from 'vue'
import * as d3 from 'd3'
import { isBandScale } from '../../types/chart.types'
import type { ChartDatum, ChartLayer, TooltipItem, TooltipPayload, TooltipPosition, XDomain } from '../../types/chart.types'
import { stackStart } from '../../utils/layerExtent'
import { nearestIndex } from '../../utils/timeSeries'
import { CELL_RELAY } from '../faceChart/cellRelay'
import { averageGap, facetIndexAt, facetSeries, facetXKeys, inXDomain, type FacetSeries, type FacetXKey } from '../faceChart/facetCursor'
import { formatReading, formatXValue, layerLabel } from '../faceChart/facetHelpers'
import { barSlots, baselineOf, clickPayload, datumKey, dualAxisLayerKey, filterVisibleLayers } from './helpers'
import type { DualAxisContext, HoverHandlers } from './context'
import type { BoundDatum } from './types'

/** 某個 X 上的一筆：第 si 條系列的第 i 點 */
interface CursorItem {
  si: number
  i: number
  series: FacetSeries
  value: number
}

/** 資料在圖上的位置（相對繪圖區） */
type Mark = { kind: 'point'; x: number; y: number } | { kind: 'rect'; x: number; y: number; w: number; h: number }

export type CursorMark = Mark & { id: string; color: string; active: boolean }

interface CursorState {
  x: FacetXKey
  si: number
  i: number
  /** 是否指著這一筆；axis 模式的滑鼠離每一筆都遠時為 false（列出全部、不強調任何一個） */
  near: boolean
  source: 'axis' | 'key'
}

/** 提示框最多列幾個系列 */
const MAX_ROWS = 12
/** axis 模式：滑鼠離標記多近才算指著它（px） */
const NEAR = 40
/** 鍵盤移動時，系列不超過這個數才逐一唸出來 */
const MAX_SPOKEN = 6

export interface PlotCursorDeps extends HoverHandlers {
  tooltipData: Ref<TooltipPayload | null>
  tooltipVisible: Ref<boolean>
  /** 顯示提示框並送出事件；silent 時不送 layer-hover（還是同一筆，只有位置變了） */
  showTooltip: (payload: TooltipPayload, silent?: boolean) => void
  setCrosshair: (value: number | string | Date | null) => void
  isLargeLayer: (count: number) => boolean
  /** 用的是內建提示框（沒有自訂插槽，也沒有自己監聽 tooltip-show） */
  usesBuiltIn: () => boolean
  /** 給螢幕報讀器的文字 */
  announce: (text: string) => void
  /** 平移到看得到這個 X */
  revealX: (x: FacetXKey) => void
}

export function usePlotCursor(ctx: DualAxisContext, deps: PlotCursorDeps) {
  const { props, emit, i18n, containerRef, plotRef, xScale, xZoomBounds, currentXDomain, yLeftScale, yRightScale, processedLeftLayers, processedRightLayers, visibleLayers, hiddenLayerSet, chartWidth, chartHeight, barGap, layout, paintOf } = ctx
  const { tooltipData, tooltipVisible, showTooltip, setCrosshair, isLargeLayer, usesBuiltIn, announce, revealX } = deps

  // ===== 系列與 X =====

  /** 目前顯示的圖層整理成可以讀數的系列；要用到時才算（10 萬筆的圖不必每次重繪都整理） */
  const series = computed<FacetSeries[]>(() =>
    // 這裡只有顯示中的圖層，沒指定顏色的長條要用它在全部圖層裡的顏色
    facetSeries(visibleLayers.value, props.xScaleType, i18n.value).map((s) => (s.seriesKey === undefined ? { ...s, color: paintOf(s.layer) } : s))
  )
  const domain = computed(() => (xScale.value?.domain() ?? null) as XDomain | null)
  /** 鍵盤走得到的 X：至少一個系列有值。沒有值的 X 停下來也讀不出東西，看起來像卡住 */
  const readable = (list: readonly FacetSeries[]): FacetSeries[] => list.map((s) => ({ ...s, xs: s.xs.filter((_, i) => Number.isFinite(s.ys[i])) }))
  const xKeys = computed(() => facetXKeys([readable(series.value)], domain.value, props.xScaleType))
  /**
   * 放大時走得到的 X：畫面外的也算，走過去時畫面跟著平移。
   * 放大時 visibleLayers 只剩畫面裡的資料，要從原本的圖層整理
   */
  const everyKey = computed(() => {
    const layers = filterVisibleLayers(props.layers, props.layers.map(dualAxisLayerKey), hiddenLayerSet.value)
    return facetXKeys([readable(facetSeries(layers, props.xScaleType, i18n.value))], xZoomBounds.value, props.xScaleType)
  })
  /**
   * axis 模式的滑鼠會吸附的 X。散點不算：離滑鼠最近的 X 可能在圖的另一頭。
   * 沒有值的 X 要算：滑到缺值的地方就收起來，不拿旁邊的數字充數
   */
  const snapKeys = computed(() => facetXKeys([series.value.filter((s) => s.type !== 'scatter')], domain.value, props.xScaleType))

  /** 某個 X 上的每一筆。散點只算剛好在這個 X 的（可能不只一點），別的點只是離得近 */
  function itemsAt(x: FacetXKey): CursorItem[] {
    const out: CursorItem[] = []
    series.value.forEach((s, si) => {
      if (s.type !== 'scatter') {
        const i = facetIndexAt(s, x)
        if (i >= 0) out.push({ si, i, series: s, value: s.ys[i] })
        return
      }
      const from = typeof x === 'number' ? Math.max(0, d3.bisectLeft(s.xs as number[], x)) : 0
      for (let i = from; i < s.xs.length; i++) {
        if (s.xs[i] === x) {
          if (Number.isFinite(s.ys[i])) out.push({ si, i, series: s, value: s.ys[i] })
        } else if (typeof x === 'number') break
      }
    })
    return out
  }

  const keyOf = (item: CursorItem): FacetXKey => item.series.xs[item.i]
  /** 還原成資料原本的型別（時間軸為 Date），格式化函式才收得到對的東西 */
  const rawX = (item: CursorItem) => item.series.layer.xValue!(item.series.rows[item.i])
  const xText = (item: CursorItem): string => formatXValue(rawX(item), props.xAxisFormat, i18n.value)
  /** 一側 Y 軸的數值；軸的範圍很窄時（9,999.9～10,000.1）多留幾位小數 */
  function readingText(value: number, right: boolean): string {
    const format = right ? props.yRightAxisFormat : props.yLeftAxisFormat
    if (format) return format(value)
    const [a, b] = ((right ? yRightScale : yLeftScale).value?.domain() ?? [0, 0]).map(Number)
    return formatReading(value, Math.abs(b - a))
  }
  const valueText = (item: CursorItem): string => readingText(item.value, item.series.side === 'right')

  // ===== 位置 =====

  const bars = computed(() => [...processedLeftLayers.value, ...processedRightLayers.value].filter((l) => l.type === 'bar'))
  const slots = computed(() => (xScale.value && bars.value.length ? barSlots(xScale.value, bars.value, barGap.value) : null))

  function xPixel(raw: unknown): number | null {
    const xs = xScale.value
    if (!xs) return null
    if (isBandScale(xs)) {
      const p = xs(String(raw))
      return p === undefined ? null : p + xs.bandwidth() / 2
    }
    const p = (xs as d3.ScaleContinuousNumeric<number, number>)(Number(raw))
    return Number.isFinite(p) ? p : null
  }

  /** 一筆資料畫在哪裡；畫不出來時為 null */
  function markOf(item: CursorItem): Mark | null {
    const { series: s, value } = item
    const xs = xScale.value
    const ys = s.side === 'right' ? yRightScale.value : yLeftScale.value
    if (!xs || !ys) return null
    const box = (x: number | undefined, a: number, b: number, w: number): Mark | null =>
      x === undefined || !Number.isFinite(a) || !Number.isFinite(b) ? null : { kind: 'rect', x, y: Math.min(a, b), w, h: Math.abs(a - b) }
    if (s.type === 'bar') return slots.value ? box(slots.value.left(rawX(item), bars.value.indexOf(s.layer)), baselineOf(ys), ys(value), slots.value.width) : null
    if (s.type === 'stacked-bar') {
      if (!isBandScale(xs)) return null
      const from = stackStart(s.rows[item.i], s.layer.stackKeys ?? [], s.seriesKey ?? '')
      return box(xs(String(rawX(item))), ys(from), ys(from + value), xs.bandwidth())
    }
    const x = xPixel(rawX(item))
    const y = ys(value)
    return x === null || !Number.isFinite(y) ? null : { kind: 'point', x, y }
  }

  // ===== 目前指到的 X =====

  const cursor = shallowRef<CursorState | null>(null)

  const isLarge = (layer: ChartLayer) => isLargeLayer(layer.data?.length ?? 0)

  /** 目前指到的那個 X 與上面的每一筆；參考線、找不到資料時為 null */
  const hovered = computed<{ items: CursorItem[]; active: CursorItem | null; at: CursorItem } | null>(() => {
    const c = cursor.value
    if (c) {
      const s = series.value[c.si]
      const own = s && Number.isFinite(s.ys[c.i]) ? { si: c.si, i: c.i, series: s, value: s.ys[c.i] } : null
      const items = own ? include(itemsAt(c.x), own) : itemsAt(c.x)
      const at = own ?? items[0]
      return at ? { items, active: c.near ? at : null, at } : null
    }
    const p = tooltipData.value
    if (!tooltipVisible.value || !p || p.layer.type === 'trigger-line') return null
    const at = locate(p.data, p.layer, p.seriesKey, p.key)
    return at ? { items: around(at), active: at, at } : null
  })

  /**
   * 滑鼠指到的資料對應到哪一條系列的哪一點
   * @description 資料定時更新的圖，滑鼠停著不動時整批資料會換新：找不到原本的物件就用同名系列、同一個鍵找回來
   */
  function locate(data: ChartDatum, layer: ChartLayer, seriesKey?: string, key?: string): CursorItem | null {
    const rawLayer = toRaw(layer)
    let si = series.value.findIndex((s) => toRaw(s.layer) === rawLayer && s.seriesKey === seriesKey)
    if (si < 0) si = series.value.findIndex((s) => s.type === layer.type && s.seriesKey === seriesKey && s.label === (seriesKey ?? layerLabel(layer, i18n.value)))
    const s = series.value[si]
    if (!s) return null
    let i = s.rows.indexOf(toRaw(data))
    if (i < 0 && key !== undefined) i = s.rows.findIndex((row, j) => datumKey(s.layer, row, j) === key)
    return i < 0 || !Number.isFinite(s.ys[i]) ? null : { si, i, series: s, value: s.ys[i] }
  }

  const sameItem = (a: CursorItem, b: CursorItem) => a.si === b.si && a.i === b.i
  /** 同一條系列在同一個 X 有好幾筆時，以指到的那一筆為準 */
  function include(items: CursorItem[], at: CursorItem): CursorItem[] {
    if (items.some((it) => sameItem(it, at))) return items
    const mine = items.findIndex((it) => it.si === at.si)
    return mine < 0 ? [at, ...items] : items.map((it, k) => (k === mine ? at : it))
  }
  /** 和這一筆同一個 X 的每一筆；散點只看自己 */
  const around = (at: CursorItem): CursorItem[] => (at.series.type === 'scatter' ? [at] : include(itemsAt(keyOf(at)), at))

  function tooltipItems(items: readonly CursorItem[], active: CursorItem | null): TooltipItem[] {
    return items.map((it) => ({
      label: it.series.label,
      color: it.series.color,
      value: it.value,
      text: valueText(it),
      data: it.series.rows[it.i],
      layer: it.series.layer,
      ...(it.series.seriesKey !== undefined && { seriesKey: it.series.seriesKey }),
      active: !!active && sameItem(it, active),
    }))
  }

  /** 這一筆的原始資料、圖層與鍵（與滑過、點擊圖形時同一套） */
  function boundOf({ series: { layer, rows, seriesKey }, i }: CursorItem): BoundDatum {
    const rawData = rows[i]
    return { rawData, layer, seriesKey, key: datumKey(layer, rawData, layer.keyFn ? (layer.data ?? []).indexOf(rawData) : i) }
  }
  function payloadOf(at: CursorItem, items: readonly CursorItem[], active: CursorItem | null, position: TooltipPosition): TooltipPayload {
    const { rawData, layer, seriesKey, key } = boundOf(at)
    return { data: rawData, layer, seriesKey, key, position, items: tooltipItems(items, active) }
  }

  // ===== 內建提示框、標記、導引線 =====

  /** 堆疊長條這個 X 的總和；只有一組堆疊、而且超過一段時才有意義 */
  function stackTotal(items: readonly CursorItem[]): string | null {
    const stacked = items.filter((it) => it.series.type === 'stacked-bar')
    if (stacked.length < 2 || stacked.some((it) => it.series.layer !== stacked[0].series.layer)) return null
    return valueText({ ...stacked[0], value: stacked.reduce((sum, it) => sum + it.value, 0) })
  }

  const tooltipView = computed(() => {
    const p = tooltipData.value
    if (!tooltipVisible.value || !p) return null
    if (p.layer.type === 'trigger-line') {
      const { value, label, type, yAxis } = p.data as { value: number; label?: string; type?: string; yAxis?: string }
      const text = type === 'vertical' ? formatXValue(props.xScaleType === 'time' ? new Date(value) : value, props.xAxisFormat, i18n.value) : readingText(value, yAxis === 'right')
      return { x: '', rows: [{ label: label || i18n.value.chart.layerTypes['trigger-line'], color: p.layer.color ?? '#9ca3af', text, active: false }], total: null, more: 0 }
    }
    const h = hovered.value
    if (!h) return null
    const all = tooltipItems(h.items, h.active)
    // 系列很多時只列前幾個，但指到的那個一定要在裡面
    const at = all.findIndex((r) => r.active)
    const rows = all.length > MAX_ROWS ? [...all.slice(0, MAX_ROWS - 1), all[at >= MAX_ROWS ? at : MAX_ROWS - 1]] : all
    return { x: xText(h.at), rows, total: stackTotal(h.items), more: all.length - rows.length }
  })

  /** 標記只畫在繪圖區裡：縮放後在外面的點不畫，長條切掉超出的部分 */
  function inPlot(m: Mark): Mark | null {
    const w = chartWidth.value
    const h = chartHeight.value
    if (m.kind === 'point') return m.x >= -1 && m.x <= w + 1 && m.y >= -1 && m.y <= h + 1 ? m : null
    const x0 = Math.max(0, m.x)
    const y0 = Math.max(0, m.y)
    const x1 = Math.min(w, m.x + m.w)
    const y1 = Math.min(h, m.y + m.h)
    return x1 > x0 && y1 >= y0 ? { kind: 'rect', x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null
  }

  const cursorView = computed(() => {
    const c = cursor.value
    // 滑過大量資料的點時由 Canvas 模式自己畫標記，不必整理系列
    if (!c && tooltipData.value && isLarge(tooltipData.value.layer)) return null
    const h = hovered.value
    if (!h) return null
    const marks: CursorMark[] = []
    for (const it of c ? h.items : [h.at]) {
      const active = !!h.active && sameItem(it, h.active)
      const m = markOf(it)
      const shown = m && inPlot(m)
      // 長條只框出指到的那一根，每根都框反而看不出指到誰
      if (shown && (shown.kind === 'point' || active)) marks.push({ ...shown, id: `${it.si}-${it.i}`, color: it.series.color, active })
    }
    const xs = xScale.value
    const at = c ? xPixel(c.x) : null
    if (!xs || at === null) return { marks, line: null, band: null }
    return isBandScale(xs) ? { marks, line: null, band: { x: at - xs.step() / 2, w: xs.step() } } : { marks, line: at, band: null }
  })

  // ===== 滑鼠 =====

  /** axis 模式最後一次的滑鼠位置：資料更新或滾輪縮放後，滑鼠沒動也要讀出新的值 */
  let lastMove: MouseEvent | null = null

  /** 滑過圖形：滑鼠接手，鍵盤的游標收起來 */
  const handleLayerHover: HoverHandlers['handleLayerHover'] = (event, data, layer, seriesKey, key) => {
    // 不列進提示框的圖層（例如只用來連線的線）：當作滑鼠在空白處，只送 layer-hover
    if (layer.tooltip === false) {
      if (!hoverAxisAt(event)) handleLayerLeave()
      emit('layer-hover', { data, layer, seriesKey, key })
      return
    }
    // axis 模式滑到圖形上：導引線與其他系列的標記留著，只是改成強調指到的那一筆
    const on = layer.type !== 'scatter' && layer.type !== 'trigger-line' && snapping() ? locate(data, layer, seriesKey, key) : null
    if (on) lastMove = event
    cursor.value = on && { x: keyOf(on), si: on.si, i: on.i, near: true, source: 'axis' }
    const items = () => {
      const at = locate(data, layer, seriesKey, key)
      return at ? tooltipItems(around(at), at) : []
    }
    deps.handleLayerHover(event, data, layer, seriesKey, key, layer.type === 'trigger-line' ? undefined : items)
  }

  /** 滑鼠離開。鍵盤正在用游標時不收：滑鼠只是經過 */
  function handleLayerLeave(): void {
    if (cursor.value?.source === 'key') return
    cursor.value = null
    deps.handleLayerLeave()
  }

  /** 有沒有「沒東西可以指」的線：不畫圓點、或大量資料的線 */
  const hasBareLine = () => visibleLayers.value.some((l) => (l.type === 'line' || l.type === 'area') && l.tooltip !== false && (!l.showDots || isLarge(l)))

  /** 滑鼠不在圖形上時要不要讀最近的 X */
  function snapping(): boolean {
    if (props.tooltipTrigger !== 'auto') return props.tooltipTrigger === 'axis'
    // 自己做提示框的人原本只在滑到圖形時收到事件，不能突然整張圖都在送
    return usesBuiltIn() && hasBareLine()
  }

  /** 繪圖區裡離 px 最近的 X；離得太遠（資料中間缺一段）時為 null */
  function nearestKey(px: number): FacetXKey | null {
    const xs = xScale.value
    if (!xs) return null
    if (isBandScale(xs)) {
      const cats = xs.domain()
      if (!cats.length) return null
      const start = (xs(cats[0]) ?? 0) - (xs.step() - xs.bandwidth()) / 2
      return cats[Math.min(cats.length - 1, Math.max(0, Math.floor((px - start) / xs.step())))]
    }
    const scale = xs as d3.ScaleContinuousNumeric<number, number>
    const keys = snapKeys.value as number[]
    const i = nearestIndex(keys, Number(scale.invert(px)))
    if (i < 0) return null
    const gap = averageGap(keys)
    const reach = Math.max(30, Math.abs(scale(keys[0] + gap) - scale(keys[0])) / 2 + 1)
    return Math.abs(scale(keys[i]) - px) <= reach ? keys[i] : null
  }

  /**
   * axis 模式：滑鼠在繪圖區裡，讀最近的 X
   * @returns 有沒有讀到；沒有時由呼叫端收起提示框
   */
  function hoverAxisAt(event: MouseEvent): boolean {
    if (!snapping() || !plotRef.value) return false
    lastMove = event
    const [mx, my] = d3.pointer(event, plotRef.value)
    if (mx < 0 || my < 0 || mx > chartWidth.value || my > chartHeight.value) return false
    const x = nearestKey(mx)
    const items = x === null ? [] : itemsAt(x).filter((it) => it.series.type !== 'scatter')
    if (x === null || !items.length) return false
    let at = items[0]
    let best = Infinity
    for (const it of items) {
      const m = markOf(it)
      if (!m) continue
      const d = m.kind === 'point' ? Math.abs(m.y - my) : Math.max(m.y - my, 0, my - m.y - m.h)
      if (d < best) {
        best = d
        at = it
      }
    }
    const near = best <= NEAR
    const prev = cursor.value
    const same = prev?.source === 'axis' && tooltipVisible.value && prev.x === x && prev.si === at.si && prev.i === at.i
    cursor.value = { x, si: at.si, i: at.i, near, source: 'axis' }
    showTooltip(payloadOf(at, items, near ? at : null, positionAt(event.clientX, event.clientY)), same)
    return true
  }

  function positionAt(clientX: number, clientY: number): TooltipPosition {
    const rect = containerRef.value?.getBoundingClientRect?.()
    return { pageX: clientX, pageY: clientY, containerX: rect ? clientX - rect.left : null, containerY: rect ? clientY - rect.top : null }
  }

  /** axis 模式點一下：對提示框裡強調的那一筆送 layer-click。滑鼠離每一筆都遠時不送 */
  function clickAxis(): boolean {
    const h = hovered.value
    if (cursor.value?.source !== 'axis' || !h?.active) return false
    emitClick(h.active)
    return true
  }

  const emitClick = (item: CursorItem): void => emit('layer-click', clickPayload(boundOf(item)))

  // ===== 鍵盤 =====

  /** 用 ↑↓ 選過的系列：左右移動時停在同一條；-1 為還沒選 */
  let prefer = -1
  /** 在分面網格裡：換格時接著看同一個 X */
  const relay = inject(CELL_RELAY, null)

  const indexOfKey = (x: FacetXKey, keys: readonly FacetXKey[] = xKeys.value): number =>
    typeof x === 'number' ? nearestIndex(keys as number[], x) : (keys as string[]).indexOf(x)
  const signature = (items: readonly CursorItem[]) => items.map((it) => `${it.si}:${it.i}`).join()

  /** 往旁邊走一步。兩條線的時間差一點點時，下一個 X 讀到的可能還是同樣幾筆，直接跳過 */
  function stepFrom(keys: readonly FacetXKey[], k: number, dir: 1 | -1): number {
    const now = signature(itemsAt(keys[k]))
    let next = k
    while (next + dir >= 0 && next + dir < keys.length) {
      next += dir
      if (signature(itemsAt(keys[next])) !== now) return next
    }
    return k
  }

  /** 用鍵盤走到這一筆時提示框放哪裡 */
  function spotOf(item: CursorItem): TooltipPosition {
    const m = markOf(item)
    const { left, top } = layout.plotMargin.value
    const rect = containerRef.value?.getBoundingClientRect?.()
    // 長條的提示框放在右上角外側，不要蓋住它；縮放後在畫面外的點，提示框仍留在圖的邊上
    const containerX = left + Math.min(chartWidth.value, Math.max(0, m ? (m.kind === 'rect' ? m.x + m.w : m.x) : 0))
    const containerY = top + Math.min(chartHeight.value, Math.max(0, m?.y ?? 0))
    return { pageX: (rect?.left ?? 0) + containerX, pageY: (rect?.top ?? 0) + containerY, containerX, containerY }
  }

  function moveTo(x: FacetXKey, items: readonly CursorItem[], item: CursorItem, speak: 'all' | 'one'): void {
    cursor.value = { x, si: item.si, i: item.i, near: true, source: 'key' }
    if (relay) Object.assign(relay, { x, series: prefer })
    showTooltip(payloadOf(item, items, item, spotOf(item)))
    setCrosshair(rawX(item))
    const t = i18n.value.dualAxis
    const say = (it: CursorItem) => t.reading(it.series.label, valueText(it))
    announce(
      speak === 'all' && items.length <= MAX_SPOKEN
        ? i18n.value.chart.titled(xText(item), items.map(say).join(i18n.value.chart.listSeparator))
        : t.position(say(item), xText(item), items.indexOf(item) + 1, items.length)
    )
  }

  /** 收起提示框與游標；沒有東西可收時回傳 false */
  function dismiss(): boolean {
    if (!cursor.value && !tooltipVisible.value) return false
    if (cursor.value?.source === 'key') {
      setCrosshair(null)
      if (relay) relay.x = null
    }
    cursor.value = null
    deps.handleLayerLeave()
    return true
  }
  /** 焦點離開圖表：只收鍵盤的游標，滑鼠指著的不動。念過的字也清掉，回到同一筆時才會再念一次 */
  function leaveKeys(): void {
    if (cursor.value?.source !== 'key') return
    dismiss()
    announce('')
  }
  /** 鍵盤交給別格：收起來，但停在哪個 X 留給下一格 */
  function handOver(): void {
    const x = relay?.x ?? null
    leaveKeys()
    if (relay) relay.x = x
  }
  /** 從別格接過鍵盤：停在同一個 X、同一條系列。這一格沒有那個 X、或縮放後不在畫面裡時不停 */
  function takeOver(): void {
    if (!relay?.moving || relay.x === null) return
    const x = xKeys.value[indexOfKey(relay.x)]
    if (x === undefined || !inXDomain(x, domain.value)) return
    const items = itemsAt(x)
    prefer = relay.series
    if (items.length) moveTo(x, items, items.find((it) => it.si === prefer) ?? items[0], 'all')
  }

  /** 方向鍵、Home、End、PageUp、PageDown、Enter；回傳有沒有用掉這個鍵 */
  function moveByKey(key: string): boolean {
    const shown = xKeys.value
    const keys = currentXDomain.value ? everyKey.value : shown
    if (!keys.length) return false
    const c = cursor.value
    const h = hovered.value
    if (key === 'Enter' || key === ' ') {
      if (!c || !h) return false
      emitClick(h.at)
      return true
    }
    // 還沒停在哪一筆時，從畫面的邊上開始；畫面裡剛好沒有資料就從最近的一筆
    const edge = (x: FacetXKey | undefined): number => Math.max(0, indexOfKey(x ?? Number(domain.value?.[0]), keys))
    const [first, last] = [edge(shown[0]), edge(shown[shown.length - 1])]
    // 滑鼠正指著一筆時從那裡開始走
    let k = c ? indexOfKey(c.x, keys) : h ? indexOfKey(keyOf(h.at), keys) : -1
    if (key === 'ArrowUp' || key === 'ArrowDown') {
      if (k < 0) k = first
      const items = itemsAt(keys[k])
      if (!items.length) return true
      const at = h ? items.findIndex((it) => sameItem(it, h.at)) : -1
      const step = key === 'ArrowDown' ? 1 : -1
      const item = items[at < 0 ? (step > 0 ? 0 : items.length - 1) : (at + step + items.length) % items.length]
      prefer = item.si
      moveTo(keys[k], items, item, 'one')
      return true
    }
    const end = keys.length - 1
    const jump = Math.max(1, Math.round(shown.length / 10))
    if (key === 'ArrowRight') k = k < 0 ? first : stepFrom(keys, k, 1)
    else if (key === 'ArrowLeft') k = k < 0 ? last : stepFrom(keys, k, -1)
    else if (key === 'PageDown') k = Math.min(end, (k < 0 ? first : k) + jump)
    else if (key === 'PageUp') k = Math.max(0, (k < 0 ? last : k) - jump)
    else if (key === 'Home') k = 0
    else if (key === 'End') k = end
    else return false
    // 先平移再讀：畫面外的資料還沒有整理進來
    if (!inXDomain(keys[k], domain.value)) revealX(keys[k])
    const items = itemsAt(keys[k])
    if (items.length) moveTo(keys[k], items, items.find((it) => it.si === prefer) ?? items[0], 'all')
    return true
  }

  /** 縮放的中心：停著、指著的那個 X；沒有時是最靠近正中間的一筆，放大才不會放到沒有資料的地方 */
  function zoomCenter(): FacetXKey | null {
    const x = cursor.value?.x ?? (hovered.value ? keyOf(hovered.value.at) : null)
    if (x !== null && inXDomain(x, domain.value)) return x
    const xs = xScale.value
    const keys = xKeys.value
    if (!xs || !keys.length || isBandScale(xs)) return null
    return keys[nearestIndex(keys as number[], Number((xs as d3.ScaleContinuousNumeric<number, number>).invert(chartWidth.value / 2)))]
  }
  /** 縮放之後唸目前看到的是哪一段 */
  function announceView(): void {
    const { zoomedTo, zoomedOut } = i18n.value.chart
    const ends: readonly (FacetXKey | Date)[] = xKeys.value.length > 1 ? xKeys.value : (domain.value ?? [])
    const text = (x: FacetXKey | Date) => formatXValue(props.xScaleType === 'time' ? new Date(x) : x, props.xAxisFormat, i18n.value)
    announce(currentXDomain.value && ends.length ? zoomedTo(text(ends[0]), text(ends[ends.length - 1])) : zoomedOut)
  }

  // 資料、縮放或隱藏的圖層變了：滑鼠依原本的位置重讀；指著圖形或用鍵盤走到的留在同一筆，不見了就收起來。
  // 🔧 tooltipData 也要換成新的：自訂的提示框、分面圖讀的是它，原本會一直停在舊的數字。
  // 不能監看 series：沒有游標時也會逼它整理一次全部資料
  watch(
    [visibleLayers, xScale, yLeftScale, yRightScale],
    () => {
      const c = cursor.value
      if (!c) {
        const p = tooltipData.value
        if (!tooltipVisible.value || !p || p.layer.type === 'trigger-line') return
        const at = locate(p.data, p.layer, p.seriesKey, p.key)
        if (at) tooltipData.value = payloadOf(at, around(at), at, p.position)
        else handleLayerLeave()
        return
      }
      if (c.source === 'axis') {
        if (!lastMove || !hoverAxisAt(lastMove)) dismiss()
        return
      }
      if (prefer >= series.value.length) prefer = -1
      const items = xKeys.value[indexOfKey(c.x)] === c.x ? itemsAt(c.x) : []
      if (!items.length) {
        dismiss()
        return
      }
      const item = items.find((it) => it.si === c.si) ?? items[0]
      cursor.value = { ...c, si: item.si, i: item.i }
      tooltipData.value = payloadOf(item, items, item, spotOf(item))
    },
    // 等畫面更新完再讀滑鼠位置（留白可能跟著變）
    { flush: 'post' }
  )

  return { tooltipView, cursorView, handleLayerHover, handleLayerLeave, hoverAxisAt, clickAxis, moveByKey, zoomCenter, announceView, dismiss, leaveKeys, handOver, takeOver }
}
