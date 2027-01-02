import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptTable from '@/components/library/ui/ChptTable.vue'
import { finger } from '../shared/finger'

type Row = { id: number; name: string; qty: number; closed?: boolean }

const columns = [
  { key: 'name', title: '工單' },
  { key: 'qty', title: '數量', sortType: 'number' as const },
]

const rows: Row[] = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, name: `WO-${String(i + 1).padStart(3, '0')}`, qty: (i * 7) % 13 }))

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

function mountTable(props: Record<string, unknown> = {}, slots: Record<string, string> = {}, attrs: Record<string, unknown> = {}) {
  wrapper = mount(ChptTable, {
    props: { columns, data: rows, defaultPageSize: 5, ...props },
    slots,
    attrs,
    attachTo: document.body,
  })
  return wrapper
}

const bodyRows = (w: VueWrapper) => w.findAll('tbody tr.data-row')
const rowChecks = (w: VueWrapper) => w.findAll('tbody input.table-check')
const headerCheck = (w: VueWrapper) => w.find('thead input[type="checkbox"]')

describe('ChptTable：勾選列', () => {
  it('selectable 時每列前面有核取方塊，名稱帶出列內容', () => {
    const w = mountTable({ selectable: true })
    expect(rowChecks(w)).toHaveLength(5)
    expect(rowChecks(w)[0].attributes('aria-label')).toBe('選取 WO-001')
    expect(headerCheck(w).attributes('aria-label')).toBe('全選本頁')
  })

  it('勾一列送出 update:selectedKeys 與 selection-change（含列資料）', async () => {
    const w = mountTable({ selectable: true })
    await rowChecks(w)[1].setValue(true)
    expect(w.emitted('update:selectedKeys')!.at(-1)).toEqual([[2]])
    const [keys, selected] = w.emitted('selection-change')!.at(-1) as [number[], Row[]]
    expect(keys).toEqual([2])
    expect(selected[0].name).toBe('WO-002')
    expect(bodyRows(w)[1].classes()).toContain('is-selected')
    expect(bodyRows(w)[1].attributes('aria-selected')).toBe('true')
  })

  it('表頭：部分勾選時為 indeterminate，全選本頁 / 再按取消本頁', async () => {
    const w = mountTable({ selectable: true })
    await rowChecks(w)[0].setValue(true)
    const el = headerCheck(w).element as HTMLInputElement
    expect(el.indeterminate).toBe(true)
    expect(el.checked).toBe(false)

    await headerCheck(w).trigger('change')
    expect(w.emitted('update:selectedKeys')!.at(-1)).toEqual([[1, 2, 3, 4, 5]])
    expect((headerCheck(w).element as HTMLInputElement).checked).toBe(true)

    await headerCheck(w).trigger('change')
    expect(w.emitted('update:selectedKeys')!.at(-1)).toEqual([[]])
  })

  it('換頁後勾選保留；全選只影響本頁', async () => {
    const w = mountTable({ selectable: true })
    await rowChecks(w)[0].setValue(true)
    w.vm.currentPage = 2
    await nextTick()
    expect(bodyRows(w)[0].text()).toContain('WO-006')
    await headerCheck(w).trigger('change')
    expect(w.emitted('update:selectedKeys')!.at(-1)).toEqual([[1, 6, 7, 8, 9, 10]])
    w.vm.currentPage = 1
    await nextTick()
    expect((rowChecks(w)[0].element as HTMLInputElement).checked).toBe(true)
    expect((rowChecks(w)[1].element as HTMLInputElement).checked).toBe(false)
  })

  it('isRowSelectable=false 的列不能勾，也不算進全選', async () => {
    const w = mountTable({ selectable: true, isRowSelectable: (r: Row) => r.id !== 2 })
    expect(rowChecks(w)[1].attributes('disabled')).toBeDefined()
    await headerCheck(w).trigger('change')
    expect(w.emitted('update:selectedKeys')!.at(-1)).toEqual([[1, 3, 4, 5]])
    expect((headerCheck(w).element as HTMLInputElement).checked).toBe(true)
  })

  it("selectable='single' 用 radio，勾新的會取代舊的", async () => {
    const w = mountTable({ selectable: 'single' })
    expect(headerCheck(w).exists()).toBe(false)
    expect(rowChecks(w)[0].attributes('type')).toBe('radio')
    await rowChecks(w)[0].trigger('change')
    await rowChecks(w)[2].trigger('change')
    expect(w.emitted('update:selectedKeys')!.at(-1)).toEqual([[3]])
  })

  it('已選筆數與「清除」；selection-actions 插槽拿得到鍵', async () => {
    const w = mountTable({ selectable: true }, { 'selection-actions': '<template #selection-actions="{ keys }"><span class="acts">{{ keys.join(",") }}</span></template>' })
    expect(w.text()).not.toContain('已選')
    await rowChecks(w)[0].setValue(true)
    await rowChecks(w)[2].setValue(true)
    expect(w.text()).toContain('已選 2 筆')
    expect(w.find('.acts').text()).toBe('1,3')
    await w.findAll('button').find((b) => b.text() === '清除')!.trigger('click')
    expect(w.emitted('update:selectedKeys')!.at(-1)).toEqual([[]])
  })

  it('selectedKeys prop 受控', async () => {
    const w = mountTable({ selectable: true, selectedKeys: [3] })
    expect((rowChecks(w)[2].element as HTMLInputElement).checked).toBe(true)
    await w.setProps({ selectedKeys: [1] })
    expect((rowChecks(w)[0].element as HTMLInputElement).checked).toBe(true)
    expect((rowChecks(w)[2].element as HTMLInputElement).checked).toBe(false)
  })

  it('rowKey 可以是函式', async () => {
    const w = mountTable({ selectable: true, rowKey: (r: Row) => r.name })
    await rowChecks(w)[0].setValue(true)
    expect(w.emitted('update:selectedKeys')!.at(-1)).toEqual([['WO-001']])
  })
})

