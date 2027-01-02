import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptTable from '@/components/library/ui/ChptTable.vue'

/** 欄位的 merge：上下相同的格子合併成一格 */

type Row = Record<string, unknown>
const rows: Row[] = [
  { id: 1, line: 'SMT-1', shift: '早班', no: 'WO-1', qty: 1 },
  { id: 2, line: 'SMT-1', shift: '早班', no: 'WO-2', qty: 2 },
  { id: 3, line: 'SMT-1', shift: '晚班', no: 'WO-3', qty: 3 },
  { id: 4, line: 'SMT-2', shift: '晚班', no: 'WO-4', qty: 4 },
  { id: 5, line: 'SMT-2', shift: '晚班', no: 'WO-5', qty: 5 },
  { id: 6, line: 'SMT-2', shift: '早班', no: 'WO-6', qty: 6 },
]
const columns: Row[] = [
  { key: 'line', title: '產線', merge: true },
  { key: 'shift', title: '班別', merge: true },
  { key: 'no', title: '工單' },
]

let clientHeight: PropertyDescriptor | undefined
beforeAll(() => {
  clientHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get(this: HTMLElement) { return this.classList.contains('overflow-y-auto') ? 320 : 0 },
  })
})
afterAll(() => {
  if (clientHeight) Object.defineProperty(HTMLElement.prototype, 'clientHeight', clientHeight)
})

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})
function table(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
  wrapper = mount(ChptTable, { props: { data: rows, columns, defaultPageSize: 20, ...props }, slots, attachTo: document.body } as never) as VueWrapper
  return wrapper
}
/** 每一列畫了哪幾格；跨好幾列的寫成「內容×幾列」 */
const cells = (w: VueWrapper) =>
  w.findAll('tbody > tr.data-row').map((tr) =>
    [...tr.element.querySelectorAll<HTMLTableCellElement>(':scope > td:not(.lead-col)')].map((td) => `${(td.textContent ?? '').trim()}${td.hasAttribute('rowspan') ? `×${td.rowSpan}` : ''}`).join(' ')
  )

