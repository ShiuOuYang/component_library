import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { mountSample } from './mountSample'
import { mouse, pointerDrag } from './plotMouse'
import { CHART_SAMPLES } from './samples'

/**
 * 點一下之後，手指底下的東西不能跑掉：圖往下掉、按鈕往旁邊移，下一次就點到別的。
 * 手機上圖很窄，上面多一句話就會多一行。所以點出來的結果一律寫在被點的東西後面（圖的下方、按鈕的右邊）
 */
let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

/** 互動開關全部打開：點圖上的東西才會多出篩選結果、選取的內容。單選／多選型的用多選 */
function switches(component: unknown): Record<string, unknown> {
  const props = (component as { props?: Record<string, { type: unknown }> }).props ?? {}
  return Object.fromEntries(
    Object.entries(props)
      .filter(([k, o]) => k === 'selectable' || (o.type === Boolean && /able$|able[A-Z]|^enable|Select$/.test(k)))
      .map(([k, o]) => [k, o.type === Boolean ? true : 'multiple'])
  )
}
/** 不佔位置的元素；.shared-legend 是絕對定位（寫在元件的樣式裡，jsdom 看不到） */
const FLOATING = '.absolute, .sr-only, .shared-legend, style, [data-tooltip]'

/** 佔位置的文字（不含提示框、給報讀軟體的） */
function textOf(el: Element): string {
  if (el.matches(FLOATING)) return ''
  return [...el.childNodes].map((n) => (n instanceof Element ? textOf(n) : n.nodeType === Node.TEXT_NODE ? n.textContent : '')).join('')
}
/** 排在前面、佔位置的每個元素寫了什麼。多一個元素、多幾個字而換行，後面的就往下掉；高度先留好（min-height）的列不算 */
function above(target: Element, root: Element): string[] {
  const texts: string[] = []
  for (let e: Element | null = target; e && e !== root; e = e.parentElement) {
    for (let s = e.previousElementSibling as HTMLElement | null; s; s = s.previousElementSibling as HTMLElement | null) {
      if (s.matches(FLOATING) || s.style.minHeight) continue
      // 量測系統分析的零件明細：開著時換零件，列數一樣、高度不變
      texts.unshift(s.matches('[data-part-detail]') ? 'detail' : textOf(s).replace(/\s+/g, ' ').trim())
    }
  }
  return texts
}
const dataNames = (t: Element) => [...t.attributes].filter((a) => a.name.startsWith('data-') && !a.name.startsWith('data-v-')).map((a) => a.name)
const CHARTS = CHART_SAMPLES.map((s) => [s.name, s.component] as const)
/** 要有特定的資料才會出現的按鈕：訊號點、密集段的 ‹ › */
const EXTRA: Record<string, Record<string, unknown>> = {
  EwmaCusumChart: { data: [10, 10.1, 9.9, 10, 12, 12.2, 12.1, 12.3, 12, 12.2], target: 10, sigma: 0.2 },
  EventDropChart: { burst: { count: 2, minutes: 60 } },
}
const mountFull = (name: string, component: unknown) => mountSample(name, { width: 360, ...switches(component), ...EXTRA[name] })

describe('點圖上的東西：結果寫在圖的下方，上面的文字不變', () => {
  it.each(CHARTS)('%s', async (name, component) => {
    wrapper = await mountFull(name, component)
    const el = wrapper.element as HTMLElement
    const seen = new Set<string>()
    for (const t of el.querySelectorAll<SVGElement>('svg *')) {
      // 按鈕上的圖示不是圖；前面點過之後，有些已經從圖上拿掉了
      if (!el.contains(t) || t.closest('button')) continue
      const svg = t.ownerSVGElement!
      const kind = `${svg.getAttribute('aria-label')} ${t.tagName} ${dataNames(t)}`
      if (seen.has(kind)) continue
      seen.add(kind)
      const texts = above(svg, el)
      mouse(t, 'click', 300, 100)
      await flushPromises()
      // 開著的明細整個收起來沒關係；不能多一個，也不能改字
      if (el.contains(svg)) expect(texts, kind).toEqual(expect.arrayContaining(above(svg, el)))
    }
  })
})

