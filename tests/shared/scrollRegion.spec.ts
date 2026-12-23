import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, withDirectives } from 'vue'
import { vScrollRegion } from '@/components/library/shared/scrollRegion'

/** jsdom 沒有版面：用可改的尺寸模擬「內容是否超出」 */
const size = { scrollWidth: 300, clientWidth: 300, scrollHeight: 100, clientHeight: 100, offsetWidth: 80, offsetHeight: 100 }
const descriptors: Record<string, PropertyDescriptor | undefined> = {}
let roCallbacks: (() => void)[] = []

beforeEach(() => {
  for (const k of Object.keys(size) as (keyof typeof size)[]) {
    descriptors[k] = Object.getOwnPropertyDescriptor(HTMLElement.prototype, k)
    Object.defineProperty(HTMLElement.prototype, k, { configurable: true, get: () => size[k] })
  }
  roCallbacks = []
  ;(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
    constructor(cb: () => void) {
      roCallbacks.push(cb)
    }
    observe() {}
    disconnect() {}
  }
})

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  for (const k of Object.keys(size)) {
    const d = descriptors[k]
    if (d) Object.defineProperty(HTMLElement.prototype, k, d)
    else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[k]
  }
  Object.assign(size, { scrollWidth: 300, clientWidth: 300, scrollHeight: 100, clientHeight: 100, offsetWidth: 80, offsetHeight: 100 })
})

/** 同一個測試元件：label 給指令、attrs 給外框、inner 決定內容 */
const Box = defineComponent({
  props: {
    label: { type: String, default: undefined },
    attrs: { type: Object, default: () => ({}) },
    inner: { type: String, default: 'caption' },
    mods: { type: Array as () => string[], default: () => [] },
  },
  setup(props) {
    return () => {
      const child =
        props.inner === 'caption'
          ? h('table', [h('caption', '良率統計'), h('tr', [h('th', '名稱'), h('td', '1')])])
          : props.inner === 'svg'
            ? h('svg', { 'aria-label': 'OEE 瀑布圖' })
            : h('div', props.inner)
      return withDirectives(h('div', { class: 'box', ...props.attrs }, [child]), [[vScrollRegion, props.label, '', Object.fromEntries(props.mods.map((m) => [m, true]))]])
    }
  },
})

function mountBox(props: Record<string, unknown> = {}) {
  const w = mount(Box, { props, attachTo: document.body })
  mounted.push(w)
  return w
}
const resize = async () => {
  roCallbacks.forEach((cb) => cb())
  await nextTick()
}

describe('v-scroll-region', () => {
  it('沒有超出時不加任何屬性', () => {
    const box = mountBox().find('.box')
    expect(box.attributes('tabindex')).toBeUndefined()
    expect(box.attributes('role')).toBeUndefined()
    expect(box.attributes('data-scroll-region')).toBeUndefined()
  })

  it('超出寬度：可聚焦、group、名稱取 caption；變回不超出時拿掉', async () => {
    size.scrollWidth = 600
    const box = mountBox().find('.box')
    expect(box.attributes('tabindex')).toBe('0')
    expect(box.attributes('role')).toBe('group')
    expect(box.attributes('aria-label')).toBe('良率統計')
    expect(box.attributes('data-scroll-region')).toBe('')
    size.scrollWidth = 300
    await resize()
    expect(box.attributes('tabindex')).toBeUndefined()
    expect(box.attributes('role')).toBeUndefined()
    expect(box.attributes('aria-label')).toBeUndefined()
  })

  it('超出高度也算', () => {
    size.scrollHeight = 400
    expect(mountBox().find('.box').attributes('tabindex')).toBe('0')
  })

  it('指定名稱優先；沒有 caption 時取第一個 aria-label', () => {
    size.scrollWidth = 600
    expect(mountBox({ label: '工單清單' }).find('.box').attributes('aria-label')).toBe('工單清單')
    expect(mountBox({ inner: 'svg' }).find('.box').attributes('aria-label')).toBe('OEE 瀑布圖')
  })

  it('沒有任何名稱時只加 tabindex，不加 role', () => {
    size.scrollWidth = 600
    const box = mountBox({ inner: 'x' }).find('.box')
    expect(box.attributes('tabindex')).toBe('0')
    expect(box.attributes('role')).toBeUndefined()
  })

  it('不覆蓋作者自己寫的屬性，收回時也不會拿掉', async () => {
    size.scrollWidth = 600
    const box = mountBox({ label: '自動', attrs: { role: 'group', 'aria-label': '作者的名稱', tabindex: '-1' } }).find('.box')
    expect(box.attributes('role')).toBe('group')
    expect(box.attributes('aria-label')).toBe('作者的名稱')
    expect(box.attributes('tabindex')).toBe('-1')
    size.scrollWidth = 300
    await resize()
    expect(box.attributes('role')).toBe('group')
    expect(box.attributes('aria-label')).toBe('作者的名稱')
  })

  it('名稱改變時更新', async () => {
    size.scrollWidth = 600
    const w = mountBox({ label: 'A' })
    expect(w.find('.box').attributes('aria-label')).toBe('A')
    await w.setProps({ label: 'B' })
    expect(w.find('.box').attributes('aria-label')).toBe('B')
  })
})

