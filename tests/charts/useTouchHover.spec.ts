import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { isTouch, useTouchHover } from '@/components/library/charts/composables/useTouchHover'
import { pointer, swipe, tap } from './plotMouse'

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
})

function setup(withFollow = true) {
  const clear = vi.fn()
  const at: number[] = []
  wrapper = mount(
    defineComponent({
      setup() {
        const root = ref<HTMLElement | null>(null)
        const { onPointermove } = useTouchHover(root, { clear, follow: withFollow ? (e) => at.push(e.clientX) : undefined })
        return () => h('div', { ref: root, onPointermove }, [h('i')])
      },
    }),
    { attachTo: document.body }
  )
  const outside = document.body.appendChild(document.createElement('p'))
  return { clear, at, outside, plot: wrapper.element.querySelector('i')! }
}

describe('useTouchHover', () => {
  it('手指點圖以外的地方才收起來；點在圖上、滑鼠點外面都不收', async () => {
    const { clear, outside, plot } = setup()
    await tap(plot, 5, 5)
    pointer(outside, 'pointerdown', 0, 0, { pointerType: 'mouse' })
    expect(clear).not.toHaveBeenCalled()
    await tap(outside, 5, 5)
    expect(clear).toHaveBeenCalledTimes(1)
    pointer(outside, 'pointerdown', 0, 0, { pointerType: 'pen' })
    expect(clear).toHaveBeenCalledTimes(2)
  })

  it('外面的元素自己攔住事件也收得到', async () => {
    const { clear, outside } = setup()
    outside.addEventListener('pointerdown', (e) => e.stopPropagation())
    await tap(outside, 0, 0)
    expect(clear).toHaveBeenCalledTimes(1)
  })

  it('左右滑：跟著手指讀；開始之後往上下偏也照樣跟', async () => {
    const { at, plot } = setup()
    await swipe(plot, [100, 50], [140, 52])
    expect(at).toEqual([110, 120, 140])
    at.length = 0
    await swipe(plot, [100, 50], [140, 52], null)
    pointer(plot, 'pointermove', 145, 120, { pointerType: 'touch', pointerId: 2 })
    expect(at).toEqual([110, 120, 140, 145])
  })

  it('上下滑是捲動頁面：不跟，之後往旁邊偏也不跟', async () => {
    const { at, plot } = setup()
    await swipe(plot, [100, 50], [103, 20], null)
    pointer(plot, 'pointermove', 160, 20, { pointerType: 'touch', pointerId: 2 })
    expect(at).toEqual([])
  })

  it('手抖幾 px 不算滑動', () => {
    const { at, plot } = setup()
    const finger = { pointerType: 'touch', pointerId: 2 }
    pointer(plot, 'pointerdown', 100, 50, finger)
    pointer(plot, 'pointermove', 103, 50, finger)
    expect(at).toEqual([])
    pointer(plot, 'pointermove', 104, 50, finger)
    expect(at).toEqual([104])
  })

  it('放上第二根手指（縮放頁面）就不再跟；全部放開後重新算', async () => {
    const { at, plot } = setup()
    const [a, b] = [{ pointerType: 'touch', pointerId: 2 }, { pointerType: 'touch', pointerId: 3, isPrimary: false }]
    pointer(plot, 'pointerdown', 100, 50, a)
    pointer(plot, 'pointermove', 120, 50, a)
    pointer(plot, 'pointerdown', 200, 50, b)
    pointer(plot, 'pointermove', 140, 50, a)
    pointer(plot, 'pointermove', 220, 50, b)
    expect(at).toEqual([120])
    pointer(plot, 'pointerup', 140, 50, a)
    pointer(plot, 'pointerup', 220, 50, b)
    await swipe(plot, [100, 50], [140, 50])
    expect(at).toEqual([120, 110, 120, 140])
  })

  it('滑鼠移動不走這裡（圖有自己的 mousemove）；沒有給 follow 時不跟', async () => {
    const { at, plot } = setup()
    pointer(plot, 'pointerdown', 100, 50)
    pointer(plot, 'pointermove', 150, 50)
    expect(at).toEqual([])
    wrapper!.unmount()
    const none = setup(false)
    await expect(swipe(none.plot, [100, 50], [140, 50])).resolves.toBeUndefined()
  })

  it('卸載後不再收', async () => {
    const { clear, outside } = setup()
    wrapper!.unmount()
    wrapper = null
    await tap(outside, 0, 0)
    expect(clear).not.toHaveBeenCalled()
  })

  it('isTouch：手指與觸控筆', () => {
    expect(['touch', 'pen', 'mouse', ''].map((pointerType) => isTouch(new PointerEvent('pointerdown', { pointerType })))).toEqual([true, true, false, false])
  })
})
