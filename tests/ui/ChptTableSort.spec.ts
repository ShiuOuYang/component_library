import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptTable from '@/components/library/ui/ChptTable.vue'

/** 點欄名排序：照看到的內容排（API 給的多半是文字），規則在 ui/table/columnOrder.ts */

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

function table(data: Record<string, unknown>[], columns: Record<string, unknown>[], props: Record<string, unknown> = {}) {
  wrapper = mount(ChptTable, { props: { data, columns, rowKey: 'id', defaultPageSize: 50, ...props } } as never) as VueWrapper
  return wrapper
}
const column = (values: unknown[]) => values.map((v, i) => ({ id: i, v }))
const seen = (w: VueWrapper, cell = 0) => w.findAll('tbody tr.data-row').map((tr) => tr.findAll('td')[cell].text())
const click = async (w: VueWrapper, title = 'V') => {
  await w.findAll('thead th').find((th) => th.text().startsWith(title))!.trigger('click')
  await nextTick()
}

/** 打亂的內容、由小到大 */
const CASES: [string, string[], string[]][] = [
  ['日期', ['2026/10/1', '2026/2/1', '2026/9/28', '2025/12/31'], ['2025/12/31', '2026/2/1', '2026/9/28', '2026/10/1']],
  ['帶時間的日期', ['2026-10-01 08:30', '2026-09-28 17:00', '2026-10-01 07:15'], ['2026-09-28 17:00', '2026-10-01 07:15', '2026-10-01 08:30']],
  ['時間', ['8:30', '12:45', '12:05'], ['8:30', '12:05', '12:45']],
  ['同一天的單號', ['20260901-012', '20260901-003', '20260902-001', '20260901-001'], ['20260901-001', '20260901-003', '20260901-012', '20260902-001']],
  ['千分位', ['1,234', '3', '12,000', '500'], ['3', '500', '1,234', '12,000']],
  ['金額', ['NT$1,200', 'NT$15,000', 'NT$800'], ['NT$800', 'NT$1,200', 'NT$15,000']],
  ['百分比', ['12.5%', '9%', '100%'], ['9%', '12.5%', '100%']],
  ['機台、料號裡的數字', ['機台10', '機台2', 'C-10', 'C-9'], ['C-9', 'C-10', '機台2', '機台10']],
]

