import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { mountSample } from './mountSample'
import { installFakeLayout, type FakeLayout } from './fakeLayout'
import { textBoxes, type TextBox } from './svgText'

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const draw = async (name: string, props: Record<string, unknown>) => (wrapper = await mountSample(name, props))
const redraw = async (name: string, props: Record<string, unknown>) => {
  wrapper?.unmount()
  return draw(name, props)
}
const texts = (w: VueWrapper, selector: string) => w.findAll(selector).map((t) => t.text())
const num = (v: string | undefined) => Number(v)
const tilted = (w: VueWrapper, selector: string) => w.findAll(selector).map((t) => /rotate\(-45\)/.test(t.attributes('transform') ?? ''))
const boxesIn = (w: VueWrapper, svg = 'svg[role]') => textBoxes(w.find(svg).element)
const boxOf = (list: TextBox[], text: string | RegExp) => list.find((t) => (typeof text === 'string' ? t.text === text : text.test(t.text)))!
const apart = (a: TextBox, b: TextBox) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top

describe('長條下方的名稱：放不下就斜著寫，不切成剩一兩個字', () => {
  it('LineBalance：站名斜著寫時人數接在後面；寬的時候人數另外一行', async () => {
    const stations = [{ id: 'a', name: '投板' }, { id: 'b', name: '外觀檢查', operators: 2 }, { id: 'c', name: '包裝' }, { id: 'd', name: '鎖螺絲' }, { id: 'e', name: '出貨檢查' }]
    const elements = stations.map((s, i) => ({ id: s.id, name: '貼上出貨標籤', station: s.id, time: 20 + i }))
    const wide = await draw('LineBalanceChart', { stations, elements, width: 800 })
    expect(texts(wide, '[data-station-name]')).toEqual(['投板', '外觀檢查', '包裝', '鎖螺絲', '出貨檢查'])
    expect(tilted(wide, '[data-station-name]')).toEqual(Array(5).fill(false))
    expect(wide.text()).toContain('2 人')
    const narrow = await redraw('LineBalanceChart', { stations, elements, width: 240 })
    expect(texts(narrow, '[data-station-name]')).toEqual(['投板', '外觀檢查 2 人', '包裝', '鎖螺絲', '出貨檢查'])
    expect(tilted(narrow, '[data-station-name]')).toEqual(Array(5).fill(true))
    // 長條只有二十幾 px 寬：作業名稱寫不下就不寫，不留「貼…」
    expect(narrow.html()).not.toMatch(/>貼…</)
  })

  it('GageRR：作業員的名字放不下時斜著寫；零件隔幾個寫一個', async () => {
    const data = ['王小明', '李大同', '陳志豪', '林美玲'].flatMap((operator, o) =>
      Array.from({ length: 10 }, (_, p) => [0, 1].map((t) => ({ part: `P-${100 + p}`, operator, trial: t, value: 10 + p + o * 0.1 + t * 0.05 }))).flat()
    )
    const w = await draw('GageRRChart', { data, width: 240, panels: ['range', 'byPart', 'byOperator'] })
    const named = (panel: string, re: RegExp) => w.findAll(`[data-panel="${panel}"] svg text`).filter((t) => re.test(t.text()))
    const operators = (panel: string) => named(panel, /王小明|李大同|陳志豪|林美玲/)
    // 依作業員那張右邊不用寫管制界限，放得下就平放
    for (const panel of ['range', 'byOperator']) expect(operators(panel).map((t) => t.text()), panel).toEqual(['王小明', '李大同', '陳志豪', '林美玲'])
    expect(operators('range').every((t) => t.attributes('transform')?.includes('rotate(-45)'))).toBe(true)
    expect(operators('byOperator').some((t) => t.attributes('transform'))).toBe(false)
    const parts = named('byPart', /^P-/).map((t) => t.text())
    expect(parts.length).toBeLessThan(10)
    expect(parts.every((t) => /^P-1\d\d$/.test(t))).toBe(true)
    // 兩張表放不下就上下排：外層要能換行
    expect(w.find('[data-tables]').classes()).toContain('flex-wrap')
  })

  it('AttributeAgreement：評估者的名字斜著寫', async () => {
    const data = ['王小明', '李大同', '陳志豪', '林美玲', '張家豪'].flatMap((appraiser) => ['p1', 'p2', 'p3', 'p4'].flatMap((part, i) => [0, 1].map((trial) => ({ part, appraiser, trial, rating: i % 2 ? 'NG' : 'OK', standard: i % 2 ? 'NG' : 'OK' }))))
    const w = await draw('AttributeAgreementChart', { data, width: 200 })
    const names = w.findAll('svg text').filter((t) => /^(王小明|李大同|陳志豪|林美玲|張家豪)$/.test(t.text()))
    expect(names.length).toBeGreaterThanOrEqual(5)
    expect(names.every((t) => t.attributes('transform')?.includes('rotate(-45)'))).toBe(true)
  })

  it('CyclePlot：面板名稱隔幾個寫一個，寫的是全名', async () => {
    const months = Array.from({ length: 12 }, (_, i) => `第 ${i + 1} 個月`)
    const data = months.flatMap((m, i) => ['2024', '2025'].map((y, k) => ({ m, y, v: 10 + i + k })))
    const labels = async (width: number) => {
      const w = await redraw('CyclePlotChart', { data, width })
      return boxesIn(w).map((t) => t.text).filter((t) => /^第/.test(t))
    }
    expect(await labels(900)).toEqual(months)
    const few = await labels(240)
    expect(few.length).toBeLessThan(12)
    expect(few.length).toBeGreaterThanOrEqual(3)
    expect(few.every((t) => months.includes(t))).toBe(true)
  })
})

