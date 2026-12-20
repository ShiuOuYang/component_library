import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import UpSetChart from '@/components/library/charts/UpSetChart.vue'
import { buildUpset, cycleSetFilter, filterCombosBySets, matchesSetFilter, upsetCombos, upsetFilterItems, type UpsetSetFilter } from '@/components/library/charts/utils/upset'

const items = [
  { id: 'p1', sets: ['錫橋', '錫珠'] },
  { id: 'p2', sets: ['錫橋', '錫珠'] },
  { id: 'p3', sets: ['錫橋'] },
  { id: 'p4', sets: ['偏移', '立碑'] },
  { id: 'p5', sets: ['偏移', '立碑'] },
  { id: 'p6', sets: ['偏移', '立碑'] },
  { id: 'p7', sets: [] },
]

const mounted: VueWrapper[] = []
afterEach(() => mounted.splice(0).forEach((w) => w.unmount()))
function mountIt(props: Record<string, unknown> = {}) {
  const filter = ref<UpsetSetFilter>((props.setFilter as UpsetSetFilter) ?? {})
  const selected = ref<string | null>((props.selected as string | null) ?? null)
  const emitted: Record<string, unknown[]> = {}
  const rec = (n: string) => (v: unknown) => (emitted[n] ??= []).push(v)
  const w = mount(
    {
      render: () =>
        h(UpSetChart, {
          items,
          width: 640,
          unit: '片',
          filterable: true,
          ...props,
          setFilter: filter.value,
          selected: selected.value,
          'onUpdate:setFilter': (v: UpsetSetFilter) => (rec('filter')(v), (filter.value = v)),
          'onUpdate:selected': (v: string | null) => (rec('selected')(v), (selected.value = v)),
          onSetClick: rec('set'),
        }),
    },
    { attachTo: document.body }
  )
  mounted.push(w)
  const combos = () => w.findAll('[data-combo]').map((c) => c.attributes('data-combo'))
  const chip = (n: string) => w.find(`[data-set-chip="${n}"]`)
  const vm = () => w.findComponent(UpSetChart).vm as unknown as { setSetFilter: (f: UpsetSetFilter | null) => void; filteredItems: () => string[] }
  return { w, emitted, filter, combos, chip, vm }
}

