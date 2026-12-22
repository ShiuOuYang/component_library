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
const FITTED = CHART_SAMPLES.map((s) => s.name).filter((n) => source(n).includes('useFrameHeight('))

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

  it('有高度 prop 的圖表都接上了：不配合外框的要在這裡列出原因', () => {
    const BY_ROWS = ['StateTimeline'] // height 只用來量容器，圖高由機台數決定
    const BY_CSS = ['WaferMap'] // 根元素 h-full，格子用 flex 填滿
    const missing = readdirSync(DIR)
      .filter((f) => f.endsWith('.vue'))
      .map((f) => f.slice(0, -4))
      .filter((n) => /^\s+(height|size|chartHeight|totalHeight)\?: number/m.test(source(n)) && !/useFrameHeight\(|effectiveHeight/.test(source(n)))
    expect(missing).toEqual([...BY_ROWS, ...BY_CSS])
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
