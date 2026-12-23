/**
 * 名稱放不下時各圖怎麼處理：指到的寫完整、壓到的讓開、圖不被名稱擠小
 * （82 張圖都不切掉、不相疊：longNames.spec.ts）
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { installFakeLayout, type FakeLayout } from './fakeLayout'
import { LONG_NAMES } from './longNames'
import { mountSample } from './mountSample'
import { hoverOn, mouse } from './plotMouse'
import { overlaps, shownText, textBoxes } from './svgText'

let layout: FakeLayout
let w: VueWrapper
beforeEach(() => {
  layout = installFakeLayout()
})
afterEach(() => {
  w.unmount()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function draw(name: string, width: number, props: Record<string, unknown> = {}): Promise<Element> {
  layout.setWidth(width)
  w = await mountSample(name, { autoResize: true, ...props })
  await layout.frames()
  return Array.from(w.element.querySelectorAll('svg')).find((s) => Number(s.getAttribute('width')) >= 60)!
}
const names = (n: number, tail: string) => Array.from({ length: n }, (_, i) => `${i + 1}號${tail}`)
const titles = (svg: Element) => Array.from(svg.querySelectorAll('text title')).map((t) => t.textContent)

describe('X 軸的名稱', () => {
  const NAMES = names(12, ' 高速貼片機')
  const CASES: [string, Record<string, unknown>, string][] = [
    ['CandlestickChart', { data: NAMES.map((d, i) => ({ d, open: 10, high: 13 + i / 10, low: 9, close: 11 })) }, '[data-candle]'],
    ['StackedBarChart', { data: NAMES.map((day) => ({ day, a: 10, b: 5 })) }, '[data-col]'],
  ]
  it.each(CASES)('%s：指到沒標名稱的那一個，寫出完整名稱，壓到的讓開；移開後復原', async (name, props) => {
    const svg = await draw(name, 400, props)
    const axis = () => textBoxes(svg).filter((t) => /^\d+號/.test(t.text))
    const before = axis().map((t) => t.text)
    expect(before.length).toBeGreaterThan(1)
    expect(before.length).toBeLessThan(NAMES.length)
    expect(before.every((t) => NAMES.includes(t))).toBe(true)
    const hidden = NAMES.findIndex((n) => !before.includes(n))
    const x = (i: number) => {
      // 由兩個標出來的名稱推算每一個的位置（頭尾會往裡移，取中間的）
      const mid = (t: string) => axis().map((b) => (b.text === t ? (b.left + b.right) / 2 : 0)).reduce((a, b) => a + b)
      const [a, b] = before.slice(-2).map((t) => [NAMES.indexOf(t), mid(t)])
      return a[1] + ((i - a[0]) * (b[1] - a[1])) / (b[0] - a[0])
    }
    const at = x(hidden)
    const y = Number(svg.getAttribute('height')) / 2
    const hits = Array.from(svg.querySelectorAll('rect')).filter((r) => {
      const [left, width] = ['x', 'width'].map((k) => Number(r.getAttribute(k)))
      return at >= left && at <= left + width
    })
    let leave = async () => {}
    for (const el of [svg, ...hits]) {
      leave = await hoverOn(el, at, svg.getBoundingClientRect().top + y)
      if (axis().some((t) => t.text === NAMES[hidden])) break
      await leave()
    }
    expect(axis().map((t) => t.text)).toContain(NAMES[hidden])
    expect(overlaps(axis())).toEqual([])
    await leave()
    expect(axis().map((t) => t.text)).toEqual(before)
  })
})

describe('環狀的圖', () => {
  const tail = LONG_NAMES.中文[1]
  const radius = (svg: Element) => {
    const nums = Array.from(svg.querySelectorAll('circle')).map((c) => Number(c.getAttribute('r')))
    const arcs = Array.from(svg.querySelectorAll('path')).flatMap((p) => Array.from((p.getAttribute('d') ?? '').matchAll(/A([\d.]+)/g)).map((m) => Number(m[1])))
    return Math.max(...nums, ...arcs)
  }

  it.each([
    ['PolarAreaChart', { data: names(4, tail).map((label, i) => ({ label, value: 4 + i })) }],
    ['RadialHeatmapChart', { data: names(4, tail).flatMap((sector, s) => ['早班', '晚班'].map((ring, r) => ({ ring, sector, n: r + s + 1 }))) }],
  ])('%s：名稱再長，圓也占圖寬的一半以上；截短的附完整名稱', async (name, props) => {
    const svg = await draw(name, 300, props)
    expect(radius(svg) * 2).toBeGreaterThan(150)
    expect(titles(svg)).toEqual(names(4, tail))
  })

  it('PolarAreaChart：兩邊有空位時寫得完整；滑到的區段一定有名稱', async () => {
    const svg = await draw('PolarAreaChart', 640, { data: names(4, tail).map((label, i) => ({ label, value: 4 + i })) })
    expect(titles(svg)).toEqual([])
    expect(Array.from(svg.querySelectorAll('[data-label]')).map(shownText)).toEqual(names(4, tail))
    w.unmount()

    const many = await draw('PolarAreaChart', 300, { data: names(40, '').map((label) => ({ label, value: 5 })) })
    const labels = () => Array.from(many.querySelectorAll('[data-label]')).map((l) => Number(l.getAttribute('data-label')))
    const missing = Array.from({ length: 40 }, (_, i) => i).find((i) => !labels().includes(i))!
    const leave = await hoverOn(many.querySelector(`[data-hit="${missing}"]`)!, 0, 0)
    expect(labels()).toContain(missing)
    expect(overlaps(textBoxes(many).filter((t) => t.el.hasAttribute('data-label')))).toEqual([])
    await leave()
  })

  it('RadarChart：寬的圖寫完整，窄的截短；「越小越好」的箭頭不會被擠掉', async () => {
    const axes = ['品質', '交期', '成本'].map((s, i) => ({ key: 'qdc'[i], label: s + tail, max: 100, lowerIsBetter: i === 2 }))
    const wide = await draw('RadarChart', 900, { axes })
    expect(titles(wide)).toEqual([])
    w.unmount()
    const svg = await draw('RadarChart', 300, { axes })
    expect(titles(svg)).toEqual([axes[1].label, axes[2].label])
    expect(Array.from(svg.querySelectorAll('text')).map(shownText)).toContainEqual(expect.stringMatching(/^成本.*… ↓$/))
  })
})

describe('網路圖的名稱', () => {
  const label = (id: string) => w.element.querySelector(`[data-node="${id}"] text`)?.textContent?.trim()
  const nodes = ['貼片機', '空壓機', '回焊爐'].map((s, i) => ({ id: 'abc'[i], label: s + LONG_NAMES.英文[1] }))
  const links = [{ source: 'a', target: 'b' }, { source: 'a', target: 'c' }]

  it('太長的截短；滑到的、選取的寫完整', async () => {
    await draw('NetworkGraph', 285, { nodes, links })
    expect(label('a')).toMatch(/^貼片機.*…$/)
    const leave = await hoverOn(w.element.querySelector('[data-node="a"] circle')!, 0, 0)
    expect(label('a')).toBe(nodes[0].label)
    await leave()
    expect(label('a')).toMatch(/…$/)
    await w.setProps({ selected: 'b' })
    expect(label('b')).toBe(nodes[1].label)
  })

  it.each([2, 5, 8])('縮放時連名稱一起算：%i 個節點，最外面的名稱也不超出圖的邊緣', async (n) => {
    const many = names(n, LONG_NAMES.英文[1]).map((s, i) => ({ id: `n${i}`, label: s }))
    const svg = await draw('NetworkGraph', 285, { nodes: many, links: many.slice(1).map((t) => ({ source: 'n0', target: t.id })), labels: 'always', nodeSize: [4, 8], height: 300 })
    const [, tx, , k] = /translate\(([-\d.]+),([-\d.]+)\) scale\(([\d.]+)\)/.exec(svg.querySelector('g[transform*="scale"]')!.getAttribute('transform')!)!.map(Number)
    const areas = Array.from(svg.querySelectorAll('[data-label-of]'))
    expect(areas.length).toBeGreaterThan(1)
    for (const a of areas) {
      const x = tx + Number(a.getAttribute('x')) * k
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x + Number(a.getAttribute('width')) * k).toBeLessThanOrEqual(285)
    }
  })

  it('前面都一樣的名稱截短後仍分得出是哪一個', async () => {
    const same = nodes.map((n, i) => ({ id: n.id, label: `SMT_LINE_02_REFLOW_OVEN_COOLING_ZONE_${i + 1}` }))
    await draw('NetworkGraph', 285, { nodes: same, links })
    expect(['a', 'b', 'c'].map(label)).toEqual([1, 2, 3].map((n) => expect.stringMatching(new RegExp(`^….*_${n}$`))))
  })

  it('擠在一起的節點：名稱不相疊；labels="always" 全部寫，"never" 都不寫', async () => {
    const many = Array.from({ length: 40 }, (_, i) => ({ id: `n${i}`, label: `${i} 號設備 高速貼片` }))
    const star = many.slice(1).map((n) => ({ source: 'n0', target: n.id }))
    const svg = await draw('NetworkGraph', 640, { nodes: many, links: star, nodeSize: [14, 20] })
    const shown = () => Array.from(svg.querySelectorAll('[data-node] text')).length
    const auto = shown()
    expect(auto).toBeGreaterThan(5)
    expect(auto).toBeLessThan(40)
    const k = Number(/scale\(([\d.]+)\)/.exec(svg.querySelector('g[transform*="scale"]')!.getAttribute('transform')!)![1])
    const boxes = Array.from(svg.querySelectorAll('[data-node] text')).map((t) => {
      const [x, y] = /translate\(([-\d.]+),([-\d.]+)\)/.exec(t.closest('[data-node]')!.getAttribute('transform')!)!.slice(1).map(Number)
      return { x: x * k, y: (y + Number(t.getAttribute('y'))) * k, w: t.textContent!.trim().length * 8 }
    })
    for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) if (Math.abs(a.y - b.y) < 12) expect(Math.abs(a.x - b.x)).toBeGreaterThan(Math.min(a.w, b.w) / 2)
    await w.setProps({ labels: 'always' })
    expect(shown()).toBe(40)
    await w.setProps({ labels: 'never' })
    expect(shown()).toBe(0)
  })
})

describe('平行座標的軸名稱', () => {
  const axes = (tail: string) => ['溫度', '壓力', '厚度'].map((s, i) => ({ key: 'abc'[i], label: s + tail }))
  it.each([285, 640])('圖寬 %i：名稱再長，軸也攤開到圖寬的一半以上，並附完整名稱', async (width) => {
    const svg = await draw('ParallelCoordinatesChart', width, { axes: axes(LONG_NAMES.英文[1]) })
    expect(Number(svg.querySelector('[data-hit]')!.getAttribute('width'))).toBeGreaterThan(width * 0.5)
    expect(titles(svg)).toEqual(axes(LONG_NAMES.英文[1]).map((a) => a.label))
  })

  it('短的名稱照舊寫完整', async () => {
    const svg = await draw('ParallelCoordinatesChart', 285)
    expect(titles(svg)).toEqual([])
    expect(svg.textContent).toContain('溫度')
  })
})

describe('指到名稱就是指到那一項', () => {
  it('RadialBarChart：名稱在缺口裡，指到就顯示那一圈，點了就選取', async () => {
    const svg = await draw('RadialBarChart', 300, { data: names(2, LONG_NAMES.中文[1]).map((name, i) => ({ name, value: 110 - i * 20, target: 100 })), selected: [] })
    const label = svg.querySelectorAll('[data-label]')[1]
    expect(label.textContent).toMatch(/…$/)
    const leave = await hoverOn(label, 0, 0)
    expect(w.element.querySelector('[data-tooltip]')!.textContent).toContain(`2號${LONG_NAMES.中文[1]}`)
    await leave()
  })

  it('SankeyChart：指到名稱顯示節點的提示，點名稱等於點節點', async () => {
    const svg = await draw('SankeyChart', 640, { selectable: true })
    const label = Array.from(svg.querySelectorAll('text')).find((t) => t.textContent!.includes('MRB'))!
    const leave = await hoverOn(label, 0, 0)
    expect(w.element.querySelector('[data-tooltip]')!.textContent).toContain('MRB')
    await leave()
    mouse(label, 'click', 0, 0)
    await layout.frames()
    expect(w.element.querySelector('[data-node="mrb"]')!.getAttribute('aria-pressed')).toBe('true')
  })
})
