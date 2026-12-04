import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptSelect from '@/components/library/ui/ChptSelect.vue'
import type { SelectModelValue } from '@/components/library/ui/ChptSelect.vue'

/** 目前項目捲進可視範圍、不能搜尋時打字跳選項、下方空間不夠時往上開 */

const OPTS = [
  { value: 'l1', label: 'Line 1' },
  { value: 'l2', label: 'Line 2' },
  { value: 'pk', label: 'Pack', disabled: true },
  { value: 'p2', label: 'Paint' },
  { value: 'sm', label: 'SMT' },
  { value: 'st', label: 'Stock' },
]

let w: VueWrapper | null = null
const originalScrollIntoView = Element.prototype.scrollIntoView
afterEach(() => {
  Element.prototype.scrollIntoView = originalScrollIntoView
  w?.unmount()
  w = null
  vi.useRealTimers()
  vi.restoreAllMocks()
})
function mountIt(props: Record<string, unknown> = {}) {
  const model = ref<SelectModelValue>('')
  w = mount(
    { render: () => h(ChptSelect, { options: OPTS, label: '產線', clearable: true, modelValue: model.value, 'onUpdate:modelValue': (v: SelectModelValue) => (model.value = v), ...props }) },
    { attachTo: document.body },
  )
  return model
}
const input = () => w!.find('input[role="combobox"]')
const active = () => {
  const id = input().attributes('aria-activedescendant')
  return id ? document.getElementById(id)?.textContent?.trim() : undefined
}
const key = (k: string) => input().trigger('keydown', { key: k })

describe('ChptSelect 鍵盤', () => {
  it('方向鍵移動時把目前項目捲進可視範圍', async () => {
    const spy = vi.fn()
    Element.prototype.scrollIntoView = spy
    mountIt()
    await key('ArrowDown')
    await nextTick()
    for (let i = 0; i < 3; i++) await key('ArrowDown')
    await nextTick()
    await nextTick()
    const last = spy.mock.contexts.at(-1) as HTMLElement
    expect(last.textContent?.trim()).toBe(active())
    expect(spy).toHaveBeenLastCalledWith({ block: 'nearest' })
  })

  it('不能搜尋時打字跳到開頭相符的項目：同一字母輪替、連打成字串、略過停用的', async () => {
    vi.useFakeTimers()
    mountIt()
    await key('p')
    expect(input().attributes('aria-expanded')).toBe('true')
    expect(active()).toBe('Paint') // Pack 停用，略過
    await key('s')
    // 「ps」沒有相符：停在原地
    expect(active()).toBe('Paint')
    vi.advanceTimersByTime(600)
    await key('s')
    expect(active()).toBe('SMT')
    await key('s')
    expect(active()).toBe('Stock')
    vi.advanceTimersByTime(600)
    await key('l')
    await key('i')
    await key('n')
    await key('e')
    await key(' ')
    await key('2')
    expect(active()).toBe('Line 2')
    // 空白在打字中是字元，不會選取
    expect(input().attributes('aria-expanded')).toBe('true')
    await key('Enter')
    expect(input().attributes('aria-expanded')).toBe('false')
  })

  it('可搜尋時打字是輸入文字，不做跳選', async () => {
    mountIt({ filterable: true })
    await key('ArrowDown')
    const before = active()
    await key('s')
    expect(active()).toBe(before)
  })

  it('下方空間不夠、上方比較寬時選單往上開', async () => {
    mountIt()
    const box = w!.find('[data-select-custom]').element as HTMLElement
    vi.spyOn(box, 'getBoundingClientRect').mockReturnValue({ top: 700, bottom: 732, left: 0, right: 200, width: 200, height: 32, x: 0, y: 700, toJSON: () => ({}) })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 768 })
    await key('ArrowDown')
    await nextTick()
    const list = w!.find('[role="listbox"]')
    expect(list.classes()).toContain('bottom-full')
    await key('Escape')
    vi.mocked(box.getBoundingClientRect).mockReturnValue({ top: 100, bottom: 132, left: 0, right: 200, width: 200, height: 32, x: 0, y: 100, toJSON: () => ({}) })
    await key('ArrowDown')
    await nextTick()
    expect(list.classes()).toContain('top-full')
  })
})
