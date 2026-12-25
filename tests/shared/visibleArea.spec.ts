import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, watch, withDirectives, type Directive } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { bringAboveKeyboard, useVisibleArea, vAboveKeyboard, visibleArea } from '@/components/library/shared/visibleArea'
import { vStayInView } from '@/components/library/shared/stayInView'
import { fakeKeyboard, layout } from './keyboard'

let w: VueWrapper | undefined
let keyboard: ReturnType<typeof fakeKeyboard>
beforeEach(() => {
  keyboard = fakeKeyboard(800)
})
afterEach(() => {
  w?.unmount()
  w = undefined
  keyboard.restore()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
  document.body.style.overflowY = ''
})

/** 一個元件，裡面是 render 的樣子 */
const show = (render: () => ReturnType<typeof h>) => (w = mount({ render } as never, { attachTo: document.body }))
const frame = () => new Promise((done) => requestAnimationFrame(done))

describe('visibleArea：扣掉螢幕鍵盤', () => {
  it('鍵盤打開時只有它上面那一塊；畫面往下移時跟著走', () => {
    expect(visibleArea()).toEqual({ top: 0, bottom: 800, keyboard: false })
    keyboard.open(300)
    expect(visibleArea()).toEqual({ top: 0, bottom: 500, keyboard: true })
    keyboard.pan(120)
    expect(visibleArea()).toEqual({ top: 120, bottom: 620, keyboard: true })
    keyboard.close()
    expect(visibleArea()).toEqual({ top: 0, bottom: 800, keyboard: false })
  })

  it('網址列收合（看得到的變高）、差一點點都不是鍵盤', () => {
    keyboard.set({ height: 860 })
    expect(visibleArea().keyboard).toBe(false)
    keyboard.set({ height: 770 })
    expect(visibleArea().keyboard).toBe(false)
  })

  it('用兩根手指放大：不是鍵盤；放大又打字時不跟著畫面移動', () => {
    keyboard.set({ height: 400, scale: 2, offsetTop: 100 })
    expect(visibleArea()).toEqual({ top: 0, bottom: 800, keyboard: false })
    keyboard.set({ height: 250, scale: 2, offsetTop: 100 })
    expect(visibleArea()).toEqual({ top: 0, bottom: 500, keyboard: true })
  })

  it('沒有 visualViewport 的舊瀏覽器照視窗大小', () => {
    keyboard.restore()
    expect(visibleArea()).toEqual({ top: 0, bottom: window.innerHeight, keyboard: false })
    show(() => withDirectives(h('div', { style: 'position: fixed' }), [[vAboveKeyboard]]))
    expect((w!.element as HTMLElement).style.marginBottom).toBe('')
  })

  it('useVisibleArea：跟鍵盤無關的（拉視窗、放大）不通知；卸載後不再聽', () => {
    const seen = vi.fn()
    const Box = defineComponent({
      setup() {
        const area = useVisibleArea()
        watch(area, (now) => seen(now.bottom), { flush: 'sync' })
        return () => h('div')
      },
    })
    w = mount(Box)
    seen.mockClear()
    keyboard.set({ height: 790 })
    keyboard.set({ height: 400, scale: 2 })
    expect(seen).not.toHaveBeenCalled()
    keyboard.set({ height: 500, scale: 1 })
    keyboard.set({ height: 800 })
    expect(seen.mock.calls.map(([bottom]) => bottom)).toEqual([500, 800])
    w.unmount()
    keyboard.open(300)
    expect(seen).toHaveBeenCalledTimes(2)
  })
})

