import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptMasterDetail from '@/components/library/ui/ChptMasterDetail.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

interface Order {
  no: string
  product: string
}
const ORDERS: Order[] = [
  { no: 'WO-1', product: '主機板 A' },
  { no: 'WO-2', product: '電源板 B' },
  { no: 'WO-3', product: '控制板 C' },
]

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
})

function mountMD(props: Record<string, unknown> = {}, initial: string | null = null) {
  const selected = ref<string | number | null>(initial)
  const w = mount(
    {
      setup: () => () =>
        h(
          ChptMasterDetail,
          {
            items: ORDERS,
            itemKey: 'no',
            modelValue: selected.value,
            'onUpdate:modelValue': (v: string | number | null) => (selected.value = v),
            ...props,
          },
          {
            item: ({ item }: { item: Order }) => h('span', { class: 'row' }, `${item.no} ${item.product}`),
            detail: ({ item }: { item: Order }) => h('h3', { class: 'detail-title' }, item.product),
          },
        ),
    },
    { attachTo: document.body },
  )
  mounted.push(w)
  return { w, selected, md: w.findComponent(ChptMasterDetail) }
}
const options = (w: VueWrapper) => w.findAll('[role="option"]')
const isShown = (w: VueWrapper, sel: string) => (w.find(sel).element as HTMLElement).style.display !== 'none'
const key = (w: VueWrapper, k: string) => w.find('[role="listbox"]').trigger('keydown', { key: k })

