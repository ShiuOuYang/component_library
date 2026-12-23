import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, onMounted, reactive, ref, watchEffect, type Component } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { useAutoResize } from '@/components/library/charts/composables/useAutoResize'
import { holdLayout } from '@/components/library/charts/composables/dragHold'
import { useContainerSize } from '@/components/library/charts/composables/useContainerSize'
import { installFakeLayout, type FakeLayout } from './fakeLayout'
import { CHART_SAMPLES } from './samples'

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('量容器的大小', () => {
  /** 容器現在多大；width 0 是藏起來 */
  let box: { width: number; height: number }
  let observers: { el: Element | null; fire: () => void }[]
  const live = () => observers.filter((o) => o.el)

  beforeEach(() => {
    box = { width: 437, height: 300 }
    observers = []
    vi.useFakeTimers()
    const get = (name: 'clientWidth' | 'clientHeight' | 'offsetWidth' | 'offsetHeight', side: 'width' | 'height') =>
      vi.spyOn(name.startsWith('client') ? Element.prototype : HTMLElement.prototype, name as 'clientWidth', 'get').mockImplementation(() => Math.round(box[side]))
    get('clientWidth', 'width')
    get('clientHeight', 'height')
    get('offsetWidth', 'width')
    get('offsetHeight', 'height')
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 0, box.width, box.height))
    vi.stubGlobal(
      'ResizeObserver',
      class {
        own = { el: null as Element | null, fire: () => this.cb([{ contentRect: { ...box } }]) }
        constructor(private cb: (entries: unknown[]) => void) {
          observers.push(this.own)
        }
        observe(el: Element) {
          this.own.el = el
        }
        disconnect() {
          this.own.el = null
        }
      }
    )
  })

  /** 一張假的圖：記下每次畫的寬度，以及量到與通知的大小 */
  function chart(style = '') {
    const log: string[] = []
    const state = reactive({ on: true, shown: 'a', delay: 150 })
    const el = ref<HTMLElement | null>(null)
    const Chart = defineComponent(() => {
      const width = ref(800)
      useContainerSize(el, {
        enabled: () => state.on,
        delay: () => state.delay,
        onMeasure: (s) => {
          log.push(`量 ${s.width}x${s.height}`)
          width.value = s.width
        },
        onResize: (s) => log.push(`通知 ${s.width}`),
      })
      watchEffect(() => log.push(`畫 ${width.value}`), { flush: 'post' })
      onMounted(() => log.push(`掛載 ${width.value}`))
      return () => (state.shown ? h('div', { key: state.shown, ref: el, style, 'data-box': state.shown }) : null)
    })
    wrapper = mount(Chart, { attachTo: document.body })
    return { log, state }
  }

  it('在圖表自己的 watchEffect、onMounted 之前就量好：第一次畫就是容器的大小', () => {
    const { log } = chart()
    expect(log).toEqual(['量 437x300', '畫 437', '掛載 437'])
    expect(live()).toHaveLength(1)
  })

  it('扣掉 padding，補回 clientWidth 四捨五入掉的小數；整個畫面有縮放時不補', () => {
    box = { width: 437.4, height: 299.6 }
    expect(chart('padding: 10px 20px 5px').log[0]).toBe('量 397.4x284.6')
    wrapper!.unmount()
    // transform: scale(0.5)：畫面上的寬度只有一半，版面寬度還是 437
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 0, 218.7, 149.8))
    expect(chart().log[0]).toBe('量 437x300')
  })

  it('之後的改變：停下來才更新一次，再通知；寬度變 0（藏起來）不理', async () => {
    const { log } = chart()
    log.length = 0
    for (const width of [430, 420, 410]) {
      box.width = width
      live()[0].fire()
      await vi.advanceTimersByTimeAsync(100)
    }
    expect(log).toEqual([])
    await vi.advanceTimersByTimeAsync(50)
    expect(log).toEqual(['量 410x300', '通知 410', '畫 410'])

    log.length = 0
    box.width = 0
    live()[0].fire()
    await vi.advanceTimersByTimeAsync(500)
    expect(log).toEqual([])
  })

  it('正在圖上拖曳：放開後才更新，用最後的大小、只通知一次；這段時間容器換掉就不更新', async () => {
    const { log, state } = chart()
    log.length = 0
    const release = holdLayout()
    for (const width of [430, 420]) {
      box.width = width
      live()[0].fire()
      await vi.advanceTimersByTimeAsync(200)
    }
    expect(log).toEqual([])
    release()
    await nextTick()
    expect(log).toEqual(['量 420x300', '通知 420', '畫 420'])

    const again = holdLayout()
    box.width = 400
    live()[0].fire()
    await vi.advanceTimersByTimeAsync(200)
    state.shown = 'b'
    await nextTick()
    log.length = 0
    again()
    expect(log).toEqual([])
  })

  it('還沒更新就藏起來：不會用舊的大小更新', async () => {
    const { log } = chart()
    log.length = 0
    box.width = 500
    live()[0].fire()
    box.width = 0
    live()[0].fire()
    await vi.advanceTimersByTimeAsync(500)
    expect(log).toEqual([])
  })

  it('掛載時藏著：顯示時馬上量，不等防抖', async () => {
    box.width = 0
    const { log } = chart()
    expect(log).toEqual(['畫 800', '掛載 800'])
    box.width = 437
    live()[0].fire()
    await vi.advanceTimersByTimeAsync(0)
    expect(log.slice(2)).toEqual(['量 437x300', '通知 437', '畫 437'])
    // 之後照常防抖
    box.width = 300
    live()[0].fire()
    await vi.advanceTimersByTimeAsync(100)
    expect(log).toHaveLength(5)
  })

  it('容器換掉就改看新的；暫時沒有容器、關掉再打開都接得回來', async () => {
    const { log, state } = chart()
    log.length = 0
    box.width = 500
    state.shown = 'b'
    await nextTick()
    expect(log).toEqual(['量 500x300', '畫 500'])
    expect(live().map((o) => (o.el as HTMLElement).dataset.box)).toEqual(['b'])

    state.shown = ''
    await nextTick()
    expect(live()).toHaveLength(0)
    state.shown = 'c'
    await nextTick()
    expect(live().map((o) => (o.el as HTMLElement).dataset.box)).toEqual(['c'])

    state.on = false
    await nextTick()
    expect(live()).toHaveLength(0)
    box.width = 360
    state.on = true
    await nextTick()
    expect(log.at(-1)).toBe('畫 360')
  })

  it('跟著容器大小的期間，容器標上 data-chart-fit（樣式靠它讓 grid / flex 的格子縮得下去），量之前就要標好', async () => {
    const marked: boolean[] = []
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      marked.push(this.hasAttribute('data-chart-fit'))
      return new DOMRect(0, 0, box.width, box.height)
    })
    const { state } = chart()
    expect(marked.length).toBeGreaterThan(0)
    expect(marked.every(Boolean)).toBe(true)
    const el = document.querySelector('[data-box="a"]')!
    state.on = false
    await nextTick()
    expect(el.hasAttribute('data-chart-fit')).toBe(false)
    state.on = true
    await nextTick()
    expect(el.hasAttribute('data-chart-fit')).toBe(true)
    state.shown = 'b'
    await nextTick()
    expect(el.hasAttribute('data-chart-fit'), '換掉的容器不留標記').toBe(false)
    expect(document.querySelector('[data-box="b"]')!.hasAttribute('data-chart-fit')).toBe(true)
  })

  it('卸載：停止監看，等著的更新也取消', async () => {
    const { log } = chart()
    live()[0].fire()
    expect(vi.getTimerCount()).toBe(1)
    log.length = 0
    wrapper!.unmount()
    expect(live()).toHaveLength(0)
    expect(vi.getTimerCount()).toBe(0)
    expect(log).toEqual([])
  })

  it('沒有 ResizeObserver 的環境：量一次就好，不會壞', () => {
    vi.stubGlobal('ResizeObserver', undefined)
    expect(chart().log).toEqual(['量 437x300', '畫 437', '掛載 437'])
  })

  /** 用 useAutoResize 的圖；auto 時容器的高度是圖自己撐出來的 */
  function resizing(auto: boolean) {
    const drawn: string[] = []
    const Chart = defineComponent({
      props: { width: { type: Number, default: 800 }, height: { type: Number, default: 400 }, autoResize: Boolean, debounceDelay: { type: Number, default: 150 } },
      setup(props) {
        const el = ref<HTMLElement | null>(null)
        const { effectiveWidth, effectiveHeight } = useAutoResize(el, props)
        watchEffect(() => drawn.push(`${effectiveWidth.value}x${effectiveHeight.value}`), { flush: 'post' })
        return () => h('div', { ref: el }, [h('svg', { height: effectiveHeight.value })])
      },
    })
    if (auto) vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function (this: Element) { return Number(this.querySelector('svg')?.getAttribute('height')) })
    if (auto) vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 0, box.width, 0))
    wrapper = mount(Chart, { props: { autoResize: true }, attachTo: document.body })
    return drawn
  }

  it('容器沒有固定高度：高度是 height，之後改也馬上跟著變', async () => {
    const drawn = resizing(true)
    expect(drawn).toEqual(['437x400'])
    await wrapper!.setProps({ height: 550 })
    expect(drawn.at(-1)).toBe('437x550')
    await wrapper!.setProps({ height: 320 })
    expect(drawn.at(-1)).toBe('437x320')
  })

  it('容器有固定高度：改 height 不影響，不會照錯的高度畫', async () => {
    const drawn = resizing(false)
    expect(drawn).toEqual(['437x300'])
    await wrapper!.setProps({ height: 550 })
    expect(new Set(drawn)).toEqual(new Set(['437x300']))
    expect(wrapper!.find('svg').attributes('height')).toBe('300')
  })
})

