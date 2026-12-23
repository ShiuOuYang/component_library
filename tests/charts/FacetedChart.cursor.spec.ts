import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import FacetedChart from '@/components/library/charts/FacetedChart.vue'
import DualAxisComboChart from '@/components/library/charts/DualAxisComboChart.vue'
import type { VerticalFacet } from '@/components/library/charts/FacetedChart.vue'
import type { ChartDatum, ChartLayer } from '@/components/library/charts/types/chart.types'
import {
  facetBeforeAfter,
  facetSeries,
  facetSeriesStat,
  facetValueAt,
  facetXKeys,
  roundLike,
  sharedXDomain,
  zoomedYDomain,
} from '@/components/library/charts/composables/faceChart/facetCursor'

interface Row extends ChartDatum {
  t: number
  v: number
}
const rows = (vs: (number | null)[], start = 1): Row[] => vs.map((v, i) => ({ t: start + i, v: v as number }))
const layer = (type: 'line' | 'bar', name: string, data: Row[], over: Partial<ChartLayer> = {}): ChartLayer =>
  ({ type, name, yAxis: 'left', data, xValue: (d: ChartDatum) => (d as Row).t, yValue: (d: ChartDatum) => (d as Row).v, ...over }) as ChartLayer

// 1–10：前 5 天穩定、第 6 天起升高；第 9 天是另一個事件
const OUT = [100, 102, 98, 101, 99, 60, 62, 58, 100, 104]
const BAD = [5, 4, 6, 5, 5, 20, 22, 18, 5, 4]
const FACETS: VerticalFacet[] = [
  { id: 'out', title: '產量', layers: [layer('line', '產量', rows(OUT))] },
  { id: 'bad', title: '不良', layers: [layer('line', '不良', rows(BAD))], yLeftAxisFormat: (v: unknown) => `${v}%` },
]
const EVENTS = [
  { x: 6, label: '換刀' },
  { x: 9, label: '校正' },
]

async function mountFaceted(props: Record<string, unknown> = {}) {
  const wrapper = mount(FacetedChart, {
    props: {
      facets: FACETS,
      width: 640,
      totalHeight: 500,
      xScaleType: 'linear',
      margin: { top: 40, right: 20, bottom: 40, left: 20 },
      xAxisFormat: (v: unknown) => `D${v}`,
      ...props,
    },
    attachTo: document.body,
  })
  await nextTick()
  await nextTick()
  return wrapper
}
type W = Awaited<ReturnType<typeof mountFaceted>>
const charts = (w: W) => w.findAllComponents(DualAxisComboChart)
const reads = (w: W) => w.findAll('[data-readout]').map((r) => r.text().replace(/\s+/g, ''))
/** 繪圖區 20–620（600px），資料 1–10 → 每單位 600/9 */
const xOf = (v: number) => 20 + ((v - 1) / 9) * 600
const hover = (w: W, v: number) => w.find('.faceted-chart').trigger('mousemove', { clientX: xOf(v), clientY: 200 })
const click = async (w: W, v: number, init: Record<string, unknown> = {}) => {
  await w.find('.faceted-chart').trigger('mousedown', { clientX: xOf(v), clientY: 200 })
  await w.find('.faceted-chart').trigger('click', { clientX: xOf(v), clientY: 200, ...init })
}
const key = (w: W, k: string) => w.find('.faceted-chart').trigger('keydown', { key: k })
const live = (w: W) => w.find('[data-live]').text()

describe('FacetedChart 讀數的寫法', () => {
  it('沒給格式時：大數寫完整，很小的數不會變成 0', async () => {
    const w = await mountFaceted({ readout: true, facets: [{ id: 'a', layers: [layer('line', '件數', rows([1234567, 1, 2]))] }, { id: 'b', layers: [layer('line', '漏率', rows([0.0000123, 1e-6, 2e-6]))] }] })
    await hover(w, 1)
    expect(reads(w).join()).toContain('1,234,567')
    expect(reads(w).join()).toContain('0.0000123')
    w.unmount()
  })
})

