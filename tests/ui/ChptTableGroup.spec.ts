import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptTable from '@/components/library/ui/ChptTable.vue'

/** 分組：組名、幾筆、小計，可以收合 */

type Row = Record<string, unknown>
// SMT-2 有 3 筆、SMT-10 有 4 筆、沒有產線的 2 筆
const rows: Row[] = [
  { id: 1, no: 'WO-1', line: 'SMT-10', status: 'done', qty: 10, due: '2026-02-03' },
  { id: 2, no: 'WO-2', line: 'SMT-2', status: 'run', qty: 5, due: '2026-01-09' },
  { id: 3, no: 'WO-3', line: null, status: 'run', qty: 1, due: '2026-02-11' },
  { id: 4, no: 'WO-4', line: 'SMT-10', status: 'hold', qty: 40, due: '2026-01-20' },
  { id: 5, no: 'WO-5', line: 'SMT-2', status: 'done', qty: 15, due: '2026-02-01' },
  { id: 6, no: 'WO-6', line: 'SMT-10', status: 'run', qty: 30, due: '2026-01-02' },
  { id: 7, no: 'WO-7', line: '', status: 'hold', qty: 2, due: '2026-01-30' },
  { id: 8, no: 'WO-8', line: 'SMT-2', status: 'run', qty: 10, due: '2026-02-20' },
  { id: 9, no: 'WO-9', line: 'SMT-10', status: 'run', qty: 20, due: '2026-02-21' },
]
const columns = [
  { key: 'no', title: '工單' },
  { key: 'line', title: '產線', sortable: true },
  { key: 'status', title: '狀態' },
  { key: 'qty', title: '數量', sortable: true, summary: 'sum' },
]

/** jsdom 不做版面：在表格裡捲的那一層當成 320px 高 */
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
  vi.restoreAllMocks()
})
function table(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
  wrapper = mount(ChptTable, { props: { data: rows, columns, groupBy: 'line', defaultPageSize: 20, ...props }, slots, attachTo: document.body } as never) as VueWrapper
  return wrapper
}
const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim()
const heads = (w: VueWrapper) => w.findAll('tbody > tr.group-row')
const toggle = (w: VueWrapper, name: string) => heads(w).find((tr) => tr.attributes('data-group') === name)!.find('[data-group-toggle]')
/** 畫面上由上到下：▾ 是打開的組、▸ 是收合的組，後面接組名，（續）是從前一頁來的；資料列寫工單的號碼 */
const shown = (w: VueWrapper) =>
  w.findAll('tbody > tr.group-row, tbody > tr.data-row').map((tr) => {
    if (!tr.classes('group-row')) return text(tr.element.querySelector('td:not(.lead-col)')).replace('WO-', '')
    const open = tr.find('[data-group-toggle]').attributes('aria-expanded') === 'true'
    return `${open ? '▾' : '▸'}${tr.attributes('data-group')}${text(tr.element).includes('（續）') ? '…' : ''}`
  })
const sums = (w: VueWrapper) => heads(w).map((tr) => text(tr.element.querySelector('td:last-of-type')))
const last = (w: VueWrapper, event: string) => w.emitted(event)?.at(-1)?.[0]
const pages = (w: VueWrapper) => Number(w.find('input[aria-label="目前頁碼"]').attributes('max'))

