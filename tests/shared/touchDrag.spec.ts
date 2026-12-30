import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { isTouch, useEdgeScroll, useLongPress, useTouchHold, type EdgeScrollOptions } from '@/components/library/shared/touchDrag'

const mounted: VueWrapper[] = []
beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'] }))
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.useRealTimers()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

const point = (type: string, x = 0, y = 0, extra: PointerEventInit = {}) =>
  new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, ...extra })
const plain = (type: string) => new Event(type, { bubbles: true, cancelable: true })

/** 一個外框，裡面一顆按鈕 */
function setup<T>(use: (root: () => HTMLElement | null) => T, style = '') {
  let api!: T
  const root = ref<HTMLElement | null>(null)
  const w = mount(
    {
      setup() {
        api = use(() => root.value)
        return () => h('div', { ref: root, style }, [h('button')])
      },
    },
    { attachTo: document.body }
  )
  mounted.push(w)
  return { api, w, root: root.value!, button: w.find('button').element }
}

describe('isTouch', () => {
  it('手指、觸控筆算，滑鼠不算；沒有種類的（舊瀏覽器、測試）當成滑鼠', () => {
    expect(['touch', 'pen', 'mouse', ''].map((pointerType) => isTouch(point('pointerdown', 0, 0, { pointerType })))).toEqual([true, true, false, false])
  })
})

describe('useTouchHold', () => {
  function hold() {
    const s = setup((root) => useTouchHold(root))
    const lift = vi.fn()
    const drop = vi.fn(() => s.api.release())
    let waits = false
    s.button.addEventListener('pointerdown', (e) => (waits = s.api.press(e, lift, drop)))
    const press = (extra: PointerEventInit = {}) => {
      s.button.dispatchEvent(point('pointerdown', 50, 50, extra))
      return waits
    }
    return { ...s, hold: s.api, lift, drop, press }
  }

  it('滑鼠不用等：按下就能拖', () => {
    const { hold: a, lift, press } = hold()
    expect(press({ pointerType: 'mouse' })).toBe(false)
    expect(a.ready(point('pointermove', 90, 50, { pointerType: 'mouse' }))).toBe(true)
    vi.advanceTimersByTime(1000)
    expect(lift).not.toHaveBeenCalled()
  })

  it('手指按住 250 毫秒才拿起來，稍微晃一下沒關係', () => {
    const { hold: a, lift, drop, press } = hold()
    expect(press()).toBe(true)
    expect(a.ready(point('pointermove', 56, 54))).toBe(false)
    vi.advanceTimersByTime(249)
    expect(lift).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(lift).toHaveBeenCalledOnce()
    expect(a.ready(point('pointermove', 200, 200))).toBe(true)
    expect(drop).not.toHaveBeenCalled()
  })

  it('還沒拿起來就滑走：是要捲動頁面，這次不算', () => {
    const { hold: a, lift, drop, press } = hold()
    press()
    expect(a.ready(point('pointermove', 50, 62))).toBe(false)
    expect(drop).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(1000)
    expect(lift).not.toHaveBeenCalled()
  })

  it('拿起來之後頁面不跟著捲：外框、被按的元素（就算被移到別的地方）都擋', () => {
    const { hold: a, root, button, press } = hold()
    const moves = (el: Element) => {
      const e = plain('touchmove')
      el.dispatchEvent(e)
      return e.defaultPrevented
    }
    press()
    expect(moves(button)).toBe(false)
    vi.advanceTimersByTime(250)
    expect(moves(button)).toBe(true)
    expect(moves(root)).toBe(true)
    // 拖到別欄時原本的元素會被移掉，之後的 touchmove 還是送給它
    button.remove()
    expect(moves(button)).toBe(true)
    a.release()
    expect(moves(button)).toBe(false)
    expect(moves(root)).toBe(false)
  })

  it('長按送來的 contextmenu：沒人處理就擋掉瀏覽器的選單，有人打開自己的選單就不拖了', () => {
    const { lift, drop, button, press } = hold()
    press()
    const native = plain('contextmenu')
    button.dispatchEvent(native)
    expect(native.defaultPrevented).toBe(true)
    expect(drop).not.toHaveBeenCalled()
    button.addEventListener('contextmenu', (e) => e.preventDefault())
    button.dispatchEvent(plain('contextmenu'))
    expect(drop).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(1000)
    expect(lift).not.toHaveBeenCalled()
    // 放開之後不再攔右鍵選單
    const later = plain('contextmenu')
    document.body.dispatchEvent(later)
    expect(later.defaultPrevented).toBe(false)
  })

  it('lift()：不等了；拿起來時震一下（使用者還沒碰過頁面時瀏覽器不准震，就不震）', () => {
    const vibrate = vi.fn()
    const active = { hasBeenActive: false }
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate })
    Object.defineProperty(navigator, 'userActivation', { configurable: true, value: active })
    const { hold: a, lift, press } = hold()
    a.lift() // 沒按著：不做事
    press()
    a.lift()
    a.lift()
    expect(lift).toHaveBeenCalledOnce()
    expect(vibrate).not.toHaveBeenCalled()
    a.release()
    active.hasBeenActive = true
    press()
    vi.advanceTimersByTime(250)
    expect(vibrate).toHaveBeenCalledWith(10)
    Reflect.deleteProperty(navigator, 'vibrate')
    Reflect.deleteProperty(navigator, 'userActivation')
  })

  it('按到一半元件收掉：不再拿起來', () => {
    const { w, lift, press } = hold()
    press()
    w.unmount()
    vi.advanceTimersByTime(1000)
    expect(lift).not.toHaveBeenCalled()
  })
})

