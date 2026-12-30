import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptExcelEditor from '@/components/library/excel/ChptExcelEditor.vue'
import { commit, commitOnLeave, compose, type } from '../shared/ime'
import { fakeList } from '../shared/fakeList'
import { finger, HOLD, holdTimers } from '../shared/finger'
import { settle } from '../shared/pressKey'

/** 打公式時點格子、拖範圍、按方向鍵，位址帶進公式；公式用到的格子框出來；收下時補正 */

let w: VueWrapper
/** 這段時間重畫了哪幾列 */
let redrawn: number[] = []
const watchRows = {
  updated(this: { $options: { __name?: string }; $props: { r: number } }) {
    if (this.$options.__name === 'ExcelRow') redrawn.push(this.$props.r)
  },
}
/** jsdom 沒有版面：(x, y) = (欄, 列) × 100，標題在第 0 欄、第 0 列 */
beforeEach(() => {
  document.elementFromPoint = (x, y) => {
    const cell = w.find(`[data-rc="${Math.round(y / 100)},${Math.round(x / 100)}"]`)
    return cell.exists() ? cell.element : null
  }
})
afterEach(() => {
  w.unmount()
  document.body.innerHTML = ''
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(document, 'elementFromPoint')
})

/** A 欄 1、2、3、4，B 欄 10、20、30、40 */
const ROWS = [1, 2, 3, 4].map((n) => ({ A: n, B: n * 10 }))
async function show(props: Record<string, unknown> = {}) {
  w = mount(ChptExcelEditor, { props: { modelValue: ROWS, rowCount: 8, colCount: 6, ...props }, attachTo: document.body, global: { mixins: [watchRows] } })
  await settle()
}
const cell = (r: number, c: number) => w.get(`[data-rc="${r},${c}"]`)
const head = (axis: 'row' | 'col', index: number) => w.get(`[data-head="${axis},${index}"]`)
const text = (r: number, c: number) => (cell(r, c).find('.cell-display').exists() ? cell(r, c).get('.cell-display').text() : '')
const bar = () => w.get<HTMLInputElement>('.formula-input')
const tab = (index: number) => w.findAll('.sheet-tab')[index]
const tabName = () => w.get('.sheet-tab.active').text().replace('×', '')
const selected = () => (w.emitted('selection-change')?.at(-1)?.[0] as { range: string }).range
const api = () => w.vm as unknown as { addSheet: () => void; undo: () => void; switchSheet: (index: number) => void }

const now = () => document.activeElement as HTMLInputElement
/** 在哪裡打、打了什麼，| 是游標、[ ] 是選起來的；沒有在打的是空的 */
const typed = () => {
  const el = now()
  const place = el === bar().element ? '公式列' : el.matches('.cell-editor') ? el.closest<HTMLElement>('[data-rc]')!.dataset.rc : ''
  if (!place) return ''
  const [start, end] = [el.selectionStart ?? 0, el.selectionEnd ?? 0]
  const shown = start === end ? `${el.value.slice(0, start)}|${el.value.slice(start)}` : `${el.value.slice(0, start)}[${el.value.slice(start, end)}]${el.value.slice(end)}`
  return `${place} ${shown}`
}
/** 框起來的格子 */
const framed = () => w.findAll<HTMLElement>('.cell-ref').map((el) => el.element.dataset.rc).join(' ')

async function key(...names: string[]) {
  for (const name of names) {
    const keys = name.split('+')
    const init = { ctrlKey: keys.includes('Ctrl'), shiftKey: keys.includes('Shift'), altKey: keys.includes('Alt') }
    now().dispatchEvent(new KeyboardEvent('keydown', { key: keys.at(-1), bubbles: true, cancelable: true, ...init }))
    await settle()
  }
}
const mouse = (kind: string, el: Element, init: MouseEventInit = {}) => {
  const event = new MouseEvent(kind, { bubbles: true, cancelable: true, ...init })
  el.dispatchEvent(event)
  return event
}
/** 按下滑鼠：沒有擋下來的，瀏覽器會把焦點移到按到的地方（按到不能聚焦的就離開輸入框） */
async function press(el: Element, init: MouseEventInit = {}) {
  el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, pointerType: 'mouse' }))
  if (!mouse('mousedown', el, init).defaultPrevented) {
    const target = el.closest<HTMLElement>('input, button, [tabindex]')
    if (target) target.focus()
    else now().blur()
  }
  await settle()
}
async function release() {
  mouse('mouseup', document.body)
  await settle()
}
async function click(el: Element, init: MouseEventInit = {}) {
  await press(el, init)
  await release()
  mouse('click', el, init)
  await settle()
}
async function drag(from: Element, ...to: [r: number, c: number][]) {
  await press(from)
  for (const [r, c] of to) {
    mouse('mousemove', document.body, { clientX: c * 100, clientY: r * 100 })
    await settle()
  }
}
/** 選一格開始打 */
async function start(r: number, c: number, formula: string) {
  await click(cell(r, c).element)
  await key(formula[0])
  if (formula.length > 1) await type(now(), formula.slice(1))
}
/** 在公式列從頭打 */
async function inBar(r: number, c: number, formula: string) {
  await click(cell(r, c).element)
  await click(bar().element)
  bar().element.value = ''
  await type(bar().element, formula)
}

