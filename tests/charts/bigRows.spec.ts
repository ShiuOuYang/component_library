import { readdirSync, readFileSync } from 'node:fs'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import ChartHiddenTable from '@/components/library/charts/ChartHiddenTable.vue'
import ChptChartFrame from '@/components/library/charts/ChptChartFrame.vue'
import { TABLE_ROWS } from '@/components/library/charts/composables/useTableRows'
import { firstFrom, useDrawnRange } from '@/components/library/charts/composables/useDrawnRange'
import { stubCanvas } from './exportLayout'
import { installFakeLayout } from './fakeLayout'
import { centre, cursor, reduceMotion } from './hoverSpots'
import { mountSample } from './mountSample'
import { CHART_SAMPLES } from './samples'

/** 資料很多：不當掉、看不到的不畫、滑過時不重畫沒有變的 */
const range = <T>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i))
/** 看起來像亂數、每次都一樣：-1～1 */
const noise = (i: number) => (Math.sin(i * 12.9898) * 43758.5453) % 1
const DAY = 86_400_000
const START = Date.UTC(2026, 0, 1)

type Props = Record<string, unknown>
const fan = (n: number): Props => ({
  data: range(n, (i) => ({ wk: `W${i}`, lo: 8, hi: 12, mid: 10, act: 10 + noise(i) })),
  xField: 'wk',
  bandFields: [['lo', 'hi']],
  medianField: 'mid',
  actualField: 'act',
})
const stacked = (n: number): Props => ({ data: range(n, (i) => ({ m: `D${i}`, a: 5 + noise(i), b: 3 })), xField: 'm' })
const series = (n: number): Props => ({ series: [{ name: 'SMT', data: range(n, (i) => ({ x: START + i * DAY, y: noise(i) })) }] })
const ewma = (n: number): Props => ({ data: range(n, (i) => ({ t: `S${i + 1}`, v: 10 + noise(i) })), value: 'v', label: 't', target: 10, sigma: 1 })
const multiVari = (days: number): Props => ({
  data: range(days * 6, (i) => ({ d: `D${Math.floor(i / 6)}`, m: `M${Math.floor(i / 3) % 2}`, c: `C${i % 3}`, v: noise(i) })),
  value: 'v',
  factors: ['d', 'm', 'c'],
})

let wrapper: VueWrapper | null = null
beforeEach(reduceMotion)
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})
async function show(name: string, props: Props) {
  const { component } = CHART_SAMPLES.find((s) => s.name === name)!
  wrapper = mount(component, { props, attachTo: document.body })
  await flushPromises()
  return wrapper
}

describe('給螢幕閱讀器的表格', () => {
  const TOTAL = TABLE_ROWS + 100
  const TABLES: Record<string, Props> = {
    BlandAltmanChart: { data: range(TOTAL, (i) => ({ a: noise(i), b: noise(i + 7) })), aField: 'a', bField: 'b' },
    CandlestickChart: { data: range(TOTAL, (i) => ({ d: `D${i}`, open: 10, high: 12, low: 8, close: 10 + noise(i) })), periodField: 'd' },
    EwmaCusumChart: ewma(TOTAL),
    FanChart: fan(TOTAL),
    MultiVariChart: multiVari(TOTAL / 6),
    NetworkGraph: { nodes: range(40, (i) => ({ id: `n${i}`, label: `n${i}` })), links: range(TOTAL, (i) => ({ source: `n${i % 40}`, target: `n${(i + 1 + Math.floor(i / 40)) % 40}` })), iterations: 1 },
    StackedAreaChart: stacked(TOTAL),
    TernaryChart: { data: range(TOTAL, (i) => ({ a: 2 + noise(i), b: 3, c: 4 })), aField: 'a', bField: 'b', cField: 'c' },
    TimeSeriesChart: series(TOTAL),
  }
  it('用到的都在這裡', () => {
    const dir = 'src/components/library/charts/'
    const files = readdirSync(dir).filter((f) => f.endsWith('.vue') && readFileSync(dir + f, 'utf8').includes('useTableRows('))
    expect(files.map((f) => f.replace('.vue', ''))).toEqual(Object.keys(TABLES))
  })

  it.each(Object.keys(TABLES))('%s：只列前 500 筆，標題寫總共幾筆', async (name) => {
    const w = await show(name, TABLES[name])
    const table = w.get('.sr-only table')
    expect(table.findAll('tbody tr')).toHaveLength(TABLE_ROWS)
    const shown = Number(/(\d+)\D*$/.exec(table.get('caption').text())![1])
    expect(shown).toBe(TOTAL)
  })

  it('沒超過時全部列，標題沒有多的字', async () => {
    const w = await show('TernaryChart', { ...TABLES.TernaryChart, data: (TABLES.TernaryChart.data as unknown[]).slice(0, 20) })
    expect(w.findAll('.sr-only tbody tr')).toHaveLength(20)
    expect(w.get('.sr-only caption').text()).not.toMatch(/20/)
  })

  it('ChartHiddenTable：滑鼠移動時表格不重算，資料變了才重算', async () => {
    const cell = vi.fn((v: number) => String(v))
    const [hover, rows] = [ref(0), ref([1, 2, 3])]
    const Chart = defineComponent({
      setup: () => () => h('div', [h('i', hover.value), h(ChartHiddenTable, null, { default: () => rows.value.map((v) => h('b', cell(v))), $stable: true })]),
    })
    wrapper = mount(Chart)
    expect(cell).toHaveBeenCalledTimes(3)
    hover.value = 5
    await nextTick()
    expect(wrapper.get('i').text()).toBe('5')
    expect(cell).toHaveBeenCalledTimes(3)
    rows.value = [7]
    await nextTick()
    expect(wrapper.findAll('b').map((b) => b.text())).toEqual(['7'])
  })
})

