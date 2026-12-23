import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import { ChptChartFrame } from '@/components/library'
import { useSideScroll } from '@/components/library/charts/composables/useSideScroll'
import { inSideScroll, sideScroller } from '@/components/library/charts/utils/sideScroll'
import { installFakeLayout, type FakeLayout } from './fakeLayout'
import { pointer } from './plotMouse'
import { CHART_SAMPLES } from './samples'

let layout: FakeLayout
let wrapper: VueWrapper | null = null
beforeEach(() => {
  layout = installFakeLayout()
  Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: 1 })
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('style')
  Reflect.deleteProperty(navigator, 'maxTouchPoints')
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** 使用端自己包的容器 */
const box = (style: string, ...children: Element[]) => {
  const el = document.createElement('div')
  el.setAttribute('style', style)
  el.append(...children)
  return el
}

describe('sideScroller：外面左右捲的框', () => {
  const chart = () => document.createElement('div')

  it('最近的一個；都沒有的話是整個頁面', () => {
    const el = chart()
    const inner = box('overflow-x: auto', box('', el))
    document.body.append(box('overflow-x: scroll', inner))
    expect(sideScroller(el)).toBe(inner)
    inner.style.overflowX = ''
    expect(sideScroller(el)).toBe(inner.parentElement)
    inner.parentElement!.style.overflowX = ''
    expect(sideScroller(el)).toBe(document.documentElement)
  })

  it('先遇到會切掉內容的容器：沒有東西可以捲', () => {
    const el = chart()
    const clip = box('overflow-x: hidden', el)
    document.body.append(box('overflow-x: auto', clip))
    expect(sideScroller(el)).toBeNull()
    clip.style.overflowX = 'clip'
    expect(sideScroller(el)).toBeNull()
    clip.style.overflowX = ''
    document.documentElement.style.overflowX = 'hidden'
    expect(sideScroller(el)).toBe(clip.parentElement)
    clip.parentElement!.style.overflowX = ''
    expect(sideScroller(el)).toBeNull()
  })
})

describe('useSideScroll：圖比外面左右捲的框寬才標', () => {
  let check: () => void
  const width = ref(640)
  /** 640 寬的圖放進 parent */
  function put(parent: HTMLElement): HTMLElement {
    document.body.append(parent)
    wrapper = mount(
      {
        setup() {
          const root = ref<HTMLElement | null>(null)
          ;({ check } = useSideScroll(root))
          // 固定寬度的圖：容器變寬變窄，它自己的大小都不變
          return () => h('div', { ref: root, style: { width: `${width.value}px` } }, [h('svg', { width: width.value, height: 100 })])
        },
      },
      { attachTo: parent }
    )
    return wrapper.element as HTMLElement
  }
  beforeEach(() => (width.value = 640))

  it('一掛上就標好；框變寬、放得下時拿掉', async () => {
    const parent = box('overflow-x: auto; width: 300px')
    const el = put(parent)
    expect(inSideScroll(el.firstElementChild!)).toBe(true)
    parent.style.width = '700px'
    await layout.frames()
    expect(inSideScroll(el.firstElementChild!)).toBe(false)
    parent.style.width = '400px'
    await layout.frames()
    expect(el.hasAttribute('data-side-scroll')).toBe(true)
  })

  it('圖放得下，是旁邊別的東西太寬：不標，照樣可以框選', () => {
    width.value = 280
    const el = put(box('overflow-x: auto; width: 300px', box('width: 900px')))
    expect(el.hasAttribute('data-side-scroll')).toBe(false)
  })

  it('直接放在頁面上、比畫面寬：捲的是頁面', async () => {
    layout.setWidth(360)
    const el = put(box(''))
    expect(el.hasAttribute('data-side-scroll')).toBe(true)
    layout.setWidth(900)
    await layout.frames()
    expect(el.hasAttribute('data-side-scroll')).toBe(false)
  })

  it('容器之後才變成可以捲：碰到圖時再看一次；換了框就盯著新的框', async () => {
    layout.setWidth(1200)
    const parent = box('width: 300px')
    const el = put(parent)
    expect(el.hasAttribute('data-side-scroll')).toBe(false)
    parent.style.overflowX = 'auto'
    check()
    expect(el.hasAttribute('data-side-scroll')).toBe(true)
    parent.style.width = '800px'
    await layout.frames()
    expect(el.hasAttribute('data-side-scroll')).toBe(false)
  })

  it('沒有觸控螢幕時不做事；卸載後不留下觀察', async () => {
    const el = put(box('overflow-x: auto; width: 300px'))
    expect(layout.observing()).toBeGreaterThan(0)
    wrapper!.unmount()
    wrapper = null
    expect(layout.observing()).toBe(0)
    expect(el.isConnected).toBe(false)
    Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: 0 })
    expect(put(box('overflow-x: auto; width: 300px')).hasAttribute('data-side-scroll')).toBe(false)
    expect(layout.observing()).toBe(0)
  })
})