describe('v-above-keyboard', () => {
  /** 固定在畫面上的元素：外距多少就變矮、往上多少 */
  function fixed(style: string, top: number, bottom: number) {
    show(() => withDirectives(h('div', { style: `position: fixed; ${style}` }), [[vAboveKeyboard]]))
    const el = w!.element as HTMLElement
    layout(el, () => ({ top: top + (parseFloat(el.style.marginTop) || 0), bottom: bottom - (parseFloat(el.style.marginBottom) || 0) }))
    return el
  }

  it('蓋滿畫面的：縮到鍵盤上面，跟著看得到的地方走，收起來就還原', () => {
    const el = fixed('top: 0; bottom: 0', 0, 800)
    expect(el.style.marginBottom).toBe('')
    keyboard.open(300)
    expect([el.style.marginTop, el.style.marginBottom]).toEqual(['0px', '300px'])
    keyboard.pan(100)
    expect([el.style.marginTop, el.style.marginBottom]).toEqual(['100px', '200px'])
    keyboard.close()
    expect([el.style.marginTop, el.style.marginBottom]).toEqual(['', ''])
  })

  it('貼在底部、自己有外距的：移到鍵盤上面，離邊緣一樣遠', () => {
    const el = fixed('bottom: 24px; margin-bottom: 10px', 700, 776)
    keyboard.open(300)
    // 底部 24px、外距 10px 都還在
    expect(el.style.marginBottom).toBe('310px')
    keyboard.close()
    expect(el.style.marginBottom).toBe('10px')
  })

  it('網址列收合時 position: fixed 的範圍比較高：照實際的底部算', () => {
    const el = fixed('top: 0; bottom: 0', 0, 860)
    keyboard.open(300)
    expect(el.style.marginBottom).toBe('360px')
  })

  it('打開時鍵盤已經開著：馬上就在鍵盤上面', () => {
    keyboard.open(300)
    layoutAll(0, 800)
    show(() => withDirectives(h('div', { style: 'position: fixed; top: 0; bottom: 0' }), [[vAboveKeyboard]]))
    expect((w!.element as HTMLElement).style.marginBottom).toBe('300px')
  })

  it('不是 position: fixed 的不動', () => {
    show(() => withDirectives(h('div', { style: 'position: absolute' }), [[vAboveKeyboard]]))
    keyboard.open(300)
    expect((w!.element as HTMLElement).style.marginBottom).toBe('')
  })

  it('只剩一小條（橫拿手機）時標出來', () => {
    const el = fixed('top: 0; bottom: 0', 0, 800)
    keyboard.open(300)
    expect(el.hasAttribute('data-cramped')).toBe(false)
    keyboard.open(600)
    expect(el.hasAttribute('data-cramped')).toBe(true)
    keyboard.close()
    expect(el.hasAttribute('data-cramped')).toBe(false)
  })

  it('正在打的那一格捲到看得到的地方；已經看得到、鍵盤收起來時不捲', async () => {
    show(() =>
      withDirectives(h('div', { style: 'position: fixed; top: 0; bottom: 0' }, [h('div', { style: 'overflow-y: auto' }, [h('input'), h('textarea')])]), [[vAboveKeyboard]])
    )
    const [body, input, tall] = ['div div div', 'input', 'textarea'].map((s) => document.querySelector<HTMLElement>(s)!)
    const by = scrollable(body)
    layout(body, () => ({ top: 60, bottom: 400 }))
    layout(input, () => ({ top: 420, bottom: 460 }))
    input.focus()
    keyboard.open(300)
    // 下緣 460 + 8 要到 400
    expect(by.splice(0)).toEqual([68])
    layout(input, () => ({ top: 20, bottom: 60 }))
    keyboard.open(320)
    expect(by.splice(0)).toEqual([-48])
    layout(input, () => ({ top: 200, bottom: 240 }))
    keyboard.open(300)
    keyboard.pan(50)
    keyboard.close()
    // 比框還高的：看得到開頭
    layout(tall, () => ({ top: 100, bottom: 900 }))
    tall.focus()
    keyboard.open(300)
    expect(by).toEqual([32])
    // 焦點不在裡面
    tall.blur()
    keyboard.open(320)
    expect(by).toHaveLength(1)
  })
})

