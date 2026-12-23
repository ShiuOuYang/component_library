import { centre } from './hoverSpots'

/** 跨圖表的測試共用：每張圖上拖得動的東西 */

/** 拖得動的東西：[說明, 圖, 抓哪裡, 拖多遠, 要打開的功能]；從圖形中間（或指定的位置）開始拖 */
export type Drag = [label: string, name: string, on: string, by: [number, number], props?: Record<string, unknown>, from?: [number, number]]
export const DRAGS: Drag[] = [
  ['選範圍', 'BeeswarmChart', 'svg', [90, 0], {}, [300, 150]],
  ['探針線', 'BoxPlotChart', '.bpc-probe-grab', [0, 40], { probeable: true, probe: 15 }],
  ['選一段', 'CandlestickChart', 'svg', [200, 0], { rangeSelectable: true }, [200, 100]],
  ['規格線', 'CapabilityHistogram', '.ch-handle', [-30, 0], { draggableSpecs: true }],
  ['放大', 'ControlChart', 'svg', [200, 0], { zoomable: true }, [200, 100]],
  ['選一段', 'CumulativeFlowChart', '.cfd-focus', [250, 0], {}, [100, 100]],
  ['切線', 'DendrogramChart', '.dg-cut-grab', [-40, 0]],
  ['軸上切', 'DendrogramChart', '[data-cut-axis]', [-60, 0]],
  ['選一段', 'EcdfChart', '[data-hit]', [120, 0], { rangeSelectable: true }],
  ['選一段', 'EventDropChart', '[data-hit]', [90, 0]],
  ['總覽', 'EventDropChart', '[data-overview-hit]', [90, 0], { showOverview: true }],
  ['選一段', 'FanChart', '[data-hit]', [250, 0], { rangeSelectable: true }, [100, 100]],
  ['搬移', 'GanttChart', '.gantt-task', [60, 0], { editable: true }],
  ['目標', 'GaugeChart', '[data-target-handle]', [30, 40], { target: 60, draggableTarget: true }],
  ['框選', 'HexbinChart', '[data-overlay]', [120, 60], { brushable: true }],
  ['選期間', 'HorizonChart', 'svg', [200, 0], {}, [300, 60]],
  ['搬站', 'LineBalanceChart', '[data-element]', [300, 0], { draggable: true }],
  ['節拍', 'LineBalanceChart', '[data-takt-handle]', [0, 40], { draggableTakt: true }],
  ['框選', 'MarginalScatterChart', '[data-hit]', [120, 60]],
  ['拖節點', 'NetworkGraph', '[data-node]', [80, 60]],
  ['平移', 'NetworkGraph', 'svg', [80, 60]],
  ['軸上框', 'ParallelCoordinatesChart', 'rect.touch-none', [0, 70]],
  ['搬軸', 'ParallelCoordinatesChart', '.cursor-grab', [400, 0]],
  ['圈選', 'PunchCardChart', 'svg', [250, 80], { rangeSelectable: true }, [150, 60]],
  ['MTBF', 'ReliabilityQuadrantChart', '[data-target-handle="mtbf"]', [40, 0]],
  ['MTTR', 'ReliabilityQuadrantChart', '[data-target-handle="mttr"]', [0, 40]],
  ['框選', 'ScatterChart', 'rect.cursor-crosshair', [120, 60]],
  ['框選', 'ScatterMatrixChart', '[data-kind="lower"] [data-cell-bg]', [30, 30]],
  ['選一段', 'StackedAreaChart', 'svg', [250, 0], { rangeSelectable: true }, [150, 100]],
  ['選一段', 'TimeSeriesChart', '[data-overlay]', [250, 0], { rangeSelectable: true }, [100, 100]],
  ['放大', 'TimeSeriesChart', '[data-overlay]', [250, 0], {}, [100, 100]],
  ['選區', 'WaferMap', '.wafer-hit', [110, 70], { regionSelect: true }, [140, 60]],
]

/** 抓哪一個、從哪裡拖到哪裡；儀表用 viewBox 縮放，要知道畫面上多大才能換算 */
export function dragOf(el: Element, [, name, on, by, , from]: Drag): { target: Element; from: [number, number]; to: [number, number] } {
  const target = el.querySelector(on)!
  const [x, y] = from ?? centre(target)
  if (name === 'GaugeChart') {
    const svg = el.querySelector('svg')!
    const [, , w, h] = svg.getAttribute('viewBox')!.split(' ').map(Number)
    svg.getBoundingClientRect = () => new DOMRect(0, 0, w, h)
  }
  return { target, from: [x, y], to: [x + by[0], y + by[1]] }
}
