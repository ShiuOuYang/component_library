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
    // 樣式的先後順序跟更新過幾次有關，不影響畫面
    shot.html = copy.outerHTML.replace(/ aria-value\w+="[^"]*"/g, '').replace(/ style="([^"]*)"/g, (_, css: string) => ` style="${css.split(/; ?/).sort().join('; ')}"`)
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
  MarginalScatterChart: (el) => [el.querySelector('[data-hit]')!, ...centre(el.querySelector('[data-point]')!)],
  ReliabilityGrowthChart: (el) => [el.querySelector('[data-hover-area]')!, 490, 140],
  ScatterChart: (el) => [el.querySelector('rect.cursor-crosshair')!, 524, 30],
  StatusScatterMap: (el) => [el.querySelector('.ssm-surface')!, 148, 148],
  WaferMap: (el) => [el.querySelector('.wafer-hit')!, 140, 60],
}

const EXTRA: Record<string, Record<string, unknown>> = {
  // 數值預設寫在圓的中間，不另外開提示框
  PieChart: { showCenter: false },
  // 要知道資料畫在哪裡才滑得到
  StatusScatterMap: { width: 400, height: 400, xDomain: [0, 100], yDomain: [0, 100] },
}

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

/** 看得到的內建提示框 */
const tips = (el: Element) => [...el.querySelectorAll<HTMLElement>('[data-tooltip]')].filter((e) => e.style.display !== 'none')

/** 滑鼠：移到別的元素時，事件的順序與範圍跟瀏覽器一樣（外層沒離開就不送，enter／leave 不往外傳，已經拿掉的元素收不到） */
function cursor() {
  let path: Element[] = []
  return async (to: Element, at: [number, number]) => {
    const into: Element[] = []
    for (let e: Element | null = to; e; e = e.parentElement) into.push(e)
    const left = path.filter((e) => e.isConnected && !into.includes(e))
    if (left.length) mouse(left[0], 'mouseout', ...at)
    for (const e of left) mouse(e, 'mouseleave', ...at, { bubbles: false })
    mouse(to, 'mouseover', ...at)
    for (const e of [...into].reverse()) if (!path.includes(e)) mouse(e, 'mouseenter', ...at, { bubbles: false })
    mouse(to, 'mousemove', ...at)
    path = into
    await flushPromises()
  }
}

/** 滑鼠指得到的最裡層元素，每一種挑兩個（第一個與中間那個），附上中間的位置 */
function oneOfEach(el: Element): { target: Element; at: [number, number] }[] {
  const kinds = new Map<string, Element[]>()
  for (const target of el.querySelectorAll('*')) {
    if (target.childElementCount > target.querySelectorAll(':scope > title').length) continue
    if (target.closest('title, defs, .sr-only, .pointer-events-none, [pointer-events="none"], [style*="display: none"]')) continue
    const kind = kindOf(target)
    kinds.set(kind, [...(kinds.get(kind) ?? []), target])
  }
  return [...kinds.values()].flatMap((l) => [...new Set([l[0], l[l.length >> 1]])]).map((target) => ({ target, at: centre(target) }))
}

/** 圖上可以指的地方（每種一個），連同用位置找資料的 */
async function spotsOf(name: string, props?: Record<string, unknown>) {
  const el = await show(name, { ...EXTRA[name], ...props })
  const spots = oneOfEach(el)
  if (AT[name]) {
    const [target, x, y] = AT[name](el)
    spots.unshift({ target, at: [x, y] })
  }
  const outside = document.body.appendChild(document.createElement('p'))
  return { el, spots, outside }
}

