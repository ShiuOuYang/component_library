/**
 * 圖表外框的尺寸：四周留白、圖例排列、X 刻度文字的空間
 *
 * 沒有給 margin（或只給了其中幾邊）時，上下的留白依實際要畫的東西決定：
 * 沒標題時上方不必空一大塊，X 標籤轉了角度、圖例排成兩列時下方自動加高。
 * 左右固定 80px，上下排的多張圖 X 軸才對得齊；圖很窄時才依刻度文字的寬度縮小。
 * @internal
 */
import { computed, type ComputedRef } from 'vue'
import * as d3 from 'd3'
import type { ChptLocale } from '../../../shared/locale'
import { useMediaQuery } from '../../../shared/useMediaQuery'
import { TICK_HEIGHT, TICK_OFFSET, labelRoom, tickSpace, tickWidth, widestTick } from '../../utils/axisLabels'
import { isBandScale } from '../../types/chart.types'
import type { ChartLayer, ChartMargin, XDomain, XScale, YDomain } from '../../types/chart.types'
import { layerLabel, resolveSeriesColor } from '../faceChart/facetHelpers'
import { createXScale } from '../useChartScales'
import type { DualAxisResolvedProps } from './context'
import { LEGEND_ROW, LEGEND_ROW_TOUCH, continuousTickText, layoutLegend, legendHeight, type LegendRow } from './frameLayout'
import { dualAxisLayerKey } from './helpers'
import type { LegendItem } from './types'

/** 左右留白的預設值 */
const SIDE = 80
/** 比這窄的圖（手機、側欄）左右各 80px 會吃掉一半寬度 */
const NARROW = 480
/** 窄圖左右至少留這麼多：X 軸第一個與最後一個標籤有一半在繪圖區外 */
const SIDE_MIN = 36
/** X 軸標題佔的高度 */
export const AXIS_TITLE = 18

export interface FrameLayoutInput {
  props: DualAxisResolvedProps
  i18n: ComputedRef<ChptLocale>
  effectiveWidth: ComputedRef<number>
  effectiveHeight: ComputedRef<number>
  /** 沒有縮放時的 X 範圍；用函式取，比例尺建立在這個版面之後 */
  baseXDomain: () => XDomain | null
  /** 一側 Y 軸全部資料的範圍（不隨縮放改變，留白才不會跟著跳） */
  yBounds: (side: 'left' | 'right') => YDomain | null
  /** 第 index 個圖層畫出來的顏色 */
  paintAt: (index: number) => string
}

