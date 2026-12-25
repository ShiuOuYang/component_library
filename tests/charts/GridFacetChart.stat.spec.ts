import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import GridFacetChart from '@/components/library/charts/GridFacetChart.vue'
import DualAxisComboChart from '@/components/library/charts/DualAxisComboChart.vue'
import { facetStat, rankFacetValues } from '@/components/library'
import type { ChartDatum, ChartLayer } from '@/components/library/charts/types/chart.types'

/** 每格摘要、依摘要排列、放大單格 */
const bars = (k: number): ChartLayer => ({
  type: 'bar',
  yAxis: 'left',
  name: '產量',
  color: '#3b82f6',
  data: [10, 30, 20].map((v, i) => ({ t: i + 1, v: v * k })),
  xValue: (d) => Number(d.t),
  yValue: (d) => Number(d.v),
})
const cell = (site: string, line: string, k: number) => ({ site, line, layers: [bars(k)] })
/** 合計：A-L1 60、B-L1 600、A-L2 300、B-L2 120 → 欄平均 A 180、B 360；列平均 L1 330、L2 210 */
const DATA = [cell('A', 'L1', 1), cell('B', 'L1', 10), cell('A', 'L2', 5), cell('B', 'L2', 2)]

let w: ReturnType<typeof mount> | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) =>
  (w = mount(GridFacetChart as never, {
    props: { data: DATA, xFacetVar: 'site', yFacetVar: 'line', width: 800, height: 500, autoResize: false, xScaleType: 'linear', ...props } as never,
    attachTo: document.body,
  }))
const headers = (cls: string) => w!.findAll(`.${cls}`).map((h) => h.text())
const cells = () => w!.findAll('.grid-cell').map((c) => c.attributes('aria-label'))
const charts = () => w!.findAllComponents(DualAxisComboChart)

describe('GridFacetChart：每格摘要與排列', () => {
  it('摘要：右上角寫數字、說明是哪個系列；上方留出空間；格式可自訂', async () => {
    mountIt({ stat: 'sum' })
    expect(w!.findAll('[data-facet-stat]').map((s) => s.text())).toEqual(['60', '600', '300', '120'])
    expect(w!.find('[data-facet-stat]').attributes('title')).toBe('產量合計')
    expect(charts()[0].props('margin')).toMatchObject({ top: 28 })
    await w!.setProps({ stat: 'max', statFormat: (v: number) => `${v} 片` } as never)
    expect(w!.findAll('[data-facet-stat]').map((s) => s.text())).toEqual(['30 片', '300 片', '150 片', '60 片'])
    // 大數寫完整，很小的數不會變成 0
    await w!.setProps({ statFormat: null, data: [cell('A', 'L1', 41152.3), cell('B', 'L1', 0.00001)] } as never)
    expect(w!.findAll('[data-facet-stat]').map((s) => s.text())).toEqual(['1,234,569', '0.0003'])
    await w!.setProps({ stat: null } as never)
    expect(w!.find('[data-facet-stat]').exists()).toBe(false)
    expect(charts()[0].props('margin')).toMatchObject({ top: 5 })
  })

  it('最外側的欄照最長的 Y 刻度留白，每一列一樣寬；裡面的格子不受影響', async () => {
    const margins = () => charts().map((c) => c.props('margin') as { left: number; right: number })
    mountIt()
    expect(margins().map((m) => m.left), '刻度短：照舊 40').toEqual([40, 5, 40, 5])
    // 只有 A-L2 的數字很長，同一欄的 A-L1 也要跟著讓
    await w!.setProps({ data: [cell('A', 'L1', 1), cell('B', 'L1', 10), cell('A', 'L2', 10000), cell('B', 'L2', 2)] } as never)
    const [a1, b1, a2, b2] = margins()
    expect(a1.left).toBeGreaterThanOrEqual('300,000'.length * 12 * 0.6 + 9)
    expect(a2.left).toBe(a1.left)
    expect([b1.left, b2.left, a1.right, b1.right]).toEqual([5, 5, 5, 40])
    // 有給格式就照格式後的文字
    await w!.setProps({ data: DATA.map((d) => ({ ...d, yLeftAxisFormat: (v: number) => `${v} 片／小時` })) } as never)
    expect(margins()[0].left).toBeGreaterThan(80)
    // 右軸的數字很長：最右邊那一欄留寬
    const right = (k: number): ChartLayer => ({ ...bars(k), type: 'line', yAxis: 'right', name: '金額' })
    await w!.setProps({ data: DATA.map((d) => ({ ...d, layers: [...d.layers, right(100000)] })) } as never)
    expect(margins().map((m) => m.left)).toEqual([40, 5, 40, 5])
    expect(margins()[1].right).toBeGreaterThanOrEqual('3,000,000'.length * 12 * 0.6 + 9)
    expect(margins()[0].right).toBe(5)
  })

  it('依摘要排列欄與列（v-model:sort）；框選縮放跟著同一欄', async () => {
    mountIt({ stat: 'sum', sortable: true })
    expect(headers('col-header')).toEqual(['A', 'B'])
    charts()[0].vm.$emit('selection-change', { xDomain: [1, 2] })
    await nextTick()
    expect(w!.find('.reset-button').exists()).toBe(true)
    await w!.find('[data-facet-sort]').setValue('desc')
    expect(w!.emitted('update:sort')).toEqual([['desc']])
    expect(headers('col-header')).toEqual(['B', 'A'])
    expect(headers('row-header')).toEqual(['L1', 'L2'])
    // 原本在第一欄的 A 排到第二欄，放大的還是 A
    expect(charts().map((c) => c.props('xDomain'))).toEqual([[0.5, 3.5], [1, 2], [0.5, 3.5], [1, 2]])
    expect(w!.emitted('zoom-reset')).toBeUndefined()
    expect(w!.find('.reset-button').exists()).toBe(true)
    await w!.setProps({ sort: 'asc' } as never)
    expect(headers('col-header')).toEqual(['A', 'B'])
    expect(headers('row-header')).toEqual(['L2', 'L1'])
    // 沒有摘要就沒有排列的依據
    await w!.setProps({ stat: null } as never)
    expect(w!.find('[data-facet-sort]').exists()).toBe(false)
    expect(headers('row-header')).toEqual(['L1', 'L2'])
  })

  it('共用圖例隱藏堆疊的一段：圖上拿掉那一段，摘要也不算', async () => {
    const layers = (): ChartLayer[] => [
      { type: 'stacked-bar', stackKeys: ['good', 'ng'], yAxis: 'left', data: [{ d: 'Mon', good: 90, ng: 10 }, { d: 'Tue', good: 80, ng: 5 }], xValue: (d) => String(d.d) },
    ]
    mountIt({ data: [{ site: 'A', line: 'L1', layers: layers() }], xScaleType: 'band', sharedLegend: true, stat: 'sum' })
    expect(w!.find('[data-facet-stat]').text()).toBe('185')
    expect(w!.find('[data-facet-stat]').attributes('title')).toBe('合計')
    const chips = w!.findAll('.legend-chip')
    expect(charts()[0].props('yLeftDomain')).toEqual([0, 110])
    await chips[0].trigger('click')
    expect((charts()[0].props('layers') as ChartLayer[])[0].stackKeys).toEqual(['ng'])
    expect(w!.find('[data-facet-stat]').text()).toBe('15')
    // Y 範圍只看顯示中的那一段；全部隱藏時維持原本的
    expect(charts()[0].props('yLeftDomain')).toEqual([0, 11])
    await chips[1].trigger('click')
    expect(charts()[0].props('layers')).toEqual([])
    expect(charts()[0].props('yLeftDomain')).toEqual([0, 110])
    expect(w!.find('[data-facet-stat]').exists()).toBe(false)
  })
})

