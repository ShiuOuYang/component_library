import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref, withDirectives, type VNode } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptExcelEditor from '@/components/library/excel/ChptExcelEditor.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locales/enUS'
import { useReady } from '@/components/library/excel/editor/ready'
import { isEditableTarget, useHotkey } from '@/components/library/shared/useHotkey'
import { commit, commitOnLeave, compose, imeKey, type } from '../shared/ime'
import { settle } from '../shared/pressKey'

/** 選好格子直接用輸入法打字；螢幕閱讀器唸得出走到哪一格；頁面的快捷鍵、對話框照常 */

let w: VueWrapper
beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  w.unmount()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const LOTS = [{ A: 'LOT-1', B: 1 }, { A: 'LOT-2', B: 2 }, { A: 'LOT-3', B: 3 }]
const editor = (props: Record<string, unknown> = {}): VNode => h(ChptExcelEditor, { modelValue: LOTS, rowCount: 8, colCount: 5, ...props })
async function show(view: () => VNode = editor, setup: () => void = () => {}) {
  w = mount(defineComponent({ setup: () => (setup(), view) }), { attachTo: document.body })
  await settle()
}
const grid = () => w.get<HTMLElement>('.excel-grid')
const cell = (r: number, c: number) => w.get(`[data-rc="${r},${c}"]`)
const text = (r: number, c: number) => (cell(r, c).find('.cell-display').exists() ? cell(r, c).get('.cell-display').text() : '')
const bar = () => w.get<HTMLInputElement>('.formula-input')
const now = () => document.activeElement as HTMLInputElement
/** 焦點在哪一格、開始打了沒、打了什麼；不在格子裡的是空的 */
const field = () => {
  const at = now().closest<HTMLElement>('[data-rc]')?.dataset.rc
  return at ? [at, now().matches('.cell-editor') ? '打字中' : '等著打', now().value] : []
}

/** 右下角「怎麼離開表格」的提示；沒有出現時是空的 */
const leaveTip = () => {
  const tip = w.get('[data-excel-leave]')
  return tip.classes('sr-only') ? '' : tip.text()
}

/** 在有焦點的地方按；回傳有沒有被攔下來 */
async function key(name: string, init: KeyboardEventInit = {}): Promise<boolean> {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init })
  now().dispatchEvent(event)
  await settle()
  return event.defaultPrevented
}
async function click(el: Element, pointerType = 'mouse') {
  el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, pointerType }))
  el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
  document.dispatchEvent(new MouseEvent('mouseup'))
  await settle()
}