describe('用滑鼠點格子', () => {
  it('位址帶進公式；再點別格是換掉，打了別的字再點是下一個；收下時補上右括號', async () => {
    await show()
    await start(6, 4, '=SUM(')
    await click(cell(1, 1).element)
    expect(typed()).toBe('6,4 =SUM(A1|')
    await click(cell(2, 2).element)
    expect(typed()).toBe('6,4 =SUM(B2|')
    await type(now(), ',')
    await click(cell(3, 2).element)
    expect(typed()).toBe('6,4 =SUM(B2,B3|')
    // 選的還是正在打的那一格
    expect(selected()).toBe('D6')
    await key('Enter')
    expect([text(6, 4), typed(), selected()]).toEqual(['50', '', 'D7'])
    await click(cell(6, 4).element)
    expect(bar().element.value).toBe('=SUM(B2,B3)')
  })

  it('拖過去是範圍，往回拖會縮小；放開之後不再跟著', async () => {
    await show()
    await start(6, 4, '=SUM(')
    await drag(cell(1, 1).element, [3, 2], [4, 2])
    expect(typed()).toBe('6,4 =SUM(A1:B4|')
    mouse('mousemove', document.body, { clientX: 100, clientY: 300 })
    await settle()
    expect(typed()).toBe('6,4 =SUM(A1:A3|')
    await release()
    mouse('mousemove', document.body, { clientX: 400, clientY: 400 })
    await settle()
    expect([typed(), selected()]).toEqual(['6,4 =SUM(A1:A3|', 'D6'])
    // 往左上拖，寫的還是左上到右下
    await drag(cell(4, 2).element, [2, 1])
    await release()
    expect(typed()).toBe('6,4 =SUM(A2:B4|')
    // 拖回同一格就是一格
    await drag(cell(4, 2).element, [3, 2], [4, 2])
    await release()
    expect(typed()).toBe('6,4 =SUM(B4|')
  })

  it('按著 Shift 點是連過去，按著 Ctrl（⌘）點是再加一個', async () => {
    await show()
    await start(6, 4, '=SUM(')
    // 還沒點過的，按著 Shift、Ctrl 也只是點一格
    await click(cell(2, 1).element, { shiftKey: true })
    expect(typed()).toBe('6,4 =SUM(A2|')
    await key('Escape')
    await start(6, 4, '=SUM(')
    await click(cell(2, 1).element, { ctrlKey: true })
    expect(typed()).toBe('6,4 =SUM(A2|')
    await click(cell(4, 1).element, { shiftKey: true })
    await click(cell(3, 2).element, { shiftKey: true })
    expect(typed()).toBe('6,4 =SUM(A2:B3|')
    await click(cell(1, 1).element, { ctrlKey: true })
    await click(cell(1, 2).element, { metaKey: true })
    expect(typed()).toBe('6,4 =SUM(A2:B3,A1,B1|')
    await key('Enter')
    expect(text(6, 4)).toBe(String(2 + 3 + 20 + 30 + 1 + 10))
  })

  it('點標題是整欄、整列，拖過去是好幾欄；A: 後面只接另一頭', async () => {
    await show()
    await start(6, 4, '=SUM(')
    await click(head('col', 1).element)
    expect(typed()).toBe('6,4 =SUM(A:A|')
    await drag(head('col', 1).element, [5, 2])
    await release()
    expect(typed()).toBe('6,4 =SUM(A:B|')
    await click(head('row', 3).element)
    await click(head('row', 1).element, { shiftKey: true })
    expect(typed()).toBe('6,4 =SUM(1:3|')
    await key('Escape')
    await start(6, 4, '=SUM(A:')
    await click(head('col', 2).element)
    expect(typed()).toBe('6,4 =SUM(A:B|')
    await key('Enter')
    expect(text(6, 4)).toBe('110')
    await start(6, 4, '=SUM(1:')
    await click(head('row', 2).element)
    expect(typed()).toBe('6,4 =SUM(1:2|')
  })

  it('A1: 後面只接另一頭，拖的時候也是', async () => {
    await show()
    await start(6, 4, '=SUM(A1:')
    await drag(cell(2, 1).element, [3, 2])
    await release()
    expect(typed()).toBe('6,4 =SUM(A1:B3|')
    await key('Escape')
    await start(6, 4, '=SUM(A1：')
    await drag(cell(1, 1).element, [2, 2])
    await release()
    expect(typed()).toBe('6,4 =SUM(A1：B2|')
    await key('Enter')
    expect(text(6, 4)).toBe('33')
  })

  it('游標在中間就放在中間；選起來的那一段換掉', async () => {
    await show()
    await start(6, 4, '=SUM()*2')
    now().setSelectionRange(5, 5)
    await click(cell(1, 1).element)
    expect(typed()).toBe('6,4 =SUM(A1|)*2')
    now().setSelectionRange(5, 7)
    await click(cell(2, 1).element)
    expect(typed()).toBe('6,4 =SUM(A2|)*2')
    // 點過之後移走游標再回來，那一段還是可以換；停在別的地方就不行
    now().setSelectionRange(10, 10)
    await click(cell(3, 1).element)
    expect([typed(), text(6, 4), selected()]).toEqual(['', '4', 'A3'])
  })

  it('帶進來的改成別的字，再點是接在後面', async () => {
    await show()
    await start(6, 4, '=')
    await click(cell(2, 2).element)
    now().setRangeText('1+', 1, 3, 'end')
    now().dispatchEvent(new Event('input', { bubbles: true }))
    await settle()
    expect(typed()).toBe('6,4 =1+|')
    await click(cell(1, 1).element)
    expect(typed()).toBe('6,4 =1+A1|')
  })

  it('格子比公式窄時捲到最後面，看得到剛放進去的；放在中間的不捲', async () => {
    Object.defineProperty(HTMLInputElement.prototype, 'scrollWidth', { value: 300, configurable: true })
    await show()
    await start(6, 4, '=SUM()')
    now().setSelectionRange(5, 5)
    await click(cell(1, 1).element)
    expect(now().scrollLeft).toBe(0)
    now().setSelectionRange(8, 8)
    await type(now(), '+')
    await click(cell(2, 1).element)
    expect([typed(), now().scrollLeft]).toEqual(['6,4 =SUM(A1)+A2|', 300])
    Reflect.deleteProperty(HTMLInputElement.prototype, 'scrollWidth')
  })

  it('拖完去按工具列就收下，之後拖格子是選範圍', async () => {
    await show()
    await start(6, 4, '=SUM(')
    await drag(cell(1, 1).element, [4, 1])
    await release()
    await click(w.get('[role="toolbar"]').element)
    expect([typed(), text(6, 4)]).toEqual(['', '10'])
    await drag(cell(1, 2).element, [3, 2])
    await release()
    expect([selected(), text(6, 4), typed()]).toEqual(['B1:B3', '10', ''])
  })

  it('公式打完了、不是公式的，點別格照舊收下、選過去', async () => {
    await show()
    await start(6, 4, '=A1')
    await click(cell(3, 1).element)
    expect([typed(), text(6, 4), selected()]).toEqual(['', '1', 'A3'])
    await start(6, 5, '10+')
    await click(cell(3, 2).element)
    expect([typed(), text(6, 5), selected()]).toEqual(['', '10+', 'B3'])
  })

  it('連點兩下也只是點那一格；點正在打的那一格是移動游標', async () => {
    await show()
    await start(6, 4, '=1+')
    await click(cell(2, 2).element)
    await click(cell(2, 2).element)
    mouse('dblclick', cell(2, 2).element)
    await settle()
    expect(typed()).toBe('6,4 =1+B2|')
    await click(now())
    expect(typed()).toBe('6,4 =1+B2|')
  })

  it('拖捲軸、點表格空白的地方不會收下；按右鍵、點工具列照舊收下', async () => {
    await show()
    await start(6, 4, '=1+')
    await click(w.get('.excel-grid').element)
    expect(typed()).toBe('6,4 =1+|')
    await click(cell(1, 1).element, { button: 2 })
    expect([typed(), text(6, 4), selected()]).toEqual(['', '=1+', 'A1'])
    await start(6, 5, '=2+')
    await click(w.get('[role="toolbar"]').element)
    expect([typed(), text(6, 5)]).toEqual(['', '=2+'])
  })

  it('在公式列打的也一樣；Enter 往下一格', async () => {
    await show()
    await inBar(6, 4, '=A1*')
    await drag(cell(2, 2).element, [3, 2])
    await release()
    expect(typed()).toBe('公式列 =A1*B2:B3|')
    await click(cell(4, 2).element)
    // 剛點出來的按 F4，換好了還可以再點別的
    await key('F4')
    expect(typed()).toBe('公式列 =A1*$B$4|')
    await click(cell(2, 2).element)
    expect(typed()).toBe('公式列 =A1*B2|')
    await key('F4', 'F4', 'F4', 'F4')
    expect(typed()).toBe('公式列 =A1*B2|')
    await click(cell(3, 2).element)
    await key('F4', 'Enter')
    expect([text(6, 4), selected()]).toEqual(['30', 'D7'])
    await click(cell(6, 4).element)
    expect(bar().element.value).toBe('=A1*$B$3')
  })

  it('格子裡也能按 F4：游標碰到的位址，拖出來的範圍整段一起換', async () => {
    await show()
    await start(6, 4, '=A1+B2')
    now().setSelectionRange(2, 2)
    await key('F4')
    expect(typed()).toBe('6,4 =$A$1|+B2')
    await key('Escape')
    await start(6, 4, '=SUM(')
    await drag(cell(1, 1).element, [2, 1])
    await release()
    await key('F4')
    expect(typed()).toBe('6,4 =SUM($A$1:$A$2|')
    await key('Escape')
    // 沒有碰到位址、不是公式的不動
    await start(6, 4, '=1+')
    await key('F4')
    expect(typed()).toBe('6,4 =1+|')
    await key('Escape')
    await start(6, 4, 'A1')
    await key('F4')
    expect(typed()).toBe('6,4 A1|')
  })

  it('合併的格子算一格；範圍碰到就整格都算', async () => {
    await show()
    await click(cell(2, 2).element)
    await click(cell(3, 3).element, { shiftKey: true })
    await w.get('button[aria-label^="合併"]').trigger('click')
    await start(6, 4, '=')
    await click(cell(2, 2).element)
    expect(typed()).toBe('6,4 =B2|')
    await drag(cell(1, 1).element, [2, 2])
    await release()
    expect(typed()).toBe('6,4 =A1:C3|')
    await key('Escape')
    // 標題是整欄、整列，第一格合併到別欄也一樣
    await click(cell(1, 1).element)
    await click(cell(1, 2).element, { shiftKey: true })
    await w.get('button[aria-label^="合併"]').trigger('click')
    await start(6, 4, '=')
    await click(head('col', 2).element)
    expect(typed()).toBe('6,4 =B:B|')
  })

  it('輸入法打的全形等號、逗號也算；還在組字的時候不會插隊', async () => {
    await show()
    await click(cell(6, 4).element)
    await compose(now(), '＝')
    await commit(now(), '＝')
    await type(now(), 'SUM（')
    await click(cell(1, 1).element)
    expect(typed()).toBe('6,4 ＝SUM（A1|')
    await compose(now(), '，')
    await commit(now(), '，')
    await click(cell(2, 1).element)
    expect(typed()).toBe('6,4 ＝SUM（A1，A2|')
    await key('Enter')
    expect(text(6, 4)).toBe('3')
    expect(w.emitted('cell-change')!.at(-1)).toEqual([{ ref: 'D6', value: '=SUM(A1,A2)' }])
    // 字還沒選好就點別格：照舊收下，不會把位址插進去
    commitOnLeave()
    await start(7, 4, '=1+')
    await compose(now(), 'ㄅ')
    await click(cell(1, 1).element)
    expect([text(7, 4), selected()]).toEqual(['=1+ㄅ', 'A1'])
    await start(8, 4, '=1')
    await compose(now(), '＋')
    await click(cell(1, 1).element)
    expect([text(8, 4), selected()]).toEqual(['=1＋', 'A1'])
  })

  it('去別的視窗查資料再回來，等著放位址的公式還在；打完的、不是公式的照舊收下', async () => {
    await show()
    const away = async () => {
      now().dispatchEvent(new FocusEvent('blur'))
      await settle()
    }
    await start(6, 4, '=1+')
    await away()
    expect(typed()).toBe('6,4 =1+|')
    await key('Escape')
    await inBar(6, 4, '=2+')
    await away()
    expect([typed(), text(6, 4)]).toEqual(['公式列 =2+|', ''])
    await click(cell(1, 1).element)
    await away()
    expect(text(6, 4)).toBe('')
    await type(now(), '*3')
    await away()
    expect(text(6, 4)).toBe('5')
  })

  it('不計算公式、唯讀的照舊', async () => {
    await show({ enableFormula: false })
    await start(6, 4, '=1+')
    await click(cell(1, 1).element)
    expect([typed(), text(6, 4), selected()]).toEqual(['', '=1+', 'A1'])
    w.unmount()
    await show({ editable: false, modelValue: [{ A: '=1+' }] })
    await click(cell(1, 1).element)
    await click(bar().element)
    now().setSelectionRange(3, 3)
    await click(cell(2, 1).element)
    expect([selected(), bar().element.value]).toEqual(['A2', ''])
  })
})

