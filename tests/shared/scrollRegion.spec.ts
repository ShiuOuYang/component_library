import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, withDirectives } from 'vue'
import { vScrollRegion } from '@/components/library/shared/scrollRegion'

/** jsdom 沒有版面：用可改的尺寸模擬「內容是否超出」 */
const size = { scrollWidth: 300, clientWidth: 300, scrollHeight: 100, clientHeight: 100 }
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
  Object.assign(size, { scrollWidth: 300, clientWidth: 300, scrollHeight: 100, clientHeight: 100 })
})

/** 同一個測試元件：label 給指令、attrs 給外框、inner 決定內容 */
const Box = defineComponent({
  props: {
    label: { type: String, default: undefined },
    attrs: { type: Object, default: () => ({}) },
    inner: { type: String, default: 'caption' },
  },
  setup(props) {
    return () => {
      const child =
        props.inner === 'caption'
          ? h('table', [h('caption', '良率統計')])
          : props.inner === 'svg'
            ? h('svg', { 'aria-label': 'OEE 瀑布圖' })
            : h('div', props.inner)
      return withDirectives(h('div', { class: 'box', ...props.attrs }, [child]), [[vScrollRegion, props.label]])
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