describe('ChptTable：伺服器端模式', () => {
  const page1 = rows.slice(0, 5)

  it('不在前端分頁 / 排序；總筆數用 total', async () => {
    const w = mountTable({ remote: true, data: page1, total: 120 })
    expect(bodyRows(w)).toHaveLength(5)
    expect(w.vm.totalPages).toBe(24)
    // 點排序：資料順序不變（交給後端），但送出 change
    await w.findAll('th')[1].trigger('click')
    expect(bodyRows(w)[0].text()).toContain('WO-001')
    const change = w.emitted('change')!.at(-1)![0] as { reason: string; sortColumns: unknown[]; page: number }
    expect(change.reason).toBe('sort')
    expect(change.sortColumns).toEqual([{ key: 'qty', direction: 'asc' }])
    expect(change.page).toBe(1)
  })

  it('搜尋不在前端過濾，按 Enter 送出 change', async () => {
    const w = mountTable({ remote: true, data: page1, total: 120 })
    const input = w.find('input[type="text"]')
    await input.setValue('zzz')
    expect(bodyRows(w)).toHaveLength(5)
    await input.trigger('keydown', { key: 'Enter' })
    expect(w.emitted('change')!.at(-1)![0]).toMatchObject({ reason: 'search', query: 'zzz', page: 1 })
  })

  it('換頁送出 change；新資料進來時頁碼不會被打回第 1 頁', async () => {
    const w = mountTable({ remote: true, data: page1, total: 120 })
    w.vm.currentPage = 1
    // 直接呼叫分頁元件的事件
    const pager = w.findComponent({ name: 'ChptPagination' })
    pager.vm.$emit('update:current-page', 3)
    await nextTick()
    expect(w.emitted('change')!.at(-1)![0]).toMatchObject({ reason: 'page', page: 3 })
    await w.setProps({ data: rows.slice(5, 10) })
    expect(w.vm.currentPage).toBe(3)
  })

  it('跨頁勾選：selection-change 回傳別頁的列', async () => {
    const w = mountTable({ remote: true, selectable: true, data: page1, total: 12 })
    await rowChecks(w)[0].setValue(true)
    await w.setProps({ data: rows.slice(5, 10) })
    await rowChecks(w)[0].setValue(true)
    const [keys, selected] = w.emitted('selection-change')!.at(-1) as [number[], Row[]]
    expect(keys).toEqual([1, 6])
    expect(selected.map((r) => r.name)).toEqual(['WO-001', 'WO-006'])
  })
})