describe('ChptTable 分組：組名和小計', () => {
  it('同一組的排在一起，組照名稱先後、沒有資料的在最後；寫欄名、組名、幾筆和小計', () => {
    const w = table()
    expect(shown(w)).toEqual(['▾SMT-2', '2', '5', '8', '▾SMT-10', '1', '4', '6', '9', '▾', '3', '7'])
    const label = heads(w)[0].find('th')
    expect(label.attributes()).toMatchObject({ scope: 'row', colspan: '3' })
    expect(heads(w).map((tr) => text(tr.find('[data-group-toggle]').element))).toEqual([
      'chevron_right產線SMT-23 筆', 'chevron_right產線SMT-104 筆', 'chevron_right產線（空白）2 筆',
    ])
    expect(sums(w)).toEqual(['30', '100', '3'])
    expect(text(w.find('tfoot').element)).toContain('133')
  })

  it('小計：平均、自己算的、顯示格式、summary-cell 插槽都照欄位的設定；組名佔到第一個有小計的欄位', () => {
    const w = table({
      columns: [
        columns[0],
        { key: 'qty', title: '平均', summary: 'avg', summaryFormat: (v: unknown) => `平均 ${String(v)}` },
        { key: 'line', title: '產線' },
        { key: 'status', title: '完工', summary: (values: unknown[]) => values.filter((v) => v === 'done').length },
      ],
    }, { 'summary-cell': ({ column, value, rows: list, group }: { column: Row; value: unknown; rows: Row[]; group: unknown }) => `${String(column.title)}=${String(value)}/${list.length}@${String(group)}` })
    expect(heads(w)[0].find('th').attributes('colspan')).toBe('1')
    expect([...heads(w)[1].element.querySelectorAll('td')].map(text)).toEqual(['平均=25/4@SMT-10', '', '完工=1/4@SMT-10'])
    expect(text(w.find('tfoot').element)).toContain('完工=2/9@undefined')
    wrapper!.unmount()
    const plain = table({ columns: [columns[0], { key: 'qty', title: '平均', summary: 'avg', summaryFormat: (v: unknown) => `平均 ${String(v)}` }] })
    expect(sums(plain)).toEqual(['平均 10', '平均 25', '平均 1.5'])
  })

  it('第一欄就有合計的：那一格寫組名', () => {
    const w = table({ columns: [{ ...columns[0], summary: 'count' }, columns[3]] })
    expect([...heads(w)[0].element.children].map((el) => el.tagName)).toEqual(['TH', 'TD'])
    expect(sums(w)).toEqual(['30', '100', '3'])
  })

  it('欄位有給選項：照選項的順序、寫選項的名稱；多出來的接在後面', () => {
    const filterOptions = [{ value: 'run', label: '生產中' }, { value: 'done', label: '完工' }]
    const w = table({ groupBy: 'status', columns: [columns[0], { key: 'status', title: '狀態', filterOptions }] })
    expect(heads(w).map((tr) => text(tr.find('.group-name').element))).toEqual(['生產中', '完工', 'hold'])
    wrapper!.unmount()
    // 編輯用的下拉也算
    const editor = { key: 'status', title: '狀態', editor: 'select', editOptions: [{ value: 'hold', label: '暫停' }, ...filterOptions] }
    expect(heads(table({ groupBy: 'status', columns: [columns[0], editor] })).map((tr) => text(tr.find('.group-name').element))).toEqual(['暫停', '生產中', '完工'])
  })

  it('組的先後跟排序一樣看得懂數字；欄位有指定 sortType 就照它', () => {
    const order = (lines: string[], sortType?: string) => {
      const w = table({ data: lines.map((line, i) => ({ id: i, no: `WO-${i}`, line })), columns: [columns[0], { key: 'line', title: '產線', sortType }] })
      const found = heads(w).map((tr) => tr.attributes('data-group'))
      w.unmount()
      return found
    }
    expect(order(['-5', '3', '-10'])).toEqual(['-10', '-5', '3'])
    expect(order(['-5', '3', '-10'], 'string')).toEqual(['-5', '-10', '3'])
    // 12/20 這種寫法，說了是數字才照前面那個數字
    expect(order(['-5/20', '3/20', '-10/20'], 'number')).toEqual(['-10/20', '-5/20', '3/20'])
  })

  it('給函式：自己決定怎麼分，沒有欄名；那一欄沒有列出來、藏起來都可以', async () => {
    const w = table({ groupBy: (row: Row) => String(row.due).slice(0, 7) })
    expect(shown(w)).toEqual(['▾2026-01', '2', '4', '6', '7', '▾2026-02', '1', '3', '5', '8', '9'])
    expect(w.find('.group-field').exists()).toBe(false)
    await w.setProps({ groupBy: 'line', hiddenColumns: ['line'] })
    expect(text(w.find('.group-field').element)).toBe('產線')
    await w.setProps({ groupBy: 'due' })
    expect(w.find('.group-field').exists()).toBe(false)
    expect(heads(w)).toHaveLength(9)
  })

  it('排序：列在自己那一組裡排；排的是分組的那一欄，就是組換先後，沒有資料的還是在最後', async () => {
    const w = table()
    const sort = (title: string) => w.findAll('thead th[data-leaf]').find((th) => th.text().includes(title))!.trigger('click')
    await sort('數量')
    expect(shown(w)).toEqual(['▾SMT-2', '2', '8', '5', '▾SMT-10', '1', '9', '6', '4', '▾', '3', '7'])
    await sort('產線')
    expect(shown(w).filter((x) => x.startsWith('▾'))).toEqual(['▾SMT-2', '▾SMT-10', '▾'])
    await sort('產線')
    expect(shown(w)).toEqual(['▾SMT-10', '1', '9', '6', '4', '▾SMT-2', '2', '8', '5', '▾', '3', '7'])
  })

  it('篩選：筆數、小計只算符合的，一筆都沒有的組不列出來', async () => {
    const w = table({ filterable: true })
    await w.setProps({ filters: { status: ['run'], qty: { from: 5, to: 30 } } })
    expect(shown(w)).toEqual(['▾SMT-2', '2', '8', '▾SMT-10', '6', '9'])
    expect(sums(w)).toEqual(['15', '50'])
    await w.setProps({ filters: { status: ['none'] } })
    expect(heads(w)).toHaveLength(0)
    expect(w.find('tbody').text()).toContain('沒有符合條件的資料')
  })

  it('group 插槽：自己畫組名那一列，只有箭頭是收合鈕（讀得出組名），放按鈕不會跟著收合', async () => {
    const press = vi.fn()
    const w = table({}, {
      group: ({ value, label, rows: list, column, collapsed }: { value: unknown; label: string; rows: Row[]; column: Row; collapsed: boolean }) =>
        h('button', { class: 'mine', onClick: press }, `${String(column.title)}/${String(value)}/${label}/${list.length}/${String(collapsed)}`),
    })
    expect(w.findAll('.mine').map((el) => el.text())).toEqual(['產線/SMT-2/SMT-2/3/false', '產線/SMT-10/SMT-10/4/false', '產線/null/（空白）/2/false'])
    expect(toggle(w, 'SMT-10').attributes('aria-label')).toBe('SMT-10')
    expect(text(toggle(w, 'SMT-10').element)).toBe('chevron_right')
    await w.find('.mine').trigger('click')
    expect(press).toHaveBeenCalledTimes(1)
    await toggle(w, 'SMT-2').trigger('click')
    expect(shown(w).slice(0, 2)).toEqual(['▸SMT-2', '▾SMT-10'])
    expect(w.find('.mine').text()).toBe('產線/SMT-2/SMT-2/3/true')
  })

  it('沒有分組、樹狀資料：照舊，沒有組名，也沒有全部收合', () => {
    expect(heads(table({ groupBy: undefined }))).toHaveLength(0)
    expect(wrapper!.find('[data-fold-all]').exists()).toBe(false)
    wrapper!.unmount()
    const w = table({ tree: true })
    expect(heads(w)).toHaveLength(0)
    expect(w.find('[data-fold-all]').exists()).toBe(false)
  })
})

