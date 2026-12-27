import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, defineComponent, h, nextTick, ref, vModelText, withDirectives, type PropType } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { mount, type VueWrapper } from '@vue/test-utils'
import { AS_TYPED, isImeKey, isInnerKey, plainNumber, useEnterHint, useNumberKeyboard, vLive, vValue } from '@/components/library/shared/typing'
import { commit, compose, imeKey, type } from './ime'
import { listenIn, really } from './realEvent'

type Field = HTMLInputElement & HTMLTextAreaElement

/** value 由外面給（受控）；tick 只是讓它重畫 */
const Box = defineComponent({
  props: {
    value: { type: null as unknown as PropType<unknown>, default: '' },
    lazy: Boolean,
    tag: { type: String, default: 'input' },
    attrs: { type: Object as PropType<Record<string, unknown>>, default: () => ({}) },
    tick: { type: Number, default: 0 },
  },
  emits: ['input', 'change'],
  setup: (props, { emit }) => () =>
    h('div', { 'data-tick': props.tick }, [
      withDirectives(
        h(props.tag, {
          ...props.attrs,
          'data-tick': props.tick,
          onInput: (e: Event) => emit('input', (e.target as Field).value),
          onChange: (e: Event) => emit('change', (e.target as Field).value),
        }),
        [[vValue, props.value, '', { lazy: props.lazy } as Record<'lazy', true>]]
      ),
    ]),
})

let w: VueWrapper
function mountIt(props: Record<string, unknown> = {}) {
  w = mount(Box as never, { props, attachTo: document.body })
  const el = w.element.firstElementChild as Field
  let tick = 0
  return {
    el,
    /** 畫面更新，綁的內容沒變 */
    redraw: () => w.setProps({ tick: ++tick }),
    set: (value: unknown) => w.setProps({ value }),
    sent: () => (w.emitted('input') ?? []).map((a) => a[0]),
  }
}
const android = () => vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0 Mobile Safari/537.36')

afterEach(() => {
  w?.unmount()
  vi.restoreAllMocks()
})

describe('isImeKey', () => {
  it('組字中的按鍵、Safari 確認選字的 Enter 是輸入法的；一般的按鍵不是', async () => {
    const { el } = mountIt()
    const got: boolean[] = []
    el.addEventListener('keydown', (e) => got.push(isImeKey(e as KeyboardEvent)))
    await imeKey(el, 'Enter')
    await imeKey(el, 'Enter', true)
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    expect(got).toEqual([true, true, false])
  })
})

describe('isInnerKey', () => {
  /** 外層按 key 時（焦點在 html 裡的 [data-at]）是不是裡面要用的 */
  function inner(html: string, keys: string[], prevent = false): string[] {
    const outer = document.createElement('div')
    outer.innerHTML = html
    document.body.append(outer)
    const got: string[] = []
    outer.addEventListener('keydown', (e) => isInnerKey(e) && got.push(e.key))
    const at = outer.querySelector('[data-at]') ?? outer
    if (prevent) at.addEventListener('keydown', (e) => e.preventDefault())
    for (const key of keys) at.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    outer.remove()
    return got
  }
  const KEYS = ['ArrowDown', 'Home', ' ', 'Enter', 'a']

  it('打字、選值的：每個鍵都是它的', () => {
    for (const html of ['<input data-at>', '<textarea data-at></textarea>', '<select data-at></select>', '<p contenteditable="true"><b data-at>a</b></p>', '<input type="radio" data-at>', '<input type="range" data-at>']) {
      expect([html, inner(html, KEYS)]).toEqual([html, KEYS])
    }
  })

  it('按鈕、連結、勾選框：只有 Enter 和空白鍵', () => {
    for (const html of ['<button data-at></button>', '<button><i data-at></i></button>', '<a href="#x" data-at></a>', '<input type="checkbox" data-at>', '<details><summary data-at></summary></details>']) {
      expect([html, inner(html, KEYS)]).toEqual([html, [' ', 'Enter']])
    }
  })

  it('外層自己、裡面不能操作的東西：都不是；裡面已經用掉的算是', () => {
    expect(inner('', KEYS)).toEqual([])
    expect(inner('<span tabindex="0" data-at></span>', KEYS)).toEqual([])
    expect(inner('<a data-at></a>', KEYS)).toEqual([])
    expect(inner('<span data-at></span>', KEYS, true)).toEqual(KEYS)
  })

  it('外層本身就是按鈕或輸入框：不算裡面', () => {
    const outer = document.createElement('button')
    outer.innerHTML = '<i></i>'
    document.body.append(outer)
    const got: boolean[] = []
    outer.addEventListener('keydown', (e) => got.push(isInnerKey(e)))
    outer.firstElementChild!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    outer.remove()
    expect(got).toEqual([false])
  })
})

