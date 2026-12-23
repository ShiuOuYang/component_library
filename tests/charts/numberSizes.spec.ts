import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { installFakeLayout, type FakeLayout } from './fakeLayout'
import { scaledSamples, SIZES } from './scaledSamples'
import { outside, overlaps, textBoxes, type TextBox } from './svgText'

let layout: FakeLayout
let wrapper: VueWrapper | null = null
beforeEach(() => {
  layout = installFakeLayout()
  layout.setWidth(640)
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** 網格分面圖只有最外圈標刻度，裡面的用 CSS 藏起來；jsdom 不套用元件的 <style> */
const HIDDEN = ['.grid-cell:not(.grid-col-first) .y-axis-left text', '.grid-cell:not(.grid-col-last) .y-axis-right text', '.grid-cell:not(.grid-row-last) .x-axis text'].join()

/** 500m（0.5）、400µ、2G、1.4e+5 這種寫法 */
const ODD = /(^|[^\w.])[−-]?\d[\d,.]*(m|µ|n|p|G|e[+−-]\d+)(?![\w\u4e00-\u9fff])/

/** 一條縱軸的刻度：同一組、靠同一邊對齊的數字，由上往下 */
function axes(svg: Element, texts: TextBox[]): string[][] {
  const groups = new Map<string, TextBox[]>()
  const ids = new Map<Element | null, number>()
  for (const t of texts) {
    if (!/^[−-]?[\d,.]+[kMB]?$/.test(t.text)) continue
    // 一個刻度一個 <g> 時看再外面一層
    const own = t.el.closest('g.tick') ?? t.el
    const box = own.parentElement?.querySelectorAll('text').length === 1 ? own.parentElement.parentElement : own.parentElement
    if (!ids.has(box)) ids.set(box, ids.size)
    const key = `${ids.get(box)} ${Math.round(t.right)}`
    groups.set(key, [...(groups.get(key) ?? []), t])
  }
  return [...groups.values()].filter((g) => g.length > 2).map((g) => g.sort((a, b) => a.top - b.top).map((t) => t.text))
}

describe.each(Object.entries(SIZES))('數字%s', (_size, f) => {
  it.each(scaledSamples(f).map((s) => [s.name, s] as const))('%s 的數字寫得完整、放得下、刻度不重複', async (_name, { component, props }) => {
    wrapper = mount(component, { props: { ...props, autoResize: true }, attachTo: document.body })
    await layout.frames()
    document.querySelectorAll<SVGElement>(HIDDEN).forEach((el) => (el.style.display = 'none'))
    const svgs = Array.from(document.querySelectorAll('svg')).filter((s) => Number(s.getAttribute('width')) >= 60)
    const found = svgs.map((svg) => {
      const texts = textBoxes(svg)
      return {
        outside: outside(texts, Number(svg.getAttribute('width'))),
        overlaps: overlaps(texts),
        repeated: axes(svg, texts).filter((list) => list.some((t, i) => t === list[i - 1])),
      }
    })
    expect(found.filter((s) => s.outside.length || s.overlaps.length || s.repeated.length)).toEqual([])
    expect(document.body.textContent).not.toMatch(ODD)
  })
})
