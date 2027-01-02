import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { RouterLink, createMemoryHistory, createRouter } from 'vue-router'
import { useRouterLink } from '@/components/library/shared/useRouterLink'

function use(plugins: ReturnType<typeof createRouter>[] = []) {
  let link!: ReturnType<typeof useRouterLink>
  mount(defineComponent({ setup: () => ((link = useRouterLink()), () => h('i')) }), { global: { plugins } })
  return link
}

describe('useRouterLink', () => {
  it('有 router：用註冊好的 RouterLink，目的地原樣交給它', () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', name: 'home', component: { render: () => null } }] })
    const link = use([router])
    expect(link.tag).toBe(RouterLink)
    expect(link.to('/orders')).toEqual({ to: '/orders' })
    expect(link.to({ name: 'home' })).toEqual({ to: { name: 'home' } })
  })

  it('沒有 router：網址用一般的 <a>；路由物件換不成網址，是 null', () => {
    const link = use()
    expect(link.tag).toBe('a')
    expect(link.to('/orders')).toEqual({ href: '/orders' })
    expect(link.to({ name: 'home' })).toBeNull()
  })
})