describe('Waterfall：窄的時候數值、比例、名稱都讓得開', () => {
  const data = ['投入', 'AOI 外觀', '電性測試', '功能測試', '老化', '出貨檢查'].map((label, i) => ({ label, value: i ? -20 * i : 1000 }))
  const values = (w: VueWrapper) => w.findAll('.wfc-value').map((t) => t.findAll('tspan').map((s) => s.text()))

  it('比例寫在數值後面；寬度不夠換到第二行；再不夠不寫', async () => {
    const wide = await draw('WaterfallChart', { data, showPercent: true, width: 800 })
    expect(values(wide)).toContainEqual(['−20（2.0%）'])
    const mid = await redraw('WaterfallChart', { data, showPercent: true, width: 400 })
    expect(values(mid)).toContainEqual(['−20', '2.0%'])
    const narrow = await redraw('WaterfallChart', { data, showPercent: true, width: 230 })
    expect(values(narrow).flat().join(' ')).not.toContain('%')
    expect(values(narrow).flat()).toContain('1,000')
  })

  it('名稱兩行也寫不完就全部斜著寫', async () => {
    const wide = await draw('WaterfallChart', { data, width: 800 })
    expect(wide.findAll('[data-tilted]')).toHaveLength(0)
    const narrow = await redraw('WaterfallChart', { data, width: 260 })
    expect(narrow.findAll('[data-tilted]').length).toBeGreaterThanOrEqual(5)
    expect(narrow.find('[data-tilted] title').text()).toBe('投入')
  })

  it('增減的數值上下都會壓到長條時不寫，起點與合計一定寫', async () => {
    const steep = [{ label: 'A', value: 100 }, { label: 'B', value: 1 }, { label: 'C', value: -1 }, { label: 'D', value: 1 }, { label: 'E', value: -1 }, { label: 'F', value: 1 }]
    const w = await draw('WaterfallChart', { data: steep, width: 220, valueFormat: (v: number) => `${v} 萬元` })
    const shown = values(w).flat()
    expect(shown.length).toBeLessThan(7)
    expect(shown).toContain('100 萬元')
  })
})

