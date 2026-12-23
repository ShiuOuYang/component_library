import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as d3 from 'd3'
import { brushBox, brushPoint, isPageScroll, letPageScroll, type BrushSource } from '@/components/library/charts/utils/brushGesture'
import { touch } from './plotMouse'

describe('brushPoint / brushBox', () => {
  it('滑鼠用自己的座標，觸控用離開的那根手指', () => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', 'g')
    expect(brushPoint(new MouseEvent('mouseup', { clientX: 5, clientY: 7 }), node)).toEqual([5, 7])
    expect(brushPoint({ changedTouches: [{ clientX: 30, clientY: 40 }] } as unknown as TouchEvent, node)).toEqual([30, 40])
  })

  it('D3 有給範圍就用它的；沒有時由起點、終點算，往左上拖也對', () => {
    expect(brushBox([[1, 2], [3, 4]], [9, 9], [9, 9])).toEqual([[1, 2], [3, 4]])
    expect(brushBox(null, [50, 80], [10, 80])).toEqual([[10, 80], [50, 80]])
  })
})

describe('letPageScroll', () => {
  let layer: d3.Selection<SVGGElement, unknown, null, undefined>
  let ends: { selection: unknown; scroll: boolean }[]
  const node = () => layer.node()!.querySelector('.overlay')!

  beforeEach(() => {
    Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: 1 })
    layer = d3.select(document.body).append('svg').append('g')
    ends = []
    const brush = d3
      .brush<unknown>()
      .extent([[0, 0], [200, 100]])
      .on('end', (e: d3.D3BrushEvent<unknown>) => ends.push({ selection: e.selection, scroll: isPageScroll(e.sourceEvent as BrushSource | null) }))
    layer.call(brush).call(letPageScroll)
  })
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'maxTouchPoints')
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('往下滑：不攔住觸控，瀏覽器可以捲動頁面；結束時不是框選也不是點一下', () => {
    touch(node(), 'touchstart', [[50, 50]])
    expect(touch(node(), 'touchmove', [[52, 60]]).defaultPrevented).toBe(false)
    // 決定是捲動之後，就算又往旁邊動也還是捲動
    expect(touch(node(), 'touchmove', [[120, 62]]).defaultPrevented).toBe(false)
    touch(node(), 'touchend', [], [[120, 62]])
    expect(ends).toEqual([{ selection: null, scroll: true }])
  })

  it('往旁邊拖是框選，開始之後往哪裡拖都可以', () => {
    touch(node(), 'touchstart', [[50, 50]])
    expect(touch(node(), 'touchmove', [[60, 52]]).defaultPrevented).toBe(true)
    expect(touch(node(), 'touchmove', [[90, 95]]).defaultPrevented).toBe(true)
    touch(node(), 'touchend', [], [[90, 95]])
    expect(ends).toEqual([{ selection: [[50, 50], [90, 95]], scroll: false }])
  })

  it('點一下、手抖幾 px 不算捲動', () => {
    touch(node(), 'touchstart', [[50, 50]])
    touch(node(), 'touchmove', [[51, 53]])
    touch(node(), 'touchend', [], [[51, 53]])
    expect(ends).toEqual([{ selection: null, scroll: false }])
  })

  it('上一次是捲動，下一次照樣可以框選', () => {
    touch(node(), 'touchstart', [[50, 50]])
    touch(node(), 'touchmove', [[50, 70]])
    touch(node(), 'touchend', [], [[50, 70]])
    touch(node(), 'touchstart', [[50, 50]])
    touch(node(), 'touchmove', [[80, 50]])
    touch(node(), 'touchmove', [[80, 90]])
    touch(node(), 'touchend', [], [[80, 90]])
    expect(ends[1]).toEqual({ selection: [[50, 50], [80, 90]], scroll: false })
  })

  it('捲動過之後，兩根手指同時放下照樣是框選', () => {
    touch(node(), 'touchstart', [[50, 50]])
    touch(node(), 'touchmove', [[50, 70]])
    touch(node(), 'touchend', [], [[50, 70]])
    touch(node(), 'touchstart', [[20, 20], [120, 80]])
    expect(touch(node(), 'touchmove', [[20, 40], [120, 90]]).defaultPrevented).toBe(true)
  })

  it('左右的手勢留給框選，瀏覽器只處理上下捲動；重新掛上 brush 時也要重設', () => {
    expect(layer.node()!.style.touchAction).toBe('var(--chart-pan, pan-y)')
    layer.style('touch-action', null).call(letPageScroll)
    expect(layer.node()!.style.touchAction).toBe('var(--chart-pan, pan-y)')
    // SVG 裡的 <g>、<rect> 不是 block 的話，瀏覽器不理它的 touch-action
    expect(layer.node()!.style.display).toBe('block')
  })

  it('圖在左右捲得動的框裡：左右滑是捲框，不是框選；捲不動時照樣框選', () => {
    const swipe = () => {
      touch(node(), 'touchstart', [[50, 50]])
      const { defaultPrevented } = touch(node(), 'touchmove', [[80, 52]])
      touch(node(), 'touchend', [], [[80, 52]])
      return defaultPrevented
    }
    // 🔧 原本框裡的圖都先拿去框選，旁邊的內容用手指到不了
    for (const mark of ['data-more-start', 'data-more-end', 'data-side-scroll']) {
      document.body.toggleAttribute(mark, true)
      expect(swipe(), mark).toBe(false)
      document.body.removeAttribute(mark)
    }
    expect(ends).toEqual(Array(3).fill({ selection: null, scroll: true }))
    expect(swipe()).toBe(true)
    expect(ends[3]).toEqual({ selection: [[50, 50], [80, 52]], scroll: false })
  })

  it('用在 d3.zoom：哪些動作歸圖管由呼叫端決定，每次按下重新問', () => {
    let zoomed = false
    const g = d3.select(document.body).append('svg').append('g')
    const moves: string[] = []
    g.call(
      d3
        .zoom<SVGGElement, unknown>()
        .extent([[0, 0], [200, 100]])
        .on('zoom', (e: d3.D3ZoomEvent<SVGGElement, unknown>) => moves.push(`${Math.round(e.transform.x)},${Math.round(e.transform.y)} ×${e.transform.k.toFixed(1)}`))
    ).call(letPageScroll, 'zoom', (gesture) => gesture === 'pinch' || zoomed)
    const el = g.node()!
    // 還沒放大：左右滑、上下滑都不歸圖管
    for (const to of [[90, 50], [50, 90]] as [number, number][]) {
      touch(el, 'touchstart', [[50, 50]])
      expect(touch(el, 'touchmove', [to]).defaultPrevented).toBe(false)
      touch(el, 'touchend', [], [to])
    }
    expect(moves).toEqual([])
    // 兩指張開：放大
    touch(el, 'touchstart', [[80, 50], [120, 50]])
    expect(touch(el, 'touchmove', [[60, 50], [140, 50]]).defaultPrevented).toBe(true)
    touch(el, 'touchend', [], [[60, 50], [140, 50]])
    expect(moves.at(-1)).toMatch(/×2\.0$/)
    // 放大之後，往下拖是平移
    zoomed = true
    moves.length = 0
    touch(el, 'touchstart', [[50, 50]])
    expect(touch(el, 'touchmove', [[50, 70]]).defaultPrevented).toBe(true)
    touch(el, 'touchend', [], [[50, 70]])
    expect(moves).toHaveLength(1)
  })

  it('兩指也不歸圖管時（沒有縮放功能）：讓瀏覽器放大頁面', () => {
    const g = d3.select(document.body).append('svg').append('g')
    g.call(d3.zoom<SVGGElement, unknown>().extent([[0, 0], [200, 100]])).call(letPageScroll, 'zoom', () => false)
    touch(g.node()!, 'touchstart', [[80, 50], [120, 50]])
    expect(touch(g.node()!, 'touchmove', [[60, 50], [140, 50]]).defaultPrevented).toBe(false)
  })

  it('兩根手指是框選兩個角；正在捲動時多放一根手指還是捲動', () => {
    touch(node(), 'touchstart', [[20, 20], [120, 80]])
    expect(touch(node(), 'touchmove', [[20, 40], [120, 90]]).defaultPrevented).toBe(true)
    touch(node(), 'touchend', [], [[20, 40]])
    expect(ends[0]).toEqual({ selection: [[20, 40], [120, 90]], scroll: false })

    touch(node(), 'touchstart', [[50, 50]])
    touch(node(), 'touchmove', [[50, 70]])
    touch(node(), 'touchstart', [[50, 70], [120, 80]])
    expect(touch(node(), 'touchmove', [[50, 90], [120, 99]]).defaultPrevented).toBe(false)
    touch(node(), 'touchend', [], [[50, 90]])
    expect(ends.at(-1)!.scroll).toBe(true)
  })

  it('拖到一半被系統中斷（touchcancel）：當作沒有發生', () => {
    touch(node(), 'touchstart', [[50, 50]])
    touch(node(), 'touchmove', [[90, 60]])
    touch(node(), 'touchcancel', [], [[90, 60]])
    expect(ends).toEqual([{ selection: [[50, 50], [90, 60]], scroll: true }])
  })

  it('拖到一半圖重畫（重新掛上 brush），方向照樣記得', () => {
    touch(node(), 'touchstart', [[50, 50]])
    touch(node(), 'touchmove', [[50, 70]])
    const ended: boolean[] = []
    layer.call(d3.brush<unknown>().extent([[0, 0], [200, 100]]).on('end', (e: d3.D3BrushEvent<unknown>) => ended.push(isPageScroll(e.sourceEvent as BrushSource)))).call(letPageScroll)
    expect(touch(node(), 'touchmove', [[90, 72]]).defaultPrevented).toBe(false)
    touch(node(), 'touchend', [], [[90, 72]])
    expect([...ends.map((e) => e.scroll), ...ended]).toEqual([true])
  })

  it('沒有觸控螢幕時不做事；程式移動 brush 沒有事件，不是捲動', () => {
    const g = d3.select(document.body).append('svg').append('g')
    g.call(d3.brush<unknown>().touchable(false)).call(letPageScroll)
    expect(g.on('touchstart.scroll')).toBeUndefined()
    expect(g.node()!.style.touchAction).toBe('')
    expect(isPageScroll(null)).toBe(false)
    expect(isPageScroll(undefined)).toBe(false)
  })
})