describe('GridFacetChart：放大單格', () => {
  it('放大、上一格／下一格、Esc 回到全部；焦點跟著走', async () => {
    mountIt({ expandable: true, stat: 'sum' })
    const open = w!.find('[data-expand="A-L2"]')
    expect(open.attributes('aria-label')).toBe('放大 A · L2')
    ;(open.element as HTMLElement).focus()
    await open.trigger('click')
    await nextTick()
    expect(w!.emitted('update:expanded')).toEqual([['A-L2']])
    expect(cells()).toEqual(['A，L2'])
    expect(headers('col-header')).toEqual(['A'])
    expect(charts()[0].props('width')).toBe(720)
    expect(document.activeElement).toBe(w!.find('[data-facet-back]').element)
    expect(w!.find('[aria-live]').text()).toBe('A · L2：產量合計 300')
    await w!.find('[data-facet-next]').trigger('click')
    expect(cells()).toEqual(['B，L2'])
    await w!.find('[data-facet-next]').trigger('click')
    expect(cells()).toEqual(['A，L1'])
    await w!.find('[data-facet-prev]').trigger('click')
    expect(cells()).toEqual(['B，L2'])
    ;(w!.find('[data-facet-back]').element as HTMLElement).focus()
    await w!.find('[data-facet-back]').trigger('keydown', { key: 'Escape' })
    await nextTick()
    expect(cells()).toHaveLength(4)
    expect(w!.emitted('update:expanded')!.map((e) => e[0])).toEqual(['A-L2', 'B-L2', 'A-L1', 'B-L2', null])
    expect(document.activeElement).toBe(w!.find('[data-expand="B-L2"]').element)
  })

  it('scales=fixed 時放大仍用共用範圍；expanded 屬性、找不到的格不放大', async () => {
    mountIt({ expandable: true, scales: 'fixed', expanded: 'A-L1' })
    expect(cells()).toEqual(['A，L1'])
    expect(charts()[0].props('yLeftDomain')).toEqual([0, 330])
    await w!.setProps({ scales: 'free' } as never)
    expect(charts()[0].props('yLeftDomain')).toEqual([0, 33])
    await w!.setProps({ expanded: '沒有這格' } as never)
    expect(cells()).toHaveLength(4)
    const api = w!.vm as unknown as { setExpanded: (id: string | null) => void; stats: () => unknown[] }
    api.setExpanded('Z-9')
    expect(w!.emitted('update:expanded')).toBeUndefined()
    expect(api.stats()[0]).toEqual({ x: 'A', y: 'L1', value: null })
  })
})