describe('刻度與說明文字', () => {
  it('CumulativeFlow：期間很短時一天只標一次', async () => {
    const w = await draw('CumulativeFlowChart', { width: 1000 })
    const dates = boxesIn(w).map((t) => t.text).filter((t) => /\d+[/月-]\d+/.test(t))
    expect(dates.length).toBeGreaterThan(1)
    expect(new Set(dates).size).toBe(dates.length)
  })

  it('Ternary：刻度太密時隔幾個寫一個，格線照畫', async () => {
    const ticks = (w: VueWrapper) => boxesIn(w).filter((t) => /^\d+%$/.test(t.text)).length
    const wide = await draw('TernaryChart', { gridStep: 0.1, width: 700 })
    expect(ticks(wide)).toBe(27)
    const lines = wide.findAll('svg line').length
    const narrow = await redraw('TernaryChart', { gridStep: 0.1, width: 230 })
    expect(ticks(narrow)).toBeLessThan(27)
    expect(ticks(narrow)).toBeGreaterThanOrEqual(6)
    expect(narrow.findAll('svg line')).toHaveLength(lines)
  })

  it('ReliabilityGrowth：對數刻度太密時先留 10 的次方', async () => {
    const w = await draw('ReliabilityGrowthChart', { width: 230 })
    expect(num(w.find('svg[role]').attributes('width'))).toBe(230)
    const labels = boxesIn(w).filter((t) => /^(\d+|\d+k)$/.test(t.text) && t.bottom > 200)
    expect(labels.map((t) => t.text)).toEqual(expect.arrayContaining(['10', '100', '1k']))
    for (const [i, a] of labels.entries()) for (const b of labels.slice(i + 1)) expect(apart(a, b), `${a.text} × ${b.text}`).toBe(true)
  })

  it('Ridgeline：規格文字相疊時，目標往上排一列，圖往下讓', async () => {
    const spec = { lsl: 123, target: 135, usl: 147 }
    const tops = (w: VueWrapper) => Object.fromEntries(['LSL', '目標', 'USL'].map((k) => [k, boxOf(boxesIn(w), new RegExp(`^${k}`)).bottom]))
    const wide = tops(await draw('RidgelineChart', { spec, width: 1200 }))
    expect(new Set(Object.values(wide)).size).toBe(1)
    const w = await redraw('RidgelineChart', { spec, width: 240 })
    const narrow = tops(w)
    expect(narrow.LSL).toBe(narrow.USL)
    expect(narrow['目標']).toBeLessThan(narrow.LSL)
    const list = boxesIn(w)
    expect(apart(boxOf(list, /^LSL/), boxOf(list, /^USL/))).toBe(true)
    expect(narrow['目標'], '沒有寫到圖外面').toBeGreaterThan(8)
  })

  it('Doe：數值會被臨界線穿過時寫到線的右邊', async () => {
    const w = await draw('DoeEffectsChart', { width: 240 })
    const line = w.findAll('svg line').find((l) => l.attributes('stroke-dasharray'))!
    const x = num(line.attributes('x1'))
    const values = boxesIn(w).filter((t) => /^[+−-]\d/.test(t.text))
    expect(values.length).toBeGreaterThan(3)
    expect(values.filter((t) => t.left < x - 1 && t.right > x + 1).map((t) => t.text)).toEqual([])
  })

  it('AttributeAgreement：圖窄時目標寫在標題下面，寬的時候在右邊', async () => {
    const wide = await draw('AttributeAgreementChart', { width: 900 })
    expect(wide.findAll('[data-target-legend]')).toHaveLength(0)
    const narrow = await redraw('AttributeAgreementChart', { width: 240 })
    expect(narrow.find('[data-target-legend]').text()).toMatch(/\d+%/)
  })

  it('PolarArea：平均的文字會壓到刻度時改寫在左邊，刻度一個都不少；除不盡的平均寫四位有效數字', async () => {
    const data = (...values: number[]) => values.map((value, i) => ({ label: '一二三'[i], value }))
    const w = await draw('PolarAreaChart', { data: data(2, 5, 6), showAverage: true })
    const check = (anchor: string) => {
      const list = boxesIn(w)
      const average = boxOf(list, /平均/)
      expect(list.filter((t) => t !== average && !apart(t, average))).toEqual([])
      expect(w.find('[data-average] text').attributes('text-anchor')).toBe(anchor)
      expect(w.findAll('.pa-ring-label')).toHaveLength(w.findAll('[data-grid]').length + 1)
      return average.text
    }
    expect(check('end')).toMatch(/4\.333$/)
    await w.setProps({ data: data(4, 5, 7) })
    check('start')
  })

  it('Fan、MultiVari：單位寫在最上面的刻度上方，不貼在一起、也沒有寫到圖外面', async () => {
    for (const [name, props] of [['FanChart', {}], ['MultiVariChart', { factors: ['m', 'c'] }]] as const) {
      const list = boxesIn(await redraw(name, { ...props, unit: 'mm', width: 260 }))
      const unit = boxOf(list, 'mm')
      const ticks = list.filter((t) => /^[\d.]+$/.test(t.text) && t.left < unit.right)
      expect(unit.top, name).toBeGreaterThanOrEqual(0)
      expect(Math.min(...ticks.map((t) => t.top)) - unit.bottom, name).toBeGreaterThanOrEqual(2)
    }
  })

  it('DivergingBar：左側合計不壓到列名', async () => {
    // 最長的長條剛好頂到最左邊
    const w = await draw('DivergingBarChart', { data: [{ label: '工作安全', counts: [50, 0, 50] }, { label: '教育訓練', counts: [40, 20, 40] }], width: 400 })
    const list = boxesIn(w)
    const names = [boxOf(list, '工作安全'), boxOf(list, '教育訓練')]
    const totals = list.filter((t) => /^\d+%$/.test(t.text) && t.left < 200 && t.bottom < 100)
    expect(totals.length).toBeGreaterThanOrEqual(2)
    for (const n of names) expect(totals.every((t) => apart(n, t))).toBe(true)
  })

  it('ControlChart：連續幾點違規時，規則編號彼此不壓、也不壓到面板標題', async () => {
    const data = [10, 10.1, 9.9, 10, 13, 13.1, 12.9, 13, 9.9, 10, 10.1, 9.9].map((value, i) => ({ value, label: `S${i + 1}` }))
    const w = await draw('ControlChart', { data, width: 260 })
    const rules = w.findAll('.spc-violation, [data-violation] text')
    const list = boxesIn(w, 'svg').filter((t) => /^\d(,\d)*$/.test(t.text) && t.el.getAttribute('text-anchor') !== null)
    expect(rules.length + list.length).toBeGreaterThan(0)
    for (const [i, a] of list.entries()) for (const b of list.slice(i + 1)) expect(apart(a, b), `${a.text} × ${b.text}`).toBe(true)
  })
})