describe('圖形自己一層（滑過時不用重畫）', () => {
  const layer = '.will-change-transform'
  const MANY: Record<string, Props> = {
    BumpChart: { periods: range(40, (i) => `W${i}`), series: range(20, (k) => ({ name: `L${k}`, values: range(40, (i) => noise(k * 40 + i)) })) },
    ControlChart: { data: range(1600, (i) => ({ value: 10 + noise(i), label: `S${i}` })) },
    CumulativeFlowChart: { stages: ['a', 'b', 'c', 'd'], data: range(400, (i) => ({ date: new Date(START + i * DAY).toISOString().slice(0, 10), counts: { a: 5, b: 4, c: 3, d: i } })) },
    DualAxisComboChart: { layers: [{ type: 'line', name: '良率', yAxisIndex: 0, data: range(1600, (i) => ({ t: i, value: noise(i) })) }], xScaleType: 'linear' },
    FanChart: fan(1600),
    StackedAreaChart: stacked(800),
    TimeSeriesChart: series(1600),
  }
  it.each(Object.keys(MANY))('%s：很多時', async (name) => {
    const w = await show(name, MANY[name])
    expect(w.find(layer).exists()).toBe(true)
  })

  it.each(CHART_SAMPLES.map((s) => s.name))('%s：一般大小時不用（一層要佔好幾 MB 顯示記憶體）', async (name) => {
    wrapper = await mountSample(name)
    expect(wrapper.find(layer).exists()).toBe(false)
  })
})