describe('按按鈕、圖例、表格的列：前面不會多出一段文字', () => {
  it.each(CHARTS)('%s', async (name, component) => {
    wrapper = await mountFull(name, component)
    const el = wrapper.element as HTMLElement
    const times = new Map<string, number>()
    for (const t of el.querySelectorAll<HTMLElement>('button, [role="button"], [role="option"], [tabindex]')) {
      if (!el.contains(t) || t.closest('svg, .sr-only')) continue
      // 同一種按鈕按四個就夠
      const kind = `${t.tagName} ${t.className.slice(0, 30)} ${dataNames(t)}`
      times.set(kind, (times.get(kind) ?? 0) + 1)
      if (times.get(kind)! > 4) continue
      const count = () => above(t, el).filter(Boolean).length
      const before = count()
      mouse(t, 'click', 300, 100)
      await flushPromises()
      if (el.contains(t)) expect(count(), `${kind} 「${t.textContent!.trim()}」`).toBeLessThanOrEqual(before)
    }
  })
})

describe('各圖表的做法', () => {
  const find = (selector: string) => {
    const el = wrapper!.element.querySelector<HTMLElement>(selector)
    if (!el) throw new Error(`找不到 ${selector}`)
    return el
  }
  /** b 排在 a 後面 */
  const follows = (a: string, b: string) => Boolean(find(a).compareDocumentPosition(find(b)) & Node.DOCUMENT_POSITION_FOLLOWING)
  const show = async (name: string, props: Record<string, unknown> = {}) => (wrapper = await mountSample(name, props))
  const click = async (selector: string) => {
    mouse(find(selector), 'click', 300, 100)
    await flushPromises()
  }

  it('文字寫在圖上方的，先留好最多會用到的高度：窄圖要兩行', async () => {
    await show('ControlChart', { width: 360, selectable: true })
    const toolbar = () => find('.control-chart [style*="min-height"]')
    expect(toolbar().style.minHeight).toBe('44px')
    await wrapper!.setProps({ width: 800 })
    expect(toolbar().style.minHeight).toBe('24px')
    wrapper!.unmount()

    await show('BoxPlotChart', { width: 360, selectable: true })
    expect(find('[data-compare-summary]').style.minHeight).toBe('42px')
    await wrapper!.setProps({ width: 800 })
    expect(find('[data-compare-summary]').style.minHeight).toBe('22px')
  })

  it('計數是 0 也寫：拖曳門檻、節拍線時，那一列才不會忽長忽短', async () => {
    await show('LineBalanceChart', { takt: 99 })
    expect(find('[data-over-takt]').textContent).toContain('0')
    expect(find('[data-over-takt]').className).not.toContain('text-danger')
    await wrapper!.setProps({ takt: 30 })
    expect(find('[data-over-takt]').className).toContain('text-danger')
    wrapper!.unmount()

    await show('ReliabilityQuadrantChart', { targetMtbf: 1, targetMttr: 9999 })
    expect(find('[data-critical-count]').textContent).toContain('0')
  })

  it('縮放後的「重設縮放」浮在圖上，不佔位置、不匯出', async () => {
    await show('TimeSeriesChart', { width: 800 })
    await pointerDrag(find('[data-overlay]'), [200, 100], [500, 100])
    expect(find('[data-zoom-reset]').matches('.absolute[data-export-ignore]')).toBe(true)
    expect(find('[data-zoom-reset]').parentElement!.contains(find('svg'))).toBe(true)
    wrapper!.unmount()

    await show('StateTimeline', { width: 800 })
    const [start, end] = wrapper.props('timeDomain') as [number, number]
    ;(wrapper.vm as unknown as { zoomTo: (a: number, b: number) => void }).zoomTo(start, (start + end) / 2)
    await flushPromises()
    const reset = find('[data-reset-zoom]')
    expect(reset.className).toContain('absolute')
    expect(reset.closest('[data-export-ignore]')).not.toBeNull()
    // 按鈕底下的刻度不寫字，免得疊在一起
    const axis = find('.stl-axis')
    const left = parseFloat(axis.getAttribute('transform')!.slice('translate('.length))
    const labels = [...axis.querySelectorAll('text')].map((x) => left + Number(x.getAttribute('x')))
    expect(labels.length).toBeGreaterThan(0)
    const buttonRight = Number(find('.stl-svg').getAttribute('width')) - parseFloat(reset.style.right)
    expect(Math.max(...labels)).toBeLessThan(buttonRight - 60)
  })

  it('麵包屑一開始就在，往下鑽只換字；只有一層時不用', async () => {
    for (const name of ['SunburstChart', 'TreemapChart', 'CirclePackChart', 'IcicleChart']) {
      await show(name)
      const top = find('nav').textContent!.trim()
      expect(top, name).toMatch(/^全[部廠]$/)
      await wrapper!.setProps({ path: ['SMT', 'L1'], focusPath: ['SMT', 'L1'] })
      const crumbs = [...find('nav').querySelectorAll('button, [aria-current]')]
      expect(crumbs.map((c) => c.textContent!.trim()), name).toEqual([top, 'SMT', 'L1'])
      // 放不下時用「…」，完整名稱在 title
      expect(crumbs.every((c) => c.className.includes('truncate') && c.getAttribute('title')), name).toBe(true)
      wrapper!.unmount()
    }
    await show('TreemapChart', { data: { name: '全廠', children: [{ name: 'A', value: 1 }, { name: 'B', value: 2 }] } })
    expect(wrapper!.find('nav').exists()).toBe(false)
  })

  it('結果寫在圖下方；一開始就有的那一行不會等到框選才出現', async () => {
    await show('ParallelCoordinatesChart')
    expect(follows('svg', '[data-selected-count]')).toBe(true)
    wrapper!.unmount()

    await show('EventDropChart')
    expect(follows('svg', '[data-count-text]')).toBe(true)
    wrapper!.unmount()

    await show('YieldFunnel', { selectable: 'multiple', selectedKeys: ['1'] })
    expect(follows('ol', '.funnel-what-if')).toBe(true)
    wrapper!.unmount()

    await show('LineBalanceChart', { draggableTakt: true })
    find('[data-takt-handle]').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
    await flushPromises()
    expect(follows('svg', '[data-takt-from]')).toBe(true)
  })

  it('圖例排在會變長變短的統計前面', async () => {
    await show('EcdfChart')
    expect(follows('[data-legend]', '[data-ks]')).toBe(true)
    wrapper!.unmount()
    await show('DotPlotChart')
    expect(follows('[data-legend]', '[data-widest]')).toBe(true)
    wrapper!.unmount()
    await show('TernaryChart', { groupField: 'm', zones: [{ component: 'a', min: 85, label: '運轉 ≥ 85%' }] })
    expect(follows('[data-legend]', '[data-zone-count]')).toBe(true)
  })

  it('按了才出現的符號放在留白裡，按鈕的寬度不變', async () => {
    await show('AbcXyzChart')
    await click('.abc-cell')
    await click('.abc-sort')
    expect([...wrapper!.element.querySelectorAll('.abc-sort')].flatMap((b) => [...b.children]).every((s) => s.classList.contains('absolute'))).toBe(true)
    expect(textOf(find('.abc-sort'))).not.toMatch(/[▲▼]/)
    wrapper!.unmount()

    await show('DivergingBarChart')
    const before = textOf(find('[data-legend-item="1"]')).trim()
    await click('[data-legend-item="1"]')
    expect(find('[data-legend-item="1"]').textContent).toContain('↓')
    expect(textOf(find('[data-legend-item="1"]')).trim()).toBe(before)
    wrapper!.unmount()

    await show('UpSetChart', { filterable: true })
    const name = textOf(find('[data-set-chip]')).trim()
    for (const sign of ['+', '\u2212']) {
      await click('[data-set-chip]')
      expect(find('[data-set-chip]').textContent).toContain(sign)
      expect(textOf(find('[data-set-chip]')).trim()).toBe(name)
    }
    expect(follows('svg', '[data-filter-summary]')).toBe(true)
  })

  it('樹狀分群的 − ＋：群數那一格的寬度照最多群時留', async () => {
    await show('DendrogramChart', { cutAdjustable: true })
    const cell = () => (find('[data-clusters-inc]').previousElementSibling as HTMLElement).style.minWidth
    const width = cell()
    expect(parseFloat(width)).toBeGreaterThan(0)
    await click('[data-clusters-inc]')
    expect(cell()).toBe(width)
  })
})