describe('名稱彼此讓開', () => {
  it('Spaghetti：站名壓到別的站名時移到方框旁邊；區域名稱換一個角', async () => {
    const stations = [{ id: 'A', label: '倉庫出料', x: 10, y: 10 }, { id: 'B', label: '備料區', x: 13, y: 10 }, { id: 'C', label: '包裝', x: 30, y: 20 }]
    const routes = [{ id: 'r', label: '補料', stops: ['A', 'B', 'C'], count: 2 }]
    const zones = [{ label: '倉庫', x: 8, y: 9, w: 8, h: 6 }]
    const w = await draw('SpaghettiDiagram', { stations, routes, zones, floor: { width: 40, depth: 24 }, width: 260 })
    const list = boxesIn(w)
    const names = ['倉庫出料', '備料區', '包裝'].map((n) => boxOf(list, n))
    expect(names.every(Boolean)).toBe(true)
    for (const [i, a] of names.entries()) for (const b of names.slice(i + 1)) expect(apart(a, b), `${a.text} × ${b.text}`).toBe(true)
    const zone = list.find((t) => t.text === '倉庫')
    if (zone) expect(names.every((n) => apart(n, zone))).toBe(true)
  })

  it('Spaghetti：前後比較在窄畫面上下疊，寬的時候並排', async () => {
    const baseline = [{ id: 'r0', label: '補料', stops: ['A', 'C', 'A'], count: 4 }]
    const cols = async (width: number) => (await redraw('SpaghettiDiagram', { baseline, view: 'compare', width })).find('figure').element.parentElement!.className
    expect(await cols(900)).toContain('grid-cols-2')
    expect(await cols(300)).toContain('grid-cols-1')
  })

  it('ReliabilityQuadrant：設備名稱不壓到別的名稱與象限名稱', async () => {
    const T0 = Date.UTC(2026, 2, 2)
    const H = 3_600_000
    const events = ['貼片機 1', '貼片機 2', '貼片機 3', '迴焊爐'].flatMap((equipment, i) => [20, 70, 130].map((at) => ({ equipment, start: T0 + (at + i) * H, end: T0 + (at + i + 2 + i * 0.05) * H })))
    const w = await draw('ReliabilityQuadrantChart', { events, start: T0, end: T0 + 200 * H, width: 260 })
    const list = boxesIn(w).filter((t) => t.text.length > 2 && !/\d$/.test(t.text) || /貼片機/.test(t.text))
    expect(list.some((t) => /貼片機|迴焊爐/.test(t.text))).toBe(true)
    for (const [i, a] of list.entries()) for (const b of list.slice(i + 1)) expect(apart(a, b), `${a.text} × ${b.text}`).toBe(true)
  })

  it('Bump：窄的時候期別隔幾個寫一個，比較中的兩期一定寫', async () => {
    const periods = Array.from({ length: 12 }, (_, i) => `2026/${i + 1}`)
    const series = ['一線', '二線'].map((name, k) => ({ name, values: periods.map((_p, i) => 90 + ((i * (k + 3)) % 7)) }))
    const shown = async (props: Record<string, unknown>) => boxesIn(await redraw('BumpChart', { periods, series, ...props })).map((t) => t.text).filter((t) => t.startsWith('2026/'))
    expect(await shown({ width: 1200 })).toEqual(periods)
    const few = await shown({ width: 260 })
    expect(few.length).toBeLessThan(12)
    expect(await shown({ width: 260, compare: [4, 5] })).toEqual(expect.arrayContaining(['2026/5']))
  })
})

