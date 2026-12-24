import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref, withDirectives, type Ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { useTooltipFit } from '@/components/library/charts/composables/useTooltipFit'
import { tooltipPlacement } from '@/components/library/charts/utils/tooltipPlacement'
import { mouse, pointer } from './plotMouse'

/**
 * 假的版面：外層的框位置固定；提示框照自己的 style 算（跟瀏覽器一樣相對於圖，fixed 時相對於畫面）
 */
interface Frame {
  left: number
  top: number
  width: number
  height: number
  /** 內容比框寬多少（可以左右捲） */
  scrollWidth?: number
  /** transform: scale */
  scale?: number
}
const frames = new Map<Element, Frame>()
/** 提示框不換行時的大小 */
let tipSize = { width: 120, height: 60 }

const isTip = (el: Element) => el.hasAttribute('data-tooltip')
const chartOf = (tip: Element) => tip.parentElement!
const scaleOf = (el: Element) => frames.get(chartOf(el))?.scale ?? 1
function tipBox(el: HTMLElement): { width: number; height: number } {
  const max = parseFloat(el.style.maxWidth)
  const width = Math.min(tipSize.width, Number.isFinite(max) ? max : Infinity)
  return { width, height: tipSize.height * Math.ceil(tipSize.width / width) }
}
function rectOf(el: Element): DOMRect {
  if (!isTip(el)) {
    const f = frames.get(el)
    return f ? new DOMRect(f.left, f.top, f.width, f.height) : new DOMRect()
  }
  const { style } = el as HTMLElement
  const k = scaleOf(el)
  // fixed 相對於畫面；外層有 transform 之類的樣式時相對於它
  const holder = el.closest('[data-holds-fixed]')
  const origin = style.position !== 'fixed' ? rectOf(chartOf(el)) : holder ? rectOf(holder) : { left: 0, top: 0 }
  const { width, height } = tipBox(el as HTMLElement)
  return new DOMRect(origin.left + parseFloat(style.left) * k, origin.top + parseFloat(style.top) * k, width * k, height * k)
}
const local = (el: Element, side: 'width' | 'height') => (isTip(el) ? tipBox(el as HTMLElement)[side] : (frames.get(el)?.[side] ?? 0) / (frames.get(el)?.scale ?? 1))

let screenSize = { width: 800, height: 600 }
beforeEach(() => {
  tipSize = { width: 120, height: 60 }
  screenSize = { width: 800, height: 600 }
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return rectOf(this)
  })
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return local(this, 'width')
  })
  vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function (this: HTMLElement) {
    return isTip(this) ? chartOf(this) : null
  })
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(function (this: Element) {
    return this === document.documentElement ? screenSize.width : local(this, 'width')
  })
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function (this: Element) {
    return this === document.documentElement ? screenSize.height : local(this, 'height')
  })
  vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockImplementation(function (this: Element) {
    return frames.get(this)?.scrollWidth ?? local(this, 'width')
  })
})
let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  frames.clear()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

interface Setup {
  chart?: Frame
  /** 圖外面的框（由外到內），CSS 寫在 style */
  around?: { frame: Frame; style: string }[]
  modifiers?: Record<string, boolean>
}
interface Scene {
  /** 打開或換一筆：--tip-* 的座標（相對於圖） */
  open: (x: number, y: number, mark?: { w?: number; h?: number }) => Promise<void>
  close: () => Promise<void>
  /** 換成別的樣式（自訂提示框） */
  style: Ref<Record<string, string | undefined> | null>
  tip: () => HTMLElement
  box: () => { left: number; top: number; right: number; bottom: number }
  svg: SVGElement
  button: HTMLButtonElement
}

