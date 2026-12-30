import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, effectScope, h, nextTick, ref } from 'vue'
import { isEditableTarget, useHotkey, useHotkeyList } from '@/components/library/shared/useHotkey'
import { formatHotkey, matchHotkey, parseHotkey } from '@/components/library/shared/commandSearch'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
})

/** 送出 keydown；回傳事件（看 defaultPrevented） */
function press(key: string, init: KeyboardEventInit = {}, target: EventTarget = window) {
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(e)
  return e
}
const ctrl = { ctrlKey: true }

/** 在元件裡呼叫 useHotkey（卸載時自動移除） */
function mountWith(setup: () => void) {
  const w = mount(defineComponent({ setup: () => (setup(), () => h('div')) }), { attachTo: document.body })
  mounted.push(w)
  return w
}

describe('parseHotkey / matchHotkey 補強', () => {
  it('別名：esc、up、space、plus、結尾 ++', () => {
    expect(parseHotkey('esc').key).toBe('escape')
    expect(parseHotkey('shift+up').key).toBe('arrowup')
    expect(parseHotkey('space').key).toBe(' ')
    expect(parseHotkey('mod+plus').key).toBe('+')
    expect(parseHotkey('mod++')).toMatchObject({ mod: true, key: '+' })
    expect(parseHotkey('+').key).toBe('+')
    expect(parseHotkey('control+command+k')).toMatchObject({ ctrl: true, meta: true, key: 'k' })
    expect(formatHotkey('esc', false)).toEqual(['Esc'])
    expect(formatHotkey('pageup', false)).toEqual(['PgUp'])
  })

  it('要按 Shift 才打得出的符號（?）不必寫 shift；寫了 shift 也比對得到', () => {
    expect(matchHotkey({ key: '?', ctrlKey: false, metaKey: false, altKey: false, shiftKey: true }, '?', false)).toBe(true)
    expect(matchHotkey({ key: '?', code: 'Slash', ctrlKey: false, metaKey: false, altKey: false, shiftKey: true }, 'shift+/', false)).toBe(true)
    // 字母仍要求 Shift 一致
    expect(matchHotkey({ key: 'K', ctrlKey: true, metaKey: false, altKey: false, shiftKey: true }, 'mod+k', false)).toBe(false)
  })

  it('e.key 不是英文字母時以實體按鍵比對（非拉丁鍵盤、Mac ⌥ 組合、Shift+數字）', () => {
    const base = { ctrlKey: false, metaKey: false, altKey: false, shiftKey: false }
    expect(matchHotkey({ ...base, key: 'л', code: 'KeyK', ctrlKey: true }, 'mod+k', false)).toBe(true)
    expect(matchHotkey({ ...base, key: '˚', code: 'KeyK', altKey: true }, 'alt+k', true)).toBe(true)
    expect(matchHotkey({ ...base, key: '!', code: 'Digit1', shiftKey: true }, 'shift+1', false)).toBe(true)
    // e.key 是英文字母（例如 Dvorak）就照字面，不看實體位置
    expect(matchHotkey({ ...base, key: 't', code: 'KeyK', ctrlKey: true }, 'mod+k', false)).toBe(false)
  })
})

describe('isEditableTarget', () => {
  it('文字輸入框、textarea、select、contenteditable 算；checkbox、按鈕不算', () => {
    const el = (html: string) => {
      const d = document.createElement('div')
      d.innerHTML = html
      return d.firstElementChild!
    }
    expect(isEditableTarget(el('<input>'))).toBe(true)
    expect(isEditableTarget(el('<input type="search">'))).toBe(true)
    expect(isEditableTarget(el('<textarea></textarea>'))).toBe(true)
    expect(isEditableTarget(el('<select></select>'))).toBe(true)
    const ce = el('<div contenteditable="true"></div>') as HTMLElement
    Object.defineProperty(ce, 'isContentEditable', { value: true })
    expect(isEditableTarget(ce)).toBe(true)
    expect(isEditableTarget(el('<input type="checkbox">'))).toBe(false)
    // 看不見、還沒開始打的（Excel 編輯器選好的那一格）
    expect(isEditableTarget(el('<input data-standby>'))).toBe(false)
    expect(isEditableTarget(el('<button></button>'))).toBe(false)
    expect(isEditableTarget(window)).toBe(false)
    expect(isEditableTarget(null)).toBe(false)
  })
})

