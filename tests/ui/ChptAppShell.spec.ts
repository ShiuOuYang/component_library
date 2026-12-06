import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptAppShell from '@/components/library/ui/ChptAppShell.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  localStorage.clear()
  document.body.innerHTML = ''
})

// jsdom 的視窗寬度是 1024；breakpoint 設比它大就是「窄螢幕」
const MOBILE = { breakpoint: 2000 }

function mountIt(props: Record<string, unknown> = {}, sidebar = true) {
  const w = mount(ChptAppShell, {
    props,
    attachTo: document.body,
    slots: {
      header: () => h('span', { class: 'brand' }, 'MES'),
      ...(sidebar
        ? {
            sidebar: ({ collapsed, isMobile }: { collapsed: boolean; isMobile: boolean }) =>
              h('nav', { 'data-state': `${collapsed ? 'c' : 'e'}-${isMobile ? 'm' : 'd'}` }, [h('a', { href: '#a' }, '首頁'), h('button', { type: 'button' }, '設定')]),
          }
        : {}),
      default: () => h('p', 'content'),
    },
  })
  mounted.push(w)
  return w
}
const toggle = (w: VueWrapper) => w.find('[data-app-shell-toggle]')
const drawer = () => document.querySelector('[data-app-shell-drawer]')

describe('ChptAppShell', () => {
  it('桌面：側欄常駐，收合鈕切換寬度並發出 update:collapsed', async () => {
    const w = mountIt()
    const side = w.find('[data-app-shell-sidebar]')
    expect(side.attributes('style')).toContain('width: 15rem')
    expect(w.find('nav').attributes('data-state')).toBe('e-d')
    expect(toggle(w).attributes('aria-expanded')).toBe('true')
    expect(toggle(w).attributes('aria-label')).toBe('收合側邊欄')
    expect(toggle(w).attributes('aria-controls')).toBe(side.attributes('id'))

    await toggle(w).trigger('click')
    expect(w.emitted('update:collapsed')).toEqual([[true]])
    expect(w.find('[data-app-shell-sidebar]').attributes('style')).toContain('width: 4rem')
    expect(w.find('nav').attributes('data-state')).toBe('c-d')
    expect(toggle(w).attributes('aria-expanded')).toBe('false')
    expect(toggle(w).attributes('aria-label')).toBe('展開側邊欄')
  })

  it('受控 collapsed：以 prop 為準', async () => {
    const w = mountIt({ collapsed: true })
    expect(w.find('nav').attributes('data-state')).toBe('c-d')
    await toggle(w).trigger('click')
    expect(w.emitted('update:collapsed')).toEqual([[false]])
    // 父層沒更新 prop → 仍然收合
    expect(w.find('nav').attributes('data-state')).toBe('c-d')
    await w.setProps({ collapsed: false })
    expect(w.find('nav').attributes('data-state')).toBe('e-d')
  })

  it('persistKey 記住收合狀態', async () => {
    const w = mountIt({ persistKey: 'shell-test' })
    await toggle(w).trigger('click')
    expect(localStorage.getItem('shell-test')).toBe('1')
    w.unmount()
    mounted.splice(0)
    const again = mountIt({ persistKey: 'shell-test' })
    expect(again.find('nav').attributes('data-state')).toBe('c-d')
  })

  it('窄螢幕：側欄變抽屜（模態對話框），Esc 關閉並把焦點還給選單鈕', async () => {
    const w = mountIt(MOBILE)
    await nextTick()
    expect(w.find('[data-app-shell-sidebar]').exists()).toBe(false)
    expect(toggle(w).attributes('aria-label')).toBe('開啟選單')
    expect(toggle(w).attributes('aria-expanded')).toBe('false')

    ;(toggle(w).element as HTMLElement).focus()
    await toggle(w).trigger('click')
    await nextTick()
    const dialog = drawer()?.querySelector('[role="dialog"]') as HTMLElement
    expect(dialog).toBeTruthy()
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(dialog.getAttribute('aria-label')).toBe('主選單')
    expect(dialog.id).toBe(toggle(w).attributes('aria-controls'))
    expect(dialog.querySelector('nav')?.getAttribute('data-state')).toBe('e-m')
    expect(toggle(w).attributes('aria-expanded')).toBe('true')
    expect(w.emitted('drawer')).toEqual([[true]])
    await nextTick()
    expect(dialog.contains(document.activeElement)).toBe(true)

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    await nextTick()
    expect(drawer()).toBeNull()
    expect(w.emitted('drawer')).toEqual([[true], [false]])
    expect(document.activeElement).toBe(toggle(w).element)
  })

  it('點遮罩、關閉鈕、抽屜裡的連結都會關閉；closeOnNavigate=false 時點連結不關', async () => {
    const w = mountIt(MOBILE)
    await nextTick()
    await toggle(w).trigger('click')
    ;(drawer()!.firstElementChild as HTMLElement).click()
    await nextTick()
    expect(drawer()).toBeNull()

    await toggle(w).trigger('click')
    ;(document.querySelector('[data-app-shell-close]') as HTMLElement).click()
    await nextTick()
    expect(drawer()).toBeNull()

    await toggle(w).trigger('click')
    ;(drawer()!.querySelector('nav button') as HTMLElement).click()
    await nextTick()
    expect(drawer()).not.toBeNull()
    ;(drawer()!.querySelector('nav a') as HTMLElement).click()
    await nextTick()
    expect(drawer()).toBeNull()

    await w.setProps({ closeOnNavigate: false })
    await toggle(w).trigger('click')
    ;(drawer()!.querySelector('nav a') as HTMLElement).click()
    await nextTick()
    expect(drawer()).not.toBeNull()
  })

  it('變寬回到桌面時收起抽屜', async () => {
    const w = mountIt(MOBILE)
    await nextTick()
    await toggle(w).trigger('click')
    expect(drawer()).not.toBeNull()
    await w.setProps({ breakpoint: 600 })
    await nextTick()
    expect(drawer()).toBeNull()
    expect(w.find('[data-app-shell-sidebar]').exists()).toBe(true)
    expect(w.emitted('drawer')).toEqual([[true], [false]])
  })

  it('跳到主要內容：聚焦 main', async () => {
    const w = mountIt()
    const skip = w.find('[data-app-shell-skip]')
    const main = w.find('main')
    expect(skip.text()).toBe('跳到主要內容')
    expect(skip.attributes('href')).toBe(`#${main.attributes('id')}`)
    expect(main.attributes('tabindex')).toBe('-1')
    await skip.trigger('click')
    expect(document.activeElement).toBe(main.element)
  })

  it('mainId 自訂主內容 id', () => {
    const w = mountIt({ mainId: 'content' })
    expect(w.find('main').attributes('id')).toBe('content')
    expect(w.find('[data-app-shell-skip]').attributes('href')).toBe('#content')
  })

  it('沒有側欄插槽時不顯示收合鈕', () => {
    const w = mountIt({}, false)
    expect(toggle(w).exists()).toBe(false)
    expect(w.find('[data-app-shell-sidebar]').exists()).toBe(false)
    expect(w.find('.brand').exists()).toBe(true)
  })

  it('contained：抽屜留在元件內，不蓋整個視窗', async () => {
    const w = mountIt({ contained: true, breakpoint: 99999 })
    // jsdom 量不到寬度：內嵌模式維持桌面版
    expect(w.find('[data-app-shell-sidebar]').exists()).toBe(true)
    ;(w.vm as unknown as { isMobile: boolean }).isMobile = true
    await nextTick()
    await toggle(w).trigger('click')
    await nextTick()
    const d = w.find('[data-app-shell-drawer]')
    expect(d.exists()).toBe(true)
    expect(d.classes()).toContain('absolute')
    // 頁面已經有 <main>：內嵌時不再多一個主要地標
    expect(w.find('main').exists()).toBe(false)
    expect(w.find('[data-app-shell-main]').element.tagName).toBe('DIV')
  })

  it('英文語系', () => {
    const w = mount(ChptConfigProvider, {
      props: { locale: enUS },
      slots: { default: () => h(ChptAppShell, null, { sidebar: () => h('nav'), default: () => 'x' }) },
      attachTo: document.body,
    })
    mounted.push(w)
    expect(w.find('[data-app-shell-skip]').text()).toBe('Skip to main content')
    expect(w.find('[data-app-shell-toggle]').attributes('aria-label')).toBe('Collapse sidebar')
  })
})