function scene({ chart = { left: 100, top: 100, width: 400, height: 300 }, around = [], modifiers = {} }: Setup = {}): Scene {
  const style = ref<Record<string, string | undefined> | null>(null)
  let host: HTMLElement = document.body
  for (const { frame, style: css } of around) {
    const box = document.createElement('div')
    box.setAttribute('style', css)
    if (!css.includes('overflow')) box.setAttribute('data-holds-fixed', '')
    host.appendChild(box)
    frames.set(box, frame)
    host = box
  }
  wrapper = mount(
    defineComponent({
      setup() {
        const vTip = useTooltipFit()
        return () =>
          h('div', { 'data-chart': '' }, [
            h('svg', { xmlns: 'http://www.w3.org/2000/svg' }),
            h('button', { type: 'button' }),
            style.value && withDirectives(h('div', { 'data-tooltip': '', style: style.value }), [[vTip, undefined, '', modifiers]]),
          ])
      },
    }),
    { attachTo: host }
  )
  const el = wrapper.element as HTMLElement
  frames.set(el, chart)
  const tip = () => el.querySelector<HTMLElement>('[data-tooltip]')!
  return {
    style,
    async open(x, y, mark) {
      style.value = tooltipPlacement(x, y, chart.width, chart.height, mark)
      await nextTick()
    },
    async close() {
      style.value = null
      await nextTick()
    },
    tip,
    box() {
      const { left, top, right, bottom } = rectOf(tip())
      return { left, top, right, bottom }
    },
    svg: el.querySelector('svg')!,
    button: el.querySelector('button')!,
  }
}
/** 滑鼠移到圖上（視窗座標）：瀏覽器先送 pointerover，才送 mouseenter（提示框打開） */
const over = (el: Element, x: number, y: number, init: PointerEventInit = {}) => pointer(el, 'pointerover', x, y, { buttons: 0, ...init })
const move = (el: Element, x: number, y: number, init: PointerEventInit = {}) => pointer(el, 'pointermove', x, y, { buttons: 0, ...init })
const key = (name: string) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }))
const covers = (box: { left: number; top: number; right: number; bottom: number }, x: number, y: number) => box.left < x && box.right > x && box.top < y && box.bottom > y

describe('v-tip：照實際大小放', () => {
  it('放在標記的右下；靠右邊時換到左邊，不蓋到標記', async () => {
    const s = scene()
    await s.open(100, 80)
    expect(s.box()).toEqual({ left: 212, top: 192, right: 332, bottom: 252 })
    await s.open(350, 80)
    expect(s.box().right).toBe(100 + 350 - 12)
    // 小的提示框放得下，就不必換邊（估計的大小是 200）
    tipSize = { width: 30, height: 20 }
    await s.open(350.5, 80)
    expect(s.box().left).toBeGreaterThan(100 + 350)
  })

  it('放在標記外面；圖裡放不下時可以超出圖，但不超出畫面', async () => {
    const s = scene({ chart: { left: 600, top: 100, width: 180, height: 60 } })
    await s.open(90, 30, { w: 160, h: 40 })
    const box = s.box()
    expect(covers(box, 690, 130)).toBe(false)
    expect(box.right).toBeLessThanOrEqual(796)
    expect(box.left).toBeGreaterThanOrEqual(4)
  })

  it('比畫面還寬：壓到畫面的寬度、換行', async () => {
    tipSize = { width: 900, height: 20 }
    const s = scene()
    await s.open(100, 80)
    expect(s.tip().style.whiteSpace).toBe('normal')
    expect(s.box()).toMatchObject({ left: 4, right: 796 })
    // 換到短的一筆就恢復成一行
    tipSize = { width: 100, height: 20 }
    await s.open(120, 80)
    expect(s.tip().style.whiteSpace).toBe('')
    expect(s.tip().style.maxWidth).toBe('')
  })

  it('left：先放左邊', async () => {
    const s = scene({ modifiers: { left: true } })
    await s.open(200, 80)
    expect(s.box().right).toBe(100 + 200 - 12)
  })

  it('outside：整個容器都讓開，放在上方，放不下才放下方；--tip-x 可以寫 %', async () => {
    const chart = { left: 200, top: 300, width: 200, height: 36 }
    const s = scene({ chart, modifiers: { outside: true } })
    s.style.value = { left: '0px', '--tip-x': '50%' }
    await nextTick()
    expect(s.box().bottom).toBe(300 - 12)
    expect((s.box().left + s.box().right) / 2).toBe(300)
    chart.top = 20
    s.style.value = { left: '0px', '--tip-x': '40%' }
    await nextTick()
    expect(s.box().top).toBe(20 + 36 + 12)
  })

  it('圖被縮放（簡報、縮圖）時照縮放後的大小算', async () => {
    const s = scene({ chart: { left: 100, top: 100, width: 200, height: 150, scale: 0.5 } })
    await s.open(100, 80)
    // 標記在畫面上的 (150, 140)
    expect(s.box()).toMatchObject({ left: 162, top: 152, right: 222, bottom: 182 })
    expect(s.tip().style.left).toBe('124px')
  })

  it('手機放大網頁時，只放在看得到的那一塊', async () => {
    vi.stubGlobal('visualViewport', { offsetLeft: 0, offsetTop: 0, width: 260, height: 600 })
    const s = scene()
    await s.open(100, 80)
    expect(s.box().right).toBeLessThanOrEqual(256)
  })

  it('還沒有版面、或自訂樣式沒有給 --tip-x：不動原本的位置', async () => {
    const s = scene()
    s.style.value = { left: '7px', top: '9px' }
    await nextTick()
    expect(s.tip().style.left).toBe('7px')
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(0)
    await s.open(100, 80)
    expect(s.tip().style.left).toBe('112px')
    expect(s.tip().style.top).toBe('92px')
  })
})