describe('FacetedChart 差值的寫法', () => {
  it('小數位數跟著兩個讀數，畫面上的數字才對得起來', async () => {
    const w = await mountFaceted({ readout: true, pinnable: true, facets: [{ id: 'a', layers: [layer('line', '良率', rows([97.25, 97.5, 98.375]))] }] })
    const at = (v: number) => ({ clientX: 20 + ((v - 1) / 2) * 600, clientY: 200 })
    await w.find('.faceted-chart').trigger('mousedown', at(1))
    await w.find('.faceted-chart').trigger('click', at(1))
    await w.find('.faceted-chart').trigger('mousemove', at(3))
    expect(reads(w).join()).toContain('98.375(+1.125)')
    w.unmount()
  })
})

describe('FacetedChart 共用的 X 軸', () => {
  it('分面的資料範圍不同時用聯集，同一個 X 才會在同一個位置', async () => {
    const w = await mountFaceted({ facets: [FACETS[0], { id: 'b', layers: [layer('line', 'b', rows([1, 2, 3], 8))] }, { id: 'c', layers: [layer('line', 'c', rows([1, 2, 3], 9))] }] })
    expect(charts(w).map((c) => c.props('xDomain'))).toEqual([[1, 11], [1, 11], [1, 11]])
    w.unmount()
  })

  it('只有其中一格是長條（兩端多半格）時，折線那一格也用一樣的範圍', async () => {
    const w = await mountFaceted({ facets: [{ id: 'a', layers: [layer('bar', 'a', rows(OUT))] }, FACETS[1]] })
    expect(charts(w).map((c) => c.props('xDomain'))).toEqual([[0.5, 10.5], [0.5, 10.5]])
    w.unmount()
  })

  it('每一格都一樣時交給各圖自己算；指定的 xDomain 會傳給每一格', async () => {
    const w = await mountFaceted()
    expect(charts(w)[0].props('xDomain')).toBeNull()
    await w.setProps({ xDomain: [0, 20] })
    expect(charts(w).map((c) => c.props('xDomain'))).toEqual([[0, 20], [0, 20]])
    w.unmount()
  })

  it('類別軸依出現順序聯集', () => {
    const cat = (cs: string[]) => [layer('bar', 'x', cs.map((c) => ({ t: c, v: 1 })) as unknown as Row[], { xValue: (d: ChartDatum) => String(d.t) })]
    expect(sharedXDomain([cat(['A', 'B']), cat(['B', 'C'])], 'band')).toEqual(['A', 'B', 'C'])
    expect(sharedXDomain([cat(['A', 'B']), cat(['A', 'B'])], 'band')).toBeNull()
  })

  it('框選縮放時每一格的 Y 軸都依範圍內的資料重算；自己指定範圍的不動', async () => {
    const w = await mountFaceted({ facets: [{ ...FACETS[0], yLeftDomain: [0, 200] }, FACETS[1]] })
    charts(w)[0].vm.$emit('selection-change', { xDomain: [1, 5] })
    await nextTick()
    expect(charts(w).map((c) => c.props('xDomain'))).toEqual([[1, 5], [1, 5]])
    expect(charts(w)[0].props('yLeftDomain')).toEqual([0, 200])
    expect((charts(w)[1].props('yLeftDomain') as number[]).map((v) => Math.round(v * 100) / 100)).toEqual([0, 6.6])
    expect(w.emitted('update:zoom')).toEqual([[[1, 5]]])
    w.unmount()
  })

  it('範圍內的最大值：堆疊取合計，沒有正值時不改', () => {
    const stack = { type: 'stacked-bar', yAxis: 'right', data: [{ t: 1, a: 3, b: 4 }, { t: 2, a: 30, b: 40 }], xValue: (d: ChartDatum) => d.t, stackKeys: ['a', 'b'] } as unknown as ChartLayer
    expect(zoomedYDomain([stack], 'right', [0, 1], 'linear')![1]).toBeCloseTo(7.7)
    expect(zoomedYDomain([stack], 'left', [0, 1], 'linear')).toBeNull()
    expect(zoomedYDomain([stack], 'right', [5, 6], 'linear')).toBeNull()
  })
})

