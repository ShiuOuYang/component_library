import { readFileSync, readdirSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { nextTick, type Component } from 'vue'
import * as lib from '@/components/library'
import { inSideScroll } from '@/components/library/charts/utils/sideScroll'
import { installFakeLayout, type FakeLayout } from './fakeLayout'
import { mouse, pointer } from './plotMouse'

/**
 * 比框寬、要左右捲的圖：刻度與名稱固定在左邊、一開始看哪裡、鍵盤走到哪裡就捲到哪裡、點的時候不動
 */
const WIDTH = 285
let layout: FakeLayout
let wrapper: VueWrapper | null = null

beforeEach(() => {
  layout = installFakeLayout()
  layout.setWidth(WIDTH)
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function show(name: string, props: Record<string, unknown>): Promise<VueWrapper> {
  // v-model 的 prop 接回來
  const sync = Object.fromEntries(Object.keys(props).map((k) => [`onUpdate:${k}`, (v: unknown) => wrapper!.setProps({ [k]: v })]))
  const w = mount((lib as unknown as Record<string, Component>)[name], { props: { autoResize: true, ...props, ...sync }, attachTo: document.body })
  wrapper = w
  await flushPromises()
  return w
}
const scroller = () => wrapper!.find<HTMLElement>('.chart-scroller, .gf-scroller').element
const left = () => scroller().scrollLeft
/** 最右邊是捲到多少 */
const end = () => scroller().scrollWidth - WIDTH
const pin = () => wrapper!.find('[data-axis-pin]')
const main = () => wrapper!.find('.chart-scroller > svg')
/** 某個元素的 x（svg 座標）看不看得到：沒有被固定的座標軸蓋住、也沒有捲出去 */
const seen = (x: number, pinned: number) => x >= left() + pinned && x <= left() + WIDTH
const key = async (k: string, el = main()) => {
  await el.trigger('keydown', { key: k })
  await flushPromises()
}

const days = (n: number) => Array.from({ length: n }, (_, i) => ({ t: `D${i + 1}`, v: 10 + (i % 5) * 0.1 + (i >= 50 && i < 54 ? 6 : 0) }))
const EWMA = { data: days(80), value: 'v', label: 't', target: 10, sigma: 1, unit: 'µm' }
/** EwmaCusumChart 左邊刻度的寬度 */
const EWMA_LEFT = 52

describe('EwmaCusumChart 左右捲動', () => {
  /** 十字線的位置 */
  const cursor = () => Number(wrapper!.find('[data-cursor]').attributes('x1'))

  it('一開始看最新的（最右邊）；左邊的刻度固定住，跟原圖一模一樣；捲回最左邊就不用了', async () => {
    await show('EwmaCusumChart', EWMA)
    expect(end()).toBeGreaterThan(200)
    expect(left()).toBe(end())
    const texts = (svg: string) => wrapper!.findAll(`${svg} text`).map((t) => [t.text(), t.attributes('x'), t.attributes('y')])
    const pinned = texts('[data-axis-pin]')
    expect(pinned.map(([t]) => t)).toEqual(expect.arrayContaining(['µm', 'C⁺', 'C⁻']))
    expect(texts('.chart-scroller > svg')).toEqual(expect.arrayContaining(pinned))
    // 報讀與匯出只看原圖
    expect(pin().attributes('aria-hidden')).toBe('true')
    expect(pin().element.closest('[data-export-ignore]')).not.toBeNull()
    await layout.scrollTo(scroller(), 0)
    expect(pin().exists()).toBe(false)
  })

  it('放得下時沒有固定的那一份，也不改手指的行為', async () => {
    const w = await show('EwmaCusumChart', { ...EWMA, data: days(12) })
    expect(end()).toBe(0)
    expect(pin().exists()).toBe(false)
    expect(inSideScroll(w.find('svg').element)).toBe(false)
  })

  it('要捲的圖，手指左右滑交給瀏覽器捲動，不移動十字線；點一下照樣看那一點', async () => {
    const w = await show('EwmaCusumChart', EWMA)
    // 🔧 原本只讓上下捲：旁邊的資料用手指到不了
    expect(inSideScroll(w.find('svg').element)).toBe(true)
    const svg = main().element
    const finger = { pointerType: 'touch', pointerId: 5 }
    pointer(svg, 'pointerdown', 200, 100, finger)
    pointer(svg, 'pointermove', 150, 100, finger)
    await nextTick()
    expect(w.find('[data-tooltip]').exists()).toBe(false)
    pointer(svg, 'pointercancel', 150, 100, finger)
    const before = left()
    mouse(svg, 'mousemove', 200, 100)
    mouse(svg, 'click', 200, 100)
    await flushPromises()
    expect(w.find('[data-tooltip]').exists()).toBe(true)
    expect(left()).toBe(before)
  })

  it('資料變多：停在最新的就跟著看最新的；往回看的時候不搶走畫面', async () => {
    const w = await show('EwmaCusumChart', EWMA)
    const was = end()
    await w.setProps({ data: days(90) })
    await flushPromises()
    expect(end()).toBeGreaterThan(was)
    expect(left()).toBe(end())
    await layout.scrollTo(scroller(), 60)
    await w.setProps({ data: days(100) })
    await flushPromises()
    expect(left()).toBe(60)
  })

  it('鍵盤：從看得到的地方開始，走到哪裡捲到哪裡；最後一點連右邊的界限數值一起看', async () => {
    await show('EwmaCusumChart', { ...EWMA, data: days(42) })
    // 停在最新的這一段：第一點在畫面外，不從它開始
    await main().trigger('focus')
    await flushPromises()
    expect(seen(cursor(), EWMA_LEFT)).toBe(true)
    await key('Home')
    expect(left()).toBe(0)
    expect(cursor()).toBe(EWMA_LEFT)
    const walk = async (k: string, count: number) => {
      for (let i = 1; i <= count; i++) {
        await key(k)
        expect(seen(cursor(), EWMA_LEFT), `${k} 第 ${i} 次`).toBe(true)
      }
    }
    // 先十點十點跳到邊緣，再一點一點走過去：每按一次整張圖重畫，一路走完在 CI 上會超時
    await walk('PageUp', 3)
    expect(left()).toBe(0)
    await walk('ArrowRight', 9)
    const farthest = left()
    expect(farthest).toBeGreaterThan(0)
    await walk('PageDown', 3)
    await walk('ArrowLeft', 6)
    expect(left()).toBeLessThan(farthest)
    await key('End')
    expect(left()).toBe(end())
  })

  it('下一個訊號、外面改選取：捲過去；自己點的不動', async () => {
    const w = await show('EwmaCusumChart', { ...EWMA, selectable: true, selected: null })
    await layout.scrollTo(scroller(), 0)
    await w.find('[data-signal-next]').trigger('click')
    await flushPromises()
    expect(left()).toBeGreaterThan(0)
    expect(seen(Number(w.find('[data-selected-line]').attributes('x1')), EWMA_LEFT)).toBe(true)
    await w.setProps({ selected: 2 })
    await flushPromises()
    expect(left()).toBe(0)
    // 點的當下圖不能動：手指底下會換成別的東西
    await layout.scrollTo(scroller(), 100)
    mouse(main().element, 'mousemove', 110, 100)
    mouse(main().element, 'click', 110, 100)
    await flushPromises()
    expect(w.props('selected')).not.toBe(2)
    expect(left()).toBe(100)
  })

  it('一開始就有選取的項目：看它，不看最新的', async () => {
    await show('EwmaCusumChart', { ...EWMA, selectable: true, selected: 5 })
    expect(left()).toBe(0)
  })
})

describe('MultiVariChart 左右捲動', () => {
  const DATA = ['1 號機', '2 號機', '3 號機'].flatMap((m, a) =>
    ['A 批', 'B 批', 'C 批', 'D 批', 'E 批', 'F 批'].flatMap((l, b) => ['左', '右'].flatMap((p, c) => [0, 0.2].map((e) => ({ m, l, p, v: 10 + a * 0.8 + (b % 2) * 0.5 + c * (a === 2 && b === 4 ? 3 : 0.3) + e }))))
  )
  const PROPS = { data: DATA, value: 'v', factors: ['m', 'l', 'p'], unit: 'mm', selectable: true, selected: [] as string[] }
  /** 某個位置（第三層的第一個點）在哪裡 */
  const at = (id: string) => Number(wrapper!.find(`[data-pos="${id}"] [data-pos-mean]`).attributes('x')) + 4.5
  const active = () => wrapper!.find('[aria-live="polite"]').text().split('；')[0].split(' / ')
  const pinned = () => Number(pin().exists() ? pin().attributes('width') : 0)

  it('分組不照時間，從第一個開始看；往右捲之後刻度與單位固定在左邊', async () => {
    await show('MultiVariChart', PROPS)
    expect(end()).toBeGreaterThan(100)
    expect(left()).toBe(0)
    expect(pin().exists()).toBe(false)
    await layout.scrollTo(scroller(), 90)
    const texts = pin().findAll('text').map((t) => [t.text(), t.attributes('y')])
    expect(texts.map(([t]) => t)).toContain('mm')
    expect(main().findAll('text').map((t) => [t.text(), t.attributes('y')])).toEqual(expect.arrayContaining(texts))
  })

  it('鍵盤從看得到的第一個開始；最後一個連右邊一起看', async () => {
    await show('MultiVariChart', PROPS)
    await layout.scrollTo(scroller(), 120)
    await main().trigger('focus')
    await flushPromises()
    expect(active().join('/')).not.toBe('1 號機/A 批')
    expect(seen(at(active().join('/')), pinned())).toBe(true)
    await key('End')
    expect(left()).toBe(end())
    await key('Home')
    expect(left()).toBe(0)
  })

  it('「看差異最大的」、外面改選取：捲過去；自己點的不動', async () => {
    const w = await show('MultiVariChart', PROPS)
    await w.find('[data-widest]').trigger('click')
    await flushPromises()
    expect(w.props('selected')).toEqual(['3 號機/E 批'])
    expect(seen(at('3 號機/E 批'), pinned())).toBe(true)
    await w.setProps({ selected: ['1 號機/A 批'] })
    await flushPromises()
    expect(left()).toBe(0)
    await layout.scrollTo(scroller(), 70)
    await w.find('[data-pos="1 號機/C 批"]').trigger('click')
    await flushPromises()
    expect(w.props('selected')).toContain('1 號機/C 批')
    expect(left()).toBe(70)
  })
})

describe('OeeChart 左右捲動', () => {
  const items = [{ id: 'a', name: 'SMT-1', plannedTime: 480, losses: { breakdown: 30, setup: 18, minorStops: 20, reducedSpeed: 12, startupRejects: 2, productionRejects: 6 } }]

  it('時間的刻度固定在左邊；Tab 移到被蓋住的那一段時，瀏覽器會讓開刻度的寬度', async () => {
    await show('OeeChart', { items })
    expect(end()).toBeGreaterThan(100)
    expect(pin().exists()).toBe(false)
    await layout.scrollTo(scroller(), 80)
    const texts = pin().findAll('text').map((t) => [t.text(), t.attributes('y')])
    expect(texts.length).toBeGreaterThan(3)
    expect(main().findAll('text').map((t) => [t.text(), t.attributes('y')])).toEqual(expect.arrayContaining(texts))
    expect(scroller().style.scrollPaddingLeft).toBe(`${pin().attributes('width')}px`)
  })

  it('沒開 autoResize、卡片比 width 窄：四個數字照看得到的寬度排，不會疊在一起', async () => {
    layout.setWidth(300)
    // 🔧 原本照 width（760）排成四欄，每格只有 60 幾 px
    const w = await show('OeeChart', { items, autoResize: false })
    expect(w.find('[data-kpis]').classes()).toContain('grid-cols-2')
  })
})

describe('UpSetChart 左右捲動', () => {
  const SETS = ['錫橋', '空焊', '偏移', '立碑', '錫珠']
  // 每個組合各出現不同次數
  const ITEMS = Array.from({ length: 31 }, (_, k) => k + 1).flatMap((mask) => Array.from({ length: 1 + (mask % 7) }, (_, j) => ({ id: `${mask}-${j}`, sets: SETS.filter((_s, i) => mask & (1 << i)) })))
  const combos = () => wrapper!.findAll('[data-combo]').map((c) => c.attributes('data-combo')!)

  it('集合大小先捲走，名稱與長條的刻度停在左邊；固定的名稱照樣可以指、可以點', async () => {
    const w = await show('UpSetChart', { items: ITEMS, filterable: true })
    expect(end()).toBeGreaterThan(150)
    await layout.scrollTo(scroller(), 100)
    const names = pin().findAll('[data-pin-set]')
    expect(names.map((n) => n.text()).sort()).toEqual([...SETS].sort())
    // 名稱在 72 之後（前面是集合大小的長條）：固定的那一份從那裡開始
    expect(pin().attributes('viewBox')).toMatch(/^72 0 /)
    await names[1].trigger('mouseenter')
    expect(w.find('[data-tooltip]').text()).toContain(names[1].text())
    await names[1].trigger('click')
    expect(w.find(`[data-set="${names[1].attributes('data-pin-set')}"]`).attributes('data-filter')).toBe('include')
    expect(pin().findAll('[data-pin-set]')[1].find('text').attributes('style')).toContain('600')
  })

  it('一開始就有選取、外面改選取：看得到那一欄；自己點的不動', async () => {
    await show('UpSetChart', { items: ITEMS, selected: null })
    const all = combos()
    const key = all.at(-3)!.split('+').sort()
    wrapper!.unmount()
    document.body.innerHTML = ''
    // 選取用的 key 是集合名稱排好的字串：點一次拿到
    const w = await show('UpSetChart', { items: ITEMS, selected: null })
    await w.findAll('[data-combo]').at(-3)!.trigger('click')
    const picked = w.props('selected') as string
    expect(picked).toBeTruthy()
    expect(key.every((n) => picked.includes(n))).toBe(true)
    expect(left()).toBe(0)
    await w.setProps({ selected: null })
    await w.setProps({ selected: picked })
    await flushPromises()
    const moved = left()
    expect(moved).toBeGreaterThan(0)
    wrapper!.unmount()
    document.body.innerHTML = ''
    await show('UpSetChart', { items: ITEMS, selected: picked })
    expect(left()).toBe(moved)
  })
})

describe('BumpChart 左右捲動', () => {
  const PERIODS = Array.from({ length: 14 }, (_, i) => `W${i + 1}`)
  // 甲一直第一；乙、丙在第 4 期交換；丁從第 5 期才有
  const SERIES = [
    { name: '甲', values: PERIODS.map(() => 99) },
    { name: '乙', values: PERIODS.map((_, i) => (i < 3 ? 98 : 96)) },
    { name: '丙', values: PERIODS.map((_, i) => (i < 3 ? 97 : 98)) },
    { name: '丁', values: PERIODS.map((_, i) => (i < 4 ? null : 90)) },
  ]
  const PROPS = { periods: PERIODS, series: SERIES, selected: null as string | null }
  /** 固定在左邊的名稱，由上到下 */
  const names = () =>
    wrapper!
      .findAll('[data-pin-name]')
      .map((n) => ({ name: n.attributes('data-pin-name')!, y: Number(/translateY\(([\d.]+)px\)/.exec(n.attributes('style')!)![1]) }))
      .sort((a, b) => a.y - b.y)
      .map((n) => n.name)
  const line = (name: string) => wrapper!.find(`[data-series="${name}"]`)
  /** 鍵盤的外框 */
  const ring = () => {
    const r = line('丁').find('rect[rx="6"]')
    return Number(r.attributes('x')) + Number(r.attributes('width')) / 2
  }

  it('一開始看最新的一期（名稱在右邊）；往回捲看不到右邊的名稱時，左邊照看得到的第一期的名次寫名稱', async () => {
    await show('BumpChart', PROPS)
    expect(end()).toBeGreaterThan(150)
    expect(left()).toBe(end())
    expect(pin().exists()).toBe(false)
    await layout.scrollTo(scroller(), end() - 60)
    expect(names()).toEqual(['甲', '丙', '乙', '丁'])
    // 更早：乙還在丙前面，丁還沒有資料
    await layout.scrollTo(scroller(), 30)
    expect(names()).toEqual(['甲', '乙', '丙'])
    await layout.scrollTo(scroller(), 0)
    expect(pin().exists()).toBe(false)
  })

  it('固定的名稱照樣可以點（選取那條線）', async () => {
    const w = await show('BumpChart', PROPS)
    await layout.scrollTo(scroller(), 60)
    await w.find('[data-pin-name="乙"]').trigger('click')
    expect(w.props('selected')).toBe('乙')
    expect(w.find('[data-pin-name="乙"] text').attributes('font-weight')).toBe('600')
    expect(left()).toBe(60)
  })

  it('數值模式：刻度一直固定在左邊，名稱只在右邊的捲出去時才寫', async () => {
    await show('BumpChart', { ...PROPS, display: 'value' })
    expect(pin().exists()).toBe(true)
    expect(names()).toEqual([])
    expect(pin().findAll('text').length).toBeGreaterThan(1)
    const ticksOnly = Number(pin().attributes('width'))
    await layout.scrollTo(scroller(), end() - 60)
    expect(names()).toEqual(['甲', '丙', '乙', '丁'])
    expect(Number(pin().attributes('width'))).toBeGreaterThan(ticksOnly)
  })

  it('鍵盤：外框在看得到的點上；左右鍵從看得到的一期開始，走到哪裡捲到哪裡', async () => {
    await show('BumpChart', PROPS)
    const w = wrapper!
    await layout.scrollTo(scroller(), 0)
    await line('丁').trigger('focus')
    await flushPromises()
    // 🔧 丁從第 5 期才有：外框原本畫在第 1 期的位置，那裡沒有點
    expect(ring()).toBe(Number(/translate\(([\d.]+)/.exec(line('丁').find('[data-point]').attributes('transform')!)![1]))
    const read = () => w.find('[aria-live="polite"]').text()
    const period = () => Number(/W(\d+)/.exec(read())![1])
    // 停在中間：往左鍵從看得到的最後一期開始，圖不用動
    await layout.scrollTo(scroller(), 60)
    await key('ArrowLeft', line('丁'))
    expect(period()).toBeGreaterThan(8)
    expect(period()).toBeLessThan(14)
    expect(Math.abs(left() - 60)).toBeLessThan(30)
    await key('Escape', line('丁'))
    await layout.scrollTo(scroller(), end())
    await key('ArrowLeft', line('丁'))
    expect(read()).toContain('W14')
    for (let i = 0; i < 13; i++) {
      await key('ArrowLeft', line('丁'))
    }
    expect(read()).toContain('W1')
    expect(left()).toBeLessThan(30)
    for (let i = 0; i < 13; i++) await key('ArrowRight', line('丁'))
    expect(read()).toContain('W14')
    // 最後一期連右邊的名稱一起看
    expect(left()).toBe(end())
  })

  it('改比較的期間：捲到那一期', async () => {
    const w = await show('BumpChart', { ...PROPS, comparable: true, compare: null })
    expect(left()).toBe(end())
    const from = w.find('[data-compare-from]')
    if (from.exists()) {
      await from.setValue('0')
      await flushPromises()
      expect(left()).toBe(0)
    } else throw new Error('找不到選期間的欄位')
  })
})

describe('GridFacetChart 左右捲動', () => {
  const bar = (k: number) => ({ type: 'bar', yAxis: 'left', name: '產量', data: [1, 2, 3].map((t) => ({ t, v: t * k })), xValue: (d: { t: number }) => d.t, yValue: (d: { v: number }) => d.v })
  const DATA = ['A 廠', 'B 廠', 'C 廠'].flatMap((site, a) => ['L1', 'L2'].map((line, k) => ({ site, line, layers: [bar(a + k + 1)] })))
  const PROPS = { data: DATA, xFacetVar: 'site', yFacetVar: 'line', xScaleType: 'linear', headerWidth: 80, height: 500, expandable: true }
  const box = () => wrapper!.find<HTMLElement>('.gf-scroller')
  const content = () => wrapper!.find<HTMLElement>('.gf-scroller > div').element.style
  const more = () => wrapper!.find('.gf-more')

  it('容器放不下時不撐出卡片：每格維持 160px，在框裡左右捲，列標題固定在左邊', async () => {
    const w = await show('GridFacetChart', { ...PROPS, title: '各廠產量' })
    // 🔧 原本整張圖有最小寬度，窄的卡片放不下、右邊會凸出去
    expect((w.element as HTMLElement).style.minWidth).toBe('')
    expect(content().width).toBe('560px')
    expect(w.findAll<HTMLElement>('.grid-cell').map((c) => c.element.style.width)).toEqual(Array(6).fill('160px'))
    expect(box().classes()).toContain('is-scrolling')
    // 鍵盤可以聚焦這個框來捲；Tab 到被蓋住的格子時，瀏覽器會讓開列標題的寬度
    expect(box().attributes()).toMatchObject({ tabindex: '0', role: 'group', 'aria-label': '各廠產量' })
    expect(box().element.style.scrollPaddingLeft).toBe('80px')
    // 順序決定誰蓋住誰：列標題要蓋住欄標題，又不能擋到格子裡的提示框
    const order = [...w.find('.gf-scroller > div').element.children].map((c) => c.classList[0])
    expect(order).toEqual([...Array(3).fill('col-header'), 'row-rail', ...Array(6).fill('grid-cell')])
    expect(w.findAll('.row-rail .row-header')).toHaveLength(2)
    expect(more().exists()).toBe(true)
  })

  it('放得下時跟沒有這個框一樣：不捲、不多一個 Tab 停靠點', async () => {
    layout.setWidth(700)
    await show('GridFacetChart', PROPS)
    expect(content().width).toBe('700px')
    expect(box().classes()).not.toContain('is-scrolling')
    expect(box().attributes('tabindex')).toBeUndefined()
    expect(more().exists()).toBe(false)
  })

  it('傳統的捲軸佔高度：格子讓開，最下面的 X 軸不會被捲軸蓋住', async () => {
    const plain = Object.getOwnPropertyDescriptor(Element.prototype, 'clientHeight')!.get!
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function (this: Element) {
      return plain.call(this) - (this.matches('.is-scrolling') ? 15 : 0)
    })
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
      return this.matches('.gf-scroller') ? 500 : 0
    })
    await show('GridFacetChart', PROPS)
    const tall = parseFloat(content().height)
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function (this: Element) {
      return this.matches('.is-scrolling') ? 485 : 500
    })
    await layout.frames(2)
    expect(tall - parseFloat(content().height)).toBe(15)
  })

  it('放大一格：放得下就不捲；還原後照樣可以捲', async () => {
    const w = await show('GridFacetChart', PROPS)
    await w.find('[data-expand]').trigger('click')
    await flushPromises()
    expect(content().width).toBe(`${WIDTH}px`)
    expect(box().classes()).not.toContain('is-scrolling')
    await w.find('[data-facet-back]').trigger('click')
    await flushPromises()
    expect(content().width).toBe('560px')
    expect(box().classes()).toContain('is-scrolling')
  })
})