describe('UpSetChart 集合篩選', () => {
  it('點集合標籤依序切換必須包含 → 排除 → 不限，只留符合的組合', async () => {
    const t = mountIt()
    expect(t.combos()).toEqual(['偏移+立碑', '錫橋+錫珠', '錫橋'])
    expect(t.w.find('[data-filter-hint]').exists()).toBe(true)
    expect(t.chip('錫橋').attributes('data-state')).toBe('any')

    await t.chip('錫橋').trigger('click')
    await nextTick()
    expect(t.emitted.filter.at(-1)).toEqual({ 錫橋: 'include' })
    expect(t.chip('錫橋').attributes('data-state')).toBe('include')
    expect(t.chip('錫橋').attributes('aria-label')).toBe('錫橋：必須包含（按一下切換）')
    expect(t.combos()).toEqual(['錫橋+錫珠', '錫橋'])
    expect(t.w.find('[data-filter-summary]').text()).toBe('符合篩選：2 種組合、3 片（佔 42.9%）')
    expect(t.w.find('[data-set="錫橋"]').attributes('data-filter')).toBe('include')

    await t.chip('錫珠').trigger('click')
    await t.chip('錫珠').trigger('click')
    await nextTick()
    expect(t.emitted.filter.at(-1)).toEqual({ 錫橋: 'include', 錫珠: 'exclude' })
    expect(t.combos()).toEqual(['錫橋'])
    expect(t.vm().filteredItems()).toEqual(['p3'])
    expect(t.w.find('[aria-live="polite"]').text()).toBe('符合篩選：1 種組合、1 片（佔 14.3%）')

    await t.chip('錫珠').trigger('click')
    await nextTick()
    expect(t.emitted.filter.at(-1)).toEqual({ 錫橋: 'include' })
  })

  it('點矩陣左側的集合列也會切換，並照樣送出 set-click', async () => {
    const t = mountIt()
    await t.w.find('[data-set="偏移"]').trigger('click')
    await nextTick()
    expect(t.emitted.set).toHaveLength(1)
    expect(t.emitted.filter.at(-1)).toEqual({ 偏移: 'include' })
    expect(t.combos()).toEqual(['偏移+立碑'])
  })

  it('沒開 filterable 時沒有篩選列，點集合列只送 set-click', async () => {
    const t = mountIt({ filterable: false })
    expect(t.w.find('[data-set-filter-bar]').exists()).toBe(false)
    await t.w.find('[data-set="偏移"]').trigger('click')
    expect(t.emitted.set).toHaveLength(1)
    expect(t.emitted.filter).toBeUndefined()
    expect(t.combos()).toHaveLength(3)
  })

  it('外部給 setFilter（不認得的集合忽略）；篩掉選取的組合時一併取消選取', async () => {
    const t = mountIt({ setFilter: { 偏移: 'exclude', 不存在: 'include' }, selected: '偏移\u0000立碑' })
    expect(t.combos()).toEqual(['錫橋+錫珠', '錫橋'])
    expect(t.chip('偏移').attributes('data-state')).toBe('exclude')
    expect(t.w.find('[data-set="偏移"] text[text-decoration="line-through"]').exists()).toBe(true)

    t.vm().setSetFilter({ 立碑: 'include' })
    await nextTick()
    await nextTick()
    expect(t.combos()).toEqual(['偏移+立碑'])
    expect(t.emitted.selected).toBeUndefined()

    t.vm().setSetFilter({ 錫珠: 'include' })
    await nextTick()
    await nextTick()
    expect(t.emitted.selected).toEqual([null])
  })

  it('清除篩選；Esc 先取消選取、再清除篩選；全部篩掉時仍顯示篩選列', async () => {
    const t = mountIt({ setFilter: { 錫橋: 'include', 偏移: 'include' } })
    expect(t.combos()).toEqual([])
    expect(t.w.find('[data-filter-summary]').text()).toBe('符合篩選：0 種組合、0 片（佔 0.0%）')
    await t.w.find('[data-clear-filter]').trigger('click')
    await nextTick()
    expect(t.emitted.filter.at(-1)).toEqual({})
    expect(t.combos()).toHaveLength(3)
    expect(t.w.find('[data-clear-filter]').exists()).toBe(false)

    await t.chip('錫橋').trigger('click')
    await nextTick()
    const col = t.w.find('[data-combo="錫橋"]')
    await col.trigger('click')
    expect(t.emitted.selected).toEqual(['錫橋'])
    await col.trigger('keydown', { key: 'Escape' })
    expect(t.emitted.selected).toEqual(['錫橋', null])
    expect(t.emitted.filter.at(-1)).toEqual({ 錫橋: 'include' })
    await col.trigger('keydown', { key: 'Escape' })
    await nextTick()
    expect(t.emitted.filter.at(-1)).toEqual({})
  })

  it('工具函式', () => {
    const data = buildUpset({ items })
    expect(matchesSetFilter(['a', 'b'], { a: 'include', c: 'exclude' })).toBe(true)
    expect(matchesSetFilter(new Set(['a', 'c']), { a: 'include', c: 'exclude' })).toBe(false)
    expect(filterCombosBySets(upsetCombos(data), { 錫珠: 'exclude', 錫橋: 'include' }).map((c) => c.key)).toEqual(['錫橋'])
    expect(filterCombosBySets(upsetCombos(data), {})).toHaveLength(4)
    expect(upsetFilterItems(data, { 錫橋: 'exclude' })).toEqual(['p4', 'p5', 'p6', 'p7'])
    expect(cycleSetFilter({}, 'a')).toEqual({ a: 'include' })
    expect(cycleSetFilter({ a: 'include' }, 'a')).toEqual({ a: 'exclude' })
    expect(cycleSetFilter({ a: 'exclude', b: 'include' }, 'a')).toEqual({ b: 'include' })
  })
})