describe('ChptTable 分組：收合', () => {
  it('沒綁 collapsedGroups：自己記著；送出的是那一欄原本的值', async () => {
    const w = table({ groupBy: 'qty', data: [{ id: 1, no: 'WO-1', qty: 3 }, { id: 2, no: 'WO-2', qty: '3' }, { id: 3, no: 'WO-3', qty: null }, { id: 4, no: 'WO-4', qty: 20 }] })
    await toggle(w, '3').trigger('click')
    expect(shown(w)).toEqual(['▸3', '▾20', '4', '▾', '3'])
    expect(last(w, 'update:collapsedGroups')).toEqual([3])
    await toggle(w, '').trigger('click')
    expect(last(w, 'update:collapsedGroups')).toEqual([3, null])
    await toggle(w, '3').trigger('click')
    expect(shown(w)).toEqual(['▾3', '1', '2', '▾20', '4', '▸'])
    expect(last(w, 'update:collapsedGroups')).toEqual([null])
  })

  it('有綁的聽外面的：沒收下就不變；已經沒有的組、被篩掉的組留著', async () => {
    const w = table({ collapsedGroups: ['SMT-10', 'DIP-1'], filterable: true })
    expect(shown(w)).toEqual(['▾SMT-2', '2', '5', '8', '▸SMT-10', '▾', '3', '7'])
    await toggle(w, 'SMT-2').trigger('click')
    expect(last(w, 'update:collapsedGroups')).toEqual(['SMT-10', 'DIP-1', 'SMT-2'])
    expect(shown(w)[0]).toBe('▾SMT-2')
    await w.setProps({ collapsedGroups: ['SMT-10', 'DIP-1', 'SMT-2'], filters: { status: ['hold'], line: [null] } })
    expect(shown(w)).toEqual(['▾', '7'])
    await toggle(w, '').trigger('click')
    expect(last(w, 'update:collapsedGroups')).toEqual(['SMT-10', 'DIP-1', 'SMT-2', null])
  })

  it('全部收合、全部展開：字跟著換；篩掉的組也一起收合', async () => {
    const w = table({ filterable: true })
    const all = () => w.find('[data-fold-all]')
    expect(text(all().element)).toBe('unfold_less 全部收合')
    await w.setProps({ filters: { line: ['SMT-2', 'SMT-10'] } })
    await all().trigger('click')
    expect(shown(w)).toEqual(['▸SMT-2', '▸SMT-10'])
    expect(new Set(last(w, 'update:collapsedGroups') as unknown[])).toEqual(new Set(['SMT-10', 'SMT-2', null]))
    expect(text(all().element)).toBe('unfold_more 全部展開')
    // 只打開一組，按鈕又變回全部收合
    await toggle(w, 'SMT-2').trigger('click')
    expect(text(all().element)).toBe('unfold_less 全部收合')
    await w.setProps({ filters: {} })
    expect(shown(w)).toEqual(['▾SMT-2', '2', '5', '8', '▸SMT-10', '▸'])
    await all().trigger('click')
    await all().trigger('click')
    expect(shown(w)).toHaveLength(12)
    expect(last(w, 'update:collapsedGroups')).toEqual([])
  })

  it('一開始全部收合：之後才有的組也是；ref 可以一次打開、收合；沒有工具列時沒有那一顆', async () => {
    const w = table({ defaultCollapseAll: true, data: [], searchable: false, paginated: false })
    expect(w.find('[data-fold-all]').exists()).toBe(false)
    await w.setProps({ searchable: true })
    expect(text(w.find('[data-fold-all]').element)).toContain('全部展開')
    await w.setProps({ data: rows.slice(0, 2) })
    expect(shown(w)).toEqual(['▸SMT-2', '▸SMT-10'])
    await toggle(w, 'SMT-2').trigger('click')
    await w.setProps({ data: rows })
    expect(shown(w)).toEqual(['▾SMT-2', '2', '5', '8', '▸SMT-10', '▸'])
    const api = w.vm as unknown as { expandAllGroups: () => void; collapseAllGroups: () => void }
    api.expandAllGroups()
    await nextTick()
    expect(shown(w)).toHaveLength(12)
    api.collapseAllGroups()
    await nextTick()
    expect(shown(w)).toEqual(['▸SMT-2', '▸SMT-10', '▸'])
  })

  it('還沒有資料：按鈕寫全部收合', () => {
    expect(text(table({ data: [] }).find('[data-fold-all]').element)).toContain('全部收合')
  })

  it('換一欄分組：收合的重新開始；只是每次更新都給新的函式不算', async () => {
    const shut = table({ defaultCollapseAll: true })
    await shut.find('[data-fold-all]').trigger('click')
    await shut.setProps({ groupBy: 'status' })
    expect(shown(shut)).toEqual(['▸done', '▸hold', '▸run'])
    shut.unmount()
    const w = table()
    await w.find('[data-fold-all]').trigger('click')
    await w.setProps({ groupBy: 'status' })
    expect(shown(w).filter((x) => x.startsWith('▸'))).toEqual([])
    await w.setProps({ groupBy: (row: Row) => row.line })
    await toggle(w, 'SMT-2').trigger('click')
    await w.setProps({ groupBy: (row: Row) => row.line })
    expect(shown(w)[0]).toBe('▸SMT-2')
  })

  it('搜尋時先全部打開，找到的都看得到；清掉就回到原本的，中間不送事件', async () => {
    const w = table({ collapsedGroups: ['SMT-2', 'SMT-10'] })
    await w.find('input[type="text"]').setValue('WO-5')
    expect(shown(w)).toEqual(['▾SMT-2', '5'])
    await toggle(w, 'SMT-2').trigger('click')
    expect(shown(w)).toEqual(['▸SMT-2'])
    await w.find('input[type="text"]').setValue('WO-')
    expect(shown(w)).toEqual(['▸SMT-2', '▾SMT-10', '1', '4', '6', '9', '▾', '3', '7'])
    await w.find('input[type="text"]').setValue('')
    expect(shown(w)).toEqual(['▸SMT-2', '▸SMT-10', '▾', '3', '7'])
    expect(w.emitted('update:collapsedGroups')).toBeUndefined()
  })
})