describe('只畫看得到的那一段', () => {
  it('firstFrom：第一個不在左邊的', () => {
    const xs = [0, 10, 20, 20, 30]
    const at = (v: number) => firstFrom(v, xs.length, (i) => xs[i])
    expect([-5, 0, 11, 20, 31].map(at)).toEqual([0, 0, 2, 2, 5])
  })

  it('useDrawnRange：不夠寬時全部；很寬時看得到的那一段，前後各多一個畫面寬', () => {
    const [view, width] = [ref<[number, number]>([NaN, NaN]), ref(2000)]
    const make = (latest: boolean) => useDrawnRange({ view, width: () => width.value, frame: () => 500, latest, count: () => 1000, x: (i) => i * 10 })
    const [first, last] = [make(false), make(true)]
    expect(first.value).toEqual([0, 1000])
    width.value = 10_000
    // 還沒量過畫面：先畫一開始會看到的
    expect(first.value).toEqual([0, 150])
    expect(last.value).toEqual([900, 1000])
    view.value = [5000, 5500]
    expect(first.value).toEqual([450, 650])
    // 在同一個畫面裡捲一點點不用換
    const before = first.value
    view.value = [5400, 5900]
    expect(first.value).toBe(before)
  })

  it.each([
    ['EwmaCusumChart', ewma(3000), '[data-raw]'],
    ['MultiVariChart', multiVari(200), '[data-pos] > rect'],
  ] as const)('%s：很寬時只畫看得到的那一段，捲到哪裡就畫哪裡', async (name, props, marks) => {
    const layout = installFakeLayout()
    const w = await show(name, { ...props, autoResize: true })
    await layout.frames(4)
    const scroller = w.get<HTMLElement>('.chart-scroller').element
    const marksX = () => w.findAll(`.chart-scroller ${marks}`).map((m) => centre(m.element)[0])
    const seen = async (left: number) => {
      await layout.scrollTo(scroller, left)
      await layout.frames(2)
      const xs = marksX()
      expect(xs.length).toBeGreaterThan(30)
      expect(xs.length).toBeLessThan(700)
      // 看得到的都有畫，前後多畫的不超過兩個畫面寬
      const [from, to] = [scroller.scrollLeft, scroller.scrollLeft + scroller.clientWidth]
      expect(Math.min(...xs)).toBeLessThan(from + 100)
      expect(Math.max(...xs)).toBeGreaterThan(to - 100)
      expect(Math.min(...xs)).toBeGreaterThan(from - 2 * scroller.clientWidth)
      expect(Math.max(...xs)).toBeLessThan(to + 2 * scroller.clientWidth)
    }
    for (const left of [0, 5000, 0.5 * scroller.scrollWidth, scroller.scrollWidth]) await seen(left)
  }, 20_000)

  // 外框匯出時會把圖攤開成不用捲的寬度：只畫一段的話，圖片其餘的地方是空的
  it.each([
    ['EwmaCusumChart', 1, ewma(160), 160],
    // 兩張同時匯出，也都要是完整的
    ['MultiVariChart', 2, multiVari(15), 90],
  ] as const)('%s：從外框同時匯出 %i 張，整張都畫；匯出完畫面跟原本一樣', async (name, copies, props, total) => {
    const { component } = CHART_SAMPLES.find((s) => s.name === name)!
    wrapper = mount(ChptChartFrame, { props: { title: '厚度' }, slots: { default: () => h(component, { ...props, width: 200 }) }, attachTo: document.body })
    await flushPromises()
    const dots = (html: string) => html.match(/<circle[^>]* r="2"/g)?.length ?? 0
    const before = wrapper.element.outerHTML
    expect(dots(before)).toBeLessThan(total * 0.8)

    stubCanvas()
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 100))
    const { exportAs } = wrapper.vm as unknown as { exportAs: (f: string) => Promise<Blob> }
    const pictures = await Promise.all(range(copies, () => exportAs('svg')))
    for (const picture of pictures) expect(dots(await picture.text())).toBe(total)
    await flushPromises()
    expect(wrapper.element.outerHTML).toBe(before)
  }, 20_000)
})

describe('一次好幾萬筆以上不會出錯', () => {
  // 展開成函式參數（Math.max(...values)）時，超過十二萬個就會「Maximum call stack size exceeded」
  const N = 130_000
  it.each([
    ['HistogramChart', { series: [{ name: 'A', values: range(N, noise) }], binWidth: 0.1 }],
    ['SparklineChart', { data: range(N, noise) }],
    ['EcdfChart', { data: range(N, (i) => ({ s: 'A', v: noise(i) })), seriesField: 's', valueField: 'v' }],
  ] as const)('%s', async (name, props) => {
    const w = await show(name, props)
    expect(w.findAll('path, rect').length).toBeGreaterThan(0)
  })
})

it('HorizontalBarChart：提示框放在最後，出現、消失時不牽動別的元素（space-y 會重算後面每一個）', async () => {
  wrapper = await mountSample('HorizontalBarChart')
  const [target] = wrapper.findAll('.hbc-hit').map((e) => e.element)
  await cursor()(target, centre(target))
  const tip = wrapper.get('.absolute[data-export-ignore]').element
  expect(tip.textContent).toContain('錫橋')
  expect(tip.nextElementSibling).toBeNull()
})
