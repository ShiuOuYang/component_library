import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import ChptTabNavigation from '@/components/library/ui/ChptTabNavigation.vue'

const tabs = [
  { path: '/overview', label: '總覽' },
  { path: '/yield', label: '良率' },
]
const makeRouter = () => createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { render: () => null } }] })
const click = (init: MouseEventInit = {}) => new MouseEvent('click', { bubbles: true, cancelable: true, ...init })

afterEach(() => {
  document.body.innerHTML = ''
})

describe('ChptTabNavigation', () => {
  it('有 router：目前的頁籤跟著網址，點了換頁，不會整頁重新載入', async () => {
    const router = makeRouter()
    await router.push('/overview')
    const w = mount(ChptTabNavigation, { props: { tabs }, global: { plugins: [router] }, attachTo: document.body })
    const [first, second] = w.findAll('[role="tab"]')
    expect(first.attributes('aria-selected')).toBe('true')
    const event = click()
    second.element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/yield'))
    expect(second.attributes('aria-selected')).toBe('true')
    expect(w.emitted('select')).toEqual([[tabs[1]]])
  })

  it('沒有 router：是一般的連結', () => {
    const w = mount(ChptTabNavigation, { props: { tabs }, attachTo: document.body })
    const link = w.findAll('a')[1]
    expect(link.attributes('href')).toBe('/yield')
    const event = click()
    link.element.addEventListener('click', (e) => setTimeout(() => e.preventDefault())) // 不讓 jsdom 真的換頁
    link.element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
  })

  it('沒有 router、選哪一個由外面決定：點了只發出 select，瀏覽器不換頁；按住 Ctrl 仍然可以開新分頁', async () => {
    const onSelect = vi.fn()
    const w = mount(ChptTabNavigation, { props: { tabs, activePath: '/overview', onSelect }, attachTo: document.body })
    const second = w.findAll('a')[1]
    const event = click()
    second.element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(onSelect).toHaveBeenCalledWith(tabs[1])
    const withCtrl = click({ ctrlKey: true })
    second.element.dispatchEvent(withCtrl)
    expect(withCtrl.defaultPrevented).toBe(false)
    await w.setProps({ activePath: '/yield' })
    expect(second.attributes('aria-selected')).toBe('true')
  })

  it('沒有 router、有給 activePath 但沒有人聽 select：照一般連結換頁', () => {
    const w = mount(ChptTabNavigation, { props: { tabs, activePath: '/overview' }, attachTo: document.body })
    const event = click()
    w.findAll('a')[1].element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
  })
})