describe('資料往前推（最舊的出去、最新的進來）時', () => {
  type Spots = () => Map<string, number>
  /** 圖上有名稱的東西各在哪個 x */
  const named = (selector: string, id: (el: DOMWrapper<Element>) => string, x: (el: DOMWrapper<Element>) => number): Spots => () =>
    new Map(main().findAll(selector).filter((el) => id(el)).map((el) => [id(el), x(el)]))
  const attr = (el: DOMWrapper<Element>) => Number(el.attributes('x'))
  const text = (pattern: RegExp) => named('text', (el) => (pattern.test(el.text()) ? el.text() : ''), attr)

  const week = (from: number) => {
    const periods = Array.from({ length: 14 }, (_, i) => `W${from + i}`)
    return { periods, series: ['甲', '乙', '丙'].map((name, k) => ({ name, values: periods.map((_, i) => 90 + (((from + i) * (k + 2)) % 9)) })) }
  }
  const dates = (from: number) => ({ data: Array.from({ length: 200 }, (_, i) => ({ date: new Date(2026, 0, from + i), value: i % 7 })) })
  const lots = (from: number) => ({
    data: Array.from({ length: 18 }, (_, i) => `批 ${from + i}`).flatMap((lot, i) => ['左', '右'].flatMap((side, c) => [0, 0.2].map((e) => ({ lot, side, v: 10 + ((from + i) % 4) * 0.5 + c * 0.3 + e })))),
  })
  const CASES: [name: string, base: Record<string, unknown>, at: (from: number) => Record<string, unknown>, step: number, spots: Spots, latest: boolean][] = [
    ['EwmaCusumChart', { value: 'v', label: 't', target: 10, sigma: 1 }, (from) => ({ data: days(90).slice(from, from + 80) }), 10, text(/^D\d+$/), true],
    ['BumpChart', {}, week, 1, text(/^W\d+$/), true],
    ['CalendarHeatmap', {}, dates, 7, named('rect[data-date]', (el) => el.attributes('data-date')!, attr), true],
    ['MultiVariChart', { value: 'v', factors: ['lot', 'side'] }, lots, 1, named('[data-pos]', (el) => el.attributes('data-pos')!, (el) => attr(el.find('[data-pos-mean]'))), false],
  ]

  it.each(CASES)('%s：往回看的時候，正在看的那一段留在原處；停在最新的跟著看最新的', async (name, base, at, step, spots, latest) => {
    const w = await show(name, { ...base, ...at(1) })
    expect(end(), '要夠寬才捲得動').toBeGreaterThan(100)
    expect(left()).toBe(latest ? end() : 0)
    await layout.scrollTo(scroller(), Math.round(end() / 2))
    const from = left()
    const before = [...spots()].filter(([, x]) => x >= from && x <= from + WIDTH).map(([id, x]) => [id, x - from] as const)
    await w.setProps(at(1 + step))
    await flushPromises()
    const now = spots()
    const kept = before.filter(([id]) => now.has(id))
    expect(kept.length).toBeGreaterThan(1)
    // 🔧 原本捲動的位置不變，底下的內容換成別的；日曆則是跳回最新的日子
    for (const [id, x] of kept) expect(Math.abs(now.get(id)! - left() - x), id).toBeLessThan(1)
    if (!latest) return
    await layout.scrollTo(scroller(), end())
    await w.setProps(at(1))
    await flushPromises()
    expect(left()).toBe(end())
  })
})