describe('選好格子直接用輸入法打', () => {
  it('第一個注音就開始編輯那一格；選好字按 Enter 收下，下一格接著打', async () => {
    await show()
    await click(cell(2, 1).element)
    expect(field()).toEqual(['2,1', '等著打', ''])
    expect(await imeKey(now(), 'Process')).toBe(false)
    await compose(now(), 'ㄘ')
    expect(field()).toEqual(['2,1', '打字中', 'ㄘ'])
    // 原本的內容看不見，不會疊在一起
    expect(cell(2, 1).get('.cell-display').classes()).toContain('invisible')
    await compose(now(), 'ㄘㄜˋ', '測試')
    await commit(now(), '測試')
    expect([field(), bar().element.value]).toEqual([['2,1', '打字中', '測試'], '測試'])
    await key('Enter')
    expect([text(2, 1), field()]).toEqual(['測試', ['3,1', '等著打', '']])
    await compose(now(), 'ㄐ')
    await commit(now(), '機台')
    await key('ArrowRight')
    expect([text(3, 1), field()]).toEqual(['機台', ['3,2', '等著打', '']])
  })

  it('取消選字、什麼都沒打：原本的內容還在，之後照樣能打', async () => {
    await show()
    await click(cell(1, 2).element)
    await compose(now(), 'ㄅ')
    await commit(now(), '')
    expect([field(), text(1, 2)]).toEqual([['1,2', '等著打', ''], '1'])
    await key('7')
    expect(field()).toEqual(['1,2', '打字中', '7'])
    // 打到一半的取消選字：前面打的留著
    await compose(now(), 'ㄅ')
    await commit(now(), '')
    expect(field()).toEqual(['1,2', '打字中', '7'])
    await key('Enter')
    expect(text(1, 2)).toBe('7')
  })

  it('已經在編輯的：刪光了再取消選字，還在編輯', async () => {
    await show()
    const cancelled = async () => {
      now().value = ''
      now().dispatchEvent(new InputEvent('input', { bubbles: true }))
      await settle()
      await compose(now(), 'ㄅ')
      await commit(now(), '')
      return field()
    }
    await key('F2')
    expect(await cancelled()).toEqual(['1,1', '打字中', ''])
    await key('Escape')
    // 表情符號、輸入法打出來的也是
    await type(now(), '🙂')
    expect(await cancelled()).toEqual(['1,1', '打字中', ''])
    await key('Escape')
    await compose(now(), 'ㄐ')
    await commit(now(), '機台')
    expect(await cancelled()).toEqual(['1,1', '打字中', ''])
    await key('Enter')
    expect(text(1, 1)).toBe('')
  })

  it('還沒選好就點別的格子、換工作表：寫進打的那一格', async () => {
    commitOnLeave()
    await show()
    await click(cell(3, 2).element)
    await compose(now(), 'ㄉ', '電阻')
    await click(cell(1, 1).element)
    expect([text(3, 2), text(1, 1), field()]).toEqual(['電阻', 'LOT-1', ['1,1', '等著打', '']])
    await compose(now(), 'ㄅ', '備註')
    await w.get('.sheet-add').trigger('click')
    await settle()
    expect([text(1, 1), field()]).toEqual(['', ['1,1', '等著打', '']])
    await w.findAll('.sheet-tab')[0].trigger('click')
    expect(text(1, 1)).toBe('備註')
  })

  it('表情符號、聽寫這種沒有組字的也收；空的不算開始打', async () => {
    await show()
    await type(now(), '')
    expect(field()).toEqual(['1,1', '等著打', ''])
    await type(now(), '🙂')
    expect(field()).toEqual(['1,1', '打字中', '🙂'])
    // 只放棄打的，不是準備離開表格
    await key('Escape')
    expect([field(), text(1, 1), leaveTip()]).toEqual([['1,1', '等著打', ''], 'LOT-1', ''])
  })

  it('輸入法選字用的方向鍵、Enter 不會移到別格；組字中也不會', async () => {
    await show()
    for (const name of ['ArrowDown', 'Enter', 'Tab', 'Escape', 'Delete']) expect(await imeKey(now(), name), name).toBe(false)
    expect([field(), text(1, 1)]).toEqual([['1,1', '等著打', ''], 'LOT-1'])
    await compose(now(), 'ㄘ')
    for (const name of ['ArrowDown', 'Enter', 'Escape']) expect(await imeKey(now(), name), name).toBe(false)
    expect(field()).toEqual(['1,1', '打字中', 'ㄘ'])
  })

  it('捲到別的地方再打、按 F2：捲回那一格', async () => {
    await show()
    const back = vi.fn()
    cell(1, 1).element.scrollIntoView = back
    await key('ArrowDown')
    await key('ArrowUp')
    back.mockClear()
    await compose(now(), 'ㄘ')
    expect(back).toHaveBeenCalled()
    await commit(now(), '')
    back.mockClear()
    await key('F2')
    expect([back.mock.calls.length > 0, field()]).toEqual([true, ['1,1', '打字中', 'LOT-1']])
  })

  it('整張只有作用中那一格放輸入框；焦點離開就拿掉', async () => {
    await show()
    const other = document.body.appendChild(document.createElement('input'))
    await key('ArrowDown')
    expect(grid().findAll('input').map((one) => one.element)).toEqual([now()])
    other.focus()
    await settle()
    expect([grid().findAll('input').length, now()]).toEqual([0, other])
  })
})

describe('公式列', () => {
  it('整句還沒選好就點別的格子：寫進原本那一格，點到的那格不變', async () => {
    commitOnLeave()
    await show()
    await click(cell(2, 2).element)
    await compose(bar().element, 'ㄘ', '測試機台')
    await click(cell(3, 1).element)
    expect([text(2, 2), text(3, 1), bar().element.value]).toEqual(['2測試機台', 'LOT-3', 'LOT-3'])
  })
})

