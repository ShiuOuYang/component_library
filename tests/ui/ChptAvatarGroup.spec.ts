import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptAvatarGroup from '@/components/library/ui/ChptAvatarGroup.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const people = ['王小明', '陳美玲', '林志豪', '張雅婷', '李建宏', '黃淑芬', '吳俊傑'].map((name) => ({ name }))

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
})
function mountIt(props: Record<string, unknown>) {
  const w = mount(ChptAvatarGroup, { props, attachTo: document.body })
  mounted.push(w)
  return w
}
const names = (w: VueWrapper) => w.findAll('[data-avatar-item] [role="img"]').map((e) => e.attributes('aria-label'))

describe('ChptAvatarGroup', () => {
  it('群組有名稱；每個頭像以姓名命名', () => {
    const w = mountIt({ items: people.slice(0, 3), label: '負責人' })
    expect(w.attributes('role')).toBe('group')
    expect(w.attributes('aria-label')).toBe('負責人')
    expect(names(w)).toEqual(['王小明', '陳美玲', '林志豪'])
    expect(w.find('[data-avatar-more]').exists()).toBe(false)
  })

  it('預設名稱「成員」；沒超過 max 時全部顯示', () => {
    const w = mountIt({ items: people.slice(0, 5) })
    expect(w.attributes('aria-label')).toBe('成員')
    expect(names(w)).toHaveLength(5)
  })

  it('超過 max：顯示 max-1 個頭像 +「+N」，名稱以畫面文字開頭', () => {
    const w = mountIt({ items: people, max: 4 })
    expect(names(w)).toEqual(['王小明', '陳美玲', '林志豪'])
    const btn = w.find('[data-avatar-more] button')
    expect(btn.attributes('type')).toBe('button')
    expect(btn.text().replace(/\s+/g, ' ')).toBe('+4 還有 4 人')
    expect(btn.attributes('aria-haspopup')).toBe('dialog')
    expect(btn.attributes('aria-expanded')).toBe('false')
  })

  it('點「+N」列出其餘的人；Esc 關閉並回到按鈕', async () => {
    const w = mountIt({ items: people, max: 4 })
    const btn = w.find('[data-avatar-more] button')
    ;(btn.element as HTMLElement).focus()
    await btn.trigger('click')
    await nextTick()
    expect(btn.attributes('aria-expanded')).toBe('true')
    const rest = w.find('[data-avatar-rest]')
    expect(rest.attributes('aria-label')).toBe('其他成員')
    expect(rest.findAll('[data-avatar-name]').map((li) => li.text())).toEqual(['張雅婷', '李建宏', '黃淑芬', '吳俊傑'])
    // 清單裡的小頭像不重複念名字
    expect(rest.find('[role="img"]').attributes('aria-hidden')).toBe('true')
    await w.find('[data-avatar-more] > span').trigger('keydown', { key: 'Escape' })
    await nextTick()
    expect(btn.attributes('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(btn.element)
  })

  it('max=0 全部顯示；max=1 只剩「+N」以外的第一位', () => {
    expect(names(mountIt({ items: people, max: 0 }))).toHaveLength(7)
    const one = mountIt({ items: people, max: 1 })
    expect(names(one)).toEqual(['王小明'])
    expect(one.find('[data-avatar-more] button').text()).toContain('+6')
  })

  it('越前面的頭像疊在越上層；spacing / size 影響重疊距離', () => {
    const w = mountIt({ items: people.slice(0, 3), spacing: 'tight', size: 'sm' })
    const items = w.findAll('[data-avatar-item]')
    expect(items.map((i) => (i.element as HTMLElement).style.zIndex)).toEqual(['3', '2', '1'])
    expect(items[0].classes()).not.toContain('-ml-2.5')
    expect(items[1].classes()).toContain('-ml-2.5')
    const none = mountIt({ items: people.slice(0, 2), spacing: 'none' })
    expect(none.findAll('[data-avatar-item]')[1].classes()).toContain('ml-1.5')
  })

  it('有圖片時用 alt / name；英文語系', () => {
    const w = mountIt({ items: [{ name: 'Amy', src: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' }] })
    expect(w.find('img').attributes('alt')).toBe('Amy')
    const en = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptAvatarGroup, { items: people, max: 3 })) })
    mounted.push(en)
    expect(en.find('[role="group"]').attributes('aria-label')).toBe('Members')
    expect(en.find('[data-avatar-more] button').text().replace(/\s+/g, ' ')).toBe('+5 5 more')
  })
})