describe('用鍵盤選格子', () => {
  /** 螢幕閱讀器聽到的最後一句 */
  const heard = () => document.querySelector('[data-chpt-announcer="polite"]')?.textContent

  it('從正在打的那一格開始走；打了別的字，下一個也從那一格開始', async () => {
    await show()
    await start(4, 4, '=')
    await key('ArrowLeft')
    expect(typed()).toBe('4,4 =C4|')
    await key('ArrowLeft', 'ArrowUp')
    expect(typed()).toBe('4,4 =B3|')
    await type(now(), '*')
    await key('ArrowUp')
    expect(typed()).toBe('4,4 =B3*D3|')
    await key('Home')
    expect(typed()).toBe('4,4 =B3*A3|')
    await key('Enter')
    expect([text(4, 4), selected()]).toEqual(['90', 'D5'])
  })

  it('按著 Shift 選一塊，按著 Ctrl 到資料的邊上；唸得出選到哪裡', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await show()
    await start(6, 1, '=SUM(')
    await key('Ctrl+ArrowUp')
    expect(typed()).toBe('6,1 =SUM(A4|')
    vi.advanceTimersByTime(100)
    expect(heard()).toBe('A4，4')
    // 連著按的只唸最後停在哪裡
    await key('Shift+ArrowUp', 'Shift+ArrowRight')
    expect(typed()).toBe('6,1 =SUM(A3:B4|')
    vi.advanceTimersByTime(100)
    expect(heard()).toBe('A3:B4')
    await key('Shift+Ctrl+ArrowUp')
    expect(typed()).toBe('6,1 =SUM(A1:B4|')
    await key('Enter')
    expect(text(6, 1)).toBe('110')
  })

  it('End 到有資料的最後一欄，PageDown 往下一頁；走不出表格', async () => {
    await show()
    Object.defineProperty(w.get('.excel-grid').element, 'clientHeight', { value: 24 * 4 })
    await start(2, 4, '=')
    await key('End')
    expect(typed()).toBe('2,4 =B2|')
    await key('PageDown')
    expect(typed()).toBe('2,4 =B5|')
    await key('PageDown', 'PageDown', 'ArrowDown')
    expect(typed()).toBe('2,4 =B8|')
    await key('Escape')
    await start(1, 1, '=')
    await key('ArrowUp')
    expect(typed()).toBe('1,1 =|')
    await key('ArrowLeft')
    expect(typed()).toBe('1,1 =|')
    await key('ArrowDown')
    expect(typed()).toBe('1,1 =A2|')
  })

  it('打完的位址、按 F2 之後，方向鍵是移動游標；不是公式的照舊收下、往旁邊走', async () => {
    await show()
    const moved = async (name: string) => {
      const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })
      now().dispatchEvent(event)
      await settle()
      return !event.defaultPrevented
    }
    await start(4, 4, '=A1')
    expect(await moved('ArrowLeft')).toBe(true)
    expect(typed()).toBe('4,4 =A1|')
    await key('Escape')
    await start(4, 4, '=1+')
    await key('F2')
    expect([await moved('ArrowLeft'), await moved('Home'), typed()]).toEqual([true, true, '4,4 =1+|'])
    // 再按一次 F2 換回來
    await key('F2', 'ArrowUp')
    expect(typed()).toBe('4,4 =1+D3|')
    await key('Escape')
    // Alt + ← 是瀏覽器的上一頁
    await start(4, 4, '=1+')
    await key('Alt+ArrowLeft')
    expect(typed()).toBe('4,4 =1+|')
    await key('Escape')
    await start(4, 4, '5')
    await key('ArrowUp')
    expect([text(4, 4), selected()]).toEqual(['5', 'D3'])
  })

  it('碰到合併的格子一次跨過去', async () => {
    await show()
    await click(cell(2, 2).element)
    await click(cell(3, 3).element, { shiftKey: true })
    await w.get('button[aria-label^="合併"]').trigger('click')
    await start(3, 5, '=')
    await key('ArrowLeft', 'ArrowLeft')
    expect(typed()).toBe('3,5 =B2|')
    await key('ArrowDown')
    expect(typed()).toBe('3,5 =B4|')
    await key('ArrowUp', 'ArrowRight')
    expect(typed()).toBe('3,5 =D2|')
    await key('Shift+ArrowLeft')
    expect(typed()).toBe('3,5 =B2:D3|')
  })

  it('公式列裡的方向鍵還是移動游標', async () => {
    await show()
    await inBar(4, 4, '=1+')
    const event = new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true })
    now().dispatchEvent(event)
    expect([event.defaultPrevented, typed()]).toEqual([false, '公式列 =1+|'])
  })
})

