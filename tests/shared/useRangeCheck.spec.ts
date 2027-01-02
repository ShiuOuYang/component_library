import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { useRangeCheck } from '@/components/library/shared/useRangeCheck'

const KEYS = ['a', 'b', 'c', 'd', 'e', 'f']

describe('useRangeCheck：這一次要改哪幾個', () => {
  /** 照回傳的結果改，像元件裡那樣 */
  function list(order: () => readonly string[] = () => KEYS, start: string[] = []) {
    const on = new Set(start)
    const range = useRangeCheck(order)
    const pick = (key: string, through = false) => {
      const change = range.pick(key, (k) => on.has(k), through)
      change.keys.forEach((k) => (change.on ? on.add(k) : on.delete(k)))
      return change
    }
    return { on, pick, now: () => [...on].sort().join('') }
  }

  it('平常只改按的那一個；按著 Shift 從上一次的到這一個，往上、往下都可以', () => {
    const { pick, now } = list()
    expect(pick('b')).toEqual({ keys: ['b'], on: true })
    expect(pick('e', true)).toEqual({ keys: ['b', 'c', 'd', 'e'], on: true })
    // 起點不變：再往上，是從 b 到 a
    expect(pick('a', true)).toEqual({ keys: ['a', 'b'], on: true })
    expect(now()).toBe('abcde')
  })

  it('上一次是取消的，就整段取消', () => {
    const { pick, now } = list(undefined, [...KEYS])
    expect(pick('e')).toEqual({ keys: ['e'], on: false })
    expect(pick('b', true)).toEqual({ keys: ['b', 'c', 'd', 'e'], on: false })
    expect(now()).toBe('af')
  })

  it('還沒勾過、按同一個、整段本來就都是那樣：只改按的那一個，而且它變成新的起點', () => {
    const { pick, now } = list()
    expect(pick('c', true)).toEqual({ keys: ['c'], on: true })
    expect(pick('c', true)).toEqual({ keys: ['c'], on: false })
    pick('a')
    pick('d', true)
    expect(now()).toBe('abcd')
    // a～c 都勾了：這次是取消 c，接著從 c 取消到 d
    expect(pick('c', true)).toEqual({ keys: ['c'], on: false })
    expect(pick('d', true)).toEqual({ keys: ['c', 'd'], on: false })
    expect(now()).toBe('ab')
  })

  it('只算現在看得到、可以勾的；起點不見了、在別的地方被改掉，就只改按的那一個', () => {
    let shown = ['a', 'c', 'e', 'f']
    const { on, pick } = list(() => shown)
    pick('a')
    expect(pick('e', true).keys).toEqual(['a', 'c', 'e'])
    shown = ['c', 'e', 'f']
    expect(pick('f', true)).toEqual({ keys: ['f'], on: true })
    // f 變成新的起點
    on.delete('e')
    expect(pick('c', true)).toEqual({ keys: ['c', 'e', 'f'], on: true })
    // 按了「清除」之類的：f 已經不是剛剛勾的樣子
    on.clear()
    expect(pick('c', true)).toEqual({ keys: ['c'], on: true })
  })
})

/** 一份清單：勾選框（包在標籤裡）、可以切換的按鈕、樹的一列；裡面另外放一份清單、一顆按鈕、一個連結 */
const picks: string[] = []
const inner: string[] = []
const innerOn = new Set<string>()
const Demo = defineComponent(() => {
  const on = ref(new Set<string>())
  const range = useRangeCheck(() => KEYS)
  const nested = useRangeCheck(() => ['x', 'y', 'z'])
  const toggleInner = (key: string) => {
    const { keys } = nested.pick(key, (k) => innerOn.has(k))
    inner.push(keys.join(''))
    keys.forEach((k) => innerOn.add(k))
  }
  const toggle = (key: string) => {
    const { keys, on: checked } = range.pick(key, (k) => on.value.has(k))
    picks.push(`${keys.join('')}${checked ? '+' : '-'}`)
    on.value = new Set(checked ? [...on.value, ...keys] : [...on.value].filter((k) => !keys.includes(k)))
  }
  const box = (key: string) => h('label', { 'data-label': key }, [h('input', { type: 'checkbox', 'data-box': key, checked: on.value.has(key), onChange: () => toggle(key) }), h('span', { 'data-text': key }, key)])
  return () =>
    h('div', { ...range.bind, 'data-list': '' }, [
      box('a'),
      box('b'),
      box('c'),
      h('button', { type: 'button', 'data-button': 'd', 'aria-pressed': on.value.has('d'), onClick: () => toggle('d') }, 'd'),
      h('div', { role: 'treeitem', tabindex: -1, 'data-item': 'e' }, [h('span', { 'data-in-item': '' }, 'e'), h('a', { href: '#x', 'data-link': '' }, '說明')]),
      h('button', { type: 'button', 'data-plain': '' }, '更多'),
      h('div', { ...nested.bind }, ['x', 'y', 'z'].map((key) => h('label', [h('input', { type: 'checkbox', 'data-box': key, onChange: () => toggleInner(key) }), h('span', { 'data-text': key }, key)]))),
    ])
})