describe('ChptTable：標題跟下面的內容對齊', () => {
  it('左右內距一樣寬：靠左、靠右時不會差一截', () => {
    const w = mountTable({ columns: [{ key: 'name', title: '工單', align: 'start' }, { key: 'qty', title: '數量', align: 'end' }] })
    const heads = w.findAll('th.leaf-cell')
    expect(heads).toHaveLength(2)
    // px-1.5 是 0.375rem，跟 <style> 裡儲存格的一樣
    for (const head of heads) expect(head.classes().filter((c) => /^p[xlr]-/.test(c))).toEqual(['px-1.5'])
    expect(readFileSync('src/components/library/ui/ChptTable.vue', 'utf8')).toMatch(/^:deep\(td\) \{\n {2}padding: 0\.375rem;/m)
  })
})

describe('ChptTable：關掉搜尋、分頁、排序', () => {
  const search = (w: VueWrapper) => w.find('input[enterkeyhint="search"]')
  const plain = { searchable: false, paginated: false }

  it('都關掉就只剩表格：全部列出來，上下都沒有別的東西', () => {
    for (const paginationPosition of ['top', 'bottom', 'both']) {
      const w = mountTable({ ...plain, paginationPosition })
      expect(bodyRows(w)).toHaveLength(12)
      expect(search(w).exists()).toBe(false)
      expect(w.find('nav').exists()).toBe(false)
      expect(w.element.children).toHaveLength(1)
      // 表頭在最上面，方角不能凸出外框的圓角
      expect(w.classes()).toContain('overflow-clip')
      w.unmount()
    }
  })

  it('只關一個：另一個照常', async () => {
    const w = mountTable({ searchable: false })
    expect(search(w).exists()).toBe(false)
    expect(w.find('nav').exists()).toBe(true)
    expect(bodyRows(w)).toHaveLength(5)
    expect(w.classes()).not.toContain('overflow-clip')
    await w.setProps({ searchable: true, paginated: false } as never)
    expect(w.find('nav').exists()).toBe(false)
    expect(bodyRows(w)).toHaveLength(12)
    await search(w).setValue('WO-01')
    expect(bodyRows(w)).toHaveLength(3)
  })

  it('有放插槽、欄位設定時，那一排還在', () => {
    for (const [props, slots, text] of [
      [{}, { 'left-controls': '<i>左</i>' }, '左'],
      [{}, { 'right-controls': '<i>右</i>' }, '右'],
      [{ paginationPosition: 'bottom' }, { 'bottom-left-controls': '<i>下</i>' }, '下'],
      [{ columnSettings: true }, {}, '欄位'],
    ] as [Record<string, unknown>, Record<string, string>, string][]) {
      const w = mountTable({ ...plain, ...props }, slots)
      expect(w.element.children).toHaveLength(2)
      expect(w.text()).toContain(text)
      expect(w.find('nav').exists()).toBe(false)
      expect(w.classes()).not.toContain('overflow-clip')
      w.unmount()
    }
  })

  it('勾選：全選就是全部；「已選」那一排還沒選也留著位置，表格不會往下跳', async () => {
    const w = mountTable({ ...plain, selectable: true })
    const line = () => w.findAll('[aria-live="polite"]').find((el) => el.text().includes('已選'))!
    expect(line().text()).toBe('已選 0 筆')
    expect(line().classes()).toContain('min-h-5') // 跟選了之後有「清除選取」時一樣高
    expect(headerCheck(w).attributes('aria-label')).toBe('全選')
    await headerCheck(w).setValue(true)
    expect(w.emitted('update:selectedKeys')!.at(-1)).toEqual([rows.map((r) => r.id)])
    expect(line().text()).toContain('已選 12 筆')
    await w.setProps({ selectionSummary: false } as never)
    expect(w.element.children).toHaveLength(1)
    // 有別的東西的時候不用佔位置
    await w.setProps({ selectionSummary: true, searchable: true, selectedKeys: [] } as never)
    expect(w.text()).not.toContain('已選')
    await w.setProps({ selectedKeys: [1] } as never)
    expect(line().text()).toContain('已選 1 筆')
    expect(line().classes()).not.toContain('min-h-5')
  })

  it('打字篩選到一半把搜尋框收起來：回到全部的資料', async () => {
    const w = mountTable()
    await search(w).setValue('WO-003')
    expect(bodyRows(w)).toHaveLength(1)
    await w.setProps({ searchable: false } as never)
    expect(bodyRows(w)).toHaveLength(5)
    expect(w.emitted('search')!.at(-1)).toEqual([''])
  })

  it('在第 3 頁時關掉分頁：從第一列開始全部列出來；合計範圍寫「本頁」也是全部', async () => {
    const w = mountTable({ summaryScope: 'page', columns: [columns[0], { ...columns[1], summary: 'count' }] })
    await w.find('nav button[aria-label="下一頁"]').trigger('click')
    await w.find('nav button[aria-label="下一頁"]').trigger('click')
    expect(bodyRows(w).map((r) => r.text())).toHaveLength(2)
    expect(w.find('tfoot').text()).toContain('2')
    await w.setProps({ paginated: false } as never)
    expect(bodyRows(w)).toHaveLength(12)
    expect(bodyRows(w)[0].text()).toContain('WO-001')
    expect(w.find('tfoot').text()).toContain('12')
  })

  it('虛擬捲動：關掉分頁就不顯示總筆數', async () => {
    const w = mountTable({ virtual: true, searchable: false })
    expect(w.text()).toContain('共 12 筆')
    await w.setProps({ paginated: false } as never)
    expect(w.text()).not.toContain('共 12 筆')
    expect(w.element.children).toHaveLength(1)
    await w.setProps({ searchable: true } as never)
    expect(w.text()).not.toContain('共 12 筆')
  })

  it('伺服器端模式：給幾筆就列幾筆', () => {
    const w = mountTable({ ...plain, remote: true, total: 300 })
    expect(bodyRows(w)).toHaveLength(12)
    expect(w.text()).not.toContain('300')
  })

  it('sortable=false：每一欄都不能排，個別欄位可以另外打開；沒給 columns 時也一樣', async () => {
    const sorts = (w: VueWrapper) => w.findAll('thead th').map((th) => th.attributes('aria-sort'))
    const w = mountTable({ sortable: false, columns: [columns[0], { ...columns[1], sortable: true }] })
    expect(sorts(w)).toEqual([undefined, 'none'])
    await w.findAll('thead th')[0].trigger('click')
    expect(w.emitted('sort')).toBeUndefined()
    await w.findAll('thead th')[1].trigger('click')
    expect(w.emitted('sort')).toHaveLength(1)
    await w.setProps({ columns: [] } as never)
    expect(sorts(w)).toEqual([undefined, undefined, undefined])
    await w.setProps({ sortable: true, columns } as never)
    expect(sorts(w)).toEqual(['none', 'ascending'])
  })
})

describe('ChptTable：資料更新時的頁碼', () => {
  const goTo = async (w: VueWrapper, page: number) => {
    w.findComponent({ name: 'ChptPagination' }).vm.$emit('update:current-page', page)
    await nextTick()
  }

  it('資料內容更新（即時同步、改某一列）時保留頁碼', async () => {
    const w = mountTable()
    await goTo(w, 3)
    expect(bodyRows(w)[0].text()).toContain('WO-011')
    await w.setProps({ data: rows.map((r) => (r.id === 11 ? { ...r, qty: 99 } : { ...r })) })
    expect(w.vm.currentPage).toBe(3)
    expect(bodyRows(w)[0].text()).toContain('99')
  })

  it('原地修改列的值不會跳頁', async () => {
    const data = rows.map((r) => ({ ...r }))
    const w = mountTable({ data })
    await goTo(w, 2)
    data[5].qty = 42
    await w.setProps({ data: [...data] })
    expect(w.vm.currentPage).toBe(2)
  })

  it('資料變少、目前頁超出總頁數時拉回最後一頁', async () => {
    const w = mountTable()
    await goTo(w, 3)
    await w.setProps({ data: rows.slice(0, 7) })
    expect(w.vm.currentPage).toBe(2)
    expect(bodyRows(w)[0].text()).toContain('WO-006')
    await w.setProps({ data: [] })
    expect(w.vm.currentPage).toBe(1)
  })

  it('打字即時過濾時回到第 1 頁（不會停在空白頁，也不會漏看前面符合的資料）', async () => {
    const w = mountTable()
    await goTo(w, 3)
    await w.find('input[type="text"]').setValue('WO-00')
    expect(w.vm.totalPages).toBe(2)
    expect(w.vm.currentPage).toBe(1)
    expect(w.emitted('update:page')!.at(-1)).toEqual([1])
    expect(bodyRows(w).length).toBeGreaterThan(0)
    // 還沒按 Enter：search 事件不送（遠端模式靠它決定何時查詢）
    expect(w.emitted('search')).toBeUndefined()
  })

  it('搜尋與排序仍回到第 1 頁；resetPage() 讓父層換資料時從頭看', async () => {
    const w = mountTable()
    await goTo(w, 3)
    await w.findAll('th')[1].trigger('click')
    expect(w.vm.currentPage).toBe(1)

    await goTo(w, 2)
    const input = w.find('input[type="text"]')
    await input.setValue('WO')
    await input.trigger('keydown', { key: 'Enter' })
    expect(w.vm.currentPage).toBe(1)

    await goTo(w, 3)
    ;(w.vm as unknown as { resetPage: () => void }).resetPage()
    await nextTick()
    expect(w.vm.currentPage).toBe(1)
  })

  it('remote 模式頁碼由父層決定：總筆數變少也不自動改頁', async () => {
    const w = mountTable({ remote: true, data: rows.slice(0, 5), total: 120 })
    await goTo(w, 10)
    await w.setProps({ data: rows.slice(0, 5), total: 12 })
    expect(w.vm.currentPage).toBe(10)
  })
})

describe('ChptTable：跨頁勾選的列快取', () => {
  it('勾選中的列翻過好幾頁仍拿得到；沒勾的別頁列不留在快取', async () => {
    const pageOf = (n: number) => rows.slice((n - 1) * 4, n * 4)
    const w = mountTable({ remote: true, selectable: true, data: pageOf(1), total: 12, defaultPageSize: 4 })
    await rowChecks(w)[0].setValue(true) // WO-001
    await w.setProps({ data: pageOf(2) })
    await w.setProps({ data: pageOf(3) })
    await rowChecks(w)[0].setValue(true) // WO-009
    let [keys, selected] = w.emitted('selection-change')!.at(-1) as [number[], Row[]]
    expect(keys).toEqual([1, 9])
    expect(selected.map((r) => r.name)).toEqual(['WO-001', 'WO-009'])

    // 第 2 頁的列沒被勾過，離開後就不再快取：父層事後把它設成已選也查不到列資料
    await w.setProps({ selectedKeys: [1, 9, 5] })
    await rowChecks(w)[1].setValue(true) // WO-010
    ;[keys, selected] = w.emitted('selection-change')!.at(-1) as [number[], Row[]]
    expect(keys).toEqual([1, 9, 5, 10])
    expect(selected.map((r) => r.name)).toEqual(['WO-001', 'WO-009', 'WO-010'])
  })
})

describe('ChptTable：勾選列的資料跟著父層更新', () => {
  /**
   * 回歸：seenRows 原本是一般的 Map，selectedRows 只依賴勾選的鍵 ——
   * 父層更新了已勾選那列的內容（同一個鍵、新的資料），鍵沒變，
   * selection-actions 插槽與 ref 的 selectedRows 仍是舊資料。
   */
  it('同一個鍵、內容改變：插槽與 selectedRows 拿到新資料', async () => {
    const w = mountTable(
      { selectable: true },
      { 'selection-actions': '<template #selection-actions="{ rows }"><span class="acts">{{ rows.map((r) => r.name).join(",") }}</span></template>' }
    )
    await rowChecks(w)[0].setValue(true)
    expect(w.find('.acts').text()).toBe('WO-001')

    await w.setProps({ data: rows.map((r) => (r.id === 1 ? { ...r, name: 'WO-001-改' } : r)) })
    expect(w.find('.acts').text()).toBe('WO-001-改')
    const exposed = (w.vm as unknown as { selectedRows: Row[] }).selectedRows
    expect(exposed.map((r) => r.name)).toEqual(['WO-001-改'])
  })
})

describe('ChptTable：載入中', () => {
  it('蓋上遮罩與 Spinner，table 設 aria-busy', () => {
    const w = mountTable({ loading: true })
    expect(w.find('table').attributes('aria-busy')).toBe('true')
    expect(w.find('[role="status"]').attributes('aria-label')).toBe('載入中')
  })

  it('沒資料又在載入時，不顯示「無資料」', () => {
    const w = mountTable({ loading: true, data: [] })
    expect(w.text()).not.toContain('無資料')
  })

  it('沒在載入時沒有 aria-busy', () => {
    const w = mountTable()
    expect(w.find('table').attributes('aria-busy')).toBeUndefined()
  })
})

describe('ChptTable：row-click', () => {
  it('有監聽時列可聚焦，點列與 Enter 都會送出', async () => {
    const clicks: Row[] = []
    const w = mountTable({}, {}, { onRowClick: (r: Row) => clicks.push(r) })
    const tr = bodyRows(w)[1]
    expect(tr.attributes('tabindex')).toBe('0')
    expect(tr.classes()).toContain('is-clickable')
    await tr.trigger('click')
    await tr.trigger('keydown', { key: 'Enter' })
    expect(clicks.map((r) => r.name)).toEqual(['WO-002', 'WO-002'])
  })

  it('點列裡的核取方塊或按鈕不算點整列', async () => {
    const clicks: Row[] = []
    const w = mountTable(
      { selectable: true },
      { cell: '<template #cell="{ value, column }"><button v-if="column.key === \'name\'" class="inner">{{ value }}</button><span v-else>{{ value }}</span></template>' },
      { onRowClick: (r: Row) => clicks.push(r) }
    )
    await rowChecks(w)[0].trigger('click')
    await w.find('button.inner').trigger('click')
    expect(clicks).toHaveLength(0)
  })

  it('沒監聽時列不可聚焦', () => {
    const w = mountTable()
    expect(bodyRows(w)[0].attributes('tabindex')).toBeUndefined()
    expect(bodyRows(w)[0].classes()).not.toContain('is-clickable')
  })
})

describe('ChptTable：展開列', () => {
  const expandSlot = { expand: '<template #expand="{ item }"><p class="detail">明細 {{ item.name }}</p></template>' }

  it('有 #expand 插槽才有展開欄；按鈕帶 aria-expanded / aria-controls', async () => {
    expect(mountTable().find('.expand-toggle').exists()).toBe(false)
    wrapper!.unmount()
    const w = mountTable({}, expandSlot)
    const btn = w.findAll('.expand-toggle')[0]
    expect(btn.attributes('aria-expanded')).toBe('false')
    expect(btn.attributes('aria-label')).toBe('展開明細')
    await btn.trigger('click')
    expect(btn.attributes('aria-expanded')).toBe('true')
    const detail = w.find('tr.expand-row')
    expect(detail.text()).toBe('明細 WO-001')
    expect(detail.attributes('id')).toBe(btn.attributes('aria-controls'))
    expect(detail.find('td').attributes('colspan')).toBe('3')
    expect(w.emitted('update:expandedKeys')!.at(-1)).toEqual([[1]])
    await btn.trigger('click')
    expect(w.find('tr.expand-row').exists()).toBe(false)
  })

  it('isRowExpandable=false 的列沒有展開鈕', () => {
    const w = mountTable({ isRowExpandable: (r: Row) => r.id % 2 === 1 }, expandSlot)
    const firstCells = bodyRows(w).map((tr) => tr.find('.expand-toggle').exists())
    expect(firstCells).toEqual([true, false, true, false, true])
  })

  it('勾選 + 展開同時開：colspan 算進兩個前導欄', async () => {
    const w = mountTable({ selectable: true, expandedKeys: [2] }, expandSlot)
    expect(w.find('tr.expand-row td').attributes('colspan')).toBe('4')
  })
})

describe('ChptTable：欄寬', () => {
  it('resizable 時每個表頭有 separator 把手；← → 調整並送出 column-resize', async () => {
    const w = mountTable({ resizable: true, columns: [{ key: 'name', title: '工單', width: 120 }, { key: 'qty', title: '數量', resizable: false }] })
    const handles = w.findAll('[role="separator"]')
    expect(handles).toHaveLength(1)
    expect(handles[0].attributes('aria-label')).toBe('調整「工單」欄寬')
    expect(handles[0].attributes('aria-valuenow')).toBe('120')
    await handles[0].trigger('keydown', { key: 'ArrowRight' })
    expect(handles[0].attributes('aria-valuenow')).toBe('130')
    expect(w.emitted('column-resize')!.at(-1)).toEqual([{ key: 'name', width: 130 }])
    expect((w.find('th:nth-child(1)').element as HTMLElement).style.width).toBe('130px')
    // 也套到儲存格上
    expect((bodyRows(w)[0].find('td').element as HTMLElement).style.maxWidth).toBe('130px')
  })

  it('不會小於 minWidth；雙擊還原', async () => {
    const w = mountTable({ resizable: true, columns: [{ key: 'name', title: '工單', width: 60, minWidth: 50 }, { key: 'qty', title: '數量' }] })
    const h = w.find('[role="separator"]')
    await h.trigger('keydown', { key: 'ArrowLeft' })
    await h.trigger('keydown', { key: 'ArrowLeft' })
    expect(h.attributes('aria-valuenow')).toBe('50')
    await h.trigger('dblclick')
    expect(h.attributes('aria-valuenow')).toBe('60')
  })

  it('拖曳：pointerdown → pointermove → pointerup', async () => {
    const w = mountTable({ resizable: true, columns: [{ key: 'name', title: '工單', width: 100 }, { key: 'qty', title: '數量' }] })
    const h = w.find('[role="separator"]')
    h.element.dispatchEvent(new MouseEvent('pointerdown', { button: 0, clientX: 200, bubbles: true }))
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 260 }))
    window.dispatchEvent(new MouseEvent('pointerup', {}))
    await nextTick()
    expect(h.attributes('aria-valuenow')).toBe('160')
    expect(w.emitted('column-resize')!.at(-1)).toEqual([{ key: 'name', width: 160 }])
  })

  it('用手指拖：第二根手指不影響；被系統中斷就回到原本的寬度，不送 column-resize', async () => {
    const w = mountTable({ resizable: true, columns: [{ key: 'name', title: '工單', width: 100 }, { key: 'qty', title: '數量' }] })
    const h = w.find('[role="separator"]')
    const f = finger(h.element)
    f.down(200, 10)
    f.move(260, 10)
    finger(document.body, 2).move(500, 10)
    finger(document.body, 2).up(500, 10)
    await nextTick()
    expect(h.attributes('aria-valuenow')).toBe('160')
    f.cancel(260, 10)
    f.move(300, 10)
    await nextTick()
    expect(h.attributes('aria-valuenow')).toBe('100')
    expect(w.emitted('column-resize')).toBeUndefined()
  })

  it('🔧 多層表頭：子欄的寬度寫在 <col> 上（只寫在第二列的 <th> 上不算數，子欄會被壓到剩幾 px）', async () => {
    const w = mountTable({
      resizable: true,
      selectable: true,
      columns: [
        { key: 'name', title: '工單', width: 120 },
        { title: '每小時', children: [{ key: 'h8', title: '08', width: 76 }, { key: 'h9', title: '09' }] },
      ],
    })
    const cols = () => w.findAll('colgroup col').map((c) => (c.element as HTMLElement).style.width)
    // 勾選欄、三個葉欄（沒給寬度的用預設）、最後是吃掉剩餘寬度的填充欄
    expect(cols()).toEqual(['2.5rem', '120px', '76px', '140px', ''])
    await w.findAll('[role="separator"]').find((h) => h.attributes('aria-label') === '調整「08」欄寬')!.trigger('keydown', { key: 'ArrowRight' })
    expect(cols()[2]).toBe('86px')
    // 不能調欄寬的表格照內容決定寬度，不需要
    await w.setProps({ resizable: false } as never)
    expect(w.find('colgroup').exists()).toBe(false)
  })

  it('左側固定的表頭：前一格疊在後一格上面，欄界上的把手才不會有一半被蓋住', () => {
    const w = mountTable({
      resizable: true,
      columns: [{ key: 'name', title: '工單', fixed: 'start' }, { key: 'qty', title: '數量', fixed: 'start' }, { key: 'closed', title: '結案' }],
    })
    const [first, second, third] = w.findAll('thead th[data-leaf]').map((th) => Number((th.element as HTMLElement).style.zIndex))
    expect(first).toBeGreaterThan(second)
    expect(second).toBeGreaterThan(third)
  })

  it('點把手不會觸發排序', async () => {
    const w = mountTable({ resizable: true })
    await w.find('[role="separator"]').trigger('click')
    expect(w.emitted('sort')).toBeUndefined()
  })
})