describe('兩側的欄不把圖擠掉', () => {
  it('Gantt：列名欄最多占三分之一', async () => {
    const colW = (w: VueWrapper) => w.findAll('[style*="width"]').map((e) => (e.element as HTMLElement).style.width)
    expect(colW(await draw('GanttChart', { width: 900, labelWidth: 140 }))).toContain('140px')
    const narrow = colW(await redraw('GanttChart', { width: 270, labelWidth: 140 }))
    expect(narrow).not.toContain('140px')
    expect(narrow.some((v) => parseFloat(v) >= 72 && parseFloat(v) <= 90)).toBe(true)
  })

  it('Dumbbell 斜率圖：名稱再長，中間的線至少留兩成寬；兩個標題各往外寫', async () => {
    const data = [{ label: '第一組裝線（夜班）', before: 78.2, after: 82.5 }, { label: '第二組裝線（日班）', before: 75.4, after: 80.8 }]
    const w = await draw('DumbbellChart', { data, mode: 'slope', beforeLabel: '改善之前', afterLabel: '改善之後', width: 240 })
    const heads = boxesIn(w).filter((t) => /^改善之/.test(t.text) && t.bottom < 60)
    expect(heads).toHaveLength(2)
    expect(apart(heads[0], heads[1])).toBe(true)
    const axes = w.findAll('svg line').map((l) => num(l.attributes('x1')))
    expect(Math.max(...axes) - Math.min(...axes)).toBeGreaterThanOrEqual(240 * 0.18)
  })

  it('CapabilitySummary：名稱欄照內容，最多四成', async () => {
    const characteristics = ['第一站外徑', '第二站內徑（含鍍層）很長的名稱'].map((label, k) => ({ id: label, label, lsl: 9, usl: 11, values: Array.from({ length: 30 }, (_, i) => 10 + k * 0.1 + 0.1 * Math.sin(i * 1.7)) }))
    const w = await draw('CapabilitySummaryChart', { characteristics, width: 240 })
    const names = boxesIn(w).filter((t) => /站/.test(t.text))
    expect(names).toHaveLength(2)
    expect(Math.max(...names.map((t) => t.right))).toBeLessThanOrEqual(240 * 0.4)
    expect(names.filter((t) => t.text.endsWith('…')).map((t) => t.text)).toEqual([expect.stringMatching(/^第二站/)])
  })

  it('AbcXyz：矩陣的格子縮窄放進手機；再窄才左右捲', async () => {
    const matrix = async (width: number) => num((await redraw('AbcXyzChart', { width })).find('[data-matrix]').attributes('width'))
    const full = await matrix(1000)
    expect(await matrix(290)).toBeLessThanOrEqual(290)
    expect(await matrix(290)).toBeLessThan(full)
    expect(await matrix(200)).toBeGreaterThan(200)
  })

  it('Hexbin：色階條跟著縮，不伸到圖外面', async () => {
    const bar = async (width: number) => num((await redraw('HexbinChart', { width })).find('[data-legend] svg').attributes('width'))
    expect(await bar(800)).toBe(172)
    expect(await bar(220)).toBeLessThanOrEqual(220 - 56)
  })
})