describe('每張圖的第一個畫面就是容器的大小', () => {
  const propsOf = (c: Component) => (c as { props: Record<string, { default?: unknown }> }).props
  const FOLLOWS = CHART_SAMPLES.filter((s) => 'autoResize' in propsOf(s.component) || s.name === 'ParetoChart')
  let layout: FakeLayout

  beforeEach(() => {
    layout = installFakeLayout()
    layout.setWidth(437)
    // 不做進場動畫：D3 的長條才會馬上到位，可以比較整張圖
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
  })

  function mountAlone(component: Component, props: Record<string, unknown>) {
    wrapper = mount(component, { props: { autoResize: true, debounceDelay: 0, ...props }, attachTo: document.body })
    return wrapper
  }
  /** 容器通知、防抖都跑完 */
  async function settle() {
    for (let i = 0; i < 3; i++) {
      await layout.frames(1)
      await new Promise((r) => setTimeout(r))
    }
  }

  it.each(FOLLOWS.map((s) => [s.name, s] as const))('%s', async (_name, { component, props }) => {
    const chart = mountAlone(component, props)
    // 還沒有任何計時器、畫面更新跑過：瀏覽器第一次畫出來的就是這個
    await nextTick()
    await nextTick()
    const first = chart.html()
    await settle()
    expect(chart.html()).toBe(first)
    // 不超出容器；欄位多時寧可左右捲動的，要在捲動區裡
    const wide = chart.findAll('svg').filter((s) => Number(s.attributes('width')) > 437)
    for (const svg of wide) expect(svg.element.closest('[class*="overflow-x-auto"], [class*="overflow-auto"]')).not.toBeNull()
  })

  /** 高度由內容（列數、項目數）決定，height 只是上限或只用在其中一種檢視 */
  const BY_CONTENT = ['GanttChart', 'StateTimeline', 'DoeEffectsChart']
  /** 高度的 prop 名稱 */
  const sizeProp = (c: Component) => ('totalHeight' in propsOf(c) ? 'totalHeight' : 'height')
  const TALL = FOLLOWS.filter((s) => {
    const own = s.props[sizeProp(s.component)] ?? propsOf(s.component)[sizeProp(s.component)]?.default
    return typeof own === 'number' && own > 100 && !BY_CONTENT.includes(s.name)
  })
  /** height 多 120 時不是剛好長 120 的：一致性圖的兩張在假版面裡上下疊，各長 120；動線圖等比例縮放，寬度不夠時長不滿 */
  const GROWS: Record<string, (grown: number) => boolean> = {
    AttributeAgreementChart: (grown) => grown === 240,
    SpaghettiDiagram: (grown) => grown > 0 && grown <= 120,
  }
  it('檢查的範圍沒有漏掉', () => {
    expect(TALL.length).toBeGreaterThan(40)
    expect(TALL.map((s) => s.name)).toEqual(expect.arrayContaining(['ScatterChart', 'ParallelCoordinatesChart', 'StatusScatterMap', 'WaferMap', 'PieChart', 'NetworkGraph', 'GridFacetChart', 'FacetedChart', 'HistogramChart']))
  })
  it.each(TALL.map((s) => [s.name, s] as const))('%s：容器沒有固定高度時，高度跟著 height，不會越縮越小', async (name, { component, props }) => {
    const chart = mountAlone(component, { ...props, [sizeProp(component)]: 400 })
    await settle()
    const height = layout.heightOf(chart.element)
    expect(height).toBeGreaterThanOrEqual(400)
    await chart.setProps({ [sizeProp(component)]: 520 })
    await nextTick()
    const grown = layout.heightOf(chart.element) - height
    expect((GROWS[name] ?? ((g) => g === 120))(grown), `長高 ${grown}`).toBe(true)
    await settle()
    expect(layout.heightOf(chart.element) - height).toBe(grown)
  })
  // 🔧 原本 ScatterChart、ParallelCoordinatesChart 只剩標題的高度，圖蓋到下面的內容
  it.each(TALL.map((s) => [s.name, s] as const))('%s：沒開 autoResize 也一樣，元件的高度包住整張圖', async (_name, { component, props }) => {
    const chart = mountAlone(component, { ...props, autoResize: false, [sizeProp(component)]: 400 })
    await nextTick()
    expect(layout.heightOf(chart.element)).toBeGreaterThanOrEqual(400)
  })
})
