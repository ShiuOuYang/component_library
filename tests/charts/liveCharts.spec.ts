import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import type { Component } from 'vue'
import * as lib from '@/components/library'
import { dragOn, mouse, pointer } from './plotMouse'

/** 看板定時更新時各圖自己的行為（每張圖都要有的在 liveUpdate、liveItems、liveDrag、liveModels） */

let w: VueWrapper
afterEach(() => {
  w.unmount()
  document.body.innerHTML = ''
  vi.useRealTimers()
})
/** `on` 開頭以外的 prop 都像 v-model 一樣接回來 */
async function show(name: string, props: Record<string, unknown>): Promise<VueWrapper> {
  const sync = Object.fromEntries(Object.keys(props).map((k) => [`onUpdate:${k}`, (v: unknown) => w.setProps({ [k]: v })]))
  w = mount((lib as unknown as Record<string, Component>)[name], { props: { ...props, ...sync }, attachTo: document.body })
  await flushPromises()
  return w
}
const set = async (props: Record<string, unknown>) => {
  await w.setProps(props)
  await flushPromises()
}
const key = async (selector: string, k: string) => {
  await w.find(selector).trigger('keydown', { key: k })
  await flushPromises()
}
const tip = () => w.find('[data-tooltip]')
const sent = (event: string) => (w.emitted(event) ?? []).map((e) => e[0])

const rows = (counts: Record<string, number>) => Object.entries(counts).map(([label, value]) => ({ label, value }))
const FIVE = { 錫橋: 50, 空焊: 40, 偏移: 30, 立碑: 20, 錫珠: 10 }

describe('展開中的「其他」', () => {
  it('PieChart：更新後還展開著，內容是新的；種類變少、沒有「其他」了才回到外層', async () => {
    await show('PieChart', { data: rows(FIVE), labelField: 'label', valueField: 'value', maxSlices: 3, drillOthers: true })
    await w.findAll('.pie-slice').at(-1)!.trigger('click')
    const inside = () => w.findAll('.pie-slice').map((p) => p.attributes('data-key'))
    expect(inside()).toEqual(['偏移', '立碑', '錫珠'])
    await set({ data: rows({ ...FIVE, 立碑: 35, 污染: 5 }) })
    expect(w.find('[data-drill]').exists()).toBe(true)
    // 前兩名是錫橋、空焊，其他四種併在「其他」裡；展開後又超過三塊
    expect(inside()).toEqual(['立碑', '偏移', '__others__'])
    await set({ data: [] })
    await set({ data: rows(FIVE) })
    expect(inside(), '先清空再填回來').toEqual(['偏移', '立碑', '錫珠'])
    expect(sent('drill-change')).toHaveLength(1)
    await set({ data: rows({ 錫橋: 50, 空焊: 40 }) })
    expect(w.find('[data-drill]').exists()).toBe(false)
    expect(sent('drill-change').at(-1)).toEqual({ path: [], slice: null })
  })

  it('HorizontalBarChart：更新後還展開著；剩下的不到 N 名才收合', async () => {
    await show('HorizontalBarChart', { data: rows(FIVE), labelField: 'label', valueField: 'value', topN: 2, showOthers: true, expandOthers: true })
    await w.find('[data-key="__others__"]').trigger('click')
    expect(w.findAll('[data-key]')).toHaveLength(5)
    await set({ data: rows({ ...FIVE, 污染: 5 }) })
    expect(w.findAll('[data-key]')).toHaveLength(6)
    await set({ data: [] })
    await set({ data: rows(FIVE) })
    expect(w.findAll('[data-key]'), '先清空再填回來').toHaveLength(5)
    expect(sent('others-toggle')).toHaveLength(1)
    await set({ data: rows({ 錫橋: 50, 空焊: 40 }) })
    expect(w.find('[data-others-open]').exists()).toBe(false)
    expect(sent('others-toggle').at(-1)).toEqual({ expanded: false, members: [] })
  })
})