describe('別張工作表的格子', () => {
  async function twoSheets() {
    await show()
    api().addSheet()
    await settle()
    await start(2, 2, '5')
    await key('Enter')
    await start(3, 2, '7')
    await key('Enter')
    api().switchSheet(0)
    await settle()
  }

  it('格子裡打到一半去點別張，搬到公式列接著打；Enter 回到原本那一格寫進去', async () => {
    await twoSheets()
    await start(6, 4, '=2*SUM()')
    now().setSelectionRange(7, 7)
    await click(tab(1).get('button').element)
    expect([tabName(), typed()]).toEqual(['Sheet2', '公式列 =2*SUM(|)'])
    await drag(cell(2, 2).element, [3, 2])
    await release()
    expect(typed()).toBe('公式列 =2*SUM(Sheet2!B2:B3|)')
    await key('Enter')
    expect([tabName(), text(6, 4), selected()]).toEqual(['Sheet1', '24', 'D7'])
    // 別張的格子沒有被動到
    api().switchSheet(1)
    await settle()
    expect([text(2, 2), text(3, 2), text(6, 4)]).toEqual(['5', '7', ''])
  })

  it('Tab 收下往右，Esc 不要了，都回到原本那一張', async () => {
    await twoSheets()
    // 那一張選到的格子剛好寫一樣的公式，也不是「沒有改」
    api().switchSheet(1)
    await settle()
    await start(1, 1, '=Sheet2!B2')
    await key('Shift+Enter')
    api().switchSheet(0)
    await settle()
    await start(5, 4, '=')
    await click(tab(1).element)
    await click(cell(2, 2).element)
    expect([typed(), selected()]).toEqual(['公式列 =Sheet2!B2|', 'A1'])
    await key('Tab')
    expect([tabName(), text(5, 4), selected()]).toEqual(['Sheet1', '5', 'E5'])
    await start(6, 4, '=3*')
    await click(tab(1).element)
    await click(cell(2, 2).element)
    await key('Tab')
    expect([tabName(), text(6, 4), selected()]).toEqual(['Sheet1', '15', 'E6'])
    await start(6, 5, '=4*')
    await click(tab(1).element)
    await click(cell(2, 2).element)
    await key('Escape')
    expect([tabName(), text(6, 5), typed(), selected()]).toEqual(['Sheet1', '', '', 'E6'])
  })

  it('打完了點別的地方：寫進原本那一格，人留在這一張', async () => {
    await twoSheets()
    await inBar(6, 4, '=')
    await click(tab(1).element)
    await click(cell(3, 2).element)
    await type(now(), '+1')
    await click(cell(1, 1).element)
    expect([tabName(), selected(), text(6, 4)]).toEqual(['Sheet2', 'A1', ''])
    api().switchSheet(0)
    await settle()
    expect(text(6, 4)).toBe('8')
  })

  it('再回到原本那一張點，不用寫工作表名稱；名稱有空白的加引號', async () => {
    await twoSheets()
    mouse('dblclick', tab(1).element)
    await settle()
    await w.get('.sheet-rename-input').setValue('二 月')
    await w.get('.sheet-rename-input').trigger('keydown', { key: 'Enter' })
    await start(6, 4, '=')
    await click(tab(1).element)
    await click(cell(2, 2).element)
    expect(typed()).toBe("公式列 ='二 月'!B2|")
    await click(tab(0).element)
    await click(cell(2, 2).element)
    expect(typed()).toBe('公式列 =B2|')
    await key('Enter')
    expect(text(6, 4)).toBe('20')
  })

  it('連點兩下分頁不會變成改名；公式打完了點分頁照舊收下', async () => {
    await twoSheets()
    await start(6, 4, '=1+')
    // 點目前這一張，還在格子裡打
    await click(tab(0).element)
    expect(typed()).toBe('6,4 =1+|')
    await click(tab(1).element)
    await click(tab(1).element)
    mouse('dblclick', tab(1).element)
    await settle()
    expect([w.find('.sheet-rename-input').exists(), typed()]).toEqual([false, '公式列 =1+|'])
    await key('Escape')
    await start(6, 4, '=1+1')
    await click(tab(1).element)
    api().switchSheet(0)
    await settle()
    expect([typed(), text(6, 4)]).toEqual(['', '2'])
  })

  it('沒有公式列的時候，換工作表就收下', async () => {
    await show({ showToolbar: false })
    api().addSheet()
    api().switchSheet(0)
    await settle()
    await click(cell(6, 4).element)
    await key('=')
    await type(now(), '1+')
    await click(tab(1).element)
    expect(tabName()).toBe('Sheet2')
    api().switchSheet(0)
    await settle()
    expect(text(6, 4)).toBe('=1+')
  })
})