describe('useHotkey', () => {
  it('符合時呼叫 handler（帶事件與命中的快捷鍵）並 preventDefault；不符合不呼叫', () => {
    const fn = vi.fn()
    mountWith(() => useHotkey('ctrl+s', fn))
    const e = press('s', ctrl)
    expect(fn).toHaveBeenCalledTimes(1)
    expect(fn.mock.calls[0][1]).toBe('ctrl+s')
    expect(e.defaultPrevented).toBe(true)
    const other = press('s')
    expect(fn).toHaveBeenCalledTimes(1)
    expect(other.defaultPrevented).toBe(false)
  })

  it('多個快捷鍵（陣列）任一符合；preventDefault: false 不攔', () => {
    const fn = vi.fn()
    mountWith(() => useHotkey(['/', 'ctrl+k'], fn, { preventDefault: false }))
    press('/')
    const e = press('k', ctrl)
    expect(fn.mock.calls.map((c) => c[1])).toEqual(['/', 'ctrl+k'])
    expect(e.defaultPrevented).toBe(false)
  })

  it('輸入框裡：單鍵不觸發、Ctrl 組合鍵會觸發；inInputs 可覆寫', () => {
    const single = vi.fn()
    const combo = vi.fn()
    const forced = vi.fn()
    mountWith(() => {
      useHotkey('/', single)
      useHotkey('ctrl+s', combo)
      useHotkey('j', forced, { inInputs: true })
    })
    const input = document.createElement('input')
    document.body.appendChild(input)
    press('/', {}, input)
    press('s', ctrl, input)
    press('j', {}, input)
    expect(single).not.toHaveBeenCalled()
    expect(combo).toHaveBeenCalledTimes(1)
    expect(forced).toHaveBeenCalledTimes(1)
    // 焦點在 checkbox 不算輸入框
    const box = document.createElement('input')
    box.type = 'checkbox'
    document.body.appendChild(box)
    press('/', {}, box)
    expect(single).toHaveBeenCalledTimes(1)
  })

  it('注音選字中（isComposing / Process）與長按重複不觸發；repeat: true 才重複', () => {
    const fn = vi.fn()
    const rep = vi.fn()
    mountWith(() => {
      useHotkey('ctrl+enter', fn)
      useHotkey('down', rep, { repeat: true })
    })
    press('Enter', { ...ctrl, isComposing: true })
    press('Process', ctrl)
    press('Enter', { ...ctrl, repeat: true })
    expect(fn).not.toHaveBeenCalled()
    press('Enter', ctrl)
    expect(fn).toHaveBeenCalledTimes(1)
    press('ArrowDown', { repeat: true })
    expect(rep).toHaveBeenCalledTimes(1)
  })

  it('enabled 為 ref：關掉時不觸發', async () => {
    const on = ref(false)
    const fn = vi.fn()
    mountWith(() => useHotkey('esc', fn, { enabled: on }))
    press('Escape')
    expect(fn).not.toHaveBeenCalled()
    on.value = true
    press('Escape')
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('target：只有焦點在元素裡才觸發；target 換掉會改掛到新元素', async () => {
    const a = document.createElement('div')
    const b = document.createElement('div')
    document.body.append(a, b)
    const target = ref<HTMLElement | null>(a)
    const fn = vi.fn()
    mountWith(() => useHotkey('delete', fn, { target }))
    press('Delete')
    expect(fn).not.toHaveBeenCalled()
    press('Delete', {}, a)
    expect(fn).toHaveBeenCalledTimes(1)
    target.value = b
    await nextTick()
    press('Delete', {}, a)
    press('Delete', {}, b)
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('stopPropagation；keyup', () => {
    const fn = vi.fn()
    const outer = vi.fn()
    const box = document.createElement('div')
    document.body.appendChild(box)
    document.body.addEventListener('keyup', outer)
    mountWith(() => useHotkey('esc', fn, { target: box, event: 'keyup', stopPropagation: true }))
    press('Escape', {}, box)
    expect(fn).not.toHaveBeenCalled()
    box.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }))
    expect(fn).toHaveBeenCalledTimes(1)
    expect(outer).not.toHaveBeenCalled()
    document.body.removeEventListener('keyup', outer)
  })

  it('卸載後自動移除；stop() 也能手動移除', () => {
    const fn = vi.fn()
    const w = mountWith(() => useHotkey('ctrl+s', fn))
    w.unmount()
    mounted.splice(mounted.indexOf(w), 1)
    press('s', ctrl)
    expect(fn).not.toHaveBeenCalled()
    const scope = effectScope()
    const fn2 = vi.fn()
    const { stop } = scope.run(() => useHotkey('ctrl+s', fn2))!
    stop()
    press('s', ctrl)
    expect(fn2).not.toHaveBeenCalled()
    scope.stop()
  })

  it('useHotkeyList：有 description 的才登記，反映 enabled，卸載後移除', async () => {
    const list = useHotkeyList()
    const before = list.value.length
    const on = ref(true)
    const w = mountWith(() => {
      useHotkey('mod+s', () => {}, { description: '儲存', group: '編輯', enabled: on })
      useHotkey(['/', 'mod+k'], () => {}, { description: '搜尋' })
      useHotkey('x', () => {})
    })
    expect(list.value.length).toBe(before + 2)
    const added = list.value.slice(before)
    expect(added.map((e) => [e.hotkeys, e.description, e.group, e.enabled])).toEqual([
      [['mod+s'], '儲存', '編輯', true],
      [['/', 'mod+k'], '搜尋', '', true],
    ])
    on.value = false
    expect(list.value.slice(before)[0].enabled).toBe(false)
    w.unmount()
    mounted.splice(mounted.indexOf(w), 1)
    expect(list.value.length).toBe(before)
  })
})