describe('v-tip：不擋住游標', () => {
  it('打開的那一刻就讓開游標（pointerover 比 mouseenter 早）', async () => {
    const s = scene()
    over(s.svg, 230, 200)
    await s.open(100, 80, { w: 40, h: 40 })
    expect(s.box().left).toBe(230 + 12)
  })

  it('同一塊裡移動：蓋到游標才換位置', async () => {
    const s = scene()
    over(s.svg, 200, 180)
    await s.open(100, 80, { w: 40, h: 40 })
    const first = s.box()
    move(s.svg, 205, 182)
    expect(s.box()).toEqual(first)
    move(s.svg, 228, 200)
    expect(s.box()).not.toEqual(first)
    expect(covers(s.box(), 228, 200)).toBe(false)
  })

  it('標記很大：跟著游標走；在別張圖上移動不影響', async () => {
    const s = scene()
    over(s.svg, 150, 150)
    await s.open(200, 150, { w: 400, h: 300 })
    const first = s.box()
    expect(first.left - 150).toBeLessThan(100)
    move(document.body, 160, 390)
    expect(s.box()).toEqual(first)
    move(s.svg, 160, 300)
    expect(Math.abs(s.box().top - 300)).toBeLessThan(100)
  })

  it('手指：放在上面', async () => {
    const s = scene()
    pointer(s.svg, 'pointerdown', 300, 300, { pointerType: 'touch' })
    await s.open(200, 200)
    expect(s.box().bottom).toBeLessThanOrEqual(300 - 24)
  })

  it('改用鍵盤後不管游標停在哪；只按 Shift 不算', async () => {
    const s = scene()
    over(s.svg, 230, 200)
    key('Shift')
    await s.open(100, 80, { w: 40, h: 40 })
    expect(s.box().left).toBe(242)
    key('ArrowRight')
    await s.open(101, 80, { w: 40, h: 40 })
    expect(s.box().left).toBe(100 + 101 + 20 + 12)
  })

  it('手指開始捲動頁面後，原本的位置不再算數', async () => {
    const s = scene()
    pointer(s.svg, 'pointerdown', 300, 300, { pointerType: 'touch' })
    pointer(s.svg, 'pointercancel', 300, 300, { pointerType: 'touch' })
    await s.open(200, 200)
    expect(s.box()).toMatchObject({ left: 312, top: 312 })
  })

  it('從按鈕、表格的列打開的：照標記放，不靠到游標旁邊', async () => {
    const s = scene()
    over(s.button, 110, 380)
    await s.open(200, 0, { h: 10 })
    expect(s.box().top).toBe(100 + 12)
  })
})

