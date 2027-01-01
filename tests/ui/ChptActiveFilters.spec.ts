import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptActiveFilters, { type ActiveFilterItem } from '@/components/library/ui/ChptActiveFilters.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import ChptTable from '@/components/library/ui/ChptTable.vue'
import { enUS } from '@/components/library/shared/locale'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
})

const ITEMS: ActiveFilterItem[] = [
  { key: 'line', label: '產線', value: 'SMT-1' },
  { key: 'status', label: '狀態', value: '異常' },
  { key: 'q', value: 'WO-0031' },
  { key: 'plant', label: '廠區', value: '竹科', removable: false },
]

/** 用 v-model:items 綁定的父層，移除後條件真的會少 */
function mountBound(initial: ActiveFilterItem[] = ITEMS, props: Record<string, unknown> = {}) {
  const items = ref([...initial])
  const w = mount(
    {
      setup: () => () =>
        h('div', [
          h('input', { id: 'search', 'aria-label': '搜尋' }),
          h(ChptActiveFilters, { items: items.value, 'onUpdate:items': (v: ActiveFilterItem[]) => (items.value = v), ...props }),
        ]),
    },
    { attachTo: document.body },
  )
  mounted.push(w)
  return { w, items }
}
const flush = async () => {
  await nextTick()
  await nextTick()
  await nextTick()
}
const chips = (w: VueWrapper) => w.findAll('[data-active-filter-remove]')

