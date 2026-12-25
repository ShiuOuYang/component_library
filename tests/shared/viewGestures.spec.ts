import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { useViewGestures, type ViewGestures } from '@/components/library/shared/viewGestures'

const mounted: VueWrapper[] = []
beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'] }))
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.useRealTimers()
})

function setup(double: ((at: { x: number; y: number }) => void) | null = vi.fn()) {
  let api!: ViewGestures
  const scrolls = ref(true)
  const calls = {
    save: vi.fn(() => 'before'),
    restore: vi.fn(),
    drag: vi.fn<(dx: number, dy: number, at: { x: number; y: number }, event: PointerEvent) => void>(),
    pinch: vi.fn<(factor: number, at: { x: number; y: number }, dx: number, dy: number) => void>(),
    end: vi.fn(),
  }
  const w = mount(
    {
      setup() {
        api = useViewGestures<string>({ scrolls: () => scrolls.value, ...calls, ...(double ? { double } : {}) })
        return () => h('div', { onPointerdown: api.down, onPointermove: api.move, onPointerup: api.up, onPointercancel: api.cancel, onDblclick: api.dblclick })
      },
    },
    { attachTo: document.body }
  )
  mounted.push(w)
  const el = w.element as HTMLElement
  el.getBoundingClientRect = () => new DOMRect(100, 50, 400, 300)
  el.setPointerCapture = vi.fn()
  const fire = (type: string, x: number, y: number, extra: PointerEventInit = {}) =>
    el.dispatchEvent(new PointerEvent(`pointer${type}`, { clientX: x, clientY: y, pointerId: 1, pointerType: 'touch', bubbles: true, ...extra }))
  const drags = () => calls.drag.mock.calls.map(([dx, dy]) => [dx, dy])
  return { api, el, fire, drags, scrolls, double, ...calls }
}
const mouse = { pointerType: 'mouse' }

