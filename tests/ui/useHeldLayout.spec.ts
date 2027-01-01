import { afterEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { useHeldLayout } from '@/components/library/ui/table/useHeldLayout'

/** 篩選面板開著時留住的版面：記哪些寬度、什麼時候恢復。整張表格一起看的在 ChptTableFilters.spec.ts */

const place = vi.hoisted(() => ({ hold: vi.fn(), settle: vi.fn() }))
vi.mock('@/components/library/shared/useSteadyPlace', () => ({
  holdPlace: (el: Element) => {
    place.hold(el)
    return place.settle
  },
}))

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.clearAllMocks()
})

/** 兩層表頭：「規格」底下有兩欄，「單號」從第一層延伸下來 */
function layout() {
  const root = document.createElement('div')
  root.innerHTML = `<div class="box"><table><thead>
    <tr><th data-lead data-width="40"></th><th data-width="210"></th><th data-leaf="2" data-width="90"></th></tr>
    <tr><th data-leaf="0" data-width="120"></th><th data-leaf="1" data-width="80"></th></tr>
  </thead></table></div>`
  root.querySelectorAll<HTMLElement>('th').forEach((th) => {
    vi.spyOn(th, 'getBoundingClientRect').mockReturnValue({ width: Number(th.dataset.width) } as DOMRect)
  })
  const box = root.querySelector<HTMLElement>('.box')!
  let api!: ReturnType<typeof useHeldLayout>
  wrapper = mount({
    setup() {
      api = useHeldLayout({ head: () => root.querySelector('thead'), box: () => box, chips: () => null })
      return () => h('i')
    },
  })
  return { ...api, box }
}
const later = () => new Promise((done) => setTimeout(done))

describe('useHeldLayout', () => {
  it('寬度照欄位左到右：勾選欄在前，多層表頭不照寫在哪一層；群組欄不算', () => {
    const { held, hold } = layout()
    hold('a', true)
    expect(held.value).toEqual({ key: 'a', widths: [40, 120, 80, 90], height: 0, chips: 0 })
  })

  it('收起來下一輪才恢復；恢復前後量一次位置，移了多少就捲回多少', async () => {
    const off = vi.spyOn(window, 'removeEventListener')
    const { held, hold, box } = layout()
    hold('a', true)
    hold('a', false)
    expect(held.value).not.toBeNull()
    await later()
    expect(held.value).toBeNull()
    expect(place.hold).toHaveBeenCalledWith(box)
    expect(place.settle).toHaveBeenCalledTimes(1)
    expect(off.mock.calls.map(([name]) => name)).toEqual(['pointerdown', 'pointerup', 'pointercancel'])
    off.mockRestore()
  })

  it('先打開別欄、原本的才收起來：留著別欄的', async () => {
    const { held, hold } = layout()
    hold('a', true)
    hold('b', true)
    hold('a', false)
    await later()
    expect(held.value?.key).toBe('b')
  })
})