describe('公式用到的格子框出來', () => {
  /** 這一格的框：四邊有沒有畫，和用什麼顏色 */
  const frame = (r: number, c: number) => {
    const style = cell(r, c).element.getAttribute('style') ?? ''
    const line = (name: string, offset: string) => (style.includes(`inset ${offset} rgb(`) ? name : '')
    const colors = [...new Set([...style.matchAll(/--t-chart-(\d)/g)].map((m) => m[1]))]
    return `${line('左', '2px 0px')}${line('右', '-2px 0px')}${line('上', '0px 2px')}${line('下', '0px -2px')} ${colors.join('、')}`
  }

  it('打字的時候就框，每一塊一個顏色；收下、按 Esc 就不見', async () => {
    await show()
    await start(6, 4, '=SUM(A1:B3')
    expect(framed()).toBe('1,1 1,2 2,1 2,2 3,1 3,2')
    expect([frame(1, 1), frame(1, 2), frame(2, 1), frame(2, 2), frame(3, 1), frame(3, 2)]).toEqual(['左上 1', '右上 1', '左 1', '右 1', '左下 1', '右下 1'])
    await type(now(), ',C4,B3')
    // 同一格在兩塊裡，兩個都畫
    expect([frame(4, 3), frame(3, 2)]).toEqual(['左右上下 8', '左右上下 1、7'])
    await key('Escape')
    expect(framed()).toBe('')
    await start(6, 4, '=A1')
    expect(framed()).toBe('1,1')
    await key('Enter')
    expect(framed()).toBe('')
    // 不是公式的不框
    await start(6, 4, 'A1')
    expect(framed()).toBe('')
  })

  it('改現有的公式、點公式列也框；離開公式列就不見。唯讀的也看得到', async () => {
    await show()
    await start(6, 4, '=A1+A2')
    await key('Enter')
    await click(cell(6, 4).element)
    expect(framed()).toBe('')
    await key('F2')
    expect(framed()).toBe('1,1 2,1')
    await key('Escape')
    await click(bar().element)
    expect(framed()).toBe('1,1 2,1')
    // 選的還是同一格，只是沒有在看公式列了
    await click(cell(6, 4).element)
    expect(framed()).toBe('')
    await w.setProps({ editable: false })
    await click(bar().element)
    expect(framed()).toBe('1,1 2,1')
  })

  it('整欄、整列框到底；別張工作表的到那一張才框', async () => {
    await show()
    await start(6, 4, '=SUM(B:B,2:2')
    expect(framed().split(' ')).toHaveLength(8 + 6 - 1)
    expect([frame(1, 2), frame(8, 2), frame(2, 1), frame(2, 2)]).toEqual(['左右上 1', '左右 1', '左上下 8', '左右上下 1、8'])
    await key('Escape')
    api().addSheet()
    api().switchSheet(0)
    await settle()
    await inBar(6, 4, '=A1+Sheet2!B2+')
    expect(framed()).toBe('1,1')
    await click(tab(1).element)
    expect([framed(), frame(2, 2)]).toEqual(['2,2', '左右上下 8'])
  })

  it('合併的格子框整格', async () => {
    await show()
    await click(cell(2, 2).element)
    await click(cell(3, 3).element, { shiftKey: true })
    await w.get('button[aria-label^="合併"]').trigger('click')
    await start(6, 4, '=B2:C3')
    expect([framed(), frame(2, 2)]).toEqual(['2,2', '左右上下 1'])
    await key('Escape')
    await start(6, 4, '=A1:C5')
    expect([frame(2, 2), frame(4, 3)]).toEqual(['右 1', '右 1'])
    await key('Escape')
    // 只用到右半邊的那一欄，也是框整格
    await start(6, 4, '=C2:C5')
    expect([framed(), frame(2, 2)]).toEqual(['2,2 4,3 5,3', '左右上 1'])
  })

  it('不計算公式的不框', async () => {
    await show({ enableFormula: false })
    await start(6, 4, '=A1')
    expect(framed()).toBe('')
  })
})