describe('清單被鍵盤蓋住時捲上來', () => {
  let page: number[]
  beforeEach(() => {
    page = []
    window.scrollBy = ((options: ScrollToOptions) => page.push(options.top!)) as never
  })
  /** 外層 > 包住輸入框的 > 清單 */
  function list(host: [number, number], panel: [number, number], outer = '') {
    document.body.innerHTML = `<main style="${outer}"><div><ul></ul></div></main>`
    const [main, box, ul] = ['main', 'div', 'ul'].map((s) => document.querySelector<HTMLElement>(s)!)
    layout(box, () => ({ top: host[0], bottom: host[1] }))
    layout(ul, () => ({ top: panel[0], bottom: panel[1] }))
    return { main, ul }
  }

  it('捲到看得到；輸入框也留著', () => {
    const { ul } = list([400, 440], [444, 700])
    bringAboveKeyboard(ul)
    expect(page).toEqual([])
    keyboard.open(300)
    bringAboveKeyboard(ul)
    // 700 + 8 - 500；輸入框在 400，還有 392 可以捲
    expect(page.splice(0)).toEqual([208])
    // 清單太長：輸入框捲到最上面就停
    layout(ul, () => ({ top: 444, bottom: 1200 }))
    bringAboveKeyboard(ul)
    expect(page.splice(0)).toEqual([392])
    // 外面還包了標籤：留清單旁邊那一格就好
    list([100, 440], [444, 1200])
    bringAboveKeyboard(document.querySelector('ul')!)
    expect(page.splice(0)).toEqual([380])
  })

  it('往上開的：上面被切掉時往下捲；看得到、沒打開的不動', () => {
    const { ul } = list([300, 340], [-20, 296])
    keyboard.open(300)
    bringAboveKeyboard(ul)
    expect(page.splice(0)).toEqual([-28])
    layout(ul, () => ({ top: 10, bottom: 296 }))
    bringAboveKeyboard(ul)
    layout(ul, () => ({ top: 0, bottom: 0 }))
    bringAboveKeyboard(ul)
    // 使用者已經把輸入框捲走了：不搶回來
    list([-200, -160], [-150, 700])
    bringAboveKeyboard(document.querySelector('ul')!)
    expect(page).toEqual([])
  })

  it('在捲動區裡：先捲裡面的，不夠再捲頁面', () => {
    const { main, ul } = list([400, 440], [444, 700], 'overflow-y: auto')
    const inner = scrollable(main)
    layout(main, () => ({ top: 100, bottom: 600 }))
    keyboard.open(300)
    bringAboveKeyboard(ul)
    expect(inner).toEqual([208])
    expect(page).toEqual([208])
  })

  it('在固定的視窗裡、頁面鎖住時，不捲後面的頁面', () => {
    keyboard.open(300)
    bringAboveKeyboard(list([400, 440], [444, 700], 'position: fixed').ul)
    document.body.style.overflowY = 'hidden'
    bringAboveKeyboard(list([400, 440], [444, 700]).ul)
    expect(page).toEqual([])
  })

  it('v-stay-in-view：鍵盤打開時自己捲；只是移動畫面、收起來不捲', async () => {
    const directive: [Directive] = [vStayInView]
    show(() => h('div', [withDirectives(h('ul'), [directive])]))
    layout(document.querySelector('div div')!, () => ({ top: 400, bottom: 440 }))
    layout(document.querySelector('ul')!, () => ({ top: 444, bottom: 700 }))
    keyboard.open(300)
    await frame()
    expect(page).toEqual([208])
    keyboard.pan(50)
    keyboard.close()
    await frame()
    expect(page).toHaveLength(1)
    w!.unmount()
    w = undefined
    keyboard.open(300)
    await frame()
    expect(page).toHaveLength(1)
    await nextTick()
  })
})

/** 所有元素都在這個範圍（掛上之前還拿不到元素） */
function layoutAll(top: number, bottom: number): void {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ top, bottom, left: 0, right: 300, width: 300, height: bottom - top, x: 0, y: top, toJSON: () => ({}) })
}
/** 內容比框高，捲了多少記下來 */
function scrollable(el: HTMLElement): number[] {
  const by: number[] = []
  Object.defineProperties(el, { clientHeight: { value: 300, configurable: true }, scrollHeight: { value: 2000, configurable: true } })
  el.scrollBy = ((options: ScrollToOptions) => by.push(options.top!)) as never
  return by
}
