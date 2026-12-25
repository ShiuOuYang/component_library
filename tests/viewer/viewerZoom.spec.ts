import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import * as d3 from 'd3'
import { useViewerZoom, type ViewerFrame, type ViewerZoom } from '@/components/library/viewer/shared/viewerZoom'
import { fitToViewport, type Bounds } from '@/components/library/viewer/shared/viewportFit'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.restoreAllMocks()
})

const BOARD: Bounds = { x1: 0, y1: 0, x2: 100, y2: 60 }
const frame = (width: number, height: number, bounds = BOARD, board = 'a'): ViewerFrame => ({ width, height, bounds, board, fit: fitToViewport(bounds, width, height, 20) })

/** 畫布 400×300，左上角在畫面的 (50, 20) */
function setup(range: [number, number] = [0.5, 10], drawn = true) {
  let view!: ViewerZoom
  const change = vi.fn()
  const node = ref<SVGSVGElement | null>(null)
  const w = mount(
    {
      setup() {
        view = useViewerZoom({ range: () => range, change })
        const { down, move, up, cancel, dblclick } = view.touch
        return () =>
          h('svg', { ref: node, width: 400, height: 300, style: { touchAction: view.touchAction.value }, onPointerdown: down, onPointermove: move, onPointerup: up, onPointercancel: cancel, onDblclick: dblclick, onKeydown: view.key }, [h('g')])
      },
    },
    { attachTo: document.body }
  )
  mounted.push(w)
  const svg = node.value!
  svg.getBoundingClientRect = () => new DOMRect(50, 20, 400, 300)
  const attach = (f: ViewerFrame) => view.attach(d3.select(svg), d3.select(svg).select<SVGGElement>('g'), f)
  if (drawn) attach(frame(400, 300))
  const at = () => {
    const { k, x, y } = d3.zoomTransform(svg)
    return [k, x, y].map((v) => Math.round(v * 100) / 100)
  }
  const fire = (type: string, x: number, y: number, extra: PointerEventInit = {}) =>
    svg.dispatchEvent(new PointerEvent(`pointer${type}`, { clientX: x, clientY: y, pointerId: 1, pointerType: 'touch', bubbles: true, ...extra }))
  /** 動畫的時鐘是 performance.now()，假計時器推不動：等到 d3 把進行中的動畫拿掉 */
  const still = () => vi.waitFor(() => expect((svg as unknown as { __transition?: unknown }).__transition).toBeUndefined(), { timeout: 3000, interval: 20 })
  /** 畫面中間是板子上的哪一點、放大到每單位幾像素 */
  const center = (f: ViewerFrame) => {
    const { k, x, y } = d3.zoomTransform(svg)
    const [px, py] = [(f.width / 2 - x) / k, (f.height / 2 - y) / k]
    const { scale, offsetX, offsetY, geoHeight } = f.fit
    return [(px - offsetX) / scale + f.bounds.x1, f.bounds.y1 + geoHeight - (py - offsetY) / scale, scale * k].map((v) => Math.round(v * 1000) / 1000)
  }
  return { view, svg, attach, at, fire, still, center, change, group: () => svg.querySelector('g')!.getAttribute('transform') }
}

