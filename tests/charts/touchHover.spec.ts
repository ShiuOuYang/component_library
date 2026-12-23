import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { dragOf, DRAGS } from './dragSpots'
import { AT, centre, cursor, EXTRA, forgetLook, kindOf, look, NO_HOVER, reduceMotion, spotsOf, tips } from './hoverSpots'
import { mountSample } from './mountSample'
import { mouse, pointer, swipe, tap } from './plotMouse'
import { CHART_SAMPLES } from './samples'

const NAMES = CHART_SAMPLES.map((s) => s.name)

let wrapper: VueWrapper | null = null
afterEach(() => {
  forgetLook()
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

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

async function showSpots(name: string, props?: Record<string, unknown>) {
  const el = await show(name, { ...EXTRA[name], ...props })
  const spots = spotsOf(name, el)
  const outside = document.body.appendChild(document.createElement('p'))
  return { el, spots, outside }
}

describe('滑鼠：內建提示框照實際大小放；點一下（標記拿到焦點）再移開，提示框照樣收起來', () => {
  it.each(NAMES.filter((n) => !NO_HOVER.includes(n)))('%s', async (name) => {
    const { el, spots, outside } = await showSpots(name)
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
    const { el, spots, outside } = await showSpots(name)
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

describe('拖到一半按 Esc、或變成捲動頁面：回到原樣', () => {
  it.each(DRAGS)('%s：%s', async (...drag) => {
    const [, name, , by, props = {}] = drag
    const el = await show(name, props)
    const { target, from, to } = dragOf(el, drag)
    const [x, y] = from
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
    pointer(window, 'pointerup', ...to)
    mouse(target, 'click', ...to)
    await flushPromises()
    expect(look(el), '放開滑鼠那次 click').toBe(before)

    await swipe(target, from, to, 'pointercancel')
    await flushPromises()
    expect(look(el), '變成捲動頁面').toBe(before)
  })
})
