import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref, type Component } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptChartFrame from '@/components/library/charts/ChptChartFrame.vue'
import { useFrameHeight } from '@/components/library/charts/composables/useFrameHeight'
import { installFakeLayout, type FakeLayout } from './fakeLayout'
import { CHART_SAMPLES } from './samples'

const DIR = join(process.cwd(), 'src/components/library/charts')
const source = (name: string) => readFileSync(join(DIR, `${name}.vue`), 'utf8')
const NAMES = CHART_SAMPLES.map((s) => s.name)
/** 高度由列數（格子數）決定的圖：每列加高或縮一點，有上下限 */
const BY_ROWS = NAMES.filter((n) => source(n).includes('useFrameRows(') || ['CalendarHeatmap', 'CorrelationMatrix', 'DumbbellChart', 'RidgelineChart'].includes(n))
/** 其他配合外框的圖：剛好填滿 */
const FITTED = NAMES.filter((n) => source(n).includes('useFrameHeight(') && !BY_ROWS.includes(n))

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

const body = () => document.querySelector<HTMLElement>('.chpt-chart-frame-body')!

function frameWith(slot: () => unknown, props: Record<string, unknown> = {}): VueWrapper {
  wrapper = mount(ChptChartFrame, { props: { title: '圖', height: '20rem', expandable: true, ...props }, slots: { default: slot }, attachTo: document.body })
  return wrapper
}
async function expand(open: boolean, height: number): Promise<void> {
  ;(wrapper!.vm as unknown as { setExpanded: (v: boolean) => void }).setExpanded(open)
  layout.setBody(height)
  await layout.frames()
}