describe('ChptActiveFilters', () => {
  it('每個條件一顆按鈕，名稱是「移除篩選：欄位 值」；不能移除的只顯示', () => {
    const { w } = mountBound()
    expect(w.find('[data-active-filters-label]').text()).toBe('篩選：')
    expect(w.find('ul').attributes('aria-labelledby')).toBe(w.find('[data-active-filters-label]').attributes('id'))
    expect(chips(w).map((c) => c.attributes('aria-label'))).toEqual(['移除篩選：產線 SMT-1', '移除篩選：狀態 異常', '移除篩選：WO-0031'])
    expect(chips(w)[0].text()).toContain('產線：SMT-1')
    expect(w.find('[data-active-filter-fixed]').text()).toBe('廠區：竹科')
    expect(w.find('[data-active-filters-clear]').text()).toBe('清除全部')
  })

  it('移除：送出 remove 與 update:items、報讀，焦點移到下一個；最後一個移除時移到上一個', async () => {
    const { w, items } = mountBound()
    const af = w.findComponent(ChptActiveFilters)
    ;(chips(w)[0].element as HTMLElement).focus()
    await chips(w)[0].trigger('click')
    await flush()
    expect(af.emitted('remove')?.[0]?.[0]).toMatchObject({ key: 'line' })
    expect(items.value.map((i) => i.key)).toEqual(['status', 'q', 'plant'])
    expect(w.find('[data-active-filters-live]').text()).toBe('已移除篩選：產線 SMT-1')
    expect(document.activeElement?.getAttribute('aria-label')).toBe('移除篩選：狀態 異常')

    const last = chips(w)[1]
    ;(last.element as HTMLElement).focus()
    await last.trigger('click')
    await flush()
    expect(document.activeElement?.getAttribute('aria-label')).toBe('移除篩選：狀態 異常')
  })

  it('移除到只剩一個可移除時「清除全部」消失；全部移除後焦點到 returnFocus', async () => {
    const { w } = mountBound(ITEMS.slice(0, 2), { returnFocus: '#search' })
    expect(w.find('[data-active-filters-clear]').exists()).toBe(true)
    ;(chips(w)[0].element as HTMLElement).focus()
    await chips(w)[0].trigger('click')
    await flush()
    expect(w.find('[data-active-filters-clear]').exists()).toBe(false)
    await chips(w)[0].trigger('click')
    await flush()
    expect(chips(w)).toHaveLength(0)
    expect(document.activeElement?.id).toBe('search')
    // 沒有條件時不顯示任何東西（只留報讀區）
    expect(w.find('[data-active-filters-label]').exists()).toBe(false)
  })

  it('清除全部：只移除可移除的，送出 clear(removed)、報讀；沒有 returnFocus 時焦點留在元件上', async () => {
    const { w, items } = mountBound()
    const af = w.findComponent(ChptActiveFilters)
    const clear = w.find('[data-active-filters-clear]')
    ;(clear.element as HTMLElement).focus()
    await clear.trigger('click')
    await flush()
    expect((af.emitted('clear')?.[0]?.[0] as ActiveFilterItem[]).map((i) => i.key)).toEqual(['line', 'status', 'q'])
    expect(items.value.map((i) => i.key)).toEqual(['plant'])
    expect(w.find('[data-active-filters-live]').text()).toBe('已清除全部篩選')
    const root = w.find('[data-active-filters]').element
    expect(document.activeElement).toBe(root)
    expect(root.getAttribute('tabindex')).toBe('-1')
  })

  it('父層自己移動了焦點就不搶', async () => {
    const items = ref([...ITEMS])
    const w = mount(
      {
        setup: () => () =>
          h('div', [
            h('input', { id: 'other' }),
            h(ChptActiveFilters, {
              items: items.value,
              onRemove: (it: ActiveFilterItem) => {
                items.value = items.value.filter((x) => x.key !== it.key)
                ;(document.getElementById('other') as HTMLElement).focus()
              },
            }),
          ]),
      },
      { attachTo: document.body },
    )
    mounted.push(w)
    await chips(w)[0].trigger('click')
    await flush()
    expect(document.activeElement?.id).toBe('other')
  })

  it('🔧 放在表格的插槽裡，用鍵盤全部取消：焦點到 returnFocus，不是表格裡旁邊的那一個', async () => {
    const items = ref(ITEMS.slice(0, 1))
    const moved = ref(false)
    const other = () => document.getElementById('other') as HTMLElement
    const w = mount(
      {
        setup: () => () =>
          h('div', [
            h('input', { id: 'search' }),
            h('input', { id: 'other' }),
            h(ChptTable, { columns: [{ key: 'a', title: 'A' }], data: [{ id: 1, a: 'x' }] }, {
              'left-controls': () =>
                h(ChptActiveFilters, {
                  items: items.value,
                  returnFocus: '#search',
                  'onUpdate:items': (v: ActiveFilterItem[]) => {
                    items.value = v
                    if (moved.value) other().focus()
                  },
                }),
            }),
          ]),
      },
      { attachTo: document.body },
    )
    mounted.push(w)
    const enter = async () => {
      ;(chips(w)[0].element as HTMLElement).focus()
      await chips(w)[0].trigger('keydown', { key: 'Enter' })
      await chips(w)[0].trigger('click')
      await flush()
    }
    await enter()
    expect(document.activeElement?.id).toBe('search')
    // 父層自己放到別處的，以它為準
    items.value = ITEMS.slice(0, 1)
    moved.value = true
    await nextTick()
    await enter()
    expect(document.activeElement?.id).toBe('other')
  })

  it('max：其餘收成「還有 N 個」，點開全部顯示、可收合', async () => {
    const { w } = mountBound(ITEMS, { max: 2 })
    expect(w.findAll('[data-active-filter]')).toHaveLength(2)
    const more = w.find('[data-active-filters-more]')
    expect(more.text()).toBe('還有 2 個')
    expect(more.attributes('aria-expanded')).toBe('false')
    await more.trigger('click')
    expect(w.findAll('[data-active-filter]')).toHaveLength(4)
    expect(w.find('[data-active-filters-more]').text()).toBe('收合')
    expect(w.find('[data-active-filters-more]').attributes('aria-expanded')).toBe('true')
  })

  it('clearMin、showLabel=false 用 aria-label、自訂文字', () => {
    const w = mount(ChptActiveFilters, { props: { items: ITEMS.slice(0, 1), clearMin: 1, showLabel: false, label: '條件', clearText: '重設' } })
    mounted.push(w)
    expect(w.find('[data-active-filters-label]').exists()).toBe(false)
    expect(w.find('ul').attributes('aria-label')).toBe('條件')
    expect(w.find('[data-active-filters-clear]').text()).toBe('重設')
    const w2 = mount(ChptActiveFilters, { props: { items: ITEMS, clearMin: 0 } })
    mounted.push(w2)
    expect(w2.find('[data-active-filters-clear]').exists()).toBe(false)
  })

  it('英文語系', () => {
    const w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptActiveFilters, { items: ITEMS, max: 1 })) })
    mounted.push(w)
    expect(w.find('[data-active-filters-label]').text()).toBe('Filters:')
    expect(w.find('[data-active-filter-remove]').attributes('aria-label')).toBe('Remove filter: 產線 SMT-1')
    expect(w.find('[data-active-filters-more]').text()).toBe('3 more')
    expect(w.find('[data-active-filters-clear]').text()).toBe('Clear all')
  })
})