describe('useRangeCheck：按的時候有沒有按著 Shift', () => {
  let w: VueWrapper | null = null
  afterEach(() => {
    w?.unmount()
    w = null
    picks.length = inner.length = 0
    innerOn.clear()
  })
  const show = () => (w = mount(Demo, { attachTo: document.body }))
  const el = <T extends HTMLElement>(selector: string) => w!.find<T>(selector).element
  /** detail 是 0 的是鍵盤或程式送出的 */
  const click = (selector: string, init: MouseEventInit = {}) => el(selector).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, ...init }))
  const press = (selector: string, type: string, init: MouseEventInit = {}) => {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, detail: 1, ...init })
    el(selector).dispatchEvent(event)
    return event
  }
  const key = (selector: string, init: KeyboardEventInit) => el(selector).dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }))

  it('change 事件不帶按著哪些鍵：點勾選框、點文字、點可以切換的按鈕都算', () => {
    show()
    click('[data-box="a"]')
    click('[data-box="c"]', { shiftKey: true })
    expect(picks).toEqual(['a+', 'abc+'])
    click('[data-button="d"]', { shiftKey: true })
    expect(picks.at(-1)).toBe('abcd+')
    // 上次按著、這次沒按
    click('[data-box="b"]')
    expect(picks.at(-1)).toBe('b-')
    // 勾完之後就忘掉：不是點出來的變化（瀏覽器還原表單）不算按著
    click('[data-button="d"]', { shiftKey: true })
    expect(picks.at(-1)).toBe('bcd-')
    el('[data-box="a"]').dispatchEvent(new Event('change', { bubbles: true }))
    expect(picks.at(-1)).toBe('a-')
  })

  it('按著 Shift 點標籤的文字：只改一次（Firefox 自己不會勾，由這裡按那個勾選框）', () => {
    show()
    click('[data-box="a"]')
    const event = press('[data-text="c"]', 'click', { shiftKey: true })
    expect(event.defaultPrevented).toBe(true)
    expect(picks).toEqual(['a+', 'abc+'])
    expect(el<HTMLInputElement>('[data-box="c"]').checked).toBe(true)
    // 沒按著 Shift 的照瀏覽器的，不插手
    expect(press('[data-text="b"]', 'click').defaultPrevented).toBe(false)
    expect(picks.at(-1)).toBe('b-')
  })

  it('用鍵盤：click 沒帶 Shift 的瀏覽器（Firefox），看按下空白鍵、Enter 的時候；放開之後就不算了', () => {
    show()
    click('[data-box="a"]')
    key('[data-box="c"]', { key: ' ', shiftKey: true })
    click('[data-box="c"]', { detail: 0 })
    expect(picks.at(-1)).toBe('abc+')
    click('[data-button="d"]', { detail: 0 })
    expect(picks.at(-1)).toBe('d+')
    // 按著 Shift 按了別的鍵、滑鼠點的，都不算
    click('[data-box="a"]')
    key('[data-box="c"]', { key: 'Tab', shiftKey: true })
    click('[data-box="c"]', { detail: 0 })
    expect(picks.slice(-2)).toEqual(['a-', 'c-'])
    key('[data-box="a"]', { key: ' ', shiftKey: true })
    click('[data-box="a"]')
    expect(picks.at(-1)).toBe('a+')
  })

  it('按著 Shift 按下去：不把文字選起來，焦點自己放到那個選項；其他的照瀏覽器的', () => {
    show()
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    expect(press('[data-text="b"]', 'mousedown', { shiftKey: true }).defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(el('[data-box="b"]'))
    expect(press('[data-in-item]', 'mousedown', { shiftKey: true }).defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(el('[data-item="e"]'))
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: true })
    focus.mockRestore()
    expect(press('[data-text="a"]', 'mousedown').defaultPrevented).toBe(false)
    for (const other of ['[data-link]', '[data-plain]', '[data-list]']) expect(press(other, 'mousedown', { shiftKey: true }).defaultPrevented, other).toBe(false)
  })

  it('裡面另外一份清單由它自己管；按了清單裡的別的按鈕，不影響下一次', () => {
    show()
    click('[data-box="a"]')
    click('[data-box="x"]')
    click('[data-text="z"]', { shiftKey: true })
    expect([picks, inner]).toEqual([['a+'], ['x', 'xyz']])
    click('[data-plain]', { shiftKey: true })
    click('[data-box="c"]')
    expect(picks.at(-1)).toBe('c+')
  })
})