describe('左右捲動的框都用同一套', () => {
  const DIR = 'src/components/library/charts'
  /** 外框自己的捲動另外處理：放得下就不捲 */
  const files = readdirSync(DIR).filter((f) => f.endsWith('.vue') && f !== 'ChptChartFrame.vue')
  /** 樣板裡每一個會左右捲的框：[檔名, 開頭的標籤, 框裡的第一個標籤] */
  const boxes = files.flatMap((f) => {
    const source = readFileSync(`${DIR}/${f}`, 'utf8')
    const template = source.slice(0, source.indexOf('<script'))
    return [...template.matchAll(/\n\s*<div\b[^<]*?\boverflow-(?:x-)?auto\b[^<]*/g)].map((m) => [f, m[0], template.slice(m.index + m[0].length).split(/[\s>]/)[0]] as const)
  })

  it('旁邊還有內容時都看得出來；表格都固定第一欄', () => {
    expect(new Set(boxes.map(([f]) => f)).size).toBeGreaterThan(14)
    for (const [file, tag, first] of boxes) {
      expect(tag, file).toMatch(/v-scroll-region/)
      expect(tag, file).toMatch(/\bchart-scroller\b/)
      if (first === '<table') expect(tag, file).toMatch(/v-scroll-region(\.hint)?\.pin/)
    }
  })
})