describe('連續的一段', () => {
  const WEEK = rows({ 一: 4, 二: 5, 三: 6, 四: 7, 五: 8 })
  it('PolarAreaChart：跨過起點的一段往前推時還是同樣幾格；重新排過、中間夾了別的就取消', async () => {
    await show('PolarAreaChart', { data: WEEK, range: [3, 0], selectable: true })
    const inside = () => w.findAll('[data-sector][data-in-range]').length
    expect(inside(), '四、五、一').toBe(3)
    await set({ data: [...WEEK.slice(1), WEEK[0]] })
    expect(w.props('range')).toEqual([2, 4])
    expect(inside()).toBe(3)
    // 四、五、一 中間夾進了 二
    await set({ data: [3, 1, 4, 0, 2].map((i) => WEEK[i]) })
    expect(w.props('range')).toBeNull()
  })

  it('WaterfallChart：中間多了一項就算進來；重新排過、中間夾了別的就取消', async () => {
    const steps = [{ label: '投入', value: 1000 }, { label: 'AOI', value: -60 }, { label: 'ICT', value: -20 }, { label: '電測', value: -50 }]
    await show('WaterfallChart', { data: steps, totalLabel: '良品', selectedRange: [1, 2], rangeSelectable: true })
    await set({ data: [steps[0], steps[1], { label: '目檢', value: -5 }, steps[2], steps[3]] })
    expect(w.props('selectedRange')).toEqual([1, 3])
    await set({ data: steps })
    expect(w.props('selectedRange')).toEqual([1, 2])
    await set({ data: [steps[0], steps[1], steps[3], steps[2]] })
    expect(w.props('selectedRange')).toBeNull()
  })

  it('ControlChart：放大看著最新的一段時，新的一筆進來跟著往前；往回看的留在同一批樣本', async () => {
    const samples = (from: number, count = 12) => Array.from({ length: count }, (_, i) => ({ value: 10 + ((from + i) % 3) * 0.1, label: `S${from + i}` }))
    await show('ControlChart', { data: samples(1), zoomable: true, range: [6, 11] })
    await set({ data: samples(1, 13) })
    expect(w.props('range'), '多一筆').toEqual([7, 12])
    await set({ data: samples(2, 13) })
    expect(w.props('range'), '最舊的出去一筆').toEqual([7, 12])
    await set({ range: [2, 5] })
    await set({ data: samples(3, 13) })
    expect(w.props('range'), '往回看').toEqual([1, 4])
    expect(w.findAll('[data-x-tick]').map((t) => t.text())).toContain('S4')
  })

  it('BumpChart：比較的兩期跟著走；有一期不在了就取消', async () => {
    const next = (from: number) => ({
      periods: [0, 1, 2, 3].map((i) => `${from + i} 月`),
      series: ['一線', '二線'].map((name, k) => ({ name, values: [0, 1, 2, 3].map((i) => 90 + ((from + i) * (k + 1)) % 7) })),
    })
    await show('BumpChart', { ...next(1), comparable: true, compare: [1, 3] })
    await set(next(2))
    expect(w.props('compare')).toEqual([0, 2])
    await set(next(3))
    expect(w.props('compare')).toBeNull()
  })

  it('ChptKpiCard：趨勢往前推時還是選同一期；載入中整條拿掉也記得', async () => {
    const trend = (from: number) => [0, 1, 2, 3, 4].map((i) => ({ label: `W${from + i}`, value: 90 + from + i }))
    await show('ChptKpiCard', { title: '良率', value: 95, trend: trend(1), trendSelectable: true, trendIndex: 3 })
    expect(w.find('[data-trend-detail]').text()).toContain('W4')
    await set({ loading: true, trend: [] })
    await set({ loading: false, trend: trend(2) })
    expect(w.props('trendIndex')).toBe(2)
    expect(w.find('[data-trend-detail]').text()).toContain('W4')
    await set({ trend: trend(5) })
    expect(w.props('trendIndex')).toBeNull()
  })
})

