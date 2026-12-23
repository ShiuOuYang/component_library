import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptKpiCard from '@/components/library/charts/ChptKpiCard.vue'
import { mountSample } from './mountSample'

/** 各圖表寫出來的數字、照數字長短留的位置（跨圖表的檢查在 numberSizes.spec.ts） */
let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})
const show = async (name: string, props: Record<string, unknown> = {}) => (wrapper = await mountSample(name, props))
const texts = (w: VueWrapper, selector: string) => w.findAll(selector).map((e) => e.text())

describe('數字照實寫', () => {
  it('件數的刻度只有整數：直方圖、交集圖、累積流量圖', async () => {
    const hist = await show('HistogramChart', { series: [{ name: '甲', values: [1, 2, 2, 5] }], binWidth: 1 })
    expect(texts(hist, 'svg text[text-anchor="end"]')).toEqual(['0', '1', '2', '筆數'])
    hist.unmount()
    const sets = await show('UpSetChart')
    expect(texts(sets, 'svg text')).not.toContain('0.5')
    sets.unmount()
    const flow = (count: number) => ({ stages: ['待辦'], data: ['2026-03-02', '2026-03-03'].map((date) => ({ date, counts: { 待辦: count } })) })
    const cfd = await show('CumulativeFlowChart', flow(2))
    expect(texts(cfd, 'svg text[text-anchor="end"]')).toEqual(['0', '1', '2'])
    // 不是件數（例如公噸）時照樣標小數
    await cfd.setProps(flow(1.2))
    expect(texts(cfd, 'svg text[text-anchor="end"]')).toContain('0.2')
  })

  it('整數部分一位都不少：指標樹、堆疊面積圖的每期平均', async () => {
    const metric = (id: string, value: number) => ({ id, label: id, value })
    const tree = await show('MetricTreeChart', { data: { id: '營收', label: '營收', op: '×', children: [metric('出貨量', 9123), metric('單價', 1000.05)] } })
    expect(tree.text()).toContain('9,123,456')
    tree.unmount()
    const area = await show('StackedAreaChart', { data: [1, 2, 3, 4].map((m) => ({ m: `${m}月`, a: 12345 + m })), rangeSelectable: true, range: ['1月', '3月'] })
    expect(area.find('[data-range-text]').text()).toMatch(/平均 12,347，其他期平均 12,349/)
  })

  it('小於 1 的寫得出來：馬賽克圖的工時、設備稼動的損失；沒有損失是 0，不是 −0', async () => {
    const mekko = await show('MarimekkoChart', { data: [['L1', '錫橋', 1.5], ['L1', '空焊', 0.25], ['L2', '錫橋', 3]].map(([x, y, value]) => ({ x, y, value })) })
    expect(texts(mekko, 'table td').join(' | ')).toMatch(/^1\.5.* \| 0\.25.* \| 1\.75 \| 3/)
    mekko.unmount()
    const oee = await show('OeeChart', { items: [{ id: 'a', name: 'A', plannedTime: 480, losses: { breakdown: 30, setup: 0, minorStops: 0, reducedSpeed: 0, startupRejects: 0, productionRejects: 0.04 } }] })
    const cells = texts(oee, 'table td')
    expect(cells).toEqual(expect.arrayContaining(['480', '−30', '0', '−0.04']))
    expect(cells).not.toContain('−0')
  })

  it('很小的模型參數寫成 9.33×10⁻⁵，其他照一般寫', async () => {
    const lambda = (w: VueWrapper) => texts(w, 'table td')[2]
    const growth = await show('ReliabilityGrowthChart')
    expect(lambda(growth)).toBe('0.299')
    // 越壞越快（β 約 3）：λ 很小
    await growth.setProps({ failures: Array.from({ length: 12 }, (_, i) => 1000 * ((i + 0.5) / 12) ** (1 / 3)), endTime: 1000 })
    expect(lambda(growth)).toMatch(/^\d(\.\d{1,2})?×10⁻[⁰¹²³⁴⁵⁶⁷⁸⁹]+$/)
  })
})