/** 會擋住手指左右滑的圖：圖面有 touch-pan-y，或 d3 的框選、縮放 */
const SOURCES = import.meta.glob<string>('/src/components/library/charts/*.vue', { query: '?raw', import: 'default', eager: true })
const HOLDS = CHART_SAMPLES.filter(({ name }) => /touch-pan-y|letPageScroll|--chart-pan|DualAxisComboChart/.test(SOURCES[`/src/components/library/charts/${name}.vue`]))

describe('固定寬度的圖放在左右捲的容器裡：手指左右滑是捲容器', () => {
  const props = (s: (typeof CHART_SAMPLES)[number]) => ({ ...s.props, width: 640, autoResize: false })
  /** 擋住左右滑、又沒有標記的元素 */
  const stuck = (root: Element) =>
    [...root.querySelectorAll('.touch-pan-y, [style*="touch-action"]')]
      .filter((e) => (e.classList.contains('touch-pan-y') || (e as HTMLElement).style.touchAction.includes('pan-y')) && !inSideScroll(e))
      .map((e) => `${e.tagName} ${e.getAttribute('class')}`)

  it('名單沒有漏掉', () => {
    expect(HOLDS.length).toBeGreaterThan(30)
  })

  it.each(HOLDS.map((s) => [s.name, s] as const))('%s', async (_name, s) => {
    layout.setWidth(1200)
    const parent = document.body.appendChild(box('overflow-x: auto; width: 285px'))
    wrapper = mount(s.component, { props: props(s), attachTo: parent })
    await flushPromises()
    await layout.frames(2)
    // 🔧 原本框選的圖都先拿去框選，旁邊的內容用手指到不了
    expect(stuck(wrapper.element)).toEqual([])
    // 平板上放得下：照樣框選、十字線跟著手指
    parent.style.width = '1000px'
    await layout.frames(2)
    expect(wrapper.element.closest('[data-side-scroll]')).toBeNull()
    expect(wrapper.element.querySelector('[data-side-scroll]')).toBeNull()
  })

  it('外框裡也一樣，而且看得出旁邊還有', async () => {
    const s = CHART_SAMPLES.find((c) => c.name === 'ScatterChart')!
    layout.setWidth(285)
    wrapper = mount(ChptChartFrame, { props: { title: '散佈圖' }, slots: { default: () => h(s.component, props(s)) }, attachTo: document.body })
    await layout.frames()
    const body = wrapper.find('.chpt-chart-frame-body')
    expect(body.element.nextElementSibling!.classList).toContain('chart-edges')
    expect(body.attributes()).toHaveProperty('data-more-end')
    expect(stuck(wrapper.element)).toEqual([])
    layout.setWidth(900)
    await layout.frames()
    expect(body.attributes()).not.toHaveProperty('data-more-end')
  })

  it('捲容器的時候，十字線不跟著手指跑；放得下時跟', async () => {
    const s = CHART_SAMPLES.find((c) => c.name === 'StackedAreaChart')!
    layout.setWidth(1200)
    const parent = document.body.appendChild(box('overflow-x: auto; width: 285px'))
    wrapper = mount(s.component, { props: props(s), attachTo: parent })
    await flushPromises()
    const slide = async () => {
      const hit = wrapper!.find('[data-hit]').element
      const finger = { pointerType: 'touch', pointerId: 7 }
      // 先點圖外面，收起上一次的提示框
      pointer(document.body, 'pointerdown', 0, 0, finger)
      pointer(document.body, 'pointerup', 0, 0, finger)
      pointer(hit, 'pointerdown', 300, 80, finger)
      pointer(hit, 'pointermove', 260, 80, finger)
      await flushPromises()
      const shown = wrapper!.find('[data-tooltip]').exists()
      pointer(hit, 'pointerup', 260, 80, finger)
      return shown
    }
    expect(await slide()).toBe(false)
    parent.style.width = '1000px'
    await layout.frames(2)
    expect(await slide()).toBe(true)
    // 容器的樣式改了、大小沒變：沒有通知，碰到圖時才知道，下一次就對了
    parent.style.cssText = 'width: 1000px'
    parent.append(box('width: 285px; overflow-x: auto', wrapper.element))
    const marked = () => inSideScroll(wrapper!.find('[data-hit]').element)
    expect(marked()).toBe(false)
    await slide()
    expect(marked()).toBe(true)
    expect(await slide()).toBe(false)
  })
})