describe('拖到一半，順序剛好換了：拖的還是同一個', () => {
  const at = (d: number, h = 0) => new Date(2026, 9, d, h)
  const drag = (target: Element, to: [number, number]) => {
    pointer(target, 'pointerdown', 100, 20)
    pointer(window, 'pointermove', 100 + to[0] / 2, 20 + to[1] / 2)
    return async (before: () => Promise<void>) => {
      await flushPromises()
      await before()
      pointer(window, 'pointermove', 100 + to[0], 20 + to[1])
      pointer(window, 'pointerup', 100 + to[0], 20 + to[1])
      await flushPromises()
    }
  }

  it('GanttChart', async () => {
    const tasks = ['a', 'b', 'c'].map((id, i) => ({ id, row: 'M1', name: id, start: at(2 + i * 3), end: at(4 + i * 3) }))
    await show('GanttChart', { data: tasks, editable: true, width: 1000, timeDomain: [at(1), at(11)], today: at(6) })
    await drag(w.find('.gantt-task[data-key="a"]').element, [80, 0])(() => set({ data: [...tasks].reverse() }))
    expect(sent('task-change')).toHaveLength(1)
    // 🔧 原本改到換到第一筆的 c
    expect(sent('task-change')[0]).toMatchObject({ key: 'a', datum: tasks[0] })
    // 拖到一半，那個任務被刪掉了：沒有東西可以改
    await drag(w.find('.gantt-task[data-key="a"]').element, [80, 0])(() => set({ data: tasks.slice(1) }))
    expect(sent('task-change')).toHaveLength(1)
  })

  it('GanttChart：跳到的逾期任務，更新後還沒完成的繼續框著，完成了才收掉', async () => {
    const tasks = ['a', 'b', 'c'].map((id, i) => ({ id, row: 'M1', name: id, start: at(1 + i * 2), end: at(2 + i * 2), progress: 50 }))
    await show('GanttChart', { data: tasks, showOverdue: true, width: 1000, timeDomain: [at(1), at(11)], today: at(9) })
    const text = () => w.find('[data-check-text]').text()
    await w.find('[data-check="overdue"] [data-check-next]').trigger('click')
    expect(text()).toMatch(/^a/)
    await set({ data: [...tasks].reverse() })
    expect(text()).toMatch(/^a/)
    await set({ data: tasks.map((t) => (t.id === 'a' ? { ...t, progress: 100 } : t)) })
    expect(text()).toBe('')
  })

  it('NetworkGraph：多出來的節點從相連的旁邊開始，原本的都不動', async () => {
    const nodes = ['貼片', '回焊', '檢查', '入庫'].map((id) => ({ id, label: id }))
    const links = [['貼片', '回焊'], ['回焊', '檢查'], ['檢查', '入庫']].map(([source, target]) => ({ source, target }))
    await show('NetworkGraph', { nodes, links })
    const spots = () => Object.fromEntries(w.findAll('[data-node]').map((n) => [n.attributes('data-node'), n.attributes('transform')]))
    const before = spots()
    await set({ nodes: [{ id: '重工', label: '重工' }, ...nodes].reverse(), links: [...links, { source: '檢查', target: '重工' }] })
    const after = spots()
    expect(Object.keys(after)).toHaveLength(5)
    for (const id of Object.keys(before)) expect(after[id], id).toBe(before[id])
    const xy = (id: string) => /translate\(([-\d.]+)[ ,]+([-\d.]+)/.exec(after[id]!)!.slice(1).map(Number)
    const gap = (a: string, b: string) => Math.hypot(xy(a)[0] - xy(b)[0], xy(a)[1] - xy(b)[1])
    expect(gap('重工', '檢查')).toBeLessThan(gap('重工', '貼片'))
  })
})

describe('記的是位置、時間的：資料更新後還在原來的地方', () => {
  const H = 3_600_000
  it('HorizonChart：十字線的時間已經不在圖上：收掉並通知', async () => {
    const T0 = new Date(2026, 2, 2, 8).getTime()
    const hours = (from: number) => ['一區', '二區'].map((name, k) => ({ name, data: [0, 1, 2, 3, 4].map((i) => ({ t: T0 + (from + i) * H, v: 200 + k * 5 + ((from + i) % 3) })) }))
    await show('HorizonChart', { series: hours(0), width: 640 })
    await key('svg[role="group"]', 'Home')
    expect((sent('crosshair-move')[0] as Date).getTime()).toBe(T0)
    await set({ series: hours(0) })
    expect(w.find('[data-crosshair]').exists()).toBe(true)
    expect(sent('crosshair-move')).toHaveLength(1)
    await set({ series: hours(2) })
    expect(w.find('[data-crosshair]').exists()).toBe(false)
    expect(sent('crosshair-move')).toEqual([expect.any(Date), null])
  })

  it('HexbinChart：滑過的還是畫面上同一格；座標軸的範圍變了，選的格子還是原本那些點', async () => {
    const cloud = (n: number, x = 2, y = 2) => Array.from({ length: n }, (_, i) => ({ id: `${x}-${i}`, x, y }))
    const data = [...cloud(5), ...cloud(3, 8, 8)]
    await show('HexbinChart', { data, width: 400, height: 300, xDomain: [0, 10], yDomain: [0, 10], selectedBin: null })
    const overlay = w.find('[data-overlay]').element
    // 繪圖區 328 × 244
    const at = (x: number, y: number): [number, number] => [x * 32.8, 244 - y * 24.4]
    mouse(overlay, 'mousemove', ...at(8, 8))
    await flushPromises()
    expect(tip().text()).toContain('3')
    // 點數反過來，格子的排名換了
    await set({ data: [...cloud(5), ...cloud(9, 8, 8)] })
    expect(tip().text()).toContain('9')
    expect(sent('bin-hover'), '還在同一格：不重複通知').toHaveLength(1)
    mouse(overlay, 'click', ...at(8, 8))
    await flushPromises()
    const picked = () => (w.vm as unknown as { selectedItems: () => { x: number }[] }).selectedItems()
    expect(picked()).toHaveLength(9)
    await set({ xDomain: [0, 20], yDomain: [0, 20] })
    expect(picked().map((d) => d.x), '範圍變大一倍').toEqual(Array(9).fill(8))
    await set({ data: cloud(5) })
    expect(w.props('selectedBin'), '那裡沒有點了').toBeNull()
    // 點不在格子正中間：格子的中心換算過去是隔壁的空格，要看的是那些點
    await set({ data: [...cloud(5), ...cloud(4, 4, 4), ...cloud(1, 9, 9)], xDomain: [0, 10], yDomain: [0, 10] })
    mouse(overlay, 'click', ...at(4, 4))
    await flushPromises()
    expect(picked().map((d) => d.x)).toEqual(Array(4).fill(4))
    await set({ xDomain: [0, 20], yDomain: [0, 20] })
    expect(picked().map((d) => d.x), '點在格子邊邊').toEqual(Array(4).fill(4))
    await set({ xDomain: [8, 20] })
    expect(w.props('selectedBin'), '那些點已經在圖外').toBeNull()
  })

  it('CalendarHeatmap：游標、選到一半的區間記的是哪一天；過了午夜「今天」跟著換', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 10, 15, 23, 50))
    const days = (from: number, count = 14) => Array.from({ length: count }, (_, i) => ({ date: `2026-11-${String(from + i).padStart(2, '0')}`, value: from + i }))
    await show('CalendarHeatmap', { data: days(2), selected: null, selectable: 'range', markToday: true })
    const cell = (d: number) => w.find(`rect[data-date="2026-11-${String(d).padStart(2, '0')}"]`)
    const today = () => w.findAll('rect[data-date]').filter((r) => !r.attributes('style')!.includes('stroke: none')).map((r) => r.attributes('data-date'))
    expect(today()).toEqual(['2026-11-15'])
    await cell(10).trigger('mouseenter')
    expect(sent('cell-hover')).toEqual([{ date: '2026-11-10', value: 10 }])
    await cell(10).trigger('mousedown')
    await cell(12).trigger('mouseenter')
    vi.setSystemTime(new Date(2026, 10, 16, 0, 10))
    // 往前推了三天：格子的順序全部換了
    await set({ data: days(5) })
    expect(today()).toEqual(['2026-11-16'])
    window.dispatchEvent(new MouseEvent('mouseup'))
    await flushPromises()
    expect(w.props('selected')).toEqual(['2026-11-10', '2026-11-12'])
    expect(sent('cell-hover').at(-1)).toEqual({ date: '2026-11-12', value: 12 })
  })

  it('OeeChart：正在模擬改善的是哪一台，重新排過還是那一台', async () => {
    const items = ['a', 'b'].map((id, i) => ({ id, name: `SMT-${i + 1}`, plannedTime: 480, losses: { breakdown: 30 + i * 20, setup: 18, minorStops: 20, reducedSpeed: 12, startupRejects: 2, productionRejects: 6 } }))
    await show('OeeChart', { items, width: 700, simulatable: true })
    await w.find('[data-step="breakdown"]').trigger('click')
    expect(w.find('[data-current]').text()).toBe('SMT-1')
    await set({ items: [...items].reverse() })
    expect(w.find('[data-current]').text()).toBe('SMT-1')
  })

  it('GridFacetChart：放大一格再縮回來，別欄放大的範圍還在；那段時間完全沒有資料了才回到全覽', async () => {
    const cell = (site: string, from: number) => ({ site, line: 'L1', layers: [{ type: 'bar', yAxis: 'left', name: '產量', data: [0, 1, 2, 3].map((i) => ({ t: from + i, v: 10 })), xValue: (d: { t: number }) => d.t, yValue: (d: { v: number }) => d.v }] })
    await show('GridFacetChart', { data: [cell('A', 1), cell('B', 1)], xFacetVar: 'site', yFacetVar: 'line', width: 800, height: 400, autoResize: false, xScaleType: 'linear', syncMode: 'col', expandable: true })
    const ranges = () => w.findAllComponents({ name: 'DualAxisComboChart' }).map((c) => c.props('xDomain') as [number, number] | null)
    w.findAllComponents({ name: 'DualAxisComboChart' })[0].vm.$emit('selection-change', { xDomain: [2, 3], yLeftDomain: null, yRightDomain: null, mode: 'x' })
    await flushPromises()
    expect(ranges()[0]).toEqual([2, 3])
    const full = ranges()[1]
    await w.findAll('[data-expand]')[1].trigger('click')
    expect(ranges(), '只剩一格').toHaveLength(1)
    await w.find('[data-facet-back]').trigger('click')
    await flushPromises()
    expect(ranges()).toEqual([[2, 3], full])
    await set({ data: [cell('B', 2), cell('A', 2)] })
    expect(ranges()[0]).toEqual([2, 3])
    await set({ data: [cell('A', 10), cell('B', 10)] })
    expect(ranges()[0]).not.toEqual([2, 3])
    expect(sent('zoom-reset')).toHaveLength(1)
  })
})