describe('ChptTable：rowClass', () => {
  it('函式依列資料回傳 class', () => {
    const w = mountTable({ rowClass: (r: Row) => (r.qty === 0 ? 'warning-row' : '') })
    expect(bodyRows(w)[0].classes()).toContain('warning-row')
    expect(bodyRows(w)[1].classes()).not.toContain('warning-row')
  })
})

describe('ChptTable：上下都有分頁', () => {
  // 回歸（axe landmark-unique）：兩個 <nav> 同名，螢幕報讀器的地標清單分不出來
  it('兩個分頁導航的名稱不同', () => {
    const w = mountTable({ paginationPosition: 'both' })
    expect(w.findAll('nav').map((n) => n.attributes('aria-label'))).toEqual(['上方分頁導航', '下方分頁導航'])
  })

  it('只有一個分頁時沿用預設名稱', () => {
    const w = mountTable({ paginationPosition: 'bottom' })
    expect(w.findAll('nav').map((n) => n.attributes('aria-label'))).toEqual(['分頁導航'])
  })

  it('paginationLabel：同頁多個表格時各自命名', () => {
    expect(mountTable({ paginationLabel: '工單分頁' }).find('nav').attributes('aria-label')).toBe('工單分頁')
    const w = mountTable({ paginationLabel: '工單分頁', paginationPosition: 'both' })
    expect(w.findAll('nav').map((n) => n.attributes('aria-label'))).toEqual(['工單分頁（上方分頁導航）', '工單分頁（下方分頁導航）'])
  })
})

