import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { isTouch, useTouchHover } from '@/components/library/charts/composables/useTouchHover'
import { mouse, pointer, swipe, tap } from './plotMouse'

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

describe('useTouchHover 的 marks：指到圖上空白的地方', () => {
  async function marked() {
    const log: string[] = []
    const shown = ref(true)
    const setup = () => {
      const root = ref<HTMLElement | null>(null)
      useTouchHover(root, { clear: () => log.push('clear'), marks: '[data-mark], [data-band]' })
      return () =>
        shown.value
          ? h('div', { ref: root, key: 'a' }, [
              h('svg', { onMousemove: () => log.push('move') }, [h('g', { 'data-mark': '' }, [h('circle')]), h('rect', { 'data-band': '' }), h('text')]),
              h('button', { type: 'button' }, [h('svg', { class: 'icon' })]),
            ])
          : h('div', { ref: root, key: 'b' }, [h('svg', [h('circle', { 'data-mark': '' }), h('text')])])
    }
    wrapper = mount({ setup }, { attachTo: document.body })
    // 監聽是在 ref 有值之後才掛上
    await nextTick()
    const find = (selector: string) => wrapper!.element.querySelector(selector)!
    return { log, shown, find, clears: () => log.filter((e) => e === 'clear').length }
  }

  it('滑鼠離開標記一小段才收起，只收一次；經過標記之間的小縫不收', async () => {
    const { find, clears } = await marked()
    mouse(find('circle'), 'mousemove', 50, 50)
    mouse(find('text'), 'mousemove', 58, 55)
    expect(clears()).toBe(0)
    mouse(find('[data-band]'), 'mousemove', 64, 55)
    mouse(find('text'), 'mousemove', 74, 55)
    expect(clears()).toBe(0)
    mouse(find('text'), 'mousemove', 77, 55)
    expect(clears()).toBe(1)
    mouse(find('text'), 'mousemove', 200, 55)
    expect(clears()).toBe(1)
  })

  it('先收起來，圖自己的 mousemove 才處理（游標線照新的位置畫）', async () => {
    const { log, find } = await marked()
    mouse(find('circle'), 'mousemove', 50, 50)
    log.length = 0
    mouse(find('text'), 'mousemove', 80, 50)
    expect(log).toEqual(['clear', 'move'])
  })

  it('按著拖曳時不收，放開之後再判斷', async () => {
    const { find, clears } = await marked()
    mouse(find('circle'), 'mousemove', 50, 50)
    mouse(find('text'), 'mousemove', 120, 50, { buttons: 1 })
    expect(clears()).toBe(0)
    mouse(find('text'), 'mousemove', 121, 50)
    expect(clears()).toBe(1)
  })

  it('移到圖例上是離開圖面，圖自己會處理；回到空白處不再收一次', async () => {
    const { find, clears } = await marked()
    mouse(find('circle'), 'mousemove', 50, 50)
    mouse(find('button'), 'mousemove', 50, 200)
    mouse(find('text'), 'mousemove', 50, 150)
    expect(clears()).toBe(0)
  })

  it('手指點空白處收起來；點標記、圖例（連同裡面的圖示）不收', async () => {
    const { find, clears } = await marked()
    for (const on of ['circle', '[data-band]', 'button', '.icon']) await tap(find(on), 0, 0)
    expect(clears()).toBe(0)
    await tap(find('text'), 0, 0)
    expect(clears()).toBe(1)
  })

  it('圖換成另一個元素（空資料 → 有資料）之後照樣有效', async () => {
    const { shown, find, clears } = await marked()
    shown.value = false
    await nextTick()
    mouse(find('circle'), 'mousemove', 50, 50)
    mouse(find('text'), 'mousemove', 90, 50)
    expect(clears()).toBe(1)
  })
})
