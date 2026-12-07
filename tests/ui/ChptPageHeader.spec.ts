import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import ChptPageHeader from '@/components/library/ui/ChptPageHeader.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const mounted: VueWrapper[] = []
let ioCallback: IntersectionObserverCallback | null = null
beforeEach(() => {
  ioCallback = null
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: IntersectionObserverCallback) {
        ioCallback = cb
      }
      observe() {}
      disconnect() {}
    },
  )
})
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})
function mountHeader(props: Record<string, unknown> = {}, options: Record<string, unknown> = {}) {
  const w = mount(ChptPageHeader, { props: { title: '工單 WO-0031', ...props }, attachTo: document.body, ...options })
  mounted.push(w)
  return w
}
const makeRouter = () => createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { render: () => null } }] })
const entry = (top: number, rectTop: number, ratio: number) =>
  ({ isIntersecting: ratio >= 1, intersectionRatio: ratio, boundingClientRect: { top }, intersectionRect: { top: rectTop } }) as unknown as IntersectionObserverEntry

describe('ChptPageHeader', () => {
  it('標題、層級、副標題、麵包屑；沒有 back 就沒有返回鈕', () => {
    const router = makeRouter()
    const w = mountHeader(
      { level: 2, subtitle: 'SMT-1', breadcrumb: [{ label: '工單', to: '/wo' }, { label: 'WO-0031' }] },
      { global: { plugins: [router] } },
    )
    const title = w.find('[data-page-header-title]')
    expect(title.element.tagName).toBe('H2')
    expect(title.text()).toBe('工單 WO-0031')
    expect(w.find('[data-page-header-subtitle]').text()).toBe('SMT-1')
    expect(w.find('nav').text()).toContain('工單')
    expect(w.find('[data-page-header-back]').exists()).toBe(false)
    expect(w.find('[data-page-header-actions]').exists()).toBe(false)
  })

  it('back=true：送出 back 事件後回上一頁；preventDefault 就不導覽', async () => {
    const back = vi.spyOn(history, 'back').mockImplementation(() => {})
    const w = mountHeader({ back: true })
    const btn = w.find('[data-page-header-back]')
    expect(btn.element.tagName).toBe('BUTTON')
    expect(btn.attributes('aria-label')).toBe('返回')
    await btn.trigger('click')
    expect(w.emitted('back')).toHaveLength(1)
    expect(back).toHaveBeenCalledTimes(1)

    const w2 = mountHeader({ back: true, onBack: (e: MouseEvent) => e.preventDefault() })
    await w2.find('[data-page-header-back]').trigger('click')
    expect(back).toHaveBeenCalledTimes(1)
  })

  it('沒有 router 而 back 是路徑：用一般連結；有 router 就 push', async () => {
    const w = mountHeader({ back: '/work-orders', backLabel: '回工單列表' })
    const link = w.find('[data-page-header-back]')
    expect(link.element.tagName).toBe('A')
    expect(link.attributes('href')).toBe('/work-orders')
    expect(link.attributes('aria-label')).toBe('回工單列表')

    const router = makeRouter()
    const push = vi.spyOn(router, 'push')
    const w2 = mountHeader({ back: '/work-orders' }, { global: { plugins: [router] } })
    const btn = w2.find('[data-page-header-back]')
    expect(btn.element.tagName).toBe('BUTTON')
    await btn.trigger('click')
    expect(push).toHaveBeenCalledWith('/work-orders')
  })

  it('actions 用工具列呈現，按下送出 action；#actions 插槽可以取代', async () => {
    const w = mountHeader({ actions: [{ key: 'edit', label: '編輯', icon: 'edit' }, { key: 'release', label: '下發' }] })
    const toolbar = w.find('[data-page-header-actions] [role="toolbar"]')
    expect(toolbar.attributes('aria-label')).toBe('頁面操作')
    const btn = w.findAll('[data-page-header-actions] button').find((b) => b.text().includes('下發'))!
    await btn.trigger('click')
    expect((w.emitted('action')?.[0]?.[0] as { key: string }).key).toBe('release')

    const w2 = mountHeader({}, { slots: { actions: '<button class="mine">自訂</button>' } })
    expect(w2.find('[data-page-header-actions] .mine').exists()).toBe(true)
  })

  it('sticky：頂端被裁掉才進入精簡模式（收起麵包屑與副標題）', async () => {
    const router = makeRouter()
    const w = mountHeader({ sticky: true, subtitle: 'SMT-1', breadcrumb: [{ label: '工單', to: '/wo' }] }, { global: { plugins: [router] } })
    const root = w.find('[data-page-header]')
    expect(root.classes()).toContain('sticky')
    expect(ioCallback).not.toBeNull()

    // 只有底部被裁（頁首在畫面下方）：不算黏住
    ioCallback!([entry(500, 500, 0.6)], {} as IntersectionObserver)
    await nextTick()
    expect(root.attributes('data-compact')).toBeUndefined()

    ioCallback!([entry(-1, 0, 0.98)], {} as IntersectionObserver)
    await nextTick()
    expect(root.attributes('data-compact')).toBe('true')
    expect(w.find('[data-page-header-subtitle]').exists()).toBe(false)
    expect(w.find('nav').exists()).toBe(false)
    expect(w.find('[data-page-header-title]').attributes('title')).toBe('工單 WO-0031')

    ioCallback!([entry(0, 0, 1)], {} as IntersectionObserver)
    await nextTick()
    expect(root.attributes('data-compact')).toBeUndefined()
    expect(w.find('[data-page-header-subtitle]').exists()).toBe(true)
  })

  it('沒有 sticky 就不觀察，也不會縮小', () => {
    const w = mountHeader()
    expect(ioCallback).toBeNull()
    expect(w.find('[data-page-header]').classes()).not.toContain('sticky')
  })

  it('documentTitle：同步分頁標題，標題改變跟著改，卸載時還原', async () => {
    document.title = '原本'
    const w = mountHeader({ documentTitle: '%s｜MES' })
    expect(document.title).toBe('工單 WO-0031｜MES')
    await w.setProps({ title: '工單 WO-0032' })
    expect(document.title).toBe('工單 WO-0032｜MES')
    mounted.splice(0).forEach((m) => m.unmount())
    expect(document.title).toBe('原本')
  })

  it('focusTitle：掛載時把焦點放到標題；focus() 也可以', async () => {
    const w = mountHeader({ focusTitle: true })
    await nextTick()
    const title = w.find('[data-page-header-title]').element as HTMLElement
    expect(title.getAttribute('tabindex')).toBe('-1')
    expect(document.activeElement).toBe(title)
    title.blur()
    ;(w.vm as unknown as { focus: () => void }).focus()
    expect(document.activeElement).toBe(title)
  })

  it('插槽：#title、#extra、#subtitle、預設', () => {
    const w = mountHeader(
      {},
      { slots: { title: '<span class="t">自訂標題</span>', extra: '<span class="tag">生產中</span>', subtitle: '說明', default: '<div class="tabs">頁籤</div>' } },
    )
    expect(w.find('[data-page-header-title] .t').exists()).toBe(true)
    expect(w.find('.tag').text()).toBe('生產中')
    expect(w.find('[data-page-header-subtitle]').text()).toBe('說明')
    expect(w.find('.tabs').exists()).toBe(true)
  })

  it('英文語系', () => {
    const w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptPageHeader, { title: 'Order', back: true, actions: [{ key: 'a', label: 'Edit' }] })) }, { attachTo: document.body })
    mounted.push(w)
    expect(w.find('[data-page-header-back]').attributes('aria-label')).toBe('Back')
    expect(w.find('[role="toolbar"]').attributes('aria-label')).toBe('Page actions')
  })
})
