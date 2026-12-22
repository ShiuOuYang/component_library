import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { mountSample } from './mountSample'
import { mouse, pointer, swipe, tap } from './plotMouse'
import { CHART_SAMPLES } from './samples'

const NAMES = CHART_SAMPLES.map((s) => s.name)

let wrapper: VueWrapper | null = null
afterEach(() => {
  forget()
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

/** 上一次抄下來的畫面；抄一份大圖要 20 多毫秒，DOM 沒動過就不用重抄 */
let shot: { el: Element; html: string; stale: boolean; watch: MutationObserver } | null = null
function forget(): void {
  shot?.watch.disconnect()
  shot = null
}
/** 畫面：提示框、強調、變灰都算。只給螢幕閱讀器的（隱藏文字、滑桿的值）停在最後看的地方沒關係 */
function look(el: Element): string {
  if (shot?.el !== el) {
    forget()
    const fresh = { el, html: '', stale: true, watch: new MutationObserver(() => (fresh.stale = true)) }
    fresh.watch.observe(el, { subtree: true, childList: true, attributes: true, characterData: true })
    shot = fresh
  }
  if (shot.watch.takeRecords().length) shot.stale = true
  if (shot.stale) {
    const copy = el.cloneNode(true) as Element
    copy.querySelectorAll('.sr-only').forEach((e) => e.remove())
    shot.html = copy.outerHTML.replace(/ aria-value\w+="[^"]*"/g, '')
    shot.stale = false
  }
  return shot.html
}
/** 圖形的中間（jsdom 沒有排版，用 SVG 屬性與外層的 translate 算） */
function centre(el: Element): [number, number] {
  const n = (a: string) => Number(el.getAttribute(a)) || 0
  let x = n('cx') || n('x') + n('width') / 2 || (n('x1') + n('x2')) / 2
  let y = n('cy') || n('y') + n('height') / 2 || (n('y1') + n('y2')) / 2
  for (let e: Element | null = el; e && e.tagName !== 'svg'; e = e.parentElement) {
    const t = /translate\(\s*([-\d.]+)(?:[ ,]+([-\d.]+))?/.exec(e.getAttribute('transform') ?? '')
    if (t) [x, y] = [x + Number(t[1]), y + Number(t[2] ?? 0)]
  }
  return [x, y]
}
/** 滑到這個元素上，畫面有沒有變 */
async function hover(el: Element, before: string, target: Element, at: [number, number]): Promise<boolean> {
  for (const type of ['mouseover', 'mouseenter', 'mousemove']) mouse(target, type, ...at)
  await flushPromises()
  return look(el) !== before
}
async function leave(target: Element, at: [number, number]): Promise<void> {
  for (const type of ['mouseout', 'mouseleave']) mouse(target, type, ...at)
  await flushPromises()
}
/** 同一種元素（一百根長條）只要驗一個 */
const kindOf = (e: Element) => `${e.tagName} ${e.getAttribute('class') ?? ''} ${[...e.attributes].filter((a) => a.name.startsWith('data-') && !a.name.startsWith('data-v-')).map((a) => a.name)}`

/** 用位置找資料的圖：滑到哪裡一定有東西 */
const AT: Record<string, (el: Element) => [target: Element, x: number, y: number]> = {
  EventDropChart: (el) => [el.querySelector('[data-hit]')!, ...centre(el.querySelector('[data-event]')!)],
  HexbinChart: (el) => [el.querySelector('[data-overlay]')!, 320, 60],
  StatusScatterMap: (el) => [el.querySelector('.ssm-surface')!, 148, 148],
  WaferMap: (el) => [el.querySelector('.wafer-hit')!, 140, 60],
}

/** 要知道資料畫在哪裡才滑得到 */
const EXTRA: Record<string, Record<string, unknown>> = { StatusScatterMap: { width: 400, height: 400, xDomain: [0, 100], yDomain: [0, 100] } }

/** 沒有「滑過」：點選才有內容，或原本就都寫在圖上 */
const NO_HOVER = ['AbcXyzChart', 'CapabilitySummaryChart', 'GaugeChart', 'MetricTreeChart']

/** 不要進場動畫：不然畫面自己會變 */
function reduceMotion(): void {
  vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({ matches: query.includes('reduced-motion'), addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList)
}
async function show(name: string, extra?: Record<string, unknown>): Promise<HTMLElement> {
  reduceMotion()
  wrapper = await mountSample(name, extra)
  return wrapper.element as HTMLElement
}

describe('手指點圖以外的地方，滑過的提示與強調收起來；往上滑（捲動頁面）不留東西', () => {
  it.each(NAMES)('%s', async (name) => {
    const el = await show(name, EXTRA[name])
    const outside = document.body.appendChild(document.createElement('p'))
    const before = look(el)
    const hovered: string[] = []
    const check = async (label: string) => {
      await tap(outside, 0, 0)
      expect(look(el), label).toBe(before)
      hovered.push(label)
    }
    const tries = new Map<string, number>()
    for (const t of el.querySelectorAll('*')) {
      const kind = kindOf(t)
      const n = tries.get(kind) ?? 0
      if (n > 1 || !el.contains(t)) continue
      const at = centre(t)
      if (!n) {
        await swipe(t, at, [at[0] + 3, at[1] - 80], 'pointercancel')
        await flushPromises()
        expect(look(el), `往上滑 ${kind}`).toBe(before)
      }
      if (await hover(el, before, t, at)) {
        await check(kind)
        tries.set(kind, 9)
      } else tries.set(kind, n + 1)
      await leave(t, at)
    }
    if (AT[name]) {
      const [target, x, y] = AT[name](el)
      if (await hover(el, before, target, [x, y])) await check('位置')
    }
    if (NO_HOVER.includes(name)) expect(hovered).toEqual([])
    else expect(hovered.length).toBeGreaterThan(0)
  })
})

/** 手指左右滑著讀：收滑鼠移動的元素、滑到哪裡；能拖曳選範圍的圖要先關掉 */
const FOLLOW: Record<string, { on: string; to?: [number, number]; props?: Record<string, unknown> }> = {
  BlandAltmanChart: { on: '[data-hit]', to: [230, 140] },
  ContourPlot: { on: '[data-plot-area]' },
  ControlChart: { on: 'svg' },
  DualAxisComboChart: { on: 'svg', props: { enableBrush: false, tooltipTrigger: 'axis' } },
  EcdfChart: { on: '[data-hit]' },
  EnterpriseHeatmap: { on: 'svg', props: { enableBrush: false } },
  EnterprisePareto: { on: 'svg' },
  EwmaCusumChart: { on: 'svg' },
  FacetedChart: { on: '', props: { enableBrush: false } },
  FanChart: { on: '[data-hit]' },
  HexbinChart: { on: '[data-overlay]' },
  HorizonChart: { on: 'svg', props: { enableRangeSelect: false } },
  ReliabilityGrowthChart: { on: '[data-hover-area]', to: [490, 140] },
  RidgelineChart: { on: 'svg', props: { showValueCursor: true } },
  ScatterChart: { on: 'rect.cursor-default', to: [524, 30], props: { brushable: false } },
  StackedAreaChart: { on: '[data-hit]' },
  StateTimeline: { on: 'svg' },
  SurvivalChart: { on: '[data-hit]' },
  TimeSeriesChart: { on: '[data-overlay]', props: { zoomable: false } },
  WaferMap: { on: '.wafer-hit', to: [140, 60] },
}

describe('手指左右滑：讀到的和滑鼠停在同一處一樣', () => {
  it.each(Object.keys(FOLLOW))('%s', async (name) => {
    const { on, to = [320, 60], props } = FOLLOW[name]
    const el = await show(name, props)
    const target = on ? el.querySelector(on)! : el
    const before = look(el)
    mouse(target, 'mousemove', ...to)
    await flushPromises()
    const byMouse = look(el)
    expect(byMouse).not.toBe(before)
    mouse(target, 'mouseleave', ...to)
    await flushPromises()
    expect(look(el)).toBe(before)
    await swipe(target, [to[0] - 60, to[1]], to)
    await flushPromises()
    expect(look(el)).toBe(byMouse)
  })
})

/** 拖得動的東西：[說明, 圖, 抓哪裡, 拖多遠, 要打開的功能]；從圖形中間（或指定的位置）開始拖 */
type Drag = [label: string, name: string, on: string, by: [number, number], props?: Record<string, unknown>, from?: [number, number]]
const DRAGS: Drag[] = [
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

describe('拖到一半按 Esc、或變成捲動頁面：回到原樣', () => {
  it.each(DRAGS)('%s：%s', async (_label, name, on, by, props = {}, from) => {
    const el = await show(name, props)
    const target = el.querySelector(on)!
    const [x, y] = from ?? centre(target)
    // 儀表用 viewBox 縮放，要知道畫面上多大才能換算
    if (name === 'GaugeChart') {
      const svg = el.querySelector('svg')!
      const [, , w, h] = svg.getAttribute('viewBox')!.split(' ').map(Number)
      svg.getBoundingClientRect = () => new DOMRect(0, 0, w, h)
    }
    const before = look(el)

    pointer(target, 'pointerdown', x, y)
    for (const k of [0.5, 1]) pointer(window, 'pointermove', x + by[0] * k, y + by[1] * k)
    await flushPromises()
    expect(look(el), '拖著的時候看得到').not.toBe(before)
    const esc = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    el.dispatchEvent(esc)
    await flushPromises()
    expect(esc.defaultPrevented, '不會連外面的對話框一起關掉').toBe(true)
    expect(look(el), 'Esc').toBe(before)
    pointer(window, 'pointerup', x + by[0], y + by[1])
    mouse(target, 'click', x + by[0], y + by[1])
    await flushPromises()
    expect(look(el), '放開滑鼠那次 click').toBe(before)

    await swipe(target, [x, y], [x + by[0], y + by[1]], 'pointercancel')
    await flushPromises()
    expect(look(el), '變成捲動頁面').toBe(before)
  })
})