describe('搜尋框的 Esc', () => {
  it('取消選字的 Esc 不清空搜尋框（瀏覽器預設會整個清掉）；真的按 Esc 照舊', async () => {
    const { el } = mountIt({ value: '工單', attrs: { type: 'search' } })
    expect(await imeKey(el, 'Escape')).toBe(true)
    expect(await imeKey(el, 'Escape', true)).toBe(true)
    expect(await imeKey(el, 'Enter')).toBe(false)
    const esc = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    el.dispatchEvent(esc)
    expect(esc.defaultPrevented).toBe(false)
  })

  it('一般的輸入框沒有這個問題，不攔', async () => {
    const { el } = mountIt({ value: '工單' })
    expect(await imeKey(el, 'Escape')).toBe(false)
  })
})

describe('v-value', () => {
  it('跟 :value 一樣：一開始就有內容、外面改了就跟著改；空的與 0 都對', async () => {
    const { el, set } = mountIt({ value: 'WO-1' })
    expect(el.value).toBe('WO-1')
    await set('WO-2')
    expect(el.value).toBe('WO-2')
    await set(null)
    expect(el.value).toBe('')
    await set(0)
    expect(el.value).toBe('0')
  })

  it('打字每打一次送一次', async () => {
    const { el, sent } = mountIt()
    await type(el, 'W')
    await type(el, 'O')
    expect(sent()).toEqual(['W', 'WO'])
  })

  it('組字中不送出，選好字才送一次', async () => {
    const { el, sent } = mountIt()
    await compose(el, 'ㄋ', 'ㄋㄧ', 'ㄋㄧˇ', '你')
    expect(sent()).toEqual([])
    await commit(el, '你')
    expect(sent()).toEqual(['你'])
  })

  it('取消組字、內容沒變時不送', async () => {
    const { el, sent, set } = mountIt()
    await type(el, 'A')
    await set('A')
    await compose(el, 'ㄋ')
    await commit(el, '')
    expect(sent()).toEqual(['A'])
  })

  it('組字中畫面更新，打到一半的字還在；選好字之後照常', async () => {
    const { el, redraw, set, sent } = mountIt({ value: '品名' })
    await compose(el, 'ㄋ', 'ㄋㄧ')
    await redraw()
    expect(el.value).toBe('品名ㄋㄧ')
    // 外面剛好也改了：寫進去會打斷輸入法
    await set('別的')
    expect(el.value).toBe('品名ㄋㄧ')
    await commit(el, '你')
    expect(sent()).toEqual(['品名你'])
    await set('品名你！')
    expect(el.value).toBe('品名你！')
  })

  it('Android 的英文鍵盤打英文也算組字：邊打邊送；注音還是等選好字', async () => {
    android()
    const { el, sent } = mountIt()
    await compose(el, 'W', 'WO')
    expect(sent()).toEqual(['W', 'WO'])
    await commit(el, 'WO')
    expect(sent().slice(2)).toEqual(['WO'])
    await compose(el, 'ㄋ', 'ㄋㄧˇ')
    expect(sent()).toHaveLength(3)
    await commit(el, '你')
    expect(sent().at(-1)).toBe('WO你')
  })

  it('外面把內容改寫時，游標留在原來的字旁邊', async () => {
    const { el, set } = mountIt({ value: 'wo26' })
    el.focus()
    // 在 wo 後面插一個 x
    el.value = 'wox26'
    el.setSelectionRange(3, 3)
    el.dispatchEvent(new InputEvent('input', { bubbles: true, data: 'x' }))
    await set('WOX26')
    expect([el.value, el.selectionStart, el.selectionEnd]).toEqual(['WOX26', 3, 3])
    // 加了千分位：跟右邊的字保持一樣的距離
    await set('1234')
    el.setSelectionRange(2, 2)
    await set('1,234')
    expect(el.selectionStart).toBe(3)
    // 在最後面打的還是在最後面；變短了不會是負的
    el.setSelectionRange(0, 0)
    await set('1')
    expect(el.selectionStart).toBe(0)
  })

  it('沒有焦點時不動選取範圍（Safari 會把焦點搶過去）', async () => {
    const { el, set } = mountIt({ value: 'A' })
    const move = vi.spyOn(el, 'setSelectionRange')
    await set('B')
    expect(move).not.toHaveBeenCalled()
  })

  it('綁的是數字：打到 1.0 時畫面更新不改回 1，離開後才照綁的顯示', async () => {
    const { el, redraw, set } = mountIt({ value: 1 })
    el.focus()
    el.value = '1.0'
    el.dispatchEvent(new InputEvent('input', { bubbles: true, data: '0' }))
    await redraw()
    expect(el.value).toBe('1.0')
    await set(1.05)
    expect(el.value).toBe('1.05')
    el.value = '1.050'
    el.blur()
    await redraw()
    expect(el.value).toBe('1.05')
    // 清空不等於 0
    el.focus()
    await set(0)
    el.value = ''
    await redraw()
    expect(el.value).toBe('0')
  })

  it('不支援選取的型別（number）也能改', async () => {
    const { el, set } = mountIt({ value: 1, attrs: { type: 'number', min: 0 } })
    el.focus()
    await set(25)
    expect(el.value).toBe('25')
  })

  it('SSR：伺服器輸出的 HTML 就有內容', async () => {
    const html = await renderToString(createSSRApp(Box as never, { value: 'WO-1' }))
    expect(html).toContain('value="WO-1"')
  })
})