describe('讀值、模擬、指標卡也照實寫', () => {
  it('累積分布圖吸附到資料點時是原本的值，算出來的比例才包含那一點', async () => {
    const w = await show('EcdfChart', { data: [10.1234321, 10.5, 11, 12].map((v) => ({ v })), groupField: undefined, width: 640 })
    const hit = w.find('[data-hit]').element
    for (let x = 30; x < 200 && !w.emitted('value-hover')?.some(([v]) => v === 10.1234321); x += 5) {
      hit.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: x, clientY: 100 }))
    }
    await nextTick()
    expect(w.emitted('value-hover')!.pop()).toEqual([10.1234321])
    expect(w.find('[data-tooltip]').text()).toContain('25%')
  })

  it('指標樹的模擬：輸入框是完整的數字，加 5% 也不捨掉個位', async () => {
    const w = await show('MetricTreeChart', { data: { id: 'rev', label: '營收', value: 9123456 }, selected: 'rev' })
    expect((w.find('[data-sim-input]').element as HTMLInputElement).value).toBe('9123456')
    await w.find('[data-sim-step="0.05"]').trigger('click')
    expect(w.emitted('update:overrides')!.pop()).toEqual([{ rev: 9579629 }])
  })

  it('地平線圖：大數寫完整；彼此很接近時多留小數', async () => {
    const series = (v: number) => [{ name: '一區', baseline: 10000, data: [0, 1, 2].map((t) => ({ t, v })) }]
    const w = await show('HorizonChart', { series: series(12345), showValues: true })
    expect(w.text()).toContain('12,345')
    await w.setProps({ series: series(10000.0123) })
    expect(w.text()).toContain('10,000.0123')
  })

  it('指標卡的目標、比較：很小的數不會變成 0；差值與寫出來的數字對得起來', () => {
    const card = (props: Record<string, unknown>) => (wrapper = mount(ChptKpiCard, { props: { title: '不良率', ...props } })).text()
    expect(card({ value: 0.0002, target: 0.00012 })).toContain('0.00012')
    expect(card({ value: 1.2399, comparisons: [{ key: 'm', label: '上月', value: 1.2345 }], comparison: 'm' })).toContain('1.235 → 1.24（+0.005）')
  })
})

describe('資料都是整數（件數）時只標整數，有小數時照樣標小數', () => {
  /** 每張圖一兩件的資料；乘上 k 變成有小數的 */
  const FEW: Record<string, (k: number) => Record<string, unknown>> = {
    ParetoChart: (k) => ({ paretoInputData: [{ name: '甲', count: 2 * k }, { name: '乙', count: k }] }),
    EnterprisePareto: (k) => ({ data: [{ category: '甲', value: 2 * k }, { category: '乙', value: k }] }),
    DivergingBarChart: (k) => ({ mode: 'count', data: [{ label: '甲', counts: [k, 0, k] }] }),
    StackedBarChart: (k) => ({ data: [{ category: '甲', a: k, b: 0 }, { category: '乙', a: 0, b: k }], categoryField: 'category', series: undefined }),
    StackedAreaChart: (k) => ({ data: [{ x: '甲', a: k, b: 0 }, { x: '乙', a: k, b: k }], xField: 'x', series: undefined }),
    HorizontalBarChart: (k) => ({ data: [{ label: '甲', value: k }, { label: '乙', value: 2 * k }], showAxis: true }),
    TimeSeriesChart: (k) => ({ mode: 'line', series: [{ name: '甲', data: [0, 2 * k, k].map((y, x) => ({ x: x * k, y })) }] }),
    WaterfallChart: (k) => ({ data: [{ label: '甲', value: 2 * k }, { label: '乙', value: -k }] }),
    DumbbellChart: (k) => ({ data: [{ label: '甲', before: 0, after: 2 * k }, { label: '乙', before: k, after: null }] }),
    DotPlotChart: (k) => ({ data: [{ category: '甲', a: 0, b: 2 * k }], categoryField: 'category', series: [{ key: 'a' }, { key: 'b' }], reference: null }),
    CyclePlotChart: (k) => ({ data: ['甲', '乙'].flatMap((c) => ['一', '二'].map((o, i) => ({ c, o, v: (i + 1) * k }))), cycleField: 'c', orderField: 'o', valueField: 'v', reference: null }),
    VariwideChart: (k) => ({ data: [{ p: '甲', r: k, q: 3 }, { p: '乙', r: 2 * k, q: 1 }] }),
    BumpChart: (k) => ({ display: 'value', periods: ['一', '二'], series: [{ name: '甲', values: [k, 2 * k] }, { name: '乙', values: [2 * k, null] }] }),
    CumulativeFlowChart: (k) => ({ stages: ['待辦'], data: ['2026-03-02', '2026-03-03'].map((date) => ({ date, counts: { 待辦: 2 * k } })) }),
    DualAxisComboChart: (k) => ({ xScaleType: 'band', layers: [{ type: 'bar', data: [{ x: '甲', y: k }, { x: '乙', y: 2 * k }], xValue: (d: { x: string }) => d.x, yValue: (d: { y: number }) => d.y }] }),
  }
  it.each(Object.keys(FEW))('%s', async (name) => {
    const numbers = (w: VueWrapper) => texts(w, 'svg text').filter((t) => /^[−-]?[\d,.]+$/.test(t))
    const whole = await show(name, FEW[name](1))
    expect(numbers(whole)).toContain('1')
    expect(numbers(whole).filter((t) => t.includes('.'))).toEqual([])
    whole.unmount()
    const own = ['1.2', '2.4', '−1.2']
    expect(numbers(await show(name, FEW[name](1.2))).filter((t) => t.includes('.') && !own.includes(t))).not.toEqual([])
  })
})