describe('ChptMasterDetail', () => {
  it('並排：清單是 listbox，點一筆就選取並在右邊顯示明細', async () => {
    const { w, selected, md } = mountMD({ mode: 'split' })
    expect(w.find('[data-master-detail]').attributes('data-master-detail')).toBe('split')
    expect(w.find('[role="listbox"]').attributes('aria-label')).toBe('清單')
    expect(options(w)).toHaveLength(3)
    expect(w.find('[data-master-detail-empty]').text()).toBe('從清單選一筆查看明細')
    expect(w.find('[data-master-detail-back]').exists()).toBe(false)
    await options(w)[1].trigger('click')
    expect(selected.value).toBe('WO-2')
    expect(md.emitted('select')?.[0]?.[0]).toMatchObject({ no: 'WO-2' })
    expect(options(w)[1].attributes('aria-selected')).toBe('true')
    expect(w.find('.detail-title').text()).toBe('電源板 B')
    expect(isShown(w, '[data-master-detail-list]')).toBe(true)
  })

  it('並排：↑↓ Home End 移動焦點，選取跟著走；roving tabindex', async () => {
    const { w, selected } = mountMD({ mode: 'split' }, 'WO-1')
    expect(options(w).map((o) => o.attributes('tabindex'))).toEqual(['0', '-1', '-1'])
    ;(options(w)[0].element as HTMLElement).focus()
    await key(w, 'ArrowDown')
    expect(selected.value).toBe('WO-2')
    expect(document.activeElement).toBe(options(w)[1].element)
    expect(options(w).map((o) => o.attributes('tabindex'))).toEqual(['-1', '0', '-1'])
    await key(w, 'End')
    expect(selected.value).toBe('WO-3')
    await key(w, 'ArrowDown')
    expect(selected.value).toBe('WO-3')
    await key(w, 'Home')
    expect(selected.value).toBe('WO-1')
    expect(w.find('.detail-title').text()).toBe('主機板 A')
  })

  it('兩頁：先看清單，選了進明細並聚焦；返回清單後焦點回到那一筆', async () => {
    const { w, md } = mountMD({ mode: 'stack' })
    expect(w.find('[data-master-detail]').attributes('data-master-detail')).toBe('stack')
    expect(isShown(w, '[data-master-detail-list]')).toBe(true)
    expect(isShown(w, '[data-master-detail-detail]')).toBe(false)
    // 兩頁模式方向鍵只移動焦點、不選取
    ;(options(w)[0].element as HTMLElement).focus()
    await key(w, 'ArrowDown')
    expect(md.emitted('update:modelValue')).toBeUndefined()
    await key(w, 'Enter')
    await nextTick()
    expect(isShown(w, '[data-master-detail-list]')).toBe(false)
    expect(isShown(w, '[data-master-detail-detail]')).toBe(true)
    expect(w.find('.detail-title').text()).toBe('電源板 B')
    expect(document.activeElement).toBe(w.find('[data-master-detail-detail]').element)
    const back = w.find('[data-master-detail-back]')
    expect(back.text()).toContain('返回清單')
    await back.trigger('click')
    await nextTick()
    expect(md.emitted('back')).toHaveLength(1)
    expect(isShown(w, '[data-master-detail-list]')).toBe(true)
    expect(document.activeElement).toBe(options(w)[1].element)
  })

  it('兩頁：Esc 回清單；明細裡的對話框自己處理 Esc 時不返回', async () => {
    const { w } = mountMD({ mode: 'stack' })
    await options(w)[2].trigger('click')
    await nextTick()
    const detail = w.find('[data-master-detail-detail]')
    await detail.trigger('keydown', { key: 'Escape' })
    await nextTick()
    expect(isShown(w, '[data-master-detail-list]')).toBe(true)
    expect(document.activeElement).toBe(options(w)[2].element)
  })

  it('兩頁：外部指定選取（網址帶 id）直接進明細；選取的那一筆被移除就回清單', async () => {
    const items = ref([...ORDERS])
    const selected = ref<string | number | null>('WO-3')
    const w = mount(
      {
        setup: () => () =>
          h(
            ChptMasterDetail,
            { items: items.value, itemKey: 'no', mode: 'stack', modelValue: selected.value, 'onUpdate:modelValue': (v: string | number | null) => (selected.value = v) },
            { detail: ({ item }: { item: Order }) => h('h3', { class: 'detail-title' }, item.product) },
          ),
      },
      { attachTo: document.body },
    )
    mounted.push(w)
    expect(isShown(w, '[data-master-detail-detail]')).toBe(true)
    expect(w.find('.detail-title').text()).toBe('控制板 C')
    items.value = items.value.filter((o) => o.no !== 'WO-3')
    await nextTick()
    expect(isShown(w, '[data-master-detail-list]')).toBe(true)
    expect(isShown(w, '[data-master-detail-detail]')).toBe(false)
  })

  it('auto：依容器寬度切換（量不到時用視窗寬度）；窄時外部帶入的選取直接顯示明細', () => {
    const { w } = mountMD({ breakpoint: window.innerWidth })
    expect(w.find('[data-master-detail]').attributes('data-master-detail')).toBe('split')
    const { w: w2 } = mountMD({ breakpoint: window.innerWidth + 1 }, 'WO-2')
    expect(w2.find('[data-master-detail]').attributes('data-master-detail')).toBe('stack')
    expect(isShown(w2, '[data-master-detail-detail]')).toBe(true)
    expect(w2.find('.detail-title').text()).toBe('電源板 B')
  })

  it('autoSelect：並排時自動選第一筆', async () => {
    const { selected } = mountMD({ mode: 'split', autoSelect: true })
    await nextTick()
    expect(selected.value).toBe('WO-1')
  })

  it('沒有資料、自訂文字、itemKey 函式', () => {
    const w = mount(ChptMasterDetail, { props: { items: [], mode: 'split', listEmptyText: '今天沒有工單', emptyText: '請選擇工單' } })
    mounted.push(w)
    expect(w.find('[data-master-detail-list-empty]').text()).toBe('今天沒有工單')
    expect(w.find('[data-master-detail-empty]').text()).toBe('請選擇工單')
    const w2 = mount(ChptMasterDetail, { props: { items: ['A', 'B'], itemKey: (s: string) => s, modelValue: 'B', mode: 'split' } })
    mounted.push(w2)
    expect(w2.findAll('[role="option"]')[1].attributes('aria-selected')).toBe('true')
    expect(w2.findAll('[role="option"]')[1].text()).toBe('B')
  })

  it('英文語系', async () => {
    const w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptMasterDetail, { items: ORDERS, itemKey: 'no', mode: 'stack', modelValue: 'WO-1' })) }, { attachTo: document.body })
    mounted.push(w)
    expect(w.find('[role="listbox"]').attributes('aria-label')).toBe('List')
    expect(w.find('[data-master-detail-detail]').attributes('aria-label')).toBe('Details')
    expect(w.find('[data-master-detail-back]').text()).toContain('Back to list')
  })
})