describe('useViewGestures', () => {
  it('滑鼠：動了 3 px 以上才算拖曳，之後照實移動；放開後的那一次點擊不算', () => {
    const { api, el, fire, drags, end } = setup()
    fire('down', 200, 100, mouse)
    expect(api.pressed.value).toBe(true)
    fire('move', 201, 101, mouse)
    expect(api.dragging.value).toBe(false)
    fire('move', 210, 90, mouse)
    fire('move', 220, 95, mouse)
    expect(api.dragging.value).toBe(true)
    expect(el.setPointerCapture).toHaveBeenCalledWith(1)
    expect(drags()).toEqual([[10, -10], [10, 5]])
    fire('up', 220, 95, mouse)
    expect(end).toHaveBeenCalledOnce()
    expect([api.pressed.value, api.dragging.value]).toEqual([false, false])
    expect(api.consumeClick()).toBe(true)
    expect(api.consumeClick()).toBe(false)
  })

  it('滑鼠：沒有 click 跟著來的話，下一次點擊照算', () => {
    const { api, fire } = setup()
    fire('down', 0, 0, mouse)
    fire('move', 50, 0, mouse)
    fire('up', 50, 0, mouse)
    vi.advanceTimersByTime(1)
    expect(api.consumeClick()).toBe(false)
  })

  it('滑鼠右鍵不算；在視窗外放開的，再按一次重新開始', () => {
    const { api, fire, drags, save } = setup()
    fire('down', 0, 0, { ...mouse, button: 2 })
    expect(api.pressed.value).toBe(false)
    fire('down', 0, 0, mouse)
    fire('move', 20, 0, mouse)
    fire('down', 100, 100, mouse)
    expect(api.dragging.value).toBe(false)
    expect(save).toHaveBeenCalledTimes(2)
    fire('move', 130, 100, mouse)
    expect(drags()).toEqual([[20, 0], [30, 0]])
  })

  it('手指：還沒放大時上下滑留給頁面，左右滑才是拖；拖起來不會先跳一下', () => {
    const { api, fire, drags, drag } = setup()
    fire('down', 200, 100)
    fire('move', 203, 112)
    fire('move', 260, 112) // 已經是捲動頁面了，之後橫著動也不算
    expect(api.dragging.value).toBe(false)
    fire('up', 260, 112)
    expect(drag).not.toHaveBeenCalled()
    fire('down', 200, 100)
    fire('move', 206, 100) // 還看不出來
    fire('move', 215, 104)
    fire('move', 225, 110)
    expect(drags()).toEqual([[0, 0], [10, 6]])
    expect(drag.mock.lastCall![2]).toEqual({ x: 125, y: 60 })
  })

  it('手指：放大之後上下滑也是拖', () => {
    const { fire, drags, scrolls } = setup()
    scrolls.value = false
    fire('down', 200, 100)
    fire('move', 200, 115)
    fire('move', 200, 130)
    expect(drags()).toEqual([[0, 0], [0, 15]])
  })

  it('瀏覽器改成捲動頁面（pointercancel）：放回原位；沒動過的不用放', () => {
    const { api, fire, restore } = setup()
    fire('down', 200, 100)
    fire('cancel', 200, 100)
    expect(restore).not.toHaveBeenCalled()
    fire('down', 200, 100)
    fire('move', 240, 100)
    fire('cancel', 240, 100)
    expect(restore).toHaveBeenCalledWith('before')
    expect([api.pressed.value, api.dragging.value]).toEqual([false, false])
    fire('cancel', 240, 100, { pointerId: 9 }) // 沒按著的不理
    expect(restore).toHaveBeenCalledOnce()
  })

  it('兩指：倍率、中心點、中心點移動了多少；放開一根，剩下的接著拖；第三根不理', () => {
    const { api, fire, pinch, drags, restore } = setup()
    fire('down', 200, 100)
    fire('down', 300, 100, { pointerId: 2 })
    fire('down', 400, 400, { pointerId: 3 })
    fire('move', 400, 420, { pointerId: 3 })
    fire('move', 400, 100, { pointerId: 2 })
    expect(pinch.mock.calls).toEqual([[2, { x: 200, y: 50 }, 50, 0]])
    fire('up', 400, 100, { pointerId: 2 })
    expect(api.dragging.value).toBe(true)
    fire('move', 200, 120)
    expect(drags()).toEqual([[0, 20]])
    // 兩指縮放過的留著
    fire('cancel', 200, 120)
    expect(restore).not.toHaveBeenCalled()
  })

  it('兩指疊在同一點：倍率當成 1，不會變成無限大', () => {
    const { fire, pinch } = setup()
    fire('down', 200, 100)
    fire('down', 200, 100, { pointerId: 2 })
    fire('move', 220, 100, { pointerId: 2 })
    expect(pinch.mock.lastCall![0]).toBe(1)
  })

  it('手指連點兩下；太慢、離太遠、中間拖過都不算', () => {
    const double = vi.fn()
    const { fire } = setup(double)
    const tap = (x: number, y: number, wait = 100) => {
      fire('down', x, y)
      fire('up', x, y)
      vi.advanceTimersByTime(wait)
    }
    const stamp = vi.spyOn(Event.prototype, 'timeStamp', 'get').mockImplementation(() => performance.now())
    tap(200, 100)
    tap(204, 103)
    expect(double.mock.calls).toEqual([[{ x: 104, y: 53 }]])
    tap(200, 100, 400) // 上一次已經算過了，重新數
    tap(200, 100)
    tap(300, 100)
    expect(double).toHaveBeenCalledOnce()
    fire('down', 300, 100)
    fire('move', 340, 100)
    fire('up', 340, 100)
    tap(340, 100, 400)
    expect(double).toHaveBeenCalledOnce()
    stamp.mockRestore()
  })

  it('滑鼠連按兩下看 dblclick；手指連點之後瀏覽器補送的 dblclick 不再算一次', () => {
    const double = vi.fn()
    const { el, fire } = setup(double)
    const dbl = () => el.dispatchEvent(new MouseEvent('dblclick', { clientX: 150, clientY: 80 }))
    dbl()
    expect(double.mock.calls).toEqual([[{ x: 50, y: 30 }]])
    fire('down', 150, 80)
    fire('up', 150, 80)
    dbl()
    expect(double).toHaveBeenCalledOnce()
  })

  it('沒有給 double：連點、dblclick 都不會出錯', () => {
    const { el, fire } = setup(null)
    fire('down', 150, 80, mouse)
    fire('up', 150, 80, mouse)
    expect(() => el.dispatchEvent(new MouseEvent('dblclick'))).not.toThrow()
  })

  it('手指拖完：點擊晚一點才來，也不算', () => {
    const { api, fire } = setup()
    fire('down', 200, 100)
    fire('move', 240, 100)
    fire('up', 240, 100)
    vi.advanceTimersByTime(300)
    expect(api.consumeClick()).toBe(true)
  })
})
