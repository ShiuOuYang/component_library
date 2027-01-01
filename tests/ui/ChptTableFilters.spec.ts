import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, reactive, ref } from 'vue'
import { mount, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import ChptTable from '@/components/library/ui/ChptTable.vue'

/** 欄名旁的篩選：打開什麼、勾了打了之後剩哪幾列、上方列出的條件 */

const rows = [
  { id: 1, no: 'WO-001', line: 'SMT-10', qty: 1200, due: '2026/2/1', done: true },
  { id: 2, no: 'WO-002', line: 'SMT-2', qty: 80, due: '2026/10/1', done: false },
  { id: 3, no: 'WO-003', line: 'SMT-2', qty: 300, due: '2026/2/3', done: false },
  { id: 4, no: 'WO-004', line: null, qty: 950, due: null, done: true },
  { id: 5, no: 'WO-005', line: 'DIP-1', qty: 45, due: '2025/12/31', done: false },
  { id: 6, no: 'WO-006', line: 'SMT-2', qty: 300, due: '2026/2/3', done: true },
]
const columns = [
  { key: 'no', title: '工單', filterable: 'text' },
  { key: 'line', title: '產線' },
  { key: 'qty', title: '數量', summary: 'sum' },
  { key: 'due', title: '交期' },
  { key: 'done', title: '完成', filterable: false },
]

let wrapper: VueWrapper | null = null
beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {}))
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function table(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
  wrapper = mount(ChptTable, { props: { columns, data: rows, rowKey: 'id', filterable: true, defaultPageSize: 50, ...props }, slots, attachTo: document.body } as never) as VueWrapper
  return wrapper
}
type W = VueWrapper
const text = (w: DOMWrapper<Element>) => w.text().replace(/\s+/g, ' ')
const ids = (w: W) => w.findAll('tbody tr.data-row').map((tr) => tr.findAll('td').map((td) => td.text()).find((t) => /^WO-\d+$/.test(t)))
const funnel = (w: W, title: string) => w.findAll('[data-filter-toggle]').find((b) => b.attributes('aria-label')!.startsWith(`篩選「${title}」`))!
const panel = (w: W) => w.find('[data-filter-panel]')
async function open(w: W, title: string): Promise<DOMWrapper<Element>> {
  await funnel(w, title).trigger('click')
  await nextTick()
  return panel(w)
}
/** 清單裡的每一項：名稱、筆數 */
const choices = (w: W) => w.findAll('[data-filter-panel] li').map((li) => li.findAll('span').map((s) => s.text()))
const choice = (w: W, name: string) => w.findAll('[data-filter-panel] li').find((li) => li.find('span').text() === name)!.find<HTMLInputElement>('input')
async function check(w: W, name: string) {
  const box = choice(w, name)
  await box.setValue(!box.element.checked)
}
const checked = (w: W) => w.findAll('[data-filter-panel] li').filter((li) => li.find<HTMLInputElement>('input').element.checked).map((li) => li.find('span').text())
const edge = (w: W, side: 'from' | 'to') => w.find<HTMLInputElement>(`[data-filter-edge="${side}"]`)
/** 打字（邊打邊送）、打完離開 */
async function type(input: DOMWrapper<HTMLInputElement>, value: string, done = true) {
  input.element.value = value
  await input.trigger('input')
  if (done) await input.trigger('change')
}
const total = (w: W) => w.find('[data-filter-total]').text()
const chips = (w: W) => w.findAll('[data-active-filter]').map((li) => text(li).replace(/ ?close$/, ''))
const last = (w: W, event: string) => w.emitted(event)?.at(-1)?.[0]

describe('ChptTable 篩選：哪些欄位有', () => {
  it('沒開的時候沒有篩選鈕，也沒有多一排', () => {
    const w = table({ filterable: false, columns: columns.map(({ key, title }) => ({ key, title })) })
    expect(w.findAll('[data-filter-toggle]')).toHaveLength(0)
    expect(w.find('[data-table-filters]').exists()).toBe(false)
  })

  it('整張表打開；欄位自己關掉的、沒有 key 的、群組欄沒有', () => {
    const w = table({ columns: [{ title: '基本', children: columns.slice(0, 2) }, ...columns.slice(2), { title: '動作' }] })
    expect(w.findAll('[data-filter-toggle]').map((b) => b.attributes('aria-label')).sort()).toEqual(['篩選「交期」', '篩選「工單」', '篩選「數量」', '篩選「產線」'])
  })

  it('只有某一欄要：不用整張表打開', () => {
    const w = table({ filterable: false, columns: [{ key: 'no', title: '工單' }, { key: 'line', title: '產線', filterable: true }] })
    expect(w.findAll('[data-filter-toggle]')).toHaveLength(1)
  })

  it('欄名不會連篩選鈕一起唸；點篩選鈕、面板裡面不會順便排序', async () => {
    const w = table()
    expect(w.findAll('thead th').map((th) => th.attributes('aria-label'))).toEqual(['工單', '產線', '數量', '交期', undefined])
    await open(w, '產線')
    await panel(w).trigger('click')
    await check(w, 'SMT-2')
    expect(w.emitted('update:sortColumns')).toBeUndefined()
    expect(w.findAll('th[aria-sort="ascending"]')).toHaveLength(0)
  })
})