describe('FacetedChart 同步讀數', () => {
  it('滑過時每一格寫出那一天的值，不換子圖的 props（不重畫）', async () => {
    const w = await mountFaceted({ readout: true })
    const before = charts(w).map((c) => [c.props('margin'), c.props('layers'), c.props('triggerLines'), c.props('yLeftDomain')])
    await hover(w, 6.2)
    expect(reads(w)).toEqual(['產量60', '不良20%'])
    expect(w.find('.crosshair-label').text()).toBe('D6')
    charts(w).forEach((c, i) => {
      expect(c.props('margin')).toBe(before[i][0])
      expect(c.props('layers')).toBe(before[i][1])
      expect(c.props('triggerLines')).toBe(before[i][2])
      expect(c.props('yLeftDomain')).toBe(before[i][3])
    })
    await w.find('.faceted-chart').trigger('mouseleave')
    expect(reads(w)).toEqual([])
    w.unmount()
  })

  it('某一格那天沒有資料時寫「—」，不拿隔壁的充數', async () => {
    const gap = rows([5, 4, null, 5, 5, 20, 22, 18, 5, 4]).filter((r) => r.t !== 7)
    const w = await mountFaceted({ readout: true, facets: [FACETS[0], { ...FACETS[1], layers: [layer('line', '不良', gap)] }] })
    await hover(w, 7)
    expect(reads(w)).toEqual(['產量62', '不良—'])
    await hover(w, 3)
    expect(reads(w)).toEqual(['產量98', '不良—'])
    w.unmount()
  })

  it('鍵盤逐點移動、Enter 釘選，別處顯示與釘選的差；Esc 依序取消', async () => {
    const w = await mountFaceted({ readout: true, pinnable: true })
    expect(w.find('.faceted-chart').attributes('tabindex')).toBe('0')
    await key(w, 'ArrowRight')
    await key(w, 'Enter')
    expect(w.emitted('update:pinned')).toEqual([[1]])
    await key(w, 'End')
    expect(reads(w)).toEqual(['產量104(+4)', '不良4%(−1%)'])
    expect(live(w)).toBe('D10：產量 104 (+4)、不良 4% (−1%)')
    await key(w, 'Escape')
    expect(reads(w)).toEqual(['產量100', '不良5%'])
    await key(w, 'Escape')
    expect(w.emitted('update:pinned')).toEqual([[1], [null]])
    expect(w.find('[data-pinned]').exists()).toBe(false)
    w.unmount()
  })

  it('點一下釘選；拖曳後的 click 不算；觸控點別處是比較', async () => {
    const w = await mountFaceted({ pinnable: true })
    await w.find('.faceted-chart').trigger('mousedown', { clientX: xOf(2), clientY: 200 })
    await w.find('.faceted-chart').trigger('click', { clientX: xOf(5), clientY: 200 })
    expect(w.emitted('update:pinned')).toBeUndefined()
    await click(w, 6)
    expect(w.emitted('update:pinned')).toEqual([[6]])
    const root = w.find('.faceted-chart').element
    root.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: xOf(9), clientY: 200 }))
    const tap = new MouseEvent('click', { bubbles: true, clientX: xOf(9), clientY: 200 })
    Object.defineProperty(tap, 'pointerType', { value: 'touch' })
    root.dispatchEvent(tap)
    await nextTick()
    expect(w.emitted('update:pinned')).toHaveLength(1)
    expect(reads(w)).toEqual(['產量100(+40)', '不良5%(−15%)'])
    await w.find('[data-unpin]').trigger('click')
    expect(w.emitted('update:pinned')).toEqual([[6], [null]])
    w.unmount()
  })

  it('時間軸：接受 ISO 字串，回傳 Date', async () => {
    const day = (i: number) => new Date(2026, 0, i)
    const data = [1, 2, 3].map((i) => ({ t: day(i), v: i * 10 })) as unknown as Row[]
    const w = await mountFaceted({ xScaleType: 'time', xAxisFormat: (d: unknown) => `${(d as Date).getDate()}日`, facets: [{ id: 'a', layers: [layer('line', 'A', data)] }], pinnable: true, pinned: day(2).toISOString() })
    expect(reads(w)).toEqual(['A20'])
    await key(w, 'End')
    await key(w, 'Enter')
    expect(w.emitted('update:pinned')![0][0]).toEqual(day(3))
    w.unmount()
  })

  it('只有一條又沒取名時，用分面標題當名稱', async () => {
    const w = await mountFaceted({ stat: 'last', facets: [{ ...FACETS[0], layers: [layer('line', '', rows(OUT))] }, { ...FACETS[1], layers: [layer('line', '', rows(BAD)), layer('bar', '', rows(BAD))] }] })
    expect(reads(w)).toEqual(['最後產量104', '最後折線4%長條4%'])
    w.unmount()
  })

  it('關掉 syncBrush 時不提供讀數', async () => {
    const w = await mountFaceted({ readout: true, syncBrush: false })
    await hover(w, 6)
    expect(reads(w)).toEqual([])
    expect(w.find('.faceted-chart').attributes('tabindex')).toBeUndefined()
    w.unmount()
  })
})