describe('useViewerZoom', () => {
  it('手指：看整張時上下滑是捲動頁面，板子不動；左右滑才移動', async () => {
    const { view, svg, at, fire, group } = setup()
    expect(svg.style.touchAction).toBe('pan-y')
    fire('down', 200, 200)
    fire('move', 203, 185)
    fire('move', 203, 120)
    fire('cancel', 203, 120)
    expect(at()).toEqual([1, 0, 0])
    fire('down', 200, 200)
    fire('move', 220, 202) // 從這裡開始算，不會先跳 20 px
    fire('move', 260, 210)
    fire('up', 260, 210)
    expect(at()).toEqual([1, 40, 8])
    expect(group()).toBe('translate(40,8) scale(1)')
    await nextTick()
    // 移動過了：之後上下滑也是移動
    expect(view.touchAction.value).toBe('none')
    expect(svg.style.touchAction).toBe('none')
    fire('down', 200, 200)
    fire('move', 200, 180)
    fire('move', 200, 150)
    fire('up', 200, 150)
    expect(at()).toEqual([1, 40, -22])
  })

  it('瀏覽器把手勢拿去捲動頁面：回到原本的位置，頁面照樣捲得動', () => {
    const { view, at, fire } = setup()
    fire('down', 200, 200)
    fire('move', 220, 200)
    fire('move', 230, 200)
    expect(at()).toEqual([1, 10, 0])
    fire('cancel', 230, 200)
    expect(at()).toEqual([1, 0, 0])
    expect(view.touchAction.value).toBe('pan-y')
  })

  it('兩指張開：以兩指中間為準放大，超過上限就停', () => {
    const { at, fire, change, view } = setup([0.5, 3])
    fire('down', 200, 170)
    fire('down', 300, 170, { pointerId: 2 })
    fire('move', 400, 170, { pointerId: 2 })
    // 中間原本在畫布的 (200, 150)，兩指中間移到 (250, 150)
    expect(at()).toEqual([2, -150, -150])
    expect(change).toHaveBeenLastCalledWith(2)
    fire('move', 1400, 170, { pointerId: 2 })
    expect(at()[0]).toBe(3)
    expect(view.zoom.value).toBe(3)
  })

  it('點兩下：看整張時放大點的地方，再點兩下回到整張', async () => {
    const { at, fire, still, view } = setup()
    const tap = () => {
      fire('down', 150, 120)
      fire('up', 150, 120)
    }
    tap()
    tap()
    await still()
    // 點的地方（畫布的 100, 100）留在原位
    expect(at()).toEqual([2.5, -150, -150])
    tap()
    tap()
    await still()
    expect(at()).toEqual([1, 0, 0])
    expect(view.touchAction.value).toBe('pan-y')
  })

  it('手指點兩下之後瀏覽器補送的滑鼠事件，不會中斷動畫', async () => {
    const { svg, at, fire, still } = setup()
    for (let i = 0; i < 2; i++) {
      fire('down', 150, 120)
      fire('up', 150, 120)
      svg.dispatchEvent(new MouseEvent('mousedown', { clientX: 150, clientY: 120, bubbles: true }))
      svg.dispatchEvent(new MouseEvent('mouseup', { clientX: 150, clientY: 120, bubbles: true }))
    }
    svg.dispatchEvent(new MouseEvent('dblclick', { clientX: 150, clientY: 120, bubbles: true }))
    await still()
    expect(at()).toEqual([2.5, -150, -150])
  })

  it('滑鼠：連按兩下放大按的地方；滾輪縮放', async () => {
    const { svg, at, still } = setup()
    svg.dispatchEvent(new MouseEvent('dblclick', { clientX: 150, clientY: 120, bubbles: true }))
    await still()
    expect(at()).toEqual([2.5, -150, -150])
    svg.dispatchEvent(new WheelEvent('wheel', { deltaY: 500, clientX: 150, clientY: 120, bubbles: true }))
    expect(at()).toEqual([1.25, -25, -25])
  })

  it('滑鼠：按著左鍵拖動；右鍵、按住 Ctrl（Mac 的右鍵）不會動到圖', () => {
    const { svg, at, fire } = setup()
    const drag = (init: MouseEventInit) => {
      const mouse = (type: string, x: number, y: number) => {
        const event = new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true, ...init })
        // d3 從 event.view 聽之後的移動；jsdom 不讓建構子收 window
        Object.defineProperty(event, 'view', { value: window })
        return event
      }
      fire('down', 200, 200, { pointerType: 'mouse', ...init })
      svg.dispatchEvent(mouse('mousedown', 200, 200))
      window.dispatchEvent(mouse('mousemove', 260, 180))
      window.dispatchEvent(mouse('mouseup', 260, 180))
    }
    drag({ button: 2 })
    expect(at()).toEqual([1, 0, 0])
    drag({ ctrlKey: true })
    expect(at()).toEqual([1, 0, 0])
    drag({ button: 0 })
    expect(at()).toEqual([1, 60, -20])
  })

  it('同一塊板子重畫（容器變大、資料更新）：畫面中間還是同一個地方、看起來一樣大', () => {
    const { attach, fire, center, change } = setup()
    const small = frame(400, 300)
    fire('down', 200, 170)
    fire('down', 300, 170, { pointerId: 2 })
    fire('move', 400, 170, { pointerId: 2 })
    fire('up', 400, 170, { pointerId: 2 })
    fire('up', 200, 170)
    const seen = center(small)
    expect(seen[2]).toBeCloseTo(small.fit.scale * 2, 2)
    const big = frame(900, 700)
    attach(big)
    expect(center(big)).toEqual(seen)
    expect(change).toHaveBeenLastCalledWith(expect.closeTo((small.fit.scale * 2) / big.fit.scale, 5))
    // 圖的範圍變大（多載入一層）也一樣
    const wider = frame(900, 700, { x1: -20, y1: -10, x2: 100, y2: 80 })
    attach(wider)
    expect(center(wider)).toEqual(seen)
  })

  it('沒動過的話重畫照樣顯示整張；換一塊板子也是', () => {
    const { attach, at, fire, view, change } = setup()
    attach(frame(900, 700))
    expect(at()).toEqual([1, 0, 0])
    expect(change).not.toHaveBeenCalled()
    fire('down', 200, 170)
    fire('down', 300, 170, { pointerId: 2 })
    fire('move', 400, 170, { pointerId: 2 })
    fire('up', 400, 170, { pointerId: 2 })
    fire('up', 200, 170)
    attach(frame(900, 700, BOARD, 'b'))
    expect(at()).toEqual([1, 0, 0])
    expect(change).toHaveBeenLastCalledWith(1)
    expect(view.touchAction.value).toBe('pan-y')
  })

  it('圖還沒畫好手指就碰到、滑過：不會出錯，畫好之後顯示整張', () => {
    const { attach, at, fire, change } = setup([0.5, 10], false)
    fire('down', 200, 200)
    fire('move', 220, 200)
    fire('move', 260, 200)
    fire('down', 300, 200, { pointerId: 2 })
    fire('move', 340, 200, { pointerId: 2 })
    fire('cancel', 260, 200)
    fire('cancel', 340, 200, { pointerId: 2 })
    expect(change).not.toHaveBeenCalled()
    attach(frame(400, 300))
    expect(at()).toEqual([1, 0, 0])
  })

  it('還沒畫之前按放大、重設、收掉都不會出錯；收掉之後滾輪不再縮放', () => {
    const { view: idle } = setup([1, 2], false)
    expect(() => [idle.zoomIn(), idle.zoomOut(), idle.reset(), idle.detach()]).not.toThrow()
    const { view, svg, at } = setup()
    view.detach()
    svg.dispatchEvent(new WheelEvent('wheel', { deltaY: -500, clientX: 150, clientY: 120, bubbles: true }))
    expect(at()).toEqual([1, 0, 0])
  })

  it('鍵盤：＋－ 縮放、0 看整張；放大後方向鍵移動（Shift 一次多移一點），看整張時留給頁面捲動', async () => {
    const { svg, at, still } = setup()
    const press = async (key: string, init: KeyboardEventInit = {}) => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
      svg.dispatchEvent(event)
      await still()
      return event.defaultPrevented
    }
    expect(await press('ArrowDown')).toBe(false)
    expect(await press('+')).toBe(true)
    // 以畫面中間放大 1.5 倍
    expect(at()).toEqual([1.5, -100, -75])
    expect(await press('ArrowRight')).toBe(true)
    await press('ArrowDown', { shiftKey: true })
    expect(at()).toEqual([1.5, -150, -275])
    await press('ArrowLeft')
    await press('ArrowUp', { shiftKey: true })
    expect(at()).toEqual([1.5, -100, -75])
    await press('-')
    expect(at()[0]).toBe(1.01)
    expect(await press('0')).toBe(true)
    expect(at()).toEqual([1, 0, 0])
    // Ctrl + ＋－0 是瀏覽器自己的縮放
    for (const init of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }]) expect(await press('+', init)).toBe(false)
    expect(await press('a')).toBe(false)
    expect(at()).toEqual([1, 0, 0])
  })
})