describe('v-value.lazy', () => {
  it('打到一半畫面更新，打的字還在；按 Enter、離開之後照綁的顯示', async () => {
    const { el, redraw, set } = mountIt({ value: '原本', lazy: true })
    await type(el, '改')
    await redraw()
    expect(el.value).toBe('原本改')
    // 按了 Enter：元件收下之後改寫的內容放得進來
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await set('原本-改')
    expect(el.value).toBe('原本-改')
    await type(el, '了')
    el.dispatchEvent(new Event('change', { bubbles: true }))
    await redraw()
    expect(el.value).toBe('原本-改')
    await type(el, '嗎')
    el.blur()
    await redraw()
    expect(el.value).toBe('原本-改')
  })

  it('綁的內容換了（換了一筆）就跟著換，不把打的字帶到下一筆', async () => {
    const { el, set } = mountIt({ value: '第一筆', lazy: true })
    await type(el, '打到一半')
    await set('第二筆')
    expect(el.value).toBe('第二筆')
  })

  it('輸入法確認選字的 Enter 不算送出', async () => {
    const { el, redraw } = mountIt({ value: '', lazy: true })
    await compose(el, 'ㄋㄧˇ')
    await imeKey(el, 'Enter')
    await commit(el, '你')
    await imeKey(el, 'Enter', true)
    await redraw()
    expect(el.value).toBe('你')
  })

  it('沒有焦點、或只是點進來還沒打字時，畫面跟著綁的走', async () => {
    const { el, set } = mountIt({ value: 'A', lazy: true, tag: 'textarea' })
    el.focus()
    await set('B')
    expect(el.value).toBe('B')
  })
})

