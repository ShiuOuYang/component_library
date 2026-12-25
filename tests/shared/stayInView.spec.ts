import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref, withDirectives } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { shiftIntoView, vStayInView } from '@/components/library/shared/stayInView'

describe('shiftIntoView：超出畫面多少就移回多少', () => {
  it('在畫面裡不動；超出右邊往左移、超出左邊往右移，離邊緣 8px', () => {
    expect(shiftIntoView(100, 300, 360)).toBe(0)
    expect(shiftIntoView(200, 400, 360)).toBe(-48)
    expect(shiftIntoView(-30, 170, 360)).toBe(38)
    // 剛好貼著邊緣還看得到
    expect(shiftIntoView(0, 360, 360)).toBe(0)
  })

  it('比畫面還寬：靠左，看得到開頭', () => {
    expect(shiftIntoView(20, 520, 360)).toBe(-12)
    expect(shiftIntoView(-100, 400, 360)).toBe(108)
  })

  it('離邊緣多遠可以自己給', () => {
    expect(shiftIntoView(200, 400, 360, 0)).toBe(-40)
  })
})

describe('v-stay-in-view', () => {
  let w: VueWrapper | null = null
  afterEach(() => {
    w?.unmount()
    w = null
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })
  /** 面板在畫面上原本的位置（還沒移動時）與寬度 */
  let left = 200
  let width = 200
  let view = 360
  let scale = 1
  const observers = new Set<() => void>()
  function setup() {
    left = 200
    width = 200
    view = 360
    scale = 1
    observers.clear()
    vi.stubGlobal('ResizeObserver', class {
      run: () => void
      constructor(run: () => void) { this.run = run }
      observe() { observers.add(this.run) }
      disconnect() { observers.delete(this.run) }
    })
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockImplementation(() => view)
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(() => width)
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const middle = left + width / 2 + (parseFloat(this.style.getPropertyValue('translate')) || 0)
      return { left: middle - (width * scale) / 2, right: middle + (width * scale) / 2 } as DOMRect
    })
  }
  const text = ref('')
  const mountIt = () => (w = mount({ render: () => withDirectives(h('div', { class: 'panel' }, text.value), [[vStayInView]]) }, { attachTo: document.body }))
  const moved = () => (w!.element as HTMLElement).style.getPropertyValue('translate')

  it('打開時就移回畫面裡；放得下的不動', () => {
    setup()
    mountIt()
    expect(moved()).toBe('-48px')
    w!.unmount()
    left = 20
    mountIt()
    expect(moved()).toBe('')
  })

  it('開啟動畫會先縮小：照最後的大小算', () => {
    setup()
    scale = 0.95
    mountIt()
    expect(moved()).toBe('-48px')
  })

  it('內容變寬、轉螢幕方向、畫面更新時重新量；不會愈移愈多，放得下之後回到原位', async () => {
    setup()
    mountIt()
    width = 260
    observers.forEach((run) => run())
    expect(moved()).toBe('-108px')
    observers.forEach((run) => run())
    expect(moved()).toBe('-108px')
    view = 800
    window.dispatchEvent(new Event('resize'))
    expect(moved()).toBe('')
    view = 360
    text.value = '更新'
    await nextTick()
    expect(moved()).toBe('-108px')
  })

  it('還沒顯示（v-show）時寬度是 0，不算；關掉後不再監聽', () => {
    setup()
    width = 0
    mountIt()
    expect(moved()).toBe('')
    expect(observers.size).toBe(1)
    w!.unmount()
    w = null
    expect(observers.size).toBe(0)
    expect(() => window.dispatchEvent(new Event('resize'))).not.toThrow()
  })
})