describe('ChptTable 排序：照看到的內容', () => {
  it.each(CASES)('%s', async (_, values, sorted) => {
    const w = table(column(values), [{ key: 'v', title: 'V' }])
    await click(w)
    expect(seen(w)).toEqual(sorted)
    await click(w)
    expect(seen(w)).toEqual([...sorted].reverse())
  })

  it('沒有資料的不管哪個方向都在最後', async () => {
    const w = table(column([2, null, 10, '', 1, '—']), [{ key: 'v', title: 'V' }])
    await click(w)
    expect(seen(w)).toEqual(['1', '2', '10', '', '', '—'])
    await click(w)
    expect(seen(w)).toEqual(['10', '2', '1', '', '', '—'])
  })

  it('看整欄的內容決定怎麼比：前面十幾列剛好都是數字也不會排錯', async () => {
    const numbers = Array.from({ length: 12 }, (_, i) => String(20 - i))
    const w = table(column([...numbers, 'A12', 'A3']), [{ key: 'v', title: 'V' }])
    await click(w)
    expect(seen(w)).toEqual([...numbers].reverse().concat(['A3', 'A12']))
  })

  it('篩掉一部分之後，比法不會變', async () => {
    const data = [{ id: 1, v: '10', g: 'a' }, { id: 2, v: '9', g: 'a' }, { id: 3, v: '缺 2 件', g: 'b' }, { id: 4, v: '1.10', g: 'a' }, { id: 5, v: '1.9', g: 'a' }]
    const w = table(data, [{ key: 'v', title: 'V' }, { key: 'g', title: 'G' }], { defaultSort: { column: 'v', direction: 'asc' } })
    const all = seen(w)
    await w.setProps({ filters: { g: ['a'] } })
    expect(seen(w)).toEqual(all.filter((v) => v !== '缺 2 件'))
  })

  it('欄位指定種類的，寫法不一樣也盡量認', async () => {
    const data = [{ id: 1, d: '10/1/2026', n: '12/20' }, { id: 2, d: '2/1/2026', n: '9/20' }, { id: 3, d: '12/31/2025', n: '20/20' }]
    const w = table(data, [{ key: 'd', title: 'D', sortType: 'date' }, { key: 'n', title: 'N', sortType: 'number' }])
    await click(w, 'D')
    expect(seen(w, 0)).toEqual(['12/31/2025', '2/1/2026', '10/1/2026'])
    await click(w, 'N')
    expect(seen(w, 1)).toEqual(['20/20', '9/20', '12/20'])
  })

  it('前面的欄位一樣，才比下一欄', async () => {
    const data = [{ id: 1, a: 'B', b: '1,000' }, { id: 2, a: 'A', b: '20' }, { id: 3, a: 'B', b: '900' }, { id: 4, a: 'A', b: '3' }]
    const w = table(data, [{ key: 'a', title: 'A' }, { key: 'b', title: 'B' }])
    await click(w, 'A')
    await click(w, 'B')
    expect(w.findAll('tbody tr.data-row').map((tr) => tr.findAll('td').map((td) => td.text()).join(' '))).toEqual(['A 3', 'A 20', 'B 900', 'B 1,000'])
  })

  it('排序中的欄位藏起來了、表格裡沒有這一欄：還是照它排', async () => {
    const data = [{ id: 1, no: 'B', at: '2026/10/1' }, { id: 2, no: 'A', at: '2026/2/1' }]
    const w = table(data, [{ key: 'no', title: 'NO' }, { key: 'at', title: 'AT' }], { defaultSort: { column: 'at', direction: 'asc' } })
    expect(seen(w)).toEqual(['A', 'B'])
    await w.setProps({ hiddenColumns: ['at'] })
    expect(seen(w)).toEqual(['A', 'B'])
    w.unmount()
    const only = table(data, [{ key: 'no', title: 'NO' }], { defaultSort: { column: 'at', direction: 'desc' } })
    expect(seen(only)).toEqual(['B', 'A'])
  })

  it('樹狀：每一層各排各的，比法看每一層全部的內容', async () => {
    const data = [
      { id: 1, v: '機台10', children: [{ id: 2, v: '1,200' }, { id: 3, v: '900' }] },
      { id: 4, v: '機台2' },
    ]
    const w = table(data, [{ key: 'v', title: 'V' }], { tree: true, defaultExpandAll: true })
    await click(w)
    const names = () => w.findAll('tbody tr.data-row').map((tr) => tr.text().replace('chevron_right', '').trim())
    expect(names()).toEqual(['機台2', '機台10', '1,200', '900'])
  })

  it('樹狀：只有子列有內容的欄位，照子列的內容決定怎麼比', () => {
    const data = [{ id: 1, name: '主機板', children: [{ id: 2, name: '電容', price: '1,234' }, { id: 3, name: '電阻', price: '500' }] }]
    const w = table(data, [{ key: 'name', title: 'N' }, { key: 'price', title: 'P' }], { tree: true, defaultExpandAll: true, defaultSort: { column: 'price', direction: 'asc' } })
    expect(seen(w, 1)).toEqual(['', '500', '1,234'])
  })

  it('外面給的資料不會被換順序', async () => {
    const data = column(['10', '9', '8'])
    const w = table(data, [{ key: 'v', title: 'V' }])
    await click(w)
    expect(seen(w)).toEqual(['8', '9', '10'])
    expect(data.map((r) => r.v)).toEqual(['10', '9', '8'])
  })
})

describe('ChptTable 合計', () => {
  it('上萬筆的最小、最大也算得出來', () => {
    const data = Array.from({ length: 200_000 }, (_, i) => ({ id: i, a: i, b: i }))
    const w = table(data, [{ key: 'a', title: 'A', summary: 'min' }, { key: 'b', title: 'B', summary: 'max' }], { virtual: true })
    expect(w.findAll('tfoot td').map((td) => td.text()).filter(Boolean)).toEqual(['0', '199,999'])
  })
})
