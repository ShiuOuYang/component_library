import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { installFakeLayout, type FakeLayout } from './fakeLayout'
import { CHART_SAMPLES } from './samples'
import { textBoxes, type TextBox } from './svgText'

/** 每一格有最小尺寸，放不下時整張比容器寬 */
const OWN_MIN_SIZE = ['GridFacetChart']
/**
 * 圖比容器寬，但在自己的框裡左右捲。
 * 框用 grid 包（圖的寬度才不會撐開外面），圖用 max-w-none 蓋掉 styles/charts.css 的 max-width: 100%（aria-hidden 的不受它影響）
 */
const scrolls = (svg: Element) => svg.matches('.max-w-none, [aria-hidden]') && svg.closest('.overflow-x-auto, .overflow-auto')?.matches('.grid.grid-cols-1')

let layout: FakeLayout
let wrapper: VueWrapper | null = null
beforeEach(() => {
  layout = installFakeLayout()
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const brief = (t: TextBox) => t.text.slice(0, 12)
/** 字寬是估的，差一點不算 */
const slack = (...ts: TextBox[]) => 2 + Math.min(...ts.map((t) => t.right - t.left)) * 0.12

/** 寫到圖外面的文字 */
const outside = (texts: TextBox[], width: number) => texts.filter((t) => t.left < -slack(t) || t.right > width + slack(t)).map(brief)
/** 互相壓住的文字 */
const overlaps = (texts: TextBox[]) =>
  texts.flatMap((a, i) =>
    texts
      .slice(i + 1)
      .filter((b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > slack(a, b) && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2)
      // 同一個字在同一個位置畫兩次（描邊用）不算
      .filter((b) => a.text !== b.text || Math.abs(a.left - b.left) >= 1)
      .map((b) => `${brief(a)} × ${brief(b)}`)
  )

describe.each([240, 320, 800])('容器寬 %i', (width) => {
  it.each(CHART_SAMPLES.filter((s) => !OWN_MIN_SIZE.includes(s.name)).map((s) => [s.name, s] as const))('%s 不比容器寬，文字不出界、不相疊', async (_name, { component, props }) => {
    layout.setWidth(width)
    wrapper = mount(component, { props: { ...props, autoResize: true }, attachTo: document.body })
    await layout.frames()
    // 小圖示、圖例的色塊不算
    const svgs = Array.from(document.querySelectorAll('svg')).filter((s) => Number(s.getAttribute('width')) >= 60)
    const found = svgs.map((svg) => {
      const own = Number(svg.getAttribute('width'))
      const texts = textBoxes(svg)
      return { wide: own > width && !scrolls(svg) ? own : null, outside: outside(texts, own), overlaps: overlaps(texts) }
    })
    expect(found.filter((f) => f.wide || f.outside.length || f.overlaps.length)).toEqual([])
  })
})