describe('ChptTable 分組：分頁', () => {
  it('打開的組照筆數分頁，接到下一頁時再寫一次組名；收合的組只佔一列，後面的往前補', async () => {
    const w = table({ defaultPageSize: 4 })
    expect(pages(w)).toBe(3)
    expect(shown(w)).toEqual(['▾SMT-2', '2', '5', '8', '▾SMT-10', '1'])
    await w.find('button[aria-label="下一頁"]').trigger('click')
    expect(shown(w)).toEqual(['▾SMT-10…', '4', '6', '9', '▾', '3'])
    // 筆數、小計是整組的，不是這一頁的
    expect(text(heads(w)[0].element)).toContain('4 筆')
    expect(sums(w)[0]).toBe('100')
    await w.find('button[aria-label="上一頁"]').trigger('click')
    await toggle(w, 'SMT-2').trigger('click')
    expect(shown(w)).toEqual(['▸SMT-2', '▾SMT-10', '1', '4', '6'])
    expect(pages(w)).toBe(2)
    expect(w.text()).toContain('共 9 筆')
  })

  it('summaryScope="page"：合計只算這一頁的；收合的組在這一頁，整組都算', async () => {
    const w = table({ defaultPageSize: 4, summaryScope: 'page' })
    const total = () => text(w.find('tfoot td:last-of-type').element)
    expect(total()).toBe('40')
    await toggle(w, 'SMT-2').trigger('click')
    expect(total()).toBe('110')
  })

  it('收合從前一頁接下來的組：同一次更新就換到它那一頁，送 update:page；焦點還在同一組', async () => {
    const w = table({ defaultPageSize: 4 })
    await w.find('button[aria-label="下一頁"]').trigger('click')
    const button = toggle(w, 'SMT-10')
    ;(button.element as HTMLElement).focus()
    await button.trigger('click')
    expect(shown(w)).toEqual(['▾SMT-2', '2', '5', '8', '▸SMT-10'])
    expect(last(w, 'update:page')).toBe(1)
    expect(document.activeElement).toBe(toggle(w, 'SMT-10').element)
    // 就在這一頁的不換
    await toggle(w, 'SMT-2').trigger('click')
    expect(w.emitted('update:page')).toHaveLength(2)
  })

  it.each(['沒綁', '有綁'])('全部收合、展開之後，看的還是剛才最上面那一組（%s collapsedGroups）', async (kind) => {
    const bound = { collapsedGroups: [], 'onUpdate:collapsedGroups': (groups: unknown[]) => void wrapper!.setProps({ collapsedGroups: groups }) }
    const w = table({ defaultPageSize: 2, ...(kind === '有綁' ? bound : {}) })
    for (let i = 0; i < 2; i++) await w.find('button[aria-label="下一頁"]').trigger('click')
    expect(shown(w)).toEqual(['▾SMT-10…', '4', '6'])
    await w.find('[data-fold-all]').trigger('click')
    expect(shown(w)).toEqual(['▸SMT-2', '▸SMT-10'])
    await w.find('button[aria-label="下一頁"]').trigger('click')
    expect(shown(w)).toEqual(['▸'])
    await w.find('[data-fold-all]').trigger('click')
    expect(shown(w)).toEqual(['▾SMT-10…', '9', '▾', '3'])
  })

  it('正在編輯的那一列被擠到別頁：算得出在第幾頁（收合的組只算一列）', async () => {
    const edit = [{ ...columns[0], editable: true }, ...columns.slice(1)]
    const w = table({ defaultPageSize: 3, columns: edit, collapsedGroups: ['SMT-2'] })
    expect(shown(w)).toEqual(['▸SMT-2', '▾SMT-10', '1', '4'])
    await w.findAll('button[data-edit-cell]')[1].trigger('dblclick')
    await nextTick()
    // SMT-10 前面多了三筆：第 4 筆換到第 2 頁
    await w.setProps({ data: [{ id: 21, no: 'WO-21', line: 'SMT-10' }, { id: 22, no: 'WO-22', line: 'SMT-10' }, { id: 23, no: 'WO-23', line: 'SMT-10' }, ...rows] })
    await nextTick()
    expect(last(w, 'update:page')).toBe(2)
    expect(shown(w)).toEqual(['▾SMT-10…', '23', '1', '4'])
    expect(w.find('[data-cell-editor]').exists()).toBe(true)
  })
})