describe('資料表（外框切換成表格時）', () => {
  it('放不下時左右捲、第一欄固定；短的文字與數值不折行，長的才折', async () => {
    const LONG = '客戶要求重工後全檢，並附上量測紀錄與改善報告'
    const rows = [{ id: 'WO-1', at: '2026-01-05 08:30:15', qty: 1234567, note: LONG }]
    const columns = [{ key: 'id', title: '工單' }, { key: 'at', title: '時間' }, { key: 'qty', title: '數量' }, { key: 'note', title: '備註' }]
    const w = await show('ChptChartFrame', { title: '工單', csvData: rows, csvColumns: columns, viewSwitchable: true, view: 'table' })
    const cells = Object.fromEntries(w.findAll('[data-chart-table] tbody tr > *').map((c) => [c.text(), c.classes().includes('whitespace-nowrap')]))
    expect(Object.keys(cells)).toHaveLength(4)
    expect(cells['WO-1']).toBe(true)
    expect(cells['2026-01-05 08:30:15'], '含秒的日期時間也不折').toBe(true)
    expect(cells[LONG]).toBe(false)
    expect(Object.values(cells).filter(Boolean)).toHaveLength(3)
    // 標題列往下捲時黏在上面、第一欄往右捲時黏在左邊：交會的那一格要在最上層
    const heads = w.findAll('[data-chart-table] thead th').map((t) => t.classes())
    expect(heads.every((c) => c.includes('z-[2]') && c.includes('first:z-[3]'))).toBe(true)
  })
})