describe('上千列', () => {
  it('用鍵盤走到很遠的格子也畫得出來；填滿很長一段時中間的列不用重畫', async () => {
    fakeList()
    await show({ modelValue: Array.from({ length: 1000 }, (_, i) => ({ A: i })), rowCount: 1000 })
    expect(w.find('[data-rc="900,1"]').exists()).toBe(false)
    await start(3, 3, '=SUM(')
    await key('ArrowLeft', 'ArrowLeft', 'Ctrl+ArrowDown')
    expect([typed(), framed()]).toEqual(['3,3 =SUM(A1000|', '1000,1'])
    await key('Ctrl+Shift+ArrowUp')
    expect(typed()).toBe('3,3 =SUM(A1:A1000|')
    // 頭尾都畫著，中間沒看到的不畫
    expect(framed()).toMatch(/^1,1 2,1 .* 1000,1$/)
    expect(w.find('[data-rc="500,1"]').exists()).toBe(false)
    await key('Enter')
    expect(text(3, 3)).toBe('499500')
    // 範圍多一列，只有正在打的那一列和尾巴兩列要重畫
    await start(3, 3, '=SUM(')
    await drag(cell(1, 1).element, [9, 1])
    redrawn = []
    mouse('mousemove', document.body, { clientX: 100, clientY: 1000 })
    await settle()
    await release()
    expect([typed(), [...new Set(redrawn)].sort((a, b) => a - b)]).toEqual(['3,3 =SUM(A1:A10|', [3, 9, 10]])
  })
})