describe('ChptTable 篩選：勾選清單', () => {
  it('列出每一個值和筆數：裡面的數字照大小，沒有資料的在最後', async () => {
    const w = table()
    await open(w, '產線')
    expect(choices(w)).toEqual([['DIP-1', '1'], ['SMT-2', '3'], ['SMT-10', '1'], ['（空白）', '1']])
    expect(checked(w)).toEqual([])
    expect(total(w)).toBe('符合 6 筆')
  })

  it('勾了馬上篩；再勾一項兩種都看得到；取消最後一項等於沒有篩選', async () => {
    const w = table()
    await open(w, '產線')
    await check(w, 'SMT-2')
    expect(ids(w)).toEqual(['WO-002', 'WO-003', 'WO-006'])
    expect(total(w)).toBe('符合 3 筆')
    expect(last(w, 'update:filters')).toEqual({ line: ['SMT-2'] })
    expect(last(w, 'change')).toMatchObject({ reason: 'filter', page: 1, filters: { line: ['SMT-2'] } })
    await check(w, '（空白）')
    expect(ids(w)).toEqual(['WO-002', 'WO-003', 'WO-004', 'WO-006'])
    expect(last(w, 'update:filters')).toEqual({ line: ['SMT-2', null] })
    await check(w, '（空白）')
    await check(w, 'SMT-2')
    expect(last(w, 'update:filters')).toEqual({})
    expect(ids(w)).toHaveLength(6)
  })

  it('全選：全部勾著跟沒有篩選一樣；從全選拿掉一項，看其他的', async () => {
    const w = table()
    await open(w, '產線')
    const all = w.find<HTMLInputElement>('[data-filter-all]')
    await all.setValue(true)
    expect(checked(w)).toEqual(['DIP-1', 'SMT-2', 'SMT-10', '（空白）'])
    expect(last(w, 'update:filters')).toEqual({})
    await check(w, 'SMT-2')
    expect(last(w, 'update:filters')).toEqual({ line: ['DIP-1', 'SMT-10', null] })
    expect(all.element.checked).toBe(false)
    expect(all.element.indeterminate).toBe(true)
    await all.setValue(true)
    expect(all.element.checked).toBe(true)
    await all.setValue(false)
    expect(checked(w)).toEqual([])
    expect(ids(w)).toHaveLength(6)
  })

  it('全部勾著時外面換了條件：勾著的跟著換，清除之後一項都沒勾', async () => {
    const w = table()
    await open(w, '產線')
    await w.find('[data-filter-all]').setValue(true)
    expect(checked(w)).toHaveLength(choices(w).length)
    await w.setProps({ filters: { line: ['DIP-1'] } })
    expect(checked(w)).toEqual(['DIP-1'])
    await w.find('[data-filter-clear]').trigger('click')
    expect(checked(w)).toEqual([])
  })

  it('一項一項勾到全部，也等於沒有篩選', async () => {
    const w = table()
    await open(w, '產線')
    for (const name of ['DIP-1', 'SMT-2', 'SMT-10', '（空白）']) await check(w, name)
    expect(last(w, 'update:filters')).toEqual({})
    expect(w.find<HTMLInputElement>('[data-filter-all]').element.checked).toBe(true)
  })

  it('別欄篩過、搜尋過的，清單裡只剩看得到的；自己這一欄篩的不算', async () => {
    const w = table({ filters: { qty: { from: 300 }, line: ['SMT-2'] } })
    await open(w, '產線')
    expect(choices(w)).toEqual([['SMT-2', '2'], ['SMT-10', '1'], ['（空白）', '1']])
    await w.find('input[type="text"]').setValue('WO-001')
    expect(choices(w).map(([name, n]) => `${name} ${n}`)).toEqual(['SMT-2 0', 'SMT-10 1', '（空白） 0'])
  })

  it('開著的時候資料更新：多出來的接在後面、沒有了的留著，正要勾的那一項不會移走', async () => {
    const w = table()
    await open(w, '產線')
    await w.setProps({ data: [{ id: 9, no: 'WO-009', line: 'AOI-1', qty: 1, due: null, done: false }, ...rows.filter((r) => r.line !== 'DIP-1')] })
    expect(choices(w)).toEqual([['DIP-1', '0'], ['SMT-2', '3'], ['SMT-10', '1'], ['（空白）', '1'], ['AOI-1', '1']])
  })

  it('filterOptions：照它的順序和名稱，資料裡沒有的也列；上方的條件也用這個名稱', async () => {
    const filterOptions = [{ value: 'SMT-2', label: '二線' }, { value: 'SMT-3', label: '三線' }]
    const w = table({ columns: [{ key: 'no', title: '工單' }, { key: 'line', title: '產線', filterOptions }] })
    await open(w, '產線')
    expect(choices(w).map((c) => c.join(' '))).toEqual(['二線 3', '三線 0', 'DIP-1 1', 'SMT-10 1', '（空白） 1'])
    await check(w, '二線')
    await check(w, '（空白）')
    expect(last(w, 'update:filters')).toEqual({ line: ['SMT-2', null] })
    await w.find('[data-filter-panel]').trigger('keydown', { key: 'Enter' })
    await settled()
    expect(chips(w)).toEqual(['產線：二線、（空白）'])
  })

  it('下拉編輯的欄位，用 editOptions 的名稱', async () => {
    const editOptions = [{ value: 'SMT-2', label: '二線' }, { value: 'DIP-1', label: '插件' }]
    const w = table({ columns: [{ key: 'line', title: '產線', editable: true, editor: 'select', editOptions }] })
    await open(w, '產線')
    expect(choices(w).slice(0, 2)).toEqual([['二線', '3'], ['插件', '1']])
  })

  it('true、false 也勾得到', async () => {
    const w = table({ columns: [{ key: 'no', title: '工單' }, { key: 'done', title: '完成', filterOptions: [{ value: true, label: '是' }, { value: false, label: '否' }] }] })
    await open(w, '完成')
    await check(w, '否')
    expect(ids(w)).toEqual(['WO-002', 'WO-003', 'WO-005'])
    expect(last(w, 'update:filters')).toEqual({ done: [false] })
  })
})

