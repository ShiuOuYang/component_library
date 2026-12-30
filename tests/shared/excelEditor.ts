import { mount, type VueWrapper } from '@vue/test-utils'
import { vi } from 'vitest'
import ChptExcelEditor from '@/components/library/excel/ChptExcelEditor.vue'
import { type } from './ime'
import { settle } from './pressKey'

/**
 * 操作 ChptExcelEditor：滑鼠、按鍵照瀏覽器的規則送，畫面上看到的讀成一行字，好比對。
 *
 * 一次只有一個編輯器，`w` 是最近掛上去的。用法：`beforeEach(layOut)`、`afterEach(clear)`
 */
export let w: VueWrapper
/** 重畫了哪幾列；要看哪一段時間的，先 `redrawn.length = 0` */
export const redrawn: number[] = []
const watchRows = {
  updated(this: { $options: { __name?: string }; $props: { r: number } }) {
    if (this.$options.__name === 'ExcelRow') redrawn.push(this.$props.r)
  },
}

/** jsdom 沒有版面：(x, y) = (欄, 列) × 100，標題在第 0 欄、第 0 列 */
export function layOut() {
  document.elementFromPoint = (x, y) => {
    const found = w.find(`[data-rc="${Math.round(y / 100)},${Math.round(x / 100)}"]`)
    return found.exists() ? found.element : null
  }
}
export function clear() {
  w.unmount()
  document.body.innerHTML = ''
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(document, 'elementFromPoint')
}

/** A 欄 1、2、3、4，B 欄 10、20、30、40 */
const ROWS = [1, 2, 3, 4].map((n) => ({ A: n, B: n * 10 }))
export async function show(props: Record<string, unknown> = {}) {
  w = mount(ChptExcelEditor, { props: { modelValue: ROWS, rowCount: 8, colCount: 6, ...props }, attachTo: document.body, global: { mixins: [watchRows] } })
  await settle()
}

// ===== 畫面上的 =====
export const cell = (r: number, c: number) => w.get(`[data-rc="${r},${c}"]`)
export const head = (axis: 'row' | 'col', index: number) => w.get(`[data-head="${axis},${index}"]`)
export const text = (r: number, c: number) => (cell(r, c).find('.cell-display').exists() ? cell(r, c).get('.cell-display').text() : '')
export const bar = () => w.get<HTMLInputElement>('.formula-input')
export const tab = (index: number) => w.findAll('.sheet-tab')[index]
export const tabName = () => w.get('.sheet-tab.active').text().replace('×', '')
export const selected = () => (w.emitted('selection-change')?.at(-1)?.[0] as { range: string }).range
export const api = () => w.vm as unknown as { addSheet: () => void; removeSheet: (index: number) => void; undo: () => void; redo: () => void; switchSheet: (index: number) => void; goTo: (address: string) => boolean }
/** 表格右下角說的話，不含旁邊的按鈕；沒有的是空的 */
export const tip = () => w.element.querySelector('[data-excel-tip]')?.firstChild?.textContent ?? ''
/** 那句話旁邊的按鈕 */
export const offer = () => w.find<HTMLButtonElement>('[data-excel-tip] button')
/** 按工具列的按鈕 */
export const tool = (name: string) => click(w.get(`[role="toolbar"] button[aria-label^="${name}"]`).element)
/** 框起來的格子 */
export const framed = () => w.findAll<HTMLElement>('.cell-ref').map((el) => el.element.dataset.rc).join(' ')
/** 螢幕閱讀器唸了什麼；要先 `vi.advanceTimersByTime(100)` */
export const heard = () => document.querySelector('[data-chpt-announcer="polite"]')?.textContent

export const now = () => document.activeElement as HTMLInputElement
/** 在哪裡打、打了什麼，| 是游標、[ ] 是選起來的；沒有在打的是空的 */
export const typed = () => {
  const el = now()
  const place = el === bar().element ? '公式列' : el.matches('.cell-editor') ? el.closest<HTMLElement>('[data-rc]')!.dataset.rc : ''
  if (!place) return ''
  const [start, end] = [el.selectionStart ?? 0, el.selectionEnd ?? 0]
  const shown = start === end ? `${el.value.slice(0, start)}|${el.value.slice(start)}` : `${el.value.slice(0, start)}[${el.value.slice(start, end)}]${el.value.slice(end)}`
  return `${place} ${shown}`
}

// ===== 按鍵、滑鼠 =====
/** 按鍵，例如 'Enter'、'Ctrl+Shift+ArrowUp'；回傳最後一個有沒有被攔下來（沒攔的瀏覽器會照自己的做） */
export async function key(...names: string[]): Promise<boolean> {
  let taken = false
  for (const name of names) {
    // 'Alt+=' 的 = 也是分開後的最後一個
    const keys = name.split('+')
    const init = { ctrlKey: keys.includes('Ctrl'), shiftKey: keys.includes('Shift'), altKey: keys.includes('Alt'), metaKey: keys.includes('Meta') }
    const event = new KeyboardEvent('keydown', { key: keys.at(-1), bubbles: true, cancelable: true, ...init })
    now().dispatchEvent(event)
    await settle()
    taken = event.defaultPrevented
  }
  return taken
}
export const mouse = (kind: string, el: Element, init: MouseEventInit = {}) => {
  const event = new MouseEvent(kind, { bubbles: true, cancelable: true, ...init })
  el.dispatchEvent(event)
  return event
}
/**
 * 按下滑鼠：沒有擋下來的，瀏覽器會把焦點移到按到的地方（按到不能聚焦的就離開輸入框）。
 * pointerdown 擋掉的，不會再有 mousedown，焦點也不動
 */
export async function press(el: Element, init: MouseEventInit = {}) {
  const down = new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', ...init })
  if (el.dispatchEvent(down) && !mouse('mousedown', el, init).defaultPrevented) {
    const target = el.closest<HTMLElement>('input, button, [tabindex]')
    if (target) target.focus()
    else now().blur()
  }
  await settle()
}
export async function release() {
  mouse('mouseup', document.body)
  await settle()
}
export async function click(el: Element, init: MouseEventInit = {}) {
  await press(el, init)
  await release()
  mouse('click', el, init)
  await settle()
}
export async function drag(from: Element, ...to: [r: number, c: number][]) {
  await press(from)
  for (const [r, c] of to) {
    mouse('mousemove', document.body, { clientX: c * 100, clientY: r * 100 })
    await settle()
  }
}
/** 選一塊：點一格，按著 Shift 點另一格 */
export async function select(from: [r: number, c: number], to: [r: number, c: number]) {
  await click(cell(...from).element)
  await click(cell(...to).element, { shiftKey: true })
}
/** 選一格開始打 */
export async function start(r: number, c: number, formula: string) {
  await click(cell(r, c).element)
  await key(formula[0])
  if (formula.length > 1) await type(now(), formula.slice(1))
}
/** 在公式列從頭打 */
export async function inBar(r: number, c: number, formula: string) {
  await click(cell(r, c).element)
  await click(bar().element)
  bar().element.value = ''
  await type(bar().element, formula)
}