describe('v-tip：會切掉內容的框', () => {
  // jsdom 不會把 overflow 拆成 x 與 y
  const card = (frame: Frame, style = 'overflow-x: hidden; overflow-y: hidden') => ({ frame, style })

  it('框裡放得下就放在框裡', async () => {
    const s = scene({ chart: { left: 100, top: 100, width: 600, height: 300 }, around: [card({ left: 100, top: 100, width: 300, height: 300, scrollWidth: 600 }, 'overflow-x: auto')] })
    await s.open(250, 80)
    expect(s.box().right).toBe(100 + 250 - 12)
    expect(s.tip().style.position).toBe('')
  })

  it('框裡放不下：固定在畫面上，完整看得到；換到放得下的地方就收回來', async () => {
    const s = scene({ chart: { left: 100, top: 100, width: 300, height: 150 }, around: [card({ left: 100, top: 100, width: 300, height: 150 })] })
    tipSize = { width: 200, height: 60 }
    await s.open(150, 40, { w: 120, h: 80 })
    expect(s.tip().style.position).toBe('fixed')
    expect(s.box().left).toBe(100 + 210 + 12)
    // 左上角的座標是視窗座標
    expect(s.tip().style.left).toBe('322px')
    await s.open(20, 40, { w: 20, h: 20 })
    expect(s.tip().style.position).toBe('')
    expect(s.box()).toMatchObject({ left: 142, right: 342 })
  })

  it('提示框比框還寬：不換行，跳出去', async () => {
    const s = scene({ chart: { left: 100, top: 100, width: 100, height: 300 }, around: [card({ left: 100, top: 100, width: 100, height: 300 })] })
    await s.open(50, 80)
    expect(s.tip().style.position).toBe('fixed')
    expect(s.tip().style.whiteSpace).toBe('')
    expect(s.box().left).toBe(162)
  })

  const HOLDS = [
    ['transform', 'transform: scale(1)'],
    ['filter', 'filter: blur(0px)'],
    ['will-change', 'will-change: transform'],
    ['contain', 'contain: paint'],
  ]
  it.each(HOLDS)('卡片裡的圖有 %s：跳不出卡片，留在裡面、不被切掉', async (_, style) => {
    const frame = { left: 100, top: 100, width: 300, height: 150 }
    const s = scene({ chart: frame, around: [card(frame), card(frame, style)] })
    tipSize = { width: 200, height: 60 }
    await s.open(150, 40, { w: 120, h: 80 })
    expect(s.tip().style.position).toBe('')
    const box = s.box()
    expect(box.left).toBeGreaterThanOrEqual(100)
    expect(box.right).toBeLessThanOrEqual(400)
    expect(box.top).toBeGreaterThanOrEqual(100)
    expect(box.bottom).toBeLessThanOrEqual(250)
  })
  it.each(HOLDS)('%s 在卡片外面：跳得出去，位置也對', async (_, style) => {
    const frame = { left: 100, top: 100, width: 300, height: 150 }
    const s = scene({ chart: frame, around: [card({ left: 60, top: 60, width: 500, height: 400 }, style), card(frame)] })
    tipSize = { width: 200, height: 60 }
    await s.open(150, 40, { w: 120, h: 80 })
    expect(s.tip().style.position).toBe('fixed')
    expect(s.box().left).toBe(100 + 210 + 12)
  })

  it('標記還沒捲到（別張圖同步過來的）：留在標記旁邊，不硬拉進來', async () => {
    const s = scene({ chart: { left: 100, top: 100, width: 900, height: 300 }, around: [card({ left: 100, top: 100, width: 300, height: 300, scrollWidth: 900 }, 'overflow-x: auto')] })
    await s.open(700, 80)
    expect(s.box().left).toBe(100 + 700 + 12)
    expect(s.tip().style.position).toBe('')
  })

  it('左右捲動之後重新放；頁面上下捲時，只有固定在畫面上的要重放', async () => {
    const scroller: Frame = { left: 100, top: 100, width: 300, height: 300, scrollWidth: 600 }
    const chart: Frame = { left: 100, top: 100, width: 600, height: 300 }
    const s = scene({ chart, around: [card(scroller, 'overflow-x: auto')] })
    const box = document.body.firstElementChild!
    await s.open(250, 80)
    expect(s.box().right).toBe(338)
    // 捲了 200：標記到了左邊
    chart.left = -100
    box.dispatchEvent(new Event('scroll'))
    expect(s.box().left).toBe(-100 + 250 + 12)

    const style = s.tip().getAttribute('style')
    document.dispatchEvent(new Event('scroll'))
    expect(s.tip().getAttribute('style')).toBe(style)
  })

  it('固定在畫面上的提示框，頁面上下捲時跟著圖走', async () => {
    const frame: Frame = { left: 100, top: 300, width: 100, height: 200 }
    const s = scene({ chart: frame, around: [card(frame)] })
    await s.open(50, 80)
    const { top } = s.box()
    frame.top = 250
    document.dispatchEvent(new Event('scroll'))
    expect(s.tip().style.position).toBe('fixed')
    expect(s.box().top).toBe(top - 50)
  })
})

describe('v-tip：收乾淨', () => {
  it('最後一張圖卸載後，頁面上不留監聽', async () => {
    const add = vi.spyOn(document, 'addEventListener')
    const remove = vi.spyOn(document, 'removeEventListener')
    const s = scene()
    await s.open(100, 80)
    await s.close()
    expect(() => mouse(document.body, 'pointermove', 1, 1)).not.toThrow()
    const added = add.mock.calls.map(([type]) => type).sort()
    expect(added).toEqual(expect.arrayContaining(['keydown', 'pointercancel', 'pointerdown', 'pointermove', 'pointerover', 'scroll']))
    wrapper!.unmount()
    wrapper = null
    expect(remove.mock.calls.map(([type]) => type).sort()).toEqual(added)
  })

  it('兩張圖共用一組監聽：卸載一張，另一張照樣動', async () => {
    const s = scene()
    const first = wrapper!
    const t = scene({ chart: { left: 0, top: 0, width: 400, height: 300 } })
    first.unmount()
    expect(s.svg.isConnected).toBe(false)
    over(t.svg, 130, 100)
    await t.open(100, 80, { w: 40, h: 40 })
    expect(t.box().left).toBe(142)
  })

  it('自己一層：游標移動時只搬動它，不重畫底下的圖', async () => {
    const s = scene()
    await s.open(100, 80)
    expect(s.tip().style.willChange).toBe('transform')
  })
})