describe('ChptTable 篩選：選項很多的清單', () => {
  const many = Array.from({ length: 30 }, (_, i) => ({ id: i, no: `WO-${100 + i}`, owner: `作業員${i + 1}` }))
  const manyColumns = [{ key: 'no', title: '工單' }, { key: 'owner', title: '負責人' }]
  const openMany = async () => {
    const w = table({ data: many, columns: manyColumns })
    await open(w, '負責人')
    return w
  }
  const search = (w: W) => w.find<HTMLInputElement>('[data-filter-search]')

  it('超過 8 項才有搜尋框；找到的按一下只看它們，面板收起來', async () => {
    for (const [n, has] of [[8, false], [9, true]] as const) {
      const few = table({ data: many.slice(0, n), columns: manyColumns })
      await open(few, '負責人')
      expect([choices(few).length, search(few).exists()]).toEqual([n, has])
      few.unmount()
    }
    const w = await openMany()
    await search(w).setValue('作業員2')
    expect(choices(w).map((c) => c[0])).toEqual(['作業員2', ...Array.from({ length: 10 }, (_, i) => `作業員${20 + i}`)])
    expect(w.find('[data-filter-all]').exists()).toBe(false)
    await w.find('[data-filter-found]').trigger('click')
    await settled()
    expect(panel(w).exists()).toBe(false)
    expect(ids(w)).toHaveLength(11)
    expect(chips(w)).toEqual(['負責人：11 項'])
  })

  it('搜尋框按 Enter 一樣；輸入法選字的 Enter 不算；找不到的按了沒事', async () => {
    const w = await openMany()
    await search(w).setValue('作業員3')
    await search(w).trigger('keydown', { key: 'Enter', isComposing: true })
    expect(w.emitted('update:filters')).toBeUndefined()
    await search(w).setValue('找不到')
    expect(w.find('[data-filter-panel] ul').text()).toBe('找不到符合的項目')
    await search(w).trigger('keydown', { key: 'Enter' })
    expect(panel(w).exists()).toBe(true)
    await search(w).setValue('作業員3')
    await search(w).trigger('keydown', { key: 'Enter' })
    await settled()
    expect(last(w, 'update:filters')).toEqual({ owner: ['作業員3', '作業員30'] })
    expect(panel(w).exists()).toBe(false)
  })

  it('搜尋時勾的是加進去，原本勾的還在', async () => {
    const w = await openMany()
    await check(w, '作業員1')
    await search(w).setValue('25')
    await check(w, '作業員25')
    expect(last(w, 'update:filters')).toEqual({ owner: ['作業員1', '作業員25'] })
  })

  it('↑ ↓ 在選項之間移動、Home End 到頭尾，Tab 只停一項；第一項再往上回到搜尋框', async () => {
    const w = await openMany()
    await nextTick()
    expect(document.activeElement).toBe(search(w).element)
    const key = async (k: string) => {
      await new Promise((done) => {
        document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }))
        void nextTick(() => nextTick(() => done(null)))
      })
    }
    const at = () => document.activeElement?.closest('li')?.querySelector('span')?.textContent
    await key('ArrowDown')
    expect(at()).toBe('作業員1')
    await key('ArrowDown')
    await key('ArrowDown')
    expect(at()).toBe('作業員3')
    expect(w.findAll('[data-filter-panel] li input').filter((i) => i.attributes('tabindex') === '0')).toHaveLength(1)
    await key('End')
    expect(at()).toBe('作業員30')
    await key('ArrowDown')
    expect(at()).toBe('作業員30')
    await key('Home')
    expect(at()).toBe('作業員1')
    await key('ArrowUp')
    expect(document.activeElement).toBe(search(w).element)
  })

  it('輸入法選字的 ↓、瀏覽器的快捷鍵不攔', async () => {
    const w = await openMany()
    await nextTick()
    const press = async (init: KeyboardEventInit) => {
      const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
      document.activeElement!.dispatchEvent(event)
      await nextTick()
      await nextTick()
      return event.defaultPrevented
    }
    expect(await press({ key: 'ArrowDown', isComposing: true })).toBe(false)
    expect(await press({ key: 'ArrowDown', altKey: true })).toBe(false)
    expect(document.activeElement).toBe(search(w).element)
    expect(await press({ key: 'ArrowDown' })).toBe(true)
    const first = document.activeElement
    expect(await press({ key: 'End', ctrlKey: true })).toBe(false)
    expect(document.activeElement).toBe(first)
  })

  it('搜尋之後 Tab 停在找到的第一項；清除時搜尋的字也清掉', async () => {
    const w = await openMany()
    await w.findAll('[data-filter-choice]')[29].trigger('focus')
    await search(w).setValue('作業員2')
    expect(w.findAll('[data-filter-choice]').map((i) => i.attributes('tabindex')).indexOf('0')).toBe(0)
    await w.findAll('[data-filter-choice]')[0].setValue(true)
    await w.find('[data-filter-clear]').trigger('click')
    expect(search(w).element.value).toBe('')
    expect(checked(w)).toEqual([])
  })
})

/** 收起來之後，欄寬、上方的條件下一輪才恢復（見 useHeldLayout） */
async function settled() {
  await nextTick()
  await new Promise((done) => setTimeout(done))
  await nextTick()
}