describe('ChptTable 分組：打字打到一半，資料更新了', () => {
  const edit = [{ ...columns[0], editable: true }, ...columns.slice(1)]
  /** 在第 nth 列打字 */
  const type = async (w: VueWrapper, nth: number) => {
    await w.findAll('button[data-edit-cell]')[nth].trigger('dblclick')
    await nextTick()
    await w.find('[data-cell-editor]').setValue('打到一半')
  }
  const moved = (id: number, line: string) => rows.map((row) => (row.id === id ? { ...row, line } : { ...row }))

  it('那一列換到收合的組：打開那一組，字還在、焦點還在', async () => {
    const w = table({ columns: edit })
    await toggle(w, 'SMT-2').trigger('click')
    await type(w, 1)
    await w.setProps({ data: moved(4, 'SMT-2') })
    await nextTick()
    expect(shown(w).slice(0, 6)).toEqual(['▾SMT-2', '2', '4', '5', '8', '▾SMT-10'])
    expect((w.find('[data-cell-editor]').element as HTMLInputElement).value).toBe('打到一半')
    expect(document.activeElement).toBe(w.find('[data-cell-editor]').element)
    expect(last(w, 'update:collapsedGroups')).toEqual([])
    expect(w.emitted('cell-change')).toBeUndefined()
  })

  it('格子還開著、人已經不在那裡打字：組不動', async () => {
    const w = table({ columns: [{ ...edit[0], validate: () => '不行' }, ...edit.slice(1)] })
    await toggle(w, 'SMT-2').trigger('click')
    await type(w, 1)
    ;(w.find('input[type="text"]').element as HTMLElement).focus()
    await nextTick()
    await w.setProps({ data: moved(4, 'SMT-2') })
    expect(shown(w).slice(0, 2)).toEqual(['▸SMT-2', '▾SMT-10'])
    expect(w.find('[data-cell-editor]').exists()).toBe(false)
    // 打開那一組，打到一半的還在
    await toggle(w, 'SMT-2').trigger('click')
    expect((w.find('[data-cell-editor]').element as HTMLInputElement).value).toBe('打到一半')
  })

  it('打開之後不在這一頁：換到它那一頁', async () => {
    const w = table({ columns: edit, defaultPageSize: 2 })
    await toggle(w, 'SMT-2').trigger('click')
    for (let i = 0; i < 2; i++) await w.find('button[aria-label="下一頁"]').trigger('click')
    expect(shown(w)).toEqual(['▾SMT-10…', '9', '▾', '3'])
    await type(w, 0)
    await w.setProps({ data: moved(9, 'SMT-2') })
    await nextTick()
    expect(last(w, 'update:page')).toBe(2)
    expect(shown(w)).toEqual(['▾SMT-2…', '8', '9'])
  })
})

