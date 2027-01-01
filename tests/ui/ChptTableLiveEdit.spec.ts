import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, toRaw } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ChptTable, { type CellChangeEvent, type Column, type DataRow } from '@/components/library/ui/ChptTable.vue'
import { chromeBlur } from '../shared/chromeBlur'

/** 行內編輯到一半資料更新：打到一半的字、焦點都在同一列，不會自己送出去，也不會跑到別筆 */

const columns: Column[] = [
  { key: 'wo', title: '工單' },
  { key: 'qty', title: '數量', editable: true, editor: 'number', sortable: true, validate: (v) => (typeof v === 'number' && v < 0 ? '數量不能小於 0' : true) },
  { key: 'note', title: '備註', editable: true },
]

let w: VueWrapper
beforeEach(() => chromeBlur())
afterEach(() => {
  w?.unmount()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

/** 每次更新都是新的物件 */
const clone = (rows: DataRow[]) => rows.map((r) => ({ ...r }))
function open(rows: DataRow[], props: Record<string, unknown> = {}) {
  let now = rows
  const changes: CellChangeEvent[] = []
  w = mount(ChptTable, { props: { columns, data: rows, ...props, 'onCell-change': (e: CellChangeEvent) => changes.push(e) }, attachTo: document.body })
  const show = async (change: (rows: DataRow[]) => DataRow[]) => {
    now = change(clone(now))
    await w.setProps({ data: now })
    await flushPromises()
  }
  const rowEl = (wo: string) => w.findAll('tbody tr.data-row').find((r) => r.find('td').text() === wo)
  const start = async (wo: string, key = 'qty') => {
    await rowEl(wo)!.findAll('td')[columns.findIndex((c) => c.key === key)].find('button.cell-edit-trigger').trigger('dblclick')
    await flushPromises()
  }
  const input = () => w.find<HTMLInputElement>('[data-cell-editor]')
  /** 不用 setValue：它會多送一個 change，瀏覽器打字時不會 */
  const type = async (text: string) => {
    await input().trigger('keydown', { key: text.at(-1) })
    input().element.value = text
    await input().trigger('input')
  }
  /** 正在編輯的那一列是哪一張工單、打了什麼、焦點在不在 */
  const at = () => (input().exists() ? [input().element.closest('tr')!.querySelector('td')!.textContent!.trim(), input().element.value, document.activeElement === input().element] : null)
  const press = async (key: string) => {
    await input().trigger('keydown', { key })
    await flushPromises()
  }
  return { rows: () => now, changes, show, start, input, type, at, press }
}
const NEW = { id: 99, wo: 'WO-新', qty: 7, note: '' }

describe.each([
  ['有編號', (rows: DataRow[]) => rows],
  ['沒有編號（用內容認）', (rows: DataRow[]) => rows.map(({ id: _, ...row }) => row)],
])('%s', (_, strip) => {
  const base = () => strip([1, 2, 3, 4].map((n) => ({ id: n, wo: `WO-${n}`, qty: n * 10, note: '' })))

  it('內容一樣、前面多一筆、順序變了：還在同一列打，Enter 送出的是現在的那一筆', async () => {
    const m = open(base())
    await m.start('WO-3')
    await m.type('12')
    const el = m.input().element
    await m.show((rows) => rows)
    expect(m.at()).toEqual(['WO-3', '12', true])
    // 輸入框沒有重建：游標、輸入法打到一半的都還在
    expect(m.input().element).toBe(el)
    await m.show((rows) => [...strip([NEW]), ...rows])
    expect(m.at()).toEqual(['WO-3', '12', true])
    await m.show((rows) => [...rows].reverse())
    expect(m.at()).toEqual(['WO-3', '12', true])
    expect(m.input().element).toBe(el)
    expect(m.changes).toEqual([])
    await m.press('Enter')
    expect(m.changes).toHaveLength(1)
    expect(m.changes[0]).toMatchObject({ item: { wo: 'WO-3' }, key: 'qty', value: 12, oldValue: 30, index: 1 })
    expect(toRaw(m.changes[0].item)).toBe(m.rows().find((r) => r.wo === 'WO-3'))
    expect(document.activeElement!.closest('tr')!.querySelector('td')!.textContent!.trim()).toBe('WO-3')
  })

  it('同一列別的欄位、這一格自己被改了：打的字留著；沒動過就離開的不送，不會蓋掉外面剛改的', async () => {
    const m = open(base())
    await m.start('WO-3')
    await m.type('12')
    await m.show((rows) => rows.map((r) => (r.wo === 'WO-3' ? { ...r, note: '急', qty: 31 } : r)))
    expect(m.at()).toEqual(['WO-3', '12', true])
    await m.press('Enter')
    expect(m.changes).toMatchObject([{ value: 12, oldValue: 31, item: { note: '急' } }])
    await m.start('WO-2')
    await m.show((rows) => rows.map((r) => (r.wo === 'WO-2' ? { ...r, qty: 25 } : r)))
    expect(m.at()).toEqual(['WO-2', '20', true])
    await m.input().trigger('blur')
    expect(m.changes).toHaveLength(1)
    expect(m.input().exists()).toBe(false)
  })

  it('那一列不見了：不送出；回來了（先清空再載入的也是）接著打', async () => {
    const m = open(base())
    await m.start('WO-3')
    await m.type('12')
    await m.show((rows) => rows.filter((r) => r.wo !== 'WO-3'))
    expect([m.at(), m.changes]).toEqual([null, []])
    await m.show(() => base())
    expect(m.at()).toEqual(['WO-3', '12', true])
    await m.show(() => [])
    expect(m.at()).toBeNull()
    await m.show(() => [...strip([NEW]), ...base()])
    expect(m.at()).toEqual(['WO-3', '12', true])
    await m.press('Escape')
    expect([m.at(), m.changes]).toEqual([null, []])
    expect(document.activeElement!.closest('tr')!.querySelector('td')!.textContent!.trim()).toBe('WO-3')
  })

  it('照數量排序的：別筆的數字變了、整個重新排，還是同一列', async () => {
    const m = open(base())
    ;(w.vm as unknown as { setSorting: (key: string, order: string) => void }).setSorting('qty', 'asc')
    await flushPromises()
    await m.start('WO-3')
    await m.type('12')
    await m.show((rows) => rows.map((r) => (r.wo === 'WO-3' ? r : { ...r, qty: 100 - Number(r.qty) })))
    expect(w.findAll('tbody tr.data-row td:first-child').map((td) => td.text())).toEqual(['WO-3', 'WO-4', 'WO-2', 'WO-1'])
    expect([m.at(), m.changes]).toEqual([['WO-3', '12', true], []])
  })

  it('被擠到下一頁：正在打字的跟過去；焦點不在上面的留在這一頁', async () => {
    const pages: unknown[] = []
    const m = open(base(), { 'onUpdate:page': (p: unknown) => pages.push(p) })
    await m.start('WO-4')
    await m.type('12')
    const more = (from: number) => strip([0, 1].map((n) => ({ id: from + n, wo: `新-${from + n}`, qty: 1, note: '' })))
    await m.show((rows) => [...more(50), ...rows])
    expect([m.at(), pages, m.changes]).toEqual([['WO-4', '12', true], [2], []])
  })
})

it('用鍵盤以外的方式離開（檢查不過的留著）：更新後還是同一列、訊息還在', async () => {
  const m = open([1, 2, 3].map((n) => ({ id: n, wo: `WO-${n}`, qty: n, note: '' })))
  await m.start('WO-2')
  await m.type('-5')
  await m.input().trigger('blur')
  expect(w.text()).toContain('數量不能小於 0')
  await m.show((rows) => [NEW, ...rows])
  expect(m.at()?.slice(0, 2)).toEqual(['WO-2', '-5'])
  expect(w.text()).toContain('數量不能小於 0')
})

describe('虛擬捲動', () => {
  const VIEW = 320
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('overflow-y-auto') ? VIEW : 0
    })
  })
  const many = () => Array.from({ length: 1000 }, (_, i) => ({ id: i, wo: `WO-${i}`, qty: i, note: '' }))
  async function openVirtual() {
    const m = open(many(), { virtual: true, rowHeight: 32, overscan: 4 })
    await nextTick()
    const box = w.find('.overflow-y-auto').element as HTMLElement
    const scrollTo = async (top: number) => {
      box.scrollTop = top
      await w.find('.overflow-y-auto').trigger('scroll')
      await flushPromises()
    }
    await scrollTo(500 * 32)
    return { ...m, box, scrollTo }
  }

  it('上面多了三十筆、少了二十筆：正在打字的那一列留在原位', async () => {
    const m = await openVirtual()
    await m.start('WO-503')
    await m.type('12')
    await m.show((rows) => [...Array.from({ length: 30 }, (_, i) => ({ id: 5000 + i, wo: `新-${i}`, qty: 0, note: '' })), ...rows])
    expect([m.box.scrollTop, m.at(), m.changes]).toEqual([530 * 32, ['WO-503', '12', true], []])
    await m.show((rows) => rows.slice(50))
    expect([m.box.scrollTop, m.at(), m.changes]).toEqual([480 * 32, ['WO-503', '12', true], []])
  })
  it('自己捲走了：等於離開，送出；檢查不過的留著，捲回來還看得到', async () => {
    const m = await openVirtual()
    await m.start('WO-503')
    await m.type('12')
    await m.scrollTo(100 * 32)
    expect(m.changes).toMatchObject([{ item: { wo: 'WO-503' }, value: 12 }])
    await m.scrollTo(500 * 32)
    await m.start('WO-503')
    await m.type('-1')
    await m.scrollTo(100 * 32)
    expect([m.at(), m.changes.length]).toEqual([null, 1])
    await m.scrollTo(500 * 32)
    expect(m.at()?.slice(0, 2)).toEqual(['WO-503', '-1'])
  })
  it('自己搜尋、排序的從頭看，不跟著原本那幾列', async () => {
    const m = await openVirtual()
    ;(w.vm as unknown as { setSorting: (key: string, order: string) => void }).setSorting('qty', 'desc')
    await flushPromises()
    expect([m.box.scrollTop, w.find('tbody tr.data-row td').text()]).toEqual([0, 'WO-999'])
  })
  it('自己篩選、取消篩選的也從頭看，不跟著正在編輯的那一列跑', async () => {
    const m = await openVirtual()
    await w.setProps({ filters: { qty: { from: 200 } } })
    await flushPromises()
    expect([m.box.scrollTop, w.find('tbody tr.data-row td').text()]).toEqual([0, 'WO-200'])
    await m.start('WO-203')
    await w.setProps({ filters: {} })
    await flushPromises()
    expect([m.box.scrollTop, w.find('tbody tr.data-row td').text()]).toEqual([0, 'WO-0'])
  })
  it('伺服器端篩選：晚一步才回來的資料也從頭看；之後自己更新的才跟著正在編輯的那一列', async () => {
    const m = await openVirtual()
    await w.setProps({ remote: true })
    await m.scrollTo(0)
    await m.start('WO-3')
    await w.setProps({ filters: { qty: { to: 900 } } })
    await flushPromises()
    const behind = (n: number) => (rows: DataRow[]) => [...Array.from({ length: n }, (_, i) => ({ id: 5000 + n * 100 + i, wo: `前-${i}`, qty: 0, note: '' })), ...rows]
    await m.show(behind(50))
    expect(m.box.scrollTop).toBe(0)
    await m.scrollTo(50 * 32)
    await m.show(behind(10))
    expect(m.box.scrollTop).toBe(60 * 32)
  })
})