describe('滑鼠：內建提示框照實際大小放；點一下（標記拿到焦點）再移開，提示框照樣收起來', () => {
  it.each(NAMES.filter((n) => !NO_HOVER.includes(n)))('%s', async (name) => {
    const { el, spots, outside } = await spotsOf(name)
    const go = cursor()
    let opened = 0
    for (const { target, at } of spots) {
      if (!target.isConnected) continue
      await go(target, at)
      if (!tips(el).length) continue
      opened++
      for (const tip of tips(el)) {
        expect(tip.closest('[style*="--tip-x"]'), '要掛 v-tip，樣式有 --tip-*').not.toBeNull()
        expect(tip.getAttribute('role')).toBe('tooltip')
        expect(tip.closest('[data-export-ignore]'), '匯出圖片時不畫進去').not.toBeNull()
      }
      mouse(target, 'mousedown', ...at)
      target.closest<HTMLElement>('[tabindex], button, a')?.focus()
      for (const type of ['mouseup', 'click']) mouse(target, type, ...at)
      await flushPromises()
      await go(outside, [-50, -50])
      expect(tips(el), kindOf(target)).toEqual([])
    }
    if (name === 'CorrelationMatrix') expect(opened, '數字都寫在格子裡，沒有提示框').toBe(0)
    else expect(opened).toBeGreaterThan(0)
  })
})

/** 刻意的：從點移到同一列（格、欄）的空白處，維持剛才那一點，不跳到別的點 */
const KEEPS: Record<string, string> = { CyclePlotChart: '[data-panel-hit]', DotPlotChart: '[data-row-hit]', StackedBarChart: '[data-col-hit]' }

// 每一種標記兩兩移過一次：標記種類多的圖要跑一兩秒，CI 比較慢，時限放寬
describe('滑鼠從一個標記移到另一個：跟直接移過去一樣，上一個的提示框與強調不留著', () => {
  it.each(NAMES.filter((n) => !NO_HOVER.includes(n)))('%s', async (name) => {
    const { el, spots, outside } = await spotsOf(name)
    const go = cursor()
    const out = () => go(outside, [-50, -50])
    /** 停在這裡：再往旁邊動一下，離上一個標記夠遠（剛離開標記的 12px 內不收） */
    const rest = async ({ target, at: [x, y] }: (typeof spots)[number]) => {
      await go(target, [x, y])
      mouse(target, 'mousemove', x + 20, y + 20)
      await flushPromises()
    }
    const text = () => tips(el).map((e) => e.textContent).join()
    const before = look(el)
    const direct: { look: string; text: string }[] = []
    for (const s of spots) {
      await rest(s)
      direct.push({ look: look(el), text: text() })
      await out()
      expect(look(el), `離開 ${kindOf(s.target)}`).toBe(before)
    }
    const bad: string[] = []
    const kinds = [...new Set(spots.map((s) => spots.findIndex((q) => kindOf(q.target) === kindOf(s.target))))]
    const marks = kinds.filter((i) => direct[i].look !== before)
    // 滑到沒反應的元素都一樣，挑三種就夠
    const blanks = kinds.filter((i) => direct[i].look === before).slice(0, 3)
    for (const i of marks) {
      for (const j of [...marks, ...blanks]) {
        if (i === j || (name in KEEPS && spots[j].target.matches(KEEPS[name]))) continue
        await go(spots[i].target, spots[i].at)
        await rest(spots[j])
        // 整張圖的樣子抄一份很慢，只比相鄰的；提示框每一種組合都比
        const same = text() === direct[j].text && (Math.abs(i - j) > 2 || look(el) === direct[j].look)
        if (!same) bad.push(`${kindOf(spots[i].target)} → ${kindOf(spots[j].target)}`)
        await out()
      }
    }
    expect(bad).toEqual([])
  }, 20_000)
})

/** 畫在感應區上面的線與字：不能攔滑鼠，不然沿著線走時提示框會中途收起來 */
it.each([
  ['DotPlotChart', '[data-range], [data-row-label]'],
  ['CyclePlotChart', '[data-mean], [data-line]'],
])('%s：線與字不攔滑鼠', async (name, selector) => {
  const el = await show(name)
  const list = [...el.querySelectorAll(selector)]
  expect(list.length).toBeGreaterThan(1)
  expect(list.filter((e) => !e.closest('[pointer-events="none"]'))).toEqual([])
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
