import { describe, expect, it } from 'vitest'
import { h, nextTick, watch } from 'vue'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter, useRoute } from 'vue-router'
import { useOptionalRouter } from '@/components/library/shared/useOptionalRouter'

const Probe = {
  setup(_, { expose }) {
    expose(useOptionalRouter())
    return () => h('div')
  },
}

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
  })

  it('route 跟 useRoute() 拿到的一樣：同一個物件，內容跟著網址，可以直接 watch', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/orders/:id', name: 'order', meta: { title: '工單' }, component: { template: '<div />' } }] })
    await router.push('/orders/1?tab=a')
    const seen = []
    const Watching = {
      setup(_, { expose }) {
        const { route } = useOptionalRouter()
        watch(route, () => seen.push(route.fullPath))
        expose({ route, same: useRoute() })
        return () => h('div')
      },
    }
    const { vm } = mount(Watching, { global: { plugins: [router] } })
    expect({ ...vm.route }).toEqual({ ...vm.same })
    expect(vm.route.params).toEqual({ id: '1' })
    const before = vm.route
    await router.push('/orders/2?tab=b#log')
    await nextTick()
    expect(vm.route).toBe(before)
    expect([vm.route.name, vm.route.params.id, vm.route.query.tab, vm.route.hash, vm.route.meta.title]).toEqual(['order', '2', 'b', '#log', '工單'])
    expect(seen).toEqual(['/orders/2?tab=b#log'])
  })

  it('測試只假造了 $route、$router 的一部分時也讀得到', () => {
    const push = () => {}
    const wrapper = mount(Probe, { global: { config: { globalProperties: { $route: { path: '/fake' }, $router: { push } } } } })
    expect(wrapper.vm.currentPath).toBe('/fake')
    expect(wrapper.vm.router.push).toBe(push)
  })
})