describe('ChptTable 篩選：數字的範圍', () => {
  it('頭尾都算，只填一邊也可以；看得到現有的資料從哪裡到哪裡', async () => {
    const w = table()
    await open(w, '數量')
    expect(text(panel(w))).toContain('現有資料：45 ～ 1200')
    await type(edge(w, 'from'), '300')
    expect(ids(w)).toEqual(['WO-001', 'WO-003', 'WO-004', 'WO-006'])
    await type(edge(w, 'to'), '950')
    expect(last(w, 'update:filters')).toEqual({ qty: { from: 300, to: 950 } })
    expect(ids(w)).toEqual(['WO-003', 'WO-004', 'WO-006'])
    await type(edge(w, 'from'), '')
    expect(last(w, 'update:filters')).toEqual({ qty: { to: 950 } })
    await type(edge(w, 'to'), '')
    expect(last(w, 'update:filters')).toEqual({})
  })

  it('千分位、全形數字看得懂；正在打的字不會被改掉', async () => {
    const w = table()
    await open(w, '數量')
    await type(edge(w, 'from'), '１，０００', false)
    expect(last(w, 'update:filters')).toEqual({ qty: { from: 1000 } })
    expect(edge(w, 'from').element.value).toBe('１，０００')
  })

  it('看不懂的：離開才提醒，改好就不提醒；不會拿去篩', async () => {
    const w = table()
    await open(w, '數量')
    await type(edge(w, 'from'), 'a', false)
    expect(w.find('[data-filter-panel] [role="alert"]').exists()).toBe(false)
    await edge(w, 'from').trigger('change')
    expect(w.find('[data-filter-panel] [role="alert"]').text()).toBe('請輸入數字')
    expect(edge(w, 'from').attributes('aria-invalid')).toBe('true')
    expect(w.find(`#${CSS.escape(edge(w, 'from').attributes('aria-describedby')!)}`).text()).toBe('請輸入數字')
    expect(ids(w)).toHaveLength(6)
    await edge(w, 'from').trigger('keydown', { key: 'Enter' })
    expect(panel(w).exists()).toBe(true)
    await type(edge(w, 'from'), '100', false)
    expect(w.find('[data-filter-panel] [role="alert"]').exists()).toBe(false)
    expect(ids(w)).toHaveLength(4)
  })

  it('最大那一格打錯也提醒；離開時內容沒變，不會再送一次', async () => {
    const w = table()
    await open(w, '數量')
    await type(edge(w, 'to'), 'b')
    expect(w.find('[data-filter-panel] [role="alert"]').text()).toBe('請輸入數字')
    expect([edge(w, 'from'), edge(w, 'to')].map((input) => input.attributes('aria-invalid'))).toEqual([undefined, 'true'])
    await type(edge(w, 'to'), '100', false)
    await edge(w, 'to').trigger('change')
    expect(w.emitted('update:filters')).toEqual([[{ qty: { to: 100 } }]])
  })

  it('最小比最大還大：打完才換過來', async () => {
    const w = table()
    await open(w, '數量')
    await type(edge(w, 'from'), '900')
    await type(edge(w, 'to'), '3', false)
    expect(last(w, 'update:filters')).toEqual({ qty: { from: 900 } })
    await type(edge(w, 'to'), '300')
    expect(last(w, 'update:filters')).toEqual({ qty: { from: 300, to: 900 } })
    expect([edge(w, 'from').element.value, edge(w, 'to').element.value]).toEqual(['300', '900'])
  })

  it('欄位指定是文字的數字欄，用勾選的', async () => {
    const w = table({ columns: [{ key: 'qty', title: '數量', sortType: 'string' }] })
    await open(w, '數量')
    expect(choices(w).map((c) => c[0])).toEqual(['45', '80', '300', '950', '1200'])
  })

  it("filterable: 'list' 讓數字欄用勾選的，'range' 讓文字欄填範圍", async () => {
    const w = table({ columns: [{ key: 'qty', title: '數量', filterable: 'list' }, { key: 'line', title: '產線', filterable: 'range' }] })
    await open(w, '數量')
    expect(choices(w).map((c) => c[0])).toEqual(['45', '80', '300', '950', '1200'])
    await funnel(w, '數量').trigger('click')
    await open(w, '產線')
    expect(edge(w, 'from').exists()).toBe(true)
  })
})

describe('ChptTable 篩選：日期的範圍', () => {
  it('從哪天到哪天，到那一天整天都算；現有的資料只寫到天', async () => {
    const data = [{ id: 1, no: 'WO-001', due: '2026-02-01T08:30:00' }, { id: 2, no: 'WO-002', due: '2026-02-03T17:45:00' }, { id: 3, no: 'WO-003', due: '2026-02-04T00:00:00' }]
    const w = table({ data })
    await open(w, '交期')
    expect(edge(w, 'from').attributes('type')).toBe('date')
    expect(text(panel(w))).toContain('現有資料：2026-02-01 ～ 2026-02-04')
    await type(edge(w, 'from'), '2026-02-01')
    await type(edge(w, 'to'), '2026-02-03')
    expect(ids(w)).toEqual(['WO-001', 'WO-002'])
    expect(last(w, 'update:filters')).toEqual({ due: { from: '2026-02-01', to: '2026-02-03' } })
  })

  it('年份還沒打完（0002、0202）先不篩；刪掉一段的時候也不算取消', async () => {
    const w = table({ filters: { due: { from: '2026-02-01' } } })
    await open(w, '交期')
    await type(edge(w, 'from'), '0202-02-01', false)
    expect(w.emitted('update:filters')).toBeUndefined()
    Object.defineProperty(edge(w, 'from').element, 'validity', { value: { badInput: true }, configurable: true })
    await type(edge(w, 'from'), '', false)
    expect(w.emitted('update:filters')).toBeUndefined()
  })

  it('外面給的寫法不一樣，日期欄也填得上', async () => {
    const w = table({ filters: { due: { from: '2026/2/1', to: '2026-02-03 12:00' } } })
    await open(w, '交期')
    expect([edge(w, 'from').element.value, edge(w, 'to').element.value]).toEqual(['2026-02-01', '2026-02-03'])
  })

  it('只看空白的：再按一次取消', async () => {
    const w = table()
    await open(w, '交期')
    const blank = w.find<HTMLInputElement>('[data-filter-blank]')
    expect(text(w.find('[data-filter-panel] label:has([data-filter-blank])'))).toBe('只看空白的1')
    await blank.setValue(true)
    expect(ids(w)).toEqual(['WO-004'])
    expect(last(w, 'update:filters')).toEqual({ due: [null] })
    await blank.setValue(false)
    expect(last(w, 'update:filters')).toEqual({})
  })

  it('沒有空白的資料時不列出來；正在只看空白的時候留著，才取消得掉', async () => {
    const w = table()
    await open(w, '數量')
    expect(w.find('[data-filter-blank]').exists()).toBe(false)
    await w.setProps({ filters: { qty: [null] } })
    expect(ids(w)).toEqual([])
    const blank = w.find<HTMLInputElement>('[data-filter-blank]')
    expect(blank.element.checked).toBe(true)
    await blank.setValue(false)
    expect(ids(w)).toHaveLength(6)
  })
})

describe('ChptTable 篩選：包含的字', () => {
  it('邊打邊篩，不分大小寫；Enter 收起來，不會送出外面的表單', async () => {
    const submitted = vi.fn()
    const Form = { setup: () => () => h('form', { onSubmit: (e: Event) => { e.preventDefault(); submitted() } }, h(ChptTable, { columns, data: rows, rowKey: 'id', filterable: true, defaultPageSize: 50 } as never)) }
    const w = (wrapper = mount(Form, { attachTo: document.body }) as VueWrapper)
    await open(w, '工單')
    const input = w.find<HTMLInputElement>('[data-filter-text]')
    await type(input, 'wo-00', false)
    expect(ids(w)).toHaveLength(6)
    await type(input, '-002 ', false)
    expect(ids(w)).toEqual(['WO-002'])
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    input.element.dispatchEvent(enter)
    await settled()
    expect(enter.defaultPrevented).toBe(true)
    expect(submitted).not.toHaveBeenCalled()
    expect(panel(w).exists()).toBe(false)
    expect(document.activeElement).toBe(funnel(w, '工單').element)
    expect(chips(w)).toEqual(['工單：包含「-002」'])
  })
})