describe('FacetedChart 範圍摘要與縮放', () => {
  it('stat 寫出目前範圍的摘要，縮放後重算', async () => {
    const w = await mountFaceted({ stat: 'mean' })
    expect(reads(w)).toEqual(['平均產量88.4', '平均不良9.4%'])
    await w.setProps({ zoom: [1, 5] })
    expect(reads(w)).toEqual(['平均產量100', '平均不良5%'])
    await w.setProps({ stat: 'max', zoom: null })
    expect(reads(w)).toEqual(['最大產量104', '最大不良22%'])
    w.unmount()
  })

  it('v-model:zoom 比內容：每次傳新陣列也不會換子圖的範圍', async () => {
    const w = await mountFaceted({ zoom: [2, 4] })
    const first = charts(w)[0].props('xDomain')
    await w.setProps({ zoom: [2, 4] })
    expect(charts(w)[0].props('xDomain')).toBe(first)
    await w.find('.reset-zoom-btn, .global-reset, [class*=reset]').trigger('click')
    expect(w.emitted('update:zoom')).toEqual([[null]])
    expect(w.emitted('zoom-reset')).toHaveLength(1)
    w.unmount()
  })
})

describe('FacetedChart 事件', () => {
  it('點標籤比較前後的平均；事件當下算在之後，遇到下一個事件就停', async () => {
    const w = await mountFaceted({ events: EVENTS })
    expect(w.findAll('[data-event]').map((b) => b.attributes('aria-label'))).toEqual(['D6：換刀，比較前後', 'D9：校正，比較前後'])
    await w.find('[data-event="0"]').trigger('click')
    expect(w.emitted('update:selectedEvent')).toEqual([[0]])
    expect(reads(w)).toEqual(['產量前100→後60(−40)', '不良前5%→後20%(+15%)'])
    expect(w.find('[data-event-before]').exists() && w.find('[data-event-after]').exists()).toBe(true)
    const vm = w.vm as unknown as { eventSummary: (k: number) => unknown[] }
    expect(vm.eventSummary(1)).toEqual([
      { facetId: 'out', label: '產量', before: 60, after: 102, diff: 42 },
      { facetId: 'bad', label: '不良', before: 20, after: 4.5, diff: -15.5 },
    ])
    await w.find('[data-event="0"]').trigger('click')
    expect(w.emitted('update:selectedEvent')).toEqual([[0], [null]])
    w.unmount()
  })

  it('n / p 切換事件；縮放中時平移過去，倍率不變', async () => {
    const w = await mountFaceted({ events: EVENTS, zoom: [1, 4] })
    expect(w.findAll('[data-event]')).toHaveLength(0)
    await key(w, 'n')
    expect(w.emitted('update:selectedEvent')).toEqual([[0]])
    expect(w.emitted('update:zoom')).toEqual([[[4.5, 7.5]]])
    expect(live(w)).toContain('換刀：產量 前 100 → 後 60 (−40)')
    await key(w, 'p')
    // 9 → 靠右時停在資料的尾端
    expect(w.emitted('update:zoom')![1]).toEqual([[7, 10]])
    w.unmount()
  })

  it('釘選與選取事件二選一', async () => {
    const w = await mountFaceted({ events: EVENTS, pinnable: true })
    await click(w, 3)
    await w.find('[data-event="1"]').trigger('click')
    expect(w.emitted('update:pinned')).toEqual([[3], [null]])
    await click(w, 4)
    expect(w.emitted('update:selectedEvent')).toEqual([[1], [null]])
    w.unmount()
  })

  it('標籤太擠時只留圓點，名稱還在', async () => {
    const w = await mountFaceted({ events: [{ x: 5, label: '第一個很長的事件名稱' }, { x: 5.2, label: '第二個', key: 'b' }] })
    const pills = w.findAll('[data-event]')
    expect(pills.map((p) => p.classes('is-dot'))).toEqual([false, true])
    expect(pills[1].attributes('title')).toBe('D5.2：第二個')
    await pills[1].trigger('click')
    // 選取的那一個優先顯示文字
    expect(w.findAll('[data-event]').map((p) => p.classes('is-dot'))).toEqual([true, false])
    w.unmount()
  })
})

