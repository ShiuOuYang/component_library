import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { usePointerDrag, type UsePointerDragOptions } from '@/components/library/charts/composables/usePointerDrag'
import { pointer } from './plotMouse'

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

function setup(options: Partial<UsePointerDragOptions<string>> = {}) {
  const log: string[] = []
  let drag!: ReturnType<typeof usePointerDrag>
  wrapper = mount(
    defineComponent({
      setup() {
        drag = usePointerDrag<string>({
          start: () => 'S',
          move: (e, s) => log.push(`move ${s} ${e.clientX}`),
          end: (e, s) => void log.push(`end ${s} ${e.clientX}`),
          press: (e, s) => log.push(`press ${s} ${e.clientX}`),
          cancel: (s) => log.push(`cancel ${s}`),
          ...options,
        })
        return () => h('div', { onPointerdown: drag.onPointerdown })
      },
    }),
    { attachTo: document.body }
  )
  const el = wrapper.element
  const down = (x: number, init: PointerEventInit = {}) => pointer(el, 'pointerdown', x, 0, init)
  const fire = (type: string, x = 0, init: PointerEventInit = {}) => pointer(window, type, x, 0, init)
  return { log, drag, down, fire }
}
const later = () => new Promise((r) => setTimeout(r, 0))
const esc = () => {
  const e = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
  document.body.dispatchEvent(e)
  return e
}

describe('usePointerDrag', () => {
  it('離起點夠遠才算拖曳；放開後只略過接著的那一次 click', async () => {
    const { log, drag, down, fire } = setup()
    down(100)
    fire('pointermove', 102)
    expect(log).toEqual([])
    fire('pointermove', 103)
    // 開始之後靠回起點也照樣收到
    fire('pointermove', 101)
    fire('pointerup', 101)
    expect(log).toEqual(['move S 103', 'move S 101', 'end S 101'])
    expect(drag.consumeClick()).toBe(true)
    expect(drag.consumeClick()).toBe(false)
    // 放開之後不再收
    fire('pointermove', 200)
    fire('pointerup', 200)
    expect(log).toHaveLength(3)
  })

  it('手指拖曳後沒有 click：下一次點一下不能被略過', async () => {
    const { drag, down, fire } = setup()
    down(0, { pointerType: 'touch' })
    fire('pointermove', 20, { pointerType: 'touch' })
    fire('pointerup', 20, { pointerType: 'touch' })
    await later()
    expect(drag.consumeClick()).toBe(false)
  })

  it('沒拖動就放開是 press，click 照常；end 回傳 false 也不略過', () => {
    const { log, drag, down, fire } = setup()
    down(5)
    fire('pointerup', 6)
    expect(log).toEqual(['press S 6'])
    expect(drag.consumeClick()).toBe(false)

    wrapper!.unmount()
    const again = setup({ end: () => false })
    again.down(5)
    again.fire('pointermove', 50)
    again.fire('pointerup', 50)
    expect(again.drag.consumeClick()).toBe(false)
  })

  it('threshold 可以改：0 是一動就算', () => {
    const { log, down, fire } = setup({ threshold: 0 })
    down(5)
    fire('pointermove', 5)
    expect(log).toEqual(['move S 5'])
  })

  it('變成捲動頁面（pointercancel）：還原，之後放開不算數', () => {
    const { log, drag, down, fire } = setup()
    down(0)
    fire('pointermove', 30)
    fire('pointercancel')
    fire('pointerup', 60)
    expect(log).toEqual(['move S 30', 'cancel S'])
    expect(drag.consumeClick()).toBe(false)
  })

  it('Esc 取消拖曳，不會連外面的對話框一起關掉；放開滑鼠那次 click 也略過', () => {
    const outer = vi.fn()
    document.addEventListener('keydown', outer)
    const { log, drag, down, fire } = setup()
    // 還沒拖動：不攔
    down(0)
    expect(esc().defaultPrevented).toBe(false)
    expect(outer).toHaveBeenCalledTimes(1)
    fire('pointermove', 30)
    expect(esc().defaultPrevented).toBe(true)
    expect(outer).toHaveBeenCalledTimes(1)
    expect(log).toEqual(['move S 30', 'cancel S'])
    fire('pointerup', 60)
    expect(log).toHaveLength(2)
    expect(drag.consumeClick()).toBe(true)
    // 沒有在拖：放行
    expect(esc().defaultPrevented).toBe(false)
    expect(outer).toHaveBeenCalledTimes(2)
    document.removeEventListener('keydown', outer)
  })

  it('只認一開始按下的那根手指', () => {
    const { log, down, fire } = setup()
    down(0, { pointerId: 1, pointerType: 'touch' })
    down(500, { pointerId: 2, pointerType: 'touch', isPrimary: false })
    fire('pointermove', 510, { pointerId: 2 })
    fire('pointerup', 510, { pointerId: 2 })
    fire('pointercancel', 510, { pointerId: 2 })
    expect(log).toEqual([])
    fire('pointermove', 20)
    fire('pointerup', 20)
    expect(log).toEqual(['move S 20', 'end S 20'])
  })

  it('沒收到放開就又按下（視窗外放開）：前一次先還原', () => {
    const { log, down, fire } = setup()
    down(0)
    fire('pointermove', 30)
    down(100)
    fire('pointerup', 100)
    expect(log).toEqual(['move S 30', 'cancel S', 'press S 100'])
  })

  it('沒收到放開，滑鼠回來時已經沒按著鍵：還原；手指沒有這種情形，不看按鍵', () => {
    const { log, drag, down, fire } = setup()
    down(0)
    fire('pointermove', 30)
    fire('pointermove', 60, { buttons: 0 })
    expect(log).toEqual(['move S 30', 'cancel S'])
    fire('pointermove', 90)
    fire('pointerup', 90)
    expect(log).toHaveLength(2)
    expect(drag.consumeClick()).toBe(false)
    down(0, { pointerType: 'touch' })
    fire('pointermove', 30, { pointerType: 'touch', buttons: 0 })
    fire('pointerup', 30, { pointerType: 'touch' })
    expect(log.slice(2)).toEqual(['move S 30', 'end S 30'])
  })

  it('右鍵、start 回傳 null 都不開始', () => {
    const { log, down, fire } = setup()
    down(0, { button: 2 })
    fire('pointermove', 50)
    fire('pointerup', 50)
    expect(log).toEqual([])

    wrapper!.unmount()
    const none = setup({ start: () => null })
    none.down(0)
    none.fire('pointermove', 50)
    none.fire('pointerup', 50)
    expect(none.log).toEqual([])
  })

  it('拖到一半元件卸載：還原，不再監聽', () => {
    const { log, down, fire } = setup()
    down(0)
    fire('pointermove', 30)
    wrapper!.unmount()
    wrapper = null
    fire('pointermove', 60)
    fire('pointerup', 60)
    expect(log).toEqual(['move S 30', 'cancel S'])
  })
})