describe('手指', () => {
  it('公式列打到一半：點一下帶進位址，按住一下再拖是範圍', async () => {
    holdTimers()
    await show()
    await inBar(6, 4, '=SUM(')
    const tap = finger(cell(1, 2).element)
    tap.down(200, 100)
    tap.up(200, 100)
    mouse('mousedown', cell(1, 2).element)
    mouse('mouseup', document.body)
    await settle()
    expect(typed()).toBe('公式列 =SUM(B1|')
    const f = finger(cell(1, 1).element)
    f.down(100, 100)
    vi.advanceTimersByTime(HOLD)
    await settle()
    expect(typed()).toBe('公式列 =SUM(A1|')
    f.move(200, 300)
    await settle()
    f.up(200, 300)
    f.move(500, 500)
    await settle()
    expect([typed(), selected()]).toEqual(['公式列 =SUM(A1:B3|', 'D6'])
    // 放開之後去按工具列就收下，選別的格子不會又帶進去
    await click(w.get('[role="toolbar"]').element)
    expect([typed(), text(6, 4)]).toEqual(['', '66'])
    await click(cell(2, 1).element)
    expect([typed(), text(6, 4), selected()]).toEqual(['', '66', 'A2'])
  })

  it('按住欄標題是整欄；公式打完了，按住別格照舊收下', async () => {
    holdTimers()
    await show()
    await inBar(6, 4, '=SUM(')
    const f = finger(head('col', 1).element)
    f.down(100, 0)
    vi.advanceTimersByTime(HOLD)
    await settle()
    f.up(100, 0)
    expect(typed()).toBe('公式列 =SUM(A:A|')
    await type(now(), ')')
    const g = finger(cell(3, 3).element)
    g.down(300, 300)
    vi.advanceTimersByTime(HOLD)
    await settle()
    g.up(300, 300)
    expect([typed(), text(6, 4), selected()]).toEqual(['', '10', 'C3'])
  })
})