describe('留白照數字的長度', () => {
  /** 第一張圖的繪圖區從哪裡開始 */
  const origin = (w: VueWrapper) => /translate\(([\d.]+), ([\d.]+)\)/.exec(w.find('svg > g[transform]').attributes('transform')!)!.slice(1).map(Number)
  const spc = (k: number) => [10, 12, 9, 11, 14, 10].map((v) => ({ value: v * k }))

  it('管制圖：一般的數字照原來的留白，數字長就留寬；自己給的那幾邊照自己的', async () => {
    const w = await show('ControlChart', { data: spc(1), width: 600 })
    expect(origin(w)).toEqual([56, 20])
    const plotRight = (el: VueWrapper) => origin(el)[0] + Number(el.find('.cc-grid line').attributes('x2'))
    expect(plotRight(w)).toBe(600 - 84)
    await w.setProps({ data: spc(1234567) })
    expect(origin(w)[0]).toBeGreaterThan(70)
    expect(plotRight(w)).toBeLessThan(600 - 100)
    await w.setProps({ margin: { left: 40, top: 50 } })
    expect(origin(w)).toEqual([40, 50])
    expect(plotRight(w), '沒給的右邊還是自動').toBeLessThan(600 - 100)
  })

  it('管制圖的界限比量測值多寫兩位小數，最多四位', async () => {
    const ucl = (w: VueWrapper) => texts(w, '.cc-limit-label')[0]
    const w = await show('ControlChart', { data: spc(1), specLimits: undefined })
    expect(ucl(w)).toMatch(/^UCL \d+\.\d{2}$/)
    await w.setProps({ data: spc(1.1) })
    expect(ucl(w)).toMatch(/^UCL \d+\.\d{3}$/)
    await w.setProps({ data: spc(1.2345) })
    expect(ucl(w)).toMatch(/^UCL \d+\.\d{4}$/)
  })

  it('製程能力直方圖：筆數很多時左邊留寬；只給下面的留白，其他照舊', async () => {
    // 大部分都在同一組
    const values = (n: number) => Array.from({ length: n }, (_, i) => 10 + (i < 40 ? ((i % 9) - 4) * 0.05 : 0))
    const w = await show('CapabilityHistogram', { data: values(40), width: 600 })
    expect(origin(w)[0]).toBe(44)
    await w.setProps({ margin: { bottom: 60 } })
    expect(origin(w)[0]).toBe(44)
    await w.setProps({ data: values(12000), margin: undefined })
    expect(origin(w)[0]).toBeGreaterThan(44)
  })

  it('散佈圖矩陣：下面的範圍放不下時不寫，左邊的照樣有', async () => {
    const data = [1, 2, 3, 4, 5].map((i) => ({ label: `L${i}`, x: 1000 + i * 12.345, y: i * 2, z: 6 - i }))
    const w = await show('ScatterMatrixChart', { data, width: 640 })
    const count = () => texts(w, 'svg text').filter((s) => s === '1,061.7').length
    expect(count()).toBe(2)
    await w.setProps({ width: 200 })
    expect(count()).toBe(1)
  })
})
