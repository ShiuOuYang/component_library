import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import AbcXyzChart from '@/components/library/charts/AbcXyzChart.vue'
import { abcXyz, searchAbcXyz, sortAbcXyzRows, type AbcXyzItem } from '@/components/library'

const ITEMS: AbcXyzItem[] = [
  { id: 'a', name: 'Alpha 馬達', demand: [10, 10], unitCost: 5 }, // 100 AX
  { id: 'b', name: 'Beta', demand: [0, 20], unitCost: 3 }, // 60 AY
  { id: 'c', name: 'Gamma 馬達', demand: [0, 0, 30], unitCost: 1 }, // 30 BZ
  { id: 'd', name: 'Delta', demand: [5, 5] }, // 10 CX
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(AbcXyzChart, { props: { items: ITEMS, ...props }, attachTo: document.body }))
const input = () => w!.find('[data-abc-search]')
const listed = () => w!.findAll('[data-row]').map((r) => r.attributes('data-row'))
const bar = (id: string) => w!.find(`[data-bar="${id}"]`).attributes('fill-opacity')

describe('AbcXyzChart 搜尋與排序', () => {
  it('工具函式', () => {
    const { rows } = abcXyz([...ITEMS, { id: 'e', demand: [0, 0], value: 5 }])
    expect(searchAbcXyz(rows, ' ')).toEqual([])
    expect(searchAbcXyz(rows, 'BETA').map((r) => r.id)).toEqual(['b'])
    expect(sortAbcXyzRows(rows, { key: 'name', dir: 'asc' }).map((r) => r.id)).toEqual(['a', 'b', 'd', 'e', 'c'])
    // 沒有需求的 CV 無法計算，遞增遞減都排最後
    expect(sortAbcXyzRows(rows, { key: 'cv', dir: 'asc' }).at(-1)!.id).toBe('e')
    expect(sortAbcXyzRows(rows, { key: 'cv', dir: 'desc' }).map((r) => r.id)).toEqual(['c', 'b', 'a', 'd', 'e'])
  })

  it('搜尋：列出所在的格子、標出長條、點一筆跳到那一格', async () => {
    mountIt()
    await input().setValue('馬達')
    expect(w!.emitted('update:highlight')!.at(-1)).toEqual(['馬達'])
    expect(w!.find('[data-match-count]').text()).toBe('找到 2 項')
    expect(w!.find('[data-match-row="c"]').text()).toContain('BZ')
    expect(w!.findAll('[data-mark]')).toHaveLength(2)
    expect([bar('a'), bar('b')]).toEqual(['1', '0.2'])
    await w!.find('[data-match-row="c"]').trigger('click')
    expect(w!.emitted('update:selected')!.at(-1)).toEqual(['BZ'])
    expect(w!.emitted('item-click')!.at(-1)![0]).toMatchObject({ id: 'c', abc: 'B', xyz: 'Z' })
    expect(w!.find('[data-row="c"]').attributes('data-picked')).toBe('')
    await input().trigger('keydown', { key: 'Escape' })
    expect(w!.find('[data-match-panel]').exists()).toBe(false)
    // 點選的料號還標著
    expect(w!.findAll('[data-mark]').map((m) => m.attributes('data-mark'))).toEqual(['c'])
    await input().setValue('xyz')
    expect(w!.find('[data-match-count]').text()).toBe('沒有名稱包含「xyz」的料號')
    expect(bar('c')).toBe('1')
  })

  it('明細：點欄名排序、點料號標出、再點取消', async () => {
    const items = [3, 1, 2].map((v, i) => ({ id: `p${i}`, name: `P${3 - i}`, demand: [v, v], unitCost: 1 }))
    mountIt({ items, thresholds: { abc: [0.98, 0.99] }, selected: 'AX' })
    expect(listed()).toEqual(['p0', 'p2', 'p1'])
    await w!.find('[data-sort-col="value"]').trigger('click')
    expect(listed()).toEqual(['p1', 'p2', 'p0'])
    await w!.find('[data-sort-col="name"]').trigger('click')
    expect(listed()).toEqual(['p2', 'p1', 'p0'])
    expect(w!.findAll('th[aria-sort]').map((h) => h.attributes('aria-sort'))).toEqual(['ascending'])
    const item = () => w!.find('[data-row="p1"] button')
    await item().trigger('click')
    expect(item().attributes('aria-pressed')).toBe('true')
    await item().trigger('click')
    expect(w!.findAll('[data-mark]')).toHaveLength(0)
    expect(w!.emitted('item-click')).toHaveLength(1)
  })

  it('點選的料號超出明細上限時仍列出；searchable=false；方法', async () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ id: `p${i}`, demand: [3, 3], unitCost: 20 - i }))
    mountIt({ items: many, thresholds: { abc: [0.98, 0.99] }, listLimit: 3, highlight: 'p' })
    expect(w!.findAll('[data-match-row]')).toHaveLength(8)
    expect(w!.find('[data-more-matches]').text()).toBe('還有 12 項')
    const api = w!.vm as unknown as { search: (q: string) => void; clearSearch: () => void; matches: () => { id: string }[] }
    api.search('p10')
    await w!.vm.$nextTick()
    expect(api.matches().map((m) => m.id)).toEqual(['p10'])
    await input().trigger('keydown', { key: 'Enter' })
    expect(listed()).toEqual(['p0', 'p1', 'p2', 'p10'])
    api.clearSearch()
    await w!.setProps({ searchable: false })
    expect(input().exists()).toBe(false)
  })
})