describe('ChptTable 分組：勾選、編輯、展開', () => {
  const head = (w: VueWrapper, name: string) => heads(w).find((tr) => tr.attributes('data-group') === name)!.find('input[type="checkbox"]')
  const state = (w: VueWrapper, name: string) => {
    const el = head(w, name).element as HTMLInputElement
    return el.indeterminate ? 'some' : el.checked ? 'all' : 'none'
  }

  it('組名前面的勾選框勾整組，別頁的也算；勾一部分是半勾；不能勾的不算', async () => {
    const w = table({ selectable: true, defaultPageSize: 4, isRowSelectable: (row: Row) => row.id !== 9 && row.line !== '' && row.line !== null })
    expect(head(w, 'SMT-10').attributes('aria-label')).toBe('選取「SMT-10」整組')
    await head(w, 'SMT-10').setValue(true)
    expect(last(w, 'update:selectedKeys')).toEqual([1, 4, 6])
    expect(state(w, 'SMT-10')).toBe('all')
    await w.findAll('tr.data-row input')[1].setValue(true)
    expect(state(w, 'SMT-2')).toBe('some')
    await head(w, 'SMT-2').setValue(true)
    expect(last(w, 'update:selectedKeys')).toEqual([1, 4, 6, 5, 2, 8])
    await head(w, 'SMT-10').setValue(false)
    expect(last(w, 'update:selectedKeys')).toEqual([5, 2, 8])
    await w.find('button[aria-label="下一頁"]').trigger('click')
    // 一筆都不能勾的停用
    expect(head(w, '').attributes('aria-disabled') ?? head(w, '').attributes('disabled')).toBeDefined()
  })

  it('表頭的全選：這一頁收合起來的組也算；按住 Shift 勾會連中間收合的一起', async () => {
    const w = table({ selectable: true, collapsedGroups: ['SMT-10'], defaultPageSize: 4 })
    expect(shown(w)).toEqual(['▾SMT-2', '2', '5', '8', '▸SMT-10'])
    const page = w.find('thead input[type="checkbox"]')
    await page.setValue(true)
    expect(last(w, 'update:selectedKeys')).toEqual([2, 5, 8, 1, 4, 6, 9])
    await page.setValue(false)
    await w.setProps({ defaultPageSize: 4, collapsedGroups: ['SMT-10'] })
    await w.find('input[aria-label="每頁筆數"]').setValue(20)
    const boxes = w.findAll('tr.data-row input')
    await boxes[2].trigger('click')
    boxes[3].element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: true, detail: 1 }))
    await nextTick()
    expect(last(w, 'update:selectedKeys')).toEqual([8, 1, 4, 6, 9, 3])
  })

  it('單選：組名前面沒有勾選框', () => {
    const w = table({ selectable: 'single' })
    expect(heads(w)[0].find('input').exists()).toBe(false)
    expect(heads(w)[0].findAll('td')).toHaveLength(2)
    expect(w.find('tr.data-row input[type="radio"]').exists()).toBe(true)
  })

  it('點列、編輯送出的是排好之後的第幾筆；在哪一頁都一樣', async () => {
    const edit = [{ ...columns[0], editable: true }, ...columns.slice(1)]
    const w = table({ columns: edit, defaultPageSize: 4, onRowClick: () => {}, collapsedGroups: ['SMT-2'] })
    expect(shown(w)).toEqual(['▸SMT-2', '▾SMT-10', '1', '4', '6'])
    await w.findAll('tr.data-row')[1].trigger('click')
    expect(w.emitted('row-click')!.at(-1)!.slice(0, 2)).toEqual([rows[3], 4])
    await w.find('button[aria-label="下一頁"]').trigger('click')
    expect(shown(w)).toEqual(['▾SMT-10…', '9', '▾', '3', '7'])
    await w.find('button[data-edit-cell]').trigger('dblclick')
    await nextTick()
    await w.find('[data-cell-editor]').setValue('WO-99')
    await w.find('[data-cell-editor]').trigger('keydown', { key: 'Enter' })
    expect(last(w, 'cell-change')).toMatchObject({ item: rows[8], value: 'WO-99', index: 6 })
  })

  it('沒有 rowKey 的資料照第幾筆記：展開的是同一筆，組名不算', async () => {
    const bare = rows.map(({ no, line, qty }) => ({ no, line, qty }))
    const w = table({ data: bare, defaultPageSize: 4 }, { expand: ({ item, index }: { item: Row; index: number }) => `明細 ${String(item.no)} @${index}` })
    await w.findAll('.expand-toggle')[2].trigger('click')
    expect(w.find('tr.expand-row').text()).toBe('明細 WO-8 @2')
    await toggle(w, 'SMT-2').trigger('click')
    expect(w.find('tr.expand-row').exists()).toBe(false)
    await toggle(w, 'SMT-2').trigger('click')
    expect(w.find('tr.expand-row').text()).toBe('明細 WO-8 @2')
    await w.find('button[aria-label="下一頁"]').trigger('click')
    await w.findAll('.expand-toggle')[0].trigger('click')
    expect(w.find('tr.expand-row').text()).toBe('明細 WO-4 @4')
  })
})

describe('ChptTable 分組：固定欄、捲動', () => {
  it('左邊有固定欄：組名只佔固定的那幾欄，一起固定', async () => {
    const w = table({ columns: [{ ...columns[0], fixed: 'start' }, { ...columns[1], fixed: 'start' }, ...columns.slice(2)], selectable: true })
    const label = heads(w)[0].find('th')
    expect(label.attributes('colspan')).toBe('2')
    expect(label.classes('is-fixed')).toBe(true)
    expect(heads(w)[0].findAll('td')).toHaveLength(3)
  })

  it('maxHeight：組名停在表頭下面。收合之後留在原位，捲過頭的拉回那一組', async () => {
    const w = table({ maxHeight: 300 })
    expect(heads(w).every((tr) => tr.classes('is-sticky'))).toBe(true)
    const box = w.find('.overflow-y-auto').element as HTMLElement
    // jsdom 沒有版面：每一列當成 30px 高，表頭 40px
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) {
      return 40 + [...this.parentElement!.children].indexOf(this) * 30
    })
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) { return this.tagName === 'THEAD' ? 40 : 30 })
    await w.setProps({ groupBy: undefined })
    await w.setProps({ groupBy: 'line' })
    // 看到 SMT-10 的中間：它的組名在 40 + 120 - 40 = 120
    box.scrollTop = 200
    await toggle(w, 'SMT-10').trigger('click')
    await nextTick()
    expect(box.scrollTop).toBe(120)
    // 看得到的組：不動
    box.scrollTop = 60
    await toggle(w, 'SMT-10').trigger('click')
    await nextTick()
    expect(box.scrollTop).toBe(60)
    // 全部收合：最上面那一組（SMT-10）放到最上面
    box.scrollTop = 170
    await w.find('[data-fold-all]').trigger('click')
    await nextTick()
    expect(box.scrollTop).toBe(30)
    // 父層聽到收合就重新給一份資料，也認得出是同一組
    await w.find('[data-fold-all]').trigger('click')
    await w.setProps({ 'onUpdate:collapsedGroups': () => void w.setProps({ data: [...rows] }) })
    box.scrollTop = 200
    await toggle(w, 'SMT-10').trigger('click')
    await nextTick()
    expect(box.scrollTop).toBe(120)
  })
})