describe('ChptTable 篩選：打開、收起來、清除', () => {
  it('↓ 打開，停在第一個輸入框；Esc 收起來，焦點回到按鈕', async () => {
    const w = table()
    ;(funnel(w, '數量').element as HTMLElement).focus()
    await funnel(w, '數量').trigger('keydown', { key: 'ArrowDown', ctrlKey: true })
    expect(panel(w).exists()).toBe(false)
    await funnel(w, '數量').trigger('keydown', { key: 'ArrowDown' })
    await nextTick()
    await nextTick()
    expect(document.activeElement).toBe(edge(w, 'from').element)
    await edge(w, 'from').trigger('keydown', { key: 'Escape' })
    await settled()
    expect(panel(w).exists()).toBe(false)
    expect(document.activeElement).toBe(funnel(w, '數量').element)
  })

  it('用手指打開的不搶焦點：螢幕鍵盤不會跳出來', async () => {
    const w = table()
    const button = funnel(w, '數量')
    button.element.dispatchEvent(Object.assign(new MouseEvent('pointerdown', { bubbles: true }), { pointerType: 'touch' }))
    await open(w, '數量')
    await nextTick()
    expect(document.activeElement).not.toBe(edge(w, 'from').element)
    // 接著改用鍵盤打開的，照樣停在輸入框
    await funnel(w, '數量').trigger('click')
    await funnel(w, '數量').trigger('keydown', { key: 'Enter' })
    await open(w, '數量')
    await nextTick()
    expect(document.activeElement).toBe(edge(w, 'from').element)
  })

  it('有負數的欄位，iPhone 的鍵盤打得出負號', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)')
    const w = table({ data: [{ id: 1, no: 'WO-001', qty: '-3' }, { id: 2, no: 'WO-002', qty: '5' }] })
    await open(w, '數量')
    await nextTick()
    expect(edge(w, 'from').attributes('inputmode')).toBe('text')
  })

  it('面板裡的清除：沒有篩選時不能按；按了條件、打的字都清掉，面板還開著', async () => {
    const w = table()
    await open(w, '數量')
    const clear = () => w.find('[data-filter-clear]')
    expect(clear().attributes('disabled') ?? clear().attributes('aria-disabled')).toBeDefined()
    await type(edge(w, 'from'), '300')
    expect(clear().attributes('disabled') ?? clear().attributes('aria-disabled')).toBeUndefined()
    await clear().trigger('click')
    expect(edge(w, 'from').element.value).toBe('')
    expect(last(w, 'update:filters')).toEqual({})
    expect(panel(w).exists()).toBe(true)
  })

  it('有在篩的欄位：按鈕的名稱和樣子都看得出來', async () => {
    const w = table({ filters: { line: ['SMT-2'] } })
    expect(funnel(w, '產線').attributes('aria-label')).toBe('篩選「產線」（已套用）')
    expect(funnel(w, '產線').classes()).toContain('is-on')
    expect(funnel(w, '數量').classes()).not.toContain('is-on')
  })

  it('正在篩的照它的寫法打開：文字欄用範圍篩的，開出來看得到條件', async () => {
    const w = table({ filters: { line: 'smt', qty: [300], due: '2026/2' } })
    await open(w, '產線')
    expect(w.find<HTMLInputElement>('[data-filter-text]').element.value).toBe('smt')
    await funnel(w, '產線').trigger('click')
    await open(w, '數量')
    expect(checked(w)).toEqual(['300'])
    await funnel(w, '數量').trigger('click')
    await open(w, '交期')
    expect(w.find<HTMLInputElement>('[data-filter-text]').element.value).toBe('2026/2')
  })
})

describe('ChptTable 篩選：上方列出的條件', () => {
  it('每一種條件怎麼寫', () => {
    const w = table({
      filterable: false,
      columns: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((key) => ({ key, title: key.toUpperCase() })),
      filters: { a: ['甲', 1, null], b: ['1', '2', '3', '4'], c: '馬達', d: { from: 1000, to: 2500.5 }, e: { from: 5 }, f: { to: '2026-02-01' }, g: { from: '2026-02-01' }, h: { from: '2026-02-01', to: '2026-02-28' } },
    })
    expect(chips(w)).toEqual(['A：甲、1、（空白）', 'B：4 項', 'C：包含「馬達」', 'D：1,000 ～ 2,500.5', 'E：5 以上', 'F：到 2026-02-01', 'G：2026-02-01 起', 'H：2026-02-01 ～ 2026-02-28'])
  })

  /** 用滑鼠，或停在上面按 Enter */
  const press = async (button: DOMWrapper<Element>, by: 'mouse' | 'Enter') => {
    ;(button.element as HTMLElement).focus()
    await button.trigger(...(by === 'mouse' ? (['pointerdown'] as const) : (['keydown', { key: 'Enter' }] as const)))
    await button.trigger('click')
    await settled()
  }

  it.each(['mouse', 'Enter'] as const)('一個一個取消（%s）；全部取消之後焦點在篩選鈕上，不是旁邊的欄名', async (by) => {
    const w = table({ filters: { line: ['SMT-2'], qty: { from: 100 } } })
    expect(ids(w)).toEqual(['WO-003', 'WO-006'])
    await press(w.find('[data-active-filter-remove]'), by)
    expect(last(w, 'update:filters')).toEqual({ qty: { from: 100 } })
    expect(ids(w)).toEqual(['WO-001', 'WO-003', 'WO-004', 'WO-006'])
    expect(document.activeElement).toBe(w.find('[data-active-filter-remove]').element)
    await press(w.find('[data-active-filter-remove]'), by)
    expect(chips(w)).toEqual([])
    expect(document.activeElement).toBe(funnel(w, '工單').element)
  })

  it('按著 Enter 不放：全部清除之後不會接著打開篩選', async () => {
    const w = table({ filters: { line: ['SMT-2'], qty: { from: 100 } } })
    await press(w.find('[data-active-filters-clear]'), 'Enter')
    const button = funnel(w, '工單').element
    expect(document.activeElement).toBe(button)
    const again = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true })
    button.dispatchEvent(again)
    expect(again.defaultPrevented).toBe(true)
  })

  it('藏起來的欄位、群組底下的欄位：條件還在，也取消得掉', () => {
    const w = table({ hiddenColumns: ['line'], columns: [{ title: '基本', children: columns.slice(0, 2) }, ...columns.slice(2)], filters: { line: ['SMT-2'] } })
    expect(chips(w)).toEqual(['基本 / 產線：SMT-2'])
    expect(ids(w)).toEqual(['WO-002', 'WO-003', 'WO-006'])
  })

  it('filterSummary: false 不列', () => {
    const w = table({ filters: { line: ['SMT-2'] }, filterSummary: false })
    expect(w.find('[data-table-filters]').exists()).toBe(false)
    expect(ids(w)).toHaveLength(3)
  })

  it('clearFilters() 全部取消', async () => {
    const w = table({ filters: { line: ['SMT-2'], qty: { from: 100 } } })
    ;(w.vm as unknown as { clearFilters: () => void }).clearFilters()
    await nextTick()
    expect(ids(w)).toHaveLength(6)
    expect(last(w, 'update:filters')).toEqual({})
  })
})