describe('v-value：外面沒收下時，離開後改回收下的', () => {
  let stop = () => {}
  beforeEach(() => (stop = listenIn()))
  afterEach(() => stop())

  /** take：外面收到打的字之後改成什麼；null 是不收 */
  function field(start: unknown, take: (text: string) => unknown, { lazy = false, outer = false, attrs = {} }: { lazy?: boolean; outer?: boolean; attrs?: Record<string, unknown> } = {}) {
    const bound = ref(start)
    const got: string[] = []
    const heard = (e: Event) => {
      const { value } = e.target as Field
      got.push(value)
      const next = take(value)
      if (next !== null) bound.value = next
    }
    const on = { [lazy ? 'onChange' : 'onInput']: heard }
    w = mount(
      { render: () => h('div', outer ? on : {}, [withDirectives(h('input', { ...attrs, ...(outer ? {} : on) }), [[vValue, bound.value, '', { lazy } as Record<'lazy', true>]])]) },
      { attachTo: document.body }
    )
    const el = w.element.firstElementChild as Field
    return {
      el,
      bound,
      got,
      /** 一個字一個字打；瀏覽器在畫面更新之後才收到下一個字 */
      typed: async (keys: string) => {
        el.focus()
        for (const key of keys) {
          el.value += key
          await really(el, new InputEvent('input', { bubbles: true, data: key }))
        }
        return el.value
      },
      /** 離開或按 Enter */
      leave: async () => {
        await really(el, new Event('change', { bubbles: true }))
        return el.value
      },
    }
  }

  it('離開才送的：收下的留著，拒絕的改回來；再打一樣的還會再問', async () => {
    const limit = field(5, (text) => (Number(text) <= 10 ? Number(text) : null), { lazy: true })
    limit.el.value = ''
    expect(await limit.typed('8')).toBe('8')
    expect(await limit.leave()).toBe('8')
    limit.el.value = ''
    await limit.typed('99')
    expect(await limit.leave()).toBe('8')
    limit.el.value = ''
    await limit.typed('99')
    expect(await limit.leave()).toBe('8')
    expect(limit.got).toEqual(['8', '99', '99'])
    // 打的跟綁的是同一個數字，寫法不同的不動（離開後怎麼顯示由元件決定）
    limit.el.value = ''
    await limit.typed('8.0')
    expect(await limit.leave()).toBe('8.0')
  })

  it('離開才送的：接在外層的 @change 收得到打的字', async () => {
    const page = field('1', (text) => text, { lazy: true, outer: true })
    page.el.value = ''
    await page.typed('3')
    expect(await page.leave()).toBe('3')
    expect(page.got).toEqual(['3'])
  })

  it('數字欄位打了不是數字的（1e），讀出來是空的、畫面上還看得到：也清掉', async () => {
    const { el, leave } = field(null, () => null, { lazy: true, attrs: { type: 'number' } })
    const wrote = vi.spyOn(el, 'value', 'set')
    await leave()
    expect(wrote).not.toHaveBeenCalled()
    vi.spyOn(el, 'validity', 'get').mockReturnValue({ badInput: true } as ValidityState)
    await leave()
    expect(wrote).toHaveBeenCalledWith('')
  })

  it('邊打邊送的：只收數字時，多打的字離開後不見；打的時候不改', async () => {
    const digits = field('', (text) => text.replace(/\D/g, ''))
    expect(await digits.typed('12a')).toBe('12a')
    expect(digits.bound.value).toBe('12')
    expect(await digits.leave()).toBe('12')
  })

  it('邊打邊送的：外面只給一開始的內容、另外記著等按儲存的，打的字留著', async () => {
    const draft = field('舊的', () => null)
    await draft.typed('改過')
    expect(await draft.leave()).toBe('舊的改過')
    expect(draft.got.at(-1)).toBe('舊的改過')
  })

  it('還在選字時不改', async () => {
    const digits = field('', (text) => text.replace(/\D/g, ''))
    await digits.typed('1')
    digits.el.dispatchEvent(new CompositionEvent('compositionstart'))
    digits.el.value = '1ㄊ'
    expect(await digits.leave()).toBe('1ㄊ')
  })
})