describe('收下時補正', () => {
  it('Tab、Ctrl + Enter、公式列、點別的地方都一樣', async () => {
    await show()
    await start(6, 1, '=SUM(A1:A4')
    await key('Tab')
    expect(text(6, 1)).toBe('10')
    await click(cell(7, 1).element)
    await click(cell(7, 2).element, { shiftKey: true })
    await key('=')
    await type(now(), 'SUM（A1：A4')
    await key('Ctrl+Enter')
    expect([text(7, 1), text(7, 2)]).toEqual(['10', '100'])
    await inBar(6, 3, '=MAX(B1:B4')
    await key('Enter')
    expect(text(6, 3)).toBe('40')
    await start(6, 5, '=MIN(B1:B4')
    await click(head('row', 1).element)
    expect(text(6, 5)).toBe('10')
  })

  it('補正之後跟原本一樣的，不算一步', async () => {
    await show()
    await start(6, 4, '=SUM(A1:A4)')
    await key('Enter')
    const changes = () => w.emitted('cell-change')!.length
    const before = changes()
    await start(6, 4, '=SUM(A1:A4')
    await key('Enter')
    expect(changes()).toBe(before)
    api().undo()
    await settle()
    expect(text(6, 4)).toBe('')
  })

  it('外面給的公式沒寫完，打開看看沒有改的，不會動到', async () => {
    await show({ modelValue: [{ A: 1, B: '=SUM(A1' }] })
    await click(cell(1, 2).element)
    await key('F2', 'Enter')
    expect([w.emitted('cell-change'), text(1, 2)]).toEqual([undefined, '=SUM(A1'])
  })

  it('不計算公式的照打的', async () => {
    await show({ enableFormula: false })
    await start(6, 4, '=SUM(A1')
    await key('Enter')
    expect(text(6, 4)).toBe('=SUM(A1')
  })
})

describe('打到一半去按 fx', () => {
  const fx = () => w.findAll('[data-fx]')
  const pickFx = async (name: string) => {
    await click(fx()[0].element)
    await click(fx()[1].findAll('button').find((b) => b.text().startsWith(name))!.element)
  }

  it('函式接在後面，接著點格子', async () => {
    await show()
    await start(6, 4, '=1+')
    await pickFx('SUM')
    expect([typed(), fx()]).toEqual(['6,4 =1+SUM(|', [expect.anything()]])
    await drag(cell(1, 1).element, [4, 1])
    await release()
    await key('Enter')
    expect(text(6, 4)).toBe('11')
    await inBar(6, 5, '=')
    await pickFx('MAX')
    expect(typed()).toBe('公式列 =MAX(|')
  })

  it('關掉面板也不會收下；沒有在打的照舊從頭打', async () => {
    await show()
    await start(6, 4, '=1+')
    await click(fx()[0].element)
    await click(fx()[1].get('button').element)
    expect([typed(), fx()]).toEqual(['6,4 =1+|', [expect.anything()]])
    await key('Escape')
    await click(cell(5, 5).element)
    await pickFx('SUM')
    expect(typed()).toBe('5,5 =SUM(|')
  })
})
