/**
 * 名稱很長時：寫得下就整個寫，寫不下就截短或隔幾個標一個
 *
 * 不能寫到圖外面被切掉、不能疊在一起；截短的名稱仍分得出是哪一個，指到它要看得到完整的（提示框或 <title>）。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { installFakeLayout, type FakeLayout } from './fakeLayout'
import { LONG_NAMES, longNameSamples } from './longNames'
import { hoverOn } from './plotMouse'
import { isClipped, lookalikes, outside, overlaps, shapeAt, textBoxes } from './svgText'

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

/** 網格分面圖只有最外圈標刻度，裡面的用 CSS 藏起來；jsdom 不套用元件的 <style> */
const HIDDEN = ['.grid-cell:not(.grid-col-first) .y-axis-left text', '.grid-cell:not(.grid-col-last) .y-axis-right text', '.grid-cell:not(.grid-row-last) .x-axis text'].join()

/** 截短的名稱裡，指到它還是看不到完整名稱的；extra 是加長的那一段 */
async function lost(svg: Element, extra: string): Promise<string[]> {
  const cut = () => textBoxes(svg).filter(isClipped)
  const out: string[] = []
  // 指到時圖會重畫（別的名稱讓開），所以每次重新找
  for (let i = 0; i < cut().length; i++) {
    const t = cut()[i]
    const [x, y] = [(t.left + t.right) / 2, (t.top + t.bottom) / 2]
    const el = shapeAt(svg, x, y)
    if (el?.querySelector('title')?.textContent?.includes(extra)) continue
    const leave = await hoverOn(el ?? svg, x, svg.getBoundingClientRect().top + y)
    const tips = Array.from(document.querySelectorAll('[data-tooltip], [role="tooltip"]'))
    if (!tips.some((tip) => tip.textContent?.includes(extra))) out.push(t.text)
    await leave()
  }
  return out
}

/** 用 CSS 截短（truncate）的名稱裡，沒有 title 可以看完整名稱的 */
const untitled = (root: Element, extra: string): string[] =>
  Array.from(root.querySelectorAll('.truncate'))
    .filter((el) => el.textContent?.includes(extra) && !el.closest('.sr-only') && !el.closest(`[title*="${extra}"]`))
    .map((el) => el.textContent!.trim())

const CASES: [keyof typeof LONG_NAMES, number][] = [
  ['中文', 285],
  ['中文', 640],
  ['英文', 640],
  ['代碼', 285],
  ['同一個開頭', 285],
]
describe.each(CASES)('名稱很長（%s），圖寬 %ipx', (kind, width) => {
  const extra = LONG_NAMES[kind]
  it.each(longNameSamples(extra).map((s) => [s.name, s] as const))('%s', async (_name, { component, props }) => {
    layout.setWidth(width)
    wrapper = mount(component, { props: { ...props, autoResize: true }, attachTo: document.body })
    await layout.frames()
    document.querySelectorAll<SVGElement>(HIDDEN).forEach((el) => (el.style.display = 'none'))
    const found = untitled(document.body, extra.join('')).map((t) => `看不到全名：${t}`)
    for (const svg of document.querySelectorAll('svg')) {
      if (Number(svg.getAttribute('width')) < 60) continue
      const texts = textBoxes(svg)
      found.push(...outside(texts, Number(svg.getAttribute('width'))).map((t) => `切掉：${t}`), ...overlaps(texts).map((t) => `相疊：${t}`))
      found.push(...lookalikes(texts).map((t) => `分不出來：${t}`), ...(await lost(svg, extra.join(''))).map((t) => `看不到全名：${t}`))
    }
    expect(found.join('\n')).toBe('')
  })
})