describe('ChptTable 篩選：v-model:filters', () => {
  it('外面改了跟著變，回到第 1 頁；每次給內容一樣的新物件不算改過', async () => {
    const w = table({ defaultPageSize: 2, filters: {} })
    const vm = w.vm as unknown as { currentPage: number }
    vm.currentPage = 2
    await nextTick()
    await w.setProps({ filters: {} })
    expect(vm.currentPage).toBe(2)
    await w.setProps({ filters: { line: ['SMT-2'] } })
    expect(vm.currentPage).toBe(1)
    expect(ids(w)).toEqual(['WO-002', 'WO-003'])
    await w.setProps({ filters: undefined })
    expect(ids(w)).toEqual(['WO-002', 'WO-003'])
  })

  it('外面直接改同一個物件也跟著變，回到第 1 頁', async () => {
    const filters = reactive<Record<string, unknown>>({ line: ['SMT-2'] })
    const w = table({ filters, defaultPageSize: 2 })
    const vm = w.vm as unknown as { currentPage: number }
    vm.currentPage = 2
    await nextTick()
    expect(ids(w)).toEqual(['WO-006'])
    filters.line = ['SMT-2', 'SMT-10', 'DIP-1']
    await nextTick()
    expect(vm.currentPage).toBe(1)
    expect(ids(w)).toEqual(['WO-001', 'WO-002'])
    filters.line = ['DIP-1']
    await nextTick()
    expect(ids(w)).toEqual(['WO-005'])
    delete filters.line
    await nextTick()
    expect(ids(w)).toEqual(['WO-001', 'WO-002'])
  })

  it('接著 v-model 用：勾選、清除都寫回去', async () => {
    const filters = ref<Record<string, unknown>>({})
    const Page = { setup: () => () => h(ChptTable, { columns, data: rows, rowKey: 'id', filterable: true, filters: filters.value, 'onUpdate:filters': (v: never) => (filters.value = v) } as never) }
    const w = (wrapper = mount(Page, { attachTo: document.body }) as VueWrapper)
    await open(w, '產線')
    await check(w, 'DIP-1')
    expect(filters.value).toEqual({ line: ['DIP-1'] })
    expect(checked(w)).toEqual(['DIP-1'])
    await check(w, 'SMT-2')
    expect(filters.value).toEqual({ line: ['DIP-1', 'SMT-2'] })
    await w.find('[data-filter-clear]').trigger('click')
    expect(filters.value).toEqual({})
    expect(checked(w)).toEqual([])
  })

  it('在後面幾頁改篩選：回到第 1 頁，也通知外面', async () => {
    const w = table({ defaultPageSize: 2 })
    ;(w.vm as unknown as { currentPage: number }).currentPage = 3
    await nextTick()
    await open(w, '數量')
    await type(edge(w, 'from'), '80')
    expect(last(w, 'update:page')).toBe(1)
    expect(ids(w)).toEqual(['WO-001', 'WO-002'])
  })
})

