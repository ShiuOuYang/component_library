import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptExcelEditor from '@/components/library/excel/ChptExcelEditor.vue'

/** 尋找與取代：開在編輯器裡，走到找到的格子；取代的算一步復原 */

const LOTS = [
  { A: '批號', B: '機台', C: '數量' },
  { A: 'LOT-001', B: 'SMT-1', C: 1200 },
  { A: 'lot-002', B: 'ＳＭＴ-2', C: 80 },
  { A: 'LOT-003', B: 'SMT-1', C: 1200 },
  { A: '重工 LOT-001', B: 'AOI', C: 5 },
]

let wrapper: VueWrapper
afterEach(() => {
  wrapper?.unmount()
  document.body.innerHTML = ''
})

async function show(props: Record<string, unknown> = {}) {
  wrapper = mount(ChptExcelEditor, { props: { modelValue: LOTS, rowCount: 8, colCount: 5, ...props }, attachTo: document.body })
  await nextTick()
}
const grid = () => wrapper.find<HTMLElement>('.excel-grid')
/** 作用中那一格裡看不見的輸入框，隨時可以打字 */
const waiting = () => wrapper.get('.cell-active > .cell-ready').element
const bar = () => wrapper.find('[data-excel-find]')
const field = (name: string) => bar().find<HTMLInputElement>(`input[aria-label="${name}"]`)
const button = (name: string) => bar().findAll('button').find((b) => b.text() === name || b.attributes('aria-label')?.startsWith(name))!
const active = () => wrapper.find<HTMLInputElement>('[data-name-box]').element.value
const cell = (r: number, c: number) => wrapper.find(`[data-rc="${r},${c}"]`)
const text = (r: number, c: number) => (cell(r, c).find('.cell-display').exists() ? cell(r, c).find('.cell-display').text() : '')
const marked = () => wrapper.findAll('.cell-found').map((el) => el.attributes('data-rc'))
const count = () => bar().find('[aria-hidden="true"]').text()
const spoken = () => bar().find('[role="status"]').text()
const lastValue = () => (wrapper.emitted('update:modelValue') ?? []).at(-1)?.[0] as Record<string, unknown>[] | undefined

/** 送出按鍵；回傳有沒有被攔下來（沒攔的瀏覽器會照自己的做） */
async function press(target: Element, key: string, init: KeyboardEventInit = {}): Promise<boolean> {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  await nextTick()
  await nextTick()
  return event.defaultPrevented
}
const ctrl = { ctrlKey: true }
/** 打開尋找並打字 */
async function find(value: string) {
  if (!bar().exists()) await press(grid().element, 'f', ctrl)
  await field('尋找').setValue(value)
  await nextTick()
}
async function drag(from: [number, number], to: [number, number]) {
  await cell(...from).trigger('mousedown')
  document.dispatchEvent(new MouseEvent('mouseup'))
  await cell(...to).trigger('mousedown', { shiftKey: true })
  await nextTick()
}