describe('FacetedChart 放大一格', () => {
  it('點標題放大，其他格縮成 80px；再點或 Esc 還原', async () => {
    const w = await mountFaceted({ expandable: true, lastFacetExtraHeight: 0 })
    const heights = () => w.findAll('.facet-item').map((i) => (i.element as HTMLElement).style.height)
    expect(heights()).toEqual([heights()[0], heights()[0]])
    const btn = w.find('[data-expand="bad"]')
    expect(btn.attributes('aria-label')).toBe('放大 不良')
    await btn.trigger('click')
    expect(w.emitted('update:expanded')).toEqual([['bad']])
    expect(heights()[0]).toBe('80px')
    expect(parseFloat(heights()[1])).toBeGreaterThan(300)
    expect(w.find('[data-expand="bad"]').attributes('aria-pressed')).toBe('true')
    await w.find('[data-expand="bad"]').trigger('keydown', { key: 'Escape' })
    expect(w.emitted('update:expanded')).toEqual([['bad'], [null]])
    expect(heights()[0]).toBe(heights()[1])
    w.unmount()
  })
})

describe('分面讀數的計算', () => {
  const s = (ys: (number | null)[], xs?: (number | string)[]) => ({ label: 'a', color: '#000', type: 'line' as const, side: 'left' as const, xs: xs ?? ys.map((_, i) => i + 1), ys: ys.map((y) => (y === null ? NaN : y)) })

  it('堆疊長條每一段各一條；沒排序的資料會排好', () => {
    const stack = { type: 'stacked-bar', data: [{ t: 2, a: 1, b: 2 }, { t: 1, a: 3 }], xValue: (d: ChartDatum) => d.t, stackKeys: ['a', 'b'] } as unknown as ChartLayer
    const out = facetSeries([stack], 'linear')
    expect(out.map((o) => [o.label, o.xs, o.ys])).toEqual([['a', [1, 2], [3, 1]], ['b', [1, 2], [NaN, 2]]])
    expect(facetXKeys([out], null, 'linear')).toEqual([1, 2])
  })

  it('類別軸用完全相同的類別取值', () => {
    expect(facetValueAt(s([5, 6], ['A', 'B']), 'B')).toBe(6)
    expect(facetValueAt(s([5, 6], ['A', 'B']), 'C')).toBeNull()
  })

  it('同一個 X 有好幾筆時取有值的那一筆，不論在前面還是後面', () => {
    expect(facetValueAt(s([1, null, 3, 4], [1, 2, 2, 3]), 2)).toBe(3)
    expect(facetValueAt(s([1, 3, null, 4], [1, 2, 2, 3]), 2)).toBe(3)
    expect(facetValueAt(s([1, null, null, 4], [1, 2, 2, 3]), 2)).toBeNull()
  })

  it('平均值的小數位數跟著資料；整數資料平均不到 100 時多一位', () => {
    expect(roundLike(4594.666, [4594, 4595])).toBe(4595)
    expect(roundLike(12.345, [12, 13])).toBe(12.3)
    expect(roundLike(97.6777, [97.68, 98.1])).toBe(97.68)
    expect(facetSeriesStat(s([1, null, 2]), 'mean')).toBe(1.5)
    // 很小的數不會被捨成 0；相加的浮點雜訊去掉
    expect(facetSeriesStat(s([0.00001, 0.00002]), 'max')).toBe(0.00002)
    expect(facetSeriesStat(s([0.00001, 0.00004]), 'mean')).toBe(0.00003)
    expect(facetSeriesStat(s([0.1, 0.2]), 'sum')).toBe(0.3)
    expect(facetSeriesStat(s([1, 5, null]), 'last')).toBe(5)
    expect(facetSeriesStat(s([null]), 'sum')).toBeNull()
  })

  it('前後各取最近的 n 點，略過沒有值的；類別軸依順序', () => {
    const r = facetBeforeAfter(s([1, 2, null, 4, 10, 20, 30]), 5, 2)
    expect(r).toEqual({ before: 3, after: 15, diff: 12, counts: [2, 2], from: 2, to: 6 })
    expect(facetBeforeAfter(s([1, 2, 3], ['A', 'B', 'C']), 'B', 5)).toMatchObject({ before: 1, after: 2.5, from: 'A', to: 'C' })
    expect(facetBeforeAfter(s([1, 2]), 1)).toMatchObject({ before: null, after: 1.5, diff: null })
  })
})
