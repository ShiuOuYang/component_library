import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, type PropType } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { keepFocus, useKeepFocus } from '@/components/library/charts/composables/useKeepFocus'

/** 依資料順序排的幾個按鈕；焦點離開就收起提示的圖都是這樣掛 */
const Bars = defineComponent({
  props: { names: { type: Array as PropType<string[]>, required: true } },
  emits: ['focus', 'blur'],
  setup(props, { emit }) {
    useKeepFocus()
    return () => h('div', props.names.map((n) => h('button', { key: n, 'data-n': n, onFocus: () => emit('focus', n), onBlur: () => emit('blur', n) }, n)))
  },
})

let w: VueWrapper
function mountIt() {
  w = mount(Bars, { props: { names: ['A', 'B', 'C'] }, attachTo: document.body })
  const button = (n: string) => w.find(`[data-n="${n}"]`).element as HTMLButtonElement
  return { button, sent: (type: string) => (w.emitted(type) ?? []).map(([n]) => n) }
}
const focused = () => (document.activeElement as HTMLElement).dataset?.n
afterEach(() => {
  w?.unmount()
  document.body.innerHTML = ''
})

describe('useKeepFocus：資料更新後焦點還在同一個項目', () => {
  it('順序換了：焦點留著，圖不會收到搬動造成的 blur 與 focus', async () => {
    const { button, sent } = mountIt()
    button('C').focus()
    await w.setProps({ names: ['C', 'A', 'B'] })
    expect(focused()).toBe('C')
    await w.setProps({ names: ['B', 'A', 'C'] })
    expect(focused()).toBe('C')
    expect(sent('focus')).toEqual(['C'])
    expect(sent('blur')).toEqual([])
    // 使用者真的離開還是照常通知
    button('A').focus()
    expect(sent('blur')).toEqual(['C'])
    expect(sent('focus')).toEqual(['C', 'A'])
  })

  it('有焦點的那一個不在了：圖收到一次 blur', async () => {
    const { button, sent } = mountIt()
    button('B').focus()
    await w.setProps({ names: ['A', 'C'] })
    expect(sent('blur')).toEqual(['B'])
    expect(focused()).toBeUndefined()
  })

  it('焦點在圖的外面：不搶', async () => {
    mountIt()
    const outside = document.body.appendChild(document.createElement('input'))
    outside.focus()
    await w.setProps({ names: ['C', 'B', 'A'] })
    expect(document.activeElement).toBe(outside)
  })
})

describe('keepFocus：自己搬動 DOM 的那一段', () => {
  function setup() {
    const root = document.body.appendChild(document.createElement('div'))
    root.innerHTML = '<button>1</button><button>2</button>'
    const [a, b] = root.querySelectorAll('button')
    a.focus()
    /** 圖上掛的監聽：按鈕自己的，與掛在外層、往上冒泡的 */
    const heard: string[] = []
    for (const type of ['blur', 'focus']) a.addEventListener(type, () => heard.push(type))
    for (const type of ['focusin', 'focusout']) root.addEventListener(type, () => heard.push(type))
    return { root, a, b, heard }
  }

  it('搬完之後焦點放回去，中間的事件圖收不到', () => {
    const { root, a, heard } = setup()
    keepFocus(root, () => {
      // Chromium 搬動時會送這兩個；jsdom 不會
      for (const type of ['blur', 'focusout']) a.dispatchEvent(new FocusEvent(type, { bubbles: type === 'focusout' }))
      root.insertBefore(a, null)
    })
    expect(root.lastElementChild).toBe(a)
    expect(document.activeElement).toBe(a)
    expect(heard).toEqual([])
    a.blur()
    expect(heard).toEqual(['blur', 'focusout'])
  })

  it('搬動當中焦點是被移到別的地方：照常通知，也不拉回來', () => {
    const { root, b, heard } = setup()
    keepFocus(root, () => b.focus())
    expect(heard).toEqual(['blur', 'focusout', 'focusin'])
    expect(document.activeElement).toBe(b)
  })

  it('沒有焦點、沒有 root 時照做', () => {
    const { a } = setup()
    a.blur()
    let done = 0
    keepFocus(null, () => done++)
    keepFocus(a, () => done++)
    expect(done).toBe(2)
  })
})