describe('v-live', () => {
  const words = async (live: boolean, ...steps: string[]) => {
    const got: string[] = []
    const model = () => withDirectives(h('input', { 'onUpdate:modelValue': (v: string) => got.push(v) }), [[vModelText, ''], ...(live ? [[vLive] as [typeof vLive]] : [])])
    w = mount({ render: model }, { attachTo: document.body })
    await compose(w.element, ...steps)
    await nextTick()
    w.unmount()
    return got
  }
  it('v-model 在 Android 打英文要等打完一個字；加了 v-live 邊打邊更新', async () => {
    android()
    expect(await words(false, 'W', 'WO')).toEqual([])
    expect(await words(true, 'W', 'WO')).toEqual(['W', 'WO'])
  })
  it('注音、桌機上的拼音照樣等選好字', async () => {
    expect(await words(true, 'n', 'ni')).toEqual([])
    android()
    expect(await words(true, 'ㄋ', 'ㄋㄧ')).toEqual([])
  })
})

describe('手機的鍵盤', () => {
  /** 用一次輔助函式，把結果寫在屬性上（functional 沒有 setup，用 render 函式的元件） */
  function show(setup: () => () => Record<string, unknown>, props: Record<string, unknown> = {}) {
    const Field = { setup: () => { const attrs = setup(); return () => h('input', attrs()) } }
    w = mount(Field as never, { props })
    return w.element as HTMLInputElement
  }

  it('AS_TYPED：不改字、不記住', () => {
    const el = show(() => () => AS_TYPED)
    expect(['autocomplete', 'autocapitalize', 'autocorrect', 'spellcheck'].map((name) => el.getAttribute(name))).toEqual(['off', 'none', 'off', 'false'])
  })

  it('useEnterHint：外面接了按鍵才是 enter', () => {
    const hint = (props: Record<string, unknown>) => {
      const el = show(() => { const enterHint = useEnterHint(); return () => ({ enterkeyhint: enterHint() }) }, props)
      w.unmount()
      return el.getAttribute('enterkeyhint')
    }
    expect(hint({})).toBeNull()
    expect(hint({ onInput: () => {}, onChange: () => {} })).toBeNull()
    for (const on of ['onKeydown', 'onKeyup', 'onKeypress', 'onEnter', 'onKeydownCapture']) expect(hint({ [on]: () => {} }), on).toBe('enter')
  })

  it('useNumberKeyboard：會是負的時候，iPhone、Android 都打得出負號', async () => {
    const mode = async (agent: string, negative: boolean, decimal: boolean) => {
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(agent)
      const el = show(() => { const keyboard = useNumberKeyboard(() => ({ negative, decimal })); return () => ({ inputmode: keyboard.value }) })
      await nextTick()
      const found = el.getAttribute('inputmode')
      w.unmount()
      vi.restoreAllMocks()
      return found
    }
    expect(await mode('Mozilla/5.0 (Windows NT 10.0)', true, true)).toBe('decimal')
    expect(await mode('Mozilla/5.0 (Windows NT 10.0)', false, false)).toBe('numeric')
    expect(await mode('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)', true, false)).toBe('text')
    expect(await mode('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)', false, true)).toBe('decimal')
    expect(await mode('Mozilla/5.0 (Linux; Android 15)', true, true)).toBe('numeric')
    expect(await mode('Mozilla/5.0 (Linux; Android 15)', false, true)).toBe('decimal')
  })

  it('plainNumber：全形數字、句號、各種負號', () => {
    expect(['１２．５', '12\u30025', '－５', '\u22125', '\u20135', '1，200', '12.5'].map(plainNumber)).toEqual(['12.5', '12.5', '-5', '-5', '-5', '1,200', '12.5'])
  })
})