describe('放大到某一層', () => {
  const tree = (name: string, ...children: unknown[]) => ({ name, children })
  const leaf = (name: string, value: number) => ({ name, value })
  const FULL = tree('全廠', tree('SMT', tree('L1', leaf('馬達', 20), leaf('氣壓', 10)), leaf('L2', 10)), leaf('組裝', 50))
  const NO_L1 = tree('全廠', tree('SMT', leaf('L2', 12)), leaf('組裝', 50))

  it.each([['IcicleChart', 'focusPath'], ['CirclePackChart', 'focusPath'], ['SunburstChart', 'path'], ['TreemapChart', 'path']])('%s：那一層不在了退到上一層，不是最外層；資料回來時還在', async (name, prop) => {
    await show(name, { data: FULL, [prop]: ['SMT', 'L1'], duration: 0 })
    const path = () => w.findAll('nav li, nav [data-crumb]').map((li) => li.text().replace('chevron_right', ''))
    expect(path()).toEqual(['全廠', 'SMT', 'L1'])
    await set({ data: NO_L1 })
    expect(path()).toEqual(['全廠', 'SMT'])
    await set({ data: tree('全廠') })
    await set({ data: FULL })
    expect(path()).toEqual(['全廠', 'SMT', 'L1'])
  })
})