describe('ChptExcelEditor 尋找', () => {
  it('Ctrl+F 開在編輯器裡，焦點在尋找的輸入框；邊打邊標出來、走到第一格', async () => {
    await show()
    expect(bar().exists()).toBe(false)
    expect(await press(grid().element, 'f', ctrl)).toBe(true)
    expect(document.activeElement).toBe(field('尋找').element)
    await find('lot')
    expect(marked()).toEqual(['2,1', '3,1', '4,1', '5,1'])
    expect([active(), count()]).toEqual(['A2', '1 / 4'])
    // 焦點留在輸入框，才能接著打
    expect(document.activeElement).toBe(field('尋找').element)
    // 每多打一個字都從同一格往下找，不會越打跑越遠
    await find('lot-00')
    expect([active(), count()]).toEqual(['A2', '1 / 4'])
    await find('lot-003')
    expect([active(), count()]).toEqual(['A4', '1 / 1'])
    await find('lot-0039')
    expect([active(), count(), marked()]).toEqual(['A1', '找不到', []])
    await find('')
    expect([active(), bar().find('[aria-hidden="true"]').exists()]).toEqual(['A1', false])
  })

  it('Enter 下一格、Shift + Enter 上一格，到底了從頭開始；F3、Ctrl + G 也可以；報讀走到哪一格', async () => {
    await show()
    await find('LOT')
    const input = field('尋找').element
    const walk = async (key: string, init: KeyboardEventInit = {}) => {
      expect(await press(input, key, init)).toBe(true)
      return active()
    }
    expect([await walk('Enter'), await walk('Enter'), await walk('Enter'), await walk('Enter')]).toEqual(['A3', 'A4', 'A5', 'A2'])
    expect([await walk('Enter', { shiftKey: true }), await walk('Enter', { shiftKey: true })]).toEqual(['A5', 'A4'])
    expect([await walk('F3'), await walk('F3', { shiftKey: true }), await walk('g', ctrl), await walk('G', { ctrlKey: true, shiftKey: true })]).toEqual(['A5', 'A4', 'A5', 'A4'])
    expect([count(), spoken()]).toEqual(['3 / 4', 'A4：LOT-003，第 3 格，共 4 格'])
    await button('下一個').trigger('click')
    await button('上一個').trigger('click')
    expect(active()).toBe('A4')
    // 點到別的格子上：從那裡接著找
    await cell(3, 2).trigger('mousedown')
    expect([count(), spoken()]).toEqual(['4 格', '4 格'])
    expect(await press(grid().element, 'F3')).toBe(true)
    expect(active()).toBe('A4')
  })

  it('關掉再打開：從停著的那一格往下找，不是從上次開始找的地方', async () => {
    await show({ modelValue: [{ A: 'X' }, { A: 'AOI' }, { A: 'X' }] })
    await find('AOI')
    await press(field('尋找').element, 'Escape')
    await find('X')
    expect(active()).toBe('A3')
  })

  it('焦點已經在尋找列時再按 Ctrl + F 是瀏覽器的搜尋；沒打開時 F3、⌘G 也留給瀏覽器', async () => {
    await show()
    expect(await press(grid().element, 'F3')).toBe(false)
    expect(await press(grid().element, 'g', { metaKey: true })).toBe(false)
    expect(await press(grid().element, 'g', { ctrlKey: true, shiftKey: true })).toBe(false)
    expect(await press(grid().element, 'f', { ctrlKey: true, altKey: true })).toBe(false)
    await find('SMT')
    expect(await press(field('尋找').element, 'f', ctrl)).toBe(false)
    // 從表格再按一次：回到輸入框，上次找的選起來，接著打就換掉
    grid().element.focus()
    expect(await press(grid().element, 'f', { metaKey: true })).toBe(true)
    const input = field('尋找').element
    expect([document.activeElement, input.selectionStart, input.selectionEnd]).toEqual([input, 0, 3])
  })

  it('Esc 關掉、回到找到的那一格，標示也拿掉；在表格上按也可以；下次打開時上次找的還在', async () => {
    await show()
    await find('AOI')
    expect(await press(field('尋找').element, 'Escape')).toBe(true)
    expect([bar().exists(), document.activeElement, active(), marked()]).toEqual([false, waiting(), 'B5', []])
    // 從尋找列回來的不是「剛走進表格」：按 Tab 不用提示怎麼離開
    await press(grid().element, 'Tab')
    expect(wrapper.find('[data-excel-leave]').classes()).toEqual(['sr-only'])

    await press(grid().element, 'f', ctrl)
    expect([field('尋找').element.value, marked(), active()]).toEqual(['AOI', ['5,2'], 'C5'])
    grid().element.focus()
    expect(await press(grid().element, 'Escape')).toBe(true)
    expect(bar().exists()).toBe(false)
    // 再按一次才是「離開表格」
    expect(wrapper.find('[data-excel-leave]').classes()).toEqual(['sr-only'])
    await press(grid().element, 'Escape')
    expect(wrapper.find('[data-excel-leave]').classes()).toEqual(['excel-leave'])

    await press(grid().element, 'f', ctrl)
    await button('關閉').trigger('click')
    expect([bar().exists(), document.activeElement]).toEqual([false, waiting()])
  })

  it('不分大小寫、全形半形；「Aa」要一模一樣；「整格」前後不能有別的字', async () => {
    await show()
    await find('smt')
    expect(marked()).toEqual(['2,2', '3,2', '4,2'])
    await find('ｓｍｔ-1')
    expect(marked()).toEqual(['2,2', '4,2'])
    await find('SMT')
    await button('大小寫').trigger('click')
    expect(button('大小寫').attributes('aria-pressed')).toBe('true')
    expect(marked()).toEqual(['2,2', '4,2'])
    await button('大小寫').trigger('click')
    await find('lot-001')
    expect(marked()).toEqual(['2,1', '5,1'])
    await button('整格').trigger('click')
    expect(marked()).toEqual(['2,1'])
  })

  it('照字面找：* ? . 不是代號', async () => {
    await show({ modelValue: [{ A: '10*20*5' }, { A: '10x20' }, { A: 'OK?' }, { A: 'OK' }, { A: '1.5' }, { A: '145' }] })
    await find('10*20')
    expect(marked()).toEqual(['1,1'])
    await find('K?')
    expect(marked()).toEqual(['3,1'])
    await find('1.5')
    expect(marked()).toEqual(['5,1'])
  })

  it('找得到公式的結果、套了格式的樣子；「公式」打開才找公式本身', async () => {
    await show({ modelValue: [{ A: 1200, B: '=A1*2' }, { A: 'SUM' }] })
    await find('2400')
    expect(marked()).toEqual(['1,2'])
    await find('sum')
    expect(marked()).toEqual(['2,1'])
    await find('A1')
    expect(marked()).toEqual([])
    await button('也找公式').trigger('click')
    expect(marked()).toEqual(['1,2'])

    // A1 套千分位：打 1200、1,200 都找得到
    await cell(1, 1).trigger('mousedown')
    await wrapper.find('[role="toolbar"] select').setValue('#,##0')
    await find('1,200')
    expect([text(1, 1), marked()]).toEqual(['1,200', ['1,1']])
    await find('1200')
    expect(marked()).toEqual(['1,1'])
  })

  it('不算公式時沒有「公式」這個選項，公式本身就是內容', async () => {
    await show({ modelValue: [{ A: '=A1*2' }], enableFormula: false })
    await find('A1')
    expect(marked()).toEqual(['1,1'])
    expect(button('也找公式')).toBeUndefined()
  })

  it('選了好幾格時只找裡面的，選取範圍不變；關掉就找整張表', async () => {
    await show()
    await drag([4, 1], [5, 2])
    await find('LOT')
    expect(marked()).toEqual(['4,1', '5,1'])
    expect(button('只找').text()).toBe('只找 A4:B5')
    await press(field('尋找').element, 'Enter')
    expect([active(), wrapper.findAll('.cell-selected').length]).toEqual(['A5', 3])
    await press(field('尋找').element, 'Enter')
    expect(active()).toBe('A4')
    await button('只找').trigger('click')
    expect(marked()).toEqual(['2,1', '3,1', '4,1', '5,1'])
    await press(field('尋找').element, 'Enter', { shiftKey: true })
    // 走到外面了：選的只剩那一格，也就沒有「只找」了
    expect([active(), button('只找')]).toEqual(['A3', undefined])
  })

  it('工具列的按鈕開關；正在編輯的先收下；從公式列、按鈕上也可以按', async () => {
    await show()
    const tool = () => wrapper.findAll('[role="toolbar"] button').find((b) => b.attributes('aria-label')?.startsWith('尋找與取代'))!
    await tool().trigger('click')
    await nextTick()
    expect([bar().exists(), tool().attributes('aria-pressed'), document.activeElement === field('尋找').element]).toEqual([true, 'true', true])
    await tool().trigger('click')
    expect([bar().exists(), tool().attributes('aria-pressed')]).toEqual([false, 'false'])

    // 打到一半的字先寫進去
    await press(grid().element, 'X')
    await cell(1, 1).find('input').setValue('XY')
    expect(await press(cell(1, 1).find('input').element, 'f', ctrl)).toBe(true)
    expect([text(1, 1), document.activeElement === field('尋找').element]).toEqual(['XY', true])
    await press(field('尋找').element, 'Escape')
    const formula = wrapper.find('.formula-input').element as HTMLInputElement
    formula.focus()
    expect(await press(formula, 'f', ctrl)).toBe(true)
    expect(bar().exists()).toBe(true)
  })

  it('輸入法正在用的按鍵不算；按按鈕、空白的地方，焦點留在輸入框', async () => {
    await show()
    await find('LOT')
    expect(await press(field('尋找').element, 'Enter', { isComposing: true })).toBe(false)
    expect(await press(field('尋找').element, 'Escape', { isComposing: true })).toBe(false)
    expect(await press(field('尋找').element, 'F3', { isComposing: true })).toBe(false)
    expect(active()).toBe('A2')
    const down = (el: Element) => el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
    // false：攔下來了，焦點不會跑掉
    expect([down(button('下一個').element), down(bar().element), down(field('尋找').element)]).toEqual([false, false, true])
    expect(document.activeElement).toBe(field('尋找').element)
  })

  it('內容改了、換一張工作表，跟著重找；公開的 find() 直接找', async () => {
    await show()
    ;(wrapper.vm as unknown as { find: (text?: string) => void }).find('AOI')
    await nextTick()
    await nextTick()
    expect([active(), count()]).toEqual(['B5', '1 / 1'])
    await wrapper.setProps({ modelValue: [{ A: 'AOI' }, { A: 'aoi' }] })
    expect(marked()).toEqual(['1,1', '2,1'])
    ;(wrapper.vm as unknown as { addSheet: () => void }).addSheet()
    await nextTick()
    expect([marked(), count()]).toEqual([[], '找不到'])
  })
})

