import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptTable from '@/components/library/ui/ChptTable.vue'

/** 勾滿這一頁之後，「已選 N 筆」旁邊的「全選 N 筆」：連其他頁一起勾 */

const rows = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, no: `WO-${String(i + 1).padStart(3, '0')}`, line: i % 3 ? 'SMT' : 'DIP', closed: i === 10 }))
const columns = [
  { key: 'no', title: '工單' },
  { key: 'line', title: '產線' },
]

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})
function table(props: Record<string, unknown> = {}) {
  wrapper = mount(ChptTable, { props: { data: rows, columns, selectable: true, defaultPageSize: 5, ...props }, attachTo: document.body } as never) as VueWrapper
  return wrapper
}
const page = (w: VueWrapper) => w.find('thead input[type="checkbox"]')
const everything = (w: VueWrapper) => w.find('[data-select-all]')
const keys = (w: VueWrapper) => w.emitted('update:selectedKeys')?.at(-1)?.[0]
const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1)

describe('ChptTable：跨頁全選', () => {
  it('勾滿這一頁才出現，按了一次勾起其他頁的，只送一次事件；都勾了就不用再出現', async () => {
    const w = table()
    await w.find('tbody input.table-check').setValue(true)
    expect(everything(w).exists()).toBe(false)
    await page(w).setValue(true)
    expect(everything(w).text()).toBe('全選 12 筆')
    await everything(w).trigger('click')
    expect(w.emitted('update:selectedKeys')).toHaveLength(3)
    expect(keys(w)).toEqual(upTo(12))
    expect((w.emitted('selection-change')!.at(-1) as unknown[][])[1]).toHaveLength(12)
    expect(everything(w).exists()).toBe(false)
    expect(w.text()).toContain('已選 12 筆')
    // 換了頁，那一頁也都勾著
    await w.find('button[aria-label="下一頁"]').trigger('click')
    expect((page(w).element as HTMLInputElement).checked).toBe(true)
  })

  it('不能勾的不算；只算符合搜尋、篩選的，之前勾的留著', async () => {
    const w = table({ isRowSelectable: (row: { closed: boolean }) => !row.closed, selectedKeys: [1], filterable: true, defaultPageSize: 3 })
    await w.setProps({ filters: { line: ['SMT'] } })
    await page(w).setValue(true)
    // SMT 有 8 筆，其中第 11 筆已結案
    expect(everything(w).text()).toBe('全選 7 筆')
    await everything(w).trigger('click')
    expect(keys(w)).toEqual([1, 2, 3, 5, 6, 8, 9, 12])
  })

  it('全部就在這一頁、單選、伺服器端（手上只有這一頁）：沒有這一顆', async () => {
    const w = table({ defaultPageSize: 20 })
    await page(w).setValue(true)
    expect(everything(w).exists()).toBe(false)
    await w.setProps({ data: rows.slice(0, 5), remote: true, total: 500, selectedKeys: [] })
    await page(w).setValue(true)
    expect(keys(w)).toEqual(upTo(5))
    expect(everything(w).exists()).toBe(false)
    w.unmount()
    const single = table({ selectable: 'single' })
    await single.find('tbody input[type="radio"]').trigger('change')
    expect(single.text()).toContain('已選 1 筆')
    expect(everything(single).exists()).toBe(false)
  })

  it('樹狀：收合起來的子列也算；搜尋時只算留下來的', async () => {
    const tree = Array.from({ length: 3 }, (_, i) => ({ id: `P${i}`, no: `總成 ${i}`, children: [{ id: `P${i}a`, no: `電阻 ${i}` }, { id: `P${i}b`, no: `電容 ${i}` }] }))
    const w = table({ data: tree, tree: true, defaultPageSize: 2 })
    await page(w).setValue(true)
    expect(keys(w)).toEqual(['P0', 'P1'])
    expect(everything(w).text()).toBe('全選 9 筆')
    await everything(w).trigger('click')
    expect([...(keys(w) as string[])].sort()).toEqual(['P0', 'P0a', 'P0b', 'P1', 'P1a', 'P1b', 'P2', 'P2a', 'P2b'])
    await w.setProps({ selectedKeys: [] })
    await w.find('input[enterkeyhint="search"]').setValue('電阻')
    await nextTick()
    await page(w).setValue(true)
    expect(everything(w).text()).toBe('全選 6 筆')
    // 伺服器端的總筆數不只這些，寫「全選 9 筆」會以為全部都勾了
    w.unmount()
    const remote = table({ data: tree, tree: true, remote: true, total: 500 })
    await page(remote).setValue(true)
    expect(everything(remote).exists()).toBe(false)
  })

  it('virtual 沒有分頁，表頭的全選就是全部', async () => {
    const w = table({ virtual: true })
    await page(w).setValue(true)
    expect(keys(w)).toEqual(upTo(12))
    expect(everything(w).exists()).toBe(false)
  })

  it('selectAll()：自己的按鈕可以呼叫；不能多選的時候不做事', async () => {
    const w = table({ selectionSummary: false })
    const vm = w.vm as unknown as { selectAll: () => void; clearSelection: () => void }
    vm.selectAll()
    expect(keys(w)).toEqual(upTo(12))
    vm.selectAll()
    expect(w.emitted('update:selectedKeys')).toHaveLength(1)
    for (const selectable of ['single', false]) {
      await w.setProps({ selectable, selectedKeys: [] })
      vm.selectAll()
    }
    expect(w.emitted('update:selectedKeys')).toHaveLength(1)
  })

  it('按了之後這一顆不見，焦點到旁邊的「清除」，不會掉到頁面最上面', async () => {
    const w = table()
    await page(w).setValue(true)
    const button = everything(w).element as HTMLButtonElement
    button.focus()
    button.click()
    await nextTick()
    await nextTick()
    await new Promise((resolve) => requestAnimationFrame(resolve))
    expect(document.activeElement?.textContent?.trim()).toBe('清除')
  })
})