describe('鍵盤打開的提示框：順序換了跟著那一項走', () => {
  const place = () => tip().attributes('style')!
  const parts = rows({ 錫橋: 50, 空焊: 30, 偏移: 20 })
  const named = { labelField: 'label', valueField: 'value' }
  const answers = [['錫橋', 10, 90], ['空焊', 40, 60], ['偏移', 70, 30]].map(([label, no, yes]) => ({ label, counts: [no, yes] }))
  it.each<[string, Record<string, unknown>, unknown[]]>([
    ['WaffleChart', { sort: 'none' }, parts],
    ['PolarAreaChart', { sort: 'none' }, parts],
    ['PieChart', { sort: 'none', innerRadiusRatio: 0, ...named }, parts],
    ['HorizontalBarChart', { sort: 'none', ...named }, parts],
    ['DivergingBarChart', { sort: 'none', levels: ['不同意', '同意'] }, answers],
  ])('%s', async (name, props, data) => {
    await show(name, { data, ...props })
    w.element.querySelector<HTMLElement>('[tabindex="0"]')!.focus()
    await flushPromises()
    if (!tip().exists()) await key('[tabindex="0"]', 'Home')
    const [before, name0] = [place(), ['錫橋', '空焊', '偏移'].find((n) => tip().text().includes(n))]
    expect(name0).toBeDefined()
    await set({ data: [...data].reverse() })
    expect(tip().text()).toContain(name0)
    expect(place()).not.toBe(before)
  })
})