describe('量到的高度', () => {
  let layout: FakeLayout
  beforeEach(() => {
    layout = installFakeLayout()
  })

  it('CapabilityHistogram：統計放右邊會把圖擠窄時改放下方，並先占著選取說明的位置', async () => {
    layout.setWidth(800)
    const wide = await draw('CapabilityHistogram', { autoResize: true, rangeSelectable: true })
    await layout.frames()
    expect(wide.find('.ch-side').classes()).toContain('is-right')
    expect(wide.findAll('[data-range-hint]')).toHaveLength(0)
    layout.setWidth(300)
    const narrow = await redraw('CapabilityHistogram', { autoResize: true, rangeSelectable: true })
    await layout.frames()
    expect(narrow.find('.ch-side').classes()).toContain('is-bottom')
    expect(narrow.find('[data-range-hint]').text()).not.toBe('')
    expect(num(narrow.find('svg').attributes('width'))).toBe(300)
  })

  it('StatusScatterMap：圖例換行變高時，圖往下讓', async () => {
    layout.setWidth(300)
    let head = 24
    const real = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')!
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
      return this.matches('.inset-x-0.top-0') ? head : (real.get!.call(this) as number)
    })
    const top = async () => {
      const w = await redraw('StatusScatterMap', { autoResize: true, title: '板子' })
      await layout.frames()
      return num(/,\s*([\d.]+)\)/.exec(w.find('svg.ssm-focus > g').attributes('transform')!)?.[1])
    }
    const one = await top()
    head = 120
    expect(await top()).toBeGreaterThanOrEqual(128)
    expect(one).toBeLessThan(128)
  })
})

describe('比圖寬的表格在自己的框裡捲', () => {
  it.each([
    ['HistogramChart', '[data-stats]', { showStats: true }],
    ['ReliabilityGrowthChart', '[data-segments]', {}],
    ['SpaghettiDiagram', '[data-routes]', {}],
  ])('%s', async (name, selector, props) => {
    vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(500)
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(200)
    const w = await draw(name, props)
    const region = w.findAll('[data-scroll-region]').find((r) => r.find(selector).exists())
    expect(region?.attributes('tabindex')).toBe('0')
    expect(region?.attributes('aria-label')).toBeTruthy()
    // 用 grid 包著，表格的寬度才不會撐開外面
    expect(region?.classes()).toEqual(expect.arrayContaining(['grid', 'grid-cols-1', 'overflow-x-auto']))
  })
})