describe('ChptTable：用手指勾選', () => {
  it('勾選框包在 label 裡（手指點整格都算）：點到旁邊也是勾選，不會變成點整列', async () => {
    const w = mountTable({ selectable: true })
    ;(w.findAll('tbody .check-hit')[1].element as HTMLElement).click()
    await nextTick()
    expect(w.emitted('update:selectedKeys')!.at(-1)).toEqual([[2]])
    expect(w.emitted('row-click')).toBeUndefined()
    ;(w.find('thead .check-hit').element as HTMLElement).click()
    await nextTick()
    expect(w.emitted('update:selectedKeys')!.at(-1)).toEqual([[2, 1, 3, 4, 5]])
  })

  it('🔧 勾了之後上面多一行「已選」：把捲動補回來，下一個要勾的還在手指底下', async () => {
    const w = mountTable({ selectable: true })
    await nextTick()
    const box = w.find('table').element.parentElement as HTMLElement
    // 窄版面：有選取時上方多一行，表格往下 42px
    vi.spyOn(box, 'getBoundingClientRect').mockImplementation(() => ({ top: headerCheck(w).exists() && w.text().includes('已選') ? 142 : 100, width: 300, height: 400 }) as DOMRect)
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => {})
    ;(rowChecks(w)[0].element as HTMLElement).click()
    await nextTick()
    expect(scrollBy.mock.calls).toEqual([[{ top: 42, behavior: 'instant' }]])
    // 第二個：那一行已經在了，不用補
    ;(rowChecks(w)[1].element as HTMLElement).click()
    await nextTick()
    expect(scrollBy).toHaveBeenCalledTimes(1)
    // 過一會兒，從別的地方清掉選取：正在看的不是表格，不要動
    await new Promise((r) => setTimeout(r, 5))
    await w.setProps({ selectedKeys: [] } as never)
    await nextTick()
    expect(scrollBy).toHaveBeenCalledTimes(1)
    vi.restoreAllMocks()
  })
})