describe('ChptTable 分組：虛擬捲動', () => {
  const many = Array.from({ length: 600 }, (_, i) => ({ id: i, no: `WO-${i}`, line: `L${Math.floor(i / 200)}`, qty: 1 }))
  const mountBig = async (props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) => {
    const w = table({ data: many, virtual: true, rowHeight: 32, overscan: 2, ...props }, slots)
    await nextTick()
    return w
  }
  const scroller = (w: VueWrapper) => w.find('.overflow-y-auto').element as HTMLElement
  const scrollTo = async (w: VueWrapper, top: number) => {
    scroller(w).scrollTop = top
    await w.find('.overflow-y-auto').trigger('scroll')
    await nextTick()
  }
  const pads = (w: VueWrapper) => w.findAll('tr.virtual-spacer td').map((td) => parseFloat((td.element as HTMLElement).style.height) || 0)

  it('只畫看得到的；捲到一組的中間，那一組的組名也畫，總高度不變', async () => {
    const w = await mountBig()
    expect(shown(w)[0]).toBe('▾L0')
    expect(w.findAll('tr.data-row').length).toBeLessThan(20)
    const total = () => pads(w).reduce((a, b) => a + b, 0) + w.findAll('tr.group-row, tr.data-row').length * 32
    expect(total()).toBe(603 * 32)
    await scrollTo(w, 32 * 300)
    expect(shown(w).slice(0, 2)).toEqual(['▾L1', '296'])
    expect(total()).toBe(603 * 32)
    // 剛好從組名開始畫的不用另外放
    await scrollTo(w, 32 * 203)
    expect(shown(w).slice(0, 2)).toEqual(['▾L1', '200'])
    expect(total()).toBe(603 * 32)
  })

  it('斑馬紋不隨捲動閃：同一列在 DOM 裡的奇偶不變', async () => {
    const w = await mountBig()
    const parity = (no: string) => {
      const tr = w.findAll('tbody > tr.data-row').find((r) => r.text().includes(`WO-${no}L`))!.element
      return [...tr.parentElement!.children].indexOf(tr) % 2
    }
    const seen = new Set<number>()
    for (const top of [296, 297, 298, 299]) {
      await scrollTo(w, 32 * top)
      seen.add(parity('300'))
    }
    // 前面有 300 筆和兩個組名
    expect([...seen]).toEqual([302 % 2])
  })

  it('報讀的列號連組名一起算', async () => {
    const w = await mountBig()
    await scrollTo(w, 32 * 300)
    expect(w.find('table').attributes('aria-rowcount')).toBe(String(1 + 603))
    expect(heads(w)[0].attributes('aria-rowindex')).toBe(String(1 + 201 + 1))
    expect(w.find('tr.data-row').attributes('aria-rowindex')).toBe(String(1 + 298 + 1))
  })

  it('收合捲過頭的組：停在它的組名；scrollToKey 捲到收合的組裡會先打開', async () => {
    const w = await mountBig()
    await scrollTo(w, 32 * 300)
    await toggle(w, 'L1').trigger('click')
    await nextTick()
    expect(scroller(w).scrollTop).toBe(32 * 201)
    const api = w.vm as unknown as { scrollToKey: (key: number) => boolean; scrollToIndex: (i: number) => void; collapseAllGroups: () => void }
    expect(api.scrollToKey(333)).toBe(true)
    await nextTick()
    await nextTick()
    // 上面留一列給組名：L0 201 列、L1 的組名、前面 133 筆
    expect(scroller(w).scrollTop).toBe(32 * (201 + 133))
    expect(shown(w)[0]).toBe('▾L1')
    api.scrollToIndex(0)
    expect(scroller(w).scrollTop).toBe(0)
    api.scrollToIndex(200)
    expect(scroller(w).scrollTop).toBe(32 * 201)
    expect(api.scrollToKey(9999)).toBe(false)
    // 用第幾筆的也一樣先打開
    api.collapseAllGroups()
    await nextTick()
    api.scrollToIndex(405)
    await nextTick()
    expect(shown(w).slice(0, 4)).toEqual(['▸L0', '▸L1', '▾L2', '400'])
    expect(scroller(w).scrollTop).toBe(32 * 7)
  })

  it('外面把上面的組收合起來：看到的還是同樣那幾列', async () => {
    const w = await mountBig({ collapsedGroups: [] })
    await scrollTo(w, 32 * 300)
    const before = shown(w)
    await w.setProps({ collapsedGroups: ['L0'] })
    await nextTick()
    expect(scroller(w).scrollTop).toBe(32 * 100)
    expect(shown(w)).toEqual(before)
  })

  it('綁了 collapsedGroups、外面沒收下：捲不到收合的組就不動', async () => {
    const w = await mountBig({ collapsedGroups: ['L1'] })
    const api = w.vm as unknown as { scrollToIndex: (i: number) => void }
    api.scrollToIndex(333)
    await nextTick()
    await nextTick()
    expect(w.emitted('update:collapsedGroups')).toEqual([[[]]])
    expect(scroller(w).scrollTop).toBe(0)
  })

  it('全部收合：看的還是剛才那一組；沒有列可以捲時不出錯', async () => {
    const lines = Array.from({ length: 400 }, (_, i) => ({ id: i, no: `WO-${i}`, line: `L${String(Math.floor(i / 4)).padStart(2, '0')}`, qty: 1 }))
    const w = await mountBig({ data: lines })
    // 每組 5 列：第 50 組
    await scrollTo(w, 32 * (5 * 50 + 2))
    await w.find('[data-fold-all]').trigger('click')
    await nextTick()
    expect(scroller(w).scrollTop).toBe(32 * 50)
    await w.find('[data-fold-all]').trigger('click')
    await nextTick()
    expect(scroller(w).scrollTop).toBe(32 * 5 * 50)
    await w.setProps({ data: [] })
    const api = w.vm as unknown as { scrollToIndex: (i: number) => void; collapseAllGroups: () => void }
    expect(() => { api.scrollToIndex(3); api.collapseAllGroups() }).not.toThrow()
  })

  it('展開的明細：沒有 rowKey 也算對高度', async () => {
    const bare = many.map(({ no, line }) => ({ no, line }))
    const w = await mountBig({ data: bare }, { expand: () => '明細' })
    await w.findAll('.expand-toggle')[1].trigger('click')
    await nextTick()
    const api = w.vm as unknown as { scrollToIndex: (i: number) => void }
    // 第 2 筆前面：組名、0、1 和 1 的明細（還沒量到，估 120）；上面留一列給組名
    api.scrollToIndex(2)
    expect(scroller(w).scrollTop).toBe(32 * 3 + 120 - 32)
  })
})