describe('ChptTable 篩選：跟其他功能一起用', () => {
  it('搜尋加篩選都要符合；合計只算看得到的', async () => {
    const w = table({ filters: { line: ['SMT-2'] } })
    expect(w.find('tfoot').text()).toContain('680')
    await w.find('input[type="text"]').setValue('WO-003')
    expect(ids(w)).toEqual(['WO-003'])
    expect(w.find('tfoot').text()).toContain('300')
  })

  it('都不符合：說是不符合條件，不是沒有資料', async () => {
    const w = table({ filters: { line: ['SMT-2'], qty: { to: 50 } }, noDataText: '今天沒有工單' })
    expect(w.find('tbody').text()).toBe('沒有符合條件的資料')
    await w.setProps({ data: [] })
    expect(w.find('tbody').text()).toBe('今天沒有工單')
  })

  it('customFilter 決定搜尋，篩選再從裡面挑', async () => {
    const customFilter = (items: typeof rows, query: string) => items.filter((r) => !query || r.qty > Number(query))
    const w = table({ customFilter, filters: { line: ['SMT-2', 'SMT-10'] } })
    await w.find('input[type="text"]').setValue('100')
    expect(ids(w)).toEqual(['WO-001', 'WO-003', 'WO-006'])
  })

  it('停下來之後唸符合幾筆；資料定時更新時不會一直唸', async () => {
    vi.useFakeTimers()
    const w = table()
    const live = () => w.find('[data-table-live]').text()
    await open(w, '產線')
    await check(w, 'SMT-2')
    expect(live()).toBe('')
    vi.advanceTimersByTime(500)
    await nextTick()
    expect(live()).toBe('符合 3 筆')
    await w.setProps({ data: rows.slice(0, 3) })
    vi.advanceTimersByTime(1000)
    await nextTick()
    expect(live()).toBe('')
  })

  it('剛改完篩選、還沒唸的時候資料更新了：照樣唸，唸的是現在的筆數', async () => {
    vi.useFakeTimers()
    const w = table()
    await open(w, '產線')
    await check(w, 'SMT-2')
    vi.advanceTimersByTime(300)
    await w.setProps({ data: rows.slice(0, 3) })
    vi.advanceTimersByTime(200)
    await nextTick()
    expect(w.find('[data-table-live]').text()).toBe('符合 2 筆')
  })

  it('樹狀：符合的列連上層一起留著；筆數、選項都算到每一層', async () => {
    const data = [
      { id: 1, no: 'WO-001', line: '組裝', children: [{ id: 2, no: 'WO-002', line: 'SMT-2' }, { id: 3, no: 'WO-003', line: 'SMT-10', children: [{ id: 4, no: 'WO-004', line: 'SMT-2' }] }] },
      { id: 5, no: 'WO-005', line: '包裝' },
    ]
    const w = table({ data, tree: true })
    await open(w, '產線')
    expect(choices(w)).toEqual([['SMT-2', '2'], ['SMT-10', '1'], ['包裝', '1'], ['組裝', '1']])
    await check(w, 'SMT-2')
    expect(total(w)).toBe('符合 2 筆')
    const shown = () => w.findAll('tbody tr.data-row').map((tr) => /WO-\d+/.exec(tr.text())![0])
    expect(shown()).toEqual(['WO-001', 'WO-002', 'WO-003', 'WO-004'])
    await w.find('input[type="text"]').setValue('WO-004')
    expect(shown()).toEqual(['WO-001', 'WO-003', 'WO-004'])
    expect(total(w)).toBe('符合 1 筆')
    // 清單只列搜尋得到的，只是陪著留下的上層不算
    await funnel(w, '產線').trigger('click')
    await open(w, '產線')
    expect(choices(w)).toEqual([['SMT-2', '1']])
  })

  it('樹狀：唸的是符合的有幾列，不是最上層有幾列', async () => {
    vi.useFakeTimers()
    const data = [{ id: 1, no: 'WO-001', line: 'A', children: [{ id: 2, no: 'WO-002', line: 'B' }, { id: 3, no: 'WO-003', line: 'B' }] }]
    const w = table({ data, tree: true })
    await w.setProps({ filters: { line: ['B'] } })
    vi.advanceTimersByTime(600)
    await nextTick()
    expect(w.find('[data-table-live]').text()).toBe('符合 2 筆')
  })

  it('樹狀又有 customFilter：搜尋由它決定，篩選再從裡面挑', async () => {
    const data = [{ id: 1, no: 'WO-001', line: 'A', children: [{ id: 2, no: 'WO-002', line: 'B' }] }, { id: 3, no: 'WO-003', line: 'B' }]
    const customFilter = (items: typeof data, query: string) => items.filter((r) => !query || r.no !== query)
    const w = table({ data, tree: true, customFilter, defaultExpandAll: true })
    const shown = () => w.findAll('tbody tr.data-row').map((tr) => /WO-\d+/.exec(tr.text())![0])
    await w.find('input[type="text"]').setValue('WO-003')
    await w.setProps({ filters: { line: ['B'] } })
    expect(shown()).toEqual(['WO-001', 'WO-002'])
    await w.find('input[type="text"]').setValue('')
    expect(shown()).toEqual(['WO-001', 'WO-002', 'WO-003'])
  })

  it('樹狀的 customFilter 沒有搭配篩選：留哪幾列由它決定，不用包含搜尋的字', async () => {
    const data = [{ id: 1, no: 'WO-001', line: 'A' }, { id: 2, no: 'WO-002', line: 'B' }]
    const customFilter = (items: typeof data, query: string) => items.filter((r) => !query || r.line === (query === '二線' ? 'B' : 'A'))
    const w = table({ data, tree: true, customFilter })
    await w.find('input[type="text"]').setValue('二線')
    expect(w.findAll('tbody tr.data-row').map((tr) => /WO-\d+/.exec(tr.text())![0])).toEqual(['WO-002'])
  })

  it('虛擬捲動：篩選後從頭看', async () => {
    const data = Array.from({ length: 200 }, (_, i) => ({ id: i, no: `WO-${i}`, line: i % 2 ? 'A' : 'B', qty: i }))
    const w = table({ data, virtual: true, height: '200px' })
    const box = w.find('.overflow-y-auto').element as HTMLElement
    box.scrollTop = 1000
    await open(w, '產線')
    await check(w, 'A')
    await nextTick()
    expect(box.scrollTop).toBe(0)
    expect(total(w)).toBe('符合 100 筆')
  })
})

describe('ChptTable 篩選：伺服器端', () => {
  const remote = { remote: true, total: 40, columns: [{ key: 'no', title: '工單' }, { key: 'line', title: '產線', filterOptions: ['SMT-1', 'SMT-2'] }, { key: 'qty', title: '數量' }, { key: 'due', title: '交期' }] }

  it('不篩這一頁的資料，只把條件交出去；清單列 filterOptions，不寫筆數', async () => {
    const w = table(remote)
    await open(w, '產線')
    expect(choices(w)).toEqual([['SMT-1'], ['SMT-2']])
    await check(w, 'SMT-2')
    expect(last(w, 'change')).toMatchObject({ reason: 'filter', page: 1, filters: { line: ['SMT-2'] } })
    expect(ids(w)).toHaveLength(6)
    expect(total(w)).toBe('符合 40 筆')
  })

  it('要打字的：打完（離開、按 Enter）才送，不會每打一個字就查一次', async () => {
    const w = table(remote)
    await open(w, '數量')
    expect(text(panel(w))).not.toContain('現有資料')
    await type(edge(w, 'from'), '1', false)
    await type(edge(w, 'from'), '100', false)
    expect(w.emitted('update:filters')).toBeUndefined()
    await edge(w, 'from').trigger('change')
    expect(w.emitted('update:filters')).toEqual([[{ qty: { from: 100 } }]])
    await funnel(w, '數量').trigger('click')
    await open(w, '工單')
    await type(w.find<HTMLInputElement>('[data-filter-text]'), 'WO', false)
    expect(w.emitted('update:filters')).toHaveLength(1)
    await w.find('[data-filter-text]').trigger('keydown', { key: 'Enter' })
    expect(last(w, 'update:filters')).toEqual({ qty: { from: 100 }, no: 'WO' })
  })

  it('要勾選卻沒給選項：改成打字的，提醒一次', async () => {
    const w = table({ remote: true, columns: [{ key: 'line', title: '產線', filterable: 'list' }] })
    await open(w, '產線')
    await type(w.find<HTMLInputElement>('[data-filter-text]'), 'SMT')
    expect(w.find('[data-filter-text]').exists()).toBe(true)
    expect(vi.mocked(console.warn).mock.calls.filter(([m]) => String(m).includes('filterOptions'))).toHaveLength(1)
  })

  it('查到沒有資料時第一次打開：數字欄還是填範圍，日期欄還是選日期', async () => {
    const w = table(remote)
    await w.setProps({ data: [], total: 0 })
    await open(w, '數量')
    expect(edge(w, 'from').attributes('inputmode')).toBe('decimal')
    await funnel(w, '數量').trigger('click')
    await open(w, '交期')
    expect(edge(w, 'from').attributes('type')).toBe('date')
  })

  it('篩到沒有資料：還是同一種面板；說是不符合條件', async () => {
    const w = table(remote)
    await open(w, '數量')
    await type(edge(w, 'from'), '9999')
    await w.setProps({ data: [], total: 0 })
    expect(edge(w, 'from').exists()).toBe(true)
    await funnel(w, '數量').trigger('click')
    await open(w, '數量')
    expect(edge(w, 'from').element.value).toBe('9999')
    expect(w.find('tbody').text()).toBe('沒有符合條件的資料')
  })
})

