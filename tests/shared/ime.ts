import { flushPromises } from '@vue/test-utils'
import { vi } from 'vitest'

/**
 * 模擬在輸入框裡打字（含中文輸入法），事件的內容與順序跟 Chrome 一樣：
 * 組字中每變一次送一次 input（isComposing），選好字先送 input 才送 compositionend
 */
type Field = HTMLInputElement | HTMLTextAreaElement
/** 組字前的內容 */
const BASE = new WeakMap<Field, string>()

const input = (data: string, isComposing: boolean) =>
  new InputEvent('input', { bubbles: true, data, isComposing, inputType: isComposing ? 'insertCompositionText' : 'insertText' })

/** 接在後面打一段（不經過輸入法） */
export async function type(el: Element, text: string): Promise<void> {
  const field = el as Field
  field.focus()
  field.value += text
  field.dispatchEvent(input(text, false))
  await flushPromises()
}

/** 組字：compose(el, 'ㄋ', 'ㄋㄧ', 'ㄋㄧˇ') */
export async function compose(el: Element, ...steps: string[]): Promise<void> {
  const field = el as Field
  field.focus()
  if (!BASE.has(field)) {
    BASE.set(field, field.value)
    field.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: '' }))
  }
  for (const step of steps) {
    field.value = BASE.get(field)! + step
    field.dispatchEvent(new CompositionEvent('compositionupdate', { bubbles: true, data: step }))
    field.dispatchEvent(input(step, true))
    await flushPromises()
  }
}

/** 選好字；空字串是取消 */
export async function commit(el: Element, text: string): Promise<void> {
  const field = el as Field
  field.value = (BASE.get(field) ?? '') + text
  BASE.delete(field)
  field.dispatchEvent(input(text, true))
  field.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: text }))
  await flushPromises()
}

/** 輸入法在用的按鍵；safari 是「已經結束組字才送確認用的 Enter」。回傳有沒有被元件攔下來 */
export async function imeKey(el: Element, key: string, safari = false): Promise<boolean> {
  const event = new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true, isComposing: !safari })
  Object.defineProperty(event, 'keyCode', { value: 229 })
  el.dispatchEvent(event)
  await flushPromises()
  return event.defaultPrevented
}

/** 還在組字就把焦點移走：跟 Chrome 一樣先把組字中的字收下，才離開。用完 vi.restoreAllMocks() */
export function commitOnLeave(): void {
  const { focus } = HTMLElement.prototype
  vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (this: HTMLElement, options?: FocusOptions) {
    const from = document.activeElement as Field
    const base = BASE.get(from)
    if (from !== this && base !== undefined) void commit(from, from.value.slice(base.length))
    focus.call(this, options)
  })
}