describe('ChptTable：多層表頭', () => {
  /** 序號 | DutInfo(Bump, Net) | 量測(電阻(Min, Max), 判定) —— 三層 */
  const grouped = [
    { key: 'seq', title: '序號', align: 'left' as const },
    { title: 'DutInfo', children: [{ key: 'bump', title: 'Die.Bump', align: 'right' as const }, { key: 'net', title: 'Die.NetName' }] },
    {
      title: '量測',
      children: [
        { title: '電阻', children: [{ key: 'min', title: 'Min', sortType: 'number' as const }, { key: 'max', title: 'Max' }] },
        { key: 'judge', title: '判定' },
      ],
    },
  ]
  const data = [
    { id: 1, seq: 1, bump: 'B2', net: 'VDD', min: 3, max: 5, judge: 'OK' },
    { id: 2, seq: 2, bump: 'B1', net: 'VSS', min: 1, max: 9, judge: 'NG' },
  ]
  const headerRows = (w: VueWrapper) => w.findAll('thead tr')
  const cellsOf = (w: VueWrapper, r: number) =>
    headerRows(w)[r].findAll('th').map((th) => ({
      text: th.text(),
      colspan: th.attributes('colspan'),
      rowspan: th.attributes('rowspan'),
      scope: th.attributes('scope'),
    }))

  it('依 children 排出多列表頭：群組欄 colspan 是葉欄數，葉欄 rowspan 延伸到最後一層', () => {
    const w = mountTable({ columns: grouped, data })
    expect(headerRows(w)).toHaveLength(3)
    expect(cellsOf(w, 0)).toEqual([
      { text: '序號', colspan: undefined, rowspan: '3', scope: 'col' },
      { text: 'DutInfo', colspan: '2', rowspan: undefined, scope: 'colgroup' },
      { text: '量測', colspan: '3', rowspan: undefined, scope: 'colgroup' },
    ])
    expect(cellsOf(w, 1)).toEqual([
      { text: 'Die.Bump', colspan: undefined, rowspan: '2', scope: 'col' },
      { text: 'Die.NetName', colspan: undefined, rowspan: '2', scope: 'col' },
      { text: '電阻', colspan: '2', rowspan: undefined, scope: 'colgroup' },
      { text: '判定', colspan: undefined, rowspan: '2', scope: 'col' },
    ])
    expect(cellsOf(w, 2).map((c) => c.text)).toEqual(['Min', 'Max'])
  })

  it('資料列只畫葉欄，順序由左到右', () => {
    const w = mountTable({ columns: grouped, data })
    expect(bodyRows(w)[0].findAll('td').map((td) => td.text())).toEqual(['1', 'B2', 'VDD', '3', '5', 'OK'])
  })

  it('群組欄不能排序；葉欄照常排序（不論在第幾層）', async () => {
    const w = mountTable({ columns: grouped, data })
    const group = headerRows(w)[0].findAll('th')[1]
    expect(group.attributes('tabindex')).toBeUndefined()
    expect(group.attributes('aria-sort')).toBeUndefined()
    await group.trigger('click')
    expect(w.emitted('sort')).toBeUndefined()
    const min = headerRows(w)[2].findAll('th')[0]
    await min.trigger('click')
    expect(min.attributes('aria-sort')).toBe('ascending')
    expect(bodyRows(w)[0].findAll('td')[0].text()).toBe('2')
    expect(min.find('.sort-indicator').classes()).toContain('is-asc')
  })

  it('align：表頭與儲存格一起對齊；沒指定的維持置中', () => {
    const w = mountTable({ columns: grouped, data })
    const seq = headerRows(w)[0].findAll('th')[0]
    expect(seq.find('div').classes()).toContain('justify-start')
    const bump = headerRows(w)[1].findAll('th')[0]
    expect(bump.find('div').classes()).toContain('justify-end')
    const tds = bodyRows(w)[0].findAll('td')
    expect(tds[0].attributes('style')).toContain('text-align: left')
    expect(tds[1].attributes('style')).toContain('text-align: right')
    expect(tds[2].attributes('style') ?? '').not.toContain('text-align')
    expect(headerRows(w)[1].findAll('th')[1].find('div').classes()).toContain('justify-center')
  })

  it('勾選、展開與填充欄在多層表頭時橫跨所有表頭列；空資料的 colspan 只算葉欄', () => {
    const w = mountTable({ columns: grouped, data: [], selectable: true, resizable: true }, { expand: '<p>明細</p>' })
    const first = headerRows(w)[0].findAll('th')
    expect(first[0].attributes('rowspan')).toBe('3') // 展開
    expect(first[1].attributes('rowspan')).toBe('3') // 勾選
    expect(first.at(-1)!.classes()).toContain('filler-col')
    expect(first.at(-1)!.attributes('rowspan')).toBe('3')
    // 6 個葉欄 + 展開 + 勾選 + 填充欄
    expect(w.find('tbody td').attributes('colspan')).toBe('9')
    // 欄寬把手只在葉欄上
    expect(w.findAll('thead [role="separator"]')).toHaveLength(6)
  })

  it('分隔線：表格最左邊那格不畫，其餘都畫（包含第二層最左邊、但不在表格左緣的格子）', () => {
    const w = mountTable({ columns: grouped, data })
    expect(headerRows(w)[0].findAll('th')[0].classes()).not.toContain('has-divider')
    expect(headerRows(w)[1].findAll('th')[0].classes()).toContain('has-divider')
    w.unmount()
    const leftGroup = mountTable({ columns: [{ title: 'G', children: [{ key: 'a', title: 'A' }, { key: 'b', title: 'B' }] }], data: [{ a: 1, b: 2 }] })
    expect(leftGroup.findAll('thead tr')[1].findAll('th').map((th) => th.classes().includes('has-divider'))).toEqual([false, true])
  })

  it('沒有 children 時與原本一樣只有一列表頭', () => {
    const w = mountTable()
    expect(headerRows(w)).toHaveLength(1)
    expect(headerRows(w)[0].findAll('th').every((th) => th.attributes('rowspan') === undefined)).toBe(true)
  })

  it('headerProps（同 Vuetify）：綁到 <th>；有顏色 class 時取代預設的表頭顏色，沒有就沿用', () => {
    const colored = [
      { title: 'DutInfo', children: [{ key: 'bump', title: 'Die.Bump', headerProps: { title: '凸塊編號', class: 'text-xs' } }] },
      {
        title: '量測',
        headerProps: { class: 'bg-success-subtle text-success-on-subtle', 'data-group': 'measure' },
        children: [
          { key: 'min', title: 'Min', headerProps: { class: ['text-danger'] } },
          { key: 'max', title: 'Max', headerProps: { style: { backgroundColor: 'pink', color: 'black' } } },
        ],
      },
    ]
    const w = mountTable({ columns: colored, data })
    const [dut, measure] = headerRows(w)[0].findAll('th')
    expect(dut.classes()).toEqual(expect.arrayContaining(['text-accent', 'bg-gradient-to-b', 'from-accent-subtle']))
    expect(measure.classes()).toEqual(expect.arrayContaining(['text-success-on-subtle', 'bg-success-subtle']))
    expect(measure.classes()).not.toContain('bg-gradient-to-b')
    expect(measure.classes()).not.toContain('text-accent')
    expect(measure.attributes('data-group')).toBe('measure')
    // 原本的 class 與屬性仍在（scope、分隔線）
    expect(measure.attributes('scope')).toBe('colgroup')
    expect(measure.classes()).toContain('has-divider')
    const [bump, min, max] = headerRows(w)[1].findAll('th')
    // text-xs 不是顏色：仍用預設的文字色與底色
    expect(bump.classes()).toEqual(expect.arrayContaining(['text-xs', 'text-content-primary', 'bg-gradient-to-b']))
    expect(bump.attributes('title')).toBe('凸塊編號')
    expect(min.classes()).toContain('text-danger')
    expect(min.classes()).not.toContain('text-content-primary')
    expect(max.classes()).not.toContain('bg-gradient-to-b')
    expect(max.classes()).not.toContain('text-content-primary')
    expect(max.attributes('style')).toContain('background-color: pink')
  })

  it('headerProps 的 style 字串、class 物件也認得；aria-sort、tabindex 不會被蓋掉', async () => {
    const cols = [
      { key: 'a', title: 'A', headerProps: { style: 'background: red', tabindex: -1, 'aria-sort': 'other' } },
      { key: 'b', title: 'B', headerProps: { class: { 'text-success': true, 'bg-danger': false } } },
    ]
    const w = mountTable({ columns: cols, data: [{ a: 1, b: 2 }] })
    const [a, b] = headerRows(w)[0].findAll('th')
    expect(a.classes()).not.toContain('bg-gradient-to-b')
    expect(a.attributes('tabindex')).toBe('0')
    expect(a.attributes('aria-sort')).toBe('none')
    expect(b.classes()).toContain('text-success')
    expect(b.classes()).toContain('bg-gradient-to-b')
    // 排序中一律用強調色
    await b.trigger('click')
    expect(b.classes()).toContain('text-accent')
  })

  it('cellProps（同 Vuetify）：物件或依列決定的函式', () => {
    const cols = [
      { key: 'seq', title: '序號', cellProps: { class: 'font-mono' } },
      { key: 'judge', title: '判定', cellProps: ({ value, index }: { value: unknown; index: number }) => ({ class: value === 'NG' ? 'text-danger' : '', 'data-i': index }) },
    ]
    const w = mountTable({ columns: cols, data })
    const rows = bodyRows(w)
    expect(rows[0].findAll('td')[0].classes()).toContain('font-mono')
    expect(rows[1].findAll('td')[1].classes()).toContain('text-danger')
    expect(rows[0].findAll('td')[1].classes()).not.toContain('text-danger')
    expect(rows[1].findAll('td')[1].attributes('data-i')).toBe('1')
  })

  it('color：整欄的表頭與儲存格一起變色；群組的顏色傳給底下的欄位，子欄位可以另外指定', () => {
    const cols = [
      { key: 'seq', title: '序號' },
      {
        title: '量測',
        color: 'success' as const,
        children: [
          { title: '電阻', children: [{ key: 'min', title: 'Min' }] },
          { key: 'judge', title: '判定', color: 'danger' as const },
        ],
      },
    ]
    const w = mountTable({ columns: cols, data })
    const [seq, measure] = headerRows(w)[0].findAll('th')
    expect(seq.classes()).toContain('bg-gradient-to-b')
    expect(measure.classes()).toEqual(expect.arrayContaining(['tone-bg-success', 'tone-text-success']))
    expect(measure.classes()).not.toContain('bg-gradient-to-b')
    expect(measure.classes()).not.toContain('text-accent')
    const [resist, judge] = headerRows(w)[1].findAll('th')
    expect(resist.classes()).toContain('tone-bg-success')
    expect(judge.classes()).toEqual(expect.arrayContaining(['tone-bg-danger', 'tone-text-danger']))
    expect(headerRows(w)[2].findAll('th')[0].classes()).toEqual(expect.arrayContaining(['tone-bg-success', 'tone-text-success']))
    const tds = bodyRows(w)[0].findAll('td')
    expect(tds[0].classes().some((c) => c.startsWith('tone-cell-'))).toBe(false)
    expect(tds[1].classes()).toContain('tone-cell-success')
    expect(tds[2].classes()).toContain('tone-cell-danger')
  })

  it('color 與 headerProps 同時有時，headerProps 的顏色優先；cellProps 的 class 與顏色並存', () => {
    const cols = [
      { key: 'min', title: 'Min', color: 'info' as const, headerProps: { class: 'bg-warning-subtle' }, cellProps: { class: 'font-mono' } },
    ]
    const w = mountTable({ columns: cols, data })
    const th = headerRows(w)[0].findAll('th')[0]
    expect(th.classes()).toContain('bg-warning-subtle')
    expect(th.classes()).not.toContain('tone-bg-info')
    // 文字色沒被 headerProps 指定：仍用 color 的
    expect(th.classes()).toContain('tone-text-info')
    expect(bodyRows(w)[0].find('td').classes()).toEqual(expect.arrayContaining(['font-mono', 'tone-cell-info']))
  })

  it("align 用 Vuetify 的 start / end，也接受 left / right", () => {
    const cols = [
      { key: 'seq', title: '序號', align: 'start' as const },
      { key: 'judge', title: '判定', align: 'end' as const },
      { key: 'net', title: 'Net', align: 'center' as const },
    ]
    const w = mountTable({ columns: cols, data })
    const ths = headerRows(w)[0].findAll('th')
    expect(ths.map((th) => th.find('div').classes().find((c) => c.startsWith('justify-')))).toEqual(['justify-start', 'justify-end', 'justify-center'])
    const tds = bodyRows(w)[0].findAll('td')
    expect(tds.map((td) => td.attributes('style'))).toEqual(['text-align: left;', 'text-align: right;', 'text-align: center;'])
  })

  it('多欄排序時標出優先順序', async () => {
    const w = mountTable({ columns: grouped, data })
    await headerRows(w)[1].findAll('th')[0].trigger('click')
    await headerRows(w)[2].findAll('th')[0].trigger('click')
    expect(headerRows(w)[2].findAll('th')[0].find('.sort-order').text()).toBe('2')
    expect(headerRows(w)[1].findAll('th')[0].find('.sort-order').text()).toBe('1')
  })
})
