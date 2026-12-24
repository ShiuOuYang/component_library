import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, defineComponent, h, nextTick, ref, withDirectives, type PropType } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { mount, type VueWrapper } from '@vue/test-utils'
import { vDisabled } from '@/components/library/shared/disabled'

const Control = defineComponent({
  props: { tag: { type: String, default: 'button' }, off: Boolean, attrs: { type: Object as PropType<Record<string, unknown>>, default: () => ({}) } },
  setup: (props) => () => h('div', [withDirectives(h(props.tag, props.attrs, props.tag === 'fieldset' ? [h('input', { id: 'in' }), h('button', { id: 'ok' })] : undefined), [[vDisabled, props.off]]), h('button', { id: 'other' })]),
})

let w: VueWrapper
function mountIt(tag = 'button', attrs: Record<string, unknown> = {}, off = false) {
  w = mount(Control, { props: { tag, attrs, off }, attachTo: document.body })
  const el = w.element.firstElementChild as HTMLButtonElement & HTMLInputElement & HTMLFieldSetElement
  const set = (value: boolean) => w.setProps({ off: value })
  return { el, set, other: w.find('#other').element as HTMLButtonElement }
}
/** 瀏覽器會把焦點從停用的元素上丟掉；jsdom 不會，停用中的也不能 blur() */
function lose(el: HTMLElement, box: HTMLFieldSetElement) {
  box.disabled = false
  el.blur()
  box.disabled = true
  expect(document.activeElement).toBe(document.body)
}
/** 送出去，看有沒有被攔下來 */
const send = (el: Element, event: Event) => {
  el.dispatchEvent(event)
  return event.defaultPrevented
}
const key = (name: string, init: KeyboardEventInit = {}) => new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init })
afterEach(() => {
  w?.unmount()
  vi.useRealTimers()
})