describe('ChptTable 分組：伺服器端', () => {
  it('照伺服器給的順序，同一組可以分好幾段；不寫筆數、小計（手上只有這一頁）', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const w = table({ remote: true, total: 300, selectable: true, defaultPageSize: 4, data: [rows[0], rows[3], rows[1], rows[5]] })
    expect(shown(w)).toEqual(['▾SMT-10', '1', '4', '▾SMT-2', '2', '▾SMT-10', '6'])
    expect(heads(w).map((tr) => text(tr.find('[data-group-toggle]').element))).toEqual(['chevron_right產線SMT-10', 'chevron_right產線SMT-2', 'chevron_right產線SMT-10'])
    expect(heads(w)[0].find('th').attributes('colspan')).toBe('4')
    expect(pages(w)).toBe(75)
    // 兩段同名的一起收合
    await toggle(w, 'SMT-10').trigger('click')
    expect(shown(w)).toEqual(['▸SMT-10', '▾SMT-2', '2', '▸SMT-10'])
    expect(w.emitted('update:page')).toBeUndefined()
    expect(pages(w)).toBe(75)
    await w.find('thead input[type="checkbox"]').setValue(true)
    expect(last(w, 'update:selectedKeys')).toEqual([1, 4, 2, 6])
    expect(warn).not.toHaveBeenCalled()
  })

  it('有固定欄也一樣不寫小計', () => {
    const w = table({ remote: true, total: 300, data: rows.slice(0, 2), columns: [{ ...columns[0], fixed: 'start' }, ...columns.slice(1)] })
    expect(heads(w)[0].find('th').attributes('colspan')).toBe('1')
    expect(sums(w)).toEqual(['', ''])
  })

  it('第 2 頁：沒有 rowKey 的照全部的第幾筆記；收合不會換頁', async () => {
    const bare = [rows[0], rows[3], rows[1], rows[5]].map(({ no, line }) => ({ no, line }))
    const w = table({ remote: true, total: 300, selectable: true, defaultPageSize: 4, data: bare, onRowClick: () => {} })
    await w.find('button[aria-label="下一頁"]').trigger('click')
    await w.findAll('tr.data-row')[2].trigger('click')
    expect(w.emitted('row-click')!.at(-1)!.slice(0, 2)).toEqual([bare[2], 6])
    await heads(w)[0].find('input').setValue(true)
    expect(last(w, 'update:selectedKeys')).toEqual(['__row_4', '__row_5'])
    await heads(w)[2].find('input').setValue(true)
    expect(last(w, 'update:selectedKeys')).toEqual(['__row_4', '__row_5', '__row_7'])
    await toggle(w, 'SMT-2').trigger('click')
    await w.find('[data-fold-all]').trigger('click')
    expect(shown(w)).toEqual(['▸SMT-10', '▸SMT-2', '▸SMT-10'])
    expect(w.emitted('update:page')).toEqual([[2]])
  })
})