describe('ChptTable 篩選：面板開著時版面不動', () => {
  const sized = (w: W) => {
    const widths = [90, 120, 80, 100, 60]
    w.findAll<HTMLElement>('[data-leaf]').forEach((th, i) => vi.spyOn(th.element, 'getBoundingClientRect').mockReturnValue({ width: widths[i], height: 30, top: 0, left: 0, right: 0, bottom: 0, x: 0, y: 0 } as DOMRect))
    const box = w.find('table').element.parentElement!
    Object.defineProperty(box, 'offsetHeight', { value: 260, configurable: true })
    return { box, widths }
  }
  const cols = (w: W) => w.findAll<HTMLElement>('colgroup col').map((c) => c.element.style.width)

  it('欄寬、高度、上方那一排先不變；收起來才恢復', async () => {
    const w = table()
    const { box, widths } = sized(w)
    expect(w.find('colgroup').exists()).toBe(false)
    await open(w, '產線')
    await check(w, 'SMT-2')
    expect(cols(w)).toEqual(widths.map((v) => `${v}px`))
    expect(w.find('table').classes()).toContain('table-fixed')
    expect(box.style.minHeight).toBe('260px')
    expect((w.find('[data-table-filters]').element as HTMLElement).style.height).toBe('0px')
    await funnel(w, '產線').trigger('click')
    expect(w.find('colgroup').exists()).toBe(true)
    await settled()
    expect(w.find('colgroup').exists()).toBe(false)
    expect(box.style.minHeight).toBe('')
    expect((w.find('[data-table-filters]').element as HTMLElement).style.height).toBe('')
  })

  it('🔧 按著滑鼠的時候不恢復：放開、點完才動，別欄的篩選鈕才按得到', async () => {
    const w = table()
    sized(w)
    await open(w, '產線')
    await check(w, 'SMT-2')
    const press = (name: string) => window.dispatchEvent(new Event(name))
    press('pointerdown')
    await w.find('[data-filter-panel] li input').trigger('keydown', { key: 'Escape' })
    await settled()
    expect(panel(w).exists()).toBe(false)
    expect(w.find('colgroup').exists()).toBe(true)
    press('pointerup')
    expect(w.find('colgroup').exists()).toBe(true)
    await settled()
    expect(w.find('colgroup').exists()).toBe(false)
  })

  it('直接換到別欄：接著不動', async () => {
    const w = table()
    sized(w)
    await open(w, '產線')
    window.dispatchEvent(new Event('pointerdown'))
    await w.find('[data-filter-panel] li input').trigger('keydown', { key: 'Escape' })
    window.dispatchEvent(new Event('pointerup'))
    await open(w, '數量')
    await settled()
    expect(w.find('colgroup').exists()).toBe(true)
    await edge(w, 'from').trigger('keydown', { key: 'Escape' })
    await settled()
    expect(w.find('colgroup').exists()).toBe(false)
  })

  it('開著的時候那一欄被藏起來：版面馬上恢復', async () => {
    const w = table()
    sized(w)
    await open(w, '產線')
    expect(w.find('colgroup').exists()).toBe(true)
    await w.setProps({ hiddenColumns: ['line'] })
    await settled()
    expect(panel(w).exists()).toBe(false)
    expect(w.find('colgroup').exists()).toBe(false)
  })

  it('開著的時候外面給了內容一樣的新欄位陣列：版面還是不動', async () => {
    const w = table()
    sized(w)
    await open(w, '產線')
    await w.setProps({ columns: columns.map((c) => ({ ...c })) })
    await settled()
    expect(panel(w).exists()).toBe(true)
    expect(w.find('colgroup').exists()).toBe(true)
    await w.setProps({ columns: columns.slice(0, 4) })
    expect(w.find('colgroup').exists()).toBe(false)
  })

  it('開著的時候改成不給篩選：面板收起來，版面恢復', async () => {
    const w = table()
    sized(w)
    await open(w, '產線')
    expect(w.find('colgroup').exists()).toBe(true)
    await w.setProps({ filterable: false })
    await settled()
    expect(panel(w).exists()).toBe(false)
    expect(w.find('colgroup').exists()).toBe(false)
  })

  it('離開頁面時不留監聽', async () => {
    const w = table()
    await open(w, '產線')
    const removed = vi.spyOn(window, 'removeEventListener')
    w.unmount()
    wrapper = null
    expect(removed.mock.calls.map(([name]) => name)).toEqual(expect.arrayContaining(['pointerdown', 'pointerup', 'pointercancel']))
  })

  it('可調欄寬的：有篩選鈕的欄位最小 72，欄名至少看得到一個字', () => {
    const w = table({ resizable: true })
    expect(w.findAll('[role="separator"]').map((s) => s.attributes('aria-valuemin'))).toEqual(['72', '72', '72', '72', '48'])
  })
})