describe('焦點', () => {
  it('唸得出走到哪一格、是什麼；剛走進來才說怎麼離開', async () => {
    await show()
    const said = () => [now().getAttribute('aria-label'), w.find(`[id="${now().getAttribute('aria-describedby')}"]`).exists()]
    expect(said()).toEqual(['A1，LOT-1', true])
    await key('ArrowRight')
    expect(said()).toEqual(['B1，1', false])
    await key('ArrowRight')
    expect(said()).toEqual(['C1，空白', false])
    // 換了內容跟著變
    await key('9')
    await key('Enter')
    await key('ArrowUp')
    expect(said()).toEqual(['C1，9', false])
  })

  it('打過字，或打到一半去點別的格子：不算剛走進來，也不再準備離開', async () => {
    await show()
    await compose(now(), 'ㄘ')
    await commit(now(), '測試')
    await key('Tab')
    await key('Tab')
    expect([field()[0], leaveTip()]).toEqual(['1,3', ''])
    await key('5')
    await click(cell(2, 1).element)
    expect(now().hasAttribute('aria-describedby')).toBe(false)
    await key('Escape')
    expect(leaveTip()).toBe('再按一次 Tab，離開表格')
    await compose(now(), 'ㄘ')
    await commit(now(), '測試')
    expect(leaveTip()).toBe('')
    expect([await key('Tab'), await key('Tab'), field()[0]]).toEqual([true, true, '2,3'])
  })

  it('換一格，焦點只搬一次（螢幕閱讀器才不會唸好幾遍）', async () => {
    await show()
    let moves = 0
    grid().element.addEventListener('focus', () => moves++)
    await key('ArrowDown')
    await key('ArrowRight')
    await click(cell(4, 3).element)
    expect([field()[0], moves]).toEqual(['4,3', 3])
  })

  it('英文', async () => {
    await show(() => h(ChptConfigProvider, { locale: enUS }, { default: () => editor() }))
    expect(now().getAttribute('aria-label')).toBe('A1, LOT-1')
    await key('End', { ctrlKey: true })
    await key('ArrowDown')
    expect(now().getAttribute('aria-label')).toBe('B4, blank')
  })

  it('Tab 走得進來、走得出去：焦點在格子裡時，表格本身不是另一個停靠點', async () => {
    await show()
    expect(grid().attributes('tabindex')).toBe('-1')
    await key('Escape')
    expect(await key('Tab')).toBe(false)
    // 按了 Esc，改用滑鼠點別的地方：提示也收掉
    await key('Escape')
    bar().element.focus()
    await settle()
    expect([grid().attributes('tabindex'), leaveTip()]).toEqual(['0', ''])
    grid().element.focus()
    await settle()
    expect([grid().attributes('tabindex'), field()]).toEqual(['-1', ['1,1', '等著打', '']])
  })

  it('用鍵盤走進來的才畫焦點框；打字時不畫，離開就沒有', async () => {
    await show()
    const enter = async (byKey: boolean) => {
      bar().element.focus()
      await settle()
      vi.spyOn(grid().element, 'matches').mockReturnValue(byKey)
      grid().element.focus()
      await settle()
      return grid().classes('has-ring')
    }
    expect(await enter(false)).toBe(false)
    // 滑鼠點進來的，打到一半點別的格子也不會冒出來
    await key('5')
    vi.spyOn(grid().element, 'matches').mockReturnValue(true)
    await click(cell(3, 1).element)
    expect(grid().classes('has-ring')).toBe(false)
    expect(await enter(true)).toBe(true)
    await key('ArrowDown')
    expect(grid().classes('has-ring')).toBe(true)
    await key('5')
    expect(grid().classes('has-ring')).toBe(false)
    await key('Enter')
    expect(grid().classes('has-ring')).toBe(true)
    bar().element.focus()
    await settle()
    expect(grid().classes('has-ring')).toBe(false)
  })

  it('切到別的視窗再回來：還在那一格，接著打', async () => {
    await show()
    await key('ArrowDown')
    now().dispatchEvent(new FocusEvent('blur'))
    now().dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    await settle()
    expect(field()).toEqual(['2,1', '等著打', ''])
    await compose(now(), 'ㄘ')
    expect(field()).toEqual(['2,1', '打字中', 'ㄘ'])
  })

  it('用手指點的不放輸入框（螢幕鍵盤才不會跳出來）；接著按實體鍵盤、點兩下就有', async () => {
    await show()
    await click(cell(2, 1).element, 'touch')
    expect([now(), grid().find('input').exists(), grid().attributes('tabindex')]).toEqual([grid().element, false, '0'])
    await key('ArrowDown')
    expect(field()).toEqual(['3,1', '等著打', ''])
    // 用鍵盤走出去再走回來，還是在用鍵盤
    bar().element.focus()
    grid().element.focus()
    await settle()
    expect(field()).toEqual(['3,1', '等著打', ''])
    await click(cell(1, 2).element, 'pen')
    expect(now()).toBe(grid().element)
    await cell(1, 2).trigger('dblclick')
    await settle()
    expect(field()).toEqual(['1,2', '打字中', '1'])
    await key('Enter')
    expect(now()).toBe(grid().element)
    await click(cell(2, 2).element)
    expect(field()).toEqual(['2,2', '等著打', ''])
  })

  it('焦點在別的地方時，輸入框放好了也不搶', async () => {
    const shown = ref(false)
    const Grid = defineComponent(() => {
      const root = ref<HTMLElement | null>(null)
      const { vCellInput } = useReady(() => root.value)
      return () => h('div', { ref: root, tabindex: 0, class: 'excel-grid' }, shown.value ? withDirectives(h('input'), [[vCellInput]]) : '')
    })
    await show(() => h(Grid))
    const other = document.body.appendChild(document.createElement('input'))
    other.focus()
    shown.value = true
    await nextTick()
    expect([grid().find('input').exists(), now()]).toEqual([true, other])
    shown.value = false
    await nextTick()
    expect(now()).toBe(other)
  })

  it('手機、平板一打開也不放', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(pointer: coarse)', media: query, addEventListener() {}, removeEventListener() {} }))
    await show()
    expect(now()).toBe(grid().element)
  })

  it('複製、剪下、貼上是整格的，不是輸入框裡的', async () => {
    await show()
    const written: string[] = []
    const clip = async (kind: string, data = '') => {
      const event = Object.assign(new Event(kind, { bubbles: true, cancelable: true }), { clipboardData: { getData: () => data, setData: (format: string, value: string) => format === 'text/plain' && written.push(value) } })
      now().dispatchEvent(event)
      await settle()
      return event.defaultPrevented
    }
    expect([await clip('copy'), written]).toEqual([true, ['LOT-1\r\n']])
    await key('ArrowRight')
    expect([await clip('cut'), written.at(-1), text(1, 2)]).toEqual([true, '1\r\n', '1'])
    expect([await clip('paste', '甲\t乙'), text(1, 2), text(1, 3)]).toEqual([true, '甲', '乙'])
    // 打字中的交給瀏覽器
    await key('x')
    expect([await clip('copy'), await clip('paste', '丙')]).toEqual([false, false])
  })

  it('唯讀：走得到、唸得出來，打不進去', async () => {
    await show(() => editor({ editable: false }))
    await key('ArrowDown')
    expect([field(), now().readOnly, now().getAttribute('aria-label')]).toEqual([['2,1', '等著打', ''], true, 'A2，LOT-2'])
    await key('x')
    await key('F2')
    await key('Delete')
    expect([field(), text(2, 1)]).toEqual([['2,1', '等著打', ''], 'LOT-2'])
  })
})