describe('useLongPress', () => {
  function long() {
    const run = vi.fn()
    const s = setup((root) => useLongPress(root, run))
    s.button.addEventListener('pointerdown', s.api.press)
    /** 放開手指；瀏覽器接著會不會補送滑鼠的按下、點擊 */
    const lift = (type = 'touchend') => {
      const end = plain(type)
      s.button.dispatchEvent(end)
      window.dispatchEvent(point('pointerup', 30, 40))
      return !end.defaultPrevented
    }
    return { ...s, long: s.api, run, lift, press: (extra: PointerEventInit = {}) => s.button.dispatchEvent(point('pointerdown', 30, 40, extra)) }
  }

  it('手指按住半秒：在按的位置打開；放開後瀏覽器補送的點擊不算', () => {
    const { long: a, run, button, press } = long()
    press()
    vi.advanceTimersByTime(499)
    expect(run).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(run).toHaveBeenCalledWith({ x: 30, y: 40, target: button })
    expect(a.late()).toBe(true)
    window.dispatchEvent(point('pointerup', 30, 40))
    expect(a.late()).toBe(true)
    vi.advanceTimersByTime(400)
    expect(a.late()).toBe(false)
  })

  it('打開選單之後放開手指：不讓瀏覽器補一次點擊給底下的東西；只管這一次', () => {
    const { lift, press } = long()
    press()
    vi.advanceTimersByTime(499)
    expect(lift()).toBe(true) // 點一下：照常
    press()
    vi.advanceTimersByTime(500)
    expect(lift()).toBe(false)
    press()
    expect(lift()).toBe(true)
    // 手指被系統收走的，下一次照常
    press()
    vi.advanceTimersByTime(500)
    lift('touchcancel')
    press()
    expect(lift()).toBe(true)
    // 觸控筆在 Windows 上沒有 touchend：不留著等
    press({ pointerType: 'pen' })
    vi.advanceTimersByTime(500)
    window.dispatchEvent(point('pointerup', 30, 40))
    press()
    expect(lift()).toBe(true)
  })

  it('按住的時候畫面更新，按到的那一個換成新的：算現在在那裡的；整塊都沒了的，沒有對象', () => {
    const { run, root, button, press } = long()
    const now = document.createElement('b')
    const elsewhere = document.body.appendChild(document.createElement('i'))
    const under = vi.fn(() => now as Element)
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: under })
    press()
    root.replaceChildren(now)
    vi.advanceTimersByTime(500)
    expect(under).toHaveBeenCalledWith(30, 40)
    expect(run).toHaveBeenLastCalledWith({ x: 30, y: 40, target: now })
    window.dispatchEvent(point('pointerup', 30, 40))
    // 那裡現在是外面的東西
    root.replaceChildren(button)
    press()
    root.replaceChildren()
    under.mockReturnValue(elsewhere)
    vi.advanceTimersByTime(500)
    expect(run).toHaveBeenLastCalledWith({ x: 30, y: 40, target: null })
    window.dispatchEvent(point('pointerup', 30, 40))
    // 沒換掉的照舊
    root.replaceChildren(button)
    press()
    vi.advanceTimersByTime(500)
    expect(run).toHaveBeenLastCalledWith({ x: 30, y: 40, target: button })
    Reflect.deleteProperty(document, 'elementFromPoint')
  })

  it('滑走、放開、第二根手指、滑鼠都不算長按', () => {
    const { run, press } = long()
    press()
    window.dispatchEvent(point('pointermove', 30, 60))
    vi.advanceTimersByTime(600)
    press()
    window.dispatchEvent(point('pointermove', 30, 90, { pointerId: 2 })) // 別根手指在動，不影響
    window.dispatchEvent(point('pointerup', 30, 40))
    vi.advanceTimersByTime(600)
    press()
    press({ pointerId: 2, isPrimary: false })
    vi.advanceTimersByTime(600)
    press({ pointerType: 'mouse' })
    vi.advanceTimersByTime(600)
    expect(run).not.toHaveBeenCalled()
  })

  it('Android 自己送 contextmenu：馬上打開，只開一次；沒按著時的右鍵不歸這裡管', () => {
    const { long: a, run, press } = long()
    const idle = plain('contextmenu')
    expect(a.menu(idle)).toBe(false)
    expect(idle.defaultPrevented).toBe(false)
    press()
    vi.advanceTimersByTime(300)
    const native = plain('contextmenu')
    expect(a.menu(native)).toBe(true)
    expect(native.defaultPrevented).toBe(true)
    expect(run).toHaveBeenCalledOnce()
    window.dispatchEvent(point('pointercancel', 30, 40))
    expect(a.menu(plain('contextmenu'))).toBe(true)
    vi.advanceTimersByTime(1000)
    expect(run).toHaveBeenCalledOnce()
  })

  it('打開選單時，底下已經拿起來的卡片放回去', () => {
    const drop = vi.fn()
    const card = setup((root) => useTouchHold(root))
    const { run, press } = long()
    card.button.addEventListener('pointerdown', (e) => card.api.press(e, vi.fn(), drop))
    card.button.dispatchEvent(point('pointerdown'))
    press()
    vi.advanceTimersByTime(500)
    expect(run).toHaveBeenCalledOnce()
    expect(drop).toHaveBeenCalledOnce()
  })
})

