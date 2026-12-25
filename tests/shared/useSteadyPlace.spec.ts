import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick, ref, useTemplateRef } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { holdPlace, useSteadyPlace } from '@/components/library/shared/useSteadyPlace'

/** 上面那一行（工具列、已選筆數）的高度；出現時底下往下推這麼多 */
let above = 0
let scrollBy: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  above = 0
  scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => {})
})
afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})
/** 量得到位置的元素：top 跟著 above */
function placed(el: HTMLElement, size = 100): HTMLElement {
  vi.spyOn(el, 'getBoundingClientRect').mockImplementation(() => ({ top: 200 + above, width: size, height: size }) as DOMRect)
  return el
}
/** 捲得動的容器：最多還能捲 room */
function scroller(el: HTMLElement, room: number): HTMLElement {
  el.style.overflowY = 'auto'
  let top = 0
  Object.defineProperty(el, 'scrollTop', { get: () => top })
  el.scrollTo = ((to: ScrollToOptions) => {
    expect(to.behavior).toBe('instant')
    top = Math.max(0, Math.min(room, to.top!))
  }) as never
  return el
}

describe('holdPlace：移了多少就捲回多少', () => {
  it('沒有移動、不到 1px 的不捲', () => {
    const el = placed(document.body.appendChild(document.createElement('div')))
    holdPlace(el)()
    above = 0.4
    holdPlace(el)()
    const settle = holdPlace(el)
    above = 0.9
    settle()
    expect(scrollBy).not.toHaveBeenCalled()
  })

  it('往下推、往上縮都補', () => {
    const el = placed(document.body.appendChild(document.createElement('div')))
    let settle = holdPlace(el)
    above = 40
    settle()
    settle = holdPlace(el)
    above = 0
    settle()
    expect(scrollBy.mock.calls).toEqual([[{ top: 40, behavior: 'instant' }], [{ top: -40, behavior: 'instant' }]])
  })

  it('從裡面往外捲：最近的容器先捲，捲到底了剩下的再給外面', () => {
    document.body.innerHTML = '<main><section><div></div></section></main>'
    const [main, section, div] = ['main', 'section', 'div'].map((s) => document.querySelector<HTMLElement>(s)!)
    scroller(section, 15)
    scroller(main, 500)
    placed(div)
    const settle = holdPlace(div)
    above = 40
    settle()
    expect([section.scrollTop, main.scrollTop]).toEqual([15, 25])
    expect(scrollBy).not.toHaveBeenCalled()
  })

  it('在對話框裡：不去捲後面的頁面', () => {
    document.body.innerHTML = '<div style="position: fixed"><p></p></div>'
    const p = placed(document.querySelector('p')!)
    const settle = holdPlace(p)
    above = 40
    settle()
    expect(scrollBy).not.toHaveBeenCalled()
  })

  it('原本沒顯示的（大小是 0）、已經移掉的、沒有元素的不算', () => {
    const hidden = placed(document.body.appendChild(document.createElement('div')), 0)
    const gone = placed(document.body.appendChild(document.createElement('div')))
    const settles = [holdPlace(hidden), holdPlace(gone), holdPlace(null)]
    gone.remove()
    above = 40
    settles.forEach((settle) => settle())
    expect(scrollBy).not.toHaveBeenCalled()
  })
})

describe('useSteadyPlace：在裡面按的才補', () => {
  let w: VueWrapper | null = null
  afterEach(() => {
    w?.unmount()
    w = null
  })
  const picked = ref(0)
  const shown = ref(true)
  const Demo = defineComponent({
    setup() {
      const target = useTemplateRef<HTMLElement>('target')
      useSteadyPlace(() => target.value, picked)
      return { picked, shown, pick: () => { picked.value++; above += 30 } }
    },
    template: '<div><button class="outside" @click="pick" /><div v-if="shown" ref="target"><button class="inside" @click="pick" /></div></div>',
  })
  async function mountIt() {
    picked.value = 0
    shown.value = true
    w = mount(Demo, { attachTo: document.body })
    await nextTick()
    placed(w.find('.inside').element.parentElement!)
    return w
  }
  /** 點一下，過一會兒（兩次點擊之間一定隔著時間） */
  const click = async (selector: string) => {
    w!.find(selector).element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    await new Promise((r) => setTimeout(r, 5))
  }

  it('裡面按：補；外面按：不補', async () => {
    await mountIt()
    await click('.inside')
    expect(scrollBy.mock.calls).toEqual([[{ top: 30, behavior: 'instant' }]])
    await click('.outside')
    expect(scrollBy).toHaveBeenCalledTimes(1)
  })

  it('按下之後過了一陣子才變的（等伺服器）不補：可能已經捲到別處了', async () => {
    await mountIt()
    w!.find('.inside').element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 5))
    above = 30
    picked.value++
    await nextTick()
    expect(scrollBy).not.toHaveBeenCalled()
  })

  it('鍵盤也算；目標換掉之後聽新的那一個', async () => {
    await mountIt()
    shown.value = false
    await nextTick()
    shown.value = true
    await nextTick()
    placed(w!.find('.inside').element.parentElement!)
    w!.find('.inside').element.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
    above = 25
    picked.value++
    await nextTick()
    expect(scrollBy.mock.calls).toEqual([[{ top: 25, behavior: 'instant' }]])
  })
})