describe('分面摘要的計算', () => {
  const rows: ChartDatum[] = [{ v: 4, y: 90 }, { v: null, y: 80 }, { v: 8, y: 100 }]
  const layers: ChartLayer[] = [
    { type: 'bar', name: '產量', data: rows, xValue: () => 0, yValue: (d) => d.v as number },
    { type: 'line', legend: { label: '良率' }, data: rows, xValue: () => 0, yValue: (d) => d.y as number },
  ]
  it('facetStat：第一個圖層或指定的系列；缺值不算；沒有值時 null', () => {
    expect(facetStat(layers, 'sum')?.value).toBe(12)
    expect(facetStat(layers, 'mean')?.value).toBe(6)
    expect(facetStat(layers, 'min')?.value).toBe(4)
    expect(facetStat(layers, 'last')?.value).toBe(8)
    expect(facetStat(layers, 'mean', '良率')?.value).toBe(90)
    expect(facetStat(layers, 'mean', '沒有')).toBeNull()
    expect(facetStat(undefined, 'sum')).toBeNull()
    const stacked: ChartLayer[] = [{ type: 'stacked-bar', stackKeys: ['a', 'b'], data: [{ a: 1, b: 2 }, { a: 3, b: 4 }], xValue: () => 0 }]
    expect(facetStat(stacked, 'max')?.value).toBe(7)
    expect(facetStat(stacked, 'max', 'a')?.value).toBe(3)
  })
  it('rankFacetValues：好幾格取平均；沒有摘要的排最後；一樣時維持原順序', () => {
    const cs = [{ key: 'a', stat: 1 }, { key: 'b', stat: 5 }, { key: 'b', stat: 1 }, { key: 'c', stat: 3 }, { key: 'd', stat: null }]
    expect(rankFacetValues(['d', 'a', 'b', 'c'], cs, 'desc')).toEqual(['b', 'c', 'a', 'd'])
    expect(rankFacetValues(['d', 'a', 'b', 'c'], cs, 'asc')).toEqual(['a', 'b', 'c', 'd'])
  })

  it('autoResize 的最小尺寸依欄列數：欄列少、放大成一格時不必撐到 600 × 400', async () => {
    // 外框只管最小高度；寬度不夠時格子維持最小寬度，在框裡左右捲
    const min = () => [w!.find<HTMLElement>('.gf-scroller > div').element.style.width, (w!.element as HTMLElement).style.minHeight]
    mountIt({ autoResize: true, width: 200, headerWidth: 80, headerHeight: 40, expandable: true })
    expect(min()).toEqual(['400px', '260px'])
    await w!.setProps({ expanded: 'A-L1' } as never)
    expect(min()).toEqual(['240px', '186px'])
    w!.unmount()
    mountIt({ autoResize: true, width: 200, data: ['A', 'B', 'C', 'D', 'E'].flatMap((s) => ['L1', 'L2', 'L3', 'L4'].map((l) => cell(s, l, 1))) })
    expect(min()).toEqual(['600px', '400px'])
    w!.unmount()
    mountIt()
    expect(min()[1]).toBe('')
  })

  it('格子裡不畫圖例（放不下，只會露出上半截）；圖層明確設 legend.show 時，下緣夠寬的那一列照畫', async () => {
    const line = { value: 25, label: '目標', color: '#ef4444' }
    const legends = (cell = 0) => charts()[cell].findAll('.legend-item').map((l) => l.text())
    mountIt({ data: DATA.map((d) => ({ ...d, triggerLines: [line] })) })
    await nextTick()
    expect(legends()).toEqual([])
    w!.unmount()
    mountIt({ data: DATA.map((d) => ({ ...d, layers: d.layers.map((l) => ({ ...l, legend: { show: true } })), triggerLines: [{ ...line, showInLegend: true }] })) })
    await nextTick()
    expect(legends(2), '最後一列').toEqual(['產量', '目標'])
    // 🔧 上面幾列的下緣只有 5px：原本整個畫在圖外，看不到，鍵盤 Tab 卻會停在上面
    expect(legends(0)).toEqual([])
  })
})
