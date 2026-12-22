import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { useSpanDrag, type UseSpanDragOptions } from '@/components/library/charts/composables/useSpanDrag'
import { pointer } from './plotMouse'

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

/** 每 10px 一期；負的位置當作圖外 */
function setup(options: Partial<UseSpanDragOptions> = {}) {
  const spans: [number, number][] = []
  let drag!: ReturnType<typeof useSpanDrag>
  wrapper = mount(
    defineComponent({
      setup() {
        drag = useSpanDrag({ enabled: () => true, indexAt: (e) => (e.clientX < 0 ? null : Math.floor(e.clientX / 10)), onSelect: (s) => spans.push(s), ...options })
        return () => h('div', { onPointerdown: drag.onPointerdown })
      },
    }),
    { attachTo: document.body }
  )
  const down = (x: number) => pointer(wrapper!.element, 'pointerdown', x, 0)
  const fire = (type: string, x = 0) => pointer(window, type, x, 0)
  return { spans, drag, down, fire }
}

describe('useSpanDrag', () => {
  it('移到別期才有範圍；往回拖也是由小到大', () => {
    const { spans, drag, down, fire } = setup()
    down(52)
    fire('pointermove', 58)
    expect(drag.dragSpan.value).toBeNull()
    fire('pointermove', 21)
    expect(drag.dragSpan.value).toEqual([2, 5])
    fire('pointerup', 21)
    expect(spans).toEqual([[2, 5]])
    expect(drag.dragSpan.value).toBeNull()
    expect(drag.consumeClick()).toBe(true)
  })

  it('還在同一期就放開：是點一下，不是只有一期的範圍', () => {
    const { spans, drag, down, fire } = setup()
    down(52)
    fire('pointermove', 57)
    fire('pointerup', 57)
    expect(spans).toEqual([])
    expect(drag.consumeClick()).toBe(false)
  })

  it('拖出去又拖回起點：沒有選，也不算點一下', () => {
    const { spans, drag, down, fire } = setup()
    down(52)
    fire('pointermove', 80)
    fire('pointermove', 52)
    expect(drag.dragSpan.value).toEqual([5, 5])
    fire('pointerup', 52)
    expect(spans).toEqual([])
    expect(drag.consumeClick()).toBe(true)
  })

  it('拖到圖外：停在最後的位置', () => {
    const { spans, down, fire } = setup()
    down(52)
    fire('pointermove', 20)
    fire('pointermove', -5)
    fire('pointerup', -5)
    expect(spans).toEqual([[2, 5]])
  })

  it('變成捲動頁面：範圍收掉，不送出', () => {
    const { spans, drag, down, fire } = setup()
    down(10)
    fire('pointermove', 60)
    expect(drag.dragSpan.value).toEqual([1, 6])
    fire('pointercancel')
    expect(drag.dragSpan.value).toBeNull()
    fire('pointerup', 60)
    expect(spans).toEqual([])
  })

  it('threshold：連續座標時免得手抖', () => {
    const { drag, down, fire } = setup({ threshold: 4, indexAt: (e) => e.clientX })
    down(100)
    fire('pointermove', 104)
    expect(drag.dragSpan.value).toBeNull()
    fire('pointermove', 105)
    expect(drag.dragSpan.value).toEqual([100, 105])
  })

  it('關閉、或按在圖外：不開始', () => {
    const off = setup({ enabled: () => false })
    off.down(10)
    off.fire('pointermove', 60)
    expect(off.drag.dragSpan.value).toBeNull()
    off.fire('pointerup', 60)
    expect(off.spans).toEqual([])
    wrapper!.unmount()
    const out = setup()
    out.down(-3)
    out.fire('pointermove', 60)
    out.fire('pointerup', 60)
    expect(out.spans).toEqual([])
  })
})