describe('v-disabled', () => {
  it('沒有焦點時跟 :disabled 一樣', async () => {
    const { el, set } = mountIt('button', {}, true)
    expect(el.disabled).toBe(true)
    expect(el.hasAttribute('aria-disabled')).toBe(false)
    await set(false)
    expect(el.disabled).toBe(false)
    await set(true)
    expect(el.disabled).toBe(true)
  })

  it('有焦點的按鈕：焦點留著，標成停用，按了沒有反應；恢復之後照常', async () => {
    const onClick = vi.fn()
    const outer = vi.fn()
    const { el, set } = mountIt('button', { onClick })
    w.element.addEventListener('click', outer)
    el.focus()
    await set(true)
    expect(document.activeElement).toBe(el)
    expect([el.disabled, el.getAttribute('aria-disabled')]).toEqual([false, 'true'])
    el.click()
    expect(send(el, key('Enter'))).toBe(true)
    expect(send(el, key(' '))).toBe(true)
    expect(onClick).not.toHaveBeenCalled()
    expect(outer).not.toHaveBeenCalled()

    await set(false)
    expect(document.activeElement).toBe(el)
    expect([el.disabled, el.hasAttribute('aria-disabled')]).toEqual([false, false])
    el.click()
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(send(el, key('Enter'))).toBe(false)
  })

  it.each([
    ['button', ['Tab', 'Escape', 'F5', 'ArrowRight', 'j'], ['Enter', ' ']],
    ['input', ['Tab', 'Escape', 'F5'], ['Enter', ' ', 'ArrowRight', 'j', 'Backspace']],
  ])('停用中的 %s 上：離開、關掉、快捷鍵照常往外送；會做事的鍵沒有反應', async (tag, passing, muted) => {
    const outer = vi.fn()
    const { el, set } = mountIt(tag)
    el.focus()
    await set(true)
    w.element.addEventListener('keydown', outer)
    for (const name of passing) expect(send(el, key(name))).toBe(false)
    expect(send(el, key('s', { ctrlKey: true }))).toBe(false)
    expect(outer).toHaveBeenCalledTimes(passing.length + 1)
    for (const name of muted) expect(send(el, key(name))).toBe(true)
    expect(send(el, key('Enter', { ctrlKey: true }))).toBe(true)
    expect(outer).toHaveBeenCalledTimes(passing.length + 1)
  })

  it('焦點離開後才真的停用；切到別的視窗不算離開', async () => {
    const { el, set, other } = mountIt()
    el.focus()
    await set(true)
    el.dispatchEvent(new FocusEvent('blur'))
    expect(el.disabled).toBe(false)
    other.focus()
    expect([el.disabled, el.hasAttribute('aria-disabled')]).toEqual([true, false])
    await set(false)
    expect(el.disabled).toBe(false)
  })

  it('輸入框：先改成唯讀，打字、貼上、滾輪都沒有反應；原本就唯讀的恢復後還是唯讀', async () => {
    const heard = vi.fn()
    const { el, set, other } = mountIt('input', { onKeydown: heard, onPaste: heard, onWheel: heard })
    el.focus()
    await set(true)
    expect([el.readOnly, el.disabled]).toEqual([true, false])
    for (const event of [key('a'), key('Enter'), key('ArrowUp'), new Event('paste', { cancelable: true }), new Event('wheel', { cancelable: true })]) expect(send(el, event)).toBe(true)
    expect(heard).not.toHaveBeenCalled()
    await set(false)
    expect(el.readOnly).toBe(false)
    expect(send(el, key('a'))).toBe(false)
    other.focus()
    w.unmount()

    const next = mountIt('input', { readonly: true })
    next.el.focus()
    await next.set(true)
    await next.set(false)
    expect(next.el.readOnly).toBe(true)
  })

  it('停用時開始掃描、掃到一半恢復：等這次掃完，不會收到半個條碼', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
    const { el, set, other } = mountIt('input')
    el.focus()
    await set(true)
    const type = (text: string) => {
      for (const char of text) {
        vi.advanceTimersByTime(20)
        expect(send(el, key(char))).toBe(true)
      }
    }
    type('WO-2')
    await set(false)
    expect(el.readOnly).toBe(true)
    type('0251')
    expect(send(el, key('Enter'))).toBe(true)
    vi.advanceTimersByTime(100)
    expect([el.readOnly, el.hasAttribute('aria-disabled')]).toEqual([false, false])
    expect(send(el, key('W'))).toBe(false)

    // 又停用了、焦點離開了：以最後的為準
    await set(true)
    type('A1')
    await set(false)
    await set(true)
    vi.advanceTimersByTime(500)
    expect(el.getAttribute('aria-disabled')).toBe('true')
    type('A1')
    await set(false)
    other.focus()
    expect([el.disabled, el.readOnly, el.hasAttribute('aria-disabled')]).toEqual([false, false, false])
    // 掃完整筆才恢復的：不用等
    el.focus()
    await set(true)
    type('A1')
    send(el, key('Enter'))
    await set(false)
    expect(el.readOnly).toBe(false)
  })

  it('勾選框：按空白鍵、點了都不會變', async () => {
    const { el, set } = mountIt('input', { type: 'checkbox' })
    el.focus()
    await set(true)
    el.click()
    expect(el.checked).toBe(false)
    expect(send(el, key(' '))).toBe(true)
  })

  it('沒有變就不動：別的指令（v-can）停用的不會被改回來', async () => {
    const { el, set } = mountIt()
    el.setAttribute('disabled', '')
    await w.setProps({ attrs: { title: 'x' } })
    expect(el.title).toBe('x')
    expect(el.disabled).toBe(true)
    await set(false)
    expect(el.disabled).toBe(true)
  })

  it('搬動位置時剛好停用（下移到最後一個）：焦點還在同一顆', async () => {
    const list = ref(['1', '2', '3'])
    const row = (n: string, i: number) => h('li', { key: n }, [withDirectives(h('button', { id: `down${n}` }), [[vDisabled, i === list.value.length - 1]])])
    w = mount({ render: () => h('ul', list.value.map(row)) }, { attachTo: document.body })
    const down = document.getElementById('down2') as HTMLButtonElement
    down.focus()
    list.value = ['3', '1', '2']
    await nextTick()
    expect(document.activeElement).toBe(down)
    expect([down.disabled, down.getAttribute('aria-disabled')]).toEqual([false, 'true'])
    list.value = ['2', '3', '1']
    await nextTick()
    expect([down.disabled, down.hasAttribute('aria-disabled')]).toEqual([false, false])
  })

  it('停用中整個拿掉：監聽一起拿掉', async () => {
    const { el, set } = mountIt()
    el.focus()
    await set(true)
    w.unmount()
    document.body.append(el)
    expect(send(el, key('Enter'))).toBe(false)
    el.remove()
  })

  it('整塊停用（fieldset）：恢復後焦點還給原本那一個，等的時候再按 Enter 也一樣', async () => {
    const { el, set } = mountIt('fieldset')
    const input = el.querySelector('input')!
    input.focus()
    await set(true)
    expect(el.disabled).toBe(true)
    lose(input, el)
    document.body.dispatchEvent(key('Enter'))
    await set(false)
    expect(document.activeElement).toBe(input)
  })

  it('整塊停用：等的時候自己去了別的地方、那一個不見了、焦點本來就不在裡面，都不搶', async () => {
    const { el, set, other } = mountIt('fieldset')
    const input = el.querySelector('input')!
    const wait = async (meanwhile: () => void) => {
      input.focus()
      await set(true)
      lose(input, el)
      meanwhile()
      await set(false)
      return document.activeElement
    }
    expect(await wait(() => document.body.dispatchEvent(key('PageDown')))).toBe(document.body)
    expect(await wait(() => document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })))).toBe(document.body)
    expect(await wait(() => other.focus())).toBe(other)
    await set(true)
    await set(false)
    expect(document.activeElement).toBe(other)
    expect(await wait(() => input.remove())).toBe(document.body)
  })

  it('伺服器先畫好的頁面也是停用的', async () => {
    const html = (off: boolean) => renderToString(createSSRApp(Control, { off, attrs: { type: 'button' } }))
    expect(await html(true)).toContain('<button type="button" disabled>')
    expect(await html(false)).toContain('<button type="button">')
  })
})