describe('ChptExcelEditor 取代', () => {
  it('Ctrl + H 直接打開取代；一格一格換，換完走到下一格', async () => {
    await show()
    expect(await press(grid().element, 'h', ctrl)).toBe(true)
    expect(document.activeElement).toBe(field('尋找').element)
    await find('LOT-')
    await field('取代成').setValue('L')
    await press(field('取代成').element, 'Enter')
    expect([text(2, 1), active()]).toEqual(['L001', 'A3'])
    expect(lastValue()![1]).toEqual({ A: 'L001', B: 'SMT-1', C: 1200 })
    await button('取代').trigger('click')
    expect([text(3, 1), active(), count()]).toEqual(['L002', 'A4', '1 / 2'])

    // 沒停在找到的格子上：先走過去，看清楚再換
    await cell(1, 1).trigger('mousedown')
    await button('取代').trigger('click')
    expect([text(4, 1), active()]).toEqual(['LOT-003', 'A4'])
  })

  it('找到一半按 Ctrl + H：找什麼已經打好了，焦點在取代成；剛打開時在尋找', async () => {
    await show()
    await find('LOT')
    await press(field('尋找').element, 'h', ctrl)
    expect(document.activeElement).toBe(field('取代成').element)
    // 關掉再打開：上次找的選起來，可能要找別的
    await press(field('取代成').element, 'Escape')
    await press(grid().element, 'h', ctrl)
    expect(document.activeElement).toBe(field('尋找').element)
    expect(field('尋找').element.selectionEnd).toBe(3)
  })

  it('全部取代算一步：說換了幾格，按復原全部回來', async () => {
    await show()
    await find('smt')
    await button('取代…').trigger('click')
    await field('取代成').setValue('$& 線')
    await button('全部取代').trigger('click')
    // 沒有剩下的了：不用再寫「找不到」
    expect(bar().text()).not.toContain('找不到')
    // 取代成的字照打的寫，$& 不是代號
    expect([text(2, 2), text(3, 2), text(4, 2)]).toEqual(['$& 線-1', '$& 線-2', '$& 線-1'])
    expect(wrapper.emitted('update:modelValue')).toHaveLength(1)
    expect(spoken()).toBe('取代了 3 格')
    expect(bar().text()).toContain('取代了 3 格')
    await button('復原').trigger('click')
    expect([text(2, 2), text(3, 2), text(4, 2)]).toEqual(['SMT-1', 'ＳＭＴ-2', 'SMT-1'])
    expect(bar().text()).not.toContain('取代了')
    expect(button('復原')).toBeUndefined()
  })

  it('用鍵盤按「復原」：按鈕不見了，焦點留在尋找列', async () => {
    await show()
    await find('AOI')
    await button('取代…').trigger('click')
    await button('全部取代').trigger('click')
    const undo = button('復原').element
    undo.focus()
    await press(undo, 'Enter')
    undo.click()
    await nextTick()
    await nextTick()
    expect(undo.isConnected).toBe(false)
    expect(bar().element.contains(document.activeElement)).toBe(true)
  })

  it('取代之後又改了別的：不再說取代了幾格，這時按復原的不是取代', async () => {
    await show()
    await find('AOI')
    await button('取代…').trigger('click')
    await button('全部取代').trigger('click')
    // 沒打要換成什麼：就是刪掉
    expect([text(5, 2), spoken()]).toEqual(['', '取代了 1 格'])
    await cell(1, 1).trigger('mousedown')
    await press(grid().element, 'Delete')
    expect([bar().text().includes('取代了'), spoken()]).toEqual([false, '找不到'])
  })

  it('公式的結果、格式的樣子換不掉：說明原因，全部取代時跳過', async () => {
    await show({ modelValue: [{ A: 50, B: '=A1*2' }, { A: 100 }, { A: '100%' }] })
    await find('100')
    await button('取代…').trigger('click')
    await field('取代成').setValue('7')
    expect(active()).toBe('B1')
    expect(button('取代').attributes('disabled') ?? button('取代').attributes('aria-disabled')).toBeDefined()
    expect(bar().text()).toContain('不能取代')
    // 在「取代成」按 Enter：不換，走到下一格
    await press(field('取代成').element, 'Enter')
    expect([active(), text(1, 2)]).toEqual(['A2', '100'])
    await button('全部取代').trigger('click')
    expect([text(1, 2), text(2, 1), text(3, 1)]).toEqual(['100', '7', '7%'])
    expect(spoken()).toBe('取代了 2 格，1 格是公式或格式的結果，沒有換')

    // 打開「公式」就換公式裡的字
    await find('A1')
    await button('也找公式').trigger('click')
    await field('取代成').setValue('A2')
    await button('全部取代').trigger('click')
    expect(text(1, 2)).toBe('14')
  })

  it('結果和公式裡都有要找的字：沒打開「公式」就不動公式', async () => {
    await show({ modelValue: [{ A: '=100*1' }] })
    await find('100')
    await button('取代…').trigger('click')
    await field('取代成').setValue('7')
    await press(field('取代成').element, 'Enter')
    expect(text(1, 1)).toBe('100')
    await button('也找公式').trigger('click')
    await press(field('取代成').element, 'Enter')
    expect(text(1, 1)).toBe('7')
  })

  it('只換選取範圍裡的，格式留著', async () => {
    await show()
    await cell(2, 1).trigger('mousedown')
    await press(grid().element, 'b', ctrl)
    await drag([2, 1], [3, 1])
    await press(grid().element, 'h', ctrl)
    await find('LOT')
    await field('取代成').setValue('批')
    await button('全部取代').trigger('click')
    expect([text(2, 1), text(3, 1), text(4, 1)]).toEqual(['批-001', '批-002', 'LOT-003'])
    expect((cell(2, 1).element as HTMLElement).style.fontWeight).toBe('bold')
  })

  it('換成一樣的字：不算一步，也不發事件', async () => {
    await show()
    await find('AOI')
    await button('取代…').trigger('click')
    await field('取代成').setValue('AOI')
    await button('全部取代').trigger('click')
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect(spoken()).toBe('取代了 0 格')
    expect(wrapper.findAll('[role="toolbar"] button').find((b) => b.attributes('aria-label')?.startsWith('復原'))!.attributes('disabled')).toBeDefined()
  })

  it('唯讀：可以找，不能取代；Ctrl + H 留給瀏覽器', async () => {
    await show({ editable: false })
    expect(await press(grid().element, 'h', ctrl)).toBe(false)
    await find('LOT')
    expect([marked().length, button('取代…'), field('取代成').exists()]).toEqual([4, undefined, false])
    // 本來是打開的，後來變成唯讀
    await wrapper.setProps({ editable: true })
    await button('取代…').trigger('click')
    expect(field('取代成').exists()).toBe(true)
    await wrapper.setProps({ editable: false })
    expect(field('取代成').exists()).toBe(false)
  })
})