describe('useEdgeScroll', () => {
  /** jsdom 沒有版面：指定大小、內容多長、在畫面上的位置 */
  function sized(el: Element, box: { x?: number; y?: number; w: number; h: number }, full: { w?: number; h?: number } = {}) {
    const { x = 0, y = 0, w, h: tall } = box
    let left = 0
    let top = 0
    const most = { x: Math.max(0, (full.w ?? w) - w), y: Math.max(0, (full.h ?? tall) - tall) }
    Object.defineProperties(el, {
      clientWidth: { configurable: true, value: w },
      clientHeight: { configurable: true, value: tall },
      scrollWidth: { configurable: true, value: full.w ?? w },
      scrollHeight: { configurable: true, value: full.h ?? tall },
      scrollLeft: { configurable: true, get: () => left, set: (v: number) => (left = Math.max(0, Math.min(most.x, v))) },
      scrollTop: { configurable: true, get: () => top, set: (v: number) => (top = Math.max(0, Math.min(most.y, v))) },
      scrollBy: {
        configurable: true,
        value: (o: ScrollToOptions) => {
          el.scrollLeft += o.left ?? 0
          el.scrollTop += o.top ?? 0
        },
      },
    })
    el.getBoundingClientRect = () => new DOMRect(x, y, w, tall)
  }
  const page = () => document.documentElement
  // jsdom 不會把 overflow 展開成兩個方向，要分開寫
  function edge(options?: EdgeScrollOptions, style = 'overflow-x: auto; overflow-y: auto') {
    const s = setup((root) => useEdgeScroll(root, options), style)
    sized(page(), { w: 1000, h: 800 }, { h: 3000 })
    Object.defineProperty(document, 'scrollingElement', { configurable: true, value: page() })
    sized(s.root, { x: 100, y: 100, w: 600, h: 500 }, { w: 2000, h: 2000 })
    const again = vi.fn()
    const drag = (...spots: [number, number][]) => spots.forEach(([x, y]) => s.api.track(point('pointermove', x, y), again))
    return { ...s, edge: s.api, again, drag }
  }
  afterEach(() => {
    for (const key of ['clientWidth', 'clientHeight', 'scrollWidth', 'scrollHeight', 'scrollLeft', 'scrollTop', 'scrollBy', 'getBoundingClientRect']) Reflect.deleteProperty(page(), key)
    Reflect.deleteProperty(document, 'scrollingElement')
  })

  it('拖到一半資料更新（again）：畫面換好之後照同一個位置再算一次；沒在拖、放開了就不算', async () => {
    const { edge: a, again, drag } = edge()
    a.again()
    await nextTick()
    expect(again).not.toHaveBeenCalled()
    drag([400, 300])
    again.mockClear()
    a.again()
    expect(again).not.toHaveBeenCalled()
    await nextTick()
    expect(again).toHaveBeenCalledTimes(1)
    expect([again.mock.lastCall![0].clientX, again.mock.lastCall![0].clientY]).toEqual([400, 300])
    a.again()
    a.stop()
    await nextTick()
    expect(again).toHaveBeenCalledTimes(1)
  })

  it('拖到下緣自己往下捲，底下的東西換位置就再算一次；放開就停', () => {
    const { edge: a, root, again, drag } = edge()
    drag([300, 300], [300, 590])
    vi.advanceTimersByTime(500)
    const at = root.scrollTop
    expect(at).toBeGreaterThan(20)
    expect(again).toHaveBeenCalled()
    expect(again.mock.lastCall![0].clientY).toBe(590)
    a.stop()
    vi.advanceTimersByTime(500)
    expect(root.scrollTop).toBe(at)
    expect(page().scrollTop).toBe(0)
  })

  it('愈捲愈快，剛開始慢一點才不會衝過頭', () => {
    const { root, drag } = edge()
    drag([300, 300], [300, 600])
    vi.advanceTimersByTime(300)
    const early = root.scrollTop
    vi.advanceTimersByTime(300)
    expect(root.scrollTop - early).toBeGreaterThan(early * 1.3)
  })

  it('捲動區很小的話捲慢一點', () => {
    const big = edge()
    big.drag([300, 300], [300, 600])
    vi.advanceTimersByTime(300)
    big.edge.stop()
    const small = edge()
    sized(small.root, { x: 100, y: 100, w: 600, h: 200 }, { h: 2000 })
    small.drag([300, 150], [300, 300])
    vi.advanceTimersByTime(300)
    expect(small.root.scrollTop).toBeGreaterThan(0)
    expect(small.root.scrollTop).toBeLessThan(big.root.scrollTop * 0.5)
  })

  it('一開始就按在邊緣上的，沒有往那邊拖就不捲', () => {
    const { root, again, drag } = edge()
    drag([300, 590], [310, 592])
    vi.advanceTimersByTime(500)
    expect(root.scrollTop).toBe(0)
    expect(again).not.toHaveBeenCalled()
  })

  it('往上、往左也捲；捲到底了才換外面的頁面', () => {
    const { edge: a, root, drag } = edge()
    root.scrollTop = 40
    root.scrollLeft = 300
    page().scrollTop = 500
    drag([400, 400], [105, 105])
    vi.advanceTimersByTime(400)
    expect(root.scrollTop).toBe(0)
    expect(root.scrollLeft).toBeLessThan(300)
    // 自己捲到頂了，而且上緣已經看得到：頁面不用跟著捲
    vi.advanceTimersByTime(1000)
    expect(page().scrollTop).toBe(500)
    a.stop()
  })

  it('axes：只捲指定的方向', () => {
    const { root, drag } = edge({ axes: ['y'] })
    drag([300, 300], [695, 595])
    vi.advanceTimersByTime(300)
    expect(root.scrollTop).toBeGreaterThan(0)
    expect(root.scrollLeft).toBe(0)
  })

  it('元件比畫面高：捲頁面，元件的下緣露出來就停', () => {
    const { root, drag } = edge({}, '')
    let bottom = 1200
    root.getBoundingClientRect = () => new DOMRect(100, 100 - page().scrollTop, 600, bottom - 100)
    drag([300, 300], [300, 795])
    vi.advanceTimersByTime(8000)
    // 下緣停在畫面下緣往上 48 px 的地方：再捲也沒有東西可以放
    expect(1200 - page().scrollTop).toBeGreaterThan(700)
    expect(1200 - page().scrollTop).toBeLessThanOrEqual(752)
    // 內容因為拖曳變長了：繼續捲
    const at = page().scrollTop
    bottom = 1600
    vi.advanceTimersByTime(500)
    expect(page().scrollTop).toBeGreaterThan(at)
  })

  it('beyond：能拖到別的元件上時，自己的邊緣露出來了還是繼續捲', () => {
    const { drag } = edge({ beyond: () => true }, '')
    drag([300, 300], [300, 795])
    vi.advanceTimersByTime(500)
    expect(page().scrollTop).toBeGreaterThan(0)
  })

  it('固定在畫面上的（對話框）、鎖住捲動的頁面：後面的頁面不動', () => {
    const fixed = edge({ beyond: () => true }, 'position: fixed')
    fixed.drag([300, 300], [300, 795])
    vi.advanceTimersByTime(500)
    expect(page().scrollTop).toBe(0)
    fixed.edge.stop()
    document.body.style.overflowY = 'hidden'
    const locked = edge({ beyond: () => true }, '')
    locked.drag([300, 300], [300, 795])
    vi.advanceTimersByTime(500)
    expect(page().scrollTop).toBe(0)
    document.body.style.overflowY = ''
  })

  it('從游標底下最裡面的捲動區開始找', () => {
    const { root, button, drag } = edge()
    button.style.overflowY = 'auto'
    sized(button, { x: 200, y: 200, w: 300, h: 200 }, { h: 900 })
    document.elementFromPoint = () => button
    drag([300, 250], [300, 395])
    vi.advanceTimersByTime(300)
    expect(button.scrollTop).toBeGreaterThan(0)
    expect(root.scrollTop).toBe(0)
    Reflect.deleteProperty(document, 'elementFromPoint')
  })
})