describe('頁面的快捷鍵', () => {
  const HOTKEYS = ['n', '?', 'f9', 'esc', 'enter', 'down', 'delete', 'mod+s', 'mod+b', 'mod+r']
  const NAMES: Record<string, string> = { f9: 'F9', esc: 'Escape', enter: 'Enter', down: 'ArrowDown', delete: 'Delete' }
  /** 一個一個按，回傳頁面收到的 */
  async function heard(props: Record<string, unknown> = {}) {
    const hits: string[] = []
    await show(() => editor(props), () => {
      for (const name of HOTKEYS) useHotkey(name, () => hits.push(name))
      useHotkey('mod+z', () => hits.push('mod+z'), { inInputs: false })
    })
    const out: string[] = []
    for (const name of ['mod+z', ...HOTKEYS]) {
      hits.length = 0
      const last = name.replace('mod+', '')
      await key(NAMES[name] ?? last, { ctrlKey: name !== last })
      out.push(...hits)
      if (now().matches('.cell-editor')) await key('Escape')
    }
    return out
  }

  it('表格用掉的不再觸發：打 ? 不會打開說明，Ctrl + Z 只復原表格的；F9、Ctrl + S、Esc 照舊', async () => {
    expect(await heard()).toEqual(['f9', 'esc', 'mod+s'])
    // 開始打了才算輸入框
    expect(isEditableTarget(now())).toBe(false)
    await key('x')
    expect(isEditableTarget(now())).toBe(true)
  })

  it('唯讀：打字、改內容的都留給頁面和瀏覽器，方向鍵還是在表格裡走', async () => {
    expect(await heard({ editable: false })).toEqual(['mod+z', 'n', '?', 'f9', 'esc', 'delete', 'mod+s', 'mod+b', 'mod+r'])
    w.unmount()
    await show(() => editor({ editable: false }))
    // 沒有攔下來，瀏覽器照自己的做：重新整理、加入書籤
    for (const [name, init] of [['r', { ctrlKey: true }], ['d', { ctrlKey: true }], ['F2', {}], ['Backspace', {}], ['x', {}]] as const) expect(await key(name, init), name).toBe(false)
    expect([await key('a', { ctrlKey: true }), await key('ArrowDown'), await key('Enter')]).toEqual([true, true, true])
  })
})

it('在對話框裡：第一下 Esc 準備離開，Tab 走得到下面的按鈕；接著再按一下才傳出去', async () => {
  const outside = vi.fn()
  await show(() => h('div', { role: 'dialog', onKeydown: (e: KeyboardEvent) => outside(e.key) }, [editor()]))
  await key('Escape')
  expect([outside.mock.calls, w.get('[data-excel-leave]').classes()]).toEqual([[], ['excel-leave']])
  expect(await key('Tab')).toBe(false)
  expect(outside.mock.calls).toEqual([['Tab']])
  outside.mockClear()
  await key('ArrowDown')
  await key('Escape')
  expect(outside).not.toHaveBeenCalled()
  await key('Escape')
  expect(outside.mock.calls).toEqual([['Escape']])
})
