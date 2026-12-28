import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import ChptList from '@/components/library/ui/ChptList.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { useInfiniteScroll } from '@/components/library/shared/useInfiniteScroll'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.unstubAllGlobals()
})
const flush = async () => {
  for (let i = 0; i < 6; i++) {
    await Promise.resolve()
    await nextTick()
  }
}
const items = [
  { id: 1, title: 'WO-1' },
  { id: 2, title: 'WO-2' },
]
function track(w: VueWrapper) {
  mounted.push(w)
  return w
}

describe('ChptList 分頁補強', () => {
  it('error：底部顯示「載入失敗・重試」，按重試送出 load-more 並報讀', async () => {
    const w = track(mount(ChptList, { props: { items, hasMore: true } }))
    await w.setProps({ error: new Error('503') })
    await flush()
    const err = w.find('[data-list-error]')
    expect(err.text()).toContain('載入失敗')
    expect(w.find('[data-list-live]').text()).toBe('載入失敗')
    await err.find('button').trigger('click')
    expect(w.emitted('load-more')).toHaveLength(1)
  })

  it('第一頁就失敗：中間顯示失敗與重試（不是空狀態）', async () => {
    const w = track(mount(ChptList, { props: { items: [], error: 'boom', emptyText: '沒有工單' } }))
    expect(w.text()).not.toContain('沒有工單')
    expect(w.find('[data-list-error]').exists()).toBe(true)
  })

  it('infinite 在失敗時不再自動載入', async () => {
    let callback: ((entries: { isIntersecting: boolean }[]) => void) | null = null
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: (entries: { isIntersecting: boolean }[]) => void) {
          callback = cb
        }
        observe() {}
        disconnect() {}
      },
    )
    const w = track(mount(ChptList, { props: { items, hasMore: true, infinite: true } }))
    await nextTick()
    callback!([{ isIntersecting: true }])
    expect(w.emitted('load-more')).toHaveLength(1)
    await w.setProps({ error: new Error('x') })
    await nextTick()
    // 失敗時哨兵不在畫面上，也不會再送
    callback!([{ isIntersecting: true }])
    expect(w.emitted('load-more')).toHaveLength(1)
  })

  it('showEnd：沒有下一頁時顯示「已經到底了，共 N 筆」', async () => {
    const w = track(mount(ChptList, { props: { items, hasMore: false, showEnd: true } }))
    expect(w.find('[data-list-end]').text()).toBe('已經到底了，共 2 筆')
    await w.setProps({ showEnd: false })
    expect(w.find('[data-list-end]').exists()).toBe(false)
  })

  it('載入下一頁後報讀新增筆數；第一頁不報', async () => {
    const w = track(mount(ChptList, { props: { items: [] } }))
    await w.setProps({ items })
    await flush()
    expect(w.find('[data-list-live]').text()).toBe('')
    await w.setProps({ items: [...items, { id: 3, title: 'WO-3' }] })
    await flush()
    expect(w.find('[data-list-live]').text()).toBe('已載入 1 筆，目前共 3 筆')
  })

  it('搭配 useInfiniteScroll：v-bind="feed.bind.value" 按「載入更多」載下一頁直到到底', async () => {
    const load = vi.fn(async (page: number) => (page < 3 ? [{ id: page * 10, title: `P${page}-a` }, { id: page * 10 + 1, title: `P${page}-b` }] : [{ id: 99, title: 'last' }]))
    const w = track(
      mount(
        defineComponent({
          setup() {
            const feed = useInfiniteScroll(load, { pageSize: 2 })
            return () => h(ChptList, { ...feed.bind.value, showEnd: true })
          },
        }),
      ),
    )
    await flush()
    expect(w.findAll('li')).toHaveLength(2)
    await w.find('button').trigger('click')
    await flush()
    await w.find('button').trigger('click')
    await flush()
    expect(w.findAll('li').map((li) => li.text())).toEqual(['P1-a', 'P1-b', 'P2-a', 'P2-b', 'last'])
    expect(w.find('[data-list-end]').text()).toContain('5')
    expect(w.find('button').exists()).toBe(false)
  })

  it('按「載入更多」載完後焦點停在第一筆新的資料；沒有新資料就回到按鈕，連按鈕都沒有時放到清單上', async () => {
    const w = track(mount(ChptList, { props: { items, hasMore: true }, attachTo: document.body }))
    const btn = () => w.find('.border-t button')
    ;(btn().element as HTMLElement).focus()
    await btn().trigger('click')
    await w.setProps({ loading: true })
    expect(document.activeElement).toBe(document.body)
    const three = [...items, { id: 3, title: 'WO-3' }]
    await w.setProps({ loading: false, items: three })
    await flush()
    expect(document.activeElement!.textContent).toContain('WO-3')
    expect(document.activeElement).toBe(w.findAll('li')[2].element)

    // 沒有新資料（例如這一頁全部被篩掉）
    ;(btn().element as HTMLElement).focus()
    await btn().trigger('click')
    await w.setProps({ loading: true })
    await w.setProps({ loading: false })
    await flush()
    expect(document.activeElement).toBe(btn().element)

    await btn().trigger('click')
    await w.setProps({ loading: true })
    await w.setProps({ loading: false, hasMore: false })
    await flush()
    expect(document.activeElement).toBe(w.find('ul').element)
  })

  it('等「載入更多」的時候最前面又多了新的：停在剛載入的第一筆，不是跳回最上面', async () => {
    const w = track(mount(ChptList, { props: { items, hasMore: true }, attachTo: document.body }))
    const btn = w.find('.border-t button')
    ;(btn.element as HTMLElement).focus()
    await btn.trigger('click')
    await w.setProps({ loading: true })
    await w.setProps({ loading: false, items: [{ id: 0, title: '剛開的' }, ...items, { id: 3, title: 'WO-3' }, { id: 4, title: 'WO-4' }] })
    await flush()
    expect(document.activeElement!.textContent).toContain('WO-3')
  })

  it('英文語系', async () => {
    const w = track(mount(ChptConfigProvider, { props: { locale: enUS }, slots: { default: () => h(ChptList, { items, error: 'x' }) } }))
    expect(w.find('[data-list-error]').text()).toContain('Could not load')
    expect(w.find('[data-list-error] button').text()).toBe('Retry')
  })
})