describe('DualAxisComboChart', () => {
  const layer = { type: 'bar', yAxis: 'left', name: '產量', data: [1, 2, 3, 4].map((t) => ({ t, v: t * 10 })), xValue: (d: { t: number }) => d.t, yValue: (d: { v: number }) => d.v }
  const base = { layers: [layer], xScaleType: 'linear', width: 720, height: 400, animationDuration: 0 }
  const brush = async (from: number, to: number) => {
    await dragOn(w.find('.brush-layer .overlay').element, [from, 40], [to, 40])
    await flushPromises()
  }

  it('放大到只剩一根長條，寬度照原本的間距；全部只有一筆時才是固定的寬度', async () => {
    await show('DualAxisComboChart', base)
    const widths = () => w.findAll('rect.bar').map((r) => Number(r.attributes('width')))
    expect(widths()).toEqual([48, 48, 48, 48])
    await brush(120, 260)
    // 🔧 原本變成 24
    expect(widths()).toEqual([48])
    await set({ layers: [{ ...layer, data: [{ t: 2, v: 5 }] }] })
    expect(widths()).toEqual([24])
  })

  it('座標軸的拖曳層一直在刻度上面：放大、更新後，新的刻度文字上也拖得動', async () => {
    await show('DualAxisComboChart', { ...base, enableAxisDrag: true })
    const last = (axis: string) => w.find(axis).element.lastElementChild!.getAttribute('class')
    const axes = ['.x-axis', '.y-axis-left']
    expect(axes.map(last)).toEqual(Array(2).fill('axis-drag-overlay'))
    await brush(80, 400)
    expect(axes.map(last), '放大').toEqual(Array(2).fill('axis-drag-overlay'))
    await set({ layers: [{ ...layer, data: [1, 2, 3, 4, 5, 6].map((t) => ({ t, v: t * 30 })) }] })
    expect(axes.map(last), '更新').toEqual(Array(2).fill('axis-drag-overlay'))
  })
})

describe('RadarChart', () => {
  it('滑到點上、鍵盤移動、那一軸不見了：axis-hover 都有通知，離開時是 null', async () => {
    const axes = ['品質', '交期', '成本'].map((label) => ({ key: label, label, max: 100 }))
    const series = [{ name: '甲', values: { 品質: 92, 交期: 96, 成本: 70 } }, { name: '乙', values: { 品質: 78, 交期: 80, 成本: 90 } }]
    await show('RadarChart', { axes, series })
    const names = () => sent('axis-hover').map((e) => (e as { axis: { label: string } } | null)?.axis?.label ?? (e as { label?: string } | null)?.label ?? null)
    await w.find('[data-point]').trigger('mouseenter')
    expect(names()).toEqual(['品質'])
    await set({ axes: axes.slice(1), series })
    expect(names()).toEqual(['品質', null])
  })
})
