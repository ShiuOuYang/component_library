import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useOptionalRouter } from '@/components/library/shared/useOptionalRouter'
import ChptTabNavigation from '@/components/library/ui/ChptTabNavigation.vue'
import ChptPageSwitcher from '@/components/library/ui/ChptPageSwitcher.vue'

const Probe = defineComponent({
  setup(_, { expose }) {
    expose(useOptionalRouter())
    return () => h('div')
  },
})

describe('useOptionalRouter', () => {
  it('沒有安裝 router 時不拋錯，回傳 null', () => {
    // 這是重點：導覽元件原本直接呼叫 useRoute()，
    // 在沒有 router 的環境（Storybook / 單元測試 / 非路由頁面）會拿到 undefined 後崩潰。
    const wrapper = mount(Probe)

    expect(wrapper.vm.router).toBeNull()
    expect(wrapper.vm.route).toBeNull()
    expect(wrapper.vm.hasRouter).toBe(false)
    expect(wrapper.vm.currentPath).toBe('')
  })

  it('有 router 時正確取得實例與當前路徑', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: { template: '<div />' } },
        { path: '/reports', component: { template: '<div />' } },
      ],
    })
    await router.push('/reports')
    await router.isReady()

    const wrapper = mount(Probe, { global: { plugins: [router] } })

    expect(wrapper.vm.hasRouter).toBe(true)
    expect(wrapper.vm.router).not.toBeNull()
    expect(wrapper.vm.currentPath).toBe('/reports')
  })

  it('currentPath 隨路由變化更新', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: { template: '<div />' } },
        { path: '/settings', component: { template: '<div />' } },
      ],
    })
    await router.push('/')
    await router.isReady()

    const wrapper = mount(Probe, { global: { plugins: [router] } })
    expect(wrapper.vm.currentPath).toBe('/')

    await router.push('/settings')
    expect(wrapper.vm.currentPath).toBe('/settings')
    expect(wrapper.vm.route.path).toBe('/settings')
  })

  it('受控頁籤與側邊切換器可在沒有 router 的應用程式使用', async () => {
    const tabs = [{ path: '/reports', label: '報表' }]
    const w = mount(ChptTabNavigation, { props: { tabs, activePath: '/' } })
    const link = w.get('a')
    expect(link.attributes('href')).toBe('/reports')
    const click = new MouseEvent('click', { cancelable: true })
    link.element.dispatchEvent(click)
    expect(click.defaultPrevented).toBe(true)
    expect(w.emitted('select')).toEqual([[tabs[0]]])
    await w.setProps({ activePath: '/reports' })
    expect(link.attributes('aria-selected')).toBe('true')
    w.unmount()

    const pages = [{ path: '/reports', title: '報表' }]
    const switcher = mount(ChptPageSwitcher, { props: { pages, activePath: '/' } })
    await switcher.trigger('mouseenter')
    await switcher.get('button').trigger('click')
    expect(switcher.emitted('select')).toEqual([[pages[0]]])
    switcher.unmount()
  })

  it('註冊 router 後仍使用 RouterLink，選中狀態隨換頁更新', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/:path(.*)*', component: { render: () => null } }],
    })
    await router.push('/')
    const w = mount(ChptTabNavigation, {
      props: { tabs: [{ path: '/reports', label: '報表' }] },
      global: { plugins: [router] },
    })
    expect(w.findComponent({ name: 'RouterLink' }).exists()).toBe(true)
    expect(w.get('a').attributes('aria-selected')).toBe('false')
    await router.push('/reports')
    expect(w.get('a').attributes('aria-selected')).toBe('true')
    w.unmount()
  })
})