describe('v-scroll-region：看得出旁邊還有', () => {
  const edges = (el: Element) => [el.hasAttribute('data-more-start'), el.hasAttribute('data-more-end')]
  const surface = (el: HTMLElement) => el.style.getPropertyValue('--scroll-surface')
  async function scrollTo(el: HTMLElement, left: number) {
    el.scrollLeft = left
    el.dispatchEvent(new Event('scroll'))
    await nextTick()
  }

  it('左邊、右邊有沒有沒看到的，跟著捲動更新；放得下時都沒有', async () => {
    const box = mountBox().find<HTMLElement>('.box').element
    expect(edges(box)).toEqual([false, false])
    size.scrollWidth = 600
    await resize()
    expect(edges(box)).toEqual([false, true])
    await scrollTo(box, 100)
    expect(edges(box)).toEqual([true, true])
    await scrollTo(box, 300)
    expect(edges(box)).toEqual([true, false])
    size.scrollWidth = 300
    await resize()
    expect(edges(box)).toEqual([false, false])
  })

  it('框後面緊接著陰影層（data-scroll-edges）時，讓它避開捲軸；接的是別的東西就不動', async () => {
    Object.assign(size, { scrollWidth: 600, offsetWidth: 315, offsetHeight: 110 })
    const box = mountBox().find<HTMLElement>('.box').element
    const next = document.createElement('div')
    box.after(next)
    await resize()
    expect(next.getAttribute('style')).toBeNull()
    next.setAttribute('data-scroll-edges', '')
    await resize()
    expect([next.style.right, next.style.bottom]).toEqual(['15px', '10px'])
    next.remove()
  })

  it('.hint 只標邊緣：裡面自己就能用鍵盤走，不用再多一個 Tab 停靠點', () => {
    size.scrollWidth = 600
    const box = mountBox({ mods: ['hint'] }).find('.box')
    expect(box.attributes('data-more-end')).toBe('')
    expect(box.attributes('tabindex')).toBeUndefined()
    expect(box.attributes('role')).toBeUndefined()
  })

  it('往右捲之後給出背後的底色；切換深淺色時重取，過場走完再取一次；都捲回去就不再監看', async () => {
    vi.useFakeTimers()
    try {
      size.scrollWidth = 600
      document.body.style.backgroundColor = 'rgb(255, 255, 255)'
      const w = mountBox()
      const box = w.find<HTMLElement>('.box').element
      expect(surface(box)).toBe('')
      await scrollTo(box, 100)
      expect(surface(box)).toBe('rgb(255, 255, 255)')
      document.body.style.backgroundColor = 'rgb(90, 90, 90)'
      document.documentElement.classList.add('dark')
      await nextTick()
      await nextTick()
      expect(surface(box)).toBe('rgb(90, 90, 90)')
      document.body.style.backgroundColor = 'rgb(20, 20, 20)'
      vi.advanceTimersByTime(400)
      expect(surface(box)).toBe('rgb(20, 20, 20)')
      await scrollTo(box, 0)
      expect(surface(box)).toBe('')
      document.documentElement.classList.remove('dark')
      await nextTick()
      await nextTick()
      vi.advanceTimersByTime(400)
      expect(surface(box)).toBe('')
      // 捲到一半就卸載：也要收乾淨
      await scrollTo(box, 100)
      w.unmount()
      mounted.length = 0
      document.documentElement.classList.add('dark')
      await nextTick()
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      document.body.style.backgroundColor = ''
      vi.useRealTimers()
    }
  })

  it('.pin：左右捲動的表格把第一欄固定住，聚焦捲動時讓開它的寬度；第一欄超過一半時不固定', async () => {
    size.scrollWidth = 600
    const box = mountBox({ mods: ['pin'] }).find<HTMLElement>('.box')
    expect(box.attributes('data-pin-first')).toBe('')
    expect(box.element.style.scrollPaddingLeft).toBe('80px')
    size.offsetWidth = 151
    await resize()
    expect(box.attributes('data-pin-first')).toBeUndefined()
    expect(box.element.style.scrollPaddingLeft).toBe('')
    size.offsetWidth = 150
    await resize()
    expect(box.attributes('data-pin-first')).toBe('')
    // 放得下：不用固定
    size.scrollWidth = 300
    await resize()
    expect(box.attributes('data-pin-first')).toBeUndefined()
    // 沒寫 .pin 的表格不受影響
    size.scrollWidth = 600
    expect(mountBox().find('.box').attributes('data-pin-first')).toBeUndefined()
  })
})