describe('圖表在外框裡配合高度', () => {
  const sample = (name: string) => CHART_SAMPLES.find((s) => s.name === name)!
  /** 使用端指定高度的 prop */
  const sizeProp = (component: Component) => {
    const props = (component as { props: Record<string, unknown> }).props
    return ['height', 'size', 'chartHeight'].find((p) => p in props)
  }
  /** 等圖畫出來：柏拉圖由 D3 畫，資料整理完才有 svg */
  async function drawn(name: string) {
    await layout.frames()
    if (name !== 'ParetoChart') return
    await vi.waitFor(() => expect(document.querySelector('.pc-svg')).not.toBeNull(), 3000)
    await layout.frames()
  }
  async function mountIn(name: string, props: Record<string, unknown> = {}, bodyHeight = 420) {
    const { component, props: own } = sample(name)
    layout.setBody(bodyHeight)
    layout.setWidth(widthOf(name))
    frameWith(() => h(component, { ...own, width: widthOf(name), autoResize: true, ...props }))
    await drawn(name)
    return body().firstElementChild!
  }
  /** 高度不一定剛好的圖：等比例縮放的，寬度不夠時用不完高度；底下有明細表的只長高、不縮短 */
  const LOOSE: Record<string, { big: number; fits: (total: number, room: number) => boolean }> = {
    SpaghettiDiagram: { big: 560, fits: (total, room) => total <= room },
    AttributeAgreementChart: { big: 1200, fits: (total, room) => (room === 1200 ? Math.abs(total - room) <= 2 : total >= room) },
  }
  const fits = (name: string, total: number, room: number) => LOOSE[name]?.fits(total, room) ?? Math.abs(total - room) <= 2
  /** 讓圖用到高度的檢視：效果圖一開始是柏拉圖（高度由項目數決定）；一致性圖要窄一點，兩張才會上下排（假版面只會上下排） */
  const EXTRA: Record<string, Record<string, unknown>> = { DoeEffectsChart: { view: 'main' }, AttributeAgreementChart: { width: 500 } }
  const widthOf = (name: string) => (EXTRA[name]?.width as number) ?? 900

  it.each(FITTED)('%s：平常剛好填滿外框，放大後填滿整個畫面，收合後還原', async (name) => {
    const chart = await mountIn(name, EXTRA[name])
    const total = layout.heightOf(chart)
    expect(fits(name, total, 420), `${total} / 420`).toBe(true)
    const big = LOOSE[name]?.big ?? 560
    await expand(true, big)
    const after = layout.heightOf(chart)
    expect(after).toBeGreaterThan(total)
    expect(fits(name, after, big), `${after} / ${big}`).toBe(true)
    await expand(false, 420)
    expect(layout.heightOf(chart)).toBe(total)
  })

  it.each(FITTED.filter((n) => sizeProp(sample(n).component)))('%s：自己指定了大小就照指定的，放大時才填滿', async (name) => {
    const { component, props } = sample(name)
    const given = { width: widthOf(name), ...EXTRA[name], [sizeProp(component)!]: 260 }
    layout.setWidth(widthOf(name))
    // 不在外框裡的樣子
    const alone = mount(component, { props: { ...props, autoResize: true, ...given }, attachTo: document.body })
    await drawn(name)
    const expected = layout.heightOf(alone.element as Element)
    alone.unmount()

    const chart = await mountIn(name, given)
    expect(layout.heightOf(chart)).toBe(expected)
    await expand(true, 1200)
    expect(layout.heightOf(chart)).toBeGreaterThan(expected)
    await expand(false, 420)
    expect(layout.heightOf(chart)).toBe(expected)
  })

  it('有高度、列高、格子大小這類 prop 的圖表都接上了：不配合外框的要在這裡列出原因', () => {
    const OWN_SCROLL = ['GanttChart'] // 自己有捲動區與固定的時間軸
    const BY_CSS = ['WaferMap'] // 根元素 h-full，格子用 flex 填滿
    const missing = readdirSync(DIR)
      .filter((f) => f.endsWith('.vue'))
      .map((f) => f.slice(0, -4))
      .filter((n) => {
        const code = source(n)
        const connected = /useFrame(Height|Rows)\(/.test(code)
        const sized = /^\s+(height|size|chartHeight|totalHeight)\?: number/m.test(code) && !code.includes('effectiveHeight')
        return !connected && (sized || /^\s+(rowHeight|barHeight|cellSize|maxCell)\?: number/m.test(code))
      })
    expect(missing).toEqual([...OWN_SCROLL, ...BY_CSS])
  })

  it('kebab-case 的 chart-height 也算自己指定；沒開 autoResize、外框沒有 height 時都是原本的高度', async () => {
    const pareto = sample('ParetoChart')
    layout.setBody(500)
    frameWith(() => h(pareto.component, { ...pareto.props, 'chart-height': 260 }))
    await drawn('ParetoChart')
    expect(document.querySelector('.pc-svg')!.getAttribute('height')).toBe('260')
    wrapper!.unmount()

    const { component, props } = sample('CandlestickChart')
    const height = () => layout.heightOf(body().querySelector('svg')!)
    frameWith(() => h(component, { ...props, autoResize: false }))
    await layout.frames()
    expect(height()).toBe(300)
    wrapper!.unmount()

    layout.setBody(0)
    frameWith(() => h(component, { ...props, autoResize: true }), { height: undefined })
    await layout.frames()
    expect(height()).toBe(300)
    await expand(true, 700)
    expect(layout.heightOf(body())).toBe(700)
    expect(height()).toBeGreaterThan(500)
  })
})

describe('高度由列數決定的圖表：每列加高或縮一點', () => {
  /** 讓高度由列數決定的 prop */
  const EXTRA: Record<string, Record<string, unknown>> = { HorizontalBarChart: { autoHeight: true } }
  /** 列高由文字決定，長條變細也省不了空間 */
  const NO_SHRINK = ['BulletChart', 'YieldFunnel']
  const sample = (name: string) => CHART_SAMPLES.find((s) => s.name === name)!
  const rowProp = (name: string) => ['rowHeight', 'barHeight', 'cellSize', 'maxCell'].find((p) => p in (sample(name).component as { props: object }).props)

  async function heightIn(name: string, room: number, own: Record<string, unknown> = {}): Promise<number> {
    const { component, props } = sample(name)
    layout.setBody(room)
    frameWith(() => h(component, { ...props, width: 900, autoResize: true, ...EXTRA[name], ...own }))
    await layout.frames(10)
    const height = layout.heightOf(body().firstElementChild!)
    wrapper!.unmount()
    wrapper = null
    return height
  }
  async function alone(name: string, own: Record<string, unknown> = {}): Promise<number> {
    const { component, props } = sample(name)
    const w = mount(component, { props: { ...props, width: 900, autoResize: true, ...EXTRA[name], ...own }, attachTo: document.body })
    await layout.frames(10)
    const height = layout.heightOf(w.element as Element)
    w.unmount()
    return height
  }

  it.each(BY_ROWS)('%s', async (name) => {
    const natural = await alone(name)
    // 有剩：加高，不超出外框
    const more = await heightIn(name, natural + 60)
    expect(more).toBeGreaterThan(natural)
    expect(more).toBeLessThanOrEqual(natural + 60)
    // 剩很多：有上限，寧可留白
    const most = await heightIn(name, 5000)
    expect(most).toBeGreaterThanOrEqual(more)
    expect(most).toBeLessThanOrEqual(natural * (name === 'CalendarHeatmap' ? 3 : 2))
    // 差一點放不下：縮到放得下；差很多就不再縮，由外框捲動
    const less = await heightIn(name, natural - 12)
    if (NO_SHRINK.includes(name)) expect(less).toBe(natural)
    else expect(less).toBeLessThanOrEqual(natural - 12)
    const least = await heightIn(name, 30)
    expect(least).toBeLessThanOrEqual(less)
    expect(least).toBeGreaterThan(natural * 0.3)
  })

  it.each(BY_ROWS.filter(rowProp))('%s：自己指定了每列的高度就照指定的，放大時才加高', async (name) => {
    const own = { [rowProp(name)!]: 20 }
    const expected = await alone(name, own)
    expect(await heightIn(name, expected + 200, own)).toBe(expected)

    const { component, props } = sample(name)
    layout.setBody(400)
    frameWith(() => h(component, { ...props, width: 900, autoResize: true, ...EXTRA[name], ...own }))
    await layout.frames(10)
    await expand(true, 1200)
    expect(layout.heightOf(body().firstElementChild!)).toBeGreaterThan(expected)
    await expand(false, 400)
    expect(layout.heightOf(body().firstElementChild!)).toBe(expected)
  })
})

describe('CalendarHeatmap', () => {
  const { component, props } = CHART_SAMPLES.find((s) => s.name === 'CalendarHeatmap')!
  const sizes = () => ({
    cell: Number(wrapper!.find('[data-date]').attributes('width')),
    swatch: (wrapper!.find('[data-level-filter] span').element as HTMLElement).style.width,
  })

  it('格子放大時圖例色塊不跟著放大；寬度放不下就不再放大', async () => {
    layout.setBody(600)
    frameWith(() => h(component, props))
    await layout.frames(10)
    expect(sizes()).toEqual({ cell: 42, swatch: '14px' })
    wrapper!.unmount()
    // 兩個月（九週左右）放進 300 寬：一格最多 27
    layout.setWidth(300)
    const data = Array.from({ length: 60 }, (_, i) => ({ date: new Date(Date.UTC(2025, 0, 6 + i)).toISOString().slice(0, 10), value: i }))
    frameWith(() => h(component, { data }))
    await layout.frames(10)
    expect(sizes().cell).toBeGreaterThan(14)
    expect((sizes().cell + 3) * 9 - 3).toBeLessThanOrEqual(300 - 24)
  })
})

/** 簡單的圖：一列摘要（rows）+ svg */
const Plot = defineComponent({
  props: { height: { type: Number, default: 200 }, rows: { type: Function, default: () => 40 }, min: { type: Number, default: 100 } },
  setup(props) {
    const svgHeight = useFrameHeight(props, { min: () => props.min })
    const rows = computed(() => (props.rows as (h: number) => number)(svgHeight.value))
    return () => h('div', { class: 'plot' }, [box(rows.value), h('svg', { height: svgHeight.value })])
  },
})
const box = (height: number, style: Record<string, string> = {}) => h('div', { style: { height: `${height}px`, ...style } })
const svgs = () => [...body().querySelectorAll('svg')].map((s) => Number(s.getAttribute('height')))

describe('useFrameHeight：跟外框裡的其他東西分高度', () => {
  beforeEach(() => layout.setBody(400))

  it('扣掉上下的說明文字與 margin、外面包的 padding 與框線', async () => {
    frameWith(() => [box(30, { marginTop: '4px' }), h(Plot), box(20, { marginTop: '10px', marginBottom: '6px' })])
    await layout.frames()
    expect(svgs()).toEqual([400 - 40 - 30 - 4 - 20 - 16])
    wrapper!.unmount()

    const wrap = { padding: '12px', border: '1px solid', marginTop: '5px' }
    frameWith(() => h('div', { style: wrap }, [box(25), h('div', [h(Plot)])]))
    await layout.frames()
    expect(svgs()).toEqual([400 - 40 - 25 - 26 - 5])
  })

  it('並排的不扣；被隔壁撐高時，多出來的空白不算', async () => {
    frameWith(() => h('div', { 'data-row': '' }, [h(Plot), box(390)]))
    await layout.frames()
    expect(svgs()).toEqual([360])
    wrapper!.unmount()

    frameWith(() => h('div', { 'data-row': '' }, [h(Plot), h(Plot, { rows: () => 90 })]))
    await layout.frames()
    expect(svgs()).toEqual([360, 310])
  })

  it('旁邊的內容後來才出現、長高：跟著重新分', async () => {
    const note = ref(0)
    frameWith(() => [h(Plot), note.value ? box(note.value) : null])
    await layout.frames()
    expect(svgs()).toEqual([360])
    note.value = 50
    await layout.frames()
    expect(svgs()).toEqual([310])
    note.value = 80
    await layout.frames()
    expect(svgs()).toEqual([280])
    note.value = 0
    await layout.frames()
    expect(svgs()).toEqual([360])
  })

  it('兩張圖上下排：分不出誰該多高，維持原本的高度；其中一張指定了高度時，另一張拿剩下的', async () => {
    frameWith(() => [h(Plot), h(Plot, { min: 50 })])
    await layout.frames()
    expect(svgs()).toEqual([200, 200])
    await expand(true, 900)
    expect(svgs()).toEqual([200, 200])
    wrapper!.unmount()

    layout.setBody(400)
    frameWith(() => [h(Plot), h(Plot, { height: 150 })])
    await layout.frames()
    expect(svgs()).toEqual([400 - 40 - 190, 150])
  })

  it('放不下時不縮到看不清楚：到下限為止', async () => {
    layout.setBody(90)
    frameWith(() => h(Plot))
    await layout.frames()
    expect(svgs()).toEqual([100])
  })

  it('其他列隨圖的大小換位置時不會來回跳：停在比較高的那個', async () => {
    // 圖超過 300 時圖例換到下面，多占 80
    const rows = (height: number) => (height > 300 ? 120 : 40)
    frameWith(() => h(Plot, { rows }))
    const seen: number[] = []
    for (let i = 0; i < 12; i++) {
      await layout.frames(1)
      seen.push(svgs()[0])
    }
    expect(seen.slice(-5)).toEqual([280, 280, 280, 280, 280])
  })

  it('卸載後不留下觀察與排程', async () => {
    frameWith(() => h(Plot))
    await layout.frames()
    expect(layout.observing()).toBeGreaterThan(0)
    wrapper!.unmount()
    wrapper = null
    expect(layout.observing()).toBe(0)
  })
})

describe('放不下時在外框裡捲動', () => {
  const scroller = () => [body().classList.contains('overflow-auto'), body().getAttribute('tabindex'), body().getAttribute('role'), body().getAttribute('aria-label')]
  const OFF = [false, null, null, null]

  it('內容比外框高：開捲動、可以用鍵盤捲，載入遮罩不跟著捲走；放得下就收掉', async () => {
    const tall = ref(700)
    layout.setBody(300)
    frameWith(() => box(tall.value), { title: '不良原因', loading: true })
    await layout.frames()
    expect(scroller()).toEqual([true, '0', 'group', '不良原因'])
    const mask = wrapper!.find('.absolute.inset-0').element
    expect(body().contains(mask)).toBe(false)
    tall.value = 200
    await layout.frames()
    expect(scroller()).toEqual(OFF)
  })

  it('外層大小沒變、只有裡面的 svg 變窄：也會收掉捲動；沒有標題時用 ariaLabel', async () => {
    const svgWidth = ref(1200)
    layout.setBody(300)
    frameWith(() => h('div', [h('svg', { height: 200, width: svgWidth.value })]), { title: '', ariaLabel: '良率' })
    await layout.frames()
    expect(scroller()).toEqual([true, '0', 'group', '良率'])
    svgWidth.value = 900
    await layout.frames()
    expect(scroller()).toEqual(OFF)
    // 收掉之後就不再盯著內容：提示框超出一點點不會又開捲動
    svgWidth.value = 1200
    await layout.frames()
    expect(scroller()).toEqual(OFF)
  })

  it('匯出圖片：外框與圖表裡面要捲動才看得到的部分都在圖裡，畫面與捲動位置不變', async () => {
    layout.setBody(300)
    const wide = () => h('div', { class: 'inner', style: { overflowX: 'auto' } }, [h('svg', { width: 1300, height: 250 })])
    frameWith(() => [box(450), wide()])
    await layout.frames()
    const inner = document.querySelector<HTMLElement>('.inner')!
    const scrolled: [Element, unknown][] = []
    for (const el of [body(), inner]) el.scrollTo = ((to: unknown) => scrolled.push([el, to])) as typeof el.scrollTo
    body().scrollTop = 120
    inner.scrollLeft = 80
    const before = document.body.innerHTML
    const blob = await (wrapper!.vm as unknown as { exportAs: (f: string) => Promise<Blob> }).exportAs('svg')
    const [, width, height] = (await blob.text()).match(/<svg[^>]* width="([\d.]+)"[^>]* height="([\d.]+)"/)!
    const PAD = 24 // 匯出的圖片四周各留 12
    expect([Number(width), Number(height)]).toEqual([1300 + PAD, 700 + PAD])
    expect(document.body.innerHTML).toBe(before)
    expect(scrolled).toEqual([
      [body(), { left: 0, top: 120, behavior: 'instant' }],
      [inner, { left: 80, top: 0, behavior: 'instant' }],
    ])
  })
})