describe('ChptTable：合併相同的格子', () => {
  it('上下相同的合併成一格；左邊不一樣的，右邊一樣也分開', () => {
    expect(cells(table())).toEqual(['SMT-1×3 早班×2 WO-1', 'WO-2', '晚班 WO-3', 'SMT-2×3 晚班×2 WO-4', 'WO-5', '早班 WO-6'])
    // 整欄同一個樣子，不會合併到的才有斑馬紋
    expect(wrapper!.findAll('td.is-merging')).toHaveLength(6)
  })

  it('看起來一樣就算一樣（3 和字串的 3），沒有資料的也合併', () => {
    const data = [{ id: 1, line: 3, no: 'a' }, { id: 2, line: '3', no: 'b' }, { id: 3, line: null, no: 'c' }, { id: 4, line: '', no: 'd' }]
    expect(cells(table({ data, columns: [columns[0], columns[2]] }))).toEqual(['3×2 a', 'b', '×2 c', 'd'])
  })

  it('給函式：回傳的一樣才合併', () => {
    const merge = (row: Row) => `${String(row.line)}/${String(row.shift)}`
    expect(cells(table({ columns: [{ ...columns[0], merge }, columns[2]] }))).toEqual(['SMT-1×2 WO-1', 'WO-2', 'SMT-1 WO-3', 'SMT-2×2 WO-4', 'WO-5', 'SMT-2 WO-6'])
  })

  it('照畫面上的欄位順序：左邊那一欄藏起來，右邊就可以一路合併；排序之後重新看', async () => {
    const w = table({ hiddenColumns: ['line'] })
    expect(cells(w)).toEqual(['早班×2 WO-1', 'WO-2', '晚班×3 WO-3', 'WO-4', 'WO-5', '早班 WO-6'])
    await w.setProps({ hiddenColumns: [], data: [rows[0], rows[3], rows[1]] })
    expect(cells(w)).toEqual(['SMT-1 早班 WO-1', 'SMT-2 晚班 WO-4', 'SMT-1 早班 WO-2'])
  })

  it('可以編輯的那幾格不合併：看得出改的是哪一列', () => {
    const editable = (row: Row) => row.line === 'SMT-1'
    const w = table({ columns: [{ ...columns[0], editable }, columns[2]] })
    expect(cells(w)).toEqual(['SMT-1 WO-1', 'SMT-1 WO-2', 'SMT-1 WO-3', 'SMT-2×3 WO-4', 'WO-5', 'WO-6'])
    expect(w.findAll('button[data-edit-cell]')).toHaveLength(3)
  })

  it('中間隔著展開的明細、組名，分開；每一頁各自合併', async () => {
    const w = table({}, { expand: () => '明細' })
    await w.findAll('.expand-toggle')[1].trigger('click')
    expect(cells(w)).toEqual(['SMT-1×2 早班×2 WO-1', 'WO-2', 'SMT-1 晚班 WO-3', 'SMT-2×3 晚班×2 WO-4', 'WO-5', '早班 WO-6'])
    wrapper!.unmount()
    const grouped = table({ groupBy: 'line', columns: columns.slice(1) })
    expect(cells(grouped)).toEqual(['早班×2 WO-1', 'WO-2', '晚班 WO-3', '晚班×2 WO-4', 'WO-5', '早班 WO-6'])
    wrapper!.unmount()
    // 沒有資料的格子不會併進上面、下面的組名
    const blank = table({ groupBy: 'line', columns: [columns[2], columns[1]], data: rows.map((row) => ({ ...row, shift: '' })) })
    expect(cells(blank)).toEqual(['WO-1 ×3', 'WO-2', 'WO-3', 'WO-4 ×3', 'WO-5', 'WO-6'])
    wrapper!.unmount()
    const paged = table({ defaultPageSize: 2 })
    await paged.find('button[aria-label="下一頁"]').trigger('click')
    expect(cells(paged)).toEqual(['SMT-1 晚班 WO-3', 'SMT-2 晚班 WO-4'])
  })

  it('cell 插槽拿到第一列；勾選、欄位顏色照舊，cellProps 寫的 rowspan 優先', () => {
    const w = table(
      { selectable: true, columns: [{ ...columns[0], color: 'info', cellProps: { class: 'mine' } }, { ...columns[2], cellProps: { rowspan: 1 } }] },
      { cell: ({ item, value }: { item: Row; value: unknown }) => `${String(value)}#${String(item.id)}` }
    )
    expect(cells(w).slice(0, 2)).toEqual(['SMT-1#1×3 WO-1#1×1', 'WO-2#2×1'])
    expect(w.find('td.mine').classes()).toEqual(expect.arrayContaining(['is-merging', 'tone-cell-info']))
    expect(w.findAll('tbody input[type="checkbox"]')).toHaveLength(6)
    // 只有真的合併的才另外包一層
    expect(w.findAll('.merged-text').map((el) => el.text())).toEqual(['SMT-1#1', 'SMT-2#4'])
  })

  it('樹狀資料、沒有要合併的欄位：照舊', () => {
    expect(cells(table({ tree: true })).slice(0, 2)).toEqual(['SMT-1 早班 WO-1', 'SMT-1 早班 WO-2'])
    wrapper!.unmount()
    const w = table({ columns: columns.map(({ key, title }) => ({ key, title })) })
    expect(w.findAll('td.is-merging, td[rowspan]')).toHaveLength(0)
  })

  it('虛擬捲動：合併的格子從畫面上第一列開始，不會少也不會多出來', async () => {
    const data = Array.from({ length: 400 }, (_, i) => ({ id: i, line: `L${Math.floor(i / 100)}`, shift: '早班', no: `WO-${i}` }))
    const w = table({ data, virtual: true, rowHeight: 32, overscan: 2 })
    await nextTick()
    const check = () => {
      const spans = w.findAll<HTMLTableCellElement>('tr.data-row > td.is-merging').map((td) => [td.text(), td.element.rowSpan] as const)
      const drawn = w.findAll('tr.data-row').length
      expect(spans.filter(([t]) => t.startsWith('L')).reduce((n, [, span]) => n + span, 0)).toBe(drawn)
      return spans.filter(([t]) => t.startsWith('L')).map(([t]) => t)
    }
    expect(check()).toEqual(['L0'])
    const box = w.find('.overflow-y-auto')
    box.element.scrollTop = 32 * 95
    await box.trigger('scroll')
    await nextTick()
    expect(check()).toEqual(['L0', 'L1'])
    expect(w.find('tr.data-row').text()).toContain('L0')
  })
})