export function useFrameLayout({ props, i18n, effectiveWidth, effectiveHeight, baseXDomain, yBounds, paintAt }: FrameLayoutInput) {
  /** 一側 Y 軸刻度文字的寬度；沒有座標軸為 0 */
  function yLabelWidth(side: 'left' | 'right'): number {
    const bounds = yBounds(side)
    if (!bounds) return 0
    const [lo, hi] = bounds.map(Number)
    const format = (side === 'left' ? props.yLeftAxisFormat : props.yRightAxisFormat) ?? d3.tickFormat(lo, hi, 5)
    return widestTick(d3.ticks(lo, hi, 5).map((v) => String(format(v))))
  }
  /** 左右取一樣寬，繪圖區才在正中間 */
  const side = computed(() => {
    if (effectiveWidth.value >= NARROW) return SIDE
    const title = props.yLeftAxisLabel || props.yRightAxisLabel ? AXIS_TITLE : 0
    // 外側再留 4
    return Math.min(SIDE, Math.max(SIDE_MIN, Math.ceil(Math.max(yLabelWidth('left'), yLabelWidth('right')) + TICK_OFFSET + 4 + title)))
  })
  const left = computed(() => props.margin?.left ?? side.value)
  const right = computed(() => props.margin?.right ?? side.value)
  const chartWidth = computed(() => Math.max(0, effectiveWidth.value - left.value - right.value))

  // ===== 圖例 =====

  /** 一個圖層的圖例項；堆疊長條一段一項 */
  function itemsOf(layer: ChartLayer, index: number): LegendItem[] {
    if (layer.legend?.show === false) return []
    if (layer.type === 'stacked-bar') {
      return (layer.stackKeys ?? []).map((key, i) => ({ label: key, color: resolveSeriesColor(layer.colorScale, key, i), type: 'rect' }))
    }
    if (layer.type === 'trigger-line') return []
    const base = { label: layerLabel(layer, i18n.value), color: paintAt(index), layerKey: dualAxisLayerKey(layer, index) }
    if (layer.type === 'scatter') return [{ ...base, type: 'scatter', dotSize: layer.dotSize || 4 }]
    return [{ ...base, type: layer.type === 'bar' ? 'rect' : 'line' }]
  }

  const legendItems = computed<LegendItem[]>(() => [
    ...props.layers.flatMap(itemsOf),
    ...props.triggerLines
      .filter((l) => l.showInLegend !== false && l.label)
      .map((l) => ({ label: l.label!, color: l.color || '#9ca3af', type: 'trigger-line' as const, strokeDasharray: l.strokeDasharray })),
  ])

  const coarse = useMediaQuery('(pointer: coarse)')
  const legendRowHeight = computed(() => (coarse.value && props.layerToggle ? LEGEND_ROW_TOUCH : LEGEND_ROW))

  /**
   * 圖例以繪圖區為中心，左右兩邊都不超出圖外。
   * 給的下方留白放不下的列不畫，不要只露出上半截；圖層明確設了 legend.show 時照畫，
   * 🔧 但整列都落在圖外的還是不畫（分面圖上面幾格的下緣只有 10px）：看不到，鍵盤卻會停在上面
   */
  const legendRows = computed<LegendRow[]>(() => {
    const rows = layoutLegend(legendItems.value, chartWidth.value + 2 * Math.min(left.value, right.value) - 8)
    const bottom = props.margin?.bottom
    if (bottom === undefined) return rows
    const shown = props.layers.some((l) => l.legend?.show === true)
    const fits = shown
      ? Math.ceil((bottom - TICK_HEIGHT) / legendRowHeight.value)
      : Math.floor((bottom - TICK_HEIGHT - legendHeight(1)) / legendRowHeight.value) + 1
    return rows.slice(0, Math.max(0, fits))
  })
  const legendH = computed(() => legendHeight(legendRows.value.length, legendRowHeight.value))

  // ===== X 刻度文字 =====

  /** 全覽時最寬的刻度文字（縮放後不重算，不然滾輪一動圖就跟著變高變矮） */
  const widestX = computed(() => {
    const domain = baseXDomain()
    if (!props.xAxisLabelRotate || !domain?.length) return 0
    const xs: XScale = createXScale(props.xScaleType, domain, Math.max(1, chartWidth.value))
    const widest = (values: readonly unknown[], text: (v: unknown) => string) => values.reduce<number>((m, v) => Math.max(m, tickWidth(text(v))), 0)
    if (!isBandScale(xs)) return widest((xs as d3.ScaleContinuousNumeric<number, number>).ticks(8), continuousTickText(xs, 8, props.xAxisFormat, i18n.value))
    const every = Math.max(1, Math.ceil(domain.length / 60))
    const format = props.xAxisFormat as ((v: unknown) => string) | null
    return widest((domain as string[]).filter((_c, i) => i % every === 0), (v) => String((format ? format(v) : v) ?? ''))
  })
  const tickH = computed(() => tickSpace(widestX.value, props.xAxisLabelRotate, effectiveHeight.value))
  const titleH = computed(() => (props.xAxisLabel ? AXIS_TITLE : 0))

  // ===== 留白 =====

  const plotMargin = computed<ChartMargin>(() => {
    const autoBottom = Math.ceil(tickH.value + titleH.value + (legendH.value ? 8 + legendH.value + 15 : 10))
    return {
      top: props.margin?.top ?? (props.title ? 60 : 20),
      right: right.value,
      bottom: props.margin?.bottom ?? autoBottom,
      left: left.value,
    }
  })
  const chartHeight = computed(() => Math.max(0, effectiveHeight.value - plotMargin.value.top - plotMargin.value.bottom))

  /** 圖例頂端（從繪圖區底邊算起）；給了比較小的下方留白時往上靠，貼著圖的底邊 */
  const legendTop = computed(() => {
    const wanted = tickH.value + titleH.value + 8
    return Math.min(wanted, Math.max(TICK_HEIGHT, plotMargin.value.bottom - legendH.value - 2))
  })
  /** 刻度文字往下可以用多高（扣掉 X 軸標題與圖例） */
  const tickRoom = computed(() => {
    const end = legendH.value ? legendTop.value - 4 : plotMargin.value.bottom - 2
    return labelRoom(end - titleH.value, tickH.value, props.margin?.bottom !== undefined)
  })
  /** X 軸標題的基線 */
  const xTitleY = computed(() => Math.min(tickH.value + 13, (legendH.value ? legendTop.value : plotMargin.value.bottom) - 5))

  return { chartWidth, chartHeight, plotMargin, legendRows, legendRowHeight, legendTop, tickRoom, xTitleY }
}

export type FrameLayout = ReturnType<typeof useFrameLayout>
